// Sprite Forge 3D workshop, Export: the unit file, its sprite sheet and index, an animated GIF,
// or a commit to a repo through the GitHub contents API (the same token as the 2D Forge).

import { W, model, prepared } from './state.js';
import { renderUnit, sheetOf, toRGBA, frameOf } from '../core/unit.js';
import { pngInBrowser } from '../core/png.js';
import { dirNames } from '../core/sheet.js';
import { encodeGif } from '../../core/gif.js';
import { checkRepo, commitFiles, readText } from '../../core/github.js';
import { tokenSteps } from '../../ui/exporter.js';
import { h, dialog, download, confirmBox, toast } from '../../ui/dom.js';
import { ANIM_NAMES, dirName } from './names.js';

const GH_KEY = 'sprite-forge-3d.github';
const GROUNDS = { mud: '#96846a', grass: '#a8b078', none: '' };

function settings() {
  let s = {}; let two = {};
  try { s = JSON.parse(localStorage.getItem(GH_KEY) || '{}'); two = JSON.parse(localStorage.getItem('sprite-forge.github') || '{}'); } catch { s = {}; }
  return { token: two.token || '', owner: 'accipiter117', repo: 'Atlas', branch: 'main', modelPath: 'forge/voxel/models/{id}.json', sheetDir: 'forge/voxel/sheets/', sendModel: true, sendSheet: true, sendList: true, ...s };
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
  return { png: await pngInBrowser(toRGBA(rows, u.palette)), index: `${JSON.stringify(index, null, 2)}\n`, frames, u, size: index.size };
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
          out.textContent = `Sheet ${s.size.w} by ${s.size.h} pixels, ${Math.round(s.png.length / 1024)} KB. Rename the index to ${m.id}.json beside the sheet.`;
        } }, 'Sprite sheet and index')),
      h('h4', {}, 'Animated GIF'),
      h('div.row.wrap', {},
        h('label.field.inline', {}, h('span', {}, 'Animation'), anim), h('label.field.inline', {}, h('span', {}, 'Facing'), facing),
        h('label.field.inline', {}, h('span', {}, 'Scale'), scale), h('label.field.inline', {}, h('span', {}, 'Ground'), ground),
        h('button', { onclick: () => download(`${m.id}-${anim.value}.gif`, gifOf(m, anim.value, facing.value, Number(scale.value), GROUNDS[ground.value]), 'image/gif') }, 'Download GIF'))),
    repoSection(out), out);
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
      if (s.sendList) {
        // the unit list the gallery reads, with this unit added or brought up to date
        const old = await readText(target(), `${dir()}index.json`);
        const listJson = old ? JSON.parse(old) : { format: 'sprite-forge-voxel-list/1', units: [] };
        const entry = { id: m.id, name: m.name, template: m.template, pack: m.pack, anims: Object.keys(f.u.timelines), directions: f.u.directions };
        listJson.units = [...listJson.units.filter((x) => x.id !== m.id), entry].sort((a, b) => a.id.localeCompare(b.id));
        list.push({ path: `${dir()}index.json`, text: `${JSON.stringify(listJson, null, 2)}\n` });
      }
    }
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
        tick('sendList', 'Add it to the unit list (index.json) in that folder'))),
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
