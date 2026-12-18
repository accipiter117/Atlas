// Sprite Forge 3D (voxel) mode: a whole unit, every animation in every direction, and its sheet.
//
// prepare() puts a model together with its template (skeleton, frame, timelines), its parts
// library and its faction pack (palette and roles). renderUnit() draws every frame. sheetOf()
// lays the frames out in one image with an index a game can read (see sheet.js):
//   for each animation a band of rows, one row per direction, the frames left to right.
// An animation may have a frame of its own size (a death that ends lying full length needs a
// wider frame than standing). Nothing here touches the page, so the tests run it in Node.

import { compile } from './shapes.js';
import { timelineFrames, rotZ, apply, boneTransforms, turn } from './skeleton.js';
import { renderFrame, rampsOf, DIRECTIONS, SIDE_PITCH } from './render.js';
import { resolve } from './parts.js';
import { dirNames, frameRect, directionFor, frameAt, mirrorPlan } from './sheet.js';
import { ramp } from '../../core/presets.js';

export { frameRect, directionFor, frameAt };
export const SHEET_FORMAT = 'sprite-forge-voxel-sheet/2';
/** The same, with mirrored facings or shared frames (see sheet.js). */
export const SHEET_FORMAT_3 = 'sprite-forge-voxel-sheet/3';

// Effect colours for packs that lack them (the medieval armies have no smoke or orange).
const EFFECT_COLOURS = { K: '#2a2018', s: 'rgba(20,14,8,0.28)', W: '#f4f6f8', y: '#ffe680', O: '#ff8a2a', S: 'rgba(196,194,184,0.8)', w: 'rgba(255,255,255,0.7)', x: '#bfe6f2', X: '#5aa7c8', e: '#ff3b30', D: 'rgba(150,134,112,0.85)' };
/** The six palette roles and their letters, dark to light (every voxel template uses these). */
export const ROLE_LETTERS = { skin: '01234', clothA: '56789', clothB: '#$%&*', metal: '+=?@^', leather: '~abcd', accent: 'efghi', coat: 'jklmn', snow: 'PQRTU', trim: 'oprtv' };
// trim: a second accent for uniforms with two (a light company's green tuft beside yellow facings, a hussar's busby bag).
// coat: a mount's hide (a rider's horse), so it need not share the rider's skin.
// snow: lying on a piece's tops in its winter version (model.snow), white with a cold shadow.
const SNOW = ['#7f8fa6', '#a9b8cb', '#d3dde8', '#eaf0f6', '#fbfdff'];
/** A unit's own colours (monsters, beasts, boats): { role: '#base' } for any of the six roles, each made into a ramp. */
function ownColours(colours, pack) {
  const roles = { ...(pack.roles || {}) }; const palette = { ...(pack.palette || {}) };
  for (const [id, base] of Object.entries(colours)) {
    const letters = ROLE_LETTERS[id]; if (!letters) throw new Error(`No palette role called ${id}`);
    const steps = Array.isArray(base) ? base : ramp(base);
    [...letters].forEach((ch, i) => { palette[ch] = steps[i]; });
    roles[id] = { name: id, base: Array.isArray(base) ? base[2] : base, letters };
  }
  return { roles, palette };
}
/** Sizes: small (0.75, the height of the side-view Forge soldiers), standard (1 pixel a voxel) and large (1.5, for games that show units at 1x). */
export const SIZES = { small: 0.75, standard: 1, large: 1.5, hd: 3 };
const grow = (f, k) => (k === 1 ? f : { w: Math.ceil(f.w * k), h: Math.ceil(f.h * k), ox: Math.round(f.ox * k), oy: Math.round(f.oy * k) });

