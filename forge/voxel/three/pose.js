// Sprite Forge 3D: poses a 3D export (mesh3d.js) without three.js, for tests and for measuring.
// It follows the same rules as the loader: every bone sits at its pivot, moved by its track's
// shift, turned by its quaternion and scaled, inside its parent; the root carries the whole body.

const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
// Column-major, like three.js: translate, then turn, then scale.
const compose = ([px, py, pz], [x, y, z, w], [sx, sy, sz]) => {
  const x2 = x + x; const y2 = y + y; const z2 = z + z;
  const xx = x * x2; const xy = x * y2; const xz = x * z2; const yy = y * y2; const yz = y * z2; const zz = z * z2;
  const wx = w * x2; const wy = w * y2; const wz = w * z2;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    px, py, pz, 1,
  ];
};
export const applyM = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

/** One frame of one animation: { name: [rotation quaternion, shift, scale] } for every bone. */
export function trackAt(model, anim, frame) {
  const a = model.anims[anim]; const f = Math.max(0, Math.min(a.frames - 1, frame)); const out = {};
  for (const b of model.skeleton) {
    const t = a.tracks[b.name] || {};
    out[b.name] = [t.q ? t.q.slice(f * 4, f * 4 + 4) : [0, 0, 0, 1], t.p ? t.p.slice(f * 3, f * 3 + 3) : [0, 0, 0], t.s ? t.s.slice(f * 3, f * 3 + 3) : [1, 1, 1]];
  }
  return out;
}

/** World matrices (metres, three.js axes) of every bone's frame for a pose from trackAt; the stretch included. */
export function boneFrames(model, pose) {
  const byName = Object.fromEntries(model.skeleton.map((b) => [b.name, b]));
  const st = model.stretch || [1, 1, 1];
  const top = [st[0], 0, 0, 0, 0, st[1], 0, 0, 0, 0, st[2], 0, 0, 0, 0, 1];
  const out = {};
  const frameOf = (name) => {
    if (out[name]) return out[name];
    const b = byName[name]; const [q, p, s] = pose[name];
    const pp = b.parent ? byName[b.parent].pivot : [0, 0, 0];
    const local = compose([b.pivot[0] - pp[0] + p[0], b.pivot[1] - pp[1] + p[1], b.pivot[2] - pp[2] + p[2]], q, s);
    out[name] = mul(b.parent ? frameOf(b.parent) : top, local);
    return out[name];
  };
  for (const b of model.skeleton) frameOf(b.name);
  return out;
}

/** The four corners of a quad in its bone's rest space (metres, three.js axes, relative to the bone's pivot). */
export function quadCorners(model, q) {
  const [bone, dir, plane, u0, v0, u1, v1] = q; const a = dir >> 1; const [ua, va] = [0, 1, 2].filter((k) => k !== a);
  const vs = model.voxel; const piv = model.skeleton[bone].pivot;
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => {
    const f = [0, 0, 0]; f[a] = plane; f[ua] = u; f[va] = v; // Forge voxel units, Forge axes
    const t = [f[1] * vs, f[2] * vs, f[0] * vs]; // three.js axes, metres
    return [t[0] - piv[0], t[1] - piv[1], t[2] - piv[2]];
  });
}

const unb64 = (str) => { const bin = atob(str); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out.buffer; };
/** The posed corners of a smooth-look model (sprite-forge-smooth-mesh/1), each with its main bone's name. */
export function smoothCorners(model, anim, frame) {
  const F = boneFrames(model, trackAt(model, anim, frame));
  const p = new Int16Array(unb64(model.position)); const b = new Uint8Array(unb64(model.bones)); const w = new Uint8Array(unb64(model.weight));
  const out = [];
  for (let i = 0; i < p.length / 3; i++) {
    const rest = [p[i * 3] / model.quant, p[i * 3 + 1] / model.quant, p[i * 3 + 2] / model.quant];
    const pt = (k) => { const bone = model.skeleton[b[i * 2 + k]]; return applyM(F[bone.name], rest.map((v, a) => v - bone.pivot[a])); };
    const k = w[i] / 255; const a = pt(0); const c = k ? pt(1) : a;
    out.push({ bone: model.skeleton[b[i * 2]].name, at: a.map((v, j) => v * (1 - k) + c[j] * k) });
  }
  return out;
}

/** Lowest and highest point of the posed soldier: { min: [x, y, z], max: [x, y, z] } in metres. */
export function boundsOf(model, anim, frame, bones = null) {
  const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
  if (model.position) {
    for (const c of smoothCorners(model, anim, frame)) { if (bones && !bones.includes(c.bone)) continue; for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], c.at[i]); max[i] = Math.max(max[i], c.at[i]); } }
    return { min, max };
  }
  const F = boneFrames(model, trackAt(model, anim, frame));
  for (const q of model.quads) {
    const name = model.skeleton[q[0]].name; if (bones && !bones.includes(name)) continue;
    for (const c of quadCorners(model, q)) { const w = applyM(F[name], c); for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], w[i]); max[i] = Math.max(max[i], w[i]); } }
  }
  return { min, max };
}
