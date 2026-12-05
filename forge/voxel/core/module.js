// Sprite Forge 3D: a game module from finished units, in the Woodland sprite format.
//
// The module a side-view or isometric game imports for an army: the same functions as the
// 2D Forge's generated sprite modules (idleHref, walkHref, attackHref, hurtHref, deathHref,
// animHref, dims, unitIds and the _MS and _LEN constants), plus dirHref for every facing and
// directionFor. Each unit's sheet is embedded as a PNG; frames are cut out once the images
// have loaded. "Facing right" is the south-east view (isometric) or the side view.
//
// Nothing here touches the page: the workshop and tools/gen both call it.

import { frameOf } from './unit.js';

const SOLDIERS = new Set(['trench-soldier', 'man-at-arms']);
/**
 * Where a unit's body sits in its first idle frame facing right, [width, height] in pixels.
 * Soldiers have the Woodland body (24 by 32 at the small size, grown by stretch and size);
 * creatures and boats measure what they cover, so the game can line them up the same way.
 */
export function bodyBox(u, frames, facing) {
  const m = u.model;
  if (SOLDIERS.has(m.template)) { const s = m.stretch || [1, 1, 1]; const k = u.scale / 0.75; return [Math.round(24 * k * s[0]), Math.round(32 * k * s[2])]; }
  // Measured on the first idle frame, or (an effect with no idle) the middle frame of its animation.
  const a = frames.idle ? 'idle' : Object.keys(frames)[0]; const list = frames[a][facing];
  const f = list[a === 'idle' ? 0 : Math.floor(list.length / 2)]; const box = frameOf(u, a); let x0 = Infinity; let x1 = -1; let y0 = Infinity;
  f.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (!'.swxW'.includes(ch)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); } }));
  return [Math.max(box.ox - x0, x1 + 1 - box.ox) * 2, box.oy - y0];
}

