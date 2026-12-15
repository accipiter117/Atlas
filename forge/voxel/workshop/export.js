// Sprite Forge 3D workshop, Export: the unit file, its sprite sheet and index, an animated GIF,
// or a commit to a repo through the GitHub contents API (the same token as the 2D Forge).

import { W, model, prepared, lib } from './state.js';
import { meshOf, textOf } from '../core/mesh3d.js';
import { smoothOf } from '../core/smooth3d.js';
import { renderUnit, sheetOf, toRGBA, frameOf, sideView, teamMask } from '../core/unit.js';
import { moduleEntry, gameModule } from '../core/module.js';
import { pngInBrowser } from '../core/png.js';
import { dirNames } from '../core/sheet.js';
import { encodeGif } from '../../core/gif.js';
import { checkRepo, commitFiles, readText } from '../../core/github.js';
import { tokenSteps } from '../../ui/exporter.js';
import { h, dialog, download, confirmBox, toast } from '../../ui/dom.js';
import { ANIM_NAMES, dirName } from './names.js';
import { canvasOf } from './draw.js';

const GH_KEY = 'sprite-forge-3d.github';
const GROUNDS = { mud: '#96846a', grass: '#a8b078', none: '' };

function settings() {
  let s = {}; let two = {};
  try { s = JSON.parse(localStorage.getItem(GH_KEY) || '{}'); two = JSON.parse(localStorage.getItem('sprite-forge.github') || '{}'); } catch { s = {}; }
  return { token: two.token || '', owner: 'accipiter117', repo: 'Atlas', branch: 'main', modelPath: 'forge/voxel/models/{id}.json', sheetDir: 'forge/voxel/sheets/', sendModel: true, sendSheet: true, sendList: true, send3d: false, mesh3dDir: 'fps/assets/models/', ...s };
}
const keep = (s) => { try { localStorage.setItem(GH_KEY, JSON.stringify(s)); } catch { toast('This browser would not store the settings.', 'bad'); } };

/** The unit file, as it would sit in forge/voxel/models/. */
export function unitText(m = model()) {
  const out = { format: 'sprite-forge-voxel/2', id: m.id, name: m.name, template: m.template, pack: m.pack, licence: m.licence || 'Original art by the owner of Atlas, MIT', credits: m.credits || 'Made in the Sprite Forge 3D workshop (accipiter117/Atlas)', ...m };
  return `${JSON.stringify(out, null, 1)}\n`;
}

/** Render every frame and lay out the sheet: { png bytes, index text }. */
export async function sheetFiles(m = model()) {
  const u = prepared(m);
  const frames = renderUnit(u);
  const { rows, index } = sheetOf(u, frames);
  index.image = `${m.id}.png`;
  if (index.team) index.team.image = `${m.id}-team.png`;
  return { team: index.team ? await pngInBrowser(teamMask(rows, index.team.role)) : null, png: await pngInBrowser(toRGBA(rows, u.palette)), index: `${JSON.stringify(index, null, 2)}\n`, frames, u, size: index.size };
}

/** GIF bytes: one facing, or every facing in a row. */
export function gifOf(m, anim, dir, scale, background) {
  const u = prepared(m); const frames = renderUnit(u, { anims: [anim] })[anim];
  const box = frameOf(u, anim);
  const dirs = dir === 'all' ? frames.map((_, d) => d) : [Number(dir)];
  const list = frames[0].map((_, i) => {
    const pixels = [];
    for (let y = 0; y < box.h; y++) for (const d of dirs) for (const ch of frames[d][i].rows[y]) pixels.push(ch === '.' ? null : u.palette[ch]);
    return { width: box.w * dirs.length, height: box.h, pixels };
  });
  // one-off animations hold their last frame a while before the GIF starts again
  if (u.timelines[anim].loop === false) for (let k = 0; k < 6; k++) list.push(list[list.length - 1]);
  return encodeGif(list, { delayMs: u.speeds[anim] || 120, scale, background: background || null });
}

