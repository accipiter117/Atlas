// Sprite Forge: a pixel sprite builder for the Woodland sprite format.
// A standalone page in the Atlas repo; it shares nothing with the game except the fonts.

import { S, onChange, emit, undo, redo, loadProject, loadSaved, loadView, fixSelection, saveNow } from './ui/state.js';
import { h, icon, toast, confirmBox, download } from './ui/dom.js';
import { mountEditor, drawEditor, nudge } from './ui/editor.js';
import { toolsPanel, palettePanel, layersPanel, unitsPanel, setSettings } from './ui/panels.js';
import { timelinePanel, posePanel, step, tickTimeline } from './ui/timeline.js';
import { previewPanel, drawPreview } from './ui/preview.js';
import { forgetFrames } from './ui/render.js';
import { openExport, loadEngineText, projectText } from './ui/exporter.js';
import { openHelp } from './ui/help.js';
import { normalise } from './core/project.js';
import { openNewSet, openPacks, woodlandProject } from './ui/presets.js';
import { buildPanel, preloadBuild, firstSet } from './ui/build.js';
import { projectFromModule } from './core/generate.js';

// The Woodland set is built from its parts pack (forge/presets/packs/woodland.json).
const woodland = () => woodlandProject();

async function boot() {
  loadView();
  await loadEngineText();
  const saved = loadSaved();
  // Someone new starts in Build mode with the medieval army: pick parts, no drawing needed.
  S.project = saved || normalise(await firstSet());
  if (!saved) S.mode = 'build';
  preloadBuild(S.project);
  fixSelection();
  build();
  onChange((what) => {
    if (what === 'project') forgetFrames();
    if (what === 'saved' || what === 'save-failed') { status(); return; }
    render(what);
  });
  render('project');
  requestAnimationFrame(loop);
  if (!saved) toast('Welcome! Build a soldier from parts: pick each piece of kit, then the colours. Your work saves in this browser as you go.');
}

const panels = {};
let modeBtns; let savedEl; let undoBtn; let redoBtn; let titleEl;

function build() {
  const app = document.getElementById('app');
  app.textContent = '';
  modeBtns = h('div.seg.mode', { role: 'tablist', 'aria-label': 'Mode' },
    h('button', { 'data-mode': 'build', role: 'tab', onclick: () => { S.mode = 'build'; S.playing = false; emit('view'); } }, 'Build'),
    h('button', { 'data-mode': 'draw', role: 'tab', onclick: () => { S.mode = 'draw'; S.playing = false; emit('view'); } }, 'Draw'),
    h('button', { 'data-mode': 'animate', role: 'tab', onclick: () => { S.mode = 'animate'; emit('view'); } }, 'Animate'));
  // Sprite Forge 3D is a page of its own; its link sits beside the modes, outside the tab list.
  const threeD = h('a.button.seg-link', { href: 'voxel/index.html', title: 'Sprite Forge 3D: voxel soldiers in 8 directions' }, '3D');
  undoBtn = h('button.icon-btn', { onclick: undo, title: 'Undo (Ctrl+Z)', 'aria-label': 'Undo' }, icon('undo'));
  redoBtn = h('button.icon-btn', { onclick: redo, title: 'Redo (Ctrl+Y)', 'aria-label': 'Redo' }, icon('redo'));
  savedEl = h('span.saved', { role: 'status' });
  titleEl = h('button.set-title', { onclick: setSettings, title: 'Set settings: size, margins, name' });
  const fileInput = h('input', { type: 'file', accept: '.json,.js,application/json,text/javascript', hidden: true, onchange: openFile });
  const top = h('header.top', {},
    h('h1', {}, 'Sprite Forge'), titleEl, h('div.mode-wrap', {}, modeBtns, threeD), undoBtn, redoBtn,
    h('div.spacer'), savedEl,
    h('button', { onclick: openNewSet }, 'New set'),
    h('button', { onclick: openPacks }, 'Packs'),
    h('button', { onclick: openWoodland }, 'Open Woodland'),
    h('button', { onclick: () => fileInput.click() }, icon('open', 'Open')),
    h('button', { onclick: () => download(`${S.project.name}.json`, projectText(), 'application/json') }, icon('save', 'Save')),
    h('button.primary', { onclick: openExport }, icon('export', 'Export')),
    h('button.icon-btn', { onclick: openHelp, 'aria-label': 'Help', title: 'Help' }, icon('help')),
    fileInput);
  panels.tools = toolsPanel(); panels.palette = palettePanel();
  panels.layers = layersPanel(); panels.units = unitsPanel();
  panels.timeline = timelinePanel(); panels.pose = posePanel(); panels.preview = previewPanel();
  const centre = h('main.centre');
  mountEditor(centre);
  panels.build = buildPanel();
  centre.append(panels.build.el);
  const animRow = h('div.anim-row', {}, panels.timeline.el, panels.pose.el);
  centre.append(animRow);
  panels.animRow = animRow;
  app.append(top,
    h('aside.left', {}, panels.tools.el, panels.palette.el),
    centre,
    h('aside.right', {}, panels.preview.el, panels.units.el, panels.layers.el));
  document.addEventListener('keydown', keys);
}

