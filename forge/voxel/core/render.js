// Sprite Forge 3D (voxel) mode: the renderer.
//
// Turns a posed voxel model into one isometric pixel-art frame, in palette letters:
//   1. pose the skeleton, then turn the whole model to face one of 8 directions;
//   2. draw every visible cube face with a depth buffer, at a few samples per pixel;
//   3. light each face from the top left by stepping along its colour's palette ramp
//      (so every pixel is already a palette colour: nothing to snap afterwards);
//   4. shrink to the final pixels (the most common letter wins), then add the dark outline
//      round the figure, lines where a near part crosses a far one, and a soft ground shadow;
//   5. draw the frame's effects on top (muzzle flash, smoke, dust, a hit flash), from named
//      anchor points on the bones, hidden where the body is in front of them.
// The output is the same every time for the same model and pose, in Node and in the browser.

import { FACES } from './shapes.js';
import { boneTransforms, mul, apply, turn, rotZ } from './skeleton.js';

import { DIR_NAMES_8, dirNames } from './sheet.js';

/** Directions by default (16 is an option per template or per render). */
export const DIRECTIONS = 8;
/** Direction names, clockwise on screen from facing right. */
export const DIR_NAMES = DIR_NAMES_8;
export { dirNames };

const PITCH = 30; // camera tilt: a 2:1 isometric ground
/** The camera tilt for a side view: low, so the figure is seen from the side with a sliver of the tops showing. */
export const SIDE_PITCH = 12;
// Light comes from the top left of the screen and a little in front, the same as the side-view Forge.
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const LIGHT0 = norm([-0.5, -0.5, 0.72]);

/**
 * Ramps from palette roles: { letter: { ramp, i } }, so a lit face can step lighter or darker
 * within its own colour. roles: { id: { letters: 'dark..light' } }; min: lowest step per role (skin stops at its base: the skin ramp's darks run red).
 */
export function rampsOf(roles, { min = { skin: 2 } } = {}) {
  const out = {};
  for (const [id, r] of Object.entries(roles)) [...r.letters].forEach((ch, i) => { out[ch] = { ramp: r.letters, i, min: min[id] || 0, metal: id === 'metal' }; });
  return out;
}

function shade(ch, ramps, b, lift = 0, strong = false) {
  const r = ramps[ch];
  if (!r) return ch; // ink, effects and other fixed letters keep their colour
  // Strong light (the rendered look): all five steps of the ramp, from deep shade on the side away
  // from the light to a highlight where a surface faces it squarely (metal sooner: it glints).
  const step = lift || (strong
    ? (b > (r.metal ? 0.7 : 0.8) ? 2 : b > 0.42 ? 1 : b > 0 ? 0 : b > -0.4 ? -1 : -2)
    : (b > 0.45 ? 1 : b > -0.15 ? 0 : b > -0.6 ? -1 : -2));
  return r.ramp[Math.max(r.min, Math.min(r.ramp.length - 1, r.i + step))];
}

/**
 * Render one frame. compiled: from compile(); skeleton; ramps: from rampsOf();
 * opts: { dir (0 to dirs - 1), dirs (8 or 16), frame: { w, h, ox, oy } (ox, oy = the ground point
 * under the feet), scale (pixels per voxel, default 1), samples (per pixel side, default 4),
 * edges (inner lines), shadow: { rx, ry } or false, outline letter, anchors: { name: { bone, at, dir } } }.
 * The pose may carry fx: ['flash', 'spark', 'smoke:0', 'puffs:0' to 'puffs:7' (powder smoke; 'puffs*3' for a cannon), 'dust:1', 'hit'] ('spark' is a small, suppressed flash; 'blast' a shotgun's tongue of flame).
 * Returns { w, h, rows: [string], clipped }.
 */
