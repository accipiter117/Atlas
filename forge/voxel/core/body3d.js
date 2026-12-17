// Sprite Forge 3D: body shapes for 3D (forge/voxel/three/body.json). Each bone's parts are scaled
// about the bone's own joint, its children's joints move with it, and the whole body is stood back
// on the ground; the animations need no change, since they only turn and shift bones. The result is
// a prepared unit with a new skeleton, its parts already resolved (u.parts3d), and the original kept
// (u.before) so the exporter can keep each frame's contact with the ground as it was.
import { resolve } from './parts.js';

const box6 = (a) => [Math.min(a[0], a[3]), Math.min(a[1], a[4]), Math.min(a[2], a[5]), Math.max(a[0], a[3]), Math.max(a[1], a[4]), Math.max(a[2], a[5])];

/** A shape moved by a map (point to point) that scales by k (per axis). Boxes and single voxels become sharp rounded boxes. */
function moveShape(sh, map, k) {
  const out = { ...sh };
  const mapBox = ([x0, y0, z0, x1, y1, z1]) => { const a = map([x0, y0, z0]); const b = map([x1, y1, z1]); return box6([...a, ...b]); };
  if (sh.at) { const c = sh.at.map(Math.floor); delete out.at; out.rbox = mapBox([...c, ...c.map((v) => v + 1)]); out.r = 0; }
  if (sh.box) { const [x0, y0, z0, x1, y1, z1] = box6(sh.box); delete out.box; out.rbox = mapBox([x0, y0, z0, x1 + 1, y1 + 1, z1 + 1]); out.r = 0; }
  if (sh.rbox) { out.rbox = mapBox(sh.rbox); out.r = (sh.r ?? 0.5) * Math.min(...k); }
  if (sh.ell) { const c = map(sh.ell.slice(0, 3)); out.ell = [...c, sh.ell[3] * k[0], sh.ell[4] * k[1], sh.ell[5] * k[2]]; }
  if (sh.rod) { out.rod = [...map(sh.rod.slice(0, 3)), ...map(sh.rod.slice(3, 6))]; out.r = (sh.r ?? 0.6) * (k[0] + k[1] + k[2]) / 3; }
  if (sh.frustum) { const f = sh.frustum; const a = map([f[0], f[1], f[2]]); const b = map([f[0], f[1], f[3]]); out.frustum = [a[0], a[1], a[2], b[2], f[4] * k[0], f[5] * k[1], f[6] * k[0], f[7] * k[1], (f[8] || 0) * k[0]]; }
  if (sh.and) out.and = sh.and.map((x) => moveShape(x, map, k));
  if (sh.half) { const one = (h) => [...map(h.slice(0, 3)), h[3] / k[0], h[4] / k[1], h[5] / k[2]]; out.half = Array.isArray(sh.half[0]) ? sh.half.map(one) : one(sh.half); }
  if (sh.cut) out.cut = moveShape(sh.cut, map, k);
  if (sh.clip) {
    // Clip ranges are whole cells, lo to hi inclusive (hi + 1 as a coordinate).
    const c = {};
    ['x', 'y', 'z'].forEach((ax, i) => {
      if (!sh.clip[ax]) return;
      const lo = [0, 0, 0]; const hi = [0, 0, 0]; lo[i] = Math.min(...sh.clip[ax]); hi[i] = Math.max(...sh.clip[ax]) + 1;
      const a = map(lo)[i]; const b = map(hi)[i];
      c[ax] = [Math.min(a, b), Math.max(a, b) - 1];
    });
    out.clip = c;
  }
  return out;
}

