// Sprite Forge projects: plain JSON in the Woodland sprite format.
//
// A project holds the shared palette, the grid and margins, the animation
// timelines (each frame a pose recipe) and the units, each made of layers of
// pixel rows. Nothing here touches the page, so the tests run it in Node.

import { ENGINE_ORDER } from './engine.js';

export const FORMAT = 'sprite-forge/1';
export const ANIMS = ['idle', 'walk', 'attack', 'hurt'];
/** Optional animations a unit may have as well (death ends on a frame that holds; charge is a second attack). */
export const EXTRA_ANIMS = ['death', 'charge'];
/** The animations one unit has: the four every unit has, then any extras it was given. */
export const animsOf = (p, unitId) => ANIMS.concat(EXTRA_ANIMS.filter((a) => p.units[unitId]?.anims?.[a] && p.timelines[p.units[unitId].anims[a]]));
export const LEG_KEYS = ['stand', 'a', 'b'];
// Every layer slot the editor knows, in the default draw order (legs come as three variants).
export const LAYER_SLOTS = ['shadow', 'back', 'tail', 'legs.stand', 'legs.a', 'legs.b', 'body', 'shield', 'weapon'];
// Letters a palette may use (not '.', which is empty, or 'E', which is the eye).
export const LETTERS = 'ABCDFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#$%&*+=?@^~';

export const clone = (v) => JSON.parse(JSON.stringify(v));

/** A blank project with one empty unit, ready to draw. */
export function blankProject(name = 'new-set') {
  const p = {
    format: FORMAT, name, title: 'New set',
    grid: { w: 20, h: 24, ox: 5, oy: 10, right: 20, bottom: 0, px: 8 },
    palette: { K: '#2e2618', s: 'rgba(20,14,8,0.28)', M: '#c3c8cf', m: '#8d949e', W: '#f4f6f8', w: 'rgba(255,255,255,0.65)', q: 'rgba(255,244,200,0.9)', y: '#ffe680', Y: '#d9b44a', B: '#6b4423', R: '#c0392b', P: '#8a5a2b', O: '#e0782f', o: '#b9531a' },
    flat: 'KsWwyq', keep: 'swq', open: 'Ks', outline: 'K', shading: true,
    speeds: { idle: 150, walk: 110, attack: 95, hurt: 120 },
    timelines: {
      idle: { name: 'Idle', kind: 'idle', frames: [{ legs: 'stand' }, { legs: 'stand', bob: -1 }] },
      walk: { name: 'Walk', kind: 'walk', frames: [{ legs: 'a' }, { legs: 'stand', bob: -1 }, { legs: 'b' }, { legs: 'stand', bob: -1 }] },
      swing: { name: 'Sword swing', kind: 'attack', frames: [{ legs: 'stand', body: [-1, 0], strike: { hand: [-2, -5], deg: -115 } }, { legs: 'a', body: [3, 0], strike: { hand: [4, 1], deg: 35, smear: [-115, 35], spark: true } }, { legs: 'stand' }] },
      hurt: { name: 'Hurt', kind: 'hurt', frames: [{ legs: 'stand', flash: true, body: [-1, 0] }, { legs: 'stand', body: [-1, 0] }, { legs: 'stand', flash: true }, { legs: 'stand' }] },
    },
    units: {},
  };
  p.units.unit = blankUnit('New unit');
  return p;
}

export function blankUnit(name) {
  return {
    name, lid: 'K', ear: { maxRow: 2, minX: 11 },
    strike: { kind: 'sword', hand: [16, 12], skin: 'O', pennant: false },
    anims: { idle: 'idle', walk: 'walk', attack: 'swing', hurt: 'hurt' },
    layers: { shadow: { y: 22, rows: ['....ssssssssss......'] }, body: { y: 0, rows: [] }, legs: { stand: { y: 18, rows: [] }, a: { y: 18, rows: [] }, b: { y: 18, rows: [] } } },
  };
}

