// Renders a pack's soldiers (every animation frame) to a PNG contact sheet, for checking art
// by eye. Run: node tools/gen/forge-sheet.mjs <pack id> <out.png> [scale] [faction]
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { projectFromPack, applyFaction, mergePack } from '../../forge/core/presets.js';
import { composeGrid, colourGrid, frameSize, framesOf } from '../../forge/core/engine.js';
import { animsOf } from '../../forge/core/project.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, 'forge/presets', p), 'utf8'));
const [id = 'medieval', out = 'sheet.png', sc = '4', fac] = process.argv.slice(2);
const loadPack = async (pid) => { const pk = await json(`packs/${pid}.json`); return pk.extends ? mergePack(await loadPack(pk.extends), pk) : pk; };
const pack = await loadPack(id);
const p = projectFromPack(pack, await json(`templates/${pack.template}.json`));
if (fac) { const pal = await json('palettes.json'); applyFaction(p, pal.roles, pal.factions.find((f) => f.id === fac)); }
const S = Number(sc);
// One row per unit, every frame of every animation it has; units may differ in size.
const rows = []; // { cw, ch, frames: colour grids }
for (const u of Object.keys(p.units)) {
  const { cw, ch } = frameSize(p, u); const fr = [];
  for (const a of animsOf(p, u)) for (const pose of framesOf(p, u, a)) fr.push(colourGrid(p, composeGrid(p, u, pose).grid, pose.flash));
  rows.push({ cw, ch, fr });
}
const Wd = Math.max(...rows.map((r) => r.fr.length * r.cw)) * S; const Ht = rows.reduce((t, r) => t + r.ch, 0) * S;
const px = Buffer.alloc(Wd * Ht * 4);
const bg = [214, 222, 190];
for (let i = 0; i < Wd * Ht; i++) px.set([...bg, 255], i * 4);
const rgba = (c) => { if (c.startsWith('#')) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255, 1]; } const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; };
let top = 0;
for (const { cw, ch, fr } of rows) {
  fr.forEach((g, f) => {
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const c = g[y][x]; if (!c) continue; const [R, G, B, A] = rgba(c);
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
        const X = (f * cw + x) * S + xx; const Y = (top + y) * S + yy; const i = (Y * Wd + X) * 4;
        px[i] = Math.round(R * A + px[i] * (1 - A)); px[i + 1] = Math.round(G * A + px[i + 1] * (1 - A)); px[i + 2] = Math.round(B * A + px[i + 2] * (1 - A));
      }
    }
  });
  top += ch;
}
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const raw = Buffer.alloc((Wd * 4 + 1) * Ht);
for (let y = 0; y < Ht; y++) { raw[y * (Wd * 4 + 1)] = 0; px.copy(raw, y * (Wd * 4 + 1) + 1, y * Wd * 4, (y + 1) * Wd * 4); }
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(Wd, 0); ihdr.writeUInt32BE(Ht, 4); ihdr[8] = 8; ihdr[9] = 6;
await writeFile(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`${out}: ${rows.length} units`);
