#!/usr/bin/env node
// Woodland's pixel trees for Atlas's map (Dec 2026, Matthew: the same trees as the Woodland
// Witcher campaign). Writes assets/trees/<id>.png and .json, one sheet per tree in the Sprite
// Forge sheet layout (a still frame, then the sway frames), plus assets/trees/index.json.
//
//   node tools/gen/pixel-trees.mjs
//
// The pixel trees are drawn exactly as Woodland's world map draws them (accipiter117/Root,
// world/paint.js pixelTree(): the same rows, colours, shading and one-pixel lean in the wind),
// at two sheet pixels per art pixel. Winter's bare broadleaf trees and the dead trees are the
// first Sprite Forge tree pack (forge/presets/packs/witcher-trees.json, the campaign's winter
// trees), whose pixels are already half an art pixel. So every sheet here is drawn at 1.5 world
// pixels per sheet pixel (Atlas's 3 world pixels per art pixel, halved).
//
// Ids: pixel-pine-<0|1>-<green|snow>, pixel-broad-<0..5>-<season>, pixel-jungle-<0..3>,
// pixel-dead-<green|snow>. Original art, MIT.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { projectFromPack, mergePack } from '../../forge/core/presets.js';
import { composeGrid, colourGrid, framesOf } from '../../forge/core/engine.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(repo, 'assets', 'trees');
const CREDITS = 'Pixel trees from Woodland (accipiter117/Root, world/paint.js) and the Sprite Forge tree pack (forge/presets/packs/witcher-trees.json). Original art, MIT.';

// ---- Colours (Woodland's world map, world/paint.js SEASONS) ----
const shade = (hex, amount) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amount)));
  return `#${((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1)}`;
};
const LEAVES = {
  spring: ['#466c31', '#4f7535', '#41652d', '#547a39'],
  summer: ['#3a5a32', '#355330', '#41632f', '#3a5a32'],
  autumn: ['#b5822a', '#a0521f', '#8a2e1c', '#6e4a24', '#c79a2e', '#93611f'],
};
const BLOSSOM = ['#cfa9b6', '#d9d2b8'];
const JUNGLE = ['#2f5a2a', '#2a5026', '#36622c', '#2d5528'];
// Six broadleaf variants a season (the rules weight them): spring two in blossom, summer the
// odd tree already turning (Woodland's 7 percent), autumn six shades.
const BROAD = {
  spring: [[LEAVES.spring[0]], [LEAVES.spring[1]], [LEAVES.spring[2]], [LEAVES.spring[3]], [LEAVES.spring[0], BLOSSOM[0]], [LEAVES.spring[1], BLOSSOM[1]]],
  summer: [[LEAVES.summer[0]], [LEAVES.summer[1]], [LEAVES.summer[2]], [LEAVES.summer[3]], ['#7d5a2a'], ['#857636']],
  autumn: LEAVES.autumn.map((c) => [c]),
};
// Winter: the campaign's bare trees from the Forge pack, by variant.
const WINTER = ['broad-0-winter', 'broad-1-winter', 'broad-0-winter', 'broad-1-winter', 'birch-winter', 'broad-0-winter'];

// ---- A pixel canvas ----
const canvas = (w, h) => ({ w, h, px: Array.from({ length: h }, () => new Array(w).fill(null)) });
const rgbaOf = (c) => {
  if (!c) return null;
  if (c.startsWith('#')) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255, 255]; }
  const m = c.match(/[\d.]+/g).map(Number);
  return [m[0], m[1], m[2], Math.round((m[3] ?? 1) * 255)];
};