/** Fill in anything missing, so older or hand-edited projects still open. Returns a new object. */
export function normalise(input) {
  if (!input || typeof input !== 'object') throw new Error('Not a Sprite Forge project');
  if (!input.units || !input.palette) throw new Error('This file has no units or palette, so it is not a Sprite Forge project');
  const p = clone(input);
  const d = blankProject();
  p.format = FORMAT;
  p.name = String(p.name || 'set').replace(/[^\w-]+/g, '-').toLowerCase() || 'set';
  p.title = p.title || p.name;
  p.grid = { ...d.grid, ...(p.grid || {}) };
  for (const k of ['flat', 'keep', 'open', 'outline']) if (typeof p[k] !== 'string') p[k] = d[k];
  if (typeof p.shading !== 'boolean') p.shading = true;
  p.speeds = { ...d.speeds, ...(p.speeds || {}) };
  p.timelines = p.timelines || {};
  for (const a of ANIMS) if (!Object.values(p.timelines).some((t) => t.kind === a)) p.timelines[a] = clone(d.timelines[a === 'attack' ? 'swing' : a]);
  for (const t of Object.values(p.timelines)) { t.frames = (t.frames || []).length ? t.frames : [{ legs: 'stand' }]; t.name = t.name || 'Timeline'; }
  for (const [id, u] of Object.entries(p.units)) {
    u.name = u.name || id;
    u.lid = u.lid || p.outline;
    u.ear = u.ear || { maxRow: 2, minX: 11 };
    u.strike = { kind: 'sword', hand: [16, 12], skin: p.outline, pennant: false, ...(u.strike || {}) };
    u.anims = u.anims || {};
    for (const a of ANIMS) {
      if (!p.timelines[u.anims[a]]) u.anims[a] = Object.keys(p.timelines).find((k) => p.timelines[k].kind === a);
    }
    u.layers = u.layers || {};
    u.layers.legs = u.layers.legs || {};
    for (const k of Object.keys(u.layers)) if (u.layers[k] === null) delete u.layers[k];
    if (u.order) u.order = u.order.filter((n) => ENGINE_ORDER.includes(n)).concat(ENGINE_ORDER.filter((n) => !u.order.includes(n)));
  }
  return p;
}

/** Read a layer slot such as 'body' or 'legs.a'. */
export function getLayer(u, slot) {
  if (slot.startsWith('legs.')) return u.layers.legs ? u.layers.legs[slot.slice(5)] || null : null;
  return u.layers[slot] || null;
}
export function setLayer(u, slot, layer) {
  if (slot.startsWith('legs.')) { u.layers.legs = u.layers.legs || {}; if (layer) u.layers.legs[slot.slice(5)] = layer; else delete u.layers.legs[slot.slice(5)]; return; }
  if (layer) u.layers[slot] = layer; else delete u.layers[slot];
}
export const slotName = (slot) => slot.split('.')[0];

/** A unit's body grid: its own when it has one (sets can mix sizes), else the set's. */
export const unitGridOf = (p, u) => (u && u.grid ? { ...p.grid, ...u.grid } : p.grid);

/** Set one letter in a layer at body-space x, y, growing the layer up or down when needed. */
export function paint(p, u, slot, x, y, ch) {
  const w = unitGridOf(p, u).w;
  if (x < 0 || x >= w) return false;
  let L = getLayer(u, slot);
  if (!L) { if (ch === '.') return false; L = { y, rows: [] }; setLayer(u, slot, L); }
  if (!L.rows.length) L.y = y;
  const empty = '.'.repeat(w);
  while (y < L.y) { L.rows.unshift(empty); L.y -= 1; }
  while (y >= L.y + L.rows.length) L.rows.push(empty);
  const k = y - L.y;
  const row = L.rows[k].padEnd(w, '.');
  if (row[x] === ch) return false;
  L.rows[k] = row.slice(0, x) + ch + row.slice(x + 1);
  trimLayer(L);
  return true;
}

/** Drop empty rows at the top and bottom of a layer (the top row y moves to match). */
export function trimLayer(L) {
  while (L.rows.length && /^\.*$/.test(L.rows[0])) { L.rows.shift(); L.y += 1; }
  while (L.rows.length && /^\.*$/.test(L.rows[L.rows.length - 1])) L.rows.pop();
}

export function letterAt(p, u, slot, x, y) {
  const L = getLayer(u, slot);
  if (!L || y < L.y || y >= L.y + L.rows.length || x < 0) return '.';
  return L.rows[y - L.y][x] || '.';
}