const onlyAnims = (t, list) => (list ? Object.fromEntries(list.map((a) => [a, t[a]])) : t);
const shadowOf = (sh, k, stretch) => (sh === false ? false : { rx: (sh?.rx || 8) * k * (stretch ? stretch[0] : 1), ry: (sh?.ry || 3) * k * (stretch ? stretch[1] : 1) });
export function prepare(model, template, pack, library = null) {
  if (model.template !== template.id) throw new Error(`${model.id} needs the ${model.template} template`);
  const { parts, anchors } = resolve(model, library);
  if (model.colours) pack = ownColours(model.colours, pack);
  if (model.snow) pack = ownColours({ snow: (model.colours && model.colours.snow) || SNOW }, pack);
  // The look: 'classic' (cube-lit voxels with an ink outline) or 'rendered' (finer voxels, smooth
  // shading, darker creases and edges in each colour's own darker step, like pre-rendered RTS sprites).
  const style = styleOf(model.style || template.style);
  const k = SIZES[model.size] || 1;
  // A stretched body (taller or broader) gets a frame grown to match, so nothing is cut off.
  const stretch = model.stretch || null;
  const kf = k * (stretch ? Math.max(1, ...stretch) : 1);
  const frame = grow(model.frame || template.frame, kf);
  const frames = Object.fromEntries(Object.entries({ ...(template.frames || {}), ...(model.frames || {}) }).map(([a, f]) => [a, grow(f, kf)]));
  return {
    id: model.id, name: model.name, model, template,
    compiled: compiledOf(parts, style, model.snow || false),
    edgeStyle: style.edges,
    castShadow: !!style.cast,
    team: model.team || null,
    anchors: { ...(template.anchors || {}), ...anchors, ...(model.anchors || {}) },
    // model.joints moves a template bone's joint; model.bones adds bones of its own (a right arm
    // that moves apart from the rifle, a grenade), each after its parent.
    skeleton: model.joints || model.bones ? { ...template.skeleton, bones: [...template.skeleton.bones.map((b) => (model.joints?.[b.id] ? { ...b, joint: model.joints[b.id] } : b)), ...(model.bones || [])] } : template.skeleton,
    // rim: { bones, inner, outer }: a firmer line round chosen bones (a monster's head against its body).
    rim: model.rim || null,
    yaw: model.yaw ?? template.yaw ?? 0,
    light: model.light ?? template.light ?? null,
    ramps: rampsOf(pack.roles),
    palette: { ...EFFECT_COLOURS, ...pack.palette },
    frame,
    frames,
    scale: (model.scale || template.scale || 1) * k,
    shadow: shadowOf(model.shadow ?? template.shadow, k, stretch),
    pitch: model.pitch ?? template.pitch,
    water: !!(model.water ?? template.water),
    sink: !!template.sink,
    stretch,
    aura: model.aura || template.aura || [],
    directions: model.directions || template.directions || DIRECTIONS,
    // face: one facing drawn in every direction (a portal that always faces the viewer), so a game can ask for any.
    face: Number.isInteger(model.face) ? model.face : null,
    // model.anims: only these animations (an effect that is just a build, say), else every one.
    timelines: onlyAnims({ ...template.timelines, ...(model.timelines || {}) }, model.anims),
    speeds: { ...(template.speeds || {}), ...(model.speeds || {}) },
    credits: { licence: model.licence, credits: model.credits },
  };
}

/**
 * The same unit seen from the side (one facing: right), for side-view games such as the
 * Woodland map: the camera drops to a low angle, so frames grow a little taller at the top.
 */
export function sideView(u) {
  const tall = (f) => { const extra = Math.ceil(f.h * 0.15); return { ...f, h: f.h + extra, oy: f.oy + extra }; };
  return { ...u, pitch: SIDE_PITCH, directions: 1, frame: tall(u.frame), frames: Object.fromEntries(Object.entries(u.frames).map(([a, f]) => [a, tall(f)])) };
}

// Compiling is the slow part of the rendered look (smooth normals), and posing never changes it,
// so the same parts in the same style compile once.
const compiledCache = new Map();
function compiledOf(parts, style, snow = false) {
  const key = JSON.stringify([parts, style, snow]);
  let c = compiledCache.get(key);
  if (!c) { if (compiledCache.size > 40) compiledCache.delete(compiledCache.keys().next().value); c = compile({ parts }, style); if (snow) c = snowed(c, snow); compiledCache.set(key, c); }
  return c;
}
// Lights, glass, flames and water never take snow.
const NO_SNOW = new Set(['x', 'X', 'y', 'O', 'W', 'w', 'e', 'S', 's', 'D', 'K']);
/**
 * The winter version of compiled parts: every voxel with open sky above it on its own bone (a
 * roof, a log pile's top, a wall's coping) turns to snow, and so does the one under it on wide
 * flat tops, so snow lies a little thick. Walls and undersides keep their colours. snow may be
 * { above: z } to cap only what stands higher than z (a snow-capped peak), and flat: k to leave
 * steep faces bare (only where the shape's normal points up by k or more).
 */
