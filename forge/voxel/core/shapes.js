// Sprite Forge 3D (voxel) mode: shapes to voxels.
//
// A model is a list of parts. Each part hangs on one bone of the skeleton and is a list of
// simple shapes in palette letters, painted in order (later shapes win):
//   { box: [x0, y0, z0, x1, y1, z1], c }       a solid box, corners included
//   { ell: [cx, cy, cz, rx, ry, rz], c }       an ellipsoid (rounded body, head, helmet)
//   { rod: [x0, y0, z0, x1, y1, z1], r, c }    a rounded rod between two points (limbs, rifle)
//   { rbox: [x0, y0, z0, x1, y1, z1], r, c }   a box with rounded edges, to the fraction (a pack, a cartridge box)
//   { frustum: [cx, cy, z0, z1, rx0, ry0, rx1, ry1, dx], c } an upright oval cone cut flat at z0 (radii rx0, ry0) and z1 (a helmet's flared skirt);
//                                             dx (optional) moves the bottom's centre forward or back
//   { and: [<shapes>], c }                     only where all the shapes overlap (a rim along an edge)
//   { cut: <any shape above> }                  removes voxels (the hollow under a helmet brim)
//   { at: [x, y, z], c }                        one voxel
// Any shape may add `half: [px, py, pz, nx, ny, nz]` (or a list of them) to keep only the side of a plane away from its normal,
// and `clip: { x: [lo, hi], y: [lo, hi], z: [lo, hi] }` to keep only voxels inside
// those ranges (a belt as a band of the body, a helmet rim as a ring).
// Model space: x forward, y to the unit's left, z up, the ground at z = 0, feet round x = y = 0.
// Voxel (x, y, z) fills the unit cube from (x, y, z) to (x + 1, y + 1, z + 1).

const key = (x, y, z) => `${x},${y},${z}`;

/** About how far p is from an upright oval cone [cx, cy, z0, z1, rx0, ry0, rx1, ry1] (negative inside). */
export function frustumDist(p, [cx, cy, z0, z1, rx0, ry0, rx1, ry1, dx = 0]) {
  const lo = Math.min(z0, z1); const hi = Math.max(z0, z1);
  const t = Math.max(0, Math.min(1, (p[2] - z0) / ((z1 - z0) || 1)));
  const rx = rx0 + (rx1 - rx0) * t; const ry = ry0 + (ry1 - ry0) * t; const x0 = cx + dx * (1 - t);
  const rho = Math.hypot((p[0] - x0) / rx, (p[1] - cy) / ry);
  return Math.max((rho - 1) * Math.min(rx, ry), lo - p[2], p[2] - hi);
}

function cells(shape) {
  let all = rawCells(shape);
  if (shape.half) {
    // Only the side of a plane (point, then the normal pointing away from what is kept), at cell centres.
    for (const [px, py, pz, nx, ny, nz] of Array.isArray(shape.half[0]) ? shape.half : [shape.half]) all = all.filter(([x, y, z]) => (x + 0.5 - px) * nx + (y + 0.5 - py) * ny + (z + 0.5 - pz) * nz <= 0);
  }
  const k = shape.clip;
  if (!k) return all;
  const ok = (v, r) => !r || (v >= r[0] && v <= r[1]);
  return all.filter(([x, y, z]) => ok(x, k.x) && ok(y, k.y) && ok(z, k.z));
}

