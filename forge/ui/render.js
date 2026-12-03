// Draws frames to canvases for the editor, the preview, the timeline and the exports.

import { composeGrid, colourGrid, frameSize, framesOf } from '../core/engine.js';
import { parseColour } from '../core/gif.js';
import { animsOf } from '../core/project.js';

/** One frame at 1 art pixel per screen pixel. Returns { canvas, grid, colours, clipped }. */
export function renderFrame(p, unitId, pose, { hidden = null, canvas = null } = {}) {
  const c = composeGrid(p, unitId, pose, hidden);
  const colours = colourGrid(p, c.grid, pose.flash);
  const { cw, ch } = frameSize(p, unitId);
  const cv = canvas || document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const col = colours[y][x];
    if (!col) continue;
    const [r, g, b, a] = parseColour(col);
    const i = (y * cw + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = Math.round(a * 255);
  }
  ctx.putImageData(img, 0, 0);
  return { canvas: cv, grid: c.grid, colours, clipped: c.clipped };
}

/** Every frame of every animation of a unit, cached until the project changes. */
const cache = new Map();
let cacheFor = null;
export function unitFrames(p, unitId) {
  if (cacheFor !== p) { cache.clear(); cacheFor = p; }
  if (!cache.has(unitId)) {
    const out = {};
    for (const a of animsOf(p, unitId)) out[a] = framesOf(p, unitId, a).map((pose) => renderFrame(p, unitId, pose));
    cache.set(unitId, out);
  }
  return cache.get(unitId);
}
export function forgetFrames() { cache.clear(); cacheFor = null; }

/** Draw a 1x frame canvas scaled up with crisp pixels. */
export function blit(ctx, src, x, y, scale, alpha = 1) {
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  ctx.drawImage(src, x, y, src.width * scale, src.height * scale);
  ctx.globalAlpha = 1;
}

/** Frames that lose pixels past the canvas edge: [{ anim, index, clipped }]. */
export function clippedFrames(p, unitId) {
  const f = unitFrames(p, unitId); const out = [];
  for (const a of Object.keys(f)) f[a].forEach((r, i) => { if (r.clipped) out.push({ anim: a, index: i, clipped: r.clipped }); });
  return out;
}
