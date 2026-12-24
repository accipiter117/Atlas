// The foot soldiers of A Not So Fragile Antiquity (not-so-fragile-antiquity/) for Sprite Forge 3D.
//
//   node tools/gen/ancient-units.mjs                          writes the template, the parts and the models
//   node tools/gen/forge-voxel.mjs --only antiquity-<unit>    renders a unit
//
// The template is a man with elbows and hands (the same body, camera and scale as the Napoleonic line
// infantry). What he carries hangs on bones of its own (the shield, the weapon, the throwing weapon), each
// drawn well away from the body at rest and brought to the hand by the pose. Poses are written here as "the
// shield is there, the sword points that way", and reach() bends each arm so the hand is on the grip, so
// nobody ever holds a sword by thin air. Original designs after finds and Polybius' description, MIT.

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const r3 = (v) => Math.round(v * 1000) / 1000 || 0;
const LICENCE = 'Original art by the owner of Atlas, MIT';
const CREDITS = 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original designs after finds and ancient descriptions';

// ---------------------------------------------------------------- shapes
const E = (cx, cy, cz, rx, ry, rz, c, clip) => ({ ell: [cx, cy, cz, rx, ry, rz], c, ...(clip ? { clip } : {}) });
const R = (x0, y0, z0, x1, y1, z1, r, c, clip) => ({ rod: [x0, y0, z0, x1, y1, z1].map(r3), r, c, ...(clip ? { clip } : {}) });
const B = (x0, y0, z0, x1, y1, z1, c, r = 0.3) => ({ rbox: [x0, y0, z0, x1, y1, z1], r, c });
const F = (cx, cy, z0, z1, rx0, ry0, rx1, ry1, c, clip) => ({ frustum: [cx, cy, z0, z1, rx0, ry0, rx1, ry1], c, ...(clip ? { clip } : {}) });
const part = (name, text, pieces) => ({ name, text, pieces: Object.entries(pieces).map(([bone, shapes]) => ({ bone, shapes })) });

// ---------------------------------------------------------------- the skeleton
const SH = [60, 0, 20]; const WP = [0, -60, 20]; const JV = [0, -120, 20]; // where the props rest, far from the body
const BONES = [
  { id: 'pelvis', joint: [0, 0.5, 17] },
  { id: 'thighL', parent: 'pelvis', joint: [0.5, 2.4, 17] }, { id: 'shinL', parent: 'thighL', joint: [0.8, 2.6, 9] },
  { id: 'thighR', parent: 'pelvis', joint: [0.5, -1.4, 17] }, { id: 'shinR', parent: 'thighR', joint: [0.8, -1.6, 9] },
  { id: 'chest', parent: 'pelvis', joint: [0, 0.5, 19] }, { id: 'head', parent: 'chest', joint: [0.5, 0.5, 33] },
  { id: 'cloak', parent: 'chest', joint: [-3, 0.5, 31] },
  { id: 'armR', parent: 'chest', joint: [0, -5, 30] }, { id: 'foreR', parent: 'armR', joint: [0.3, -5.6, 24.2] }, { id: 'handR', parent: 'foreR', joint: [0.7, -5.9, 18.4] },
  { id: 'armL', parent: 'chest', joint: [0, 6, 30] }, { id: 'foreL', parent: 'armL', joint: [0.3, 6.6, 24.2] }, { id: 'handL', parent: 'foreL', joint: [0.7, 6.9, 18.4] },
  { id: 'shield', parent: 'chest', joint: SH }, { id: 'weapon', parent: 'chest', joint: WP }, { id: 'javelin', parent: 'chest', joint: JV },
];

// ---------------------------------------------------------------- arms that reach
const sub = (a, b) => a.map((v, i) => v - b[i]); const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; const len = (a) => Math.hypot(...a); const unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the smallest turn taking direction u to direction v, as a 3 by 3 matrix
function between(u, v) {
  u = unit(u); v = unit(v); const c = dot(u, v); if (c < -0.9999) { const p = unit(cross(u, Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); return [0, 1, 2].map((i) => [0, 1, 2].map((j) => 2 * p[i] * p[j] - (i === j ? 1 : 0))); }
  const [x, y, z] = cross(u, v); const k = 1 / (1 + c);
  return [[x * x * k + c, x * y * k - z, x * z * k + y], [y * x * k + z, y * y * k + c, y * z * k - x], [z * x * k - y, z * y * k + x, z * z * k + c]];
}
const mulV = (m, v) => m.map((r) => dot(r, v)); const flip = (m) => [0, 1, 2].map((i) => m.map((r) => r[i]));
// a matrix as the skeleton's degrees (it turns about z, then y, then x)
const euler = (m) => { const d = 180 / Math.PI; return [Math.atan2(-m[1][2], m[2][2]) * d, Math.asin(Math.max(-1, Math.min(1, m[0][2]))) * d, Math.atan2(-m[0][1], m[0][0]) * d]; };
function reach(side, target) {
  const s = side === 'R' ? -1 : 1; const S = [0, side === 'R' ? -5 : 6, 30]; const E0 = [0.3, side === 'R' ? -5.6 : 6.6, 24.2]; const H0 = [0.85, side === 'R' ? -5.9 : 6.9, 18.05];
  const l1 = len(sub(E0, S)); const l2 = len(sub(H0, E0)); let v = sub(target, S); const d = Math.min(len(v), l1 + l2 - 0.05); v = unit(v);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let pole = [-0.7, s * 0.55, -0.8]; pole = unit(add(pole, v, -dot(pole, v))); // elbows bend down, back and out
  const elbow = add(add(S, v, a), pole, h); const hand = add(S, v, d);
  const m1 = between(sub(E0, S), sub(elbow, S)); const m2 = between(sub(H0, E0), mulV(flip(m1), sub(hand, elbow)));
  return { arm: euler(m1).map(r3), fore: euler(m2).map(r3) };
}

// ---------------------------------------------------------------- poses
// legs: [thigh left, shin left, thigh right, shin right] in degrees; S, W, J: the shield, the weapon and the
// javelin or pilum as { p: where the grip is, r: how it is turned } beside the chest; hl, hr: where an empty hand goes
const NONE = [0, 0, 0, 0, 0, 0, 0, 0, 0];
const lerp = (a, b, t) => a + (b - a) * t; const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)); const ease = (t) => t * t * (3 - 2 * t);
const norm = (p) => ({ root: [0, 0, 0], pelvis: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], legs: [0, 0, 0, 0], ...p });
function blend(a, b, t) {
  const o = {}; for (const k of ['root', 'pelvis', 'chest', 'head', 'legs']) o[k] = mix(a[k], b[k], t);
  for (const k of ['S', 'W', 'J']) { const p = a[k]; const q = b[k]; if (p && q) o[k] = { p: mix(p.p, q.p, t), r: mix(p.r, q.r, t) }; else o[k] = p || null; }
  for (const k of ['hl', 'hr']) { const p = a[k]; const q = b[k]; o[k] = p && q ? mix(p, q, t) : p || null; }
  return o;
}
function toBones(p) {
  const at = (o, joint) => (o ? [...o.r, ...sub(o.p, joint)].map(r3) : NONE);
  const L = reach('L', p.S ? p.S.p : p.hl || [1.5, 8.5, 19]); const Rr = reach('R', p.J ? p.J.p : p.W ? p.W.p : p.hr || [1.5, -7.5, 19]);
  return { root: p.root.map(r3), bones: { pelvis: p.pelvis.map(r3), chest: p.chest.map(r3), head: p.head.map(r3),
    thighL: [0, r3(p.legs[0]), 0], shinL: [0, r3(p.legs[1]), 0], thighR: [0, r3(p.legs[2]), 0], shinR: [0, r3(p.legs[3]), 0],
    armL: L.arm, foreL: L.fore, armR: Rr.arm, foreR: Rr.fore, shield: at(p.S, SH), weapon: at(p.W, WP), javelin: at(p.J, JV) } };
}
// key poses at given frames, eased; every frame is written out, so the Forge has nothing left to guess
function anim(name, frames, loop, keys) {
  const ks = keys.map(([f, p]) => [f, norm(p)]); const out = [];
  for (let i = 0; i < frames; i++) {
    let k = 0; while (k < ks.length - 1 && i >= ks[k + 1][0]) k++;
    const a = ks[k]; const b = ks[k + 1] || (loop ? [frames, ks[0][1]] : a); const span = b[0] - a[0];
    out.push(toBones(blend(a[1], b[1], span > 0 ? ease((i - a[0]) / span) : 0)));
  }
  return { name, frames, loop, keys: out };
}
// a walk or a run: legs swinging in turn, the knee bending as the leg comes through, the body rising and falling
function stride(name, frames, amp, bend, bob, lean, body) {
  const out = [];
  for (let i = 0; i < frames; i++) { const a = i / frames * Math.PI * 2; const s = Math.sin(a); const c = Math.cos(a);
    const p = norm(typeof body === 'function' ? body(s, c) : body);
    p.legs = [-amp * s, 5 + bend * Math.max(0, c), amp * s, 5 + bend * Math.max(0, -c)];
    p.root = [p.root[0], p.root[1], p.root[2] - bob * s * s]; p.pelvis = [0, 0, 4 * s]; p.chest = [p.chest[0], p.chest[1] + lean, p.chest[2] - 5 * s];
    out.push(toBones(p)); }
  return { name, frames, loop: true, keys: out };
}
const STANCE = [-16, 14, 13, 6];
// ---- shared by everyone with a shield
const FRONT = { p: [7.4, 4.4, 21.5], r: [0, 0, 8] }; const SIDE = { p: [3.6, 8.8, 19.6], r: [0, 0, 28] };
const BRACE = { root: [0, 0, -1.7], chest: [0, 8, 0], head: [0, -6, 0], legs: [-30, 40, 10, 28], S: { p: [7.6, 2.2, 20], r: [0, 4, -2] } };
const ROOF = { root: [0, 0, -1.4], chest: [0, 6, 0], head: [0, 10, 0], legs: [-24, 32, 8, 24], S: { p: [1.8, 0.6, 41], r: [0, -86, 0] } };
const falling = (W) => anim('Death: struck, the knees go, thrown on his back with his shield over him', 10, false, [
  [0, { legs: STANCE, S: FRONT, W }],
  [2, { root: [-1, 0, -0.6], chest: [0, -16, 12], head: [0, -20, 0], legs: [-18, 24, 6, 14], S: { p: [6.5, 7.5, 23], r: [0, -10, 30] }, W: { p: [2, -10, 27], r: [0, -40, -30] } }],
  [5, { root: [-3, 0, -6.5], pelvis: [0, -38, 0], chest: [0, -12, 6], head: [0, -14, 0], legs: [-42, 74, -20, 60], S: { p: [5.4, 7, 23], r: [0, -10, 24] }, W: { p: [0, -11, 30], r: [6, -56, -20] } }],
  [8, { root: [-3, 0, -12.9], pelvis: [0, -88, 0], chest: [0, 0, 0], head: [0, 0, 14], legs: [-14, 22, -2, 6], S: { p: [5, 4.5, 22.5], r: [0, 4, 16] }, W: { p: [-1.8, -9.6, 36], r: [16, -84, 0] } }],
  [9, { root: [-3, 0, -13.2], pelvis: [0, -90, 0], chest: [0, 0, 0], head: [0, 0, 18], legs: [-10, 16, 0, 2], S: { p: [4.6, 4.5, 22.5], r: [0, 5, 18] }, W: { p: [-2.4, -9.6, 36], r: [18, -88, 0] } }]]);
const hurtOf = (W) => ({ ...anim('Hurt: a flinch behind the shield', 4, false, [[0, { legs: STANCE, S: FRONT, W }], [1, { root: [-1, 0, -0.8], chest: [0, -9, 10], head: [0, -10, -8], legs: [-20, 26, 8, 16], S: { p: [6, 4, 24], r: [0, -12, 4] }, W }], [3, { legs: STANCE, S: FRONT, W }]]), fx: { 1: ['hit'] } });

// ---- the Roman drill: pilum first, then the sword
const LOWW = { p: [3.2, -8.8, 21.5], r: [0, -6, 6] };
const ORDER = { p: [3.6, -8.6, 21], r: [0, -90, 0] }; const SLOPE = { p: [4.6, -7.2, 23], r: [0, -124, 0] };
const throwIt = (end) => anim('Throw: a step back, the arm cocked behind the head, the cast, and the hand to the sword', 16, false, [
  [0, { legs: STANCE, S: FRONT, J: ORDER }],
  [4, { root: [-1.8, 0, -0.8], chest: [0, -8, -38], head: [0, 4, 34], legs: [-26, 14, 16, 26], S: { p: [8, 7.5, 25], r: [0, 0, 36] }, J: { p: [-2.6, -9, 35.5], r: [0, -14, 38] } }],
  [6, { root: [0.6, 0, -0.6], chest: [0, 4, -6], head: [0, 0, 8], legs: [-24, 20, 14, 14], S: { p: [6.5, 7.5, 22], r: [0, 0, 26] }, J: { p: [3.4, -7, 38.5], r: [0, -6, 8] } }],
  [7, { root: [1.8, 0, -1], chest: [0, 14, 18], head: [0, -6, -10], legs: [-24, 26, 20, 10], S: { p: [5, 8.2, 20.5], r: [0, 0, 24] }, J: null, hr: [9, -5, 36], W: null }],
  [10, { root: [1.8, 0, -1.2], chest: [0, 18, 24], head: [0, -8, -14], legs: [-24, 28, 20, 12], S: { p: [5.4, 7.6, 20.5], r: [0, 0, 16] }, J: null, hr: [8, -2, 23], W: null }],
  [13, { root: [0.4, 0, -0.4], chest: [0, 6, 6], legs: [-18, 18, 14, 8], S: FRONT, J: null, W: end.p ? { p: [2, -7.6, 20], r: [0, 40, 0] } : null, hr: [2, -7.6, 20] }],
  [15, { legs: STANCE, S: FRONT, J: null, W: end.p ? end : null, hr: [2.5, -8, 20] }]]);
