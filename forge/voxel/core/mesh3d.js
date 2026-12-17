// Sprite Forge 3D: real 3D meshes from voxel models, for three.js games (Frontier Strike first).
//
// The 2D look draws a posed voxel model from above in 8 facings. A 3D game wants the same model
// as one mesh it can light, shadow and turn freely, with the skeleton and the animations, so it is
// exported as data a small loader (forge/voxel/three/voxel3d.js) turns into a three.js SkinnedMesh:
//   1. compile the unit's parts into voxels at a chosen detail (1 = a voxel per model unit);
//   2. greedy-mesh every bone's exposed faces into rectangles of one colour (undersides and backs
//      included: a 3D camera sees them), stored as small integers in voxel units;
//   3. give every bone its pivot, its parent and, for every animation frame, its turn, shift and
//      scale, sampled from the Forge timelines (secondary motion included);
//   4. add anchors (muzzle, hand, head), the colour of every letter (one flat colour each: the
//      game's lights do the shading), the team-colour letters, and the animation effects.
// Axes in the file are three.js axes: y up, the soldier facing +z, his left towards +x, metres,
// feet on y = 0. A Forge point (x forward, y left, z up) becomes (y, z, x).
// The same model, parts and timelines always give the same file.

import { compile } from './shapes.js';
import { resolve } from './parts.js';
import { posesOf } from './unit.js';
import { boneTransforms, apply } from './skeleton.js';

export const MESH_FORMAT = 'sprite-forge-voxel-mesh/1';

const r4 = (v) => Math.round(v * 10000) / 10000;
const toThree = ([x, y, z]) => [y, z, x];
const rad = (d) => (d * Math.PI) / 180;

/** A Forge turn [rx, ry, rz] (degrees, R = Rx Ry Rz about Forge axes) as a three.js quaternion [x, y, z, w]. */
export function quatOf(rx = 0, ry = 0, rz = 0) {
  const cx = Math.cos(rad(rx)); const sx = Math.sin(rad(rx)); const cy = Math.cos(rad(ry)); const sy = Math.sin(rad(ry)); const cz = Math.cos(rad(rz)); const sz = Math.sin(rad(rz));
  // R = Rx Ry Rz in Forge axes.
  const Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]]; const Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]; const Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
  const mm = (a, b) => a.map((row, i) => b[0].map((_, j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
  const R = mm(mm(Rx, Ry), Rz);
  // The same turn in three.js axes: three = P forge, with P taking (x, y, z) to (y, z, x).
  const P = [[0, 1, 0], [0, 0, 1], [1, 0, 0]]; const Pt = [[0, 0, 1], [1, 0, 0], [0, 1, 0]];
  const M = mm(mm(P, R), Pt);
  const tr = M[0][0] + M[1][1] + M[2][2];
  let q;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); q = [(M[2][1] - M[1][2]) * s, (M[0][2] - M[2][0]) * s, (M[1][0] - M[0][1]) * s, 0.25 / s]; }
  else if (M[0][0] > M[1][1] && M[0][0] > M[2][2]) { const s = 2 * Math.sqrt(1 + M[0][0] - M[1][1] - M[2][2]); q = [0.25 * s, (M[0][1] + M[1][0]) / s, (M[0][2] + M[2][0]) / s, (M[2][1] - M[1][2]) / s]; }
  else if (M[1][1] > M[2][2]) { const s = 2 * Math.sqrt(1 + M[1][1] - M[0][0] - M[2][2]); q = [(M[0][1] + M[1][0]) / s, 0.25 * s, (M[1][2] + M[2][1]) / s, (M[0][2] - M[2][0]) / s]; }
  else { const s = 2 * Math.sqrt(1 + M[2][2] - M[0][0] - M[1][1]); q = [(M[0][2] + M[2][0]) / s, (M[1][2] + M[2][1]) / s, 0.25 * s, (M[1][0] - M[0][1]) / s]; }
  if (q[3] < 0) q = q.map((v) => -v); // one sign for each turn, so files compare
  return q;
}