function snowed(c, snow) {
  const at = new Set(c.voxels.map((v) => `${v.bone}|${v.x},${v.y},${v.z}`));
  const has = (v, dz) => at.has(`${v.bone}|${v.x},${v.y},${v.z + dz}`);
  // { above: z }: snow only higher than z (a snow-capped peak).
  const above = typeof snow === 'object' && Number.isFinite(snow.above) ? snow.above * (c.detail || 1) : -Infinity;
  // { flat: k }: snow only where the surface faces up at least that much (it slides off cliffs).
  const flat = typeof snow === 'object' && Number.isFinite(snow.flat) ? snow.flat : -Infinity;
  const voxels = c.voxels.map((v) => {
    if (NO_SNOW.has(v.c) || v.z < above || (v.n && v.n[2] < flat)) return v;
    const top = !has(v, 1); const under = !top && !has(v, 2) && has(v, -1);
    return top || (under && (c.detail || 1) > 1) ? { ...v, c: 'R' } : v;
  });
  return { ...c, voxels };
}
/**
 * Spots a game animates on a piece (where its flag is pinned, its chimney smokes, its forge
 * glows), from model.spots { name: [x, y, z] in model space }: [x, y] in art pixels from the
 * piece's foot (bottom middle), y negative going up, seen the way the piece is drawn facing right.
 */
export function spotsOf(u) {
  const spots = u.model.spots || {}; const n = u.directions; const d = n === 1 ? 0 : 1;
  const SIN = Math.sin(((u.pitch || 30) * Math.PI) / 180); const COS = Math.cos(((u.pitch || 30) * Math.PI) / 180);
  const T = rotZ(-d * (360 / n) - (u.yaw || 0));
  return Object.fromEntries(Object.entries(spots).map(([name, list]) => {
    const one = (p) => { const P = apply(T, p); return [Math.round(P[0] * u.scale) || 0, Math.round(-(P[2] * COS + P[1] * SIN) * u.scale) || 0]; };
    return [name, Array.isArray(list[0]) ? list.map(one) : one(list)];
  }));
}
/**
 * A piece seen only from the south east (buildings, tokens, markers): one facing, the model
 * turned 45 degrees, so a game shows it facing right and mirrors it for facing left.
 */
export function pieceView(u) {
  return { ...u, directions: 1, yaw: 45 };
}

/**
 * A unit split in two layers, when its template names one (a tank's turret): the base without
 * those bones' parts, the layer with only them, and for each facing where the layer's pivot
 * (its bone's joint, on the ground) lands on screen, in pixels from the feet. A game draws the
 * base facing one way and the layer facing another: layer frame at feet + pivot[base] - pivot[layer].
 * Returns null for units without a split.
 */
export function layersOf(u) {
  const split = u.template.split; if (!split) return null;
  const bones = new Set(split.bones);
  const pick = (keep) => ({ ...u.compiled, voxels: u.compiled.voxels.filter((v) => bones.has(v.bone) === keep) });
  const joint = u.skeleton.bones.find((b) => b.id === split.pivot).joint;
  const n = u.directions; const k = u.scale; const sx = u.stretch ? u.stretch[0] : 1; const sy = u.stretch ? u.stretch[1] : 1;
  const SIN = Math.sin(((u.pitch || 30) * Math.PI) / 180);
  const pivots = Array.from({ length: n }, (_, d) => { const P = apply(rotZ(-d * (360 / n)), [joint[0], joint[1], 0]); return [Math.round(P[0] * sx * k * 100) / 100 || 0, Math.round(-P[1] * sy * SIN * k * 100) / 100 || 0]; });
  return { name: split.name, base: { ...u, compiled: pick(false) }, layer: { ...u, id: `${u.id}-${split.name}`, compiled: pick(true), shadow: false, castShadow: false }, pivots };
}

/** Named looks, or a custom { detail, smooth, ao, edges }. */
export const STYLES = { classic: { detail: 1, smooth: false, ao: false, edges: 'ink' }, rendered: { detail: 2, smooth: true, ao: true, edges: 'self', cast: true } };
export const styleOf = (s) => (typeof s === 'string' ? STYLES[s] || STYLES.classic : { ...STYLES.classic, ...(s || {}) });

/** The frame box for one animation: its own if the template gives one, else the unit's. */
export const frameOf = (u, anim) => u.frames[anim] || u.frame;

