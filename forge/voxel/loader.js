// Sprite Forge 3D sheets in a game: load a unit when it first appears and draw its frames.
// Needs only the sheet (PNG) and its index (JSON) from forge/voxel/sheets/, never the renderer.
//
//   import { loadUnit, directionFor } from './forge/voxel/loader.js';
//   const poilu = await loadUnit('ww1-france-poilu');
//   const dir = directionFor(dx, dy, poilu.dirs);           // face where he is walking
//   poilu.draw(ctx, 'walk', dir, poilu.frameAt('walk', ms), x, y, 2); // feet at (x, y), 2x
//
// Units are cached, so asking twice costs nothing.

import { frameRect, directionFor, frameAt } from './core/sheet.js';

export { directionFor };
const cache = new Map();
const SHEETS = new URL('./sheets/', import.meta.url);

/** Load a unit's sheet and index: { id, index, image, dirs, anims, frameAt(anim, ms), draw(...) }. */
export function loadUnit(id, base = SHEETS) {
  const key = `${base}${id}`;
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      const r = await fetch(new URL(`${id}.json`, base));
      if (!r.ok) throw new Error(`No sheet for ${id} (${r.status})`);
      const index = await r.json();
      const image = new Image();
      image.src = new URL(index.image, base).href;
      await image.decode();
      return unitFrom(index, image);
    })());
    cache.get(key).catch(() => cache.delete(key));
  }
  return cache.get(key);
}

/** The same, from an index and an image you already have (a test, a bundled sheet). */
export function unitFrom(index, image) {
  return {
    id: index.unit, name: index.name, index, image,
    dirs: index.directions.length,
    anims: Object.keys(index.anims),
    frameAt: (anim, ms) => frameAt(index, anim, ms),
    /** Draw a frame with its ground point at (x, y), at a whole-number scale. */
    draw(ctx, anim, dir, i, x, y, scale = 1) {
      const f = frameRect(index, anim, dir, i);
      const left = Math.round(x - f.ox * scale); const top = Math.round(y - f.oy * scale);
      if (!f.flip) { ctx.drawImage(image, f.x, f.y, f.w, f.h, left, top, f.w * scale, f.h * scale); return; }
      // A mirrored facing: the stored frame drawn flipped left to right.
      ctx.save(); ctx.translate(left + f.w * scale, top); ctx.scale(-1, 1);
      ctx.drawImage(image, f.x, f.y, f.w, f.h, 0, 0, f.w * scale, f.h * scale); ctx.restore();
    },
  };
}