/**
 * Greedy meshing: every exposed face of every voxel, merged per bone, per face direction and per
 * plane into the fewest rectangles of one colour key. Returns [bone, dir, plane, u0, v0, u1, v1, colour]
 * per rectangle, in voxel units (dir is the FACES index: +x, -x, +y, -y, +z, -z; u and v are the two
 * other axes in x, y, z order; u1 and v1 are one past the end).
 */
export function greedy(voxels, boneIndex, colourKey) {
  // A face can be buried inside a neighbouring shape that sits off this one's grid (the 2D look
  // never sees it, a 3D camera might, but it is inside the body). Drop faces whose outside point is
  // inside another voxel of the same bone.
  const near = new Map(); const cellKey = (x, y, z) => `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
  for (const v of voxels) for (const dx of [0, 1]) for (const dy of [0, 1]) for (const dz of [0, 1]) {
    const k = cellKey(v.x + dx, v.y + dy, v.z + dz); let l = near.get(k); if (!l) { l = []; near.set(k, l); } l.push(v);
  }
  const inside = (pt, bone) => (near.get(cellKey(...pt)) || []).some((w) => w.bone === bone && pt[0] > w.x && pt[0] < w.x + 1 && pt[1] > w.y && pt[1] < w.y + 1 && pt[2] > w.z && pt[2] < w.z + 1);
  const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const buried = (v, fi) => {
    // Sample the face at its centre and four inner corners, a little outside it.
    const n = AX[fi]; const a = fi >> 1; const [ua, va] = [0, 1, 2].filter((k) => k !== a);
    for (const [du, dv] of [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) {
      const pt = [v.x + 0.5 + n[0] * 0.51, v.y + 0.5 + n[1] * 0.51, v.z + 0.5 + n[2] * 0.51];
      pt[ua] = [v.x, v.y, v.z][ua] + du; pt[va] = [v.x, v.y, v.z][va] + dv;
      if (!inside(pt, v.bone)) return false;
    }
    return true;
  };
  // Shapes may sit off the whole-number grid (a part nudged by 0.4, say), so cells are grouped by
  // their offset as well: within one group they line up and can merge.
  const fl = (x) => Math.floor(x + 1e-6); const fr = (x) => Math.round((x - fl(x)) * 1000) / 1000;
  const planes = new Map();
  for (const v of voxels) for (const fi of v.faces) {
    if (buried(v, fi)) continue;
    const a = fi >> 1; const pos = [v.x, v.y, v.z];
    const plane = Math.round((pos[a] + (fi % 2 === 0 ? 1 : 0)) * 1000) / 1000;
    const [ua, va] = [0, 1, 2].filter((k) => k !== a);
    const key = `${boneIndex[v.bone]}|${fi}|${plane}|${fr(pos[ua])}|${fr(pos[va])}`;
    let p = planes.get(key); if (!p) { p = new Map(); planes.set(key, p); }
    p.set(`${fl(pos[ua])},${fl(pos[va])}`, colourKey(v));
  }
  const quads = [];
  const cmp = (a, b) => { const x = a.split('|').map(Number); const y = b.split('|').map(Number); for (let i = 0; i < 5; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  for (const key of [...planes.keys()].sort(cmp)) {
    const [bone, fi, plane, fu, fv] = key.split('|').map(Number); const cells = planes.get(key);
    const pts = [...cells.keys()].map((s) => s.split(',').map(Number));
    const u0 = Math.min(...pts.map((p) => p[0])); const v0 = Math.min(...pts.map((p) => p[1]));
    const u1 = Math.max(...pts.map((p) => p[0])) + 1; const v1 = Math.max(...pts.map((p) => p[1])) + 1;
    const W = u1 - u0; const H = v1 - v0; const grid = new Array(W * H).fill(-1);
    for (const [s, c] of cells) { const [u, v] = s.split(',').map(Number); grid[(v - v0) * W + (u - u0)] = c; }
    const r = (x) => Math.round(x * 1000) / 1000;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = grid[y * W + x]; if (c < 0) continue;
      let w = 1; while (x + w < W && grid[y * W + x + w] === c) w++;
      let h = 1; grow: while (y + h < H) { for (let k = 0; k < w; k++) if (grid[(y + h) * W + x + k] !== c) break grow; h++; }
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) grid[(y + yy) * W + x + xx] = -1;
      quads.push([bone, fi, plane, r(u0 + x + fu), r(v0 + y + fv), r(u0 + x + w + fu), r(v0 + y + h + fv), c]);
    }
  }
  return quads;
}

const hexOf = (c) => {
  if (!c) return '#ff00ff';
  if (c.startsWith('#')) return c.length === 4 ? `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}` : c.slice(0, 7);
  const n = c.match(/[\d.]+/g).map(Number); return `#${n.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
};
const darken = (hex, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

const LEGS = ['thighL', 'shinL', 'thighR', 'shinR'];
const copy = (o) => JSON.parse(JSON.stringify(o));

/**
 * The three crouch animations a 3D game needs, built for any soldier from his own idle (crouch),
 * shoot (crouchShoot) and idle again (crouchWalk) above the waist, with the legs from `spec`
 * (crouch.json) below. Each is lowered until the feet touch the ground (`ground(t)` gives the drop
 * in model units), then the chest leans forward, with the head and arms turned back level so he
 * still looks and aims ahead, until the top of the head is at spec.height (`topAt(t)` in metres).
 */
export function crouchTimelines(u, spec, ground, topAt) {
  const out = {};
  const pitch = (k, bone, by) => { const v = (k.bones[bone] || []).slice(); while (v.length < 3) v.push(0); v[1] += by; k.bones[bone] = v; };
  const lean = (t, by) => { const c = copy(t); for (const k of c.keys) { pitch(k, 'chest', by); pitch(k, 'head', -by); if (u.skeleton.bones.some((b) => b.id === 'arms')) pitch(k, 'arms', -by); } return c; };
  const withLegs = (t, legs, name) => {
    const c = copy(t); c.name = name;
    c.keys = (c.keys || [{}]).map((k) => {
      const bones = { ...(k.bones || {}) }; for (const l of LEGS) delete bones[l];
      return { ...k, bones: { ...bones, ...legs }, root: [((k.root || [])[0] || 0) + (spec.forward || 0), (k.root || [])[1] || 0, (k.root || [])[2] || 0] };
    });
    return c;
  };
  const idle = u.timelines.idle; const shoot = u.timelines.shoot;
  if (idle) out.crouch = { ...withLegs(idle, spec.legs, 'Crouch: on one knee, at rest (3D export)'), loop: true };
  if (shoot) out.crouchShoot = withLegs(shoot, spec.legs, 'Crouch shoot: his own shot, on one knee (3D export)');
  if (idle) {
    const upper = { ...(((idle.keys || [{}])[0] || {}).bones || {}) }; for (const l of LEGS) delete upper[l];
    out.crouchWalk = {
      name: 'Crouch walk: low and slow, weapon held ready (3D export)', frames: spec.walk.frames,
      keys: spec.walk.keys.map((k) => { const legs = {}; for (const l of LEGS) legs[l] = k[l]; return { bones: { ...upper, ...legs }, root: [spec.forward || 0, 0, k.rise || 0] }; }),
    };
  }
  for (const name of Object.keys(out)) {
    const t = out[name]; const dz = ground(t); for (const k of t.keys) k.root[2] += dz;
    // Lean until the head is low enough (half-steps: the height falls as the lean grows).
    let lo = 0; let hi = spec.maxLean ?? 50;
    if (topAt(t) > spec.height) { for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (topAt(lean(t, m)) > spec.height) lo = m; else hi = m; } out[name] = lean(t, Math.round(hi * 10) / 10); }
  }
  return out;
}