const roman = {
  idle: anim('At ease: the pilum grounded, the shield at his side, looking along the line', 16, true, [
    [0, { S: SIDE, J: ORDER, legs: [-4, 7, 0, 0] }], [4, { chest: [0, 1.6, 2], head: [0, 2, 16], S: SIDE, J: ORDER, legs: [-4, 7, 0, 0] }],
    [8, { S: SIDE, J: ORDER, legs: [-4, 7, 0, 0] }], [12, { chest: [0, 1.6, -2], head: [0, 0, -14], S: SIDE, J: ORDER, legs: [-4, 7, 0, 0] }]]),
  'idle-s': anim('On guard: sword drawn, the shield before him', 16, true, [
    [0, { legs: STANCE, S: FRONT, W: LOWW }], [8, { root: [0, 0, -0.5], chest: [0, 3, 2], head: [0, -2, 4], legs: [-18, 18, 13, 9], S: { p: [7.4, 4.4, 21], r: [0, 0, 6] }, W: { p: [3.4, -8.8, 21], r: [0, -8, 8] } }]]),
  march: stride('March: the pilum sloped on the shoulder', 16, 22, 26, 0.9, 2, (s) => ({ S: { p: [2.6 + s * 0.8, 9.6, 20], r: [0, s * 3, 42] }, J: SLOPE })),
  'march-s': stride('Advance: sword drawn behind the shield', 16, 20, 26, 0.9, 5, (s) => ({ S: { p: [7, 5.4, 21], r: [0, 0, 12] }, W: { p: [3.2 - s, -8.8, 21], r: [0, -4, 6] } })),
  run: stride('Charge: at the run, sword back', 16, 38, 62, 1.6, 14, (s) => ({ root: [0, 0, 1.2], head: [0, -10, 0], S: { p: [7.2, 5, 21.5], r: [0, 0, 10] }, W: { p: [2 - s * 2.6, -9, 22.5], r: [0, -24, 6] } })),
  'run-p': stride('At the run, the pilum trailed', 16, 38, 62, 1.6, 12, (s) => ({ root: [0, 0, 1.2], head: [0, -10, 0], S: { p: [6, 6.6, 21.5], r: [0, 0, 18] }, J: { p: [2.4 - s * 1.6, -9, 22], r: [0, -12, 4] } })),
  throw: throwIt(LOWW),
  stab: anim('Stab: behind the shield, a short thrust past its edge, and back', 15, false, [
    [0, { legs: STANCE, S: FRONT, W: LOWW }],
    [4, { root: [-0.8, 0, -0.6], chest: [0, 2, -20], head: [0, 0, 16], legs: [-18, 20, 14, 14], S: { p: [8.2, 5.6, 22], r: [0, 0, 22] }, W: { p: [-1.6, -9.6, 23], r: [0, -4, 22] } }],
    [7, { root: [2.8, 0, -1.4], chest: [0, 11, 22], head: [0, -8, -14], legs: [-32, 30, 22, 8], S: { p: [5, 8.4, 21.5], r: [0, 0, 22] }, W: { p: [9.6, -4.6, 25], r: [0, 2, -20] } }],
    [9, { root: [2.6, 0, -1.3], chest: [0, 11, 20], head: [0, -8, -12], legs: [-32, 30, 22, 8], S: { p: [5.4, 8, 21.5], r: [0, 0, 20] }, W: { p: [9, -4.8, 25], r: [0, 2, -18] } }],
    [14, { legs: STANCE, S: FRONT, W: LOWW }]]),
  brace: anim('Shield wall: crouched behind the shield', 8, true, [[0, { ...BRACE, W: LOWW }], [4, { ...BRACE, root: [0, 0, -2.1], W: LOWW }]]),
  'brace-march': stride('Shield wall, moving', 16, 12, 22, 0.6, 8, () => ({ root: [0, 0, -1.2], head: [0, -6, 0], S: BRACE.S, W: LOWW })),
  roof: anim('Testudo: the shield held flat overhead', 8, true, [[0, { ...ROOF, W: LOWW }], [4, { ...ROOF, root: [0, 0, -1.8], W: LOWW }]]),
  'roof-march': stride('Testudo, moving', 16, 12, 22, 0.6, 6, () => ({ root: [0, 0, -1], head: [0, 10, 0], S: ROOF.S, W: LOWW })),
  hurt: hurtOf(LOWW), death: falling(LOWW),
};
const officer = { idle: roman['idle-s'], march: roman['march-s'], run: roman.run, stab: roman.stab, hurt: roman.hurt, death: roman.death,
  command: anim('Command: the sword raised high, then swept down at the enemy', 12, false, [
    [0, { legs: STANCE, S: FRONT, W: LOWW }], [3, { chest: [0, -8, -10], head: [0, -8, 8], legs: STANCE, S: { p: [5, 8.4, 21], r: [0, 0, 26] }, W: { p: [1.4, -8, 40.5], r: [0, -84, 0] } }],
    [6, { chest: [0, -8, -10], head: [0, -8, 8], legs: STANCE, S: { p: [5, 8.4, 21], r: [0, 0, 26] }, W: { p: [1.4, -8, 40.5], r: [0, -96, 0] } }],
    [8, { root: [1, 0, -0.6], chest: [0, 8, 14], legs: [-24, 22, 16, 8], S: { p: [5, 8.4, 21], r: [0, 0, 26] }, W: { p: [10, -4.6, 31], r: [0, -4, -12] } }],
    [11, { legs: STANCE, S: FRONT, W: LOWW }]]) };
// ---- light troops: a javelin in the hand and more behind the shield
const LIGHT = { p: [3.4, -8.6, 24], r: [0, -46, 4] };
const velite = {
  idle: anim('Watching: a javelin at the ready, light on his feet', 16, true, [
    [0, { legs: STANCE, S: SIDE, J: LIGHT }], [5, { root: [0, 0, -0.6], chest: [0, 6, 6], head: [0, 0, 18], legs: [-20, 22, 13, 12], S: SIDE, J: LIGHT }], [11, { chest: [0, 2, -4], head: [0, 0, -16], legs: STANCE, S: SIDE, J: LIGHT }]]),
  march: stride('March: at an easy lope', 16, 24, 32, 1, 6, (s) => ({ S: { p: [4.4 + s, 8.6, 21], r: [0, 0, 30] }, J: { p: [3 - s * 1.4, -8.8, 22], r: [0, -20, 4] } })),
  run: stride('Run', 16, 40, 66, 1.7, 14, (s) => ({ root: [0, 0, 1.3], head: [0, -10, 0], S: { p: [5 + s * 1.5, 8, 22], r: [0, 0, 24] }, J: { p: [2 - s * 2.6, -9, 23], r: [0, -10, 4] } })),
  throw: throwIt({}),
  stab: anim('Jab with the javelin', 15, false, [
    [0, { legs: STANCE, S: FRONT, J: LIGHT }], [4, { root: [-0.6, 0, -0.5], chest: [0, 0, -20], head: [0, 0, 16], legs: [-18, 20, 14, 14], S: FRONT, J: { p: [-1, -9, 32], r: [0, 8, 20] } }],
    [7, { root: [2.4, 0, -1.2], chest: [0, 12, 20], head: [0, -8, -12], legs: [-30, 28, 22, 8], S: { p: [5, 8.4, 21.5], r: [0, 0, 22] }, J: { p: [8.6, -5, 32], r: [0, 16, -18] } }], [14, { legs: STANCE, S: FRONT, J: LIGHT }]]),
  hurt: hurtOf(null), death: falling(null),
};
// ---- the Gauls: loose, loud, and swinging from the shoulder
const SHOULDER = { p: [4.6, -7.4, 24.5], r: [0, -128, 6] }; const HIGH = { p: [2, -8.6, 36], r: [0, -78, 0] };
const gaul = {
  idle: anim('Waiting: the long sword on his shoulder, shifting from foot to foot', 16, true, [
    [0, { pelvis: [2, 0, 0], legs: [-8, 12, 2, 0], S: SIDE, W: SHOULDER }], [5, { pelvis: [-2, 0, 4], chest: [0, 0, 5], head: [0, -4, 18], legs: [-2, 2, -8, 12], S: { p: [4.4, 8.6, 20.5], r: [0, 0, 22] }, W: SHOULDER }],
    [11, { chest: [0, -4, -4], head: [0, -8, -14], legs: [-6, 8, 0, 0], S: { p: [4.8, 8.4, 21], r: [0, 0, 20] }, W: { p: [4, -7.6, 26], r: [0, -112, 6] } }]]),
  march: stride('March: a long easy stride', 16, 25, 30, 1.1, 4, (s) => ({ S: { p: [3.4 + s, 9.2, 20.2], r: [0, 0, 34] }, W: SHOULDER })),
  run: stride('Charge: flat out, sword high, shouting', 16, 42, 68, 1.9, 13, (s) => ({ root: [0, 0, 1.4], head: [0, -14, 0], S: { p: [6.4 + s, 7, 22.5], r: [0, 0, 20] }, W: { p: [HIGH.p[0] + s * 1.4, -8.6, 36.5], r: [0, -80 + s * 16, 0] } })),
  stab: anim('Slash: the long sword swung from above', 15, false, [
    [0, { legs: STANCE, S: FRONT, W: { p: [3, -8.4, 26], r: [0, -62, 0] } }],
    [4, { root: [-1, 0, -0.2], chest: [0, -10, -24], head: [0, 2, 20], legs: [-14, 12, 14, 14], S: { p: [8, 6.6, 23], r: [0, 0, 26] }, W: { p: [-2, -7.4, 39.5], r: [0, -138, 10] } }],
    [6, { root: [1.4, 0, -0.8], chest: [0, 4, 4], head: [0, -2, -2], legs: [-26, 24, 18, 8], S: { p: [5.6, 8, 21.5], r: [0, 0, 26] }, W: { p: [6.4, -6.6, 37], r: [0, -50, 0] } }],
    [8, { root: [2.6, 0, -1.6], chest: [0, 17, 24], head: [0, -12, -16], legs: [-32, 32, 22, 8], S: { p: [4.6, 8.6, 20.5], r: [0, 0, 28] }, W: { p: [9.6, -3.4, 25], r: [0, 24, 10] } }],
    [10, { root: [2.2, 0, -1.5], chest: [0, 17, 26], head: [0, -12, -18], legs: [-30, 32, 20, 8], S: { p: [4.8, 8.4, 20.5], r: [0, 0, 26] }, W: { p: [6.6, -0.6, 20.5], r: [0, 52, 26] } }],
    [14, { legs: STANCE, S: FRONT, W: { p: [3, -8.4, 26], r: [0, -62, 0] } }]]),
  brace: anim('Shield wall: long shields edge to edge', 8, true, [[0, { ...BRACE, W: { p: [2.4, -8.4, 27], r: [0, -70, 0] } }], [4, { ...BRACE, root: [0, 0, -2.1], W: { p: [2.4, -8.4, 27], r: [0, -74, 0] } }]]),
  'brace-march': stride('Shield wall, moving', 16, 12, 22, 0.6, 8, () => ({ root: [0, 0, -1.2], head: [0, -6, 0], S: BRACE.S, W: { p: [2.4, -8.4, 27], r: [0, -70, 0] } })),
  hurt: hurtOf({ p: [3, -8.4, 26], r: [0, -62, 0] }), death: falling({ p: [3, -8.4, 26], r: [0, -62, 0] }),
};
const chief = { ...gaul, command: anim('Command: the sword shaken at the sky', 12, false, [
  [0, { legs: STANCE, S: FRONT, W: { p: [3, -8.4, 26], r: [0, -62, 0] } }], [3, { chest: [0, -12, -8], head: [0, -14, 6], legs: STANCE, S: { p: [4, 9.6, 26], r: [0, -16, 34] }, W: { p: [1.4, -8, 40.8], r: [0, -74, 0] } }],
  [5, { chest: [0, -8, -4], head: [0, -14, 6], legs: [-18, 18, 14, 10], S: { p: [4, 9.6, 25], r: [0, -10, 34] }, W: { p: [2, -8, 38.6], r: [0, -96, 0] } }], [8, { chest: [0, -12, -8], head: [0, -14, 6], legs: STANCE, S: { p: [4, 9.6, 26], r: [0, -16, 34] }, W: { p: [1.4, -8, 40.8], r: [0, -74, 0] } }],
  [11, { legs: STANCE, S: FRONT, W: { p: [3, -8.4, 26], r: [0, -62, 0] } }]]) };
delete chief.brace; delete chief['brace-march'];

