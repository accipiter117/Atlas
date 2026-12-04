// Shared kit for the Northern Realms faction packs (tools/gen/forge-northern.mjs).
// Art here is written straight in palette letters (no stand-ins), so what you read is what is drawn:
//   K outline, E eye, s ground shadow, W white, w soft white, q glow, y yellow spark
//   skin 01234 (2 base, 1 shade, 3 light)      cloth A 56789 (7 base, 6 shade, 8 light)
//   cloth B #$%&* (% base, $ shade, & light)   metal +=?@^ (? base, = shade, @ light, ^ shine)
//   leather ~abcd (b base, a shade, c light)   accent efghi (g base, f shade, h light)
// Each faction adds a few letters of its own (hair, flame, frost); see its file.

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => JSON.parse(readFileSync(join(repo, p), 'utf8'));
export const medieval = read('forge/presets/packs/medieval.json');
export const palettes = read('forge/presets/palettes.json');
export const TEMPLATES = Object.fromEntries(['human-infantry', 'heavy', 'quadruped', 'boat', 'rider'].map((t) => [t, read(`forge/presets/templates/${t}.json`)]));
export const clone = (v) => JSON.parse(JSON.stringify(v));

/** Grids for units of other sizes (dims(id) reports them). Margins follow each template. */
export const GRID = Object.fromEntries(Object.entries(TEMPLATES).map(([id, t]) => [id, { w: t.size.w, h: t.size.h, ox: t.margins.ox, oy: t.margins.oy, right: t.margins.right, bottom: t.margins.bottom || 0, px: t.px || 8 }]));

/** Rows placed at x on a grid w wide, starting at body row y: { y, rows }. */
export function P(x, y, rows, w = 24) {
  return { y, rows: rows.map((r) => (('.'.repeat(Math.max(0, x)) + r) + '.'.repeat(w)).slice(0, Math.max(w, x + r.length))) };
}
/** Merge several placed pieces into one layer (later pieces on top). */
export function merge(...pieces) {
  const list = pieces.flat().filter(Boolean);
  const top = Math.min(...list.map((L) => L.y)); const bottom = Math.max(...list.map((L) => L.y + L.rows.length));
  const w = Math.max(...list.map((L) => Math.max(...L.rows.map((r) => r.length))));
  const rows = Array.from({ length: bottom - top }, () => Array(w).fill('.'));
  for (const L of list) L.rows.forEach((r, k) => [...r].forEach((ch, x) => { if (ch !== '.') rows[L.y - top + k][x] = ch; }));
  return { y: top, rows: rows.map((r) => r.join('')) };
}
/** Swap letters in a placed layer. */
export const recol = (L, map) => ({ ...L, rows: L.rows.map((r) => [...r].map((ch) => map[ch] ?? ch).join('')) });
/** Set single pixels [x, y, ch] (body space) on a placed layer, growing it as needed. */
export function dot(L, list) {
  const pts = list.map(([x, y, ch]) => P(x, y, [ch], 1));
  return merge(L, ...pts);
}
/** Move a placed layer. */
export const shift = (L, dx, dy) => ({ ...L, y: L.y + dy, rows: L.rows.map((r) => (dx >= 0 ? '.'.repeat(dx) + r : r.slice(-dx))) });

// ---------- Timelines: every unit gets its own, so idle habits and flicker can differ ----------

/** Pick a template timeline by id (a deep copy). */
export const base = (tpl, id) => clone(TEMPLATES[tpl].timelines[id]);

/**
 * A unit's four (or five) timelines from template ones, each frame passed through
 * edit(frame, i, anim) for habits, flicker and effects. Returns { timelines, anims }.
 */