export function renderFrame(compiled, skeleton, ramps, pose, opts = {}) {
  const { dir = 0, dirs = DIRECTIONS, frame = { w: 56, h: 60, ox: 28, oy: 52 }, scale = 1, samples: S = 4, edges = 2.6, shadow = { rx: 8, ry: 3 }, outline = 'K', anchors = {}, stretch = null, water = false, sink = false, pitch = PITCH, edgeStyle = 'ink', castShadow = false, yaw = 0, light = null, rim = null } = opts;
  // light: [x, y, z] towards the light, for a piece that wants it lower and more from the left (scenery).
  const LIGHT = light ? norm(light) : LIGHT0;
  // The camera: tilted down by pitch degrees (30 for the isometric view), looking along +y.
  const SIN = Math.sin((pitch * Math.PI) / 180); const COS = Math.cos((pitch * Math.PI) / 180);
  const VIEW = [0, -COS, SIN]; // towards the camera
  // stretch [sx, sy, sz]: a whole body made broader, deeper or shorter (dwarves, giants) after posing.
  const st = stretch ? (P) => [P[0] * stretch[0], P[1] * stretch[1], P[2] * stretch[2]] : (P) => P;
  const fx = pose.fx || [];
  const W = frame.w * S; const H = frame.h * S;
  const letters = new Array(W * H).fill(null); const depth = new Float32Array(W * H).fill(-Infinity);
  // rim: which samples belong to the chosen bones, so their outline can be drawn firmer.
  const rimBones = rim && rim.bones ? new Set(rim.bones) : null; const tags = rimBones ? new Uint8Array(W * H) : null;
  const bones = boneTransforms(skeleton, pose);
  const heading = rotZ(-dir * (360 / dirs) - yaw); // yaw: a set turn (a piece seen only from the south east)
  const total = {}; for (const [id, m] of Object.entries(bones)) total[id] = mul(heading, m);
  const px = (P) => [(frame.ox + P[0] * scale) * S, (frame.oy - (P[2] * COS + P[1] * SIN) * scale) * S];
  let clipped = 0;
  // In water (sea monsters, boats) the surface is z = 0: voxels below it are hidden, and the
  // voxels that cross it leave foam where they break the surface.
  const foam = [];
  const vs = 1 / (compiled.detail || 1); // finer voxels: each is 1/detail of a model unit
  const casters = []; // voxel centres, for a shadow cast on the ground
  // A building going up: a bone named 'build' (with no parts) sets how high the walls have risen.
  // Moved down by d voxels, everything higher than 100 - d is hidden (at rest nothing is).
  const builtTo = total.build ? 100 + total.build[11] : Infinity;
  // A bone scaled to nothing (a portal not yet open) is not drawn; a scaled bone's normals are made whole again.
  const size = {}; for (const [id, m] of Object.entries(bones)) size[id] = Math.min(Math.hypot(m[0], m[4], m[8]), Math.hypot(m[1], m[5], m[9]), Math.hypot(m[2], m[6], m[10]));
  // Gates (bones named 'gate' and 'gate2', with no parts): everything behind the plane across x at the
  // gate's joint (gate) or beyond it (gate2) is hidden, except bones whose names begin with 'fx' (the
  // portal itself): a ship sailing out of a portal, or into one. At rest the joints sit far away.
  const gate = bones.gate ? apply(bones.gate, skeleton.bones.find((b) => b.id === 'gate').joint)[0] : -Infinity;
  const gate2 = bones.gate2 ? apply(bones.gate2, skeleton.bones.find((b) => b.id === 'gate2').joint)[0] : Infinity;
  const gated = gate > -Infinity || gate2 < Infinity;
  for (const v of compiled.voxels) {
    const m = total[v.bone];
    const tag = rimBones && rimBones.has(v.bone) ? 1 : 0;
    if (!m) continue; // a part on a bone this unit does not have (free arms on a plain soldier) is not drawn
    if (size[v.bone] < 0.04) continue;
    if (gated && !v.bone.startsWith('fx')) { const gx = apply(bones[v.bone], [(v.x + 0.5) * vs, (v.y + 0.5) * vs, (v.z + 0.5) * vs])[0]; if (gx < gate || gx > gate2) continue; }
    const sc = size[v.bone] < 0.999 || size[v.bone] > 1.001;
    if (castShadow) { const c = st(apply(m, [(v.x + 0.5) * vs, (v.y + 0.5) * vs, (v.z + 0.5) * vs])); if (c[2] > -0.5) casters.push(c); }
    if (builtTo < Infinity && st(apply(m, [(v.x + 0.5) * vs, (v.y + 0.5) * vs, (v.z + 0.5) * vs]))[2] > builtTo) continue;
    if (water || sink) {
      // Below the surface: hidden (a sea creature, a building rising as it is built or sinking into ruin).
      const c = st(apply(m, [(v.x + 0.5) * vs, (v.y + 0.5) * vs, (v.z + 0.5) * vs]));
      if (c[2] < 0) { if (water && c[2] > -1.2) foam.push(c); continue; }
    }
    for (const fi of v.faces) {
      const f = FACES[fi];
      let n = turn(m, f.n); if (sc) { const l = Math.hypot(...n) || 1; n = n.map((q) => q / l); }
      if (n[0] * VIEW[0] + n[1] * VIEW[1] + n[2] * VIEW[2] <= 1e-6) continue;
      const corners = f.q.map(([a, b, c]) => st(apply(m, [(v.x + a) * vs, (v.y + b) * vs, (v.z + c) * vs])));
      if (corners.every((c) => c[2] < -0.25)) continue; // below the ground (a body lying down)
      const pts = corners.map(px);
      const mid = corners.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]);
      const near = -mid[1] * COS + mid[2] * SIN;
      // Classic: lit by the cube face. Smooth: mostly by the shape's own normal, so round things shade round.
      let b = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
      if (v.n) { let sn = turn(m, v.n); if (sc) { const l = Math.hypot(...sn) || 1; sn = sn.map((q) => q / l); } b = 0.7 * (sn[0] * LIGHT[0] + sn[1] * LIGHT[1] + sn[2] * LIGHT[2]) + 0.3 * b; }
      let ch = shade(v.c, ramps, b, 0, !!v.n);
      if (v.ao > 0.3) ch = shade(ch, ramps, 0, v.ao > 0.55 ? -2 : -1); // a crease: darker
      clipped += fillQuad(pts, near, ch, letters, depth, W, H, tags, tag);
    }
  }
  // Shrink: the most common letter among a pixel's samples, if enough of the pixel is covered.
  const w = frame.w; const h = frame.h;
  const out = new Array(w * h).fill('.'); const od = new Float32Array(w * h).fill(-Infinity);
  const rimAt = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const count = new Map(); let filled = 0; const best = new Map();
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const i = (y * S + sy) * W + x * S + sx; const ch = letters[i];
      if (ch === null) continue;
      filled++; count.set(ch, (count.get(ch) || 0) + 1); best.set(ch, Math.max(best.get(ch) ?? -Infinity, depth[i]));
    }
    if (filled < S * S * 0.4) continue;
    let pick = null; let n = -1;
    for (const [ch, c] of count) if (c > n || (c === n && best.get(ch) > best.get(pick))) { pick = ch; n = c; }
    out[y * w + x] = pick; od[y * w + x] = best.get(pick);
    if (tags) { let t = 0; for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) t += tags[(y * S + sy) * W + x * S + sx]; if (t * 2 >= filled) rimAt.add(y * w + x); }
  }
  // A hit flash: the whole figure two steps lighter for one frame (no blood).
  if (fx.includes('hit')) for (let i = 0; i < out.length; i++) if (out[i] !== '.') out[i] = shade(out[i], ramps, 0, 2);
  // Lines where a nearer part crosses a farther one (an arm across the body, the rifle).
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && out[y * w + x] !== '.';
  const result = out.slice();
  // Edge styles: 'ink' (a dark outline, the Forge's look), 'self' (each edge a darker step of its
  // own colour, as pre-rendered RTS sprites had) or 'none'.
  const darker = (ch, k) => { const r = ramps[ch]; return r ? r.ramp[Math.max(r.min, r.i - k)] : outline; };
  if (edges && edgeStyle !== 'none') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (solid(x + dx, y + dy) && od[(y + dy) * w + x + dx] - od[y * w + x] > edges) { result[y * w + x] = edgeStyle === 'self' ? darker(out[y * w + x], 1) : outline; break; }
      }
    }
  }
  // Outline round the figure, then the ground shadow underneath everything.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (solid(x, y)) continue;
    if (edgeStyle === 'none') continue;
    const by = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => solid(x + dx, y + dy));
    if (by) result[y * w + x] = edgeStyle === 'self' ? darker(out[(y + by[1]) * w + x + by[0]], 2) : outline;
  }
  // A firmer line round the rim bones: their own edge pixels a step darker where they meet empty
  // space or something behind them, and the outline outside them darker still.
  if (rimAt.size && edgeStyle !== 'none') {
    const inner = rim.inner ?? 1; const outer = rim.outer ?? 1;
    const step = (ch, k) => { const r = ramps[ch]; return r ? r.ramp[Math.max(0, r.i - k)] : ch; };
    const was = result.slice();
    for (const i of rimAt) {
      const x = i % w; const y = (i - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const j = Y * w + X;
        if (out[j] === '.') { if (outer && was[j] !== '.') result[j] = step(was[j], outer); continue; }
        if (!rimAt.has(j) && od[j] < od[i] - 0.5 && inner) { result[i] = step(was[i], inner); }
      }
    }
  }
  if (shadow && castShadow && casters.length) {
    // A real shadow: every voxel dropped to the ground along the light (from the top left, high
    // up), so the shadow has the unit's own outline. Heights over 14 count as 14, so a flyer's
    // shadow stays under it.
    const k = 0.45 / LIGHT[2];
    const mark = new Uint8Array(w * h); const r = Math.max(0.5, vs * scale * 0.75);
    for (const c of casters) {
      const hgt = Math.min(Math.max(0, c[2]), 14);
      const [sx, sy] = px([c[0] - LIGHT[0] * hgt * k, c[1] - LIGHT[1] * hgt * k, 0]);
      const cx = sx / S; const cy = sy / S;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x >= 0 && y >= 0 && x < w && y < h) mark[y * w + x] = 1;
    }
    for (let i = 0; i < w * h; i++) if (mark[i] && result[i] === '.') result[i] = 's';
  } else if (shadow && !(castShadow && !casters.length)) { // a cast shadow with nothing left to cast (a ship gone through its portal) is no shadow
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ex = (x + 0.5 - frame.ox) / shadow.rx; const ey = (y + 0.5 - frame.oy) / (pitch === PITCH ? shadow.ry : Math.max(0.8, shadow.ry * SIN * 2));
      if (ex * ex + ey * ey <= 1 && result[y * w + x] === '.') result[y * w + x] = 's';
    }
  }
  // Foam round the waterline: a ring of white and pale blue where the body breaks the surface.
  if (water) {
    for (const c of foam) {
      const [sx, sy] = px([c[0], c[1], 0]); const fx0 = sx / S; const fy0 = sy / S;
      for (const [dx, dy, ch] of FOAM) { const x = Math.floor(fx0 + dx); const y = Math.floor(fy0 + dy); if (x >= 0 && y >= 0 && x < w && y < h && (result[y * w + x] === '.' || result[y * w + x] === 's')) result[y * w + x] = ch; }
    }
  }
  // Effects from anchor points, drawn over the figure unless the body is nearer.
  const where = (name, ground = false) => {
    const a = anchors[name]; if (!a || !total[a.bone]) return null;
    const P = st(apply(total[a.bone], a.at)); if (ground) P[2] = 0;
    const [sx, sy] = px(P);
    let d = [1, 0];
    if (a.dir) { const Q = st(apply(total[a.bone], [a.at[0] + a.dir[0], a.at[1] + a.dir[1], a.at[2] + a.dir[2]])); const [qx, qy] = px(Q); const l = Math.hypot(qx - sx, qy - sy) || 1; d = [(qx - sx) / l, (qy - sy) / l]; }
    return { x: sx / S, y: sy / S, near: -P[1] * COS + P[2] * SIN, d };
  };
  const put = (x, y, ch, near) => {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    if (result[i] !== '.' && result[i] !== 's' && od[i] > near + 1.5) return; // behind the body
    result[i] = ch;
  };
  for (const e of fx) {
    // name@anchor:k draws the effect at another anchor (a second chimney, a second brazier).
    const [full, step = '0'] = e.split(':'); const k = Number(step); const [named, at = null] = full.split('@');
    const [name, times = '1'] = named.split('*'); const big = Number(times) || 1;
    const own = { smoke: 'muzzle', puffs: 'muzzle', fire: 'flame', frost: 'frost', dust: 'dust', flash: 'muzzle', spark: 'muzzle', blast: 'muzzle', cloud: 'dust', snow: 'snow' };
    const whereFx = (n, g) => where(at && own[name] === n ? at : n, g);
    if (name === 'flash') {
      const m = whereFx('muzzle'); if (!m) continue;
      const f = [m.x + m.d[0] * 1.5, m.y + m.d[1] * 1.5];
      for (const [dx, dy, ch] of FLASH) put(f[0] + dx, f[1] + dy, ch, m.near);
      for (let t = 2; t <= 4; t++) put(f[0] + m.d[0] * t, f[1] + m.d[1] * t, t < 4 ? 'y' : 'O', m.near);
    } else if (name === 'blast') {
      // A shotgun blast: the flash, and a tongue of flame spat out along the barrel, widening and then
      // tapering; blast:1 is the dying flame a frame later, shorter and cooler.
      const m = whereFx('muzzle'); if (!m) continue;
      const f = [m.x + m.d[0] * 1.5, m.y + m.d[1] * 1.5]; const px = -m.d[1]; const py = m.d[0];
      if (k === 0) for (const [dx, dy, ch] of FLASH) put(f[0] + dx, f[1] + dy, ch, m.near);
      const len = (k === 0 ? 11 : 6) * scale;
      for (let t = 1.5; t <= len; t += 0.5) {
        const u = t / len; const w = (k === 0 ? 2.6 : 1.6) * scale * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 0.4;
        for (let sd = -w; sd <= w; sd += 0.5) {
          const e = Math.abs(sd) / w; const ch = k === 0 ? (e < 0.35 && u < 0.6 ? 'W' : e < 0.75 ? 'y' : 'O') : (e < 0.4 ? 'y' : 'O');
          put(f[0] + m.d[0] * t + px * sd, f[1] + m.d[1] * t + py * sd, ch, m.near);
        }
      }
    } else if (name === 'spark') {
      // A restrained flash (a suppressed muzzle): a small bright point and two glints, no plume.
      const m = whereFx('muzzle'); if (!m) continue;
      const f = [m.x + m.d[0] * 1.2, m.y + m.d[1] * 1.2];
      for (const [dx, dy, ch] of SPARK) put(f[0] + dx, f[1] + dy, ch, m.near);
    } else if (name === 'smoke') {
      const m = whereFx('muzzle'); if (!m) continue;
      const cx = m.x + m.d[0] * (2 + k); const cy = m.y + m.d[1] * (2 + k) - 1.5 - k * 2; const r = 1.4 + k * 0.6;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) put(x, y, 'S', m.near);
    } else if (name === 'puffs') {
      // Powder smoke: a burst of small round puffs thrown out of the muzzle, slowing, swelling and
      // drifting back and up past the shooter as k grows (0 the shot, 1 to 7 the drift), fading as
      // they thin. puffs*3 for a cannon. Lit from the top left, a grey underside, dithered away at the end.
      const m = whereFx('muzzle'); if (!m) continue;
      const s = scale * big; const n = k === 0 ? 3 : 6;
      const px = -m.d[1]; const py = m.d[0];
      const puffs = [];
      for (let i = 0; i < n; i++) {
        // a line of puffs out of the muzzle, spreading as they go, then all carried back past the shooter and up
        const along = (1.5 + i * 1.7 * (1 + 0.22 * Math.min(k, 3))) * s - k * 1.9 * s;
        const side = (i % 2 ? 1 : -1) * (0.3 + 0.35 * k) * s * (i > 0);
        const up = (k * 1.15 + (i % 3) * 0.35) * s;
        const r = (1.25 + k * 0.38 + (i % 2) * 0.35 - i * 0.08) * s;
        puffs.push({ x: m.x + m.d[0] * along + px * side, y: m.y + m.d[1] * along + py * side - up, r });
      }
      puffs.sort((a, b) => a.y - b.y);
      const fade = Math.max(0, k - 3) / 4;
      const hash = (x, y) => (((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 1000 / 1000;
      for (const p of puffs) {
        for (let y = Math.floor(p.y - p.r); y <= p.y + p.r; y++) for (let x = Math.floor(p.x - p.r); x <= p.x + p.r; x++) {
          const dx = (x + 0.5 - p.x) / p.r; const dy = (y + 0.5 - p.y) / p.r; const e = dx * dx + dy * dy;
          if (e > 1) continue;
          if (fade > 0 && hash(x, y) < fade * (0.35 + 0.65 * e)) continue;
          const ch = dy > 0.4 ? 'S' : (dx + dy < -0.45 && fade < 0.7 ? 'W' : 'w');
          put(x, y, ch, m.near - 2);
        }
      }
    } else if (name === 'cloud') {
      // A billowing cloud of dust and smoke (a building falling), growing and rising with k: pale on
      // top, dusty underneath, sized with the piece.
      const m = whereFx('dust'); if (!m) continue;
      const r = (2.5 + k * 2) * scale; const cx = m.x; const cy = m.y - r * 0.8;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r * 1.3); x <= cx + r * 1.3; x++) {
        const e = ((x + 0.5 - cx) / (r * 1.3)) ** 2 + ((y + 0.5 - cy) / r) ** 2; const lump = Math.sin(x * 1.7 + k) + Math.cos(y * 1.3 - k);
        if (e <= 1 - (lump > 1.2 ? 0.12 : 0)) put(x, y, y > cy + r * 0.25 ? 'D' : 'S', Infinity);
      }
    } else if (name === 'fire' || name === 'frost') {
      // A small flame (brazier, torch, candle) or a flicker of frost at the 'flame' or 'frost' anchor.
      const m = whereFx(name === 'fire' ? 'flame' : 'frost') || where('tip'); if (!m) continue;
      const pts = name === 'fire' ? FIRE[k % FIRE.length] : FROST[k % FROST.length];
      for (const [dx, dy, ch] of pts) put(m.x + dx, m.y + dy, ch, m.near + 2);
    } else if (name === 'wave') {
      // Ripples spreading on the water round the 'ripple' anchor (or the feet): rings growing with k.
      const m = where('ripple', true) || { x: frame.ox, y: frame.oy };
      const rx = (6 + k * 3) * scale; const ry = rx * 0.42;
      for (let y = Math.floor(m.y - ry - 1); y <= m.y + ry + 1; y++) for (let x = Math.floor(m.x - rx - 1); x <= m.x + rx + 1; x++) {
        const e = ((x + 0.5 - m.x) / rx) ** 2 + ((y + 0.5 - m.y) / ry) ** 2;
        if (e > 0.8 && e <= 1.15 && (x + y + k) % 3 !== 0) put(x, y, k < 2 ? 'w' : 'x', -Infinity);
      }
    } else if (name === 'splash') {
      // Water thrown up at the 'splash' anchor (on the surface): droplets rising, then falling, with k.
      const m = where('splash', true) || { x: frame.ox, y: frame.oy, near: Infinity };
      for (const [dx, dy, ch] of SPLASH[k % SPLASH.length]) put(m.x + dx * scale, m.y + dy * scale, ch, Infinity);
    } else if (name === 'snow') {
      // Snow blowing off something cold (the 'snow' anchor, or send it elsewhere with @): flakes drifting
      // back and up from it, a little further each step; snow:0 to snow:11 makes one seamless loop.
      const m = where(at || 'snow'); if (!m) continue;
      for (let f = 0; f < 9; f++) {
        const seed = (f * 37 + 11) % 23; const t = ((k + seed) % 12) / 12;
        const x = m.x - (2 + t * 16 + (seed % 5)) * scale; const y = m.y - (t * 7 + (seed % 4) - 1) * scale + Math.sin((k + f) * 1.3) * 0.8;
        put(x, y, t < 0.5 && f % 3 === 0 ? 'W' : t > 0.8 ? 'w' : 'x', m.near - 4);
      }
    } else if (name === 'dust') {
      const m = whereFx('dust', true); if (!m) continue;
      for (const side of [-1, 1]) {
        const cx = m.x + side * (3 + k * 2); const cy = m.y - k; const rx = 1.6 + k * 0.6; const ry = 1 + k * 0.4;
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) put(x, y, 'S', Infinity);
      }
    }
  }
  const rows = [];
  for (let y = 0; y < h; y++) rows.push(result.slice(y * w, (y + 1) * w).join(''));
  return { w, h, rows, clipped };
}

