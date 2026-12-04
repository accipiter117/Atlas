// Sprite Forge 3D workshop: build voxel soldiers from parts, pose them, adjust their shapes
// and export sprite sheets. The same renderer as the sheets (forge/voxel/core), live.

import { W, loadAll, onChange, emit, model, prepared, undo, redo, save, timeline, openUnit, addUnit, removeUnit, slug, keyFrames, bodyTypes, newModel } from './state.js';
import { put, frameCount } from './draw.js';
import { buildPanel } from './build.js';
import { posePanel } from './pose.js';
import { shapesPanel, shownModel } from './shapes.js';
import { openExport } from './export.js';
import { h, icon, toast, confirmBox, askText, dialog } from '../../ui/dom.js';
import { dirNames } from '../core/sheet.js';
import { frameOf, sideView } from '../core/unit.js';
import { ANIM_NAMES, dirName } from './names.js';

const TABS = { build: 'Build', pose: 'Pose', shapes: 'Shapes' };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ui = {};

async function boot() {
  const returning = await loadAll();
  if (reduced) W.playing = false;
  layout();
  onChange((what) => { if (what === 'saved' || what === 'save-failed') { status(what); return; } render(what); });
  render('unit');
  requestAnimationFrame(loop);
  if (!returning) toast('Welcome to Sprite Forge 3D. Pick parts in Build, change the moves in Pose, adjust shapes in Shapes. Your work saves in this browser.');
}

function layout() {
  const app = document.getElementById('app'); app.textContent = '';
  ui.tabs = h('div.seg.mode', { role: 'tablist', 'aria-label': 'Workshop' }, Object.entries(TABS).map(([id, label]) =>
    h('button', { 'data-tab': id, role: 'tab', onclick: () => { W.tab = id; save(); emit('view'); } }, label)));
  ui.undo = h('button.icon-btn', { onclick: undo, title: 'Undo (Ctrl+Z)', 'aria-label': 'Undo' }, icon('undo'));
  ui.redo = h('button.icon-btn', { onclick: redo, title: 'Redo (Ctrl+Y)', 'aria-label': 'Redo' }, icon('redo'));
  ui.saved = h('span.saved', { role: 'status' });
  ui.title = h('span.set-title.ws-title');
  const top = h('header.top', {},
    h('h1', {}, 'Sprite Forge 3D'), ui.title, ui.tabs, ui.undo, ui.redo, h('div.spacer'), ui.saved,
    h('a.button', { href: '../index.html', title: 'The side-view Sprite Forge' }, '2D Forge'),
    h('a.button', { href: 'gallery.html' }, 'Gallery'),
    h('button.primary', { onclick: openExport }, icon('export', 'Export')));

  // Centre: the zoomed soldier, game size and 2x, every facing, and the animation controls.
  ui.big = h('canvas.ws-big', { width: 76 * 5, height: 74 * 5, 'aria-label': 'The soldier, zoomed' });
  ui.x2 = h('canvas', { width: 76 * 2, height: 74 * 2, 'aria-label': 'The soldier at 2x' });
  ui.x1 = h('canvas', { width: 76, height: 74, 'aria-label': 'The soldier at game size' });
  ui.stage = h('div.ws-stage', {}, h('figure', {}, ui.x1, h('figcaption', {}, 'Game size')), h('figure', {}, ui.x2, h('figcaption', {}, '2x')), h('figure.zoom', {}, ui.big, h('figcaption', { id: 'ws-dir' })));
  ui.ring = h('div.ws-ring', { role: 'group', 'aria-label': 'Facing' });
  ui.strip = h('canvas.ws-strip', { 'aria-label': 'Every facing at game size' });
  ui.animSeg = h('div.seg');
  ui.play = h('button', { onclick: () => { W.playing = !W.playing; emit('view'); } });
  ui.scrub = h('input', { type: 'range', min: 0, max: 7, value: 0, 'aria-label': 'Frame', oninput: (e) => { W.frame = Number(e.target.value); W.playing = false; emit('view'); } });
  ui.frameNo = h('span.ws-frameno');
  ui.side = h('button', { 'aria-pressed': 'false', title: 'See the unit from the side, as a side-view game would show it', onclick: () => { W.side = !W.side; emit('view'); } }, 'Side view');
  const controls = h('div.ws-controls', {}, ui.animSeg, ui.play, ui.side,
    h('button.icon-btn', { 'aria-label': 'Previous frame', title: 'Previous frame (,)', onclick: () => stepFrame(-1) }, icon('left')),
    ui.scrub,
    h('button.icon-btn', { 'aria-label': 'Next frame', title: 'Next frame (.)', onclick: () => stepFrame(1) }, icon('right')), ui.frameNo);
  // Every frame of the animation in the facing shown: tap one to go to it; key poses are marked.
  ui.frames = h('div.ws-frames', { role: 'group', 'aria-label': 'Frames' });
  const centre = h('main.centre.ws-centre', {}, ui.stage, controls, ui.frames, h('section.panel', {}, h('h3', {}, 'Every facing ', h('small', {}, 'tap one to turn him')), ui.ring, ui.strip));

  // Left: the units in this browser, and facts about the open one.
  ui.units = h('div.ws-units');
  ui.facts = h('div.ws-facts');
  const left = h('aside.left', {},
    h('section.panel', {}, h('h3', {}, 'Units'), ui.units,
      h('div.row.wrap', {}, h('button.small', { onclick: startUnit }, 'New'), h('button.small', { onclick: copyUnit }, 'Copy'), h('button.small', { onclick: renameUnit }, 'Rename'), ui.remove = h('button.small', { onclick: dropUnit }, 'Delete'))),
    h('section.panel', {}, h('h3', {}, 'About this unit'), ui.facts));

  ui.panels = { build: buildPanel(), pose: posePanel(), shapes: shapesPanel() };
  const right = h('aside.right.ws-right', {}, Object.values(ui.panels).map((p) => p.el));
  app.append(top, left, centre, right);
  document.addEventListener('keydown', keys);
}

