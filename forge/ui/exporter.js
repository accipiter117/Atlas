// Export: download sprites.js, the project JSON, PNG sprite sheets and an animated
// GIF, or commit the JSON and sprites.js to a repo through the GitHub contents API.

import { S, unit } from './state.js';
import { h, dialog, download, confirmBox, toast } from './dom.js';
import { unitFrames } from './render.js';
import { generateModule } from '../core/generate.js';
import { stringifyProject, ANIMS, animsOf } from '../core/project.js';
import { encodeGif } from '../core/gif.js';
import { frameSize } from '../core/engine.js';
import { checkRepo, commitFiles } from '../core/github.js';

const GH_KEY = 'sprite-forge.github';
const NAMES = { idle: 'Idle', walk: 'Walk', attack: 'Attack', hurt: 'Hurt', death: 'Death', charge: 'Charge' };
let engineText = '';

export async function loadEngineText() {
  const res = await fetch(new URL('../core/engine.js', import.meta.url));
  engineText = await res.text();
}
export const moduleText = () => generateModule(S.project, engineText);
export const projectText = () => stringifyProject(S.project);

function ghSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(GH_KEY) || '{}'); } catch { s = {}; }
  return { token: '', owner: 'accipiter117', repo: 'Root', branch: 'main', jsonPath: 'sprites/{set}.json', jsPath: 'sprites/sprites.js', ...s };
}
function saveGh(s) { try { localStorage.setItem(GH_KEY, JSON.stringify(s)); } catch { toast('This browser would not store the settings.', 'bad'); } }
const resolve = (path) => path.replaceAll('{set}', S.project.name);

/** A sprite sheet: frames side by side, one row per animation asked for. */
export function sheetCanvas(unitId, anims, scale) {
  const { cw, ch } = frameSize(S.project, unitId);
  const shots = unitFrames(S.project, unitId);
  const cols = Math.max(...anims.map((a) => shots[a].length));
  const c = h('canvas', { width: cw * scale * cols, height: ch * scale * anims.length });
  const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  anims.forEach((a, row) => shots[a].forEach((r, i) => ctx.drawImage(r.canvas, i * cw * scale, row * ch * scale, cw * scale, ch * scale)));
  return c;
}

/** GIF bytes for one animation, or all four side by side. */
export function gifBytes(unitId, which, scale, background) {
  const p = S.project; const { cw, ch } = frameSize(p, unitId);
  const shots = unitFrames(p, unitId);
  const toPixels = (list) => list.flat();
  if (which !== 'all') {
    const frames = shots[which].map((r) => ({ width: cw, height: ch, pixels: toPixels(r.colours) }));
    return encodeGif(frames, { delayMs: p.speeds[which], scale, background });
  }
  const tick = 50; const total = Math.min(4800, Math.max(...ANIMS.map((a) => shots[a].length * p.speeds[a])));
  const frames = [];
  for (let t = 0; t < total; t += tick) {
    const pixels = [];
    const pick = ANIMS.map((a) => shots[a][Math.floor(t / p.speeds[a]) % shots[a].length].colours);
    for (let y = 0; y < ch; y++) for (const g of pick) for (let x = 0; x < cw; x++) pixels.push(g[y][x]);
    frames.push({ width: cw * 4, height: ch, pixels });
  }
  return encodeGif(frames, { delayMs: tick, scale, background });
}

export function openExport() {
  const d = dialog('Export', { wide: true });
  const u = unit();
  const scale = h('select', {}, [1, 2, 4, 8].map((n) => h('option', { value: n, selected: n === S.project.grid.px }, `${n}x`)));
  const mine = animsOf(S.project, S.unitId);
  const gifWhich = h('select', {}, [...mine.map((a) => h('option', { value: a }, NAMES[a])), h('option', { value: 'all', selected: true }, 'All four side by side')]);
  const gifScale = h('select', {}, [2, 3, 4, 6].map((n) => h('option', { value: n, selected: n === 4 }, `${n}x`)));
  const gifBg = h('select', {}, h('option', { value: '#efe3c6' }, 'Parchment'), h('option', { value: '#3a4a2c' }, 'Grass'), h('option', { value: '' }, 'See-through'));
  const sheet = (anims, label) => h('button.small', { onclick: () => {
    sheetCanvas(S.unitId, anims, Number(scale.value)).toBlob((b) => download(`${S.project.name}-${S.unitId}-${label}.png`, b));
  } }, NAMES[label] || 'All animations');
  d.body.append(
    h('section.ex', {},
      h('h4', {}, 'Download'),
      h('div.row.wrap', {},
        h('button', { onclick: () => download('sprites.js', moduleText(), 'text/javascript') }, 'sprites.js (for the game)'),
        h('button', { onclick: () => download(`${S.project.name}.json`, projectText(), 'application/json') }, `${S.project.name}.json (project)`)),
      h('h4', {}, `Sprite sheets for ${u.name}`),
      h('div.row.wrap', {}, h('label.field.inline', {}, h('span', {}, 'Scale'), scale), ...mine.map((a) => sheet([a], a)), sheet(mine, 'all')),
      h('h4', {}, `Animated GIF of ${u.name}`),
      h('div.row.wrap', {},
        h('label.field.inline', {}, h('span', {}, 'Animation'), gifWhich),
        h('label.field.inline', {}, h('span', {}, 'Scale'), gifScale),
        h('label.field.inline', {}, h('span', {}, 'Background'), gifBg),
        h('button', { onclick: () => download(`${S.project.name}-${S.unitId}-${gifWhich.value}.gif`, gifBytes(S.unitId, gifWhich.value, Number(gifScale.value), gifBg.value || null), 'image/gif') }, 'Download GIF'))),
    repoSection());
}