function rawCells(shape) {
  const out = [];
  if (shape.at) { out.push(shape.at.map(Math.floor)); return out; }
  if (shape.box) {
    const [x0, y0, z0, x1, y1, z1] = shape.box;
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) out.push([x, y, z]);
    return out;
  }
  if (shape.ell) {
    const [cx, cy, cz, rx, ry, rz] = shape.ell;
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
      const dx = (x + 0.5 - cx) / rx; const dy = (y + 0.5 - cy) / ry; const dz = (z + 0.5 - cz) / rz;
      if (dx * dx + dy * dy + dz * dz <= 1) out.push([x, y, z]);
    }
    return out;
  }
  if (shape.rbox) {
    // Measured at voxel centres like an ellipsoid, so it keeps fractional sizes at any detail:
    // every point within r of the box shrunk by r on each side.
    const [a0, b0, c0, a1, b1, c1] = shape.rbox;
    const lo = [Math.min(a0, a1), Math.min(b0, b1), Math.min(c0, c1)]; const hi = [Math.max(a0, a1), Math.max(b0, b1), Math.max(c0, c1)];
    const r = Math.max(0, Math.min(shape.r ?? 0.5, ...[0, 1, 2].map((i) => (hi[i] - lo[i]) / 2)));
    const ilo = lo.map((v) => v + r); const ihi = hi.map((v) => v - r);
    for (let x = Math.floor(lo[0]); x < Math.ceil(hi[0]); x++) for (let y = Math.floor(lo[1]); y < Math.ceil(hi[1]); y++) for (let z = Math.floor(lo[2]); z < Math.ceil(hi[2]); z++) {
      const p = [x + 0.5, y + 0.5, z + 0.5]; let d2 = 0;
      for (let i = 0; i < 3; i++) { const e = p[i] < ilo[i] ? ilo[i] - p[i] : p[i] > ihi[i] ? p[i] - ihi[i] : 0; d2 += e * e; }
      if (p.every((v, i) => v >= lo[i] && v <= hi[i]) && d2 <= r * r + 1e-9) out.push([x, y, z]);
    }
    return out;
  }
  if (shape.and) {
    // Cells inside every one of the shapes.
    const sets = shape.and.map((sh) => new Set(cells(sh).map((c) => c.join(','))));
    return [...sets[0]].filter((k) => sets.every((st) => st.has(k))).map((k) => k.split(',').map(Number));
  }
  if (shape.frustum) {
    const f = shape.frustum; const R = Math.max(f[4], f[5], f[6], f[7]) + Math.abs(f[8] || 0);
    for (let x = Math.floor(f[0] - R); x <= Math.ceil(f[0] + R); x++) for (let y = Math.floor(f[1] - R); y <= Math.ceil(f[1] + R); y++) for (let z = Math.floor(Math.min(f[2], f[3])); z <= Math.ceil(Math.max(f[2], f[3])); z++) {
      if (frustumDist([x + 0.5, y + 0.5, z + 0.5], f) <= 0) out.push([x, y, z]);
    }
    return out;
  }
  if (shape.rod) {
    const [x0, y0, z0, x1, y1, z1] = shape.rod; const r = shape.r ?? 0.6;
    const vx = x1 - x0; const vy = y1 - y0; const vz = z1 - z0; const len2 = vx * vx + vy * vy + vz * vz || 1;
    for (let x = Math.floor(Math.min(x0, x1) - r - 1); x <= Math.ceil(Math.max(x0, x1) + r); x++) {
      for (let y = Math.floor(Math.min(y0, y1) - r - 1); y <= Math.ceil(Math.max(y0, y1) + r); y++) {
        for (let z = Math.floor(Math.min(z0, z1) - r - 1); z <= Math.ceil(Math.max(z0, z1) + r); z++) {
          const px = x + 0.5 - x0; const py = y + 0.5 - y0; const pz = z + 0.5 - z0;
          const t = Math.max(0, Math.min(1, (px * vx + py * vy + pz * vz) / len2));
          const dx = px - vx * t; const dy = py - vy * t; const dz = pz - vz * t;
          if (dx * dx + dy * dy + dz * dz <= r * r) out.push([x, y, z]);
        }
      }
    }
    return out;
  }
  throw new Error(`Unknown shape: ${JSON.stringify(shape)}`);
}

/**
 * Compile a model's parts into voxels. Returns { voxels: [{ x, y, z, c, bone }], faces }:
 * each voxel lists the faces that touch empty space (the only ones that can ever be seen),
 * as indexes into FACES.
 */