function stepFrame(d) { const n = frameCount(); W.frame = (W.frame + d + n) % n; W.playing = false; emit('view'); }

function render(what) {
  const m = model(); const u = prepared();
  if (!timeline()) { W.anim = 'idle'; W.key = 0; }
  const n = frameCount();
  if (W.frame >= n) W.frame = 0;
  if (W.dir >= u.directions) W.dir = 0;
  for (const b of ui.tabs.children) { const on = b.dataset.tab === W.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }
  document.body.dataset.tab = W.tab;
  ui.title.textContent = m.name;
  ui.undo.disabled = !W.undo.length; ui.redo.disabled = !W.redo.length;
  for (const [id, p] of Object.entries(ui.panels)) { p.el.hidden = id !== W.tab; if (id === W.tab) p.update(what); }
  // animation buttons
  const anims = Object.keys(u.timelines);
  if (ui.animSeg.dataset.sig !== `${u.template.id}|${anims.join()}`) {
    ui.animSeg.dataset.sig = `${u.template.id}|${anims.join()}`;
    ui.animSeg.textContent = '';
    const names = { ...ANIM_NAMES, ...(u.template.animNames || {}) };
    ui.animSeg.append(...anims.map((a) => h('button', { 'data-anim': a, onclick: () => { W.anim = a; W.frame = 0; W.key = 0; emit('view'); } }, names[a] || a)));
  }
  for (const b of ui.animSeg.children) b.classList.toggle('on', b.dataset.anim === W.anim);
  ui.play.textContent = W.playing ? 'Pause' : 'Play';
  ui.side.classList.toggle('on', W.side); ui.side.setAttribute('aria-pressed', W.side ? 'true' : 'false');
  ui.scrub.max = n - 1; ui.scrub.value = W.frame;
  if (what === 'unit' || what === 'view') { units(); facts(u); }
  ring(u);
  draw();
}