// One Woodland pixel tree, drawn into a canvas at D sheet pixels per art pixel (pixelTree() in
// world/paint.js, with Woodland's put()). x, y: the foot in art pixels.
const D = 2;
function pixelTree(cv, x, y, conifer, col0, lean, snow, bloom) {
  const put = (ax, ay, w, h, hex, a = 1) => {
    for (let j = ay * D; j < (ay + h) * D; j += 1) for (let i = ax * D; i < (ax + w) * D; i += 1) {
      if (j < 0 || i < 0 || j >= cv.h || i >= cv.w) continue;
      cv.px[j][i] = a >= 1 ? hex : `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
    }
  };
  if (conifer) {
    const rows = [1, 3, 3, 5, 5, 7, 7];
    put(x + 1, y + 1, 4, 1, '#0e0a06', 0.35); put(x, y, 1, 1, '#3a2a1a');
    rows.forEach((w, k) => {
      const r = y - rows.length + k; const x0 = x - Math.floor(w / 2) + (k < rows.length / 2 ? lean : 0); const h = Math.ceil(w / 2);
      put(x0, r, h, 1, snow && k % 2 === 1 ? '#dfe4e8' : shade(col0, 0.08)); put(x0 + h, r, w - h, 1, shade(col0, -0.1));
    });
    return;
  }
  put(x + 1, y + 1, 4, 1, '#0e0a06', 0.35);
  const rows = [3, 5, 5, 5, 3];
  put(x, y - 1, 1, 2, '#3a2a1a');
  rows.forEach((w, k) => {
    const r = y - rows.length - 1 + k; const x0 = x - Math.floor(w / 2) + (k < rows.length / 2 ? lean : 0); const hh = Math.ceil(w / 2);
    const top = bloom && k < 2 ? bloom : shade(col0, 0.08);
    put(x0, r, hh, 1, top); put(x0 + hh, r, w - hh, 1, bloom && k === 0 ? shade(bloom, -0.1) : shade(col0, -0.1));
  });
}

// ---- Sheets ----
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y += 1) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** frames: [still, ...sway poses], each a grid of colours (rows of strings or null); cols: the sway order. */
async function sheet(id, name, frames, origin, cols, ms) {
  const fh = frames[0].length; const fw = frames[0][0].length;
  const n = frames.length - 1;
  const W = fw * Math.max(1, n); const H = fh * 2;
  const buf = Buffer.alloc(W * H * 4);
  const blit = (g, ox, oy) => g.forEach((row, y) => row.forEach((c, x) => { const v = rgbaOf(c); if (v) buf.set(v, ((oy + y) * W + ox + x) * 4); }));
  blit(frames[0], 0, 0);
  frames.slice(1).forEach((g, i) => blit(g, i * fw, fh));
  await writeFile(join(OUT, `${id}.png`), png(W, H, buf));
  const frame = { w: fw, h: fh };
  const index = {
    format: 'atlas-scenery/1', unit: id, name,
    anims: {
      walk: { ms, length: 1, loop: true, y: 0, frame, origin },
      idle: { ms, length: cols.length, loop: true, y: fh, frame, origin, cols },
    },
    licence: 'MIT', credits: CREDITS, image: `${id}.png`,
  };
  await writeFile(join(OUT, `${id}.json`), `${JSON.stringify(index)}\n`);
  return id;
}

// A pixel tree sheet: rest, lean right, lean left; sway rest, right, rest, left (Woodland's IDLE).
async function treeSheet(id, name, conifer, col, snow = false, bloom = null) {
  const AW = 12; const AH = 10; const fx = 5; const fy = 8;
  const pose = (lean) => { const cv = canvas(AW * D, AH * D); pixelTree(cv, fx, fy, conifer, col, lean, snow, bloom); return cv.px; };
  return sheet(id, name, [pose(0), pose(0), pose(1), pose(-1)], { x: fx * D + 1, y: (fy + 1) * D }, [0, 1, 0, 2], 900);
}

// A Forge piece's frames, trimmed to a common box, with its foot (the lowest opaque row, the middle of its opaque columns).
async function forgePiece(id, unit, name) {
  const j = async (p) => JSON.parse(await readFile(join(repo, 'forge/presets', p), 'utf8'));
  const load = async (pid) => { const pk = await j(`packs/${pid}.json`); return pk.extends ? mergePack(await load(pk.extends), pk) : pk; };
  const pack = await load('witcher-trees');
  const p = projectFromPack(pack, await j(`templates/${pack.template}.json`));
  const grid = (anim, i) => { const fr = framesOf(p, unit, anim); const pose = fr[i % fr.length]; return colourGrid(p, composeGrid(p, unit, pose).grid, pose.flash); };
  const still = grid('walk', 0);
  const idle = framesOf(p, unit, 'idle').map((_, i) => grid('idle', i));
  let foot = 0; let minX = Infinity; let maxX = 0;
  still.forEach((r, y) => r.forEach((c, x) => { const v = rgbaOf(c); if (v && v[3] >= 255) { foot = Math.max(foot, y); minX = Math.min(minX, x); maxX = Math.max(maxX, x); } }));
  return sheet(id, name, [still, ...idle], { x: Math.round((minX + maxX) / 2), y: foot + 1 }, idle.map((_, i) => i), 220);
}

await mkdir(OUT, { recursive: true });
const ids = [];
for (const [n, tint] of [[0, -0.03], [1, 0.03]]) {
  const col = shade('#22402a', tint);
  ids.push(await treeSheet(`pixel-pine-${n}-green`, 'Pine', true, col));
  ids.push(await treeSheet(`pixel-pine-${n}-snow`, 'Pine (snow)', true, col, true));
}
for (const season of ['spring', 'summer', 'autumn']) {
  for (const [v, [col, bloom]] of BROAD[season].entries()) ids.push(await treeSheet(`pixel-broad-${v}-${season}`, `Broadleaf (${season})`, false, col, false, bloom ?? null));
}
for (const [v, unit] of WINTER.entries()) ids.push(await forgePiece(`pixel-broad-${v}-winter`, unit, 'Broadleaf (winter, bare)'));
for (const [v, col] of JUNGLE.entries()) ids.push(await treeSheet(`pixel-jungle-${v}`, 'Jungle tree', false, col));
ids.push(await forgePiece('pixel-dead-green', 'dead-green', 'Dead tree'));
ids.push(await forgePiece('pixel-dead-snow', 'dead-snow', 'Dead tree (snow)'));
await writeFile(join(OUT, 'index.json'), `${JSON.stringify({ format: 'atlas-scenery/1', credits: CREDITS, sheets: ids }, null, 2)}\n`);
console.log(`pixel-trees: ${ids.length} sheets in assets/trees/`);
