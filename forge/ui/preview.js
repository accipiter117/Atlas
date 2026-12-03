// Live preview: idle, walk, attack and hurt looping side by side, at game size
// and zoomed in, each at its own speed. Pixel art reads differently at small sizes,
// so the game-size row is the one to trust.

import { S, emit } from './state.js';
import { h } from './dom.js';
import { unitFrames, blit } from './render.js';
import { frameSize } from '../core/engine.js';
import { animsOf } from '../core/project.js';

const NAMES = { idle: 'Idle', walk: 'Walk', attack: 'Attack', hurt: 'Hurt', death: 'Death', charge: 'Charge' };
let cells = []; let paused = false; let small = 2; let big = 3;
const clock = { idle: 0, walk: 0, attack: 0, hurt: 0, death: 0, charge: 0 };
const lastStep = { idle: 0, walk: 0, attack: 0, hurt: 0, death: 0, charge: 0 };

export function previewPanel() {
  const box = h('section.panel.preview', {}, h('h3', {}, 'Preview'));
  const game = h('div.pv-row.game');
  const zoom = h('div.pv-row.zoomed');
  const controls = h('div.row.wrap', {},
    h('button.small', { onclick: (e) => { paused = !paused; e.currentTarget.textContent = paused ? 'Play preview' : 'Pause preview'; } }, 'Pause preview'),
    h('label.field.inline', {}, h('span', {}, 'Game size'), h('select', { onchange: (e) => { small = Number(e.target.value); build(game, zoom); } }, [1, 2].map((n) => h('option', { value: n, selected: n === small }, `${n}x`)))),
    h('label.field.inline', {}, h('span', {}, 'Zoomed'), h('select', { onchange: (e) => { big = Number(e.target.value); build(game, zoom); } }, [3, 4, 5].map((n) => h('option', { value: n, selected: n === big }, `${n}x`)))));
  box.append(h('p.pv-label', {}, 'Game size (how it reads on the map)'), game, h('p.pv-label', {}, 'Zoomed'), zoom, controls);
  return { el: box, update() { build(game, zoom); } };
}

function build(game, zoom) {
  const { cw, ch } = frameSize(S.project, S.unitId);
  game.textContent = ''; zoom.textContent = ''; cells = [];
  for (const a of animsOf(S.project, S.unitId)) {
    const pick = () => { if (S.mode !== 'build') S.mode = 'animate'; S.anim = a; S.frame = 0; emit('view'); };
    const gc = h('canvas', { width: cw * small, height: ch * small });
    const zc = h('canvas', { width: cw * big, height: ch * big });
    game.append(h('button.pv', { onclick: pick, title: `Edit ${NAMES[a]}` }, gc, h('span', {}, NAMES[a])));
    zoom.append(h('button.pv', { onclick: pick, title: `Edit ${NAMES[a]}` }, zc, h('span', {}, NAMES[a])));
    cells.push({ a, gc, zc });
  }
  drawPreview(performance.now(), true);
}

/** Advance each animation by its own speed and redraw. Called every animation frame. */
export function drawPreview(now, force = false) {
  if (!S.project || !cells.length) return;
  const shots = unitFrames(S.project, S.unitId);
  for (const { a, gc, zc } of cells) {
    const list = shots[a]; if (!list.length) continue;
    const ms = S.project.speeds[a] || 100;
    let changed = force;
    if (!paused && now - lastStep[a] >= ms) { lastStep[a] = now; clock[a] = (clock[a] + 1) % list.length; changed = true; }
    if (!changed) continue;
    const f = list[clock[a] % list.length].canvas;
    for (const [c, s] of [[gc, small], [zc, big]]) {
      const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); blit(ctx, f, 0, 0, s);
    }
  }
}
