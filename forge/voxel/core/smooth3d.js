// Sprite Forge 3D: smooth 3D soldiers. Instead of turning a model's shapes into cubes, every shape
// is read as the true solid it describes (a rod is a capsule, an ellipsoid a smooth egg, a rounded
// box a bevelled block), the solids of each bone are joined (painted in order, with cuts and clips,
// exactly as the cubes are), and the surface is traced with a fine net and then thinned to a budget
// with the colour borders kept. The skeleton, animations and anchors are the cube export's own
// (mesh3d.js), so the smooth soldier moves exactly as the sprite and the cube model do.
//
// Shapes are in model units (x forward, y left, z up). A box from a to b fills the cells a to b,
// so it runs from a to b + 1; a single voxel (at) is one cell; ellipsoids, rods and rounded boxes
// are the continuous shapes the cube compiler samples.

import { resolve } from './parts.js';
import { meshOf } from './mesh3d.js';
import { frustumDist } from './shapes.js';
import { ROLE_LETTERS } from './unit.js';

// ---- Distances to each shape (negative inside) ----
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
function sdBox(p, lo, hi) {
  const qx = Math.abs(p[0] - (lo[0] + hi[0]) / 2) - (hi[0] - lo[0]) / 2;
  const qy = Math.abs(p[1] - (lo[1] + hi[1]) / 2) - (hi[1] - lo[1]) / 2;
  const qz = Math.abs(p[2] - (lo[2] + hi[2]) / 2) - (hi[2] - lo[2]) / 2;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
}
const lohi = (a) => [[Math.min(a[0], a[3]), Math.min(a[1], a[4]), Math.min(a[2], a[5])], [Math.max(a[0], a[3]), Math.max(a[1], a[4]), Math.max(a[2], a[5])]];

