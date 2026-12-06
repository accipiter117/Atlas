// Sprite Forge 3D (voxel) mode: the skeleton, poses and in-between frames.
//
// A skeleton is a list of bones, each with a parent and a joint (the point it turns about, in
// model space at rest). A pose gives some bones a turn in degrees, [about x, about y, about z],
// optionally followed by a shift [dx, dy, dz] (raising a rifle to the shoulder), and may move
// the whole body with `root: [dx, dy, dz]` (bob, lunge). Bones a pose leaves out stay at rest.
// A timeline is a few key poses; the Forge fills in the frames between them.

// ---- Small 3D maths: a transform is [r00, r01, r02, tx, r10, r11, r12, ty, r20, r21, r22, tz] ----
export const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export function mul(a, b) {
  const o = new Array(12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c];
    o[r * 4 + 3] = a[r * 4] * b[3] + a[r * 4 + 1] * b[7] + a[r * 4 + 2] * b[11] + a[r * 4 + 3];
  }
  return o;
}
export const apply = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
export const turn = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z];
export const move = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
const rad = (d) => (d * Math.PI) / 180;
export function rotX(d) { const c = Math.cos(rad(d)); const s = Math.sin(rad(d)); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }
export function rotY(d) { const c = Math.cos(rad(d)); const s = Math.sin(rad(d)); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }
export function rotZ(d) { const c = Math.cos(rad(d)); const s = Math.sin(rad(d)); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; }
/**
 * Turn about a joint: [rx, ry, rz] degrees, applied about z, then y, then x; then shift by [dx, dy, dz].
 * An optional [sx, sy, sz] after the shift scales the bone about its joint first (1 is full size): a
 * portal tearing open from a slit, a light spilling out, ice spreading. A bone scaled to nothing is not drawn.
 */
export function about(joint, [rx = 0, ry = 0, rz = 0, dx = 0, dy = 0, dz = 0, sx = 1, sy = 1, sz = 1] = []) {
  const [x, y, z] = joint;
  const S = sx === 1 && sy === 1 && sz === 1 ? null : [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0];
  const R = mul(rotX(rx), mul(rotY(ry), rotZ(rz)));
  return mul(move(x + dx, y + dy, z + dz), mul(S ? mul(R, S) : R, move(-x, -y, -z)));
}

/** Where every bone is in this pose: { bone: transform from rest to posed, in model space }. */
export function boneTransforms(skeleton, pose = {}) {
  const out = {};
  const root = pose.root ? move(...pose.root) : IDENTITY;
  for (const b of skeleton.bones) { // parents come before children in the list
    const parent = b.parent ? out[b.parent] : root;
    out[b.id] = mul(parent, about(b.joint, (pose.bones || {})[b.id]));
  }
  return out;
}

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
/** A pose part way from a to b (t from 0 to 1), eased so motion settles into each key pose. */
export function blend(a, b, t, eased = true) {
  const k = eased ? ease(t) : t;
  const bones = {};
  for (const id of new Set([...Object.keys(a.bones || {}), ...Object.keys(b.bones || {})])) {
    const p = (a.bones || {})[id] || []; const q = (b.bones || {})[id] || [];
    const n = Math.max(3, p.length, q.length);
    const at = (v, i) => (v[i] ?? (i >= 6 ? 1 : 0)); // a missing scale is full size, a missing turn or shift none
    bones[id] = Array.from({ length: n }, (_, i) => lerp(at(p, i), at(q, i), k));
  }
  const ra = a.root || [0, 0, 0]; const rb = b.root || [0, 0, 0];
  return { bones, root: [0, 1, 2].map((i) => lerp(ra[i], rb[i], k)), ...(t < 0.5 ? extras(a) : extras(b)) };
}
const extras = (p) => { const o = { ...p }; delete o.bones; delete o.root; return o; };

/**
 * The poses of every frame of a timeline: { keys: [pose, ...], frames, loop, eased, at, fx }.
 * Keys are spread evenly over the frames unless `at` gives the frame each key lands on
 * ([0, 2, 3, 7]: a quick snap then a slow settle). A looping timeline blends the last key back
 * to the first. fx: { frame: ['flash', 'smoke:1'] } adds effects to single frames, so they never
 * smear into the in-betweens.
 */
export function timelineFrames(t) {
  const keys = t.keys; const n = t.frames || keys.length; const loop = t.loop !== false;
  const spans = loop ? keys.length : keys.length - 1;
  // Where each frame falls between the keys, as a key number plus a fraction.
  const at = t.at && t.at.length === keys.length ? [...t.at, loop ? n : n - 1] : null;
  const place = (i) => {
    if (!at) return spans ? (i / (loop ? n : Math.max(1, n - 1))) * spans : 0;
    let k = 0; while (k < keys.length - 1 && i >= at[k + 1]) k++;
    const span = at[k + 1] - at[k];
    return k + (span > 0 ? Math.min(1, (i - at[k]) / span) : 0);
  };
  const out = [];
  for (let i = 0; i < n; i++) {
    const pos = place(i);
    const k = Math.min(Math.floor(pos), keys.length - 1); const f = pos - k;
    const a = keys[k]; const b = keys[(k + 1) % keys.length];
    const pose = f < 1e-6 || (!loop && k === keys.length - 1) ? blend(a, a, 0) : blend(a, b, f, t.eased !== false);
    pose.fx = (t.fx || {})[i] || [];
    out.push(pose);
  }
  return out;
}