export function unitTimelines(id, name, { tpl = 'human-infantry', idle = 'idle', walk = 'walk', attack = 'swing', hurt = 'hurt', edit = () => {}, frames = {} } = {}) {
  const src = { idle, walk, attack, hurt };
  const timelines = {}; const anims = {};
  for (const [anim, ref] of Object.entries(src)) {
    const t = typeof ref === 'string' ? base(tpl, ref) : { name: `${name}: ${anim}`, kind: anim, frames: ref };
    if (frames[anim]) t.frames = frames[anim](t.frames);
    t.frames.forEach((f, i) => { edit(f, i, anim); if (f.alt && !Object.keys(f.alt).length) delete f.alt; });
    t.name = `${name}: ${t.name || anim}`; t.kind = anim;
    timelines[`${id}-${anim}`] = t; anims[anim] = `${id}-${anim}`;
  }
  return { timelines, anims };
}
/** Effect pixels that follow the body (bob and lean), for flames, breath and coins. */
export function fxOn(f, pts) {
  const [bx, by] = f.body || [0, 0]; const b = f.bob || 0;
  f.fx = (f.fx || []).concat(pts.map(([x, y, ch]) => [x + bx, y + by + b, ch]));
}
/** Set an alternative drawing for a layer in this frame. */
export const alt = (f, layer, key) => { if (key) f.alt = { ...(f.alt || {}), [layer]: key }; };

/** A cheap repeatable noise in 0..1 from a cell and a seed. */
export const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** A medieval part reused without its own attack timeline (each unit here has its own). */
export function reuse(id, extra = {}) {
  const part = clone(medieval.parts[id]);
  if (part.settings && part.settings.anims) delete part.settings.anims;
  if (part.settings && !Object.keys(part.settings).length) delete part.settings;
  return { ...part, ...extra };
}

export const STRIKE = { blade: '?', edge: '^', guard: 'g', grip: 'a', shaft: 'b', tip: '?', point: '^', pennant: '7' };
export const common = clone(medieval.build.settings);

/**
 * A drawing canvas in body space (x from 0, y from top), for the larger pieces: fill shapes,
 * then outline() adds the dark outline round everything drawn, as the Forge's art has.
 */
export function Canvas(w, h, top = 0, left = 0) {
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  const c = {
    g, w, h, top, left,
    get: (x, y) => g[y - top]?.[x - left],
    set(x, y, ch) { const X = x - left; const Y = y - top; if (X >= 0 && Y >= 0 && X < w && Y < h) g[Y][X] = ch; return c; },
    rect(x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, ch); return c; },
    line(x0, y0, x1, y1, ch) {
      const dx = Math.abs(x1 - x0); const dy = -Math.abs(y1 - y0); const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1; let err = dx + dy;
      for (;;) { c.set(x0, y0, ch); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
      return c;
    },
    /** Paste art rows at x, y ('.' is see-through). */
    rows(x, y, rows) { rows.forEach((r, k) => [...r].forEach((ch, i) => { if (ch !== '.') c.set(x + i, y + k, ch); })); return c; },
    /** Replace one letter with another inside a box (for stripes and shading by hand). */
    swap(x0, y0, x1, y1, from, to) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (c.get(x, y) === from) c.set(x, y, to); return c; },
    outline(ch = 'K', skip = 's') {
      const add = [];
      for (let y = top; y < top + h; y++) for (let x = left; x < left + w; x++) {
        if (c.get(x, y) !== '.') continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const v = c.get(x + dx, y + dy); return v && v !== '.' && v !== ch && !skip.includes(v); })) add.push([x, y]);
      }
      for (const [x, y] of add) c.set(x, y, ch);
      return c;
    },
    /** The canvas as a layer, empty rows trimmed. Wider than the grid is fine (frames have margins). */
    layer() {
      const rows = g.map((r) => r.join(''));
      let a = 0; while (a < rows.length && /^\.*$/.test(rows[a])) a++;
      let b = rows.length; while (b > a && /^\.*$/.test(rows[b - 1])) b--;
      const L = { y: top + a, rows: rows.slice(a, b) };
      if (left) L.x = left;
      return L;
    },
  };
  return c;
}