// ---------------------------------------------------------------- parts
const both = (f) => [...f(1), ...f(-1)]; // mirrored about the body's middle, y = 0.5
const Y = (s, y) => 0.5 + s * y;
const legsOf = (skin, over) => { // thighs and shins with feet, then whatever is worn over them
  const o = {};
  for (const [side, s] of [['L', 1], ['R', -1]]) { const y = (v) => r3(Y(s, v));
    o[`thigh${side}`] = [R(0.5, y(1.9), 17, 0.7, y(2), 13, 1.42, skin), R(0.7, y(2), 13, 0.8, y(2.1), 9, 1.18, skin), ...(over.thigh ? over.thigh(y) : [])];
    o[`shin${side}`] = [R(0.8, y(2.1), 9, 0.55, y(2.2), 5.6, 1.12, skin), R(0.55, y(2.2), 5.6, 0.7, y(2.2), 1.4, 0.84, skin), B(-0.9, y(2.2) - 0.85, 0, 2.9, y(2.2) + 0.85, 0.9, 'b', 0.35), E(2.2, y(2.2), 0.8, 1, 0.8, 0.6, skin), ...(over.shin ? over.shin(y) : [])]; }
  return o;
};
const sandals = (y) => [R(0.72, y(2.2), 1.2, 0.68, y(2.2), 3.2, 0.95, 'b'), R(0.68, y(2.2), 2, 0.68, y(2.2), 2.3, 1, '2'), R(1.6, y(2.2) - 0.8, 1.2, 1.6, y(2.2) + 0.8, 1.2, 0.3, 'b')];
const greave = (y) => [...sandals(y), R(1, y(2.12), 9.4, 0.85, y(2.2), 3, 1.12, 'g'), R(1.95, y(2.12), 9, 1.75, y(2.2), 3.4, 0.24, 'h')];
// checked cloth: bands and stripes of a second colour over a limb
const checks = (x0, y0, z0, x1, y1, z1, r, ca, cb) => { const out = []; const n = Math.round(Math.abs(z1 - z0) / 1.5);
  for (let i = 0; i < n; i++) { const t = (i + 0.3) / n; const u = (i + 0.62) / n; if (i % 2 === 0) out.push(R(lerp(x0, x1, t), lerp(y0, y1, t), lerp(z0, z1, t), lerp(x0, x1, u), lerp(y0, y1, u), lerp(z0, z1, u), r, cb)); }
  for (const a of [0.4, 1.97, 3.54, 5.11]) out.push(R(x0 + Math.cos(a) * r * 0.86, y0 + Math.sin(a) * r * 0.86, z0, x1 + Math.cos(a) * r * 0.86, y1 + Math.sin(a) * r * 0.86, z1, 0.3, cb)); return out; };
const trousers = (ca, cb) => legsOf(ca, { thigh: (y) => checks(0.5, y(1.9), 16, 0.8, y(2.1), 9, 1.4, ca, cb), shin: (y) => [...checks(0.8, y(2.1), 9, 0.62, y(2.2), 2.4, 1.16, ca, cb), R(0.7, y(2.2), 2.2, 0.72, y(2.2), 1.2, 1, 'c'), B(-0.9, y(2.2) - 0.85, 0, 2.9, y(2.2) + 0.85, 1.2, 'b', 0.4)] });
const skirt = (c, z = 11.4) => F(0.15, 0.5, z, 18.6, 3.9, 4.9, 3.3, 4.5, c);
const folds = (c, z = 11.6) => [-3, -1, 1, 3].flatMap((d) => [R(3.7 - Math.abs(d) * 0.3, 0.5 + d, z, 3.2 - Math.abs(d) * 0.25, 0.5 + d * 0.9, 17.4, 0.26, c), R(-3.5 + Math.abs(d) * 0.3, 0.5 + d, z, -3 + Math.abs(d) * 0.25, 0.5 + d * 0.9, 17.4, 0.26, c)]);
const torso = (c) => [E(0.1, 0.5, 25, 3.5, 5, 7, c), E(0, 0.5, 20.6, 3.2, 4.6, 2.2, c)];
const mailOver = (z0, z1) => { const out = []; let k = 0; for (let z = z0; z < z1; z += 0.66, k++) out.push(E(0.1, 0.5, 25, 3.85, 5.35, 7.4, k % 2 ? '=' : '+', { z: [r3(z - 0.02), r3(z - 0.3)] })); return out; };
const belt = (c = 'b') => [E(0, 0.5, 19.6, 3.7, 5, 1, c), B(3.2, -0.4, 19, 4, 1.4, 20.3, 'g', 0.2)];
const scabbard = [R(-1.2, -4.9, 19.4, -3.4, -5.4, 9.4, 0.72, 'a'), R(-3.2, -5.35, 10.2, -3.5, -5.4, 9, 0.8, 'g'), R(-1.4, -4.95, 18.4, -1.6, -5, 17.6, 0.85, 'g'), R(2.6, 3, 30, 0, -4.6, 20, 0.2, 'b')];
const longScabbard = [R(-0.6, -5, 19, -4.6, -5.6, 5, 0.66, '+'), R(-4.4, -5.6, 5.8, -4.7, -5.6, 4.6, 0.8, 'g'), R(-0.8, -5, 18, -1, -5.05, 17.4, 0.85, 'g')];
const muscles = [E(2.5, -1.4, 27.4, 1.25, 1.9, 1.5, '2'), E(2.5, 2.4, 27.4, 1.25, 1.9, 1.5, '2'), R(3.55, 0.5, 26, 3.35, 0.5, 20.4, 0.24, '1'), R(3.3, -1.6, 25.6, 3.3, 2.6, 25.6, 0.2, '1'), R(3.4, -1, 23.6, 3.4, 2, 23.6, 0.18, '1'), R(3.3, -1, 21.8, 3.3, 2, 21.8, 0.18, '1')];

const armsOf = (upper, sleeve, extra = () => []) => { const o = {};
  for (const [side, y0, y1, y2, s] of [['R', -5, -5.6, -5.9, -1], ['L', 6, 6.6, 6.9, 1]]) {
    o[`arm${side}`] = [R(0, y0, 30, 0.3, y1, 24.2, 1.12, upper), E(0, y0 + s * 0.1, 29.6, 1.5, 1.45, 1.5, sleeve || upper), ...(sleeve ? [R(0, y0, 30, 0.18, y0 + s * 0.35, 26.8, 1.34, sleeve)] : []), ...extra(side, y0, s)];
    o[`fore${side}`] = [R(0.3, y1, 24.2, 0.7, y2, 18.8, 0.92, upper === 'long' ? sleeve : '2')];
    o[`hand${side}`] = [E(0.85, y2, 18.05, 0.95, 0.85, 1.05, '2')]; }
  return o; };

const face = (beard) => [R(0.5, 0.5, 31.6, 0.7, 0.5, 34.8, 1.3, '2'), E(1, 0.5, 36.7, 2.85, 2.7, 3, '2'), E(1.7, 0.5, 34.9, 2.15, 2.25, 1.65, '2'),
  ...[-0.55, 1.55].flatMap((y) => [E(3.45, y, 37.05, 0.45, 0.62, 0.42, '1'), E(3.78, y, 37.05, 0.2, 0.3, 0.24, 'K')]), R(3.7, 0.5, 37.3, 4.2, 0.5, 35.95, 0.36, '3'), R(3.62, -0.15, 34.95, 3.62, 1.15, 34.95, 0.16, '1'),
  E(0.55, 0.5, 36.8, 2.98, 2.9, 3.05, beard ? 'l' : 'b', { x: [-9, -0.4], z: [34, 45] }), ...(beard || [])];
const longHair = [E(0.5, 0.5, 38, 3.15, 3.05, 2.7, 'l', { z: [38, 45] }), E(-1.3, 0.5, 35.4, 2, 3, 3.4, 'l'), E(-1.9, 0.5, 33, 1.3, 2.7, 2.2, 'k'), R(0.6, -2.5, 38, -0.2, -2.8, 33.4, 0.62, 'l'), R(0.6, 3.5, 38, -0.2, 3.8, 33.4, 0.62, 'l'), R(1.6, -1, 40.3, -2, -1, 38.6, 0.4, 'm'), R(1.6, 1.8, 40.3, -2, 2, 38.6, 0.4, 'm'),
  R(3.9, 0.3, 35.5, 3.5, -1.4, 34.2, 0.38, 'l'), R(3.9, 0.7, 35.5, 3.5, 2.4, 34.2, 0.38, 'l')]; // and the famous moustache
const limedHair = [...longHair, ...[[-1.4, 41], [0.5, 42], [2.4, 41]].map(([y, z]) => R(1.6, y, 38.8, -2.4, y, z, 0.8, 'm'))];

// The Montefortino helmet: a tall bronze bowl drawn up to a knob, cheek pieces and a stubby neck guard
const montefortino = (c, top) => [E(0.55, 0.5, 38.1, 3.35, 3.2, 3.5, c, { z: [38, 46] }), F(0.55, 0.5, 40.3, 42.4, 2.5, 2.4, 0.7, 0.7, c), E(0.55, 0.5, 42.7, 0.72, 0.72, 0.6, 'h'),
  F(-0.4, 0.5, 37.3, 38.3, 3.9, 3.5, 3.4, 3.25, c, { x: [-9, 0] }), R(3.75, -1.4, 38.2, 3.75, 2.4, 38.2, 0.3, 'h'), B(0.8, -2.65, 34.3, 2.7, -2.15, 38.2, c, 0.25), B(0.8, 3.15, 34.3, 2.7, 3.65, 38.2, c, 0.25), ...top];
const feathers = [-0.9, 0.5, 1.9].flatMap((y, i) => [R(0.4, 0.5 + (y - 0.5) * 0.5, 42.4, i === 1 ? -0.4 : 0, y, 48.4 - Math.abs(y - 0.5), 0.55, i === 1 ? 't' : 'r'), R(0.4, 0.5 + (y - 0.5) * 0.5, 42.4, 0, y, 47.4 - Math.abs(y - 0.5), 0.2, 'p')]);
const tail = [E(-0.6, 0.5, 43.2, 1.5, 0.9, 1.1, 'r'), R(-1.4, 0.5, 43, -3.6, 0.5, 40, 0.8, 'r'), R(-3.4, 0.5, 40.4, -4, 0.5, 36, 0.62, 'p')];
const crestAcross = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (0.06 + 0.88 * i / 12); const c = Math.cos(a); const s = Math.sin(a); return R(0.5, 0.5 + c * 3.4, 38.6 + s * 3.9, 0.3, 0.5 + c * 5.8, 38.6 + s * 7, 0.62, i % 3 === 1 ? 't' : 'r'); });
const wolf = [E(0.3, 0.5, 38.3, 3.3, 3.2, 3.1, 'k', { z: [37, 46] }), E(2.6, 0.5, 40, 2.4, 1.5, 1.2, 'l'), E(4.6, 0.5, 39.6, 0.6, 0.7, 0.5, 'a'), ...both((s) => [F(0.4, Y(s, 1.9), 40.6, 43.4, 0.9, 0.8, 0.2, 0.2, 'l'), E(2.8, Y(s, 0.85), 40.8, 0.3, 0.3, 0.3, 'a')]), E(-1.8, 0.5, 35, 1.7, 3, 4.2, 'k'), E(-3, 0.5, 30.4, 1.3, 3.4, 4.2, 'j'), ...both((s) => [R(0.8, Y(s, 2.7), 36, 2.4, Y(s, 1.8), 30.4, 0.7, 'k'), R(2.4, Y(s, 1.8), 30.4, 3.6, Y(s, 1.4), 27.6, 0.55, 'l')])];
const gallicHelmet = (top) => [E(0.55, 0.5, 38.1, 3.35, 3.2, 3.3, '=', { z: [38, 46] }), R(3.75, -1.8, 38.3, 3.75, 2.8, 38.3, 0.36, 'g'), F(-0.8, 0.5, 36.6, 38.3, 4.2, 3.6, 3.4, 3.25, '=', { x: [-9, 0] }), E(0.55, 0.5, 39.6, 3.2, 3.1, 0.5, 'g'), B(0.8, -2.65, 34.4, 2.7, -2.15, 38.2, '=', 0.25), B(0.8, 3.15, 34.4, 2.7, 3.65, 38.2, '=', 0.25), ...top];

// ---- shields: painted column by column from a pattern, curved, with a wooden back
function shield(ry, rz, curve, outline, paint, extra = [], back = () => 'c') {
  const [gx, gy, gz] = SH; const out = []; const step = 0.34; const n = Math.ceil(ry / step);
  for (let i = -n; i <= n; i++) { const y = i * step; const h = outline(y / ry) * rz; if (!(h > 0.2)) continue; const x = 1.1 - curve * y * y;
    out.push(R(gx + x - 0.42, gy + y, gz - h, gx + x - 0.42, gy + y, gz + h, 0.3, back(y)));
    let z0 = -h; let c0 = paint(y, -h, h); for (let z = -h; z <= h + 1e-6; z += step) { const c = z + step > h ? null : paint(y, z + step / 2, h); if (c !== c0) { out.push(R(gx + x, gy + y, gz + z0, gx + x, gy + y, gz + z, 0.3, c0)); z0 = z; c0 = c; if (c === null) break; } } }
  return part('', '', { shield: [...out, ...extra.map((f) => f(gx, gy, gz))] });
}
const oval = (t) => Math.sqrt(Math.max(0, 1 - t * t)); const longOval = (t) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.5); const hexed = (t) => (Math.abs(t) > 1 ? 0 : 1 - 0.34 * Math.abs(t));
const spine = (rz, boss) => [(x, y, z) => R(x + 1.4, y, z - rz * 0.86, x + 1.4, y, z + rz * 0.86, 0.36, 'd'), (x, y, z) => E(x + 1.5, y, z, 1, 1.25, 3, boss)];
const edge = (y, z, h, ry, w = 0.55) => h - Math.abs(z) < w || Math.abs(y) > ry - w * 0.75;
const named = (p, name, text) => ({ ...p, name, text });
const scutumRed = named(shield(6.6, 12.6, 0.045, longOval, (y, z, h) => (edge(y, z, h, 6.6) ? 'g' : Math.abs(Math.abs(y) - 3.6 + Math.abs(z) * 0.12) < 0.36 && Math.abs(z) < 9.5 ? 'k' : '7'), spine(12.6, 'g')), 'Scutum, red', 'The long curved oval scutum, red with a pale line, a bronze rim, a wooden spine and a bronze boss.');
const scutumPrinceps = named(shield(6.6, 12.6, 0.045, longOval, (y, z, h) => (edge(y, z, h, 6.6) ? 'g' : Math.abs(Math.hypot(y, z * 0.55) - 3.8) < 0.42 ? 'h' : Math.abs(Math.abs(z) - 9.4) < 0.36 ? 'h' : '6'), spine(12.6, 'g')), 'Scutum, dark red', 'A dark red scutum with a gold ring round the boss.');
const parma = named(shield(5.1, 5.1, 0.03, oval, (y, z, h) => { const d = Math.hypot(y, z); return edge(y, z, h, 5.1, 0.5) ? 'c' : d > 2.4 && d < 3.1 ? '7' : 'k'; }, [(x, y, z) => E(x + 1.3, y, z, 0.8, 1.2, 1.2, 'g')]), 'Parma', 'The light round shield of the velites, pale hide with a red ring.');
const thureos = (name, field, mark) => named(shield(6, 13, 0.012, name === 'hex' ? hexed : longOval, (y, z, h) => (edge(y, z, h, 6, 0.5) ? 'b' : mark(y, z) ? 'r' : field), spine(13, name === 'hex' ? '=' : 'c')), 'Long Gallic shield', 'A tall flat shield of planks and hide with a long wooden spine, painted in the bearer\'s own device.');

