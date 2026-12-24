// Frontier Strike, Decay look: low-poly soldiers in the spirit of a 1997 console.
// Reads the Sprite Forge cube soldiers (fps/assets/models/<id>.json, format
// sprite-forge-voxel-mesh/1), rebuilds each bone's voxels on a coarser grid (FACTOR times the
// voxel size), fills the inside, and merges the outside faces into as few rectangles as
// possible. The skeleton, animations, anchors, team colours and scale are carried over
// unchanged (they are in metres), so the game animates them exactly as before.
// Team-colour voxels (armbands, markings) and white ones (the Legion's disc) win their
// coarse cell whenever they are in it, so faction marks survive the thinning.
// Usage: node tools/fps-decay-soldiers.mjs [factor] [id ...]   (default factor 3 with the head at 2, the roster)
// Writes fps/assets/models/decay/<id>.json and fps/assets/models/decay/index.json.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'fps/assets/models');
const OUT = join(SRC, 'decay');
const args = process.argv.slice(2);
const FACTOR = args.length && /^\d+$/.test(args[0]) ? Number(args.shift()) : 3;
// Shades closer than this (RGB distance) share one colour, so faces merge into bigger
// rectangles; faction marks and white are never merged away. The era had small palettes anyway.
const MERGE = Number(process.env.MERGE ?? 48);
// Lift dark colours (a gamma below 1) so near-black kit reads at dusk, as lit console sprites
// of the era did; faction marks and white are left to the game's own team colours.
const LIFT = Number(process.env.LIFT ?? 0.85);
// Bones that keep a finer grid (the head carries the visor and helmet marks): name -> factor.
const FINE = Object.fromEntries((process.env.FINE ?? 'head:2').split(',').filter(Boolean).map((x) => { const [n, f] = x.split(':'); return [n, Number(f)]; }));

const factions = JSON.parse(readFileSync(join(ROOT, 'fps/rules/factions.json'), 'utf8'));
const roster = [...new Set(Object.values(factions.sides).flatMap((s) => Object.values(s.classes).flat()))];
const ids = args.length ? args : roster;

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const key = (x, y, z) => `${x},${y},${z}`;

/** Every surface voxel of the model, per bone: Map bone -> Map "x,y,z" -> colour. */
function surfaceVoxels(model) {
  const bones = new Map();
  for (const [b, dir, plane, u0, v0, u1, v1, c] of model.quads) {
    const a = dir >> 1, [ua, va] = [0, 1, 2].filter((k) => k !== a);
    const at = dir % 2 === 0 ? plane - 1 : plane; // the voxel behind the face
    if (!bones.has(b)) bones.set(b, new Map());
    const vox = bones.get(b);
    for (let u = u0; u < u1; u++) for (let v = v0; v < v1; v++) {
      const p = [0, 0, 0]; p[a] = at; p[ua] = u; p[va] = v;
      vox.set(key(...p), c);
    }
  }
  return bones;
}

/** Palette entry -> the entry it is drawn as: near shades fold into the first one seen. */
function foldPalette(model, priority) {
  const rgb = model.palette.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const to = model.palette.map((_, i) => i), reps = [];
  for (let i = 0; i < rgb.length; i++) {
    if (priority.has(i)) continue;
    const hit = reps.find((r) => Math.hypot(...rgb[r].map((v, k) => v - rgb[i][k])) < MERGE);
    if (hit !== undefined) to[i] = hit; else reps.push(i);
  }
  return to;
}

/** Coarse cells of one bone: colour by majority, with faction marks winning when present. */
function coarsen(vox, priority, F) {
  const cells = new Map();
  for (const [k, c] of vox) {
    const [x, y, z] = k.split(',').map(Number);
    const ck = key(Math.floor(x / F), Math.floor(y / F), Math.floor(z / F));
    if (!cells.has(ck)) cells.set(ck, new Map());
    const m = cells.get(ck);
    m.set(c, (m.get(c) ?? 0) + 1);
  }
  const out = new Map();
  for (const [ck, m] of cells) {
    let best = -1, bestN = -1;
    const pri = [...m].filter(([c]) => priority.has(c));
    for (const [c, n] of pri.length ? pri : m) if (n > bestN) { best = c; bestN = n; }
    out.set(ck, best);
  }
  return out;
}

/** Fill whatever the outside can't reach, so no faces are made inside the body. */
function fill(cells) {
  if (!cells.size) return cells;
  const pts = [...cells.keys()].map((k) => k.split(',').map(Number));
  const lo = [0, 1, 2].map((a) => Math.min(...pts.map((p) => p[a])) - 1);
  const hi = [0, 1, 2].map((a) => Math.max(...pts.map((p) => p[a])) + 1);
  const seen = new Set([key(...lo)]), queue = [lo];
  while (queue.length) {
    const p = queue.pop();
    for (const d of DIRS) {
      const q = [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
      if (q.some((v, a) => v < lo[a] || v > hi[a])) continue;
      const k = key(...q);
      if (seen.has(k) || cells.has(k)) continue;
      seen.add(k); queue.push(q);
    }
  }
  const out = new Map(cells), anyColour = cells.values().next().value;
  for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
    const k = key(x, y, z);
    if (!cells.has(k) && !seen.has(k)) out.set(k, anyColour);
  }
  return out;
}

