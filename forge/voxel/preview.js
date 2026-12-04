// Sprite Forge 3D preview: renders the voxel soldier in the browser (the same core the sheet
// tool uses) and shows him at game size and zoomed, turning with a dial, idle or walking.

import { prepare, renderUnit, toRGBA } from './core/unit.js';
import { DIR_NAMES } from './core/render.js';

const MODEL = 'ww1-germany-rifleman';
const GROUNDS = { Mud: '#96846a', Grass: '#a8b078' };
const NAMES = { E: 'East', SE: 'South-east', S: 'South', SW: 'South-west', W: 'West', NW: 'North-west', N: 'North', NE: 'North-east' };

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined));
  return e;
};
const getJSON = async (url) => { const r = await fetch(new URL(url, import.meta.url)); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };

async function boot() {
  const model = await getJSON(`models/${MODEL}.json`);
  const template = await getJSON(`templates/${model.template}.json`);
  const pack = await getJSON(`../presets/packs/${model.pack}.json`);
  const unit = prepare(model, template, pack);
  const t0 = performance.now();
  const frames = renderUnit(unit);
  const ms = Math.round(performance.now() - t0);
  // Every frame as a 1x canvas, drawn once.
  const canv = {};
  for (const [a, dirs] of Object.entries(frames)) {
    canv[a] = dirs.map((list) => list.map((f) => {
      const img = toRGBA(f.rows, unit.palette);
      const c = document.createElement('canvas'); c.width = img.w; c.height = img.h;
      c.getContext('2d').putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
      return c;
    }));
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = { dir: 2, anim: 'idle', playing: !reduced, frame: 0, ground: 'Mud' };
  const { w, h } = unit.frame;

  const views = [[1, 'Game size'], [2, '2x'], [6, 'Zoomed']].map(([k, label]) => {
    const c = el('canvas', { width: w * k, height: h * k, 'aria-label': `${label} view` });
    return { k, c, fig: el('figure', {}, c, el('figcaption', {}, label)) };
  });
  const stage = el('div', { class: 'vx-stage' }, views.map((v) => v.fig));
  const ringBtns = DIR_NAMES.map((n, d) => {
    const c = el('canvas', { width: w * 2, height: h * 2 });
    return { c, b: el('button', { title: NAMES[n], 'aria-label': `Face ${NAMES[n]}`, onclick: () => { S.dir = d; draw(); } }, c, el('span', {}, n)) };
  });
  const ring = el('div', { class: 'vx-ring' }, ringBtns.map((r) => r.b));

  // The dial: eight buttons round a circle; drag round it to turn him.
  const dial = el('div', { class: 'vx-dial', role: 'group', 'aria-label': 'Facing' }, el('div', { class: 'hub' }));
  const dialBtns = DIR_NAMES.map((n, d) => {
    const a = (d * Math.PI) / 4; const b = el('button', { title: NAMES[n], 'aria-label': `Face ${NAMES[n]}`, onclick: () => { S.dir = d; draw(); } }, n);
    b.style.left = `${50 + Math.cos(a) * 38}%`; b.style.top = `${50 + Math.sin(a) * 38}%`;
    dial.append(b); return b;
  });
  let dragging = false;
  const fromPointer = (e) => { const r = dial.getBoundingClientRect(); const a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); S.dir = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; draw(); };
  dial.addEventListener('pointerdown', (e) => { if (e.target !== dial) return; dragging = true; dial.setPointerCapture(e.pointerId); fromPointer(e); });
  dial.addEventListener('pointermove', (e) => { if (dragging) fromPointer(e); });
  dial.addEventListener('pointerup', () => { dragging = false; });

  const animBtns = Object.keys(frames).map((a) => el('button', { 'data-anim': a, onclick: () => { S.anim = a; S.frame = 0; draw(); } }, a === 'idle' ? 'Idle' : a === 'walk' ? 'Walk' : a));
  const play = el('button', { onclick: () => { S.playing = !S.playing; draw(); } });
  const groundBtns = Object.keys(GROUNDS).map((g) => el('button', { 'data-ground': g, onclick: () => { S.ground = g; draw(); } }, g));
  const facts = el('p', { class: 'vx-facts' });

  const root = document.getElementById('vx');
  root.textContent = '';
  root.append(
    el('header', { class: 'vx-top' }, el('h1', {}, 'Sprite Forge 3D'), el('span', {}, unit.name),
      el('a', { href: '../index.html' }, 'Back to the Forge'),
      el('p', { class: 'hint' }, 'Phase 1 proof of concept: one voxel model rendered into isometric pixel sprites in 8 directions. Turn him with the dial or pick a facing below.')),
    el('div', { class: 'vx-main' },
      el('div', {}, stage, ring),
      el('aside', { class: 'vx-side' },
        el('section', { class: 'panel' }, el('h3', {}, 'Facing'), dial),
        el('section', { class: 'panel' }, el('h3', {}, 'Animation'), el('div', { class: 'seg' }, animBtns), el('div', { class: 'row wrap' }, play)),
        el('section', { class: 'panel' }, el('h3', {}, 'Ground'), el('div', { class: 'seg' }, groundBtns)),
        el('section', { class: 'panel' }, el('h3', {}, 'About this render'), facts))));

  function draw() {
    document.documentElement.style.setProperty('--ground', GROUNDS[S.ground]);
    const list = canv[S.anim][S.dir]; const i = S.frame % list.length;
    for (const v of views) { const x = v.c.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, v.c.width, v.c.height); x.drawImage(list[i], 0, 0, w * v.k, h * v.k); }
    ringBtns.forEach((r, d) => { const x = r.c.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, r.c.width, r.c.height); const l = canv[S.anim][d]; x.drawImage(l[i % l.length], 0, 0, w * 2, h * 2); r.b.classList.toggle('on', d === S.dir); });
    dialBtns.forEach((b, d) => b.classList.toggle('on', d === S.dir));
    animBtns.forEach((b) => b.classList.toggle('on', b.dataset.anim === S.anim));
    groundBtns.forEach((b) => b.classList.toggle('on', b.dataset.ground === S.ground));
    play.textContent = S.playing ? 'Pause' : 'Play';
    facts.textContent = '';
    facts.append(`Facing `, el('b', {}, NAMES[DIR_NAMES[S.dir]]), `, ${S.anim} frame ${i + 1} of ${list.length}. `,
      `${unit.compiled.count} voxels; ${Object.keys(frames).length * 8 * list.length} frames rendered in this browser in ${ms} ms.`);
  }
  let last = 0;
  const loop = (now) => {
    if (S.playing && now - last >= (unit.speeds[S.anim] || 120)) { last = now; S.frame++; draw(); }
    requestAnimationFrame(loop);
  };
  draw(); requestAnimationFrame(loop);
}

boot().catch((err) => { document.getElementById('vx').textContent = `The preview could not start: ${err.message}`; });
