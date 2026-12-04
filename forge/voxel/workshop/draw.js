// Sprite Forge 3D workshop: frames to canvases, and the frames to show.

import { W, prepared, timeline, model, tpl } from './state.js';
import { renderOne, toRGBA, frameOf, sideView } from '../core/unit.js';

const canvases = new Map();
/** A frame's letter rows as a 1x canvas (cached: the same rows draw the same picture). */
export function canvasOf(rows, palette) {
  const key = rows.join('\n');
  let c = canvases.get(key);
  if (!c) {
    if (canvases.size > 900) canvases.delete(canvases.keys().next().value);
    const img = toRGBA(rows, palette);
    c = document.createElement('canvas'); c.width = img.w; c.height = img.h;
    c.getContext('2d').putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
    canvases.set(key, c);
  }
  return c;
}

const frames = new Map();
/** One frame of the open unit (or another model), cached by the model and the frame asked for. */
export function frameFor(m, anim, dir, i) {
  // In side view every facing is the one side-on picture, facing right.
  const u = W.side ? sideView(prepared(m)) : prepared(m);
  if (W.side) dir = 0;
  const t = (m.timelines || {})[anim] || tpl(m).timelines[anim];
  const key = `${W.side ? 'side' : 'iso'}|${JSON.stringify(m)}|${JSON.stringify(t)}|${anim}|${dir}|${i}`;
  let f = frames.get(key);
  if (!f) {
    if (frames.size > 1500) frames.delete(frames.keys().next().value);
    f = renderOne(u, anim, dir % u.directions, i, t);
    frames.set(key, f);
  }
  return { f, u };
}

/** Draw a frame into a canvas with its feet on the canvas's ground line, at a whole scale. */
export function put(ctx, m, anim, dir, i, k, { clear = true, footY = null } = {}) {
  const { f, u } = frameFor(m, anim, dir, i);
  const box = frameOf(u, anim);
  const W2 = ctx.canvas.width; const H2 = ctx.canvas.height;
  ctx.imageSmoothingEnabled = false;
  if (clear) ctx.clearRect(0, 0, W2, H2);
  const fy = footY ?? H2 - 8 * k;
  ctx.drawImage(canvasOf(f.rows, u.palette), Math.round(W2 / 2 - box.ox * k), Math.round(fy - box.oy * k), box.w * k, box.h * k);
  return f;
}

/** How many frames the current animation has. */
export const frameCount = () => timeline().frames || timeline().keys.length;
export const openModel = () => model();