// ---- weapons, blade or point along +x from the grip
const W = ([x, y, z]) => { const [a, b, c] = WP; return [a + x, b + y, c + z]; }; const J = ([x, y, z]) => { const [a, b, c] = JV; return [a + x, b + y, c + z]; };
const rodAt = (at, x0, x1, r, c) => R(...at([x0, 0, 0]), ...at([x1, 0, 0]), r, c);
const bladeAt = (x0, x1, h, c) => { const [a, b, z] = W([x0, 0, 0]); return B(a, b - 0.3, z - h, a + x1 - x0, b + 0.3, z + h, c, 0.25); };
const gladius = [rodAt(W, -1.2, 1.4, 0.42, 'd'), E(...W([-1.6, 0, 0]), 0.7, 0.7, 0.7, 'g'), E(...W([1.6, 0, 0]), 0.45, 0.8, 1.2, 'g'), bladeAt(1.8, 10.6, 0.72, '?'), rodAt(W, 10.4, 12, 0.36, '^'), rodAt(W, 2, 10.6, 0.34, '@')];
const spatha = [rodAt(W, -1.2, 1.4, 0.42, 'b'), E(...W([-1.7, 0, 0]), 0.6, 0.9, 1, 'g'), E(...W([1.6, 0, 0]), 0.45, 0.7, 1.4, 'g'), bladeAt(1.8, 16.4, 0.78, '='), rodAt(W, 16, 17.2, 0.55, '?'), rodAt(W, 2, 16.4, 0.36, '@')];
const pilum = [rodAt(J, -21, 9, 0.46, 'd'), B(...J([8, -0.9, -0.9]), ...J([10.4, 0.9, 0.9]), 'b', 0.3), rodAt(J, 10, 24, 0.3, '='), rodAt(J, 24, 26.4, 0.46, '@'), rodAt(J, -21.6, -20.6, 0.5, '=')];
const hasta = [rodAt(J, -13, 13, 0.36, 'd'), rodAt(J, 13, 16.6, 0.5, '?')];

const LIB = {
  shield: { 'scutum-red': scutumRed, 'scutum-princeps': scutumPrinceps, parma,
    'gaul-spiral': thureos('oval', '7', (y, z) => { const a = Math.atan2(z * 0.6, y) + Math.hypot(y, z * 0.6) * 0.9; return Math.hypot(y, z * 0.6) > 1.6 && Math.abs(Math.sin(a)) > 0.88; }),
    'gaul-bars': thureos('hex', '%', (y, z) => Math.abs(Math.abs(z) - 7) < 1 || Math.abs(Math.abs(z) - 9.6) < 0.4),
    'gaul-beasts': thureos('oval', '6', (y, z) => { const v = Math.abs(z) - 6.6; return Math.hypot(y * 0.7, v) < 2.2 && Math.hypot(y * 0.7, v - 1.2) > 1.7; }) },
  weapon: { gladius: part('Gladius', 'A short cut and thrust sword with a bronze pommel.', { weapon: gladius }), longsword: part('Long sword', 'The long slashing sword of the Gauls.', { weapon: spatha }) },
  javelin: { pilum: part('Pilum', 'A heavy throwing spear: a long iron shank on an ash shaft.', { javelin: pilum }), javelin: part('Light javelin', 'The hasta velitaris.', { javelin: hasta }) },
  legs: { 'bare-sandals': part('Bare legs, sandals', 'Bare legs and strapped sandals.', legsOf('2', { shin: sandals })), greaves: part('Greaves', 'Bronze greaves over sandals.', legsOf('2', { shin: greave })),
    'trousers-check': part('Checked trousers', 'Woollen braccae in a checked weave, and leather shoes.', trousers('%', '7')), 'trousers-dark': part('Dark checked trousers', 'Braccae in a dark check.', trousers('6', '&')) },
  body: {
    pectoral: part('Red tunic, bronze pectoral', 'A red tunic with a square bronze heart-guard on leather straps.', { chest: [...torso('7'), ...belt(), ...both((s) => [R(2.8, Y(s, 2), 28.6, 0, Y(s, 3), 31.6, 0.42, 'b')]), B(2.7, -2, 23.4, 4.05, 3, 28.6, 'g', 0.4), B(3.6, -1.3, 24.1, 4.3, 2.3, 27.9, 'h', 0.3), E(4.1, 0.5, 26, 0.5, 0.9, 0.9, 'g')], pelvis: [skirt('7'), ...folds('6'), ...scabbard] }),
    mail: part('Mail shirt', 'A mail shirt doubled at the shoulders over a red tunic.', { chest: [...torso('7'), ...mailOver(18, 31), ...both((s) => [B(-2.6, Y(s, 1.6), 29, 2.9, Y(s, 4.6), 31.4, '=', 0.8), R(2.9, Y(s, 1), 28.4, 2.4, Y(s, 4), 29.6, 0.3, 'b')]), B(3.4, -0.4, 27.6, 4, 1.4, 28.3, 'g', 0.2), ...belt()], pelvis: [skirt('7'), F(0.15, 0.5, 14, 18.6, 3.95, 4.95, 3.5, 4.7, '='), F(0.15, 0.5, 13.6, 14.3, 4, 5, 3.95, 4.95, '+'), ...folds('6').slice(0, 0), ...scabbard] }),
    centurion: part('Mail and decorations', 'Mail with a harness of silver discs, won for valour.', { chest: [...torso('7'), ...mailOver(18, 31), ...both((s) => [B(-2.6, Y(s, 1.6), 29, 2.9, Y(s, 4.6), 31.4, '=', 0.8)]), ...both((s) => [R(2.6, Y(s, 3.4), 29.6, 3.6, Y(s, -1.6), 22.6, 0.3, 'b')]), ...[[-1.4, 27.4], [2.4, 27.4], [0.5, 25], [-1.2, 22.8], [2.2, 22.8]].map(([y, z]) => E(3.75, y, z, 0.55, 0.85, 0.85, 'h')), ...belt()], pelvis: [skirt('7'), F(0.15, 0.5, 14, 18.6, 3.95, 4.95, 3.5, 4.7, '='), ...[-3, -1.5, 0, 1.5, 3].map((d) => R(3.9 - Math.abs(d) * 0.3, 0.5 + d, 14.4, 3.9 - Math.abs(d) * 0.3, 0.5 + d, 11.8, 0.5, 'k')), ...scabbard] }),
    'light-tunic': part('Plain tunic', 'A plain belted tunic, nothing to slow a man down.', { chest: [...torso('$'), ...belt()], pelvis: [skirt('$', 12), ...folds('#', 12.2), ...scabbard] }),
    'gaul-tunic': part('Checked tunic', 'A belted woollen tunic in a bold check.', { chest: [...torso('7'), ...[20.6, 23.2, 25.8, 28.4].map((z) => E(0.1, 0.5, 25, 3.62, 5.12, 7.1, '%', { z: [z, z] })), ...[-2.6, 0.5, 3.6].flatMap((y) => [E(0.1, 0.5, 25, 3.64, 5.14, 7.12, '%', { y: [y - 0.5, y + 0.5 - 1] })]), ...belt()], pelvis: [skirt('7', 12.4), F(0.15, 0.5, 13.6, 14.3, 3.85, 4.85, 3.8, 4.8, '%'), ...longScabbard] }),
    bare: part('Bare chest and torc', 'Stripped to the waist, with a gold torc.', { chest: [...torso('2'), ...muscles, ...belt(), E(0.6, 0.5, 31.8, 2, 2.2, 0.55, 'h')], pelvis: [F(0.15, 0.5, 15.4, 18.6, 3.2, 4.5, 3.1, 4.4, '%'), ...longScabbard] }),
    'gaul-mail': part('Noble\'s mail', 'Fine mail over a checked tunic, a gold torc and a heavy cloak.', { chest: [...torso('7'), ...mailOver(18, 30.5), ...both((s) => [B(-2.6, Y(s, 1.6), 29, 2.6, Y(s, 4.6), 31.3, '=', 0.8)]), ...belt(), E(0.8, 0.5, 31.9, 2.1, 2.3, 0.6, 'h')], pelvis: [skirt('7', 11.8), F(0.15, 0.5, 14.4, 18.6, 3.95, 4.95, 3.5, 4.7, '='), F(0.15, 0.5, 12.4, 13.1, 4, 5, 3.95, 4.95, '%'), ...longScabbard] }),
  },
  cloak: { check: part('Cloak', 'A heavy checked cloak pinned at the shoulder.', { cloak: [F(-3.4, 0.5, 9, 31.4, 1.7, 5.6, 1.3, 4.6, 'p'), ...[12, 16, 20, 24, 28].map((z) => F(-3.4, 0.5, 9, 31.4, 1.85, 5.75, 1.45, 4.75, 'o', { z: [z, z + 0.7 - 1] })), ...[-2.6, 0.5, 3.6].map((y) => R(-5, y, 9.4, -4.7, y, 30.6, 0.34, 'o')), R(-2, -4.4, 31.2, 2, -3, 31, 1, 'p'), R(-2, 5.4, 31.2, 2, 4, 31, 1, 'p'), E(2.6, -2.6, 30.8, 0.7, 0.8, 0.8, 'h')] }) },
  arms: { 'red-sleeves': part('Short red sleeves', 'Bare arms below short tunic sleeves.', armsOf('2', '7')), 'mail-sleeves': part('Mail shoulders', 'Mail caps over short red sleeves.', armsOf('2', '7', (side, y0, s) => [E(0, y0 + s * 0.05, 29.8, 1.75, 1.6, 1.9, '=')])),
    'pale-sleeves': part('Short plain sleeves', 'Bare arms below plain sleeves.', armsOf('2', '$')), bare: part('Bare arms, bronze armlets', 'Bare arms with an armlet.', armsOf('2', null, (side, y0, s) => [R(0.15, y0 + s * 0.3, 27.2, 0.17, y0 + s * 0.33, 26.8, 1.28, 'h')])),
    'check-sleeves': part('Checked sleeves', 'Long checked sleeves.', { ...armsOf('7', '7', (side, y0, s) => checks(0, y0, 29, 0.3, y0 + s * 0.6, 24.2, 1.2, '7', '%')) }) },
  head: { roman: part('Clean-shaven face', 'A clean-shaven face and cropped hair.', { head: face(null) }), gaul: part('Gallic face', 'Long hair and a heavy moustache.', { head: [...face([]), ...longHair] }), limed: part('Limed hair', 'Hair stiffened with lime and swept back like a horse\'s mane.', { head: [...face([]), ...limedHair] }) },
  headgear: { 'montefortino-feathers': part('Bronze helmet, three feathers', 'A Montefortino helmet with three tall feathers.', { head: montefortino('g', feathers) }), 'montefortino-tail': part('Bronze helmet, horsehair', 'A Montefortino helmet with a horsehair tail.', { head: montefortino('g', tail) }),
    centurion: part('Transverse crest', 'A silvered helmet with the crest set across it, so his men can find him.', { head: montefortino('?', crestAcross) }), wolfskin: part('Wolf skin', 'A wolf\'s mask and pelt over the head, so his officers can tell who fights well.', { head: wolf }),
    'gallic-crest': part('Iron helmet, plume', 'An iron helmet with a bronze band and a plume.', { head: gallicHelmet([R(0.5, 0.5, 41, 0.5, 0.5, 43, 0.45, 'g'), E(-0.6, 0.5, 44.4, 2.4, 0.8, 1.6, 'r'), R(-2.4, 0.5, 44, -4.4, 0.5, 39.6, 0.7, 'p')]) }),
    'gallic-horns': part('Iron helmet, bronze horns', 'A chieftain\'s iron helmet with bronze horns and a crest between them.', { head: gallicHelmet([...both((s) => [R(0.5, Y(s, 2.6), 40.4, 0.6, Y(s, 4.6), 42.2, 0.7, 'g'), R(0.6, Y(s, 4.6), 42.2, 0.9, Y(s, 4.9), 45.4, 0.5, 'h')]), E(0.2, 0.5, 42.6, 2.8, 0.7, 2, 'r')]) }) },
};
// ---------------------------------------------------------------- round 1 (December 2026): triarii, soldurii, Gallic spearmen, scorpio crew
// New gear in the library: the triarius' long spear, scutum and crested helmet, a veteran's grey beard, two Gallic shields,
// the Gallic thrusting spear and a scorpio bolt to carry.
LIB.shield['scutum-triarius'] = named(shield(6.9, 13, 0.045, longOval, (y, z, h) => (edge(y, z, h, 6.9) ? 'g' : Math.abs(Math.abs(z) - 8.2) < 0.45 || (Math.abs(y) < 0.5 && Math.abs(z) > 3) ? 'h' : '6'), spine(13, 'g')), 'Scutum, triarius', 'The veteran\'s big scutum, dark red with bronze bands and a bronze rim.');
// Each line of the legion carries its own colour, on the shield and the plume, front and back, so they can be told apart across a field and from behind:
// hastati red, principes ivory, triarii black. (The colours are ours; no ancient writer gives them.)
LIB.shield['scutum-ivory'] = named(shield(6.6, 12.6, 0.045, longOval, (y, z, h) => (edge(y, z, h, 6.6) ? 'g' : Math.abs(Math.hypot(y, z * 0.55) - 3.8) < 0.55 || Math.abs(Math.abs(z) - 9.4) < 0.45 ? '6' : 'r'), spine(12.6, 'g'), (y) => (Math.abs(y) < 0.7 ? '6' : 'r')), 'Scutum, ivory', 'An ivory scutum with a red ring round the boss and a red bar at each end.');
LIB.shield['scutum-black'] = named(shield(6.9, 13, 0.045, longOval, (y, z, h) => (edge(y, z, h, 6.9) ? 'g' : Math.abs(Math.abs(z) - 8.2) < 0.5 || (Math.abs(y) < 0.55 && Math.abs(z) > 3) ? 'h' : 'r'), spine(13, 'g'), (y) => (Math.abs(y) < 0.7 ? 'g' : 'r')), 'Scutum, black', 'The veteran\'s big scutum, black with bronze bands and a bronze rim.');
LIB.shield['gaul-boss'] = thureos('oval', '%', (y, z) => Math.abs(Math.hypot(y, z * 0.5) - 3.3) < 0.42 || Math.abs(Math.abs(z) - 10.4) < 0.4);
LIB.shield['gaul-boss'] = named(LIB.shield['gaul-boss'], 'Noble\'s shield', 'A long oval shield with a ring painted round an iron boss, as the sworn men carried.');
LIB.shield['gaul-plain'] = named(thureos('oval', '6', (y, z) => Math.abs(y + z * 0.32) < 0.7 || Math.abs(y - z * 0.32) < 0.7), 'Spearman\'s shield', 'A plain oval shield with two crossed bands of paint.');
const hastaLong = [rodAt(J, -20, 21, 0.4, 'd'), rodAt(J, 21, 25.6, 0.66, '?'), rodAt(J, 25.4, 27, 0.32, '^'), rodAt(J, -21, -19.8, 0.46, '=')];
const gaulSpear = [rodAt(J, -20, 19, 0.38, 'c'), rodAt(J, 19, 24.8, 0.72, '='), rodAt(J, 24.6, 26.2, 0.32, '?'), rodAt(J, -20.6, -19.8, 0.44, '=')];
LIB.javelin['hasta-long'] = part('Long spear', 'The triarius\' hasta: a long thrusting spear with a leaf blade and a bronze butt spike.', { javelin: hastaLong });
LIB.javelin['gaul-spear'] = part('Gallic spear', 'A long thrusting spear with a broad iron blade.', { javelin: gaulSpear });
const bolt = [rodAt(W, -7.4, 12, 0.28, 'd'), rodAt(W, 12, 14.2, 0.38, '?'), rodAt(W, 14, 15, 0.2, '^'), B(...W([-7.4, -0.75, -0.1]), ...W([-5.4, 0.75, 0.1]), 'k', 0.05), B(...W([-7.4, -0.1, -0.75]), ...W([-5.4, 0.1, 0.75]), 'k', 0.05)];
LIB.weapon['scorpio-bolt'] = part('Scorpio bolt', 'A heavy bolt for the scorpio: an ash shaft, a square iron head and wooden flights.', { weapon: bolt });
const crestAlong = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (0.12 + 0.76 * i / 10); const c = Math.cos(a); const s = Math.sin(a); return R(0.5 + c * 3.2, 0.5, 38.8 + s * 3.8, 0.5 + c * 5.2, 0.5, 38.8 + s * 6.6, 0.66, i % 3 === 1 ? 't' : 'r'); });
LIB.headgear['montefortino-crest'] = part('Bronze helmet, horsehair crest', 'A Montefortino helmet with a tall horsehair crest from brow to nape, as the veterans wore.', { head: montefortino('g', crestAlong) });
LIB.head.cropped = part('Cropped hair', 'A clean-shaven face and short dark hair.', { head: [...face(null), E(0.9, 0.5, 37.4, 3.05, 2.9, 2.9, 'b', { z: [38.4, 45], x: [-9, 3] })] });
LIB.head.veteran = part('Veteran\'s face', 'A lined face with a short grey beard and grey hair.', { head: face([E(2.5, 0.5, 34.4, 1.5, 2.4, 1.3, 'l', { x: [1.8, 9] }), E(2.2, 0.5, 35.6, 1.4, 2.5, 0.6, 'l', { x: [2.4, 9], z: [35.2, 36] })]) });