function render(what) {
  fixSelection();
  for (const b of modeBtns.children) { const on = b.dataset.mode === S.mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }
  document.body.dataset.mode = S.mode;
  panels.animRow.hidden = S.mode !== 'animate';
  panels.build.el.hidden = S.mode !== 'build';
  if (S.mode === 'build') panels.build.update();
  undoBtn.disabled = !S.undo.length; redoBtn.disabled = !S.redo.length;
  titleEl.textContent = S.project.title || S.project.name;
  for (const k of ['tools', 'palette', 'layers', 'units']) panels[k].update();
  if (S.mode === 'animate') { panels.timeline.update(); panels.pose.update(); }
  if (what === 'project' || what === 'view') panels.preview.update();
  drawEditor();
  status();
}

function status() {
  const at = S.savedAt ? S.savedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
  savedEl.textContent = at ? `Saved ${at}` : '';
  savedEl.title = at ? `Saved in this browser at ${at}` : '';
}

function loop(now) {
  if (tickTimeline(now)) { panels.timeline.update(); panels.pose.update(); drawEditor(); }
  drawPreview(now);
  requestAnimationFrame(loop);
}

async function openWoodland() {
  if (!(await confirmBox('Open Woodland', 'Replace the open set with the Woodland sprites (cat, bird, raccoon and woodlander)? You can undo this.', 'Open'))) return;
  loadProject(await woodland(), { keepUndo: true });
  if (S.mode === 'build') { S.mode = 'draw'; emit('view'); }
}
async function openFile(e) {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const data = file.name.endsWith('.js') ? projectFromModule(text) : JSON.parse(text);
    if (!data) throw new Error('This sprites.js was not made by Sprite Forge, so there is no project inside it to open.');
    loadProject(data, { keepUndo: true });
    toast(`Opened ${file.name}`);
  } catch (err) { toast(err.message, 'bad'); }
}

function keys(e) {
  if (e.target.closest('input, select, textarea, dialog')) return;
  const k = e.key; const mod = e.ctrlKey || e.metaKey;
  if (mod && k.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && k.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k.toLowerCase() === 's') { e.preventDefault(); saveNow(); toast('Saved in this browser'); return; }
  if (mod) return;
  const tool = { b: 'pencil', e: 'eraser', g: 'fill', i: 'picker', l: 'line', v: 'move' }[k.toLowerCase()];
  if (tool) { S.tool = tool; emit('view'); return; }
  const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (arrow) { e.preventDefault(); nudge(...arrow); return; }
  if (S.mode === 'animate') {
    if (k === ',') step(-1);
    else if (k === '.') step(1);
    else if (k === ' ') { e.preventDefault(); S.playing = !S.playing; emit('view'); }
  }
}

boot().catch((err) => { document.getElementById('app').textContent = `Sprite Forge could not start: ${err.message}`; });