function repoSection() {
  const s = ghSettings();
  const field = (key, label, attrs = {}) => {
    const input = h('input', { type: 'text', value: s[key], autocomplete: 'off', spellcheck: false, oninput: (e) => { s[key] = e.target.value.trim(); saveGh(s); summary(); }, ...attrs });
    return h('label.field', {}, h('span', {}, label), input);
  };
  const token = h('input', { type: 'password', value: s.token, autocomplete: 'off', spellcheck: false, placeholder: 'github_pat_...', oninput: (e) => { s.token = e.target.value.trim(); saveGh(s); summary(); } });
  const where = h('div.target');
  const out = h('div.ex-out', { role: 'status', 'aria-live': 'polite' });
  const summary = () => {
    where.textContent = '';
    where.append(h('p', {}, 'Writes to ', h('b', {}, `${s.owner}/${s.repo}`), ' on branch ', h('b', {}, s.branch), ':'),
      h('ul', {}, h('li', {}, h('code', {}, resolve(s.jsonPath)), ' (project JSON)'), h('li', {}, h('code', {}, resolve(s.jsPath)), ' (generated sprites.js)')),
      h('p.hint', {}, s.token ? 'A token is saved in this browser only.' : 'Paste a token first (see How to make a token, below).'));
  };
  summary();
  const target = () => ({ owner: s.owner, repo: s.repo, branch: s.branch, token: s.token });
  const files = (base) => [
    { path: base ? `${base}/${S.project.name}.json` : resolve(s.jsonPath), text: projectText() },
    { path: base ? `${base}/sprites.js` : resolve(s.jsPath), text: moduleText() },
  ];
  const show = (title, report) => {
    out.textContent = '';
    out.append(h('p', {}, h('b', {}, title)), h('ul', {}, report.map((r) => h('li', {}, h('code', {}, r.path), `: ${r.action}`, r.url ? [' (', h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'see the commit'), ')'] : null))));
  };
  const guard = () => { if (!s.token || !s.owner || !s.repo || !s.branch) { out.textContent = 'Fill in the token, owner, repo and branch first.'; return false; } return true; };
  const run = async (fn) => { if (!guard()) return; out.textContent = 'Talking to GitHub...'; try { await fn(); } catch (err) { out.textContent = err.message; } };
  return h('section.ex', {},
    h('h4', {}, 'Export to a repo'),
    h('div.cols', {},
      h('div', {},
        h('label.field', {}, h('span', {}, 'Token (fine-grained, Contents: Read and write)'), h('div.row', {}, token,
          h('button.small', { onclick: () => { token.type = token.type === 'password' ? 'text' : 'password'; } }, 'Show'),
          h('button.small', { onclick: () => { s.token = ''; token.value = ''; saveGh(s); summary(); toast('Token forgotten'); } }, 'Forget'))),
        field('owner', 'Owner'), field('repo', 'Repo'), field('branch', 'Branch')),
      h('div', {},
        field('jsonPath', 'Project JSON path ({set} is the set name)'), field('jsPath', 'sprites.js path'),
        where)),
    h('div.row.wrap', {},
      h('button', { onclick: () => run(async () => { const r = await checkRepo(target()); out.textContent = r.message; }) }, 'Check token'),
      h('button', { onclick: () => run(async () => show('Dry run: nothing was written. This is what Commit would do:', await commitFiles(target(), files(), { dryRun: true }))) }, 'Dry run'),
      h('button', { onclick: () => run(async () => {
        if (!(await confirmBox('Test write', h('p', {}, 'Write both files to ', h('code', {}, 'forge-test/'), ` in ${s.owner}/${s.repo} on ${s.branch}? This is a safe place to check the token works; delete the folder afterwards.`), 'Write test files'))) { out.textContent = 'Cancelled.'; return; }
        show('Test write done:', await commitFiles(target(), files('forge-test'), { message: `Sprite Forge test write: ${S.project.name}` }));
      }) }, 'Test write'),
      h('button.primary', { onclick: () => run(async () => {
        const list = files();
        const ok = await confirmBox('Commit to repo', h('div', {}, h('p', {}, 'Commit to ', h('b', {}, `${s.owner}/${s.repo}`), ' on branch ', h('b', {}, s.branch), '?'), h('ul', {}, list.map((f) => h('li', {}, h('code', {}, f.path))))), 'Commit');
        if (!ok) { out.textContent = 'Cancelled.'; return; }
        show('Committed:', await commitFiles(target(), list, { message: `Sprite Forge: ${S.project.title || S.project.name} sprites` }));
      }) }, 'Commit to repo')),
    out,
    h('details.token-help', {}, h('summary', {}, 'How to make a token'), tokenSteps()));
}

export function tokenSteps() {
  return h('ol', {},
    h('li', {}, 'On GitHub, click your picture (top right), then Settings.'),
    h('li', {}, 'At the bottom of the left menu, click Developer settings, then Personal access tokens, then Fine-grained tokens.'),
    h('li', {}, 'Click Generate new token. Name it "Sprite Forge" and pick an expiry (90 days is sensible; you can make a new one later).'),
    h('li', {}, 'Resource owner: your account. Repository access: Only select repositories, then tick the repos the Forge may write to (for example Root and Atlas).'),
    h('li', {}, 'Under Permissions, Repository permissions, set Contents to Read and write. Leave everything else as No access (Metadata: Read-only is added for you).'),
    h('li', {}, 'Click Generate token and copy it (it starts github_pat_). GitHub shows it only once.'),
    h('li', {}, 'Paste it into the Token box here. It is saved only in this browser\'s local storage and is sent only to api.github.com. Use Forget to remove it.'),
    h('li', {}, 'Click Check token, then Test write to see it work in a forge-test folder, then Commit when you are happy.'));
}