// ---- the triarius: the long spear, kneeling behind the shield in the line of last resort
const GROUND = { p: [3.6, -8.6, 21], r: [0, -90, 0] };
const LEVEL = { p: [3.6, -8.2, 20.8], r: [0, -4, 4] };
const UP = { p: [3.4, -8.4, 23.4], r: [0, -102, 0] };
const OVER = { p: [1.6, -7.8, 33.6], r: [0, 12, 4] };
const fallingWith = (k, X) => anim('Death: struck, the knees go, thrown on his back with his shield over him', 10, false, [
  [0, { legs: STANCE, S: FRONT, [k]: X }],
  [2, { root: [-1, 0, -0.6], chest: [0, -16, 12], head: [0, -20, 0], legs: [-18, 24, 6, 14], S: { p: [6.5, 7.5, 23], r: [0, -10, 30] }, [k]: { p: [2, -10, 27], r: [0, -40, -30] } }],
  [5, { root: [-3, 0, -6.5], pelvis: [0, -38, 0], chest: [0, -12, 6], head: [0, -14, 0], legs: [-42, 74, -20, 60], S: { p: [5.4, 7, 23], r: [0, -10, 24] }, [k]: { p: [0, -11, 30], r: [6, -56, -20] } }],
  [8, { root: [-3, 0, -12.9], pelvis: [0, -88, 0], chest: [0, 0, 0], head: [0, 0, 14], legs: [-14, 22, -2, 6], S: { p: [5, 4.5, 22.5], r: [0, 4, 16] }, [k]: { p: [-1.8, -9.6, 36], r: [16, -84, 0] } }],
  [9, { root: [-3, 0, -13.2], pelvis: [0, -90, 0], chest: [0, 0, 0], head: [0, 0, 18], legs: [-10, 16, 0, 2], S: { p: [4.6, 4.5, 22.5], r: [0, 5, 18] }, [k]: { p: [-2.4, -9.6, 36], r: [18, -88, 0] } }]]);
const hurtWith = (k, X) => ({ ...anim('Hurt: a flinch behind the shield', 4, false, [[0, { legs: STANCE, S: FRONT, [k]: X }], [1, { root: [-1, 0, -0.8], chest: [0, -9, 10], head: [0, -10, -8], legs: [-20, 26, 8, 16], S: { p: [6, 4, 24], r: [0, -12, 4] }, [k]: X }], [3, { legs: STANCE, S: FRONT, [k]: X }]]), fx: { 1: ['hit'] } });
const KNEEL = { root: [0, 0, -7.6], chest: [0, 8, 0], head: [0, -8, 0], legs: [-84, 84, 2, 92], S: { p: [7.6, 2.4, 21.2], r: [0, 4, -2] }, J: { p: [5.4, -7.2, 20.4], r: [0, -34, 0] } };
const thrustOver = anim('Thrust: the spear raised overhand and driven down past the shield', 16, false, [
  [0, { legs: STANCE, S: FRONT, J: LEVEL }],
  [4, { root: [-1.2, 0, -0.4], chest: [0, -6, -22], head: [0, 2, 18], legs: [-22, 14, 16, 22], S: { p: [8, 6.4, 23], r: [0, 0, 24] }, J: { p: [-1.8, -8.4, 34.4], r: [0, 10, 8] } }],
  [7, { root: [2.6, 0, -1.4], chest: [0, 14, 20], head: [0, -8, -12], legs: [-30, 30, 22, 8], S: { p: [5, 8.4, 21.5], r: [0, 0, 22] }, J: { p: [8.6, -5.6, 30], r: [0, 16, -10] } }],
  [10, { root: [2.4, 0, -1.3], chest: [0, 14, 18], head: [0, -8, -10], legs: [-30, 30, 22, 8], S: { p: [5.4, 8, 21.5], r: [0, 0, 20] }, J: { p: [8.2, -5.8, 30.2], r: [0, 14, -8] } }],
  [15, { legs: STANCE, S: FRONT, J: LEVEL }]]);
const triarius = {
  idle: anim('At ease: the spear grounded, leaning on the big shield', 16, true, [
    [0, { S: SIDE, J: GROUND, legs: [-4, 7, 0, 0] }], [4, { chest: [0, 2, 2], head: [0, 4, 16], S: SIDE, J: GROUND, legs: [-4, 7, 0, 0] }],
    [8, { S: SIDE, J: GROUND, legs: [-4, 7, 0, 0] }], [12, { chest: [0, 2, -2], head: [0, 2, -14], S: SIDE, J: GROUND, legs: [-4, 7, 0, 0] }]]),
  'idle-s': anim('On guard: the spear levelled past the shield', 16, true, [
    [0, { legs: STANCE, S: FRONT, J: LEVEL }], [8, { root: [0, 0, -0.5], chest: [0, 3, 2], head: [0, -2, 4], legs: [-18, 18, 13, 9], S: { p: [7.4, 4.4, 21], r: [0, 0, 6] }, J: { p: [3.8, -8.2, 20.6], r: [0, -2, 6] } }]]),
  march: stride('March: the spear carried upright', 16, 21, 26, 0.9, 2, (s) => ({ S: { p: [2.6 + s * 0.8, 9.6, 20], r: [0, s * 3, 42] }, J: UP })),
  'march-s': stride('Advance: the spear levelled behind the shield', 16, 19, 24, 0.9, 5, (s) => ({ S: { p: [7, 5.4, 21], r: [0, 0, 12] }, J: { p: [3.6 - s * 0.6, -8.2, 20.8], r: [0, -4, 4] } })),
  run: stride('Charge: at the run, the spear levelled', 16, 36, 60, 1.6, 13, (s) => ({ root: [0, 0, 1.2], head: [0, -10, 0], S: { p: [7.2, 5, 21.5], r: [0, 0, 10] }, J: { p: [3.4 - s * 1.2, -8.4, 21.6], r: [0, -2, 4] } })),
  'run-p': stride('At the run, the spear raised overhand', 16, 36, 60, 1.6, 12, (s) => ({ root: [0, 0, 1.2], head: [0, -10, 0], S: { p: [6, 6.6, 21.5], r: [0, 0, 18] }, J: { p: OVER.p.map((v, i) => (i === 0 ? v - s : v)), r: OVER.r } })),
  throw: thrustOver,
  stab: anim('Stab: the spear driven forward underhand past the shield, and back', 15, false, [
    [0, { legs: STANCE, S: FRONT, J: LEVEL }],
    [4, { root: [-0.8, 0, -0.6], chest: [0, 2, -18], head: [0, 0, 14], legs: [-18, 20, 14, 14], S: { p: [8.2, 5.6, 22], r: [0, 0, 22] }, J: { p: [-0.4, -9, 20.6], r: [0, -6, 10] } }],
    [7, { root: [2.8, 0, -1.4], chest: [0, 11, 20], head: [0, -8, -12], legs: [-32, 30, 22, 8], S: { p: [5, 8.4, 21.5], r: [0, 0, 22] }, J: { p: [9.2, -5.6, 23.2], r: [0, -2, -6] } }],
    [9, { root: [2.6, 0, -1.3], chest: [0, 11, 18], head: [0, -8, -10], legs: [-32, 30, 22, 8], S: { p: [5.4, 8, 21.5], r: [0, 0, 20] }, J: { p: [8.8, -5.8, 23], r: [0, -2, -4] } }],
    [14, { legs: STANCE, S: FRONT, J: LEVEL }]]),
  brace: anim('The triarii kneel: down on one knee behind the shield, the spear butt grounded and the point up at the enemy', 8, true, [[0, KNEEL], [4, { ...KNEEL, chest: [0, 10, 0], head: [0, -10, 2] }]]),
  'brace-march': stride('Shield wall, moving, the spear levelled over the shield', 16, 12, 22, 0.6, 8, () => ({ root: [0, 0, -1.2], head: [0, -6, 0], S: BRACE.S, J: { p: [5.2, -6.8, 25.4], r: [0, 2, -4] } })),
  roof: anim('Testudo: the shield held flat overhead, the spear upright', 8, true, [[0, { ...ROOF, J: GROUND }], [4, { ...ROOF, root: [0, 0, -1.8], J: GROUND }]]),
  'roof-march': stride('Testudo, moving', 16, 12, 22, 0.6, 6, () => ({ root: [0, 0, -1], head: [0, 10, 0], S: ROOF.S, J: UP })),
  hurt: hurtWith('J', LEVEL), death: fallingWith('J', LEVEL),
};