/** A shape as { d(p), lo, hi } (distance, and the box it lives in). Returns null for an empty shape. */
export function solidOf(shape) {
  let s;
  if (shape.at) { const a = shape.at.map(Math.floor); const lo = a; const hi = a.map((v) => v + 1); s = { d: (p) => sdBox(p, lo, hi), lo, hi }; }
  else if (shape.box) { const [lo, h] = lohi(shape.box); const hi = h.map((v) => v + 1); s = { d: (p) => sdBox(p, lo, hi), lo, hi }; }
  else if (shape.ell) {
    const [cx, cy, cz, rx, ry, rz] = shape.ell; const r = [Math.max(rx, 1e-3), Math.max(ry, 1e-3), Math.max(rz, 1e-3)];
    s = { d: (p) => {
      // A good estimate of the distance to an ellipsoid (exact on a sphere).
      const x = (p[0] - cx) / r[0]; const y = (p[1] - cy) / r[1]; const z = (p[2] - cz) / r[2];
      const k0 = len3(x, y, z); const k1 = len3(x / r[0], y / r[1], z / r[2]);
      return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
    }, lo: [cx - r[0], cy - r[1], cz - r[2]], hi: [cx + r[0], cy + r[1], cz + r[2]] };
  } else if (shape.rbox) {
    const [lo, hi] = lohi(shape.rbox); const r = Math.max(0, Math.min(shape.r ?? 0.5, ...[0, 1, 2].map((i) => (hi[i] - lo[i]) / 2)));
    const ilo = lo.map((v) => v + r); const ihi = hi.map((v) => v - r);
    s = { d: (p) => sdBox(p, ilo, ihi) - r, lo, hi };
  } else if (shape.and) {
    const parts = shape.and.map(solidOf).filter(Boolean); if (parts.length < shape.and.length) return null;
    s = { d: (p) => Math.max(...parts.map((q) => q.d(p))), lo: [0, 1, 2].map((i) => Math.max(...parts.map((q) => q.lo[i]))), hi: [0, 1, 2].map((i) => Math.min(...parts.map((q) => q.hi[i]))) };
  } else if (shape.frustum) {
    const f = shape.frustum; const R = Math.max(f[4], f[5], f[6], f[7]) + Math.abs(f[8] || 0);
    s = { d: (p) => frustumDist(p, f), lo: [f[0] - R, f[1] - R, Math.min(f[2], f[3])], hi: [f[0] + R, f[1] + R, Math.max(f[2], f[3])] };
  } else if (shape.rod) {
    const [x0, y0, z0, x1, y1, z1] = shape.rod; const r = shape.r ?? 0.6;
    const vx = x1 - x0; const vy = y1 - y0; const vz = z1 - z0; const l2 = vx * vx + vy * vy + vz * vz || 1;
    s = { d: (p) => {
      const px = p[0] - x0; const py = p[1] - y0; const pz = p[2] - z0;
      const t = Math.max(0, Math.min(1, (px * vx + py * vy + pz * vz) / l2));
      return len3(px - vx * t, py - vy * t, pz - vz * t) - r;
    }, lo: [Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.min(z0, z1) - r], hi: [Math.max(x0, x1) + r, Math.max(y0, y1) + r, Math.max(z0, z1) + r] };
  } else throw new Error(`Unknown shape: ${JSON.stringify(shape)}`);
  const k = shape.clip;
  if (k) {
    // Keep only the cells inside the ranges: x from lo to hi + 1 (cells are inclusive).
    const clo = [-1e9, -1e9, -1e9]; const chi = [1e9, 1e9, 1e9];
    ['x', 'y', 'z'].forEach((ax, i) => { if (k[ax]) { clo[i] = Math.min(...k[ax]); chi[i] = Math.max(...k[ax]) + 1; } });
    const inner = s.d;
    s = { d: (p) => Math.max(inner(p), sdBox(p, clo, chi)), lo: s.lo.map((v, i) => Math.max(v, clo[i])), hi: s.hi.map((v, i) => Math.min(s.hi[i], chi[i])) };
    if (s.lo.some((v, i) => v > s.hi[i])) return null;
  }
  if (shape.half) {
    // Keep only the side of a plane (point, then the normal pointing away from what is kept).
    // (One plane, or a list of planes: a band between two.)
    for (const [px, py, pz, nx, ny, nz] of Array.isArray(shape.half[0]) ? shape.half : [shape.half]) {
      const l = len3(nx, ny, nz) || 1; const inner = s.d;
      s = { ...s, d: (p) => Math.max(inner(p), ((p[0] - px) * nx + (p[1] - py) * ny + (p[2] - pz) * nz) / l) };
    }
  }
  return s;
}

/** The solids of one bone in paint order: [{ d, lo, hi, c, cut }]. */
export function solidsOf(shapes) {
  const out = [];
  for (const sh of shapes) {
    if (sh.cut) { const s = solidOf({ ...sh.cut, clip: sh.cut.clip || sh.clip }); if (s) out.push({ ...s, cut: true }); continue; }
    const s = solidOf(sh); if (s) out.push({ ...s, c: sh.glow ? `${sh.c}*` : sh.c });
  }
  return out;
}

/** The joined distance at p (capped at `cap` far from everything, which is all the tracing needs). */
function fieldAt(solids, p, cap) {
  let d = cap;
  for (const s of solids) {
    if (p[0] < s.lo[0] - cap || p[1] < s.lo[1] - cap || p[2] < s.lo[2] - cap || p[0] > s.hi[0] + cap || p[1] > s.hi[1] + cap || p[2] > s.hi[2] + cap) continue;
    const ds = s.d(p);
    d = s.cut ? Math.max(d, -ds) : Math.min(d, ds);
  }
  return d;
}
/** The colour letter at a point on or just inside the surface: the last shape painted there. */
function colourAt(solids, p, tol) {
  let c = null; let best = null; let bestD = Infinity;
  for (const s of solids) {
    if (s.cut) continue;
    if (p[0] < s.lo[0] - tol || p[1] < s.lo[1] - tol || p[2] < s.lo[2] - tol || p[0] > s.hi[0] + tol || p[1] > s.hi[1] + tol || p[2] > s.hi[2] + tol) continue;
    const ds = s.d(p);
    if (ds <= tol) c = s.c;
    if (ds < bestD) { bestD = ds; best = s.c; }
  }
  if (c === null && best === null) for (const s of solids) { if (s.cut) continue; const ds = s.d(p); if (ds < bestD) { bestD = ds; best = s.c; } }
  return c ?? best;
}

