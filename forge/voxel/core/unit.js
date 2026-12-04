// Sprite Forge 3D (voxel) mode: a whole unit, every animation in every direction, and its sheet.
//
// prepare() puts a model together with its template (skeleton, frame, timelines) and its
// faction pack (palette and roles). renderUnit() draws every frame. sheetOf() lays the frames
// out in one image with an index a game can read:
//   rows: for each animation, one row per direction (E, SE, S, SW, W, NW, N, NE);
//   columns: the frames of that animation.
// Nothing here touches the page, so the tests run it in Node.

import { compile } from './shapes.js';
import { timelineFrames } from './skeleton.js';
import { renderFrame, rampsOf, DIRECTIONS, DIR_NAMES } from './render.js';

export const SHEET_FORMAT = 'sprite-forge-voxel-sheet/1';

export function prepare(model, template, pack) {
  if (model.template !== template.id) throw new Error(`${model.id} needs the ${model.template} template`);
  return {
    id: model.id, name: model.name, model, template,
    compiled: compile(model),
    skeleton: template.skeleton,
    ramps: rampsOf(pack.roles),
    palette: pack.palette,
    frame: model.frame || template.frame,
    scale: model.scale || template.scale || 1,
    timelines: { ...template.timelines, ...(model.timelines || {}) },
    speeds: { ...(template.speeds || {}), ...(model.speeds || {}) },
    credits: { licence: model.licence, credits: model.credits },
  };
}

/** Every frame: { anim: [dir][i] = { w, h, rows, clipped } }. */
export function renderUnit(u, { dirs = DIRECTIONS, anims = Object.keys(u.timelines) } = {}) {
  const out = {};
  for (const a of anims) {
    const poses = timelineFrames(u.timelines[a]);
    out[a] = Array.from({ length: dirs }, (_, d) => poses.map((pose) => renderFrame(u.compiled, u.skeleton, u.ramps, pose, { dir: d, frame: u.frame, scale: u.scale })));
  }
  return out;
}

/** The sheet as rows of palette letters, plus its index. */
export function sheetOf(u, rendered) {
  const { w, h, ox, oy } = u.frame;
  const anims = Object.keys(rendered);
  const cols = Math.max(...anims.map((a) => rendered[a][0].length));
  const dirs = rendered[anims[0]].length;
  const rows = [];
  const index = {
    format: SHEET_FORMAT, unit: u.id, name: u.name,
    frame: { w, h }, origin: { x: ox, y: oy },
    directions: DIR_NAMES.slice(0, dirs),
    anims: {},
    ...u.credits,
  };
  let row = 0;
  for (const a of anims) {
    index.anims[a] = { ms: u.speeds[a] || 120, length: rendered[a][0].length, loop: u.timelines[a].loop !== false, row };
    for (let d = 0; d < dirs; d++) {
      for (let y = 0; y < h; y++) rows.push(rendered[a][d].map((f) => f.rows[y]).join('').padEnd(cols * w, '.'));
      row++;
    }
  }
  index.size = { w: cols * w, h: rows.length };
  return { rows, index };
}

/** Where a frame sits in the sheet: { x, y, w, h }. dir is 0..7 or a name such as 'SW'. */
export function frameRect(index, anim, dir, i) {
  const a = index.anims[anim];
  const d = typeof dir === 'string' ? index.directions.indexOf(dir) : dir;
  const n = ((i % a.length) + a.length) % a.length;
  return { x: n * index.frame.w, y: (a.row + d) * index.frame.h, w: index.frame.w, h: index.frame.h };
}

/** The direction (0..7) to show for a movement on screen (dx right, dy down). */
export function directionFor(dx, dy) {
  const a = Math.atan2(dy, dx); // 0 = right, clockwise on screen
  return ((Math.round(a / (Math.PI / 4)) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
}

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