/** Base64 of PNG bytes, in the browser or in Node. */
function base64(bytes) {
  if (globalThis.Buffer) return globalThis.Buffer.from(bytes).toString('base64');
  let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/**
 * One unit's entry: key (the game's unit id), the prepared unit, its rendered frames, its sheet
 * index and PNG bytes. side: the frames are a side view (one facing). team: the PNG bytes of its
 * player-colour mask (teamMask), for units with player colours. map: more notes for unitInfo(id).map
 * (a piece's flag, smoke and glow spots from spotsOf). A unit drawn from one facing only (a piece,
 * a side view) is measured on that facing.
 */
export function moduleEntry(key, u, frames, index, png, { side = false, team = null, map = null } = {}) {
  const facing = side || u.directions === 1 ? 0 : 1;
  const e = { key, name: u.name, body: bodyBox(u, frames, facing), info: { water: !!u.water, flying: u.model.template === 'flyer' || !!u.model.flying, ...(map || {}) }, anims: index.anims, src: `data:image/png;base64,${base64(png)}` };
  if (index.mirror) { e.rows = index.rows; e.mirror = index.mirror; }
  if (team) e.team = `data:image/png;base64,${base64(team)}`; // the player-colour mask's PNG bytes
  return e;
}

/**
 * The module's text: title, entries from moduleEntry, side or isometric. pieces: every entry is
 * one facing (buildings, tokens, markers seen from the south east; the game mirrors them). px: map
 * units per art pixel (8 like the Woodland sprites; 4 for pieces drawn at double detail).
 */
export function gameModule(title, entries, { side = false, pieces = false, px = 8, source = 'accipiter117/Atlas, forge/voxel' } = {}) {
  const one = side || pieces;
  const sheets = Object.fromEntries(entries.map((e) => [e.key, { name: e.name, body: e.body, info: e.info, anims: e.anims, ...(e.mirror ? { rows: e.rows, mirror: e.mirror } : {}), ...(e.team ? { team: e.team } : {}), src: e.src }]));
  return `// ${title} sprites from the Sprite Forge 3D (${source}). Original art, MIT.
// Generated: edit the units in the Sprite Forge 3D and export again, not this file.
// A drop-in for the Woodland sprite modules: the same API and unit ids, facing right (${side ? 'the side view' : pieces ? 'the south-east view, one facing: mirror it for facing left' : 'the south-east view of the 3D model, with all 8 facings through dirHref(id, anim, dir, i) and directionFor(dx, dy)'}).
// The sheets are PNGs embedded below; frames are cut out once the images have loaded (await ready).

const SHEETS = ${JSON.stringify(sheets)};
const FACING = ${one ? 0 : 1}; const DIRS = ${one ? 1 : 8}; const PX_ART = ${px};
${ENGINE}`;
}

// The module's own code, the same in every module (kept as text: it runs in the game, not here).
const ENGINE = "const IDS = Object.keys(SHEETS);\nconst NAMES8 = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];\nconst NAMES16 = ['E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW', 'N', 'NNE', 'NE', 'ENE'];\nconst SE = FACING; // the facing used for the Woodland \"facing right\" frames\nexport const PX = PX_ART; // map units per art pixel (8, the same as the Woodland sprites; 4 for pieces drawn at double detail)\n// Every unit's animations share one frame with one origin (the feet), so swapping animations never jumps.\nconst BOX = {};\nfor (const id of IDS) {\n  const a = Object.values(SHEETS[id].anims);\n  // A mirrored sheet puts the feet at w - x on the flipped facings, so make room either way.\n  const both = !!SHEETS[id].mirror;\n  const left = Math.max(...a.map((v) => (both ? Math.max(v.origin.x, v.frame.w - v.origin.x) : v.origin.x))); const up = Math.max(...a.map((v) => v.origin.y));\n  const right = Math.max(...a.map((v) => (both ? Math.max(v.origin.x, v.frame.w - v.origin.x) : v.frame.w - v.origin.x))); const down = Math.max(...a.map((v) => v.frame.h - v.origin.y));\n  const [bw, bh] = SHEETS[id].body;\n  BOX[id] = { w: left + right, h: up + down, fx: left, fy: up, ox: left - Math.round(bw / 2), oy: up - bh, bodyW: bw, bodyH: bh };\n}\nconst first = BOX[IDS[0]];\nexport const OX = first.ox; export const OY = first.oy;\nexport const SPRITE_W = Math.max(...IDS.map((id) => BOX[id].w)) * PX; export const SPRITE_H = Math.max(...IDS.map((id) => BOX[id].h)) * PX;\nconst anim = (id, a) => SHEETS[id]?.anims[a === 'attack' && !SHEETS[id].anims.attack ? 'shoot' : a];\nconst most = (a, k) => Math.max(1, ...IDS.map((id) => anim(id, a)?.[k] || 0));\nexport const IDLE_MS = most('idle', 'ms'); export const WALK_MS = most('walk', 'ms'); export const ATTACK_MS = most('attack', 'ms');\nexport const HURT_MS = most('hurt', 'ms'); export const DEATH_MS = most('death', 'ms');\nexport const IDLE_LEN = most('idle', 'length'); export const WALK_LEN = most('walk', 'length'); export const ATTACK_LEN = most('attack', 'length');\nexport const HURT_LEN = most('hurt', 'length'); export const DEATH_LEN = most('death', 'length');\nexport const DIRECTIONS = DIRS;\n\nconst IMAGES = {};\nconst hasDom = typeof Image !== 'undefined' && typeof document !== 'undefined';\n/** Resolves when every sheet has loaded; hrefs are ready after this. */\nconst TEAMS = {}; // player-colour masks, for units that have them\nconst loadImg = (src) => { const img = new Image(); img.src = src; return img; };\nexport const ready = hasDom ? Promise.all(IDS.flatMap((id) => {\n  IMAGES[id] = loadImg(SHEETS[id].src); const list = [IMAGES[id].decode().catch(() => {})];\n  if (SHEETS[id].team) { TEAMS[id] = loadImg(SHEETS[id].team); list.push(TEAMS[id].decode().catch(() => {})); }\n  return list;\n})) : Promise.resolve();\n/** Five steps round a player colour (#rrggbb), dark to light. */\nfunction teamRamp(hex) {\n  const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255];\n  return [0.5, 0.72, 1, 1.3, 1.6].map((k) => c.map((v) => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1) * 0.6)));\n}\nif (hasDom) await ready;\n\nconst CACHE = {};\nfunction cut(id, a, dir, i, team = null) {\n  const s = anim(id, a); const img = IMAGES[id]; if (!s || !img) return null;\n  if (!TEAMS[id]) team = null;\n  const key = `${id}|${a}|${dir}|${i}|${team}`; if (CACHE[key]) return CACHE[key];\n  const b = BOX[id]; const c = document.createElement('canvas'); c.width = b.w; c.height = b.h;\n  // The row for this facing (or the facing it mirrors), and the column for this frame (held poses share one).\n  const sh = SHEETS[id]; const names = DIRS === 16 ? NAMES16 : DIRS === 8 ? NAMES8 : ['E']; const rows = sh.rows || names;\n  let row = rows.indexOf(names[dir]); let flip = false;\n  if (row < 0 && sh.mirror) { row = rows.indexOf(sh.mirror[names[dir]]); flip = true; }\n  const col = s.cols ? s.cols[i] : i; const g = c.getContext('2d');\n  if (flip) { g.translate(b.fx + s.origin.x, 0); g.scale(-1, 1); g.drawImage(img, col * s.frame.w, s.y + row * s.frame.h, s.frame.w, s.frame.h, 0, b.fy - s.origin.y, s.frame.w, s.frame.h); }\n  else g.drawImage(img, col * s.frame.w, s.y + row * s.frame.h, s.frame.w, s.frame.h, b.fx - s.origin.x, b.fy - s.origin.y, s.frame.w, s.frame.h);\n  if (team) {\n    // Player colour: the mask cut the same way, then its greys painted with the player's ramp.\n    const m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const mg = m.getContext('2d');\n    if (flip) { mg.translate(b.fx + s.origin.x, 0); mg.scale(-1, 1); mg.drawImage(TEAMS[id], col * s.frame.w, s.y + row * s.frame.h, s.frame.w, s.frame.h, 0, b.fy - s.origin.y, s.frame.w, s.frame.h); }\n    else mg.drawImage(TEAMS[id], col * s.frame.w, s.y + row * s.frame.h, s.frame.w, s.frame.h, b.fx - s.origin.x, b.fy - s.origin.y, s.frame.w, s.frame.h);\n    const px = g.getImageData(0, 0, c.width, c.height); const mk = mg.getImageData(0, 0, c.width, c.height).data; const ramp = teamRamp(team);\n    g.setTransform(1, 0, 0, 1, 0, 0);\n    for (let q = 0; q < mk.length; q += 4) { if (!mk[q + 3]) continue; const st = ramp[Math.max(0, Math.min(4, Math.round((mk[q] - 40) / 50)))]; px.data[q] = st[0]; px.data[q + 1] = st[1]; px.data[q + 2] = st[2]; }\n    g.putImageData(px, 0, 0);\n  }\n  return (CACHE[key] = { canvas: c, url: c.toDataURL() });\n}\nconst pick = (id, a, i) => { const s = anim(id, a); if (!s) return 0; return s.loop ? ((i % s.length) + s.length) % s.length : Math.max(0, Math.min(i, s.length - 1)); };\n\nexport const unitIds = () => IDS.slice();\nexport const hasSprite = (id) => !!SHEETS[id];\n/** A unit's name and notes: map.water (rides the water: a ship or a sea creature, with rise and dive), map.flying (hovers above its shadow), and for pieces their spots (map.flag, map.smoke, map.glow: [x, y] art pixels from the foot, y negative going up). */\nexport const unitInfo = (id) => ({ name: SHEETS[id]?.name, map: { ...(SHEETS[id]?.info || {}), team: !!SHEETS[id]?.team } });\nexport const animLen = (id, a) => anim(id, a)?.length || 0;\n/** Any animation by name and facing (0 E, 1 SE, 2 S, 3 SW, 4 W, 5 NW, 6 N, 7 NE; a side-view module has only 0, facing right): idle and walk loop, the others hold on their last frame. */\n// Every href takes an optional last argument, team: a player's colour (#rrggbb) for units with\n// player colours (unitInfo(id).map.team); others ignore it.\nexport function dirHref(id, a, dir, i, team) { return cut(id, a, ((dir % 8) + 8) % 8, pick(id, a, i), team)?.url || null; }\nexport function animHref(id, a, i, team) { return dirHref(id, a, SE, i, team); }\nexport const idleHref = (id, step, team) => animHref(id, 'idle', step, team);\nexport const walkHref = (id, i, team) => animHref(id, 'walk', i, team);\nexport const attackHref = (id, i, team) => animHref(id, 'attack', i, team);\nexport const hurtHref = (id, i, team) => animHref(id, 'hurt', i, team);\n/** Death plays once and holds on its last frame (the corpse). */\nexport const deathHref = (id, i, team) => animHref(id, 'death', i, team);\n/** Sea creatures only: bursting up out of the waves, and diving back under (null for others). */\nexport const riseHref = (id, i, team) => (anim(id, 'rise') ? animHref(id, 'rise', i, team) : null);\nexport const diveHref = (id, i, team) => (anim(id, 'dive') ? animHref(id, 'dive', i, team) : null);\n/** Every facing-right frame, built up front (the Woodland modules did this at start-up). */\nexport function buildSprites() {\n  const out = {};\n  for (const id of IDS) { out[id] = {}; for (const a of Object.keys(SHEETS[id].anims).map((k) => (k === 'shoot' ? 'attack' : k))) out[id][a] = Array.from({ length: animLen(id, a) }, (_, i) => animHref(id, a, i)); }\n  return out;\n}\n/** One frame as rows of CSS colours (null where empty), for a game that paints its own pixels. */\nexport function framePixels(id, a, i = 0, dir = SE) {\n  const f = cut(id, a, dir, pick(id, a, i)); if (!f) return null;\n  const { width: w, height: h } = f.canvas; const d = f.canvas.getContext('2d').getImageData(0, 0, w, h).data;\n  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => { const k = (y * w + x) * 4; return d[k + 3] ? `rgba(${d[k]},${d[k + 1]},${d[k + 2]},${(d[k + 3] / 255).toFixed(3)})` : null; }));\n}\n/** A unit's frame size in screen pixels and where its body sits inside it (in art pixels). */\nexport function dims(id) { const b = BOX[id]; return { w: b.w * PX, h: b.h * PX, ox: b.ox, oy: b.oy, px: PX, bodyW: b.bodyW, bodyH: b.bodyH }; }\n/** The facing for a move (or the line to a target) of dx, dy screen pixels on a 2:1 isometric ground; -1 for no move. Pass flat = true on a top-down or side-on map. */\nexport function directionFor(dx, dy, flat = false) {\n  if (!dx && !dy) return -1;\n  return ((Math.round(Math.atan2(flat ? dy : dy * 2, dx) / (Math.PI / 4)) % 8) + 8) % 8;\n}\n";