// ---- the Gallic spearman
const gspear = {
  idle: anim('Waiting: leaning on the spear, shield at his side', 16, true, [
    [0, { pelvis: [2, 0, 0], legs: [-8, 12, 2, 0], S: SIDE, J: GROUND }], [5, { pelvis: [-2, 0, 4], chest: [0, 0, 5], head: [0, -4, 18], legs: [-2, 2, -8, 12], S: { p: [4.4, 8.6, 20.5], r: [0, 0, 22] }, J: { p: [3.8, -8.4, 21.4], r: [0, -92, 0] } }],
    [11, { chest: [0, -4, -4], head: [0, -8, -14], legs: [-6, 8, 0, 0], S: { p: [4.8, 8.4, 21], r: [0, 0, 20] }, J: GROUND }]]),
  march: stride('March: the spear sloped on the shoulder', 16, 25, 30, 1.1, 4, (s) => ({ S: { p: [3.4 + s, 9.2, 20.2], r: [0, 0, 34] }, J: { p: [4, -7.8, 24.2], r: [0, -118, 4] } })),
  run: stride('Charge: flat out, the spear levelled, shouting', 16, 42, 68, 1.9, 13, (s) => ({ root: [0, 0, 1.4], head: [0, -14, 0], S: { p: [6.4 + s, 7, 22.5], r: [0, 0, 20] }, J: { p: [3.2 - s * 1.4, -8.4, 22], r: [0, -4, 4] } })),
  stab: anim('Thrust: the spear lunged forward and pulled back', 15, false, [
    [0, { legs: STANCE, S: FRONT, J: LEVEL }],
    [4, { root: [-1, 0, -0.4], chest: [0, -4, -24], head: [0, 2, 18], legs: [-14, 12, 14, 16], S: { p: [8, 6.6, 23], r: [0, 0, 26] }, J: { p: [-1.4, -9, 22], r: [0, -8, 12] } }],
    [7, { root: [3, 0, -1.6], chest: [0, 14, 24], head: [0, -10, -14], legs: [-34, 34, 24, 8], S: { p: [4.6, 8.6, 20.5], r: [0, 0, 28] }, J: { p: [9.8, -4.8, 24], r: [0, -4, -10] } }],
    [9, { root: [2.6, 0, -1.4], chest: [0, 14, 22], head: [0, -10, -14], legs: [-32, 32, 22, 8], S: { p: [4.8, 8.4, 20.5], r: [0, 0, 26] }, J: { p: [9.2, -5, 23.8], r: [0, -4, -8] } }],
    [14, { legs: STANCE, S: FRONT, J: LEVEL }]]),
  brace: anim('Shield wall: shields edge to edge, spears levelled between them', 8, true, [[0, { ...BRACE, J: { p: [5.6, -6.6, 25], r: [0, 4, -4] } }], [4, { ...BRACE, root: [0, 0, -2.1], J: { p: [5.8, -6.6, 24.6], r: [0, 4, -4] } }]]),
  'brace-march': stride('Shield wall, moving', 16, 12, 22, 0.6, 8, () => ({ root: [0, 0, -1.2], head: [0, -6, 0], S: BRACE.S, J: { p: [5.6, -6.6, 25], r: [0, 4, -4] } })),
  hurt: hurtWith('J', LEVEL), death: fallingWith('J', LEVEL),
};

// ---- the scorpio's crew: one winds the windlass, one lays the bolt and looses
const HANG_L = [1.4, 8.4, 19.4]; const HANG_R = [1.4, -7.4, 19.4];
const crank = (i, n) => { const a = i / n * Math.PI * 2; return [6.6 + Math.cos(a) * 1.7, 21.4 + Math.sin(a) * 1.7]; };
const crewWalk = (body) => stride('Walk', 16, 20, 26, 0.9, 3, body);
const windlass = {
  idle: anim('Waiting by the engine, hands on his hips', 16, true, [[0, { legs: [-4, 7, 0, 0], hl: [-0.6, 8.6, 21.6], hr: [-0.6, -7.6, 21.6] }], [8, { chest: [0, 2, 4], head: [0, 2, 20], legs: [-4, 7, 0, 0], hl: [-0.6, 8.6, 21.4], hr: [-0.6, -7.6, 21.4] }]]),
  walk: crewWalk((s) => ({ hl: [1.4 + s * 1.6, 8.4, 19.8], hr: [1.4 - s * 1.6, -7.4, 19.8] })),
  load: anim('Load: bent over the windlass, winding the bow back', 10, true, Array.from({ length: 10 }, (_, i) => { const [x, z] = crank(i, 10); const [x2, z2] = crank(i + 5, 10);
    return [i, { root: [0, 0, -1.6], chest: [0, 22, 0], head: [0, -18, 0], legs: [-26, 34, 14, 22], hl: [x, 3.6, z], hr: [x2, -2.6, z2] }]; })),
  loose: anim('Loose: he stands clear and watches the bolt go', 12, false, [
    [0, { root: [0, 0, -1.6], chest: [0, 22, 0], head: [0, -18, 0], legs: [-26, 34, 14, 22], hl: [6.6, 3.6, 23], hr: [6.6, -2.6, 19.8] }],
    [3, { root: [-1.2, 0, -0.6], chest: [0, -6, 0], head: [0, -6, 0], legs: [-10, 14, 16, 18], hl: [3.4, 7.6, 25], hr: [3.4, -6.6, 25] }],
    [7, { chest: [0, 2, 0], head: [0, -2, 0], legs: [-6, 8, 4, 4], hl: HANG_L, hr: [7.4, -4.6, 31.6] }],
    [11, { legs: [-4, 7, 0, 0], hl: [-0.6, 8.6, 21.6], hr: [-0.6, -7.6, 21.6] }]]),
  hurt: { ...anim('Hurt', 4, false, [[0, { legs: STANCE }], [1, { root: [-1, 0, -0.8], chest: [0, -9, 10], head: [0, -10, -8], legs: [-20, 26, 8, 16] }], [3, { legs: STANCE }]]), fx: { 1: ['hit'] } },
  death: falling(null),
};
const BOLT_SIDE = { p: [3.2, -8.2, 19.8], r: [0, -78, 0] };
const loader = {
  idle: anim('Waiting with the next bolt in his hand', 16, true, [[0, { legs: [-4, 7, 0, 0], W: BOLT_SIDE }], [8, { chest: [0, 2, -4], head: [0, 2, -18], legs: [-4, 7, 0, 0], W: BOLT_SIDE }]]),
  walk: crewWalk((s) => ({ hl: [1.4 + s * 1.6, 8.4, 19.8], W: { p: [3.4 - s, -8, 21], r: [0, -40, 4] } })),
  load: anim('Load: he lays the bolt in the channel and pushes it home', 10, false, [
    [0, { legs: [-4, 7, 0, 0], W: BOLT_SIDE }],
    [3, { chest: [0, 10, -10], head: [0, -6, 0], legs: [-14, 16, 8, 10], W: { p: [5.4, -3.6, 26.6], r: [0, -10, 30] }, hl: [5, 2.6, 26] }],
    [6, { root: [0.8, 0, -0.8], chest: [0, 22, 0], head: [0, -16, 0], legs: [-24, 30, 14, 20], W: { p: [8.4, 0.2, 24.4], r: [0, 0, 0] }, hl: [9.4, 1.6, 24.4] }],
    [8, { root: [0.8, 0, -0.8], chest: [0, 22, 0], head: [0, -16, 0], legs: [-24, 30, 14, 20], W: null, hr: [10, -0.6, 24.2], hl: [9.4, 1.6, 24.4] }],
    [9, { legs: [-4, 7, 0, 0], W: null, hr: HANG_R, hl: HANG_L }]]),
  loose: anim('Loose: he sights along the bolt and pulls the trigger', 12, false, [
    [0, { root: [0, 0, -1.2], chest: [0, 20, 0], head: [0, -20, 0], legs: [-22, 28, 12, 18], hl: [7.8, 2.4, 24.4], hr: [8, -1.6, 25.6] }],
    [3, { root: [0, 0, -1.2], chest: [0, 20, 0], head: [0, -20, 0], legs: [-22, 28, 12, 18], hl: [7.8, 2.4, 24.4], hr: [6, -1.6, 27] }],
    [5, { root: [-1, 0, -0.6], chest: [0, 4, 0], head: [0, -10, 0], legs: [-12, 16, 14, 14], hl: [5, 6, 25], hr: [4.4, -5, 26] }],
    [11, { legs: [-4, 7, 0, 0], W: BOLT_SIDE }]]),
  hurt: { ...anim('Hurt', 4, false, [[0, { legs: STANCE, W: BOLT_SIDE }], [1, { root: [-1, 0, -0.8], chest: [0, -9, 10], head: [0, -10, -8], legs: [-20, 26, 8, 16], W: BOLT_SIDE }], [3, { legs: STANCE, W: BOLT_SIDE }]]), fx: { 1: ['hit'] } },
  death: falling(BOLT_SIDE),
};

// ---------------------------------------------------------------- the template
const FRAMES = { idle: [64, 92, 32, 78], march: [96, 92, 48, 70], run: [96, 84, 48, 66], 'run-p': [104, 88, 52, 70], throw: [132, 104, 66, 80], stab: [104, 84, 52, 64], command: [80, 100, 40, 82], roof: [72, 80, 36, 64], 'roof-march': [72, 80, 36, 64], death: [104, 92, 52, 66] };
const template = { format: 'sprite-forge-voxel-template/1', id: 'ancient-infantry', title: 'Ancient infantry', text: 'A foot soldier of the ancient world: elbows and hands, with a shield, a weapon and a throwing weapon on bones of their own. The generator (tools/gen/ancient-units.mjs) places what he carries and reaches his hands to it. Animations: at ease and on guard, march, advance, run, throw, stab or slash, the shield wall, the testudo, hurt and death; officers have command.',
  frame: { w: 76, h: 80, ox: 38, oy: 62 }, frames: Object.fromEntries(Object.entries(FRAMES).map(([k, [w, h, ox, oy]]) => [k, { w, h, ox, oy }])), scale: 1, directions: 8, style: 'rendered', shadow: { rx: 7, ry: 3 },
  anchors: { dust: { bone: 'shinR', at: [1, -1.7, 0] } }, follow: [{ bone: 'cloak', gain: 7, max: 34, lag: 0.45, hang: 0.7 }], moving: { march: 1.1, run: 2.4 },
  speeds: { idle: 150, 'idle-s': 140, march: 55, 'march-s': 55, run: 38, 'run-p': 38, throw: 60, stab: 48, brace: 180, 'brace-march': 70, roof: 180, 'roof-march': 70, hurt: 90, death: 100, command: 110 },
  skeleton: { bones: BONES }, timelines: roman };

