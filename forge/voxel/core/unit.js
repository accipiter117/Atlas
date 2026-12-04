// Sprite Forge 3D (voxel) mode: a whole unit, every animation in every direction, and its sheet.
//
// prepare() puts a model together with its template (skeleton, frame, timelines), its parts
// library and its faction pack (palette and roles). renderUnit() draws every frame. sheetOf()
// lays the frames out in one image with an index a game can read (see sheet.js):
//   for each animation a band of rows, one row per direction, the frames left to right.
// An animation may have a frame of its own size (a death that ends lying full length needs a
// wider frame than standing). Nothing here touches the page, so the tests run it in Node.

import { compile } from './shapes.js';
import { timelineFrames } from './skeleton.js';
import { renderFrame, rampsOf, DIRECTIONS } from './render.js';
import { resolve } from './parts.js';
import { dirNames, frameRect, directionFor, frameAt } from './sheet.js';

export { frameRect, directionFor, frameAt };
export const SHEET_FORMAT = 'sprite-forge-voxel-sheet/2';

export function prepare(model, template, pack, library = null) {
  if (model.template !== template.id) throw new Error(`${model.id} needs the ${model.template} template`);
  const { parts, anchors } = resolve(model, library);
  const frame = model.frame || template.frame;
  return {
    id: model.id, name: model.name, model, template,
    compiled: compile({ parts }),
    anchors: { ...(template.anchors || {}), ...anchors },
    skeleton: template.skeleton,
    ramps: rampsOf(pack.roles),
    palette: pack.palette,
    frame,
    frames: { ...(template.frames || {}), ...(model.frames || {}) },
    scale: model.scale || template.scale || 1,
    directions: model.directions || template.directions || DIRECTIONS,
    timelines: { ...template.timelines, ...(model.timelines || {}) },
    speeds: { ...(template.speeds || {}), ...(model.speeds || {}) },
    credits: { licence: model.licence, credits: model.credits },
  };
}

/** The frame box for one animation: its own if the template gives one, else the unit's. */
export const frameOf = (u, anim) => u.frames[anim] || u.frame;

/** Every frame: { anim: [dir][i] = { w, h, rows, clipped } }. */
export function renderUnit(u, { dirs = u.directions, anims = Object.keys(u.timelines) } = {}) {
  const out = {};
  for (const a of anims) {
    const poses = timelineFrames(u.timelines[a]);
    out[a] = Array.from({ length: dirs }, (_, d) => poses.map((pose) => renderFrame(u.compiled, u.skeleton, u.ramps, pose, { dir: d, dirs, frame: frameOf(u, a), scale: u.scale, anchors: u.anchors })));
  }
  return out;
}

/** The sheet as rows of palette letters, plus its index. */
export function sheetOf(u, rendered) {
  const anims = Object.keys(rendered);
  const dirs = rendered[anims[0]].length;
  const width = Math.max(...anims.map((a) => rendered[a][0].length * frameOf(u, a).w));
  const rows = [];
  const index = { format: SHEET_FORMAT, unit: u.id, name: u.name, directions: dirNames(dirs), anims: {}, ...u.credits };
  for (const a of anims) {
    const { w, h, ox, oy } = frameOf(u, a);
    const t = u.timelines[a];
    index.anims[a] = { ms: u.speeds[a] || 120, length: rendered[a][0].length, loop: t.loop !== false, y: rows.length, frame: { w, h }, origin: { x: ox, y: oy } };
    for (let d = 0; d < dirs; d++) for (let y = 0; y < h; y++) rows.push(rendered[a][d].map((f) => f.rows[y]).join('').padEnd(width, '.'));
  }
  index.size = { w: width, h: rows.length };
  return { rows, index };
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