/** The unit with its body reshaped for 3D. body: { scale: { bone: [kx, ky, kz] } }. */
export function reshape(u, library, body, detail = null) {
  // 3D-only detail for this unit (forge/voxel/three/detail.json) joins its parts first.
  const extra = ((detail && detail.units) || {})[u.id] || [];
  // Letters swapped on named parts (detail.json recolour), so a part can take its own 3D colours.
  const swaps = ((detail && detail.recolour) || {})[u.id] || {};
  const swap = (sh, m) => ({ ...sh, ...(sh.c && m[sh.c] ? { c: m[sh.c] } : {}), ...(sh.cut ? { cut: swap(sh.cut, m) } : {}) });
  // Whole parts can be swapped for 3D versions (detail.json replace: by unit, slot:part id, a list of { bone, shapes }).
  const repl = ((detail && detail.replace) || {})[u.id] || {};
  // A replacement is painted first, so its own cuts (a hollow, an opening) cannot cut into other parts.
  const kept = []; const first = [];
  for (const p of resolve(u.model, library).parts) {
    const key = p.id.split(':').slice(0, 2).join(':');
    if (repl[key]) { if (p.id.endsWith(':0')) first.push(...repl[key].map((r, i) => ({ id: `${key}:3d${i}`, bone: r.bone, shapes: r.shapes }))); continue; }
    const m = swaps[key]; kept.push(m ? { ...p, shapes: p.shapes.map((sh) => swap(sh, m)) } : p);
  }
  const own = [...first, ...kept];
  const parts = [...own, ...extra.map((d, i) => ({ id: `detail3d:${i}`, bone: d.bone, shapes: d.shapes }))];
  const bones = u.skeleton.bones; const byId = Object.fromEntries(bones.map((b) => [b.id, b]));
  const K = (id) => (body.scale || {})[id] || [1, 1, 1];
  const newJoint = {};
  const mapOf = (id) => {
    // A point on bone id: from its old joint, scaled, to its new joint.
    const j = byId[id].joint; const k = K(id); const nj = jointOf(id);
    return (p) => [nj[0] + (p[0] - j[0]) * k[0], nj[1] + (p[1] - j[1]) * k[1], nj[2] + (p[2] - j[2]) * k[2]];
  };
  function jointOf(id) {
    if (newJoint[id]) return newJoint[id];
    const b = byId[id]; const o = (body.offset || {})[id] || [0, 0, 0];
    const j = b.parent ? mapOf(b.parent)(b.joint) : b.joint.slice();
    newJoint[id] = [j[0] + o[0], j[1] + o[1], j[2] + o[2]];
    return newJoint[id];
  }
  for (const b of bones) jointOf(b.id);
  let moved = parts.map((p) => (byId[p.bone] ? { ...p, shapes: p.shapes.map((sh) => moveShape(sh, mapOf(p.bone), K(p.bone))) } : p));
  // Stand him back on the ground: the lowest point of the legs at rest goes back to z = 0.
  const legLow = (ps) => Math.min(...ps.filter((p) => /^(thigh|shin)/.test(p.bone)).flatMap((p) => p.shapes.map((sh) => {
    if (sh.cut) return Infinity;
    if (sh.rbox) return Math.min(sh.rbox[2], sh.rbox[5]);
    if (sh.box) return Math.min(sh.box[2], sh.box[5]);
    if (sh.ell) return sh.ell[2] - sh.ell[5];
    if (sh.rod) return Math.min(sh.rod[2], sh.rod[5]) - (sh.r ?? 0.6);
    if (sh.at) return Math.floor(sh.at[2]);
    return Infinity;
  })));
  const dz = legLow(parts) - legLow(moved);
  if (Number.isFinite(dz) && dz) {
    const up = (p) => [p[0], p[1], p[2] + dz];
    moved = moved.map((p) => ({ ...p, shapes: p.shapes.map((sh) => moveShape(sh, up, [1, 1, 1])) }));
    for (const id of Object.keys(newJoint)) newJoint[id] = up(newJoint[id]);
  }
  const skeleton = { ...u.skeleton, bones: bones.map((b) => ({ ...b, joint: newJoint[b.id] })) };
  const anchors = Object.fromEntries(Object.entries(u.anchors || {}).map(([n, a]) => {
    if (!byId[a.bone]) return [n, a];
    const at = mapOf(a.bone)(a.at); return [n, { ...a, at: [at[0], at[1], at[2] + (dz || 0)] }];
  }));
  return { ...u, skeleton, anchors, parts3d: moved, colours3d: ((detail && detail.colours) || {})[u.id] || null, before: { skeleton: u.skeleton, parts } };
}
