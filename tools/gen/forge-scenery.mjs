// Builds the map scenery for the Sprite Forge: a "Map scenery" template and three packs
// drawn for a Witcher-style world map (buildings, mountains and trees), each piece in the
// seasons it needs. Everything is drawn here in code from simple shapes, so it is all
// original art; open a pack in the Forge to repaint any piece by hand.
//
// The pieces are drawn at twice the detail of the world map (one sprite pixel is half a map
// pixel), so they hold up when the map is zoomed in.
//
// Run: node tools/gen/forge-scenery.mjs [folder]
// With a folder, it also writes a sprites.js module and project JSON per pack into it
// (the Root world map reads world/sprites/ in accipiter117/Root).

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringifyProject } from '../../forge/core/project.js';
import { projectFromPack, checkPack } from '../../forge/core/presets.js';
import { generateModule } from '../../forge/core/generate.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LICENCE = 'Original art by the owner of Atlas, MIT';
const CREDITS = 'Drawn for the Sprite Forge (accipiter117/Atlas) in code from simple shapes; original designs, not copies of any book, game or artwork';

// ---------- A tiny letter canvas ----------
function rng(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
class Grid {
  constructor(w, h) { this.w = w; this.h = h; this.c = Array.from({ length: h }, () => Array(w).fill('.')); }
  set(x, y, ch) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y][x] = ch; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.c[y][x] : '.'; }
  rect(x, y, w, h, ch) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch); }
  // A block with a one-pixel ink edge, lit on the left and shaded on its right part.
  block(x, y, w, h, light, dark, frac = 0.62) {
    this.rect(x - 1, y - 1, w + 2, h + 2, 'K');
    const split = Math.round(w * frac);
    this.rect(x, y, split, h, light); this.rect(x + split, y, w - split, h, dark);
  }
  // Battlements along the top of a wall.
  crenels(x, y, w, ch) { for (let i = 0; i < w; i += 2) { this.set(x + i, y - 1, ch); this.set(x + i, y - 2, 'K'); this.set(x + i - 1, y - 2, i ? this.get(x + i - 1, y - 2) : 'K'); } this.set(x - 1, y - 1, 'K'); this.set(x + w, y - 1, 'K'); for (let i = 1; i < w; i += 2) this.set(x + i, y - 1, 'K'); }
  // A gable seen from the front: rows narrowing to the ridge, lit left, shaded right.
  gable(cx, baseY, w, rows, L, D) {
    for (let k = 0; k < rows; k++) {
      const ww = w - 2 * k; if (ww < 1) break;
      const x0 = cx - Math.floor(ww / 2); const l = Math.ceil(ww / 2);
      this.set(x0 - 1, baseY - k, 'K'); this.set(x0 + ww, baseY - k, 'K');
      for (let i = 0; i < ww; i++) this.set(x0 + i, baseY - k, i < l ? L : D);
      if (k === rows - 1 || ww - 2 < 1) for (let i = -1; i <= ww; i++) this.set(x0 + i, baseY - k - 1, 'K');
    }
  }
  // A pointed tower roof.
  cone(cx, baseY, w, h, L, D) {
    for (let k = 0; k < h; k++) {
      const ww = Math.max(1, Math.round(w * (1 - k / h)));
      const x0 = cx - Math.floor(ww / 2);
      this.set(x0 - 1, baseY - k, 'K'); this.set(x0 + ww, baseY - k, 'K');
      for (let i = 0; i < ww; i++) this.set(x0 + i, baseY - k, i < Math.ceil(ww / 2) ? L : D);
    }
    this.set(cx, baseY - h, 'K');
  }
  line(x0, y0, x1, y1, ch) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, ch); }
  disc(cx, cy, rx, ry, ch) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, ch); }
  // An ink edge round everything drawn so far (outside cells next to a drawn one).
  outline(ch = 'K', skip = 's') {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.c[y][x] !== '.') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.get(x + dx, y + dy); if (n !== '.' && n !== ch && !skip.includes(n)) { add.push([x, y]); break; } }
    }
    for (const [x, y] of add) this.c[y][x] = ch;
  }
  map(f) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.c[y][x] = f(this.c[y][x], x, y); }
  layer() {
    const rows = this.c.map((r) => r.join(''));
    let y = 0; while (y < rows.length && /^\.*$/.test(rows[y])) y++;
    let e = rows.length; while (e > y && /^\.*$/.test(rows[e - 1])) e--;
    return y >= e ? null : { y, rows: rows.slice(y, e) };
  }
}
const shadowLayer = (w, h, sw, y) => { const g = new Grid(w, h); const x0 = Math.round((w - sw) / 2); for (let i = 0; i < sw; i++) { g.set(x0 + i, y, 's'); if (i > 1 && i < sw - 2) g.set(x0 + i, y + 1, 's'); } return g.layer(); };

// ---------- Pack plumbing ----------
function makePack(id, title, text, palette, opts) {
  return { format: 'sprite-forge-pack/1', id, title, template: 'scenery', text, licence: LICENCE, credits: CREDITS, palette, flat: opts.flat, keep: opts.keep || 'swq', open: 'Ks', outline: 'K', shading: opts.shading !== false, speeds: { idle: opts.idleMs || 160, walk: 160, attack: 160, hurt: 120 }, timelines: {}, parts: {}, units: {} };
}
const SLOT = { shadow: 'shadow', back: 'rear', tail: 'sway', body: 'main', shield: 'front' };
const PHASES = [0, 0.8, 1.6, 2.4, 3.1, 2.4, 1.6, 0.8];
function stillTimelines(pack) {
  pack.timelines.still = { name: 'Sway', kind: 'idle', frames: PHASES.map((tailPhase) => ({ legs: 'stand', tailPhase })) };
  pack.timelines.hold = { name: 'Hold', kind: 'walk', frames: [{ legs: 'stand' }] };
  pack.timelines.nudge = { name: 'Nudge', kind: 'attack', frames: [{ legs: 'stand' }, { legs: 'stand', bob: -1 }, { legs: 'stand' }] };
  pack.timelines.knock = { name: 'Knock', kind: 'hurt', frames: [{ legs: 'stand', flash: true }, { legs: 'stand' }] };
}
/**
 * One piece of scenery. layers: { shadow, back, tail, body, shield } as Grids (or layers).
 * map: where the world map puts its own living bits (flag, smoke, mill sails, forge glow),
 * in body pixels. Chimney smoke also drifts up in the piece's own idle animation.
 */
function piece(pack, id, name, w, h, layers, map = {}) {
  const ids = [];
  for (const [layerName, L] of Object.entries(layers)) {
    const lay = L instanceof Grid ? L.layer() : L; if (!lay) continue;
    const pid = `${id}-${layerName}`;
    pack.parts[pid] = { name: `${name}: ${layerName}`, slot: SLOT[layerName], layers: { [layerName]: lay } };
    ids.push(pid);
  }
  let idle = 'still';
  if (map.smoke && map.smoke.length) {
    idle = `${id}-idle`;
    pack.timelines[idle] = { name: `${name}: idle`, kind: 'idle', frames: PHASES.map((tailPhase, f) => ({ legs: 'stand', tailPhase, fx: map.smoke.flatMap(([x, y], i) => [[x + ((f + i) % 3 === 0 ? 1 : 0), y - 1 - ((f + i * 3) % 8), 'w'], [x + 1, y - 2 - ((f + i * 3 + 4) % 8), 'w']]) })) };
  }
  pack.units[id] = { name, parts: ids, settings: { grid: { w, h, ox: 2, oy: 10, right: 2, bottom: 0 }, ear: { maxRow: -1, minX: 99 }, anims: { idle, walk: 'hold', attack: 'nudge', hurt: 'knock' }, map } };
}