// ---------------------------------------------------------------- the units
const STYLE = { detail: 3, smooth: true, ao: true, edges: 'self', cast: true, exact: true };
const ROME = { skin: '#d8ac8c', clothA: '#a3242a', clothB: '#b8ab8e', metal: '#868d94', leather: '#6a4a30', accent: '#b98a3a', coat: '#d8ceb4', trim: '#5c1f3c' };
const GAUL = { skin: '#e2bb9e', clothA: '#2d5a4a', clothB: '#c0a860', metal: '#868d94', leather: '#66482e', accent: '#c09540', coat: '#b88a4a', trim: '#d6c9a4' };
const units = [
  ['roman-hastatus', 'Hastatus', roman, ROME, 'The first line of the legion: a red tunic with a square bronze heart-guard, a bronze Montefortino helmet with three tall feathers, a long red scutum, two pila and a short sword.', { shield: 'scutum-red', weapon: 'gladius', javelin: 'pilum', legs: 'bare-sandals', body: 'pectoral', arms: 'red-sleeves', head: 'roman', headgear: 'montefortino-feathers' }],
  ['roman-princeps', 'Princeps', roman, { ...ROME, trim: '#e4d9be' }, 'The second line, men in their prime: a mail shirt, a bronze helmet with a white horsehair tail, an ivory scutum with a red ring, two pila and a short sword.', { shield: 'scutum-ivory', weapon: 'gladius', javelin: 'pilum', legs: 'bare-sandals', body: 'mail', arms: 'mail-sleeves', head: 'roman', headgear: 'montefortino-tail' }],
  ['roman-velite', 'Velite', velite, { ...ROME, coat: '#8c8378', clothB: '#8a4638' }, 'The youngest and poorest men, who open the battle: a wolf skin over the head, a plain russet tunic, a light round shield and a handful of javelins.', { shield: 'parma', javelin: 'javelin', legs: 'bare-sandals', body: 'light-tunic', arms: 'pale-sleeves', head: 'roman', headgear: 'wolfskin' }],
  ['roman-centurion', 'Centurion', officer, { ...ROME, trim: '#b0262a' }, 'The centurion: a silvered helmet with the crest set across it, mail with his decorations, bronze greaves and a drawn sword.', { shield: 'scutum-princeps', weapon: 'gladius', legs: 'greaves', body: 'centurion', arms: 'mail-sleeves', head: 'roman', headgear: 'centurion' }],
  ['gaul-warrior-green', 'Gallic warrior, green check', gaul, GAUL, 'A warrior of the tribal levy: a green checked tunic, checked trousers, long hair and a moustache, a tall painted shield and a long sword.', { shield: 'gaul-spiral', weapon: 'longsword', legs: 'trousers-check', body: 'gaul-tunic', arms: 'check-sleeves', head: 'gaul' }],
  ['gaul-warrior-blue', 'Gallic warrior, blue check', gaul, { ...GAUL, clothA: '#2c4c82', clothB: '#a4472e', coat: '#8a4f28', trim: '#e0d2ac' }, 'A warrior of the tribal levy: a blue checked tunic and rust red trousers, red hair and a hexagonal shield.', { shield: 'gaul-bars', weapon: 'longsword', legs: 'trousers-check', body: 'gaul-tunic', arms: 'check-sleeves', head: 'gaul' }],
  ['gaul-gaesatus', 'Gaesatus', gaul, { ...GAUL, clothA: '#33405c', clothB: '#6f7d4c', coat: '#dcc68c', trim: '#b8412c' }, 'One of the gaesatae, spearmen for hire from beyond the Alps, who fought stripped to the waist: limed hair, a gold torc and a tall shield.', { shield: 'gaul-beasts', weapon: 'longsword', legs: 'trousers-check', body: 'bare', arms: 'bare', head: 'limed' }],
  ['gaul-javelin', 'Gallic javelin man', velite, { ...GAUL, clothA: '#4a5a2c', clothB: '#8d7b54', coat: '#7a4a24', trim: '#d6c9a4' }, 'A young warrior who fights in open order: a moss green checked tunic, dull trousers, a small round shield and a handful of javelins. Hunters\' sons, at home among trees.', { shield: 'parma', javelin: 'javelin', legs: 'trousers-check', body: 'gaul-tunic', arms: 'check-sleeves', head: 'gaul' }],
  ['gaul-chieftain', 'Chieftain', chief, { ...GAUL, clothA: '#3a2c5e', trim: '#2f6a50', coat: '#a5682e' }, 'A chieftain: a horned iron helmet, fine mail, a gold torc and a green checked cloak.', { shield: 'gaul-spiral', weapon: 'longsword', legs: 'trousers-check', body: 'gaul-mail', cloak: 'check', arms: 'check-sleeves', head: 'gaul', headgear: 'gallic-horns' }],
  ['roman-triarius', 'Triarius', triarius, { ...ROME, trim: '#1c1819' }, 'The third line, the veterans: a mail shirt, bronze greaves, a bronze helmet with a tall black horsehair crest, a big black scutum and the long thrusting spear. They wait kneeling behind their shields until the battle comes to them.', { shield: 'scutum-black', javelin: 'hasta-long', legs: 'greaves', body: 'mail', arms: 'mail-sleeves', head: 'veteran', headgear: 'montefortino-crest' }],
  ['roman-scorpio-windlass', 'Scorpio crewman, windlass', windlass, { ...ROME, clothB: '#9a8a6c' }, 'One of the scorpio\'s two crew: a plain tunic and sandals; he winds the windlass that draws the bow back.', { legs: 'bare-sandals', body: 'light-tunic', arms: 'pale-sleeves', head: 'cropped' }],
  ['roman-scorpio-loader', 'Scorpio crewman, loader', loader, { ...ROME, clothB: '#9a8a6c', trim: '#2a2426' }, 'The scorpio\'s second crewman, its layer: a bronze helmet, a plain tunic, the next bolt in his hand; he lays the bolt, aims and pulls the trigger.', { weapon: 'scorpio-bolt', legs: 'bare-sandals', body: 'light-tunic', arms: 'pale-sleeves', head: 'veteran', headgear: 'montefortino-tail' }],
  ['gaul-soldurius', 'Soldurius', gaul, { ...GAUL, clothA: '#5c2a26', clothB: '#c0a860', coat: '#8a6a3a', trim: '#e0d6b8' }, 'One of a chieftain\'s soldurii, sworn to live and die with him: fine mail over a dark red checked tunic, an iron helmet with a plume, a gold torc, a long oval shield with an iron boss and the long sword.', { shield: 'gaul-boss', weapon: 'longsword', legs: 'trousers-dark', body: 'gaul-mail', arms: 'check-sleeves', head: 'gaul', headgear: 'gallic-crest' }],
  ['gaul-spearman', 'Gallic spearman', gspear, { ...GAUL, clothA: '#4e5a2e', clothB: '#8a5a34', coat: '#6c4a2c', trim: '#7c3a2a' }, 'A Gallic spearman: a green checked tunic, checked trousers, a red-brown cloak, long hair, a plain oval shield and a long thrusting spear.', { shield: 'gaul-plain', javelin: 'gaul-spear', legs: 'trousers-check', body: 'gaul-tunic', cloak: 'check', arms: 'check-sleeves', head: 'gaul' }],
];
// ---------------------------------------------------------------- the Gallic round house (the Forge's building body)
const ring = (r, z0, z1, c, n, w) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + 0.2; return R(Math.cos(a) * r, Math.sin(a) * r, z0, Math.cos(a) * r, Math.sin(a) * r, z1, w, c); });
const thatch = (r0, z0, z1) => { const out = []; const n = 7; const at = (t) => r0 * (1 - t) + 0.9 * t; // laid in courses, each lapping over the one below
  for (let i = 0; i < n; i++) { const a = i / n; const b = (i + 1) / n; const za = z0 + (z1 - z0) * a; const zb = z0 + (z1 - z0) * b; out.push(F(0, 0, za, zb + 0.6, at(a) + 0.7, at(a) + 0.7, at(b) + 0.2, at(b) + 0.2, i % 2 ? '7' : '8')); out.push(F(0, 0, za, za + 0.7, at(a) + 0.75, at(a) + 0.75, at(a) + 0.7, at(a) + 0.7, '6')); }
  for (let i = 0; i < 34; i++) { const a = i * 2.39996; const t = (i % 11) / 11; const u = Math.min(1, t + 0.2); out.push(R(Math.cos(a) * (at(t) + 0.8), Math.sin(a) * (at(t) + 0.8), z0 + (z1 - z0) * t, Math.cos(a) * (at(u) + 0.7), Math.sin(a) * (at(u) + 0.7), z0 + (z1 - z0) * u, 0.3, i % 3 ? '6' : '9')); }
  return [...out, E(0, 0, z1, 1.6, 1.6, 2, '6'), R(-1.4, 0, z1 + 1.4, 1.4, 0, z1 - 0.6, 0.4, 'a')]; };
const roundHouse = { format: 'sprite-forge-voxel/2', licence: LICENCE, credits: CREDITS, id: 'antiquity-round-house', name: 'Gallic round house', template: 'building', pack: 'ww1-france',
  text: 'A round house of wattle and daub on a ring of posts under a tall cone of thatch, with a low doorway: whole, burning, falling in and burnt out.',
  parts: { walls: 'round', roof: 'cone', rubble: 'ash' }, mirror: true, anchors: { muzzle: { bone: 'base', at: [0, 0, 33], dir: [0, 0, 1] } }, shadow: { rx: 21, ry: 11 },
  ownParts: {
    walls: { round: part('Wattle and daub', 'A ring of posts woven with hazel and plastered with clay.', { base: [F(0, 0, 0, 10, 14.6, 14.6, 14.2, 14.2, '%'), ...ring(14.5, 0, 9.6, 'b', 18, 0.6), F(0, 0, 0, 1, 15, 15, 14.8, 14.8, '$'), B(11.5, -3.2, 0, 16.6, 3.2, 8.6, 'b', 0.4), B(14.8, -2.2, 0, 17, 2.2, 7.6, '~', 0.2), R(16.4, -3, 8.2, 16.4, 3, 8.2, 0.7, 'c')] }) },
    roof: { cone: part('Thatch cone', 'A tall cone of thatch laid in courses.', { roof: thatch(18.4, 8.4, 32) }) },
    rubble: { ash: part('Burnt timbers', 'Ash, fallen daub and charred rafters.', { rubble: [E(0, 0, -8, 14, 13, 4, '~'), E(-4, 3, -6.6, 7, 6, 2.6, '$'), E(5, -4, -7, 6, 5, 2.4, 'a'), ...[0.3, 1.5, 2.8, 4.1, 5.2].map((a) => R(Math.cos(a) * 12, Math.sin(a) * 12, -6, Math.cos(a + 2.4) * 5, Math.sin(a + 2.4) * 5, -2, 0.75, a > 3 ? 'a' : '~')), ...ring(13.6, -8, -3.4, '~', 11, 0.7)] }) },
  }, colours: { clothA: '#98783e', clothB: '#b49b78', leather: '#5c4530', accent: '#7a5a34' }, style: { ...STYLE, detail: 2 } };
const json = (p, o) => writeFile(join(repo, p), `${JSON.stringify(o)}\n`);
await json('forge/voxel/templates/ancient-infantry.json', template);
await json('forge/voxel/parts/ancient-infantry.json', { format: 'sprite-forge-voxel-parts/1', template: 'ancient-infantry', slots: ['shield', 'weapon', 'javelin', 'legs', 'body', 'cloak', 'arms', 'head', 'headgear'], parts: LIB });
for (const [id, name, drill, colours, text, parts] of units) {
  await json(`forge/voxel/models/antiquity-${id}.json`, { format: 'sprite-forge-voxel/2', licence: LICENCE, credits: CREDITS, id: `antiquity-${id}`, name, template: 'ancient-infantry', pack: 'ww1-france', text, parts, colours, ...(drill === roman ? {} : { timelines: drill }), anims: Object.keys(drill), style: STYLE });
}
// ---------------------------------------------------------------- round 1: horse and the scorpio
// The horsemen ride the Napoleonic cavalry body (tools/gen/forge-voxel, template line-cavalry): its rider is this foot
// soldier moved up onto the horse, so his gear is the foot gear above, shifted. Each model carries its own rider parts
// (ownParts), so the Napoleonic library is left alone. The spear rides the lance bone: upright at the walk, levelled
// for the charge (the lance couch) and thrust (the lance thrust); the sword is the Napoleonic straight sword.
const CAV = [-2.4, 0, 20.2];
const shiftShape = (s, [dx, dy, dz]) => {
  const o = { ...s };
  if (s.cut) o.cut = shiftShape(s.cut, [dx, dy, dz]);
  if (s.and) o.and = s.and.map((x) => shiftShape(x, [dx, dy, dz]));
  for (const k of ['ell', 'at']) if (s[k]) o[k] = s[k].map((v, i) => (i < 3 ? r3(v + [dx, dy, dz][i]) : v));
  for (const k of ['rod', 'rbox', 'box']) if (s[k]) o[k] = s[k].map((v, i) => r3(v + [dx, dy, dz][i % 3]));
  if (s.frustum) o.frustum = s.frustum.map((v, i) => (i === 0 ? r3(v + dx) : i === 1 ? r3(v + dy) : i < 4 ? r3(v + dz) : v));
  if (s.clip) o.clip = Object.fromEntries(Object.entries(s.clip).map(([a, [lo, hi]]) => { const d = { x: dx, y: dy, z: dz }[a]; return [a, [r3(lo + d), r3(hi + d)]]; }));
  return o; };
const shifted = (p, d = CAV) => ({ ...p, pieces: p.pieces.map((pc) => ({ ...pc, shapes: pc.shapes.map((s) => shiftShape(s, d)) })) });
const sheathless = (p) => ({ ...p, pieces: p.pieces.map((pc) => ({ ...pc, shapes: pc.shapes.filter((s) => !scabbard.includes(s) && !longScabbard.includes(s)) })) });
// the horseman's spear on the lance bone: like the lance, its point down at rest (the poses turn it)
const cavSpear = (blade) => part('Cavalry spear', 'A horseman\'s thrusting spear with a butt spike.', { lanceH: [R(-1.5, -5.9, 50, -1.5, -5.9, 17, 0.36, 'd'), R(-1.5, -5.9, 17, -1.5, -5.9, 12.8, blade, '?'), R(-1.5, -5.9, 13, -1.5, -5.9, 11.6, 0.26, '^'), R(-1.5, -5.9, 50.6, -1.5, -5.9, 49.6, 0.42, '=')] });
// a shield strapped on the left forearm, facing out
const armShield = (ry, rz, field, mark, rim, boss) => { const out = []; const step = 0.34;
  for (let z = -rz; z <= rz + 1e-6; z += step) { const w = rz > ry ? ry * Math.sqrt(Math.max(0, 1 - (z / rz) ** 2)) : Math.sqrt(Math.max(0, ry * ry - z * z)); if (w < 0.3) continue;
    for (let x = -w; x <= w + 1e-6; x += step) { const e = Math.hypot(x / ry, z / rz); const c = e > 0.88 ? rim : mark(x, z) ? 'r' : field; out.push({ at: [r3(-1.9 + x), 8.6, r3(41.2 + z)], c }); } }
  return [...out.map((s) => ({ ell: [s.at[0], s.at[1], s.at[2], 0.24, 0.42, 0.24], c: s.c })), E(-1.9, 9.1, 41.2, 1.1, 0.6, 1.1, boss), E(-1.9, 7.9, 41.2, ry * 0.9, 0.35, rz * 0.9, 'c')]; };
const cavTl = JSON.parse(await readFile(join(repo, 'forge/voxel/templates/line-cavalry.json'), 'utf8'));
const UPRIGHT = [180, 0, 0, 0, 0, 0, 1, 1, 1];
const withSpear = (t, pose) => ({ ...t, keys: t.keys.map((k) => ({ ...k, bones: { ...(k.bones || {}), lanceH: pose } })) });
// the gallop draws the sword; a spearman keeps his spear upright, his right arm as at the trot and the sword in its sheath
const spearArm = (t) => { const k0 = cavTl.timelines.trot.keys[0].bones; return { ...t, keys: t.keys.map((k) => { const b = { ...(k.bones || {}), lanceH: UPRIGHT, blade: [0, 0, 0, 0, 0, 0, 0, 0, 0] }; for (const n of ['armR', 'foreR', 'handR']) { if (k0[n]) b[n] = k0[n]; else delete b[n]; } return { ...k, bones: b }; }) }; };
const horseTl = {
  idle: withSpear(cavTl.timelines.idle, UPRIGHT), trot: withSpear(cavTl.timelines.trot, UPRIGHT), gallop: spearArm(cavTl.timelines.gallop),
  charge: { ...cavTl.timelines['lance-couch'], name: 'Charge: the spear levelled under the arm' },
  'sword-slash': cavTl.timelines['sword-slash'], 'spear-thrust': { ...cavTl.timelines['lance-thrust'], name: 'Spear thrust' },
  hurt: withSpear(cavTl.timelines.hurt, UPRIGHT), death: cavTl.timelines.death, 'death-fall': cavTl.timelines['death-fall'] };
