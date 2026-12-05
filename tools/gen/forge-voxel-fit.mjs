// Sprite Forge 3D: scale each model with a `fit: [w, h]` so its drawing (not its shadow) fills that many pixels, and size its frame.
// Usage: node tools/gen/forge-voxel-fit.mjs list.json (a JSON list of model ids).
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../../', import.meta.url));
const { prepare, renderUnit } = await import('../../forge/voxel/core/unit.js');
const j = async (p) => JSON.parse(await readFile(R + p, 'utf8'));
const ids = JSON.parse(await readFile(process.argv[2], 'utf8'));
const box = (f, skip) => { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; f.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '.' || skip.includes(ch)) return; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })); return { x0, x1, y0, y1 }; };
for (const id of ids) {
  const path = `forge/voxel/models/${id}.json`; const m = await j(path); if (!m.fit) continue;
  const T = await j(`forge/voxel/templates/${m.template}.json`); const pack = await j(`forge/presets/packs/${m.pack}.json`); const lib = await j(`forge/voxel/parts/${m.template}.json`);
  const big = { w: 260, h: 260, ox: 130, oy: 200 };
  const u = prepare({ ...m, scale: 1, frame: big }, T, pack, lib); const f = renderUnit(u, { anims: ['walk'] }).walk[0][0];
  const b = box(f, 's'); const cw = b.x1 - b.x0 + 1; const ch = b.y1 - b.y0 + 1;
  const k = Math.round(Math.min(m.fit[0] / cw, m.fit[1] / ch) * 1000) / 1000;
  const all = box(f, '');
  m.scale = k;
  m.frame = { w: Math.ceil((all.x1 - all.x0 + 1) * k) + 8, h: Math.ceil((all.y1 - all.y0 + 1) * k) + 8, ox: Math.round((big.ox - all.x0) * k) + 4, oy: Math.round((big.oy - all.y0) * k) + 4 };
  await writeFile(R + path, `${JSON.stringify(m, null, 1)}\n`);
}
console.log('fitted');