// =====================================================================================
// Buildings
// =====================================================================================
const BP = {
  K: '#231d16', s: 'rgba(14,10,6,0.32)', w: 'rgba(220,218,212,0.7)', q: 'rgba(255,170,60,0.95)', y: '#ffd968', k: '#2b2520', d: '#3a2618',
  A: '#b3ab9e', a: '#8f887c', b: '#6e685e', // grey stone
  X: '#ece6d8', x: '#cdc5b3', c: '#a9a08e', // white stone
  V: '#9aa0a8', v: '#7a8088', // cold northern stone
  P: '#d6c8a6', p: '#b4a582', // plaster
  T: '#4a3220', t: '#6e4c2c', u: '#8a6a44', // timber, wood, planks
  R: '#9a3d2c', r: '#702a1f', // tiles
  S: '#56657a', z: '#3a4656', // slate
  H: '#a88a4c', h: '#7a6234', // thatch
  B: '#4a6ea8', n: '#2f4c7e', // blue roofs
  G: '#5f7c44', g: '#435a30', // turf
  L: '#6e737c', l: '#4e535b', // lead
  W: '#f2f5f7', U: '#d2dae0', // snow
  F: '#a3262b', f: '#e6e0d4', O: '#3a2a1a', Y: '#d9b44a', // flag, pole, gold
  M: '#787c82', m: '#55595f', N: '#9aa0a6', // mountain rock
  e: '#4f7a36', j: '#3a5e28', J: '#6e9a4a', i: '#6a4a2e', I: '#8e6c46', // leaves and bark
};
const ROOF = { tile: ['R', 'r'], slate: ['S', 'z'], thatch: ['H', 'h'], blue: ['B', 'n'], turf: ['G', 'g'], lead: ['L', 'l'] };
const SNOW = { R: 'W', r: 'U', S: 'W', z: 'U', H: 'W', h: 'U', B: 'W', n: 'U', G: 'W', g: 'U', L: 'W', l: 'U' };
const winterOf = (g) => { const o = new Grid(g.w, g.h); o.c = g.c.map((r) => r.slice()); o.map((ch, x, y) => { if (!SNOW[ch]) return ch; return SNOW[ch]; }); return o; };
// Window: lit or dark; a door with a rounded top.
const win = (g, x, y, lit) => { g.set(x, y, lit ? 'y' : 'k'); g.set(x, y + 1, lit ? 'y' : 'k'); };
const door = (g, x, y, w, h) => { g.rect(x, y + 1, w, h - 1, 'd'); for (let i = 1; i < w - 1; i++) g.set(x + i, y, 'd'); g.set(x, y, 'K'); g.set(x + w - 1, y, 'K'); };
// A round tower: body with slits, then a cone roof.
function tower(g, cx, baseY, w, h, st, roof, roofH, rand) {
  g.block(cx - Math.floor(w / 2), baseY - h, w, h, st[0], st[1], 0.55);
  for (let yy = baseY - h + 4; yy < baseY - 3; yy += 6) win(g, cx - 1, yy, rand() < 0.4);
  if (roof) g.cone(cx, baseY - h - 1, w + 2, roofH, roof[0], roof[1]);
  else g.crenels(cx - Math.floor(w / 2), baseY - h, w, st[0]);
}
// A castle: curtain wall, two corner towers, a gatehouse and a tall keep with a turret and a flag.
function castle(w, h, o) {
  const rand = rng(o.seed || 1);
  const g = new Grid(w, h); const st = o.stone || ['A', 'a']; const roof = ROOF[o.roof || 'slate'];
  const base = h - 3; const wallH = Math.round(h * 0.36); const tw = Math.max(7, Math.round(w * 0.15));
  // keep, behind the wall
  const kw = Math.round(w * 0.32); const kh = Math.round(h * 0.62); const kx = Math.round(w / 2 - kw / 2) + (o.keepShift || 0);
  g.block(kx, base - kh, kw, kh, st[0], st[1]);
  g.crenels(kx, base - kh, kw, st[0]);
  for (let yy = base - kh + 4; yy < base - wallH - 2; yy += 6) for (let xx = kx + 2; xx < kx + kw - 2; xx += 4) win(g, xx, yy, rand() < 0.45);
  // a turret on the keep's left corner
  const turX = kx + 3; const turTop = base - kh - Math.round(h * 0.12);
  g.block(turX - 2, turTop, 5, base - kh - turTop + 1, st[0], st[1], 0.6); g.cone(turX, turTop - 1, 7, Math.round(h * 0.1), roof[0], roof[1]);
  // the flag on the keep
  const pole = kx + Math.round(kw * 0.65); for (let yy = base - kh - 9; yy < base - kh - 1; yy++) g.set(pole, yy, 'O');
  // curtain wall and towers
  const wx0 = Math.round(tw / 2) + 1; const wx1 = w - Math.round(tw / 2) - 2;
  g.block(wx0, base - wallH, wx1 - wx0, wallH, st[0], st[1], 0.7);
  g.crenels(wx0, base - wallH, wx1 - wx0, st[0]);
  for (let xx = wx0 + 3; xx < wx1 - 2; xx += 5) if (Math.abs(xx - w / 2) > 6) g.set(xx, base - wallH + 4, 'k');
  tower(g, Math.round(tw / 2) + 1, base, tw, wallH + Math.round(h * 0.12), st, roof, Math.round(tw * 1.1), rand);
  tower(g, w - Math.round(tw / 2) - 2, base, tw, wallH + Math.round(h * 0.12), st, roof, Math.round(tw * 1.1), rand);
  // gatehouse
  const gw = Math.max(9, Math.round(w * 0.2)); const gx = Math.round(w / 2 - gw / 2);
  g.block(gx, base - wallH - 4, gw, wallH + 4, st[0], st[1]); g.crenels(gx, base - wallH - 4, gw, st[0]);
  door(g, gx + Math.round(gw / 2) - 2, base - 7, 5, 7);
  if (o.extraTowers) for (const fx of [0.32, 0.68]) tower(g, Math.round(w * fx), base - 2, 5, Math.round(h * 0.5), st, roof, 6, rand);
  const flag = new Grid(w, h); for (let yy = 0; yy < 4; yy++) for (let xx = 1; xx <= 6; xx++) flag.set(pole + xx, base - kh - 9 + yy, yy === 1 || yy === 2 ? (xx > 1 && xx < 6 ? 'f' : 'F') : 'F');
  flag.outline();
  return { body: g, tail: flag, shadow: shadowLayer(w, h, Math.round(w * 0.9), base + 1), map: { flag: [pole + 1, base - kh - 9], smoke: [[kx + kw - 3, base - kh - 3]] } };
}
function manor(w, h, o) {
  const rand = rng(o.seed || 3); const g = new Grid(w, h); const st = o.stone || ['A', 'a']; const roof = ROOF[o.roof || 'tile'];
  const base = h - 3; const wallH = Math.round(h * 0.28);
  const kw = Math.round(w * 0.36); const kx = Math.round(w / 2 - kw / 2); const kh = Math.round(h * 0.55);
  g.block(kx, base - kh, kw, kh, st[0], st[1]); g.gable(kx + Math.floor(kw / 2), base - kh - 1, kw + 2, Math.ceil(kw / 2) + 1, roof[0], roof[1]);
  for (let xx = kx + 2; xx < kx + kw - 2; xx += 4) win(g, xx, base - kh + 4, rand() < 0.5);
  g.block(3, base - wallH, w - 7, wallH, st[0], st[1], 0.7); g.crenels(3, base - wallH, w - 7, st[0]);
  tower(g, 4, base, 6, wallH + 6, st, roof, 6, rand); tower(g, w - 5, base, 6, wallH + 6, st, roof, 6, rand);
  door(g, Math.round(w / 2) - 2, base - 6, 4, 6);
  const pole = kx + kw - 2; for (let yy = base - kh - 14; yy < base - kh - Math.ceil(kw / 2) - 1; yy++) g.set(pole, yy, 'O');
  const flag = new Grid(w, h); for (let yy = 0; yy < 3; yy++) for (let xx = 1; xx <= 5; xx++) flag.set(pole + xx, base - kh - 14 + yy, yy === 1 && xx > 1 && xx < 5 ? 'f' : 'F'); flag.outline();
  return { body: g, tail: flag, shadow: shadowLayer(w, h, Math.round(w * 0.85), base + 1), map: { flag: [pole + 1, base - kh - 14], smoke: [[kx + 2, base - kh - 4]] } };
}
function fort(w, h, o) {
  const g = new Grid(w, h); const st = o.stone || ['A', 'a']; const base = h - 3;
  g.block(2, base - 7, w - 5, 7, st[0], st[1], 0.7); g.crenels(2, base - 7, w - 5, st[0]);
  const tw = 9; const tx = Math.round(w / 2 - tw / 2); const th = h - 12;
  g.block(tx, base - th, tw, th, st[0], st[1]); g.crenels(tx, base - th, tw, st[0]);
  win(g, tx + 2, base - th + 4, true); win(g, tx + 6, base - th + 9, false); door(g, Math.round(w / 2) - 1, base - 5, 3, 5);
  const pole = tx + tw - 2; for (let yy = base - th - 8; yy < base - th - 2; yy++) g.set(pole, yy, 'O');
  const flag = new Grid(w, h); for (let yy = 0; yy < 3; yy++) for (let xx = 1; xx <= 5; xx++) flag.set(pole + xx, base - th - 8 + yy, yy === 1 && xx > 1 && xx < 5 ? 'f' : 'F'); flag.outline();
  return { body: g, tail: flag, shadow: shadowLayer(w, h, w - 4, base + 1), map: { flag: [pole + 1, base - th - 8] } };
}
function mageTower(w, h, o) {
  const g = new Grid(w, h); const st = o.stone || ['X', 'x']; const base = h - 3; const tw = 8; const tx = Math.round(w / 2 - tw / 2);
  const th = h - 16;
  g.block(tx - 1, base - 6, tw + 2, 6, st[0], st[1]);
  g.block(tx, base - th, tw, th - 5, st[0], st[1], 0.55);
  for (let yy = base - th + 4; yy < base - 8; yy += 7) { g.set(tx + 2, yy, 'y'); g.set(tx + 2, yy + 1, 'y'); g.set(tx + 5, yy + 3, 'k'); }
  g.rect(tx - 1, base - th + 1, tw + 2, 1, st[1]); // a balcony ring
  g.cone(Math.round(w / 2), base - th - 1, tw + 4, 12, 'B', 'n'); g.set(Math.round(w / 2), base - th - 14, 'Y');
  door(g, Math.round(w / 2) - 1, base - 4, 3, 4);
  return { body: g, shadow: shadowLayer(w, h, tw + 4, base + 1), map: { smoke: [[Math.round(w / 2), base - th - 14]], magic: true } };
}
function temple(w, h, o) {
  const g = new Grid(w, h); const base = h - 3; const roof = ROOF.lead;
  const nw = w - 8; const nx = 3; const nh = Math.round(h * 0.32);
  g.block(nx, base - nh, nw, nh, 'A', 'a'); g.gable(nx + Math.floor(nw / 2), base - nh - 1, nw + 2, 5, roof[0], roof[1]);
  for (let xx = nx + 3; xx < nx + nw - 2; xx += 4) win(g, xx, base - nh + 3, false);
  door(g, nx + Math.floor(nw / 2) - 2, base - 6, 4, 6);
  const bw = 7; const bx = w - bw - 2; const bh = h - 12;
  g.block(bx, base - bh, bw, bh, 'A', 'a'); g.set(bx + 3, base - bh + 4, 'k'); g.set(bx + 3, base - bh + 5, 'k');
  g.cone(bx + 3, base - bh - 1, bw + 2, 8, roof[0], roof[1]); g.set(bx + 3, base - bh - 10, 'Y'); g.set(bx + 3, base - bh - 11, 'Y'); g.set(bx + 2, base - bh - 10, 'Y'); g.set(bx + 4, base - bh - 10, 'Y');
  return { body: g, shadow: shadowLayer(w, h, w - 2, base + 1), map: {} };
}
function house(w, h, o) {
  const g = new Grid(w, h); const base = h - 2; const roof = ROOF[o.roof || 'tile'];
  const bw = w - 4; const bx = 2; const bh = o.tall ? h - 13 : o.low ? 5 : Math.round(h * 0.42);
  const wall = o.wall || ['P', 'p'];
  g.block(bx, base - bh, bw, bh, wall[0], wall[1], 0.64);
  if (o.timber) { for (let xx = bx; xx < bx + bw; xx += 4) for (let yy = base - bh; yy < base; yy++) g.set(xx, yy, 'T'); for (let xx = bx; xx < bx + bw; xx++) g.set(xx, base - bh + Math.round(bh / 2), 'T'); }
  const rand = rng(o.seed || 7);
  for (let yy = base - bh + 2; yy < base - 3; yy += 4) for (let xx = bx + 1; xx < bx + bw - 1; xx += 4) if (rand() < 0.7) win(g, xx + 1, yy, rand() < 0.4);
  door(g, bx + Math.floor(bw / 2) - (rand() < 0.5 ? 2 : 0), base - 4, 3, 4);
  g.gable(Math.floor(w / 2), base - bh - 1, w, Math.ceil(w / 2) - (o.flat ? 3 : 1), roof[0], roof[1]);
  const smoke = [];
  if (o.chimney) { const cx = bx + 2; const cy = base - bh - Math.round(w / 4) - 2; g.rect(cx - 1, cy - 1, 4, 5, 'K'); g.rect(cx, cy, 2, 4, 'b'); smoke.push([cx + 1, cy - 1]); }
  return { body: g, shadow: shadowLayer(w, h, w - 2, base + 1), map: { smoke } };
}
function longhouse(w, h) {
  const g = new Grid(w, h); const base = h - 2;
  g.block(2, base - 5, w - 4, 5, 'u', 't', 0.6); for (let xx = 4; xx < w - 3; xx += 3) g.set(xx, base - 3, 'T');
  door(g, Math.round(w / 2) - 1, base - 4, 3, 4);
  // the turf roof: a long low hump, with carved gable ends
  for (let k = 0; k < 5; k++) { const x0 = 1 + Math.round(k * 0.6); const x1 = w - 2 - Math.round(k * 0.6); for (let xx = x0; xx <= x1; xx++) g.set(xx, base - 6 - k, xx < (x0 + x1) * 0.55 ? 'G' : 'g'); g.set(x0 - 1, base - 6 - k, 'K'); g.set(x1 + 1, base - 6 - k, 'K'); }
  for (let xx = 3; xx < w - 3; xx++) g.set(xx, base - 11, 'K');
  g.set(0, base - 10, 'O'); g.set(-0 + 1, base - 11, 'O'); g.set(w - 1, base - 10, 'O'); g.set(w - 2, base - 11, 'O');
  return { body: g, shadow: shadowLayer(w, h, w - 2, base + 1), map: { smoke: [[Math.round(w / 2), base - 12]] } };
}
function windmill(w, h) {
  const g = new Grid(w, h); const base = h - 2; const bw = 9;
  for (let k = 0; k < 14; k++) { const ww = bw - Math.floor(k / 5); const x0 = Math.round(w / 2 - ww / 2); g.set(x0 - 1, base - k, 'K'); g.set(x0 + ww, base - k, 'K'); for (let i = 0; i < ww; i++) g.set(x0 + i, base - k, i < ww * 0.6 ? 'P' : 'p'); }
  g.gable(Math.round(w / 2), base - 14, bw, 4, 'h', 'T'); door(g, Math.round(w / 2) - 1, base - 4, 3, 4); win(g, Math.round(w / 2), base - 10, false);
  return { body: g, shadow: shadowLayer(w, h, bw + 2, base + 1), map: { mill: [Math.round(w / 2), base - 15] } };
}
function smallThings(kind, w, h) {
  const g = new Grid(w, h); const base = h - 2;
  if (kind === 'well') { g.block(1, base - 3, w - 2, 3, 'A', 'a'); g.rect(2, base - 3, w - 4, 1, 'z'); for (let yy = base - 9; yy < base - 3; yy++) { g.set(1, yy, 'T'); g.set(w - 2, yy, 'T'); } g.gable(Math.floor(w / 2), base - 9, w, 3, 'H', 'h'); }
  if (kind === 'hay') { g.disc(w / 2 - 0.5, base - 2, w / 2 - 1, 2.6, 'H'); g.rect(2, base - 1, w - 4, 1, 'h'); g.outline(); }
  if (kind === 'cart') { g.block(1, base - 3, w - 3, 2, 'u', 't'); g.set(2, base, 'K'); g.set(w - 3, base, 'K'); }
  return { body: g, map: {} };
}
function palace(w, h) {
  const r = castle(w, h, { stone: ['X', 'x'], roof: 'blue', extraTowers: true, seed: 11 });
  return r;
}
function villa(w, h) {
  const g = new Grid(w, h); const base = h - 2;
  g.block(2, base - 9, w - 12, 9, 'X', 'x'); g.gable(2 + Math.floor((w - 12) / 2), base - 10, w - 10, 4, 'R', 'r');
  g.block(w - 11, base - 14, 8, 14, 'X', 'x'); g.gable(w - 7, base - 15, 10, 4, 'R', 'r');
  for (let xx = 4; xx < w - 12; xx += 4) { g.set(xx, base - 6, 'k'); g.set(xx, base - 5, 'k'); }
  win(g, w - 8, base - 11, true); door(g, w - 8, base - 5, 3, 5);
  // a cypress beside the house
  g.disc(w - 1.5, base - 7, 1.5, 6, 'j'); g.outline();
  return { body: g, shadow: shadowLayer(w, h, w - 2, base + 1), map: { smoke: [[6, base - 14]] } };
}
function witcherKeep(w, h) {
  const g = new Grid(w, h); const base = h - 3; const st = ['A', 'a'];
  // a broken curtain wall with a gap, a tall battered tower and a lower hall
  g.block(2, base - 10, Math.round(w * 0.4), 10, st[0], st[1], 0.7); g.crenels(2, base - 10, Math.round(w * 0.4), st[0]);
  g.block(Math.round(w * 0.58), base - 8, Math.round(w * 0.38), 8, st[0], st[1], 0.7);
  for (let k = 0; k < 4; k++) g.set(Math.round(w * 0.58) + k * 2, base - 9 - (k % 2), st[0]);
  const tx = Math.round(w * 0.3); const tw = 12; const th = h - 10;
  g.block(tx, base - th, tw, th, st[0], st[1]);
  for (let i = 0; i < tw; i++) { const drop = [0, 1, 0, 2, 3, 1, 0, 2, 4, 3, 1, 0][i % 12]; for (let k = 0; k < drop; k++) g.set(tx + i, base - th + k, '.'); g.set(tx + i, base - th + drop, 'K'); }
  for (let yy = base - th + 6; yy < base - 6; yy += 7) win(g, tx + 3, yy, yy % 2 === 0);
  g.block(Math.round(w * 0.62), base - 18, 14, 10, st[0], st[1]); g.gable(Math.round(w * 0.62) + 7, base - 19, 16, 5, 'S', 'z');
  door(g, Math.round(w * 0.62) + 5, base - 6, 4, 6);
  return { body: g, shadow: shadowLayer(w, h, w - 4, base + 1), map: { smoke: [[Math.round(w * 0.62) + 2, base - 22]] } };
}
function ruins(w, h, white) {
  const g = new Grid(w, h); const base = h - 2; const st = white ? ['X', 'x'] : ['A', 'a'];
  const cols = [[2, 9], [7, 14], [12, 6], [18, 11], [24, 5], [w - 5, 8]];
  for (const [x, hh] of cols) { if (x + 3 >= w) continue; g.block(x, base - hh, 3, hh, st[0], st[1], 0.6); }
  g.block(1, base - 2, w - 3, 2, st[0], st[1], 0.7);
  for (let i = 0; i < 6; i++) g.set(3 + i * 4, base - 3, 'e');
  return { body: g, shadow: shadowLayer(w, h, w - 2, base + 1), map: {} };
}
function elvenSpires(w, h) {
  const g = new Grid(w, h); const base = h - 3;
  g.block(3, base - 8, w - 7, 8, 'X', 'x', 0.7);
  for (let xx = 5; xx < w - 5; xx += 5) { door(g, xx, base - 6, 3, 6); }
  const sp = [[0.2, 0.62], [0.42, 0.9], [0.66, 0.72], [0.84, 0.5]];
  for (const [fx, fh] of sp) { const cx = Math.round(w * fx); const sh = Math.round((h - 8) * fh); g.block(cx - 2, base - sh, 4, sh - 7, 'X', 'x', 0.55); g.cone(cx, base - sh - 1, 6, 7, 'X', 'c'); g.set(cx, base - sh - 8, 'Y'); g.set(cx - 1, base - sh + 4, 'y'); }
  return { body: g, shadow: shadowLayer(w, h, w - 4, base + 1), map: {} };
}
function greatTree(w, h) {
  const trunk = new Grid(w, h); const crown = new Grid(w, h); const base = h - 2; const cx = Math.round(w / 2);
  for (let yy = base - 22; yy <= base; yy++) { const ww = 5 + Math.max(0, Math.round((yy - (base - 6)) * 1.2)); for (let i = 0; i < ww; i++) trunk.set(cx - Math.floor(ww / 2) + i, yy, i < ww * 0.55 ? 'I' : 'i'); }
  trunk.rect(cx - 2, base - 5, 4, 5, 'y'); trunk.rect(cx - 1, base - 6, 2, 1, 'y'); // a lit hall in the roots
  trunk.outline();
  const r = rng(5);
  for (let k = 0; k < 18; k++) { const a = r() * Math.PI * 2; const d = r() * 0.8; crown.disc(cx + Math.cos(a) * d * w * 0.32, base - 30 + Math.sin(a) * d * 9, 6 + r() * 4, 4 + r() * 3, 'e'); }
  crown.map((ch, x, y) => (ch === 'e' ? (x + y * 0.5 < cx + base - 30 - 3 ? 'J' : (x - cx) + (y - (base - 30)) > 6 ? 'j' : 'e') : ch));
  for (let k = 0; k < 6; k++) crown.set(cx - 10 + k * 4, base - 30 + (k % 3) * 3, 'f');
  crown.outline();
  return { back: trunk, tail: crown, shadow: shadowLayer(w, h, w - 6, base + 1), map: {} };
}
function dwarfGate(w, h) {
  const g = new Grid(w, h); const base = h - 2;
  // a cliff of rock with a great carved door and a forge glowing inside
  for (let x = 0; x < w; x++) { const top = Math.round(4 + Math.abs(x - w / 2) * 0.5 + Math.sin(x * 0.9) * 1.5); for (let y = top; y <= base; y++) g.set(x, y, x < w * 0.55 ? (y < top + 2 ? 'N' : 'M') : 'm'); }
  g.outline();
  const dw = 12; const dx = Math.round(w / 2 - dw / 2);
  g.rect(dx - 2, base - 15, dw + 4, 16, 'b'); g.rect(dx - 1, base - 14, dw + 2, 15, 'a');
  for (let i = 0; i < dw; i++) g.set(dx + i, base - 16, 'Y');
  g.rect(dx, base - 12, dw, 13, 'K'); g.rect(dx + 1, base - 11, dw - 2, 12, 'd'); g.rect(dx + 3, base - 4, dw - 6, 3, 'q');
  for (const yy of [base - 10, base - 6]) { g.set(dx - 1, yy, 'Y'); g.set(dx + dw, yy, 'Y'); }
  return { body: g, shadow: shadowLayer(w, h, w - 2, base + 1), map: { forge: [Math.round(w / 2), base - 3], smoke: [[dx - 3, 6], [dx + dw + 2, 6]] } };
}
function prison(w, h) {
  const g = new Grid(w, h); const base = h - 2;
  g.block(6, base - 7, w - 16, 6, 'u', 't'); g.gable(6 + Math.floor((w - 16) / 2), base - 8, w - 14, 3, 'S', 'z');
  const tx = w - 9; g.block(tx, base - 20, 6, 20, 'u', 't'); g.gable(tx + 3, base - 21, 8, 4, 'S', 'z'); g.set(tx + 2, base - 16, 'y');
  for (let x = 1; x < w - 1; x += 2) { const hh = 6 + (x % 4 === 1 ? 1 : 0); for (let y = base - hh; y <= base; y++) g.set(x, y, x < w / 2 ? 'u' : 't'); g.set(x, base - hh - 1, 'K'); g.set(x, base - hh - 2, 'T'); }
  return { body: g, shadow: shadowLayer(w, h, w - 2, base + 1), map: { smoke: [[8, base - 10]] } };
}