// ---- Tracing the surface: a net over a fine grid, each corner placed on the surface ----
/**
 * The surface of one bone's solids as { pos: [x, y, z][], tris: [a, b, c][], col: letter per triangle }.
 * step: grid spacing in model units.
 */
export function traceBone(solids, step) {
  if (!solids.some((s) => !s.cut)) return { pos: [], tris: [], col: [] };
  const lo = [0, 1, 2].map((i) => Math.min(...solids.filter((s) => !s.cut).map((s) => s.lo[i])) - 2 * step);
  const hi = [0, 1, 2].map((i) => Math.max(...solids.filter((s) => !s.cut).map((s) => s.hi[i])) + 2 * step);
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 1);
  const cap = 3 * step;
  const at = (i, j, k) => [lo[0] + i * step, lo[1] + j * step, lo[2] + k * step];
  const F = new Float32Array(n[0] * n[1] * n[2]);
  const idx = (i, j, k) => (k * n[1] + j) * n[0] + i;
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[idx(i, j, k)] = fieldAt(solids, at(i, j, k), cap);
  // One vertex per grid cell that the surface crosses.
  const cellV = new Map(); const pos = [];
  const field = (p) => fieldAt(solids, p, cap);
  const grad = (p) => { const e = step * 0.25; return [field([p[0] + e, p[1], p[2]]) - field([p[0] - e, p[1], p[2]]), field([p[0], p[1] + e, p[2]]) - field([p[0], p[1] - e, p[2]]), field([p[0], p[1], p[2] + e]) - field([p[0], p[1], p[2] - e])]; };
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const corner = (c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1];
  const vertexOf = (i, j, k) => {
    const key = idx(i, j, k); if (cellV.has(key)) return cellV.get(key);
    const vals = []; for (let c = 0; c < 8; c++) { const [a, b, d] = corner(c); vals.push(F[idx(i + a, j + b, k + d)]); }
    let sx = 0; let sy = 0; let sz = 0; let m = 0;
    for (const [a, b] of EDGES) {
      if ((vals[a] < 0) === (vals[b] < 0)) continue;
      const t = vals[a] / (vals[a] - vals[b]); const ca = corner(a); const cb = corner(b);
      sx += ca[0] + (cb[0] - ca[0]) * t; sy += ca[1] + (cb[1] - ca[1]) * t; sz += ca[2] + (cb[2] - ca[2]) * t; m++;
    }
    let p = [lo[0] + (i + sx / m) * step, lo[1] + (j + sy / m) * step, lo[2] + (k + sz / m) * step];
    // Pull it onto the surface (corners of boxes come out a little rounded, which reads well).
    for (let it = 0; it < 3; it++) {
      const d = field(p); const g = grad(p); const gl = len3(...g); if (gl < 1e-9) break;
      const move = Math.max(-step * 0.75, Math.min(step * 0.75, d));
      p = [p[0] - (g[0] / gl) * move, p[1] - (g[1] / gl) * move, p[2] - (g[2] / gl) * move];
    }
    // Stay inside the cell's neighbourhood, so thin parts don't fold over.
    p = p.map((v, a) => Math.max(lo[a] + ([i, j, k][a] - 0.5) * step, Math.min(lo[a] + ([i, j, k][a] + 1.5) * step, v)));
    cellV.set(key, pos.length); pos.push(p); return pos.length - 1;
  };
  const quads = [];
  // Every grid edge the surface crosses gives a quad joining the 4 cells round it.
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const v0 = F[idx(i, j, k)];
    for (let a = 0; a < 3; a++) {
      const di = a === 0 ? 1 : 0; const dj = a === 1 ? 1 : 0; const dk = a === 2 ? 1 : 0;
      if (i + di >= n[0] || j + dj >= n[1] || k + dk >= n[2]) continue;
      const v1 = F[idx(i + di, j + dj, k + dk)];
      if ((v0 < 0) === (v1 < 0)) continue;
      // The four cells sharing this edge.
      let cs;
      if (a === 0) cs = [[i, j - 1, k - 1], [i, j, k - 1], [i, j, k], [i, j - 1, k]];
      else if (a === 1) cs = [[i - 1, j, k - 1], [i - 1, j, k], [i, j, k], [i, j, k - 1]];
      else cs = [[i - 1, j - 1, k], [i, j - 1, k], [i, j, k], [i - 1, j, k]];
      const q = cs.map(([x, y, z]) => vertexOf(x, y, z));
      quads.push(v0 < 0 ? q : q.slice().reverse());
    }
  }
  const tris = []; const col = [];
  const inward = (t) => {
    const c = [0, 1, 2].map((a) => (pos[t[0]][a] + pos[t[1]][a] + pos[t[2]][a]) / 3);
    const g = grad(c); const gl = len3(...g) || 1;
    return colourAt(solids, c.map((v, a) => v - (g[a] / gl) * step * 0.3), step * 0.05);
  };
  for (const q of quads) {
    // Split along the shorter diagonal.
    const d02 = len3(...[0, 1, 2].map((a) => pos[q[0]][a] - pos[q[2]][a])); const d13 = len3(...[0, 1, 2].map((a) => pos[q[1]][a] - pos[q[3]][a]));
    const ts = d02 <= d13 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]];
    for (const t of ts) if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) { tris.push(t); col.push(inward(t)); }
  }
  return { pos, tris, col };
}