/** A contact sheet of the open unit: every animation in one facing, a row each, frames across. */
export function unitSheet(m, dir, scale, background) {
  const u = prepared(m); const all = renderUnit(u, { dirs: u.directions });
  const anims = Object.keys(all); const label = 70;
  const w = label + Math.max(...anims.map((a) => all[a][dir].length * frameOf(u, a).w)) * scale;
  const h2 = anims.reduce((t, a) => t + frameOf(u, a).h * scale, 0) + 30;
  const c = document.createElement('canvas'); c.width = w; c.height = h2;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  if (background) { g.fillStyle = background; g.fillRect(0, 0, w, h2); }
  g.fillStyle = '#2e2618'; g.font = 'bold 15px sans-serif'; g.fillText(`${m.name}, facing ${dirName(dirNames(u.directions)[dir]).toLowerCase()}`, 8, 20);
  let y = 30;
  for (const a of anims) {
    const box = frameOf(u, a);
    g.font = '13px sans-serif'; g.fillText(ANIM_NAMES[a] || a, 8, y + (box.oy * scale) - 4);
    all[a][dir].forEach((f, i) => g.drawImage(canvasOf(f.rows, u.palette), label + i * box.w * scale, y, box.w * scale, box.h * scale));
    y += box.h * scale;
  }
  return c;
}

/** The units of one army side by side (standing, and mid-attack), named, for a quick look at a whole roster. */
export function armySheet(army, dir, scale, background) {
  const list = Object.values(W.units).filter((m) => m.id.split('-').slice(0, 2).join('-') === army);
  const cells = list.map((m) => {
    const u = prepared(m); const atk = u.timelines.attack ? 'attack' : u.timelines.shoot ? 'shoot' : 'idle';
    const fr = renderUnit(u, { anims: ['idle', atk] }); const mid = Math.floor(fr[atk][0].length / 2);
    return { m, u, a: { f: fr.idle[dir % u.directions][0], box: frameOf(u, 'idle') }, b: { f: fr[atk][dir % u.directions][mid], box: frameOf(u, atk) } };
  });
  const cw = Math.max(...cells.map((x) => x.a.box.w + x.b.box.w)) * scale + 16; const ch = Math.max(...cells.map((x) => Math.max(x.a.box.h, x.b.box.h))) * scale + 26;
  const cols = Math.min(4, cells.length); const rows = Math.ceil(cells.length / cols);
  const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  if (background) { g.fillStyle = background; g.fillRect(0, 0, c.width, c.height); }
  cells.forEach((x, i) => {
    const X = (i % cols) * cw + 8; const Y = Math.floor(i / cols) * ch; const foot = Y + ch - 26 - 4 * scale;
    for (const [k, p] of [[0, x.a], [1, x.b]]) g.drawImage(canvasOf(p.f.rows, x.u.palette), X + k * x.a.box.w * scale, foot - p.box.oy * scale, p.box.w * scale, p.box.h * scale);
    g.fillStyle = '#2e2618'; g.font = '13px sans-serif'; g.fillText(x.m.name, X, Y + ch - 8);
  });
  return c;
}
const savePng = (name, canvas) => canvas.toBlob((b) => download(name, b));

/** The army a unit belongs to: the first two parts of its id (witcher-hunt, ww1-france). */
export const armyOf = (m) => m.id.split('-').slice(0, 2).join('-');
/**
 * A game module (the Woodland sprite format) for some units: each keyed by the rest of its id
 * (witcher-hunt-hound becomes hound), at a size, isometric or seen from the side.
 */
export async function moduleFor(list, { title, side = false, size = 'small', mirror = 'unit' } = {}) {
  const entries = [];
  for (const m of list) {
    let u = prepared({ ...m, size: size === 'unit' ? m.size : size === 'standard' ? undefined : size });
    if (side) u = sideView(u);
    const frames = renderUnit(u); const { rows, index } = sheetOf(u, frames, mirror === 'unit' || side ? {} : { mirror: mirror === 'yes' });
    const png = await pngInBrowser(toRGBA(rows, u.palette));
    const team = index.team ? await pngInBrowser(teamMask(rows, index.team.role)) : null;
    entries.push(moduleEntry(m.id.split('-').slice(2).join('-') || m.id, u, frames, index, png, { side, team }));
  }
  return gameModule(title, entries, { side, source: 'made in the Sprite Forge 3D workshop, accipiter117/Atlas' });
}