/** One frame of one animation in one direction, for editors that redraw as you work. */
export function renderOne(u, anim, dir, i, timeline = u.timelines[anim]) {
  const poses = posesOf(u, anim, timeline);
  const n = Math.min(i, poses.length - 1);
  return renderFrame(u.compiled, u.skeleton, u.ramps, withAura(u, poses[n], n), { dir: u.face ?? dir, dirs: u.directions, frame: frameOf(u, anim), scale: u.scale, anchors: u.anchors, shadow: u.shadow, stretch: u.stretch, water: u.water, pitch: u.pitch, edgeStyle: u.edgeStyle, castShadow: u.castShadow, sink: u.sink, yaw: u.yaw, light: u.light, rim: u.rim });
}
/**
 * An animation's poses, with secondary motion added: bones the template lists in `follow` (a
 * cloak, a plume, a tail) are not posed by hand but swing after the body, lagging behind its
 * movement and settling, and hang down when the body leans. template.moving gives how fast an
 * animation travels forward (a walk in place still blows a cloak back).
 *   follow: [{ bone, gain (degrees per voxel of movement), max, lag (0 to 1), up (points up, like a plume), hang (0 to 1: keep hanging down) }]
 */
export function posesOf(u, anim, timeline = u.timelines[anim]) {
  const poses = timelineFrames(timeline);
  const follow = u.template.follow; if (!follow || !poses.length) return poses;
  const loop = timeline.loop !== false; const n = poses.length;
  const moving = (u.template.moving || {})[anim] || 0;
  const bones = Object.fromEntries(u.skeleton.bones.map((b) => [b.id, b]));
  for (const f of follow) {
    const b = bones[f.bone]; if (!b) continue;
    const gain = f.gain ?? 8; const max = f.max ?? 45; const lag = f.lag ?? 0.45; const sign = f.up ? -1 : 1; const hang = f.hang ?? 0.8;
    const at = poses.map((p) => { const T = boneTransforms(u.skeleton, p); const P = apply(T[f.bone], b.joint); const d = b.parent ? turn(T[b.parent], [0, 0, -1]) : [0, 0, -1]; return { P, tilt: (Math.atan2(-d[0], -d[2]) * 180) / Math.PI }; });
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const target = at.map((q, i) => {
      const prev = at[i ? i - 1 : loop ? n - 1 : 0].P;
      const vx = q.P[0] - prev[0] + moving; const vy = q.P[1] - prev[1]; const vz = q.P[2] - prev[2];
      // Moving forward (or rising) swings it back; moving sideways swings it the other way.
      return [clamp(-gain * vy * sign, -max, max), clamp(sign * gain * (vx + vz * 0.5), -max / 3, max) - hang * q.tilt * (f.up ? 0 : 1)];
    });
    // The lag: each frame moves only part of the way to where the motion pushes it.
    const out = target.map((t) => t.slice()); let a = loop ? target[n - 1].slice() : target[0].slice();
    for (let pass = 0; pass < (loop ? 3 : 1); pass++) for (let i = 0; i < n; i++) { a = [a[0] + (target[i][0] - a[0]) * (1 - lag), a[1] + (target[i][1] - a[1]) * (1 - lag)]; out[i] = a; }
    poses.forEach((p, i) => {
      const own = (p.bones || {})[f.bone] || [];
      p.bones = { ...(p.bones || {}), [f.bone]: [(own[0] || 0) + out[i][0], (own[1] || 0) + out[i][1], own[2] || 0, ...own.slice(3)] };
    });
  }
  return poses;
}

/** Effects that run through every frame (a brazier's flame, a frost glow), flickering by frame. */
const withAura = (u, pose, i) => (u.aura.length ? { ...pose, fx: [...(pose.fx || []), ...u.aura.map((a) => `${a}:${i % 3}`)] } : pose);

/** Every frame: { anim: [dir][i] = { w, h, rows, clipped } }. */
export function renderUnit(u, { dirs = u.directions, anims = Object.keys(u.timelines) } = {}) {
  const out = {};
  for (const a of anims) {
    const poses = posesOf(u, a);
    if (u.face !== null && u.face !== undefined) { const one = poses.map((pose, i) => renderFrame(u.compiled, u.skeleton, u.ramps, withAura(u, pose, i), { dir: u.face, dirs, frame: frameOf(u, a), scale: u.scale, anchors: u.anchors, shadow: u.shadow, stretch: u.stretch, water: u.water, pitch: u.pitch, edgeStyle: u.edgeStyle, castShadow: u.castShadow, sink: u.sink, yaw: u.yaw, light: u.light, rim: u.rim })); out[a] = Array.from({ length: dirs }, () => one); continue; }
    out[a] = Array.from({ length: dirs }, (_, d) => poses.map((pose, i) => renderFrame(u.compiled, u.skeleton, u.ramps, withAura(u, pose, i), { dir: d, dirs, frame: frameOf(u, a), scale: u.scale, anchors: u.anchors, shadow: u.shadow, stretch: u.stretch, water: u.water, pitch: u.pitch, edgeStyle: u.edgeStyle, castShadow: u.castShadow, sink: u.sink, yaw: u.yaw, light: u.light, rim: u.rim })));
  }
  return out;
}