// Flames and frost, three flickers each: [dx, dy, letter] round the anchor (y up is negative).
const FIRE = [
  [[0, 0, 'O'], [1, 0, 'O'], [-1, 0, 'O'], [0, -1, 'y'], [1, -1, 'O'], [-1, -1, 'y'], [0, -2, 'y'], [0, -3, 'W'], [1, -2, 'O']],
  [[0, 0, 'O'], [1, 0, 'O'], [-1, 0, 'O'], [0, -1, 'y'], [-1, -1, 'O'], [1, -1, 'y'], [0, -2, 'W'], [-1, -2, 'y'], [0, -3, 'y'], [-1, -4, 'O']],
  [[0, 0, 'O'], [1, 0, 'y'], [-1, 0, 'O'], [0, -1, 'W'], [1, -1, 'O'], [-1, -1, 'O'], [0, -2, 'y'], [1, -3, 'y'], [1, -4, 'O']],
];
const FROST = [
  [[0, 0, 'W'], [1, 0, 'i'], [-1, 0, 'i'], [0, -1, 'i'], [0, 1, 'h'], [2, -2, 'W'], [-2, -1, 'h']],
  [[0, 0, 'i'], [1, -1, 'W'], [-1, 1, 'h'], [0, -2, 'i'], [-2, -2, 'W'], [2, 0, 'h']],
  [[0, 0, 'W'], [-1, 0, 'i'], [1, 0, 'h'], [0, -1, 'W'], [1, -2, 'i'], [-1, -3, 'W']],
];