export function openExport() {
  const m = model(); const u = prepared();
  const d = dialog(`Export ${m.name}`, { wide: true });
  const out = h('div.ex-out', { role: 'status', 'aria-live': 'polite' });
  const anim = h('select', {}, Object.keys(u.timelines).map((a) => h('option', { value: a }, ANIM_NAMES[a] || a)));
  const facing = h('select', {}, [h('option', { value: 'all' }, 'Every facing in a row'), ...dirNames(u.directions).map((n, i) => h('option', { value: i, selected: i === W.dir }, dirName(n)))]);
  const scale = h('select', {}, [2, 3, 4].map((n) => h('option', { value: n, selected: n === 3 }, `${n}x`)));
  const ground = h('select', {}, h('option', { value: 'mud' }, 'Mud'), h('option', { value: 'grass' }, 'Grass'), h('option', { value: 'none' }, 'See-through'));
  d.body.append(
    h('section.ex', {},
      h('h4', {}, 'Download'),
      h('div.row.wrap', {},
        h('button', { onclick: () => download(`${m.id}.json`, unitText(), 'application/json') }, `${m.id}.json (the unit)`),
        h('button', { onclick: async () => {
          out.textContent = 'Drawing every frame...';
          const s = await sheetFiles();
          download(`${m.id}.png`, new Blob([s.png], { type: 'image/png' }));
          download(`${m.id}-index.json`, s.index, 'application/json');
          if (s.team) download(`${m.id}-team.png`, new Blob([s.team], { type: 'image/png' }));
          out.textContent = `Sheet ${s.size.w} by ${s.size.h} pixels, ${Math.round(s.png.length / 1024)} KB. Rename the index to ${m.id}.json beside the sheet.`;
        } }, 'Sprite sheet and index')),
      h('h4', {}, 'Animated GIF'),
      h('div.row.wrap', {},
        h('label.field.inline', {}, h('span', {}, 'Animation'), anim), h('label.field.inline', {}, h('span', {}, 'Facing'), facing),
        h('label.field.inline', {}, h('span', {}, 'Scale'), scale), h('label.field.inline', {}, h('span', {}, 'Ground'), ground),
        h('button', { onclick: () => download(`${m.id}-${anim.value}.gif`, gifOf(m, anim.value, facing.value, Number(scale.value), GROUNDS[ground.value]), 'image/gif') }, 'Download GIF'))),
    h('section.ex', {},
      h('h4', {}, 'Contact sheets'),
      h('p.hint', {}, 'Pictures to look over or share: every animation of this unit, or every unit in its army, in the facing and on the ground chosen above.'),
      h('div.row.wrap', {},
        h('button', { onclick: () => savePng(`${m.id}-all-animations.png`, unitSheet(m, facing.value === 'all' ? W.dir : Number(facing.value), Number(scale.value), GROUNDS[ground.value])) }, 'Every animation of this unit'),
        h('button', { onclick: () => { const army = m.id.split('-').slice(0, 2).join('-'); savePng(`${army}-army.png`, armySheet(army, facing.value === 'all' ? W.dir : Number(facing.value), Number(scale.value), GROUNDS[ground.value])); } }, 'Every unit in this army'))),
    meshSection(m, out),
    moduleSection(m, out),
    repoSection(out), out);
}

/** The unit as a 3D model for three.js games (Frontier Strike): see forge/voxel/core/mesh3d.js. */
let crouchSpec = null;
export async function mesh3dText(m = model(), { smooth = false } = {}) {
  crouchSpec ||= await (await fetch(new URL('../three/crouch.json', import.meta.url))).json();
  if (smooth) { const mesh = smoothOf(prepared(m), lib(m), { crouch: crouchSpec }); return { text: `${JSON.stringify(mesh)}\n`, mesh }; }
  const mesh = meshOf(prepared(m), lib(m), { crouch: crouchSpec });
  return { text: textOf(mesh), mesh };
}