const horseFrames = { charge: cavTl.frames['lance-couch'], 'spear-thrust': cavTl.frames['lance-thrust'], idle: { w: 150, h: 148, ox: 75, oy: 116 }, trot: { w: 150, h: 148, ox: 75, oy: 116 }, gallop: { w: 150, h: 148, ox: 75, oy: 116 }, hurt: { w: 150, h: 148, ox: 75, oy: 116 }, death: { w: 164, h: 148, ox: 82, oy: 116 }, 'death-fall': { w: 164, h: 148, ox: 82, oy: 116 } };
const horseSpeeds = { charge: cavTl.speeds['lance-couch'], 'spear-thrust': cavTl.speeds['lance-thrust'] };
const rider = (slot, p) => [slot, shifted(p)];
const horsemen = [
  ['roman-eques', 'Eques', { ...ROME, leather: ['#0e0b09', '#1a1410', '#2e2218', '#4e3220', '#664430'] }, 'A Roman horseman of the equites: a bronze helmet with a horsehair tail, a red tunic under a bronze heart-guard, a round shield on his arm, a thrusting spear and a sword, on a dark bay.',
    { 'horse-legs': 'bay', 'horse-body': 'bay', 'horse-tail': 'bay', 'horse-head': 'bay', tack: 'shabraque', sword: 'heavy-sword' },
    Object.fromEntries([rider('legs', LIB.legs['bare-sandals']), rider('body', sheathless(LIB.body.pectoral)), rider('arms', LIB.arms['red-sleeves']), rider('head', LIB.head.roman), rider('headgear', LIB.headgear['montefortino-tail'])]),
    part('Round shield', 'The horseman\'s round shield of hide on a wooden frame.', { foreL: armShield(4.3, 4.3, '7', (x, z) => Math.abs(Math.hypot(x, z) - 2.6) < 0.4, 'g', 'g') }), cavSpear(0.6)],
  ['gaul-noble-horse', 'Gallic noble horseman', { ...GAUL, clothA: '#5c2a26', clothB: '#c0a860', coat: '#8a6a3a', trim: '#e0d6b8', leather: ['#0e0d0d', '#1c1a1b', '#2e2a28', '#8e897e', '#aaa597'] }, 'A Gallic noble on a good grey horse: an iron helmet with a plume, fine mail over a checked tunic, a gold torc, an oval shield, a spear and a long sword, on a sheepskin.',
    { 'horse-legs': 'bay', 'horse-body': 'heavy-bay', 'horse-tail': 'bay', 'horse-head': 'bay', tack: 'shabraque-sheepskin', sword: 'heavy-sword' },
    Object.fromEntries([rider('legs', LIB.legs['trousers-dark']), rider('body', sheathless(LIB.body['gaul-mail'])), rider('arms', LIB.arms['check-sleeves']), rider('head', { ...LIB.head.gaul }), rider('headgear', LIB.headgear['gallic-crest'])]),
    part('Oval shield', 'A long oval Gallic shield, flat, with a painted ring.', { foreL: armShield(3.6, 6.6, '%', (x, z) => Math.abs(Math.hypot(x, z * 0.55) - 2.2) < 0.38, 'b', '=') }), cavSpear(0.78)],
];
for (const [id, name, colours, text, lib, rparts, shieldPart, spear] of horsemen) {
  const own = { ...Object.fromEntries(Object.entries(rparts).map(([slot, p]) => [slot, { [`${id}-${slot}`]: p }])), kit: { [`${id}-shield`]: shieldPart }, hand: { [`${id}-spear`]: spear } };
  const parts = { ...lib, ...Object.fromEntries(Object.keys(rparts).map((slot) => [slot, `${id}-${slot}`])), kit: `${id}-shield`, hand: `${id}-spear` };
  await json(`forge/voxel/models/antiquity-${id}.json`, { format: 'sprite-forge-voxel/2', licence: LICENCE, credits: CREDITS, id: `antiquity-${id}`, name, template: 'line-cavalry', pack: 'ww1-france', text,
    parts, ownParts: own, colours, timelines: horseTl, frames: horseFrames, speeds: horseSpeeds, anims: Object.keys(horseTl), style: STYLE });
}

// ---- the scorpio: a bolt-thrower on a tripod (the Forge's field-gun body). The stand is the trail, the machine the barrel,
// and the model adds bones for the two bow arms, the claw that holds the string and the bolt.
const scorpioParts = part('Scorpio', 'A bolt-thrower on a tripod: a long wooden stock with a windlass at the back, two twisted sinew springs in an iron-plated frame, a small front shield, two bow arms and a heavy bolt.', {
  trail: [R(0, 0, 25.6, -10, -7.4, 0, 0.6, 'c'), R(0, 0, 25.6, -10, 7.4, 0, 0.6, 'c'), R(0, 0, 25.6, 11, 0, 0, 0.6, 'c'), ...[[-10, -7.4], [-10, 7.4], [11, 0]].map(([x, y]) => E(x, y, 0.5, 0.8, 0.8, 0.6, '=')),
    R(0, 0, 13, 0, 0, 26.6, 0.8, 'b'), E(0, 0, 26.4, 1.5, 1.5, 0.8, '='), R(-6, -4.4, 8, 6.6, 0, 8, 0.3, 'b'), R(-6, 4.4, 8, 6.6, 0, 8, 0.3, 'b')],
  barrel: [B(-15.5, -1.3, 27.6, 17, 1.3, 29.2, 'c', 0.3), B(-14.5, -0.45, 29.1, 16, 0.45, 29.6, 'a', 0.1),
    B(6.4, -6.4, 33.6, 10.6, 6.4, 35.2, 'b', 0.3), B(6.4, -6.4, 23.6, 10.6, 6.4, 25.2, 'b', 0.3),
    ...both((s) => [B(6.8, Y(s, 5.4) - 0.5, 24.6, 10.2, Y(s, 5.4) + 0.5, 34.2, 'b', 0.25), B(6.8, Y(s, 1.3) - 0.5, 24.6, 10.2, Y(s, 1.3) + 0.5, 34.2, 'b', 0.25),
      R(8.5, Y(s, 3.9), 24.2, 8.5, Y(s, 3.9), 34.8, 1.2, '%'), ...[26.4, 28.8, 31.2, 33.6].map((z) => R(8.5, Y(s, 3.9), z, 8.5, Y(s, 3.9), z + 0.4, 1.32, '$')),
      E(8.5, Y(s, 3.9), 35.6, 1.5, 1.5, 0.5, '='), E(8.5, Y(s, 3.9), 23.2, 1.5, 1.5, 0.5, '='), B(10.4, Y(s, 6.4) - 0.3, 23.6, 10.8, Y(s, 6.4) + 0.3, 35.2, '=', 0.1)]),
    B(10.9, -3.6, 26.4, 11.4, 4.6, 33.2, 'c', 0.2), B(11.1, -3.8, 32.6, 11.6, 4.8, 33.4, '=', 0.1), B(11.1, -3.8, 26.2, 11.6, 4.8, 27, '=', 0.1), { cut: E(11.2, 0.5, 30.4, 1, 0.9, 0.9) },
    R(-14.6, -3.6, 28.4, -14.6, 4.6, 28.4, 0.62, 'b'), ...both((s) => [R(-14.6, Y(s, 4.2), 28.4, -14.6, Y(s, 4.2), 25.4, 0.32, 'b'), R(-14.6, Y(s, 4.2), 25.4, -14.6, Y(s, 5.2), 25.4, 0.3, 'c')]),
    R(-9.4, 0.5, 29.8, -10.8, 0.5, 31.8, 0.24, '='), E(-14.6, 0.5, 28.4, 1.2, 1.2, 1.2, '=')],
  armL2: [R(8.5, 5.8, 30, 4.2, 13.2, 30, 0.58, 'c'), R(8.5, 5.8, 30, 8.5, 5.8, 30, 0.8, '='), E(4.2, 13.2, 30, 0.5, 0.5, 0.5, '=')],
  armR2: [R(8.5, -4.8, 30, 4.2, -12.2, 30, 0.58, 'c'), R(8.5, -4.8, 30, 8.5, -4.8, 30, 0.8, '='), E(4.2, -12.2, 30, 0.5, 0.5, 0.5, '=')],
  claw: [B(-9.2, -0.4, 29.4, -7.2, 1.4, 30.8, '=', 0.2), R(-8, 0.5, 30.2, 4.2, 13, 30, 0.14, 'k'), R(-8, 0.5, 30.2, 4.2, -12, 30, 0.14, 'k')],
  bolt: [R(-7.4, 0.5, 30.6, 13, 0.5, 30.6, 0.3, 'd'), R(13, 0.5, 30.6, 15.4, 0.5, 30.6, 0.4, '?'), R(15.2, 0.5, 30.6, 16.4, 0.5, 30.6, 0.22, '^'), B(-7.4, -0.3, 30.4, -5.4, 1.3, 30.8, 'k', 0.05), B(-7.4, 0.3, 29.8, -5.4, 0.7, 31.4, 'k', 0.05)],
});
const SCB = [{ id: 'armL2', parent: 'barrel', joint: [8.5, 5.8, 30] }, { id: 'armR2', parent: 'barrel', joint: [8.5, -4.8, 30] }, { id: 'claw', parent: 'barrel', joint: [-8, 0.5, 30.2] }, { id: 'bolt', parent: 'barrel', joint: [-8, 0.5, 30.6] }];
const SC0 = { trail: [0, 0, 0, 0, 0, 0], barrel: [0, 0, 0, 0, 0, 0], armL2: [0, 0, 0, 0, 0, 0], armR2: [0, 0, 0, 0, 0, 0], claw: [0, 0, 0, 0, 0, 0], bolt: [0, 0, 0, 0, 0, 0, 1, 1, 1] };
const sk = (b = {}, root) => ({ ...(root ? { root } : {}), bones: { ...SC0, ...b } });
const LOOSED = { armL2: [0, 0, -52, 0, 0, 0], armR2: [0, 0, 52, 0, 0, 0], claw: [0, 0, 0, 12, 0, 0], bolt: [0, 0, 0, 0, 0, 0, 0, 0, 0] };
const scorpioTl = {
  idle: { name: 'Loaded and laid, the bolt in the channel', frames: 4, loop: true, keys: [sk(), sk({ barrel: [0, 0, 1.2, 0, 0, 0] }), sk(), sk({ barrel: [0, 0, -1.2, 0, 0, 0] })] },
  walk: { name: 'Moved: dragged along on its tripod, rocking', frames: 8, loop: true, keys: [sk(), sk({ trail: [3, 0, 0, 0, 0, 0] }, [0, 0, 0.6]), sk(), sk({ trail: [-3, 0, 0, 0, 0, 0] }, [0, 0, 0.6])] },
  loose: { name: 'Loose: the trigger, the arms snap forward, the bolt is gone and the frame jumps', frames: 12, loop: false, at: [0, 1, 2, 3, 5, 8, 11], eased: false,
    keys: [sk(), sk({ claw: [0, 0, 0, -0.4, 0, 0] }), sk({ ...LOOSED, bolt: [0, 0, 0, 14, 0, 0, 1, 1, 1] }), sk({ ...LOOSED, barrel: [0, -3, 0, -0.6, 0, 0], trail: [0, -1.4, 0, 0, 0, 0] }), sk({ ...LOOSED, barrel: [0, 1, 0, 0, 0, 0] }), sk(LOOSED), sk(LOOSED)] },
  hurt: { name: 'Hurt: struck, it shudders', frames: 4, loop: false, keys: [sk(), sk({ trail: [3, 2, 0, 0, 0, 0] }), sk()], fx: { 1: ['hit'] } },
  death: { name: 'Death: the stand is smashed, the machine falls on its side', frames: 10, loop: false, at: [0, 1, 3, 5, 7, 9],
    keys: [sk(), sk({ trail: [4, 2, 0, 0, 0, 0] }), sk({ trail: [18, 4, 0, 0, 0, 0], barrel: [8, 6, 0, 0, 0, 0] }, [0, 0, -2]), sk({ ...LOOSED, trail: [48, 6, 0, 0, 0, 0], barrel: [20, 10, 0, 0, 0, 0] }, [0, 1.4, -6]),
      sk({ ...LOOSED, trail: [78, 4, 0, 0, 0, 0], barrel: [10, 12, 0, 0, 0, 0] }, [0, 3, -10.6]), sk({ ...LOOSED, trail: [84, 4, 0, 0, 0, 0], barrel: [6, 12, 0, 0, 0, 0] }, [0, 3.4, -11.6])], fx: { 1: ['hit'] } },
};
await json('forge/voxel/models/antiquity-roman-scorpio.json', { format: 'sprite-forge-voxel/2', licence: LICENCE, credits: CREDITS, id: 'antiquity-roman-scorpio', name: 'Scorpio',
  template: 'field-gun', pack: 'ww1-france', text: 'The legion\'s bolt-thrower: a scorpio on a tripod, its two sinew springs wound tight, a heavy bolt laid in the channel. Idle, moved, loose and smashed.',
  parts: { gun: 'scorpio' }, ownParts: { gun: { scorpio: scorpioParts } }, joints: { barrel: [0, 0.5, 29] }, bones: SCB, timelines: scorpioTl, anims: Object.keys(scorpioTl),
  frames: { idle: { w: 96, h: 76, ox: 48, oy: 54 }, walk: { w: 96, h: 76, ox: 48, oy: 54 }, loose: { w: 128, h: 80, ox: 60, oy: 56 }, hurt: { w: 96, h: 76, ox: 48, oy: 54 }, death: { w: 120, h: 80, ox: 60, oy: 56 } },
  speeds: { idle: 200, walk: 100, loose: 90, hurt: 90, death: 110 }, colours: { ...ROME, leather: '#7a5a38' }, style: STYLE });

await json('forge/voxel/models/antiquity-round-house.json', roundHouse);
console.log(`${units.length} units written`);
