// Exports Sprite Forge 3D (voxel) soldiers as 3D models for three.js games (see forge/voxel/core/mesh3d.js):
//   fps/assets/models/<unit>.json, plus fps/assets/models/index.json (the list, with measured sizes).
// With no ids it exports every soldier on the Frontier Strike roster (fps/rules/factions.json).
// --smooth makes the smooth look instead (forge/voxel/core/smooth3d.js), into fps/assets/models/smooth/.
// --preview makes the look being tried next (smooth, with the 3D body shapes of forge/voxel/three/body.json),
// into fps/assets/models/preview/, for comparing in the viewer before it replaces the smooth look. It
// comes in three versions by distance: <id>.json up close (finest), <id>.mid.json and <id>.far.json (cubes).
// Run: node tools/gen/forge-voxel-3d.mjs [id ...] [--smooth] [--out dir]

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare } from '../../forge/voxel/core/unit.js';
import { meshOf, textOf } from '../../forge/voxel/core/mesh3d.js';
import { smoothOf } from '../../forge/voxel/core/smooth3d.js';
import { reshape } from '../../forge/voxel/core/body3d.js';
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

/** The three versions by distance for the next look: finest up close, lighter in the middle, cubes far away. */
// Up close the head (the mask's lenses and rims) is traced finer and given a bigger share.
export const LODS = { near: { step: 0.25, triangles: 11000, perBone: { head: { step: 0.08, share: 3 } } }, mid: { step: 0.45, triangles: 5000 } };

/** One unit's 3D model, made the same way every time. */
export async function exportUnit(id, { smooth = false, body = false, smoothOpts = {} } = {}) {
  if (body && smooth && !Object.keys(smoothOpts).length) smoothOpts = LODS.near;
  const model = await json(`forge/voxel/models/${id}.json`);
  const library = await json(`forge/voxel/parts/${model.template}.json`);
  let u = prepare(model, await json(`forge/voxel/templates/${model.template}.json`), await json(`forge/presets/packs/${model.pack}.json`), library);
  const bodySpec = body ? await json('forge/voxel/three/body.json') : null;
  if (body) u = reshape(u, library, bodySpec, await json('forge/voxel/three/detail.json'));
  const crouch = await json('forge/voxel/three/crouch.json');
  const materials = body ? await json('forge/voxel/three/materials.json') : null;
  return smooth ? smoothOf(u, library, { crouch, materials, ...(bodySpec?.bend ? { bend: bodySpec.bend } : {}), ...smoothOpts }) : meshOf(u, library, { crouch });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const oi = args.indexOf('--out');
  const preview = args.includes('--preview'); const smooth = preview || args.includes('--smooth');
  const out = oi >= 0 ? args[oi + 1] : preview ? 'fps/assets/models/preview' : smooth ? 'fps/assets/models/smooth' : 'fps/assets/models';
  const ids = args.filter((a, i) => !a.startsWith('--') && (oi < 0 || i !== oi + 1));
  const list = ids.length ? ids : await rosterOf();
  await mkdir(join(repo, out), { recursive: true });
  const index = { format: 'sprite-forge-voxel-mesh-index/1', look: preview ? 'preview' : smooth ? 'smooth' : 'cubes', units: [] };
  for (const id of list) {
    const m = await exportUnit(id, { smooth, body: preview }); const text = smooth ? `${JSON.stringify(m)}\n` : textOf(m);
    await writeFile(join(repo, out, `${id}.json`), text);
    if (preview) {
      const mid = await exportUnit(id, { smooth: true, body: true, smoothOpts: LODS.mid }); const far = await exportUnit(id, { body: true });
      await writeFile(join(repo, out, `${id}.mid.json`), `${JSON.stringify(mid)}\n`); await writeFile(join(repo, out, `${id}.far.json`), textOf(far));
      console.log(`  middle distance ${mid.triangles} triangles, far ${far.triangles} (cubes)`);
    }
    const h = boundsOf(m, 'idle', 0).max[1];
    index.units.push({ id, name: m.name, triangles: m.triangles, bytes: Buffer.byteLength(text), height: Math.round(h * 1000) / 1000, anims: Object.keys(m.anims) });
    console.log(`${id}: ${m.triangles} triangles, ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB, ${Object.keys(m.anims).length} animations, ${h.toFixed(2)} m`);
  }
  // The list: rewritten whole for the roster, or updated for the units named.
  let old = { units: [] }; try { old = JSON.parse(await readFile(join(repo, out, 'index.json'), 'utf8')); } catch { /* none yet */ }
  const merged = ids.length ? [...old.units.filter((x) => !list.includes(x.id)), ...index.units] : index.units;
  const order = await rosterOf(); const at = (x) => (order.includes(x) ? order.indexOf(x) : order.length); merged.sort((a, b) => at(a.id) - at(b.id) || (a.id < b.id ? -1 : 1));
  await writeFile(join(repo, out, 'index.json'), JSON.stringify({ ...index, units: merged }, null, 1) + '\n');
}