function meshSection(m, out) {
  return h('section.ex', {},
    h('h4', {}, '3D model (three.js)'),
    h('p.hint', {}, 'The same unit as a real 3D soldier for a three.js game such as Frontier Strike: one mesh, the skeleton, every animation plus crouch, crouch walk and crouch shoot, 1.8 m tall. Cubes, or smooth (the shapes traced as true solids). forge/voxel/three/voxel3d.js loads either; three-viewer.html shows them.'),
    h('div.row.wrap', {},
      h('button', { onclick: async () => {
        out.textContent = 'Building the 3D model...';
        const { text, mesh } = await mesh3dText(m);
        download(`${m.id}.json`, text, 'application/json');
        out.textContent = `${m.id}.json (3D): ${mesh.triangles} triangles, ${Math.round(text.length / 1024)} KB, ${Object.keys(mesh.anims).length} animations.`;
      } }, 'Download the 3D model'),
      h('button', { onclick: async () => {
        out.textContent = 'Tracing the smooth 3D model (a few seconds)...';
        const { text, mesh } = await mesh3dText(m, { smooth: true });
        download(`${m.id}-smooth.json`, text, 'application/json');
        out.textContent = `${m.id}-smooth.json (smooth 3D): ${mesh.triangles} triangles, ${Math.round(text.length / 1024)} KB, ${Object.keys(mesh.anims).length} animations.`;
      } }, 'Download the smooth 3D model')));
}

function moduleSection(m, out) {
  const which = h('select', { 'aria-label': 'Units in the module' }, h('option', { value: 'army' }, `Every unit in ${armyOf(m)}`), h('option', { value: 'one' }, 'This unit only'));
  const view = h('select', { 'aria-label': 'View' }, h('option', { value: 'iso' }, 'Isometric, 8 facings'), h('option', { value: 'side' }, 'Side view, facing right'));
  const facings = h('select', { 'aria-label': 'Facings' }, h('option', { value: 'unit' }, 'As each unit is set'), h('option', { value: 'yes' }, 'Mirror the west half (smaller)'), h('option', { value: 'no' }, 'All 8 drawn'));
  const size = h('select', { 'aria-label': 'Size' }, h('option', { value: 'small' }, 'Small (Woodland soldiers)'), h('option', { value: 'standard' }, 'Standard'), h('option', { value: 'unit' }, 'Each unit\'s own size'));
  return h('section.ex', {},
    h('h4', {}, 'Game module'),
    h('p.hint', {}, 'One JavaScript file a game imports: the same functions as the 2D Forge\'s sprite modules, unit ids from the end of each unit\'s id (witcher-hunt-hound becomes hound), the sheets inside it. The side view suits a side-on map like the Woodland\'s.'),
    h('div.row.wrap', {},
      h('label.field.inline', {}, h('span', {}, 'Units'), which), h('label.field.inline', {}, h('span', {}, 'View'), view), h('label.field.inline', {}, h('span', {}, 'Size'), size), h('label.field.inline', {}, h('span', {}, 'Facings'), facings),
      h('button', { onclick: async () => {
        out.textContent = 'Drawing every frame of every unit...';
        const army = armyOf(m);
        const list = which.value === 'one' ? [m] : Object.values(W.units).filter((x) => armyOf(x) === army);
        const text = await moduleFor(list, { title: which.value === 'one' ? m.name : army, side: view.value === 'side', size: size.value, mirror: facings.value });
        const name = `voxel-${which.value === 'one' ? m.id : army}${view.value === 'side' ? '-side' : ''}.js`;
        download(name, text, 'text/javascript');
        out.textContent = `${name}: ${list.length} unit${list.length === 1 ? '' : 's'}, ${Math.round(text.length / 1024)} KB.`;
      } }, 'Download game module')));
}