// ---------- The heavy figure (28 x 34): Jarls and the Hunt King ----------
// Anchors as the heavy template: weapon hand (23, 17), off hand (6, 18), legs from row 26, feet 32.
export const HEAVY_HAND = [23, 17];
/**
 * A heavy torso layer (rows 11 to 25): shoulders, both arms with hands, chest, belt and skirt.
 * c: letters { T chest, t chest shade, S arm, s arm shade, X hand, x hand shade, B belt, b buckle, k skirt },
 * marks: [x, y, ch] painted on top (trim, chains, rings).
 */
export function heavyTorso(c, marks = [], { mail = false } = {}) {
  const k = Canvas(28, 16, 11);
  k.rect(9, 12, 19, 21, c.T).rect(19, 12, 19, 21, c.t).rect(7, 12, 21, 13, c.S);
  k.rect(5, 13, 7, 17, c.S).rect(5, 13, 5, 17, c.s).rect(5, 18, 7, 19, c.X).set(5, 19, c.x);
  k.rect(21, 13, 23, 16, c.S).rect(23, 13, 23, 16, c.s).rect(21, 17, 23, 18, c.X).set(23, 18, c.x);
  k.rect(8, 14, 8, 19, 'K').rect(20, 14, 20, 18, 'K');
  k.rect(9, 22, 20, 22, c.B).set(14, 22, c.b).rect(9, 23, 20, 25, c.k).rect(20, 23, 20, 25, c.t === c.k ? c.k : c.k);
  if (mail) for (let y = 12; y <= 19; y++) for (let x = 5; x <= 23; x++) if (k.get(x, y) === c.S) k.set(x, y, (x + y) % 2 ? '=' : '?');
  for (const [x, y, ch] of marks) k.set(x, y, ch);
  return k.outline().layer();
}
/** Heavy legs (rows 26 to 32): stand, stride and passing. l back leg, L front leg, d and D boots. */
export function heavyLegs(l, L, d, D) {
  const out = {};
  for (const [key, [bx, fx]] of Object.entries({ stand: [[11, 11], [16, 16]], a: [[11, 8], [16, 19]], b: [[11, 8], [16, 19]] })) {
    const c = Canvas(28, 8, 26);
    const [back, front] = key === 'b' ? [fx, bx] : [bx, fx];
    const [lb, lf, db, df] = key === 'b' ? [L, l, D, d] : [l, L, d, D];
    const leg = ([top, bot], ch, boot) => {
      for (let y = 26; y <= 30; y++) { const x = Math.round(top + ((bot - top) * (y - 26)) / 5); c.rect(x, y, x + 1, y, y >= 30 ? boot : ch); }
      const x = bot; c.rect(x, 31, x + 2, 31, boot);
    };
    leg(back, lb, db); leg(front, lf, df);
    out[key] = c.outline().layer();
  }
  return out;
}
/** A heavy head (rows 1 to 10), eye at (17, 5), nose to the right: skin [base, shade, light]. */
export function heavyHead([F, f, L], { beard = null, long = false, grin = false } = {}) {
  const rows = [
    '...KKKKKK....',
    '..KFFFFFFK...',
    '.KLFFFFFFFK..',
    '.KfFFFFFFFK..',
    '.KfFFFFEFFFK.',
    '.KfFFFFFFFFFK',
    '.KffFFFFFFFK.',
    '..KfFFFFFFK..',
    '...KKKKKKK...',
  ].map((r) => r.replace(/F/g, F).replace(/f/g, f).replace(/L/g, L));
  let head = P(10, 1, rows, 28);
  if (beard) {
    const [H, h] = beard;
    const b = Canvas(28, 16, 6);
    b.rect(12, 6, 20, 9, H).rect(13, 10, 19, long ? 15 : 12, H).set(14, 8, h).set(17, 10, h).set(15, 12, h);
    if (long) b.rect(14, 16, 18, 18, H).set(16, 17, h);
    b.rect(15, 6, 19, 6, F).set(17, 6, grin ? 'W' : H);
    if (grin) b.rect(15, 7, 18, 7, 'W');
    head = merge(head, b.outline().layer());
  }
  return head;
}