export function compile(model, { detail = 1, smooth = false, ao = false, exact = false } = {}) {
  const grid = new Map();
  for (const part of model.parts) {
    for (const raw of part.shapes) {
      const shape = detail === 1 ? raw : finer(raw, detail, exact);
      if (shape.cut) { for (const [x, y, z] of cells({ ...shape.cut, clip: shape.cut.clip || shape.clip })) grid.delete(key(x, y, z)); continue; }
      for (const [x, y, z] of cells(shape)) grid.set(key(x, y, z), { x, y, z, c: shape.c, bone: part.bone });
    }
  }
  const voxels = [...grid.values()];
  for (const v of voxels) {
    v.faces = [];
    FACES.forEach((f, i) => {
      const n = grid.get(key(v.x + f.n[0], v.y + f.n[1], v.z + f.n[2]));
      // A face hidden by a voxel on the same bone stays hidden in every pose; one on another
      // bone (where a limb meets the body) may come into view when the limb moves.
      if (!n || n.bone !== v.bone) v.faces.push(i);
    });
  }
  const shown = voxels.filter((v) => v.faces.length);
  // Smooth shading: a normal for each voxel from the shape round it (pointing away from its
  // filled neighbours), and how hemmed in it is (ambient occlusion: creases come out darker).
  if (smooth || ao) {
    const R = 2 * detail; const filled = (x, y, z, bone) => { const n = grid.get(key(x, y, z)); return n && n.bone === bone; };
    for (const v of shown) {
      let nx = 0; let ny = 0; let nz = 0; const near = [];
      for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) {
        if (!dx && !dy && !dz) continue; const d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R + 1) continue;
        const f = filled(v.x + dx, v.y + dy, v.z + dz, v.bone);
        if (!f) { nx += dx; ny += dy; nz += dz; } else near.push([dx, dy, dz]);
      }
      const l = Math.hypot(nx, ny, nz);
      if (smooth && l > 0) v.n = [nx / l, ny / l, nz / l];
      if (ao && l > 0) {
        // Of the cells in the open half above the surface, how many are filled.
        const n = [nx / l, ny / l, nz / l]; let open = 0; let shut = 0;
        for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) {
          const dot = dx * n[0] + dy * n[1] + dz * n[2]; if (dot <= 0.5 || dx * dx + dy * dy + dz * dz > R * R + 1) continue;
          if (filled(v.x + dx, v.y + dy, v.z + dz, v.bone)) shut++; else open++;
        }
        v.ao = shut / Math.max(1, open + shut);
      }
    }
  }
  return { voxels: shown, count: voxels.length, detail };
}

/**
 * A shape in finer voxels: every coordinate and size times `d` (each old voxel becomes d x d x d).
 * `exact` (style option, used by the map art) also scales cones, half-spaces and `and` shapes; without it they stay in
 * model units as they always have, so sheets drawn before the option keep their pixels.
 */
function finer(shape, d, exact = false) {
  const out = { ...shape };
  const span = (a, b) => [Math.min(a, b) * d, Math.max(a, b) * d + d - 1];
  if (shape.box) { const [x0, y0, z0, x1, y1, z1] = shape.box; const [a, b] = span(x0, x1); const [c, e] = span(y0, y1); const [f, g] = span(z0, z1); out.box = [a, c, f, b, e, g]; }
  if (shape.ell) out.ell = shape.ell.map((v) => v * d);
  if (shape.rbox) { out.rbox = shape.rbox.map((v) => v * d); out.r = (shape.r ?? 0.5) * d; }
  if (shape.rod) { out.rod = shape.rod.map((v) => v * d); out.r = (shape.r ?? 0.6) * d; }
  if (shape.at) { const [x, y, z] = shape.at.map(Math.floor); out.box = [x * d, y * d, z * d, x * d + d - 1, y * d + d - 1, z * d + d - 1]; delete out.at; }
  if (exact && shape.frustum) out.frustum = shape.frustum.map((v) => v * d);
  // A half-space keeps its direction; only its point moves to the finer grid.
  if (exact && shape.half) out.half = (Array.isArray(shape.half[0]) ? shape.half : [shape.half]).map(([px, py, pz, nx, ny, nz]) => [px * d, py * d, pz * d, nx, ny, nz]);
  if (exact && shape.and) out.and = shape.and.map((sh) => finer(sh, d, exact));
  if (shape.cut) out.cut = finer(shape.cut, d, exact);
  if (shape.clip) out.clip = Object.fromEntries(Object.entries(shape.clip).map(([k, [lo, hi]]) => [k, [lo * d, hi * d + d - 1]]));
  return out;
}

// The six faces of a unit cube: outward normal and four corners (in order round the face).
export const FACES = [
  { n: [1, 0, 0], q: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], q: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], q: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], q: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], q: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], q: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
