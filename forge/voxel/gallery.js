// Sprite Forge 3D gallery: every unit loaded from its sheet with loader.js, exactly as a game
// would, never rendered here. A strip of ground to march them about on, and a ring of all their
// facings per unit.

import { loadUnit, directionFor } from './loader.js';

const FIELD = { w: 360, h: 200, scale: 2 }; // in art pixels; drawn at 2x
const SPEED = 26; // art pixels a second on the ground
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ANIM_NAMES = { idle: 'Idle', walk: 'Walk', shoot: 'Shoot', hurt: 'Hurt', death: 'Death' };

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined));
  return e;
};

async function boot() {
  const list = await (await fetch(new URL('sheets/index.json', import.meta.url))).json();
  const units = await Promise.all(list.units.map((u) => loadUnit(u.id)));
  const now = () => performance.now();

  // ---- The field ----
  // Germans on the left facing east, the French on the right facing west, in loose files.
  const sides = [units.filter((u) => u.id.includes('germany')), units.filter((u) => !u.id.includes('germany'))];
  const others = units.filter((u) => !sides[0].includes(u) && !sides[1].includes(u));
  const soldiers = [];
  sides.forEach((list, s) => list.forEach((u, i) => soldiers.push({ u, x: s ? 250 - (i % 2) * 22 : 110 + (i % 2) * 22, y: 60 + i * 32, dir: s ? 4 : 0, anim: 'idle', t0: now(), target: null, then: null })));
  others.forEach((u, i) => soldiers.push({ u, x: 180, y: 70 + i * 40, dir: 2, anim: 'idle', t0: now(), target: null, then: null }));
  let chosen = soldiers.findIndex((s) => s.u.id === 'ww1-france-poilu'); if (chosen < 0) chosen = 0;
  const field = el('canvas', { class: 'vx-field', width: FIELD.w * FIELD.scale, height: FIELD.h * FIELD.scale, 'aria-label': 'The field. Tap the ground to march the chosen soldier there.' });
  const ground = groundPattern(FIELD.w, FIELD.h);
  const play = (s, anim, then = 'idle') => { s.anim = anim; s.t0 = now(); s.then = then; };
  const face = (s, other) => { s.dir = directionFor(other.x - s.x, other.y - s.y, s.u.dirs); };
  field.addEventListener('pointerdown', (e) => {
    const r = field.getBoundingClientRect();
    const s = soldiers[chosen];
    if (s.anim === 'death') return;
    s.target = [((e.clientX - r.left) / r.width) * FIELD.w, Math.max(40, ((e.clientY - r.top) / r.height) * FIELD.h)];
    s.anim = 'walk'; s.t0 = now(); s.then = null;
    refresh();
  });
  const pick = soldiers.map((s, i) => el('button', { 'data-unit': s.u.id, onclick: () => { chosen = i; refresh(); } }, s.u.name.replace(/ \(.*\)/, '')));
  // The nearest soldier of the other side is the target.
  const foe = (s) => soldiers.filter((o) => o.u.id.includes('germany') !== s.u.id.includes('germany') && o.anim !== 'death').sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0] || s;
  const act = (label, fn) => el('button', { onclick: () => { fn(soldiers[chosen], foe(soldiers[chosen])); refresh(); } }, label);
  const actions = [
    act('Fire', (s, o) => { if (s.anim === 'death') return; s.target = null; face(s, o); play(s, 'shoot'); }),
    act('Hurt', (s) => { if (s.anim !== 'death') { s.target = null; play(s, 'hurt'); } }),
    act('Fall', (s) => { s.target = null; play(s, 'death', null); }),
    act('Stand up', (s) => { play(s, 'idle'); }),
  ];
  const state = el('p', { class: 'vx-facts', 'aria-live': 'polite' });

  // ---- The rings: every facing of every unit, for one animation ----
  let ringAnim = 'walk';
  const ringBtns = Object.keys(units[0].index.anims).map((a) => el('button', { 'data-anim': a, onclick: () => { ringAnim = a; refresh(); } }, ANIM_NAMES[a] || a));
  const rings = units.map((u) => {
    const c = el('canvas', { class: 'vx-ringstrip', 'aria-label': `${u.name} in every direction` });
    return { u, c, card: el('figure', { class: 'vx-card' }, c, el('figcaption', {}, el('b', {}, u.name), ` · ${u.dirs} directions · ${Object.keys(u.index.anims).length} animations`)) };
  });

  const root = document.getElementById('vx');
  root.textContent = '';
  root.append(
    el('header', { class: 'vx-top' }, el('h1', {}, 'Sprite Forge 3D gallery'),
      el('a', { href: 'preview.html' }, 'Preview'), el('a', { href: '../index.html' }, 'Back to the Forge'),
      el('p', { class: 'hint' }, 'Every unit here is loaded from its sprite sheet, the way a game would load it. Pick a soldier, then tap the ground to march him there, or make him fire at the other one, flinch, fall or stand up again.')),
    el('div', { class: 'vx-main' },
      el('div', {}, field, state),
      el('aside', { class: 'vx-side' },
        el('section', { class: 'panel' }, el('h3', {}, 'Soldier'), el('div', { class: 'seg' }, pick)),
        el('section', { class: 'panel' }, el('h3', {}, 'Orders'), el('div', { class: 'row wrap' }, actions)))),
    el('section', { class: 'panel vx-rings' }, el('h3', {}, 'Every facing'), el('div', { class: 'seg' }, ringBtns), rings.map((r) => r.card)));

  function refresh() {
    pick.forEach((b, i) => b.classList.toggle('on', i === chosen));
    ringBtns.forEach((b) => b.classList.toggle('on', b.dataset.anim === ringAnim));
    const s = soldiers[chosen];
    state.textContent = `${s.u.name}: ${ANIM_NAMES[s.anim] || s.anim}, facing ${s.u.index.directions[s.dir]}.`;
  }

  let last = now();
  function frame(t) {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    for (const s of soldiers) {
      if (s.target) {
        const dx = s.target[0] - s.x; const dy = (s.target[1] - s.y) * 2; // the ground is squashed 2:1
        const d = Math.hypot(dx, dy);
        if (d < 1) { s.target = null; play(s, 'idle'); refresh(); }
        else { s.dir = directionFor(dx, dy / 2, s.u.dirs); const k = Math.min(d, SPEED * dt) / d; s.x += dx * k; s.y += (dy * k) / 2; }
      }
      const a = s.u.index.anims[s.anim];
      if (!a.loop && s.then && t - s.t0 >= a.ms * a.length) { s.anim = s.then; s.t0 = t; s.then = null; refresh(); }
    }
    const x = field.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(ground, 0, 0, FIELD.w * FIELD.scale, FIELD.h * FIELD.scale);
    const sc = FIELD.scale;
    // the chosen soldier's ring on the ground
    const c = soldiers[chosen];
    x.strokeStyle = 'rgba(255, 230, 150, 0.7)'; x.lineWidth = 2;
    x.beginPath(); x.ellipse(c.x * sc, c.y * sc, 11 * sc, 4 * sc, 0, 0, Math.PI * 2); x.stroke();
    for (const s of [...soldiers].sort((p, q) => p.y - q.y)) {
      const ms = reduced && s.anim === 'idle' ? 0 : t - s.t0;
      s.u.draw(x, s.anim, s.dir, s.u.frameAt(s.anim, ms), s.x * sc, s.y * sc, sc);
    }
    for (const r of rings) {
      const a = r.u.index.anims[ringAnim];
      const W = a.frame.w * r.u.dirs; const H = a.frame.h;
      if (r.c.width !== W * 2) { r.c.width = W * 2; r.c.height = H * 2; }
      const g = r.c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, r.c.width, r.c.height);
      const i = reduced ? 0 : r.u.frameAt(ringAnim, t % (a.ms * a.length + (a.loop ? 0 : 600)));
      for (let d = 0; d < r.u.dirs; d++) r.u.draw(g, ringAnim, d, i, (d * a.frame.w + a.origin.x) * 2, a.origin.y * 2, 2);
    }
    requestAnimationFrame(frame);
  }
  refresh(); requestAnimationFrame(frame);
}

// Trampled mud with a few grass tufts, the same every time.
function groundPattern(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = '#96846a'; x.fillRect(0, 0, w, h);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 900; i++) { x.fillStyle = rnd() < 0.5 ? '#8a7860' : '#a08e72'; x.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 2, 1); }
  for (let i = 0; i < 70; i++) { const gx = Math.floor(rnd() * w); const gy = Math.floor(rnd() * h); x.fillStyle = '#7d8a52'; x.fillRect(gx, gy, 1, 2); x.fillRect(gx + 2, gy + 1, 1, 1); x.fillStyle = '#a8b078'; x.fillRect(gx + 1, gy, 1, 1); }
  return c;
}

boot().catch((err) => { document.getElementById('vx').textContent = `The gallery could not start: ${err.message}`; });