/**
 * The 3D export of a prepared unit (from prepare()), with its model and parts library.
 * opts: { detail (voxels per model unit, default 1), height (metres from the feet to the top of the
 * head at rest, default 1.8), anims (names, default all), extra: { name: timeline } (more animations),
 * crouch (crouch.json: builds crouch, crouchWalk and crouchShoot), aoSteps (1 = flat colours, the
 * default; 3 = creases in two darker steps, which costs triangles), teamRole }.
 */
export function meshOf(u, library, { detail = 1, height = 1.8, anims = null, extra = {}, aoSteps = 1, teamRole = 'accent', crouch = null } = {}) {
  // A unit reshaped for 3D (body3d.js) brings its parts already moved.
  const parts = u.parts3d || resolve(u.model, library).parts;
  const compiled = compile({ parts }, { detail, smooth: false, ao: aoSteps > 1 });
  const vs = 1 / detail;
  const bones = u.skeleton.bones;
  const names = ['root', ...bones.map((b) => b.id)];
  const boneIndex = Object.fromEntries(names.map((n, i) => [n, i]));
  const joint = Object.fromEntries(bones.map((b) => [b.id, b.joint]));
  const parentOf = Object.fromEntries(bones.map((b) => [b.id, b.parent || 'root']));
  // Scale: the top of the head (the head bone and what it wears) in the first idle pose stands at `height`.
  const stretch = u.stretch || [1, 1, 1];
  const headVox = compiled.voxels.filter((v) => v.bone === 'head');
  const topOf = (pose) => { const T = boneTransforms(u.skeleton, pose); let t = -Infinity; for (const v of headVox.length ? headVox : compiled.voxels) t = Math.max(t, apply(T[v.bone], [(v.x + 0.5) * vs, (v.y + 0.5) * vs, (v.z + 1) * vs])[2]); return t; };
  const top = topOf(posesOf(u, 'idle', u.timelines.idle)[0] || {});
  const s = height / (top * stretch[2]);
  const timelines = { ...u.timelines };
  // The crouches are lowered until the lowest point of the legs touches the ground.
  const legVox = compiled.voxels.filter((v) => LEGS.includes(v.bone));
  const lowOf = (pose) => { const T = boneTransforms(u.skeleton, pose); let b = Infinity; for (const v of legVox) b = Math.min(b, apply(T[v.bone], [(v.x + 0.5) * vs, (v.y + 0.5) * vs, v.z * vs])[2]); return b; };
  const built3d = new Set();
  if (crouch) Object.assign(timelines, crouchTimelines(u, crouch, (t) => -lowOf(posesOf(u, 'crouch', t)[0] || {}), (t) => topOf(posesOf(u, 'crouch', t)[0] || {}) * s * stretch[2]));
  if (crouch) for (const n of ['crouch', 'crouchWalk', 'crouchShoot']) built3d.add(n);
  // Small 3D-only corrections from crouch.json: turns added to every key of an animation (the
  // 2D look is seen from above, so a rifle pointing into the floor never showed).
  for (const [a, tw] of Object.entries(crouch?.tweaks || {})) {
    if (!timelines[a]) continue; const t = copy(timelines[a]);
    t.keys = (t.keys || [{}]).map((k) => { const bones = { ...(k.bones || {}) }; for (const [b, d] of Object.entries(tw.bones || {})) { const v = (bones[b] || []).slice(); while (v.length < 3) v.push(0); d.forEach((x, i) => { v[i] = (v[i] || 0) + x; }); bones[b] = v; } return { ...k, bones }; });
    timelines[a] = t;
  }
  Object.assign(timelines, extra);
  // No frame may sink the body (legs, pelvis, chest, head) into the ground: such frames are lifted.
  const bodyVox = compiled.voxels.filter((v) => [...LEGS, 'pelvis', 'chest', 'head'].includes(v.bone));
  const bodyLow = (pose) => { const T = boneTransforms(u.skeleton, pose); let b = Infinity; for (const v of bodyVox) b = Math.min(b, apply(T[v.bone], [(v.x + 0.5) * vs, (v.y + 0.5) * vs, v.z * vs])[2]); return b; };
  let before = null;
  if (u.before) {
    const bc = compile({ parts: u.before.parts }, { detail, smooth: false, ao: false });
    const bv = bc.voxels.filter((v) => [...LEGS, 'pelvis', 'chest', 'head'].includes(v.bone));
    before = { low: (pose) => { const T = boneTransforms(u.before.skeleton, pose); let b = Infinity; for (const v of bv) b = Math.min(b, apply(T[v.bone], [(v.x + 0.5) * vs, (v.y + 0.5) * vs, v.z * vs])[2]); return b; } };
  }
  // Colours: one per letter (the letter's own step of its ramp), darker copies for creases.
  const keys = []; const keyIndex = new Map();
  const aoLevel = (v) => (aoSteps < 2 || !(v.ao > 0.3) ? 0 : v.ao > 0.55 ? 2 : 1);
  const colourKey = (v) => { const k = `${v.c}${aoLevel(v)}`; if (!keyIndex.has(k)) { keyIndex.set(k, keys.length); keys.push(k); } return keyIndex.get(k); };
  const quads = greedy(compiled.voxels, boneIndex, colourKey);
  // Sort the colour table so the same model always numbers it the same way.
  const order = keys.map((k, i) => [k, i]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const remap = new Map(order.map(([, i], j) => [i, j]));
  for (const q of quads) q[7] = remap.get(q[7]);
  quads.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || a[4] - b[4]);
  const AO = [1, 0.82, 0.66];
  const palette = order.map(([k]) => darken(hexOf((u.colours3d || {})[k[0]] || u.palette[k[0]]), AO[Number(k[1])]));
  const letters = order.map(([k]) => k[0]);
  const teamLetters = ({ accent: 'efghi', clothA: '56789', clothB: '#$%&*', coat: 'jklmn', trim: 'oprtv', snow: 'PQRTU' })[teamRole] || '';
  const team = order.map(([k], i) => (teamLetters.includes(k[0]) ? i : -1)).filter((i) => i >= 0);
  // Bones: pivots in metres (three axes), parents.
  const pivot = (id) => (id === 'root' ? [0, 0, 0] : toThree(joint[id]).map((v) => v * s));
  const skeleton = names.map((n) => ({ name: n, parent: n === 'root' ? null : parentOf[n], pivot: pivot(n).map(r4) }));
  // Animations: every frame, every bone that moves: its local turn (quaternion), shift and scale.
  const out = {};
  for (const a of anims || Object.keys(timelines)) {
    const t = timelines[a]; if (!t) continue;
    const poses = posesOf(u, a, t);
    // A reshaped body keeps each frame's contact with the ground as the original had it (a longer-legged
    // soldier lying down would otherwise hover).
    if (before && !built3d.has(a)) for (const p of poses) { const d = before.low(p) - bodyLow(p); if (Math.abs(d) > 1e-6) { const r = (p.root || [0, 0, 0]).slice(); r[2] += d; p.root = r; } }
    for (const p of poses) { const low = bodyLow(p); if (low < -0.01 / (s * stretch[2])) { const r = (p.root || [0, 0, 0]).slice(); r[2] -= low; p.root = r; } }
    const sp = u.speeds || {}; const ms = sp[a] || (a === 'crouch' ? sp.idle : a === 'crouchShoot' ? sp.shoot : a === 'crouchWalk' && sp.walk ? Math.round(sp.walk * (crouch?.walk?.speed || 1.2)) : 0) || 100;
    const tracks = {};
    for (const n of names) {
      const R = []; const P = []; const S = [];
      for (const p of poses) {
        if (n === 'root') { const r = p.root || [0, 0, 0]; R.push([0, 0, 0, 1]); P.push(toThree(r).map((v) => r4(v * s))); S.push([1, 1, 1]); continue; }
        const v = (p.bones || {})[n] || [];
        const q = quatOf(v[0] || 0, v[1] || 0, v[2] || 0).map(r4);
        R.push(q); P.push(toThree([v[3] || 0, v[4] || 0, v[5] || 0]).map((x) => r4(x * s))); S.push(toThree([v[6] ?? 1, v[7] ?? 1, v[8] ?? 1]).map(r4));
      }
      const still = (arr, rest) => arr.every((x) => x.every((y, i) => Math.abs(y - rest[i]) < 1e-4));
      const tr = {};
      if (!still(R, [0, 0, 0, 1])) tr.q = R.flat();
      if (!still(P, [0, 0, 0])) tr.p = P.flat();
      if (!still(S, [1, 1, 1])) tr.s = S.flat();
      if (Object.keys(tr).length) tracks[n] = tr;
    }
    const fx = {}; poses.forEach((p, i) => { if (p.fx && p.fx.length) fx[i] = p.fx.slice(); });
    out[a] = { frames: poses.length, ms, loop: t.loop !== false, tracks, ...(Object.keys(fx).length ? { fx } : {}) };
  }
  // Anchors: a bone and a point in metres relative to its pivot (three axes), and a direction.
  const anchors = {};
  const anchorOf = (bone, at, dir) => ({ bone, at: toThree(at.map((v, i) => v - joint[bone][i])).map((v) => r4(v * s)), ...(dir ? { dir: toThree(dir).map(r4) } : {}) });
  for (const [name, an] of Object.entries(u.anchors || {})) if (joint[an.bone]) anchors[name] = anchorOf(an.bone, an.at, an.dir);
  const hb = joint.armR ? 'armR' : joint.arms ? 'arms' : null;
  if (hb && !anchors.hand) {
    // The weapon hand: the far end of the right arm (its fist), found from the arm's own voxels.
    const av = compiled.voxels.filter((v) => v.bone === hb); const j = joint[hb];
    const far = (v) => Math.hypot((v.x + 0.5) * vs - j[0], (v.y + 0.5) * vs - j[1], (v.z + 0.5) * vs - j[2]);
    const reach = Math.max(...av.map(far)); const fist = av.filter((v) => far(v) > reach - 1.5 * vs);
    if (fist.length) anchors.hand = anchorOf(hb, [0, 1, 2].map((k) => fist.reduce((t, v) => t + ([v.x, v.y, v.z][k] + 0.5) * vs, 0) / fist.length));
  }
  if (joint.head && !anchors.head) {
    const hv = compiled.voxels.filter((v) => v.bone === 'head');
    const c = hv.reduce((m, v) => [m[0] + (v.x + 0.5) * vs, m[1] + (v.y + 0.5) * vs, m[2] + (v.z + 0.5) * vs], [0, 0, 0]).map((x) => x / Math.max(1, hv.length));
    anchors.head = anchorOf('head', c);
  }
  return {
    format: MESH_FORMAT,
    unit: u.id, name: u.name, licence: u.credits.licence, credits: u.credits.credits,
    axes: 'y up, facing +z, left towards +x, metres, feet at y = 0',
    voxel: r4(vs * s), detail, height, stretch: toThree(stretch).map(r4),
    palette, letters, team: { role: teamRole, colours: team },
    skeleton, quads, anchors, anims: out,
    triangles: quads.length * 2,
  };
}

/** The file text of a model: one line per quad and per animation, so a change shows clearly in git. */
export function textOf(m) {
  const { quads, anims, ...head } = m;
  const lines = [JSON.stringify(head).slice(0, -1) + ',', '"quads":['];
  quads.forEach((q, i) => lines.push(JSON.stringify(q) + (i < quads.length - 1 ? ',' : '')));
  lines.push('],"anims":{');
  const names = Object.keys(anims);
  names.forEach((a, i) => lines.push(`${JSON.stringify(a)}:${JSON.stringify(anims[a])}${i < names.length - 1 ? ',' : ''}`));
  lines.push('}}');
  return lines.join('\n') + '\n';
}

/** What a 3D export costs: { triangles, bytes (as one line of JSON), anims (how many) }. */
export function meshStats(m) {
  return { triangles: m.quads.length * 2, bytes: JSON.stringify(m).length, anims: Object.keys(m.anims).length };
}
