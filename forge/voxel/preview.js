// Sprite Forge 3D preview: renders the voxel soldier in the browser (the same core the sheet
// tool uses) and shows him at game size and zoomed, turning with a dial, idle or walking.

import { prepare, renderUnit, toRGBA, frameOf } from './core/unit.js';
import { dirNames } from './core/render.js';

const GROUNDS = { Mud: '#96846a', Grass: '#a8b078' };
const WORDS = { E: 'east', S: 'south', W: 'west', N: 'north' };
const nameOf = (n) => { const w = [...n].map((c) => WORDS[c]); const t = w.length === 3 ? `${w[0]}-${w[1]}-${w[2]}` : w.join('-'); return t[0].toUpperCase() + t.slice(1); };
const ANIM_NAMES = { idle: 'Idle', walk: 'Walk', shoot: 'Shoot', attack: 'Attack', hurt: 'Hurt', death: 'Death', rise: 'Rise', dive: 'Dive', run: 'Run', charge: 'Charge', reload: 'Reload', prone: 'Go prone', crawl: 'Crawl' };

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined));
  return e;
};
const getJSON = async (url) => { const r = await fetch(new URL(url, import.meta.url)); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };

async function boot() {
  const list = await getJSON('sheets/index.json');
  const cache = {};
  const load = async (id, dirs) => {
    const key = `${id}/${dirs}`;
    if (cache[key]) return cache[key];
    const model = await getJSON(`models/${id}.json`);
    const template = await getJSON(`templates/${model.template}.json`);
    const library = Array.isArray(model.parts) ? null : await getJSON(`parts/${model.template}.json`);
    const pack = await getJSON(`../presets/packs/${model.pack}.json`);
    const unit = prepare({ ...model, directions: dirs }, template, pack, library);
    const t0 = performance.now();
    const frames = renderUnit(unit);
    const ms = Math.round(performance.now() - t0);
    // Every frame as a 1x canvas, drawn once.
    const canv = {};
    for (const [a, ds] of Object.entries(frames)) {
      canv[a] = ds.map((l) => l.map((f) => {
        const img = toRGBA(f.rows, unit.palette);
        const c = document.createElement('canvas'); c.width = img.w; c.height = img.h;
        c.getContext('2d').putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
        return c;
      }));
    }
    cache[key] = { unit, frames, canv, ms, count: Object.values(frames).reduce((t, ds) => t + ds.length * ds[0].length, 0) };
    return cache[key];
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = { id: (list.units.find((u) => u.id === 'ww1-france-poilu') || list.units[0]).id, dirs: 8, dir: 2, anim: 'idle', playing: !reduced, frame: 0, ground: 'Mud' };
  let cur = await load(S.id, S.dirs);

  const big = { w: 76, h: 70 }; // the largest frame any animation uses, so views do not jump
  const views = [[1, 'Game size'], [2, '2x'], [5, 'Zoomed']].map(([k, label]) => {
    const c = el('canvas', { width: big.w * k, height: big.h * k, 'aria-label': `${label} view` });
    return { k, c, fig: el('figure', {}, c, el('figcaption', {}, label)) };
  });
  const stage = el('div', { class: 'vx-stage' }, views.map((v) => v.fig));
  const ring = el('div', { class: 'vx-ring' });
  let ringBtns = [];
  const dial = el('div', { class: 'vx-dial', role: 'group', 'aria-label': 'Facing' }, el('div', { class: 'hub' }));
  let dialBtns = [];
  const setDir = (d) => { S.dir = d; draw(); };
  function build() {
    const names = dirNames(S.dirs);
    ring.textContent = ''; ring.classList.toggle('wide', S.dirs > 8);
    ringBtns = names.map((n, d) => {
      const c = el('canvas', { width: big.w * 2, height: big.h * 2 });
      const b = el('button', { title: nameOf(n), 'aria-label': `Face ${nameOf(n)}`, onclick: () => setDir(d) }, c, el('span', {}, n));
      ring.append(b); return { c, b };
    });
    dialBtns.forEach((b) => b.remove());
    // The dial keeps eight buttons; with 16 directions, drag round it for the ones between.
    dialBtns = dirNames(8).map((n, i) => {
      const a = (i * Math.PI) / 4; const d = i * (S.dirs / 8);
      const b = el('button', { title: nameOf(n), 'aria-label': `Face ${nameOf(n)}`, 'data-dir': d, onclick: () => setDir(d) }, n);
      b.style.left = `${50 + Math.cos(a) * 38}%`; b.style.top = `${50 + Math.sin(a) * 38}%`;
      dial.append(b); return b;
    });
  }
  let dragging = false;
  const fromPointer = (e) => { const r = dial.getBoundingClientRect(); const a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); const st = (Math.PI * 2) / S.dirs; setDir(((Math.round(a / st) % S.dirs) + S.dirs) % S.dirs); };
  dial.addEventListener('pointerdown', (e) => { if (e.target !== dial) return; dragging = true; dial.setPointerCapture(e.pointerId); fromPointer(e); });
  dial.addEventListener('pointermove', (e) => { if (dragging) fromPointer(e); });
  dial.addEventListener('pointerup', () => { dragging = false; });

  const unitBtns = list.units.map((u) => el('button', { 'data-unit': u.id, onclick: async () => { const next = await load(u.id, S.dirs); S.id = u.id; cur = next; draw(); } }, u.name.replace(/ \(.*\)/, '')));
  const animBox = el('div', { class: 'row wrap' });
  let animBtns = [];
  const play = el('button', { onclick: () => { S.playing = !S.playing; draw(); } });
  const dirBtns = [8, 16].map((n) => el('button', { 'data-dirs': n, onclick: async () => { if (S.dirs === n) return; const next = await load(S.id, n); S.dir = Math.round(S.dir * (n / S.dirs)) % n; S.dirs = n; cur = next; build(); draw(); } }, `${n} directions`));
  const groundBtns = Object.keys(GROUNDS).map((g) => el('button', { 'data-ground': g, onclick: () => { S.ground = g; draw(); } }, g));
  const facts = el('p', { class: 'vx-facts' });
  const title = el('span', {});

  const root = document.getElementById('vx');
  root.textContent = '';
  root.append(
    el('header', { class: 'vx-top' }, el('h1', {}, 'Sprite Forge 3D'), title,
      el('a', { href: 'gallery.html' }, 'Gallery'), el('a', { href: '../index.html' }, 'Back to the Forge'),
      el('p', { class: 'hint' }, 'Voxel models rendered into isometric pixel sprites, live in this page. Turn the soldier with the dial or pick a facing below.')),
    el('div', { class: 'vx-main' },
      el('div', {}, stage, ring),
      el('aside', { class: 'vx-side' },
        el('section', { class: 'panel' }, el('h3', {}, 'Soldier'), el('div', { class: 'seg' }, unitBtns)),
        el('section', { class: 'panel' }, el('h3', {}, 'Facing'), dial, el('div', { class: 'seg' }, dirBtns)),
        el('section', { class: 'panel' }, el('h3', {}, 'Animation'), animBox, el('div', { class: 'row wrap' }, play)),
        el('section', { class: 'panel' }, el('h3', {}, 'Ground'), el('div', { class: 'seg' }, groundBtns)),
        el('section', { class: 'panel' }, el('h3', {}, 'About this render'), facts))));

  function draw() {
    const { unit, canv } = cur;
    if (!canv[S.anim]) S.anim = 'idle';
    if (animBtns.map((b) => b.dataset.anim).join() !== Object.keys(canv).join()) {
      animBox.textContent = '';
      animBtns = Object.keys(canv).map((a) => el('button', { 'data-anim': a, onclick: () => { S.anim = a; S.frame = 0; draw(); } }, ANIM_NAMES[a] || a));
      animBox.append(...animBtns);
    }
    document.documentElement.style.setProperty('--ground', GROUNDS[S.ground]);
    const list2 = canv[S.anim][S.dir]; const i = S.frame % list2.length;
    const f = frameOf(unit, S.anim);
    // Every view lines the feet up on the same spot, whatever size of frame the animation uses.
    const put = (x, k, img, W, H) => { x.imageSmoothingEnabled = false; x.clearRect(0, 0, W, H); x.drawImage(img, Math.round(W / 2 - f.ox * k), Math.round(H - 10 * k - f.oy * k), f.w * k, f.h * k); };
    for (const v of views) put(v.c.getContext('2d'), v.k, list2[i], v.c.width, v.c.height);
    ringBtns.forEach((r, d) => { const l = canv[S.anim][d]; put(r.c.getContext('2d'), 2, l[i % l.length], r.c.width, r.c.height); r.b.classList.toggle('on', d === S.dir); });
    dialBtns.forEach((b) => b.classList.toggle('on', Number(b.dataset.dir) === S.dir));
    animBtns.forEach((b) => b.classList.toggle('on', b.dataset.anim === S.anim));
    unitBtns.forEach((b) => b.classList.toggle('on', b.dataset.unit === S.id));
    dirBtns.forEach((b) => b.classList.toggle('on', Number(b.dataset.dirs) === S.dirs));
    groundBtns.forEach((b) => b.classList.toggle('on', b.dataset.ground === S.ground));
    play.textContent = S.playing ? 'Pause' : 'Play';
    title.textContent = unit.name;
    facts.textContent = '';
    facts.append('Facing ', el('b', {}, nameOf(dirNames(S.dirs)[S.dir])), `, ${(ANIM_NAMES[S.anim] || S.anim).toLowerCase()} frame ${i + 1} of ${list2.length}. `,
      `${unit.compiled.count} voxels; ${cur.count} frames rendered in this browser in ${cur.ms} ms.`);
  }
  let last = 0;
  const loop = (now) => {
    if (S.playing && now - last >= (cur.unit.speeds[S.anim] || 120)) {
      last = now;
      const n = cur.canv[S.anim][0].length; const loops = cur.unit.timelines[S.anim].loop !== false;
      // one-off animations (shoot, hurt, death) hold their last frame a moment, then start again
      const end = !loops && S.frame % n === n - 1;
      S.hold = end ? (S.hold || 0) + 1 : 0;
      if (!end || S.hold > 8) { S.frame += 1; S.hold = 0; }
      draw();
    }
    requestAnimationFrame(loop);
  };
  build(); draw(); requestAnimationFrame(loop);
}

boot().catch((err) => { document.getElementById('vx').textContent = `The preview could not start: ${err.message}`; });