function buildBuildings() {
  const pack = makePack('witcher-buildings', 'Map buildings', 'Buildings for a Witcher-style world map: capitals, castles, forts, mage towers, temples, a palace, villas, a ruined witcher keep, ruins, elven spires, a dryad great tree, a dwarven gate, a prison camp, Skellige halls and village houses, each in summer and under snow.', BP, { flat: 'Ksyqwkd', keep: 'swqy' });
  stillTimelines(pack);
  const add = (id, name, w, h, r) => {
    const layers = {}; for (const k of ['shadow', 'back', 'tail', 'body', 'shield']) if (r[k]) layers[k] = r[k];
    piece(pack, id, name, w, h, layers, r.map);
    const wl = {}; for (const [k, L] of Object.entries(layers)) wl[k] = L instanceof Grid && k !== 'tail' ? winterOf(L) : L;
    piece(pack, `${id}-snow`, `${name} (snow)`, w, h, wl, r.map);
  };
  add('capital', 'Capital castle', 64, 60, castle(64, 60, { roof: 'slate', seed: 2 }));
  add('capital-red', 'Capital castle, red roofs', 64, 60, castle(64, 60, { roof: 'tile', seed: 4, keepShift: -3 }));
  add('capital-north', 'Northern capital', 64, 60, castle(64, 60, { stone: ['V', 'v'], roof: 'lead', seed: 6 }));
  add('city', 'City castle', 50, 48, castle(50, 48, { roof: 'slate', seed: 8 }));
  add('city-red', 'City castle, red roofs', 50, 48, castle(50, 48, { roof: 'tile', seed: 9, keepShift: 2 }));
  add('manor', 'Baron\'s castle', 40, 40, manor(40, 40, { seed: 3 }));
  add('fort', 'Fort', 24, 36, fort(24, 36, {}));
  add('mage-tower', 'Mage tower', 16, 56, mageTower(16, 56, {}));
  add('temple', 'Temple', 30, 40, temple(30, 40, {}));
  add('palace', 'White palace', 66, 60, palace(66, 60));
  add('villa', 'Vineyard villa', 34, 26, villa(34, 26));
  add('witcher-keep', 'Ruined witcher keep', 58, 56, witcherKeep(58, 56));
  add('ruins', 'Ruins', 34, 20, ruins(34, 20));
  add('elven-ruins', 'Elven ruins', 34, 20, ruins(34, 20, true));
  add('elven-spires', 'Elven spires', 44, 48, elvenSpires(44, 48));
  add('great-tree', 'Great tree of the dryads', 40, 58, greatTree(40, 58));
  add('dwarf-gate', 'Dwarven gate', 40, 32, dwarfGate(40, 32));
  add('prison', 'Prison camp', 46, 28, prison(46, 28));
  add('sk-castle', 'Island fortress', 48, 44, castle(48, 44, { stone: ['V', 'v'], roof: 'turf', seed: 12 }));
  add('longhouse', 'Longhouse', 30, 16, longhouse(30, 16));
  add('house', 'Timbered house', 18, 26, house(18, 26, { timber: true, roof: 'tile', chimney: true, seed: 1 }));
  add('house-slate', 'Stone house', 18, 26, house(18, 26, { wall: ['A', 'a'], roof: 'slate', chimney: true, seed: 2 }));
  add('townhouse', 'Town house', 16, 32, house(16, 32, { tall: true, timber: true, roof: 'tile', seed: 3 }));
  add('townhouse-blue', 'Town house, blue roof', 16, 32, house(16, 32, { tall: true, wall: ['X', 'x'], roof: 'blue', seed: 4 }));
  add('cottage', 'Cottage', 18, 18, house(18, 18, { low: true, wall: ['A', 'a'], roof: 'shingle' in ROOF ? 'tile' : 'tile', chimney: true, seed: 5 }));
  add('hut', 'Thatched hut', 16, 16, house(16, 16, { low: true, timber: true, roof: 'thatch', chimney: true, seed: 6 }));
  add('windmill', 'Windmill', 18, 30, windmill(18, 30));
  add('well', 'Well', 10, 13, smallThings('well', 10, 13));
  add('hay', 'Haystack', 10, 7, smallThings('hay', 10, 7));
  return pack;
}