/**
 * A faction mark whose coarse cell ended up with no visible face (a small patch boxed in by
 * kit round it) is pushed outwards: its visible neighbours take its colour, so no mark is lost.
 */
function surfaceMarks(cells, priority) {
  const exposed = (k) => { const p = k.split(',').map(Number); return DIRS.some((d) => !cells.has(key(p[0] + d[0], p[1] + d[1], p[2] + d[2]))); };
  for (const [k, c] of [...cells]) {
    if (!priority.has(c) || exposed(k)) continue;
    const p = k.split(',').map(Number);
    for (const d of DIRS) {
      const n = key(p[0] + d[0], p[1] + d[1], p[2] + d[2]);
      if (cells.has(n) && !priority.has(cells.get(n)) && exposed(n)) cells.set(n, c);
    }
  }
  return cells;
}

/** Outside faces merged into rectangles of one colour (greedy meshing), as Forge quads. */
function mesh(b, cells, F) {
  const quads = [];
  if (!cells.size) return quads;
  const pts = [...cells.keys()].map((k) => k.split(',').map(Number));
  const lo = [0, 1, 2].map((a) => Math.min(...pts.map((p) => p[a])));
  const hi = [0, 1, 2].map((a) => Math.max(...pts.map((p) => p[a])));
  for (let dir = 0; dir < 6; dir++) {
    const a = dir >> 1, [ua, va] = [0, 1, 2].filter((k) => k !== a), d = DIRS[dir];
    for (let s = lo[a]; s <= hi[a]; s++) {
      const W = hi[ua] - lo[ua] + 1, H = hi[va] - lo[va] + 1, mask = new Int32Array(W * H).fill(-1);
      for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
        const p = [0, 0, 0]; p[a] = s; p[ua] = lo[ua] + i; p[va] = lo[va] + j;
        const c = cells.get(key(...p));
        if (c === undefined) continue;
        if (cells.has(key(p[0] + d[0], p[1] + d[1], p[2] + d[2]))) continue;
        mask[i * H + j] = c;
      }
      for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
        const c = mask[i * H + j];
        if (c < 0) continue;
        let h = 1;
        while (j + h < H && mask[i * H + j + h] === c) h++;
        let w = 1;
        grow: while (i + w < W) { for (let k = 0; k < h; k++) if (mask[(i + w) * H + j + k] !== c) break grow; w++; }
        for (let x = 0; x < w; x++) for (let k = 0; k < h; k++) mask[(i + x) * H + j + k] = -1;
        // Written back in the source's voxel units (coarse coordinates times F), so bones with
        // different grids sit in one model.
        const plane = dir % 2 === 0 ? s + 1 : s;
        quads.push([b, dir, plane * F, (lo[ua] + i) * F, (lo[va] + j) * F, (lo[ua] + i + w) * F, (lo[va] + j + h) * F, c]);
      }
    }
  }
  return quads;
}

mkdirSync(OUT, { recursive: true });
const index = { format: 'fps-decay-soldiers/1', factor: FACTOR, fine: FINE, units: [] };
for (const id of ids) {
  const file = join(SRC, `${id}.json`);
  if (!existsSync(file)) { console.error(`missing ${file}`); process.exitCode = 1; continue; }
  const model = JSON.parse(readFileSync(file, 'utf8'));
  const priority = new Set([...(model.team?.colours ?? []), ...model.letters.map((l, i) => (l === 'W' ? i : -1)).filter((i) => i >= 0)]);
  const fold = foldPalette(model, priority), quads = [];
  for (const [b, vox] of surfaceVoxels(model)) {
    for (const [k, c] of vox) vox.set(k, fold[c]);
    const F = FINE[model.skeleton[b]?.name] ?? FACTOR;
    quads.push(...mesh(b, surfaceMarks(fill(coarsen(vox, priority, F)), priority), F));
  }
  const palette = model.palette.map((h, i) => (priority.has(i) ? h : `#${[1, 3, 5].map((k) => Math.round(255 * (parseInt(h.slice(k, k + 2), 16) / 255) ** LIFT).toString(16).padStart(2, '0')).join('')}`));
  const out = { ...model, palette, quads, triangles: quads.length * 2, decay: { factor: FACTOR, fine: FINE, lift: LIFT, from: `${id}.json`, sourceTriangles: model.quads.length * 2 } };
  // One line per quad and per animation, like the Forge's own files, so diffs stay readable.
  const lines = JSON.stringify(out, null, 0)
    .replace(/,"quads":\[/, ',\n"quads":[\n')
    .replace(/\],\[/g, '],\n[');
  writeFileSync(join(OUT, `${id}.json`), `${lines}\n`);
  index.units.push({ id, triangles: out.triangles, sourceTriangles: out.decay.sourceTriangles });
  console.log(`${id}: ${out.decay.sourceTriangles} -> ${out.triangles} triangles`);
}
if (!args.length) writeFileSync(join(OUT, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