function repoSection(out) {
  const s = settings(); const m = model();
  const field = (key, label) => h('label.field', {}, h('span', {}, label), h('input', { type: 'text', value: s[key], autocomplete: 'off', spellcheck: false, oninput: (e) => { s[key] = e.target.value.trim(); keep(s); } }));
  const tick = (key, label) => h('label.check', {}, h('input', { type: 'checkbox', checked: s[key], onchange: (e) => { s[key] = e.target.checked; keep(s); } }), ` ${label}`);
  const token = h('input', { type: 'password', value: s.token, autocomplete: 'off', spellcheck: false, placeholder: 'github_pat_...', oninput: (e) => { s.token = e.target.value.trim(); keep(s); } });
  const target = () => ({ owner: s.owner, repo: s.repo, branch: s.branch, token: s.token });
  const dir = () => (s.sheetDir.endsWith('/') ? s.sheetDir : `${s.sheetDir}/`);
  async function files() {
    const list = [];
    if (s.sendModel) list.push({ path: s.modelPath.replaceAll('{id}', m.id), text: unitText(m) });
    if (s.sendSheet) {
      const f = await sheetFiles(m);
      list.push({ path: `${dir()}${m.id}.png`, bytes: f.png }, { path: `${dir()}${m.id}.json`, text: f.index });
      if (f.team) list.push({ path: `${dir()}${m.id}-team.png`, bytes: f.team });
      if (s.sendList) {
        // the unit list the gallery reads, with this unit added or brought up to date
        const old = await readText(target(), `${dir()}index.json`);
        const listJson = old ? JSON.parse(old) : { format: 'sprite-forge-voxel-list/1', units: [] };
        const entry = { id: m.id, name: m.name, template: m.template, pack: m.pack, anims: Object.keys(f.u.timelines), directions: f.u.directions };
        listJson.units = [...listJson.units.filter((x) => x.id !== m.id), entry].sort((a, b) => a.id.localeCompare(b.id));
        list.push({ path: `${dir()}index.json`, text: `${JSON.stringify(listJson, null, 2)}\n` });
      }
    }
    if (s.send3d) { const d = s.mesh3dDir.endsWith('/') ? s.mesh3dDir : `${s.mesh3dDir}/`; list.push({ path: `${d}${m.id}.json`, text: (await mesh3dText(m)).text }, { path: `${d}smooth/${m.id}.json`, text: (await mesh3dText(m, { smooth: true })).text }); }
    return list;
  }
  const show = (title, report) => { out.textContent = ''; out.append(h('p', {}, h('b', {}, title)), h('ul', {}, report.map((r) => h('li', {}, h('code', {}, r.path), `: ${r.action}`, r.url ? [' (', h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'see the commit'), ')'] : null)))); };
  const run = async (fn) => {
    if (!s.token || !s.owner || !s.repo || !s.branch) { out.textContent = 'Fill in the token, owner, repo and branch first.'; return; }
    out.textContent = 'Talking to GitHub...';
    try { await fn(); } catch (err) { out.textContent = err.message; }
  };
  return h('section.ex', {},
    h('h4', {}, 'Export to a repo'),
    h('p.hint', {}, 'Into Atlas, the unit joins the gallery once GitHub Pages rebuilds. Into a game\'s repo, point the sheet folder wherever the game loads its sprites from.'),
    h('div.cols', {},
      h('div', {},
        h('label.field', {}, h('span', {}, 'Token (fine-grained, Contents: Read and write)'), h('div.row', {}, token, h('button.small', { onclick: () => { token.type = token.type === 'password' ? 'text' : 'password'; } }, 'Show'))),
        field('owner', 'Owner'), field('repo', 'Repo'), field('branch', 'Branch')),
      h('div', {},
        tick('sendModel', 'The unit file'), field('modelPath', 'Unit file path ({id} is the unit)'),
        tick('sendSheet', 'The sprite sheet and its index'), field('sheetDir', 'Sheet folder'),
        tick('sendList', 'Add it to the unit list (index.json) in that folder'),
        tick('send3d', 'The 3D models (three.js, cubes and smooth)'), field('mesh3dDir', '3D model folder'))),
    h('div.row.wrap', {},
      h('button', { onclick: () => run(async () => { const r = await checkRepo(target()); out.textContent = r.message; }) }, 'Check token'),
      h('button', { onclick: () => run(async () => show('Dry run: nothing was written. This is what Commit would do:', await commitFiles(target(), await files(), { dryRun: true }))) }, 'Dry run'),
      h('button.primary', { onclick: () => run(async () => {
        const list = await files();
        const ok = await confirmBox('Commit to repo', h('div', {}, h('p', {}, 'Commit to ', h('b', {}, `${s.owner}/${s.repo}`), ' on branch ', h('b', {}, s.branch), '?'), h('ul', {}, list.map((f) => h('li', {}, h('code', {}, f.path))))), 'Commit');
        if (!ok) { out.textContent = 'Cancelled.'; return; }
        show('Committed:', await commitFiles(target(), list, { message: `Sprite Forge 3D: ${m.name}` }));
      }) }, 'Commit to repo')),
    h('details.token-help', {}, h('summary', {}, 'How to make a token'), tokenSteps()));
}