// ---- Thinning: collapse the cheapest edges (by how far they move the surface) to a budget ----
function planeQ(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = len3(...n);
  if (l < 1e-12) return null; const area = l / 2; n = n.map((x) => x / l); const d = -(n[0] * a[0] + n[1] * a[1] + n[2] * a[2]);
  const p = [n[0], n[1], n[2], d]; const Q = new Float64Array(10); let o = 0;
  for (let r = 0; r < 4; r++) for (let s = r; s < 4; s++) Q[o++] = p[r] * p[s] * area;
  return Q;
}
const qAdd = (A, B, k = 1) => { for (let i = 0; i < 10; i++) A[i] += B[i] * k; };
function qErr(Q, [x, y, z]) {
  return Q[0] * x * x + 2 * Q[1] * x * y + 2 * Q[2] * x * z + 2 * Q[3] * x + Q[4] * y * y + 2 * Q[5] * y * z + 2 * Q[6] * y + Q[7] * z * z + 2 * Q[8] * z + Q[9];
}
const normalOf = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };

/** Thin a traced surface to about `target` triangles, keeping its shape and its colour borders. */
export function thin(mesh, target) {
  const pos = mesh.pos.map((p) => p.slice()); const tris = mesh.tris.map((t) => t.slice()); const col = mesh.col.slice();
  const alive = new Uint8Array(tris.length).fill(1); let count = tris.length;
  if (count <= target) return mesh;
  const vf = pos.map(() => new Set()); tris.forEach((t, f) => t.forEach((v) => vf[v].add(f)));
  const Q = pos.map(() => new Float64Array(10));
  tris.forEach((t) => { const q = planeQ(pos[t[0]], pos[t[1]], pos[t[2]]); if (q) t.forEach((v) => qAdd(Q[v], q)); });
  // Colour borders: a steep plane along each border edge, so borders stay where they are.
  const edgeFaces = new Map(); const ek = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  tris.forEach((t, f) => { for (let e = 0; e < 3; e++) { const k = ek(t[e], t[(e + 1) % 3]); const l = edgeFaces.get(k); if (l) l.push(f); else edgeFaces.set(k, [f]); } });
  for (const [k, fs] of edgeFaces) {
    if (fs.length === 2 && col[fs[0]] === col[fs[1]]) continue;
    const [a, b] = k.split(',').map(Number); const t = tris[fs[0]]; const n = normalOf(pos[t[0]], pos[t[1]], pos[t[2]]);
    const e = [0, 1, 2].map((i) => pos[b][i] - pos[a][i]); const el = len3(...e) || 1;
    const third = [pos[a][0] + n[0], pos[a][1] + n[1], pos[a][2] + n[2]];
    const q = planeQ(pos[a], pos[b], third); if (!q) continue; const w = 20 * el * el;
    qAdd(Q[a], q, w); qAdd(Q[b], q, w);
  }
  // A heap of edges by cost.
  const heap = []; const ver = new Uint32Array(pos.length);
  const push = (item) => { heap.push(item); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1; const r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const cost = (a, b) => {
    const q = new Float64Array(10); qAdd(q, Q[a]); qAdd(q, Q[b]);
    const mid = [0, 1, 2].map((i) => (pos[a][i] + pos[b][i]) / 2);
    let best = pos[a]; let e = qErr(q, pos[a]);
    for (const p of [pos[b], mid]) { const x = qErr(q, p); if (x < e) { e = x; best = p; } }
    return [e, best.slice()];
  };
  const queue = (a, b) => { const [e, p] = cost(a, b); push([e, a, b, ver[a], ver[b], p]); };
  for (const k of edgeFaces.keys()) { const [a, b] = k.split(',').map(Number); queue(a, b); }
  while (count > target && heap.length) {
    const [, a, b, va, vb, p] = pop();
    if (ver[a] !== va || ver[b] !== vb || !vf[a].size || !vf[b].size) continue;
    const shared = [...vf[a]].filter((f) => vf[b].has(f));
    if (!shared.length) continue;
    // Keep the mesh a proper surface: the two ends may share only the two faces on the edge's sides.
    const na = new Set(); for (const f of vf[a]) for (const v of tris[f]) na.add(v);
    let common = 0; for (const f of vf[b]) for (const v of tris[f]) if (v !== a && v !== b && na.has(v)) { common++; }
    const nbrs = new Set(); for (const f of vf[b]) for (const v of tris[f]) if (v !== a && v !== b && na.has(v)) nbrs.add(v);
    if (nbrs.size > 2) continue;
    // No face may flip or collapse to a sliver.
    let bad = false;
    for (const v of [a, b]) for (const f of vf[v]) {
      if (shared.includes(f)) continue;
      const t = tris[f]; const before = normalOf(pos[t[0]], pos[t[1]], pos[t[2]]);
      const pts = t.map((x) => (x === a || x === b ? p : pos[x])); const after = normalOf(...pts);
      if (before[0] * after[0] + before[1] * after[1] + before[2] * after[2] <= 0.2 * len3(...before) * len3(...after)) { bad = true; break; }
    }
    if (bad || common < 0) continue;
    // Collapse b into a.
    pos[a] = p; qAdd(Q[a], Q[b]);
    for (const f of shared) { alive[f] = 0; count--; for (const v of tris[f]) vf[v].delete(f); }
    for (const f of vf[b]) { tris[f] = tris[f].map((x) => (x === b ? a : x)); vf[a].add(f); }
    vf[b].clear(); ver[a]++; ver[b]++;
    const around = new Set(); for (const f of vf[a]) for (const v of tris[f]) if (v !== a) around.add(v);
    for (const v of around) queue(a, v);
  }
  // Pack what is left.
  const map = new Map(); const out = { pos: [], tris: [], col: [] };
  tris.forEach((t, f) => {
    if (!alive[f]) return;
    out.tris.push(t.map((v) => { if (!map.has(v)) { map.set(v, out.pos.length); out.pos.push(pos[v]); } return map.get(v); }));
    out.col.push(col[f]);
  });
  return out;
}

// ---- The export ----
const b64 = (bytes) => {
  const u8 = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength); let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s);
};
export const SMOOTH_FORMAT = 'sprite-forge-smooth-mesh/1';
const QUANT = 4096; // positions are stored in 1/4096 m

