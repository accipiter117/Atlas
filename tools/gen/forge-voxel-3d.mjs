// Exports Sprite Forge 3D (voxel) soldiers as 3D models for three.js games (see forge/voxel/core/mesh3d.js):
//   fps/assets/models/<unit>.json, plus fps/assets/models/index.json (the list, with measured sizes).
// With no ids it exports every soldier on the Frontier Strike roster (fps/rules/factions.json).
// Run: node tools/gen/forge-voxel-3d.mjs [id ...] [--out dir]

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare } from '../../forge/voxel/core/unit.js';
import { meshOf, textOf } from '../../forge/voxel/core/mesh3d.js';
import { boundsOf } from '../../forge/voxel/three/pose.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, p), 'utf8'));

/** The roster of a three.js game: every unit id named in its factions file, in order, once each. */
export async function rosterOf(path = 'fps/rules/factions.json') {
  const f = await json(path); const ids = [];
  for (const side of f.order || Object.keys(f.sides)) for (const list of Object.values(f.sides[side].classes)) for (const id of list) if (!ids.includes(id)) ids.push(id);
  return ids;
}

export { textOf };

/** One unit's 3D model, made the same way every time. */
export async function exportUnit(id) {
  const model = await json(`forge/voxel/models/${id}.json`);
  const library = await json(`forge/voxel/parts/${model.template}.json`);
  const u = prepare(model, await json(`forge/voxel/templates/${model.template}.json`), await json(`forge/presets/packs/${model.pack}.json`), library);
  return meshOf(u, library, { crouch: await json('forge/voxel/three/crouch.json') });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const oi = args.indexOf('--out');
  const out = oi >= 0 ? args[oi + 1] : 'fps/assets/models';
  const ids = args.filter((a, i) => !a.startsWith('--') && i !== oi + 1);
  const list = ids.length ? ids : await rosterOf();
  await mkdir(join(repo, out), { recursive: true });
  const index = { format: 'sprite-forge-voxel-mesh-index/1', units: [] };
  for (const id of list) {
    const m = await exportUnit(id); const text = textOf(m);
    await writeFile(join(repo, out, `${id}.json`), text);
    const h = boundsOf(m, 'idle', 0).max[1];
    index.units.push({ id, name: m.name, triangles: m.triangles, bytes: Buffer.byteLength(text), height: Math.round(h * 1000) / 1000, anims: Object.keys(m.anims) });
    console.log(`${id}: ${m.triangles} triangles, ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB, ${Object.keys(m.anims).length} animations, ${h.toFixed(2)} m`);
  }
  if (!ids.length) await writeFile(join(repo, out, 'index.json'), JSON.stringify(index, null, 1) + '\n');
}