// =====================================================================================
// Mountains and hills
// =====================================================================================
const LOOKS = {
  dragon: ['#77707f', '#5b5565', '#3d3846', '#2c2833'],
  blue: ['#808b99', '#636d7b', '#444c58', '#323842'],
  kestrel: ['#877c69', '#6b6150', '#4b4337', '#353028'],
  mahakam: ['#8f959c', '#70767d', '#4d5258', '#383c41'],
  amell: ['#958f81', '#777166', '#56514a', '#3e3a35'],
  tochair: ['#8b857b', '#6d6860', '#4d4944', '#383531'],
  fiery: ['#6f5b53', '#554641', '#39312d', '#2a2421'],
  skellige: ['#808b87', '#656f6b', '#47514d', '#343c39'],
};
const MP = { K: '#2a2622', s: 'rgba(14,10,6,0.3)', W: '#f3f5f7', U: '#d7dde2', V: '#b9c1ca', p: '#264a30', P: '#203d28', o: '#1b3322', y: '#c2502a' };
const LOOK_LETTERS = {}; const letters = 'ABCDFGHIJLMNOQRTXYZabcdefghijklmnqrtuvxz0123456789';
let li = 0;
for (const [look, cols] of Object.entries(LOOKS)) { LOOK_LETTERS[look] = []; for (const c of cols) { const ch = letters[li++]; MP[ch] = c; LOOK_LETTERS[look].push(ch); } }
const HILL = { spring: ['#62744a', '#556740', '#455535'], summer: ['#5f6b44', '#525d3b', '#434d31'], autumn: ['#77703f', '#665f37', '#544e2e'], winter: ['#e2e7eb', '#cfd6dc', '#b4bdc4'] };
const HILL_LETTERS = {};
for (const [sn, cols] of Object.entries(HILL)) { HILL_LETTERS[sn] = []; for (const c of cols) { const ch = letters[li++]; MP[ch] = c; HILL_LETTERS[sn].push(ch); } }
function peak(look, h, seed, snowLevel, hill, wide) {
  const r = rng(seed);
  const w0 = Math.round(h * (hill ? 2.4 : look === 'gorgon' ? 1.55 : wide ? 1.9 : 1.2 + r() * 0.5));
  const W = w0 + 4; const H = h + 4; const g = new Grid(W, H); const base = H - 2;
  const twin = !hill && look !== 'gorgon' && r() < 0.5;
  const s1 = w0 * (0.3 + r() * 0.4); const s2 = twin ? (s1 < w0 / 2 ? s1 + w0 * 0.32 : s1 - w0 * 0.32) : -999;
  const pw = hill ? 0.55 : look === 'dragon' || look === 'tochair' ? 1.15 + r() * 0.5 : 0.85 + r() * 0.6; const h2 = h * (0.55 + r() * 0.3);
  const cols = []; let walk = 0;
  for (let i = 0; i < w0; i++) {
    const f1 = Math.max(0, 1 - Math.abs(i - s1) / Math.max(s1, w0 - s1)) ** pw * h;
    const f2 = twin ? Math.max(0, 1 - Math.abs(i - s2) / (w0 * 0.4)) ** pw * h2 : 0;
    walk = Math.max(-3, Math.min(3, walk + (r() - 0.5) * (hill ? 0.8 : look === 'dragon' ? 2.6 : 1.8)));
    cols.push(Math.max(1, Math.min(h, Math.round(Math.max(f1, f2) + (hill ? walk * 0.3 : walk)))));
  }
  const L = hill ? HILL_LETTERS[hill] : LOOK_LETTERS[look === 'gorgon' ? 'amell' : look];
  const peakH = Math.max(...cols);
  const snow = hill ? 0 : Math.round(peakH * [0, 0.28, 0.55][snowLevel]);
  for (let i = 0; i < w0; i++) {
    const top = cols[i]; const x = i + 2;
    const slope = (cols[Math.min(w0 - 1, i + 1)] - cols[Math.max(0, i - 1)]) / 2;
    const face = slope > 0.4 ? 0 : slope < -0.4 ? 2 : 1;
    const snowEdge = snow - 1 + Math.round(Math.sin(i * 1.3) * 2);
    for (let k = 0; k < top; k++) {
      const fromTop = top - 1 - k; let ch = L[face];
      if (snow && k > peakH - snowEdge && fromTop < snowEdge + 2) ch = face === 2 ? 'V' : face === 1 ? 'U' : 'W';
      else if (!hill) { if ((k * 5 + i * 3) % 11 === 0) ch = L[Math.min(2, face + 1)]; if (look === 'fiery' && r() < 0.012) ch = 'y'; }
      g.set(x, base - k, ch);
    }
    g.set(x, base - top, hill ? L[2] : L[3]); // the ridge line
  }
  if (!hill && look !== 'fiery' && look !== 'gorgon') for (let k = 0; k < Math.round(w0 / 5); k++) { // pines on the lower slopes
    const i = Math.floor(r() * w0); const yy = base - Math.floor(r() * Math.min(cols[i], h * 0.3));
    for (let j = 0; j < 5; j++) g.set(i + 2, yy - 4 + j, 'P'); g.set(i + 1, yy - 2, 'p'); g.set(i + 3, yy - 2, 'p'); g.set(i + 1, yy - 1, 'p'); g.set(i + 3, yy - 1, 'p'); g.set(i + 1, yy, 'o');
  }
  const sh = new Grid(W, H); for (let i = 2; i < w0 + 2; i++) { sh.set(i + 2, base + 1, 's'); }
  return { W, H, body: g, shadow: sh.layer() };
}
function buildMountains() {
  const pack = makePack('witcher-mountains', 'Map mountains', 'Mountain peaks for a Witcher-style world map, a rock colour per range (dragon, blue, kestrel, mahakam, amell, tochair, fiery, skellige), in four sizes, each bare, snow-capped or deep in snow; Mount Gorgon on its own; and rolling hills in every season.', MP, { flat: 'KsWUVy', shading: false });
  stillTimelines(pack);
  const sizes = [22, 28, 34, 42];
  for (const look of Object.keys(LOOKS)) sizes.forEach((h, k) => [0, 1, 2].forEach((sn) => {
    const m = peak(look, h, 1000 + k * 31 + look.length * 7, sn, null, false);
    piece(pack, `${look}-${k}-${['bare', 'cap', 'snow'][sn]}`, `${look} peak ${k + 1} (${['bare', 'snow-capped', 'deep snow'][sn]})`, m.W, m.H, { shadow: m.shadow, body: m.body }, {});
  }));
  [0, 1, 2].forEach((sn) => { const m = peak('gorgon', 84, 77, sn, null, false); piece(pack, `gorgon-${['bare', 'cap', 'snow'][sn]}`, `Mount Gorgon (${['bare', 'snow-capped', 'deep snow'][sn]})`, m.W, m.H, { shadow: m.shadow, body: m.body }, {}); });
  for (const season of Object.keys(HILL)) [8, 11, 14].forEach((h, k) => { const m = peak('amell', h, 300 + k, 0, season, false); piece(pack, `hill-${k}-${season}`, `Hill ${k + 1} (${season})`, m.W, m.H, { shadow: m.shadow, body: m.body }, {}); });
  return pack;
}