/**
 * The smooth 3D export of a prepared unit. opts: everything meshOf takes, plus step (grid spacing
 * in model units, default 0.35), triangles (the budget, default 6000), crease (degrees: sharper
 * folds than this keep a hard edge, default 70), bend (joints that bend smoothly: { bone: metres }), perBone ({ bone: { step, share } }: a finer grid and a bigger share of the budget for a bone, such as the head).
 */
export function smoothOf(u, library, opts = {}) {
  const { step = 0.35, triangles = 6000, crease = 70, materials = null, perBone = {}, bend = { thighL: 0.1, thighR: 0.1, shinL: 0.08, shinR: 0.08 } } = opts;
  const base = meshOf(u, library, opts);
  const s = base.voxel * base.detail; // metres per model unit
  const parts = u.parts3d || resolve(u.model, library).parts;
  // Glowing letters on named parts (materials.glow: { 'slot:part': 'letters' }) are kept apart from the same letters elsewhere.
  const glowOf = (id) => { const k = id.split(':').slice(0, 2).join(':'); const g = (materials?.glow || {})[k]; return !g ? null : typeof g === 'string' ? { letters: g } : g; };
  const glowColours = {}; const glowStrength = {};
  const lens = (sh, depth) => (depth && sh.ell ? { ...sh, ell: [sh.ell[0], sh.ell[1], sh.ell[2], sh.ell[3] * depth, sh.ell[4], sh.ell[5]] } : sh);
  const byBone = new Map();
  for (const p of parts) {
    if (!byBone.has(p.bone)) byBone.set(p.bone, []); const g = glowOf(p.id || '');
    if (g) { Object.assign(glowColours, g.colours || {}); if (g.strength !== undefined) for (const ch of g.letters) glowStrength[`${ch}*`] = g.strength; }
    let shapes = p.shapes;
    if (g && g.size && g.size !== 1) {
      // Each lens (the first glowing ellipsoid round each centre) and everything ringed round it shrink about its centre.
      const centres = []; for (const sh of shapes) if (sh.ell && g.letters.includes(sh.c) && !centres.some((c) => Math.hypot(c[1] - sh.ell[1], c[2] - sh.ell[2]) < 0.6)) centres.push(sh.ell.slice(0, 3));
      shapes = shapes.map((sh) => {
        if (!sh.ell) return sh; const c = centres.find((q) => Math.hypot(q[1] - sh.ell[1], q[2] - sh.ell[2]) < 0.6); if (!c) return sh;
        const k = g.size; const e = sh.ell;
        return { ...sh, ell: [e[0], c[1] + (e[1] - c[1]) * k, c[2] + (e[2] - c[2]) * k, e[3], e[4] * k, e[5] * k] };
      });
    }
    if (g && g.brow) {
      // A frown: each lens (and its rim, a little higher) is cut off by a slanted line across its top,
      // lower towards the nose (the middle of the lenses) and higher at the outside.
      const centres = []; for (const sh of shapes) if (sh.ell && g.letters.includes(sh.c) && !centres.some((c) => Math.hypot(c[1] - sh.ell[1], c[2] - sh.ell[2]) < 0.6)) centres.push(sh.ell.slice(0, 3));
      const mid = centres.reduce((t, c) => t + c[1], 0) / Math.max(1, centres.length); const t = Math.tan((g.brow.slant * Math.PI) / 180);
      shapes = shapes.map((sh) => {
        if (!sh.ell) return sh; const c = centres.find((q) => Math.hypot(q[1] - sh.ell[1], q[2] - sh.ell[2]) < 0.9); if (!c) return sh;
        const out = c[1] > mid ? -1 : 1; const top = g.brow.top + (g.letters.includes(sh.c) ? 0 : g.brow.rim || 0);
        return { ...sh, half: [c[0], c[1], c[2] + top, 0, out * t, 1] };
      });
    }
    byBone.get(p.bone).push(...shapes.map((sh) => (g && sh.c && g.letters.includes(sh.c) ? lens({ ...sh, glow: true }, g.depth) : sh)));
  }
  const boneIndex = Object.fromEntries(base.skeleton.map((b, i) => [b.name, i]));
  const traced = [];
  const solidsByBone = new Map();
  for (const [bone, shapes] of byBone) { if (boneIndex[bone] === undefined) continue; const sol = solidsOf(shapes); solidsByBone.set(bone, sol); const bs = (perBone[bone] || {}).step || step; const m = traceBone(sol, bs); if (m.tris.length) traced.push([bone, m, bs]); }
  // Each bone's share of the budget: its surface (traced triangles, scaled back to the main grid), times its share (perBone).
  const weightOf = ([bone, m, bs]) => m.tris.length * (bs / step) ** 2 * ((perBone[bone] || {}).share || 1);
  const total = traced.reduce((t, x) => t + weightOf(x), 0);
  // Every bone keeps its share of the budget (small bones at least a few dozen triangles).
  const meshes = traced.map((x) => [x[0], thin(x[1], Math.max(60, Math.round((weightOf(x) / total) * triangles))), x[2]]);
  // Flat colour table, as the cube export: one colour per letter.
  const letters = [...new Set(meshes.flatMap(([, m]) => m.col))].sort();
  // 3D-only colours: glowing letters' own (materials.json), then the unit's (detail.json colours).
  const own = u.colours3d || {};
  const palette = letters.map((l) => { if (glowColours[l]) return glowColours[l]; if (own[l[0]]) return own[l[0]]; const k = base.letters.indexOf(l[0]); return k >= 0 ? base.palette[k] : (u.palette[l[0]] || '#ff00ff').slice(0, 7); });
  const team = letters.map((l, i) => ('efghi'.includes(l[0]) ? i : -1)).filter((i) => i >= 0);
  // How each colour catches the light: [rough, metal, glow, fabric] from its palette role (materials.json).
  const roleOf = (ch) => Object.keys(ROLE_LETTERS).find((r) => ROLE_LETTERS[r].includes(ch)) || 'other';
  const surfaces = materials ? letters.map((l) => { const r = (materials.letters || {})[l[0]] || materials.roles[roleOf(l[0])] || materials.roles.other; return [r.rough, r.metal, l.endsWith('*') ? glowStrength[l] ?? materials.glowStrength ?? 1 : 0, r.fabric ?? 0]; }) : null;
  // Corners: split wherever the colour changes or the surface folds sharply, so each flat-coloured
  // patch gets its own corners and folds stay crisp; elsewhere the shading is smooth.
  const cosCrease = Math.cos((crease * Math.PI) / 180);
  const P = []; const N = []; const C = []; const B = []; const W = []; const I = [];
  const pivot = Object.fromEntries(base.skeleton.map((b) => [b.name, b.pivot]));
  const parentOf = Object.fromEntries(base.skeleton.map((b) => [b.name, b.parent]));
  for (const [bone, m, bstep] of meshes) {
    const fn = m.tris.map((t) => { const n = normalOf(m.pos[t[0]], m.pos[t[1]], m.pos[t[2]]); const l = len3(...n) || 1; return n.map((x) => x / l); });
    const vfaces = m.pos.map(() => []); m.tris.forEach((t, f) => t.forEach((v) => vfaces[v].push(f)));
    const corner = new Map(); // `${v}|${colour}|${group}` -> index
    const sol = solidsByBone.get(bone); const e = bstep * 0.5; const cap = 3 * bstep;
    // Shading follows the true shape (the slope of its distance field), not the thinned triangles.
    const trueNormal = (p) => {
      const g = [0, 1, 2].map((a) => { const hi = p.slice(); const lo = p.slice(); hi[a] += e; lo[a] -= e; return fieldAt(sol, hi, cap) - fieldAt(sol, lo, cap); });
      const l = len3(...g); return l > 1e-9 ? g.map((x) => x / l) : null;
    };
    m.tris.forEach((t, f) => {
      const ids = t.map((v) => {
        // A corner is shared by the faces round it of one colour; only a very sharp fold (a box's
        // edge, a cut) splits it further, so edges that are meant to be crisp stay crisp.
        const group = vfaces[v].filter((g) => m.col[g] === m.col[f] && fn[g][0] * fn[f][0] + fn[g][1] * fn[f][1] + fn[g][2] * fn[f][2] >= cosCrease).sort((x, y) => x - y)[0];
        const key = `${v}|${m.col[f]}|${group}`;
        if (corner.has(key)) return corner.get(key);
        const p = m.pos[v]; const three = [p[1] * s, p[2] * s, p[0] * s];
        // Smooth bends at hips and knees: near the joint, part of the corner follows the parent bone.
        let w = 0; const par = parentOf[bone];
        if (bend[bone] && par && par !== 'root') {
          const pv = pivot[bone]; const dist = len3(three[0] - pv[0], three[1] - pv[1], three[2] - pv[2]);
          w = Math.max(0, 0.5 * (1 - dist / bend[bone]));
        }
        let nf = trueNormal(p);
        // Where the true slope disagrees badly with the faces here (a sharp edge), use the faces' average.
        const avg = [0, 0, 0]; for (const g of vfaces[v]) if (m.col[g] === m.col[f] && fn[g][0] * fn[f][0] + fn[g][1] * fn[f][1] + fn[g][2] * fn[f][2] >= cosCrease) for (let a = 0; a < 3; a++) avg[a] += fn[g][a];
        const al = len3(...avg) || 1; const av = avg.map((x) => x / al);
        if (!nf || nf[0] * av[0] + nf[1] * av[1] + nf[2] * av[2] < 0.5) nf = len3(...avg) > 1e-9 ? av : fn[f];
        if (len3(...nf) < 0.5) nf = [0, 0, 1];
        const k = P.length / 3; P.push(...three.map((x) => Math.round(x * QUANT))); C.push(letters.indexOf(m.col[f]));
        N.push(Math.round(nf[1] * 127), Math.round(nf[2] * 127), Math.round(nf[0] * 127));
        B.push(boneIndex[bone], w > 0 ? boneIndex[par] : boneIndex[bone]); W.push(Math.round(w * 255));
        corner.set(key, k); return k;
      });
      I.push(...ids);
    });
  }
  const { quads: _q, triangles: _t, palette: _p, letters: _l, team: _tm, ...rest } = base;
  void _q; void _t; void _p; void _l; void _tm;
  const big = P.length / 3 > 65535;
  return {
    ...rest, format: SMOOTH_FORMAT, look: 'smooth',
    palette, letters, team: { role: base.team.role, colours: team }, ...(surfaces ? { surfaces } : {}),
    vertices: P.length / 3, triangles: I.length / 3, quant: QUANT,
    position: b64(new Int16Array(P)), normal: b64(new Int8Array(N)), colour: b64(new Uint8Array(C)), bones: b64(new Uint8Array(B)), weight: b64(new Uint8Array(W)),
    index: b64(big ? new Uint32Array(I) : new Uint16Array(I)), indexBits: big ? 32 : 16,
  };
}