function draw() {
  const m = shownModel(); const u = prepared(m); const n = frameCount();
  const i = W.frame % n;
  const fb = frameOf(W.side ? sideView(u) : u, W.anim);
  for (const [c, k] of [[ui.big, 5], [ui.x2, 2], [ui.x1, 1]]) {
    if (c.width !== fb.w * k || c.height !== fb.h * k) { c.width = fb.w * k; c.height = fb.h * k; }
    const g = c.getContext('2d');
    // Onion skin while posing: the frames either side, faint, under this one.
    if (c === ui.big && W.onion && W.tab === 'pose' && n > 1) {
      g.clearRect(0, 0, c.width, c.height);
      for (const [j, a] of [[(i - 1 + n) % n, 0.3], [(i + 1) % n, 0.16]]) { g.globalAlpha = a; put(g, m, W.anim, W.dir, j, k, { footY: fb.oy * k, clear: false }); }
      g.globalAlpha = 1; put(g, m, W.anim, W.dir, i, k, { footY: fb.oy * k, clear: false });
    } else put(g, m, W.anim, W.dir, i, k, { footY: fb.oy * k });
  }
  frameStrip(m, u, i, n, fb);
  document.getElementById('ws-dir').textContent = W.side ? 'Zoomed, from the side' : `Zoomed, facing ${dirName(dirNames(u.directions)[W.dir]).toLowerCase()}`;
  ui.frameNo.textContent = `Frame ${i + 1} of ${n}`;
  // Every facing: 2x buttons, and a game-size strip.
  const box = frameOf(W.side ? sideView(u) : u, W.anim);
  [...ui.ring.children].forEach((b, d) => { const c = b.querySelector('canvas'); if (c.width !== box.w * 2) { c.width = box.w * 2; c.height = box.h * 2; } put(c.getContext('2d'), m, W.anim, d, i, 2, { footY: box.oy * 2 + 4 * 2 }); b.classList.toggle('on', d === W.dir); });
  const sw = box.w * u.directions;
  if (ui.strip.width !== sw) { ui.strip.width = sw; ui.strip.height = box.h; }
  const g = ui.strip.getContext('2d'); g.clearRect(0, 0, ui.strip.width, ui.strip.height);
  const tmp = document.createElement('canvas'); tmp.width = box.w; tmp.height = box.h;
  for (let d = 0; d < u.directions; d++) { put(tmp.getContext('2d'), m, W.anim, d, i, 1, { footY: box.oy }); g.drawImage(tmp, d * box.w, 0); }
}

function frameStrip(m, u, i, n, box) {
  const keys = new Set(keyFrames(timeline()));
  const sig = `${n}|${box.w}x${box.h}`;
  if (ui.frames.dataset.sig !== sig) {
    ui.frames.dataset.sig = sig; ui.frames.textContent = '';
    for (let j = 0; j < n; j++) ui.frames.append(h('button', { 'aria-label': `Frame ${j + 1}`, title: `Frame ${j + 1}`, onclick: () => { W.frame = j; W.playing = false; const k = keyFrames(timeline()).indexOf(j); if (k >= 0) W.key = k; emit('view'); } }, h('canvas', { width: box.w, height: box.h }), h('span', {}, j + 1)));
  }
  [...ui.frames.children].forEach((b, j) => {
    b.classList.toggle('on', j === i); b.classList.toggle('key', keys.has(j));
    b.setAttribute('aria-pressed', j === i ? 'true' : 'false');
    put(b.querySelector('canvas').getContext('2d'), m, W.anim, W.dir, j, 1, { footY: box.oy });
  });
}

function ring(u) {
  const names = dirNames(u.directions);
  if (ui.ring.childElementCount === names.length) return;
  ui.ring.textContent = ''; ui.ring.classList.toggle('wide', names.length > 8);
  names.forEach((nm, d) => ui.ring.append(h('button', { title: dirName(nm), 'aria-label': `Face ${dirName(nm)}`, onclick: () => { W.dir = d; emit('view'); } }, h('canvas', { width: 112, height: 120 }), h('span', {}, nm))));
}

function units() {
  ui.units.textContent = '';
  for (const [id, m] of Object.entries(W.units)) {
    ui.units.append(h(`button.unit${id === W.unitId ? '.on' : ''}`, { onclick: () => openUnit(id), title: id }, m.name, W.builtIn[id] ? null : h('small', {}, ' yours')));
  }
  ui.remove.textContent = W.builtIn[W.unitId] ? 'Reset' : 'Delete';
}

