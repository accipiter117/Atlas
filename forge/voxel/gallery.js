// Sprite Forge 3D gallery: every unit loaded from its sheet with loader.js, exactly as a game
// would, never rendered here. A strip of ground to march them about on, and a ring of all their
// facings per unit.

import { loadUnit, directionFor } from './loader.js';

const FIELD = { w: 360, h: 200, scale: 2 }; // in art pixels; drawn at 2x
const SPEED = 26; // art pixels a second on the ground
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ANIM_NAMES = { idle: 'Idle', walk: 'Walk', shoot: 'Shoot', attack: 'Attack', hurt: 'Hurt', death: 'Death', rise: 'Rise', dive: 'Dive', run: 'Run', charge: 'Charge', reload: 'Reload', prone: 'Go prone', crawl: 'Crawl' };

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined));
  return e;
};

async function boot() {
  const list = await (await fetch(new URL('sheets/index.json', import.meta.url))).json();
  // Woodland pieces (buildings, flags, markers), their figures and world map scenery stand still: they are not armies.
  const units = await Promise.all(list.units.filter((u) => !u.id.startsWith('woodland-') && !u.id.startsWith('world-')).map((u) => loadUnit(u.id)));
  const now = () => performance.now();

  // ---- Match-ups: the armies of one setting, two sides facing each other ----
  const armyOf = (u) => u.id.split('-').slice(0, 2).join('-'); // ww1-france, witcher-redania
  const THEMES = { ww1: 'Over the Top (WW1)', witcher: 'Witcher armies' };
  const themes = [...new Set(units.map((u) => armyOf(u).split('-')[0]))].sort((a, b) => (b === 'ww1') - (a === 'ww1'));
  let theme = themes.includes('ww1') ? 'ww1' : themes[0];
  let soldiers = []; let chosen = 0; let sideOf = () => 0;
  // Which two armies of the setting face each other (a setting can have many).
  const DEFAULT_SIDES = { ww1: ['ww1-germany', 'ww1-france'], witcher: ['witcher-redania', 'witcher-nilfgaard'] };
  const armiesOf = (t) => [...new Set(units.filter((u) => armyOf(u).startsWith(`${t}-`)).map(armyOf))].sort();
  const pickSides = {};
  const ARMY_NAMES = { 'ww1-germany': 'Germany', 'ww1-france': 'France', 'witcher-redania': 'Redania', 'witcher-nilfgaard': 'Nilfgaard', 'witcher-scoiatael': 'Scoia\'tael', 'witcher-witchers': 'Witchers', 'witcher-guilds': 'Novigrad Guilds', 'witcher-church': 'Church of the Eternal Fire', 'witcher-mahakam': 'Mahakam', 'witcher-skellige': 'Skellige', 'witcher-hunt': 'The Wild Hunt', 'witcher-monsters': 'Monsters' };
  const armyName = (a) => ARMY_NAMES[a] || a.split('-').slice(1).join(' ').replace(/^./, (c) => c.toUpperCase());
  const leftSel = el('select', { 'aria-label': 'Army on the left', onchange: () => { pickSides[theme][0] = leftSel.value; setTheme(theme); } });
  const rightSel = el('select', { 'aria-label': 'Army on the right', onchange: () => { pickSides[theme][1] = rightSel.value; setTheme(theme); } });
  const attackOf = (u) => (u.index.anims.shoot ? 'shoot' : 'attack');

  // ---- The field ----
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
  const pickBox = el('div', { class: 'seg' });
  let pick = [];
  // The nearest soldier of the other side is the target.
  const foe = (s) => soldiers.filter((o) => sideOf(o.u) !== sideOf(s.u) && o.anim !== 'death').sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0] || s;
  const act = (label, fn) => el('button', { onclick: () => { fn(soldiers[chosen], foe(soldiers[chosen])); refresh(); } }, label);
  const actions = [
    act('Attack', (s, o) => { if (s.anim === 'death') return; s.target = null; face(s, o); play(s, attackOf(s.u)); }),
    act('Hurt', (s) => { if (s.anim !== 'death') { s.target = null; play(s, 'hurt'); } }),
    act('Fall', (s) => { s.target = null; play(s, 'death', null); }),
    act('Stand up', (s) => { play(s, 'idle'); }),
  ];
  const state = el('p', { class: 'vx-facts', 'aria-live': 'polite' });

  // ---- The rings: every facing of every unit, for one animation ----
  let ringAnim = 'walk';
  const ringSeg = el('div', { class: 'seg' }); let ringBtns = [];
  const ringBox = el('div'); let rings = [];
  const themeBtns = themes.map((t) => el('button', { 'data-theme': t, onclick: () => setTheme(t) }, THEMES[t] || t));

  function setTheme(t) {
    theme = t;
    const all = armiesOf(t);
    if (!pickSides[t]) pickSides[t] = (DEFAULT_SIDES[t] || []).every((a) => all.includes(a)) ? [...DEFAULT_SIDES[t]] : [all[0], all[1] || all[0]];
    const armies = pickSides[t];
    for (const [sel, i] of [[leftSel, 0], [rightSel, 1]]) { sel.textContent = ''; sel.append(...all.map((a) => el('option', { value: a, selected: a === armies[i] }, armyName(a)))); }
    const mine = units.filter((u) => armies.includes(armyOf(u)));
    // The first army on the left facing east, the second on the right facing west.
    sideOf = (u) => armies.indexOf(armyOf(u));
    soldiers = [];
    armies.forEach((army, s) => { const list = mine.filter((u) => armyOf(u) === army); const gap = Math.min(32, 130 / Math.max(1, list.length - 1)); list.forEach((u, i) => soldiers.push({ u, x: s ? 250 - (i % 2) * 24 : 110 + (i % 2) * 24, y: 50 + i * gap, dir: s ? 4 : 0, anim: 'idle', t0: now(), target: null, then: null })); });
    chosen = Math.max(0, soldiers.findIndex((x) => x.u.id === 'ww1-france-poilu'));
    pick = soldiers.map((x, i) => el('button', { 'data-unit': x.u.id, onclick: () => { chosen = i; refresh(); } }, x.u.name.replace(/ \(.*\)/, '')));
    pickBox.textContent = ''; pickBox.append(...pick);
    const anims = Object.keys(mine[0].index.anims);
    if (!anims.includes(ringAnim)) ringAnim = 'walk';
    ringBtns = anims.map((a) => el('button', { 'data-anim': a, onclick: () => { ringAnim = a; refresh(); } }, mine[0].index.animNames?.[a] || ANIM_NAMES[a] || a));
    ringSeg.textContent = ''; ringSeg.append(...ringBtns);
    rings = mine.map((u) => {
      const c = el('canvas', { class: 'vx-ringstrip', 'aria-label': `${u.name} in every direction` });
      return { u, c, card: el('figure', { class: 'vx-card' }, c, el('figcaption', {}, el('b', {}, u.name), ` · ${u.dirs} directions · ${Object.keys(u.index.anims).length} animations`)) };
    });
    ringBox.textContent = ''; ringBox.append(...rings.map((r) => r.card));
    refresh();
  }

  const root = document.getElementById('vx');
  root.textContent = '';
  root.append(
    el('header', { class: 'vx-top' }, el('h1', {}, 'Sprite Forge 3D gallery'),
      el('a', { href: 'preview.html' }, 'Preview'), el('a', { href: '../index.html' }, 'Back to the Forge'),
      el('p', { class: 'hint' }, 'Every unit here is loaded from its sprite sheet, the way a game would load it. Pick a setting and a soldier, then tap the ground to march him there, or make him attack the nearest enemy, flinch, fall or stand up again.')),
    el('div', { class: 'row wrap vx-themes' }, el('div', { class: 'seg' }, themeBtns), el('label', {}, 'Left ', leftSel), el('label', {}, 'Right ', rightSel)),
    el('div', { class: 'vx-main' },
      el('div', {}, field, state),
      el('aside', { class: 'vx-side' },
        el('section', { class: 'panel' }, el('h3', {}, 'Soldier'), pickBox),
        el('section', { class: 'panel' }, el('h3', {}, 'Orders'), el('div', { class: 'row wrap' }, actions)))),
    el('section', { class: 'panel vx-rings' }, el('h3', {}, 'Every facing'), ringSeg, ringBox));

  function refresh() {
    themeBtns.forEach((b) => b.classList.toggle('on', b.dataset.theme === theme));
    pick.forEach((b, i) => b.classList.toggle('on', i === chosen));
    ringBtns.forEach((b) => b.classList.toggle('on', b.dataset.anim === ringAnim));
    const s = soldiers[chosen];
    state.textContent = `${s.u.name}: ${s.u.index.animNames?.[s.anim] || ANIM_NAMES[s.anim] || s.anim}, facing ${s.u.index.directions[s.dir]}.`;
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
      // A unit without the chosen move (the Hunt's portal has no attack) shows its idle instead.
      const ra = r.u.index.anims[ringAnim] ? ringAnim : r.u.index.anims.idle ? 'idle' : Object.keys(r.u.index.anims)[0];
      const a = r.u.index.anims[ra];
      const W = a.frame.w * r.u.dirs; const H = a.frame.h;
      if (r.c.width !== W * 2) { r.c.width = W * 2; r.c.height = H * 2; }
      const g = r.c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, r.c.width, r.c.height);
      const i = reduced ? 0 : r.u.frameAt(ra, t % (a.ms * a.length + (a.loop ? 0 : 600)));
      for (let d = 0; d < r.u.dirs; d++) r.u.draw(g, ra, d, i, (d * a.frame.w + a.origin.x) * 2, a.origin.y * 2, 2);
    }
    requestAnimationFrame(frame);
  }
  setTheme(theme); requestAnimationFrame(frame);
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