/** Flood fill inside one layer: every touching pixel of the same letter (empty counts) within the body grid. */
export function fill(p, u, slot, x, y, ch) {
  const { w, h } = unitGridOf(p, u);
  const target = letterAt(p, u, slot, x, y);
  if (target === ch) return 0;
  const seen = new Set(); const stack = [[x, y]]; const cells = [];
  const top = Math.min(0, getLayer(u, slot)?.y ?? 0);
  while (stack.length) {
    const [cx, cy] = stack.pop();
    const key = `${cx},${cy}`;
    if (seen.has(key) || cx < 0 || cx >= w || cy < top || cy >= h) continue;
    seen.add(key);
    if (letterAt(p, u, slot, cx, cy) !== target) continue;
    cells.push([cx, cy]);
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  for (const [cx, cy] of cells) paint(p, u, slot, cx, cy, ch);
  return cells.length;
}

/** Pixels on a straight line (Bresenham), for the line tool. */
export function linePoints(x0, y0, x1, y1) {
  const pts = []; const dx = Math.abs(x1 - x0); const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1; let err = dx + dy;
  for (;;) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return pts;
}

/** Mirror a layer left to right across the body width. */
export function mirrorLayer(p, L) {
  if (!L) return;
  const w = p.grid.w;
  L.rows = L.rows.map((r) => [...r.padEnd(w, '.')].reverse().join(''));
}

/** Move a layer's pixels by dx, dy for good (drawing, not posing). Pixels pushed past the sides are lost. */
export function shiftLayer(p, L, dx, dy) {
  if (!L) return;
  const w = p.grid.w;
  L.y += dy;
  if (dx) L.rows = L.rows.map((r) => { const s = r.padEnd(w, '.'); return dx > 0 ? ('.'.repeat(dx) + s).slice(0, w) : (s.slice(-dx) + '.'.repeat(-dx)).slice(0, w); });
}

/** Change the body grid size. Rows are padded or cut on the right; nothing moves. */
export function resizeGrid(p, w, h) {
  p.grid.w = w; p.grid.h = h;
  for (const u of Object.values(p.units)) {
    for (const L of allLayers(u)) L.rows = L.rows.map((r) => r.padEnd(w, '.').slice(0, w));
  }
}

export function allLayers(u) {
  const out = [];
  for (const [k, v] of Object.entries(u.layers)) {
    if (k === 'legs') { for (const leg of Object.values(v || {})) if (leg) out.push(leg); } else if (v) out.push(v);
  }
  return out;
}

/** Letters a unit uses, so a palette swap only lists what matters. */
export function lettersUsed(u) {
  const set = new Set();
  for (const L of allLayers(u)) for (const r of L.rows) for (const ch of r) if (ch !== '.' && ch !== 'E') set.add(ch);
  if (u.lid) set.add(u.lid);
  if (u.eye) set.add(u.eye);
  if (u.strike && u.strike.skin) set.add(u.strike.skin);
  return [...set].sort();
}

export function freeLetter(p, prefer = '') {
  for (const ch of prefer + LETTERS) if (!(ch in p.palette)) return ch;
  return null;
}

export function letterInUse(p, ch) {
  return Object.values(p.units).some((u) => lettersUsed(u).includes(ch));
}

/** Replace letters in a unit's layers and settings. map: { old: new }. */
export function swapLetters(u, map) {
  const sub = (s) => [...s].map((c) => map[c] || c).join('');
  for (const L of allLayers(u)) L.rows = L.rows.map(sub);
  for (const k of ['lid', 'eye']) if (u[k] && map[u[k]]) u[k] = map[u[k]];
  if (u.strike) {
    if (map[u.strike.skin]) u.strike.skin = map[u.strike.skin];
    if (u.strike.colours) for (const [k, v] of Object.entries(u.strike.colours)) if (map[v]) u.strike.colours[k] = map[v];
  }
}

/**
 * Palette swap into a faction variant: copy a unit, and give every letter whose colour
 * you changed a new palette letter, so the original unit keeps its colours.
 * colours: { letter: '#rrggbb' } for the letters to recolour.
 */
export function makeVariant(p, unitId, newId, newName, colours) {
  const src = p.units[unitId];
  const u = clone(src); u.name = newName;
  const map = {};
  for (const [ch, col] of Object.entries(colours)) {
    if (!col || col === p.palette[ch]) continue;
    const existing = Object.keys(p.palette).find((k) => p.palette[k] === col && !p.flat.includes(k) === !p.flat.includes(ch));
    const to = existing || freeLetter(p);
    if (!to) throw new Error('The palette is full');
    if (!existing) {
      p.palette[to] = col;
      if (p.flat.includes(ch)) p.flat += to;
      if (p.keep.includes(ch)) p.keep += to;
    }
    map[ch] = to;
  }
  swapLetters(u, map);
  p.units[newId] = u;
  return map;
}

/** A unit id that is free: lower case letters, numbers and dashes. */
export function freeId(p, base) {
  const b = String(base).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unit';
  if (!p.units[b] && /^[a-z]/.test(b)) return b;
  const stem = /^[a-z]/.test(b) ? b : `u-${b}`;
  for (let i = 2; ; i++) if (!p.units[`${stem}-${i}`]) return `${stem}-${i}`;
}

// ---- Tidy JSON: one pixel row or pose per line, so files diff well in git ----

export function stringifyProject(p) {
  const lines = (v, ind) => {
    const pad = ' '.repeat(ind);
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      if (v.every((x) => typeof x === 'string') || v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
        return `[\n${v.map((x) => `${pad}  ${JSON.stringify(x)}`).join(',\n')}\n${pad}]`;
      }
      return JSON.stringify(v);
    }
    if (v && typeof v === 'object') {
      const keys = Object.keys(v);
      if (!keys.length) return '{}';
      if (keys.length <= 8 && keys.every((k) => typeof v[k] !== 'object' || v[k] === null || (Array.isArray(v[k]) && v[k].every((x) => typeof x === 'number')))) return JSON.stringify(v);
      return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: ${lines(v[k], ind + 2)}`).join(',\n')}\n${pad}}`;
    }
    return JSON.stringify(v);
  };
  return `${lines(p, 0)}\n`;
}