function facts(u) {
  const m = model(); ui.facts.textContent = '';
  const army = W.packs[m.pack];
  ui.facts.append(...[
    h('p', {}, h('b', {}, m.name), ` in ${army ? army.title : m.pack} colours.`),
    h('p', {}, `${u.compiled.count} voxels that show. ${u.directions} directions, ${Object.keys(u.timelines).length} animations.`),
    h('p', {}, `Frame ${u.frame.w} by ${u.frame.h} pixels${m.size === 'large' ? ' (large size)' : ''}.`),
    m.ownParts ? h('p', {}, `Edited parts: ${Object.values(m.ownParts).flatMap((s) => Object.values(s).map((p) => p.name)).join(', ')}.`) : null,
    m.timelines ? h('p', {}, `Own moves: ${Object.keys(m.timelines).map((a) => ANIM_NAMES[a] || a).join(', ')}.`) : null].filter(Boolean));
}

/** A new unit on any body type: a soldier, a monster, a beast, a flyer, a sea creature or a boat. */
function startUnit() {
  const d = dialog('New unit');
  const kind = h('select', {}, bodyTypes().map((b) => h('option', { value: b.id, selected: b.id === model().template }, b.title)));
  const name = h('input', { type: 'text', value: 'New unit' });
  const ok = () => { const n = name.value.trim() || 'New unit'; d.close(); addUnit(newModel(kind.value, n)); W.tab = 'build'; emit('view'); toast(`Made ${n}. Pick its parts in Build.`); };
  d.body.append(h('label.field', {}, h('span', {}, 'Body'), kind), h('label.field', {}, h('span', {}, 'Name'), name),
    h('p.hint', {}, 'It starts with the first part in each slot (no wings, rider or extras) and the first army\'s colours.'),
    h('div.row.end', {}, h('button', { onclick: () => d.close() }, 'Cancel'), h('button.primary', { onclick: ok }, 'Make it')));
  name.focus(); name.select();
}

async function copyUnit() {
  const name = await askText('Copy this unit', 'Name for the copy', `${model().name} (copy)`);
  if (!name) return;
  addUnit({ ...structuredClone(model()), id: slug(name), name });
  toast(`Made ${name}`);
}
async function renameUnit() {
  if (W.builtIn[W.unitId]) { toast('Units from the repo keep their names. Copy it first, then rename the copy.', 'bad'); return; }
  const name = await askText('Rename', 'Name', model().name);
  if (name) { W.units[W.unitId].name = name; save(); emit('unit'); }
}
async function dropUnit() {
  const built = W.builtIn[W.unitId];
  const ok = await confirmBox(built ? 'Reset unit' : 'Delete unit', built ? `Put ${model().name} back the way it is in the repo? Your changes to it are lost.` : `Delete ${model().name} from this browser?`, built ? 'Reset' : 'Delete');
  if (ok) removeUnit(W.unitId);
}

function status(what) {
  if (what === 'save-failed') { ui.saved.textContent = 'Not saved'; ui.saved.title = 'This browser would not store the work. Export the unit to keep it.'; return; }
  const at = W.savedAt ? W.savedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
  ui.saved.textContent = at ? `Saved ${at}` : ''; ui.saved.title = at ? `Saved in this browser at ${at}` : '';
}

let last = 0;
function loop(now) {
  if (W.playing && now - last >= (prepared().speeds[W.anim] || 120)) {
    last = now;
    const t = timeline(); const n = frameCount();
    if (t.loop === false && W.frame === n - 1) { W.hold = (W.hold || 0) + 1; if (W.hold > 8) { W.hold = 0; W.frame = 0; } }
    else W.frame = (W.frame + 1) % n;
    ui.scrub.value = W.frame;
    draw();
  }
  requestAnimationFrame(loop);
}

function keys(e) {
  if (e.target.closest('input, select, textarea, dialog')) return;
  const k = e.key; const mod = e.ctrlKey || e.metaKey;
  if (mod && k.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && k.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod) return;
  if (k === ',') stepFrame(-1);
  else if (k === '.') stepFrame(1);
  else if (k === ' ') { e.preventDefault(); W.playing = !W.playing; emit('view'); }
  else if (k === '[' || k === ']') { const n = prepared().directions; W.dir = (W.dir + (k === ']' ? 1 : -1) + n) % n; emit('view'); }
}

boot().catch((err) => { document.getElementById('app').textContent = `Sprite Forge 3D could not start: ${err.message}`; console.error(err); });