// =====================================================================================
// Trees
// =====================================================================================
const TP = {
  K: '#1d1c15', s: 'rgba(14,10,6,0.32)', W: '#eef2f5', U: '#d3dae0',
  T: '#4a3624', t: '#6a4c32', // bark
  u: '#7d6c5a', v: '#9c8c78', // bare twigs
  b: '#e6e2d6', c: '#2a2620', // birch bark and its marks
  D: '#3e342c', d: '#55483c', // dead wood
  // canopy: light, mid, dark per season
  A: '#5a8a3e', a: '#466c31', B: '#36552a', // spring
  C: '#4a6e38', e: '#3a5a32', g: '#2c4628', // summer
  F: '#d29a32', f: '#b56a24', G: '#8a3a1e', // autumn gold
  H: '#c0782a', h: '#9a4a20', I: '#6e3418', // autumn rust
  L: '#9aa040', l: '#7a8034', M: '#5a6028', // autumn late green
  N: '#2f5536', n: '#22402a', O: '#183022', // conifer
  P: '#d9b6c4', p: '#f0e8dc', // blossom
  Q: '#d8c35a', q: '#b8a240', // birch gold leaves
  R: '#6f7a4a', r: '#566038', // willow
};
const CANOPY = { spring: ['A', 'a', 'B'], summer: ['C', 'e', 'g'], autumn: ['F', 'f', 'G'], rust: ['H', 'h', 'I'], late: ['L', 'l', 'M'] };
function blob(g, cx, cy, rx, ry, pal, seed, bumps = 7) {
  const r = rng(seed);
  g.disc(cx, cy, rx, ry, pal[1]);
  for (let k = 0; k < bumps; k++) { const a = r() * Math.PI * 2; g.disc(cx + Math.cos(a) * rx * 0.7, cy + Math.sin(a) * ry * 0.7, rx * 0.45, ry * 0.45, pal[1]); }
  g.map((ch, x, y) => (ch === pal[1] ? ((x - cx) / rx + (y - cy) / ry < -0.55 ? pal[0] : (x - cx) / rx + (y - cy) / ry > 0.45 ? pal[2] : pal[1]) : ch));
}
// A tree in winter: a trunk, limbs forking out to where the crown would be, and a fringe of
// fine twigs round its outline, so it still reads as a round tree. The outer limbs and twigs
// sit in the sway layer, so the bare crown still moves in the wind; snow lies along the tops.
function bareCrown(trunk, crown, cx, top, rx, ry, seed, bark = ['T', 't'], twig = ['u', 'v'], cy = top - ry + 1) {
  const r = rng(seed);
  const angles = [-155, -122, -90, -58, -25];
  for (const deg of angles) {
    const a = (deg + (r() - 0.5) * 14) * Math.PI / 180;
    const ex = cx + Math.cos(a) * rx * (0.85 + r() * 0.15); const ey = cy + Math.sin(a) * ry * (0.85 + r() * 0.15);
    const mx = cx + (ex - cx) * 0.55; const my = top + (ey - top) * 0.55;
    trunk.line(cx, top, mx, my, bark[0]); crown.line(mx, my, ex, ey, bark[1]);
    for (const da of [-0.55, 0.5]) { const b = a + da + (r() - 0.5) * 0.3; const len = 1.5 + r() * 2; crown.line(ex, ey, ex + Math.cos(b) * len, ey + Math.sin(b) * len, twig[0]); }
    if (r() < 0.8) { const b = a + (r() < 0.5 ? -0.9 : 0.9); crown.line(mx, my, mx + Math.cos(b) * 2.5, my + Math.sin(b) * 2.5, bark[1]); }
  }
  for (let k = 0; k < 64; k++) { // the twig fringe round the upper outline
    const a = Math.PI * (1.02 + r() * 0.96); const f = 0.88 + r() * 0.18;
    const x = Math.round(cx + Math.cos(a) * rx * f); const y = Math.round(cy + Math.sin(a) * ry * f);
    if (r() < 0.7) crown.set(x, y, r() < 0.5 ? twig[0] : twig[1]);
  }
  return (snowy) => { if (!snowy) return; for (const g of [trunk, crown]) { const add = []; for (let y = 1; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.c[y][x] !== '.' && g.c[y - 1][x] === '.' && r() < 0.35) add.push([x, y - 1]); for (const [x, y] of add) g.set(x, y, 'W'); } };
}
function broadleaf(w, h, season, seed, big, palKey) {
  const trunk = new Grid(w, h); const crown = new Grid(w, h); const base = h - 2; const cx = Math.floor(w / 2);
  const tw = big ? 3 : 2; const th = big ? 9 : 6;
  for (let y = base - th; y <= base; y++) for (let i = 0; i < tw; i++) trunk.set(cx - Math.floor(tw / 2) + i, y, i === 0 ? 't' : 'T');
  if (big) { trunk.set(cx - 2, base, 't'); trunk.set(cx + 2, base, 'T'); }
  if (season === 'winter') {
    const snow = bareCrown(trunk, crown, cx, base - th, (w - 3) / 2, big ? 7 : 5, seed, ['T', 't'], ['u', 'v'], base - th - (big ? 5 : 3));
    snow(true);
    for (let y = base - th; y <= base; y++) trunk.set(cx - Math.floor(tw / 2) - 1, y, 'K'); trunk.outline();
    return { back: trunk, tail: crown };
  }
  trunk.outline();
  const pal = CANOPY[palKey || season];
  blob(crown, cx, base - th - (big ? 5 : 3), (w - 3) / 2, big ? 7 : 5, pal, seed);
  if (season === 'spring') { const r = rng(seed + 1); for (let k = 0; k < 4; k++) crown.set(cx - 3 + Math.floor(r() * 7), base - th - 5 + Math.floor(r() * 5), r() < 0.5 ? 'P' : 'p'); }
  crown.outline();
  return { back: trunk, tail: crown };
}
function conifer(w, h, snowy, tall) {
  const trunk = new Grid(w, h); const crown = new Grid(w, h); const base = h - 2; const cx = Math.floor(w / 2);
  trunk.set(cx, base, 'T'); trunk.set(cx, base - 1, 'T'); trunk.outline();
  const tiers = tall ? 4 : 3; const tierH = Math.floor((h - 4) / tiers);
  for (let t = 0; t < tiers; t++) {
    const bottom = base - 2 - t * (tierH - 1); const ww = w - 2 - t * 2;
    for (let k = 0; k < tierH + 1; k++) { const rw = Math.max(1, Math.round(ww * (1 - k / (tierH + 1)))); const x0 = cx - Math.floor(rw / 2); for (let i = 0; i < rw; i++) crown.set(x0 + i, bottom - k, i < rw / 2 ? 'N' : k === 0 ? 'O' : 'n'); }
    if (snowy) for (let i = -Math.floor(ww / 2) + 1; i < Math.floor(ww / 2); i++) if ((i + t) % 2 === 0) crown.set(cx + i, bottom - 1, 'W');
  }
  crown.set(cx, base - 2 - tiers * (tierH - 1) - 1, snowy ? 'W' : 'N');
  crown.outline();
  return { back: trunk, tail: crown };
}
function birch(w, h, season, seed) {
  const trunk = new Grid(w, h); const crown = new Grid(w, h); const base = h - 2; const cx = Math.floor(w / 2);
  for (let y = base - 10; y <= base; y++) trunk.set(cx, y, y % 3 === 0 ? 'c' : 'b');
  if (season === 'winter') { trunk.outline(); const snow = bareCrown(trunk, crown, cx, base - 10, (w - 3) / 2, 4, seed, ['c', 'c'], ['u', 'v'], base - 11); snow(true); return { back: trunk, tail: crown }; }
  trunk.outline();
  blob(crown, cx, base - 11, (w - 4) / 2, 4, season === 'summer' ? ['C', 'e', 'g'] : season === 'spring' ? ['A', 'a', 'B'] : ['Q', 'q', 'f'], seed, 5);
  crown.outline();
  return { back: trunk, tail: crown };
}
function deadTree(w, h, snowy, seed) {
  const g = new Grid(w, h); const base = h - 2; const cx = Math.floor(w / 2); const r = rng(seed);
  for (let y = base - 7; y <= base; y++) g.set(cx, y, 'D');
  const arm = (x, y, dir, n) => { for (let k = 0; k < n; k++) { x += dir * (r() < 0.6 ? 1 : 0); y -= r() < 0.7 ? 1 : 0; g.set(x, y, k % 2 ? 'd' : 'D'); } if (snowy) g.set(x, y - 1, 'W'); };
  for (let y = base - 10; y < base - 7; y++) g.set(cx, y, 'D'); arm(cx, base - 9, -1, 6); arm(cx, base - 8, 1, 7); arm(cx, base - 5, -1, 4); arm(cx, base - 5, 1, 3); arm(cx, base - 10, 0, 3);
  g.outline();
  return { back: g };
}
function willow(w, h, season, seed) {
  const trunk = new Grid(w, h); const crown = new Grid(w, h); const base = h - 2; const cx = Math.floor(w / 2);
  for (let y = base - 7; y <= base; y++) { trunk.set(cx, y, 'T'); trunk.set(cx + 1, y, 'T'); }
  trunk.outline();
  if (season === 'winter') { for (let x = 2; x < w - 2; x++) crown.set(x, base - 11 + Math.round(Math.abs(x - cx) * 0.3), 'T'); for (let x = 2; x < w - 2; x += 2) for (let k = 1; k < 5 + (x % 3); k++) crown.set(x, base - 11 + Math.round(Math.abs(x - cx) * 0.3) + k, k % 2 ? 'u' : 'v'); for (let x = 3; x < w - 3; x += 3) crown.set(x, base - 12 + Math.round(Math.abs(x - cx) * 0.3), 'W'); return { back: trunk, tail: crown }; }
  const pal = season === 'autumn' ? ['L', 'l', 'M'] : ['R', 'r', 'B'];
  blob(crown, cx, base - 10, (w - 3) / 2, 3.5, pal, seed, 5);
  for (let x = 2; x < w - 2; x += 2) for (let k = 0; k < 4 + (x % 3); k++) crown.set(x, base - 8 + k, k % 2 ? pal[1] : pal[2]);
  crown.outline();
  return { back: trunk, tail: crown };
}
function buildTrees() {
  const pack = makePack('witcher-trees', 'Map trees', 'Trees for a Witcher-style world map, gently swaying: broadleaf (two shapes), ancient giants, birch, conifers (two heights), dead trees and swamp willows, through spring, summer, autumn (gold, rust and late green) and winter.', TP, { flat: 'KsWU', idleMs: 220 });
  stillTimelines(pack);
  const seasons = ['spring', 'summer', 'autumn', 'winter'];
  for (const sn of seasons) {
    piece(pack, `broad-0-${sn}`, `Broadleaf (${sn})`, 14, 19, broadleaf(14, 19, sn, 11));
    piece(pack, `broad-1-${sn}`, `Round broadleaf (${sn})`, 12, 18, broadleaf(12, 18, sn, 12));
    piece(pack, `old-${sn}`, `Ancient tree (${sn})`, 22, 28, broadleaf(22, 28, sn, 13, true));
    piece(pack, `birch-${sn}`, `Birch (${sn})`, 10, 19, birch(10, 19, sn, 14));
    piece(pack, `willow-${sn}`, `Swamp willow (${sn})`, 15, 18, willow(15, 18, sn, 15));
  }
  for (const k of ['rust', 'late']) { piece(pack, `broad-0-autumn-${k}`, `Broadleaf (autumn, ${k})`, 14, 19, broadleaf(14, 19, 'autumn', 21, false, k)); piece(pack, `broad-1-autumn-${k}`, `Round broadleaf (autumn, ${k})`, 12, 18, broadleaf(12, 18, 'autumn', 22, false, k)); }
  for (const snowy of [false, true]) {
    const s = snowy ? 'snow' : 'green';
    piece(pack, `pine-0-${s}`, `Conifer (${s})`, 11, 19, conifer(11, 19, snowy, false));
    piece(pack, `pine-1-${s}`, `Tall conifer (${s})`, 11, 24, conifer(11, 24, snowy, true));
    piece(pack, `dead-${s}`, `Dead tree (${s})`, 16, 20, deadTree(16, 20, snowy, 31));
  }
  return pack;
}