/**
 * The sheet as rows of palette letters, plus its index. Two savings (sheet format 3):
 * share: a frame that repeats in an animation (a held pose) is stored once (on by default);
 * mirror: keep only the east half of the facings and let the game mirror the rest (the unit's
 * own `mirror: true`, or pass it). A mirrored facing swaps the hands and the light's side.
 */
export function sheetOf(u, rendered, { share = true, mirror = !!u.model?.mirror } = {}) {
  const anims = Object.keys(rendered);
  const dirs = rendered[anims[0]].length;
  const names = dirNames(dirs);
  const plan = mirror && (dirs === 8 || dirs === 16) ? mirrorPlan(dirs) : null;
  const keep = plan ? plan.keep : names.map((_, d) => d);
  // For each animation, the columns it needs: frames identical in every kept facing share one.
  const layout = {};
  for (const a of anims) {
    const n = rendered[a][0].length; const seen = new Map(); const cols = []; const unique = [];
    for (let i = 0; i < n; i++) {
      const key = share ? keep.map((d) => rendered[a][d][i].rows.join('')).join('|') : String(i);
      if (!seen.has(key)) { seen.set(key, unique.length); unique.push(i); }
      cols.push(seen.get(key));
    }
    layout[a] = { cols, unique };
  }
  const width = Math.max(...anims.map((a) => layout[a].unique.length * frameOf(u, a).w));
  const rows = [];
  const index = { format: SHEET_FORMAT, unit: u.id, name: u.name, directions: names, anims: {}, ...u.credits };
  if (plan) { index.rows = keep.map((d) => names[d]); index.mirror = plan.mirror; }
  for (const a of anims) {
    const { w, h, ox, oy } = frameOf(u, a);
    const t = u.timelines[a]; const { cols, unique } = layout[a];
    index.anims[a] = { ms: u.speeds[a] || 120, length: cols.length, loop: t.loop !== false, y: rows.length, frame: { w, h }, origin: { x: ox, y: oy } };
    if (unique.length < cols.length) index.anims[a].cols = cols;
    for (const d of keep) for (let y = 0; y < h; y++) rows.push(unique.map((i) => rendered[a][d][i].rows[y]).join('').padEnd(width, '.'));
  }
  if (u.team) index.team = { role: u.team, letters: ROLE_LETTERS[u.team] };
  // What the animations mean on a body that is not a soldier (a building's walk is going up).
  if (u.template.animNames) index.animNames = u.template.animNames;
  if (plan || u.team || anims.some((a) => index.anims[a].cols)) index.format = SHEET_FORMAT_3;
  index.size = { w: width, h: rows.length };
  return { rows, index };
}

/**
 * The player-colour mask of a sheet (rows from sheetOf): where the unit's team role shows, a grey
 * for its step on the ramp (darkest to lightest: 40, 90, 140, 190, 240), clear everywhere else. A
 * game recolours those pixels with a ramp of each player's colour (see TEAM_GREYS, teamRamp).
 */
export function teamMask(rows, role) {
  const letters = ROLE_LETTERS[role]; const h = rows.length; const w = rows[0].length;
  const out = new Uint8ClampedArray(w * h * 4);
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) { const k = letters.indexOf(r[x]); if (k < 0) continue; const g = TEAM_GREYS[k]; out.set([g, g, g, 255], (y * w + x) * 4); } });
  return { w, h, data: out };
}
export const TEAM_GREYS = [40, 90, 140, 190, 240];

/** Turn letter rows into RGBA bytes with the pack palette (soft colours keep their alpha). */
export function toRGBA(rows, palette) {
  const h = rows.length; const w = rows[0].length;
  const out = new Uint8ClampedArray(w * h * 4);
  const cache = {};
  const rgba = (c) => {
    if (cache[c]) return cache[c];
    let v;
    if (c.startsWith('#')) { const n = parseInt(c.slice(1, 7), 16); v = [n >> 16, (n >> 8) & 255, n & 255, 255]; }
    else { const m = c.match(/[\d.]+/g).map(Number); v = [m[0], m[1], m[2], Math.round((m[3] ?? 1) * 255)]; }
    cache[c] = v; return v;
  };
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) { const ch = r[x]; if (ch === '.') continue; out.set(rgba(palette[ch] || '#ff00ff'), (y * w + x) * 4); } });
  return { w, h, data: out };
}