// Foam round a body breaking the water: [dx, dy, letter] round each point on the waterline.
const FOAM = [[0, 0, 'W'], [1, 0, 'W'], [-1, 0, 'x'], [0, 1, 'x'], [2, 0, 'x'], [-2, 1, 'w'], [1, 1, 'w']];
// Splashes, three moments: rising spray, the top, falling drops.
const SPLASH = [
  [[0, 0, 'W'], [-2, 0, 'x'], [2, 0, 'x'], [-1, -1, 'W'], [1, -1, 'W'], [0, -2, 'x'], [-3, -2, 'w'], [3, -2, 'w'], [-4, 0, 'W'], [4, 0, 'W']],
  [[-1, -2, 'W'], [1, -3, 'W'], [-3, -4, 'x'], [3, -4, 'x'], [0, -5, 'w'], [-5, -2, 'W'], [5, -2, 'W'], [-2, 0, 'x'], [2, 0, 'x'], [-6, 0, 'w'], [6, 0, 'w']],
  [[-4, -2, 'x'], [4, -2, 'x'], [-6, 0, 'W'], [6, 0, 'W'], [-2, -1, 'w'], [2, -1, 'w'], [0, 0, 'x'], [-7, 1, 'w'], [7, 1, 'w']],
];

// The muzzle flash, in pixels round the muzzle: a white core, yellow round it, orange tips.
const SPARK = [[0, 0, 'W'], [1, 0, 'y'], [-1, 0, 'O'], [0, -1, 'O']];
const FLASH = [[0, 0, 'W'], [1, 0, 'y'], [-1, 0, 'y'], [0, 1, 'y'], [0, -1, 'y'], [1, 1, 'O'], [-1, -1, 'O'], [1, -1, 'O'], [-1, 1, 'O'], [0, -2, 'O'], [0, 2, 'O']];

// Fill a convex quad (four screen points, in samples) at one depth. Returns how many of its
// samples fell outside the frame (to warn about clipping).
function fillQuad(p, near, ch, letters, depth, W, H, tags = null, tag = 0) {
  const xs = p.map((q) => q[0]); const ys = p.map((q) => q[1]);
  const x0 = Math.floor(Math.min(...xs)); const x1 = Math.ceil(Math.max(...xs));
  const y0 = Math.floor(Math.min(...ys)); const y1 = Math.ceil(Math.max(...ys));
  // The winding can be either way round once projected; accept both.
  const edge = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  let out = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const cx = x + 0.5; const cy = y + 0.5;
    const e = [edge(p[0], p[1], cx, cy), edge(p[1], p[2], cx, cy), edge(p[2], p[3], cx, cy), edge(p[3], p[0], cx, cy)];
    if (!(e.every((v) => v >= 0) || e.every((v) => v <= 0))) continue;
    if (x < 0 || y < 0 || x >= W || y >= H) { out++; continue; }
    const i = y * W + x;
    if (near > depth[i]) { depth[i] = near; letters[i] = ch; if (tags) tags[i] = tag; }
  }
  return out;
}