// =====================================================================================
const TEMPLATE = {
  format: 'sprite-forge-template/1', id: 'scenery', name: 'Map scenery',
  text: 'Buildings, mountains and trees for a world map: a sway layer (a banner or a tree crown) and the main drawing. Each piece has its own size.',
  licence: LICENCE,
  size: { w: 32, h: 32 }, margins: { ox: 2, oy: 10, right: 2, bottom: 0 }, px: 8,
  anchors: { headTop: [16, 0], hand: [24, 16], hip: [16, 20], back: [16, 16], legs: 28, foot: 30 },
  slots: [
    { id: 'shadow', layer: 'shadow', name: 'Shadow' },
    { id: 'rear', layer: 'back', name: 'Behind (trunk, back wall)' },
    { id: 'sway', layer: 'tail', name: 'Sway (banner or tree crown)' },
    { id: 'main', layer: 'body', name: 'Main drawing' },
    { id: 'front', layer: 'shield', name: 'In front' },
  ],
  weaponKinds: [],
  speeds: { idle: 160, walk: 160, attack: 160, hurt: 120 },
  timelines: {},
  anims: { idle: 'still', walk: 'hold', attack: 'nudge', hurt: 'knock' },
};
stillTimelines(TEMPLATE);

const packs = [buildBuildings(), buildMountains(), buildTrees()];
await writeFile(join(repo, 'forge/presets/templates/scenery.json'), `${JSON.stringify(TEMPLATE, null, 2)}\n`);
const index = JSON.parse(await readFile(join(repo, 'forge/presets/index.json'), 'utf8'));
if (!index.templates.some((t) => t.id === 'scenery')) index.templates.push({ id: 'scenery', name: TEMPLATE.name, file: 'templates/scenery.json', size: TEMPLATE.size });
const outDir = process.argv[2];
const engine = await readFile(join(repo, 'forge/core/engine.js'), 'utf8');
for (const pack of packs) {
  const errs = checkPack(pack, { scenery: TEMPLATE }); if (errs.length) throw new Error(`${pack.id}: ${errs.join('; ')}`);
  await writeFile(join(repo, `forge/presets/packs/${pack.id}.json`), `${stringifyProject(pack)}\n`);
  const entry = { id: pack.id, title: pack.title, file: `packs/${pack.id}.json`, template: pack.template, text: pack.text, licence: pack.licence };
  const i = index.packs.findIndex((x) => x.id === pack.id); if (i >= 0) index.packs[i] = entry; else index.packs.push(entry);
  if (outDir) {
    await mkdir(outDir, { recursive: true });
    const p = projectFromPack(pack, TEMPLATE);
    const name = pack.id.replace('witcher-', '');
    p.name = name;
    await writeFile(join(outDir, `${name}.json`), `${stringifyProject(p)}\n`);
    await writeFile(join(outDir, `${name}.js`), generateModule(p, engine));
  }
  console.log(`${pack.id}: ${Object.keys(pack.units).length} pieces, ${Object.keys(pack.parts).length} parts`);
}
await writeFile(join(repo, 'forge/presets/index.json'), `${JSON.stringify(index, null, 2)}\n`);
