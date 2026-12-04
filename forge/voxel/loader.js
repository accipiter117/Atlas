// Sprite Forge 3D sheets in a game: load a unit when it first appears and draw its frames.
// Needs only the sheet (PNG) and its index (JSON) from forge/voxel/sheets/, never the renderer.
//
//   import { loadUnit, directionFor } from './forge/voxel/loader.js';
//   const poilu = await loadUnit('ww1-france-poilu');
//   const dir = directionFor(dx, dy, poilu.dirs);           // face where he is walking
//   poilu.draw(ctx, 'walk', dir, poilu.frameAt('walk', ms), x, y, 2); // feet at (x, y), 2x
//
// Units are cached, so asking twice costs nothing.

import { frameRect, directionFor, frameAt, recolour } from './core/sheet.js';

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
      let team = null;
      if (index.team?.image) { team = new Image(); team.src = new URL(index.team.image, base).href; }
      await Promise.all([image.decode(), team?.decode()]);
      const u = unitFrom(index, image, team);
      // A unit in layers (a tank and its turret): load both, and draw each facing its own way.
      if (index.split) {
        const [b, l] = await Promise.all([loadUnit(index.split.base, base), loadUnit(index.split.layer, base)]);
        u.layers = layered(index.split, b, l);
      }
      return u;
    })());
    cache.get(key).catch(() => cache.delete(key));
  }
  return cache.get(key);
}

/**
 * Draw a unit in layers: the base (a tank's hull) facing baseDir and the layer (its turret)
 * facing layerDir, the layer sitting on its pivot. Both play the same animation and frame.
 */
export function layered(split, base, layer) {
  return {
    base, layer, pivots: split.pivots,
    draw(ctx, anim, baseDir, layerDir, i, x, y, scale = 1) {
      const n = split.pivots.length; const bd = ((baseDir % n) + n) % n; const ld = ((layerDir % n) + n) % n;
      base.draw(ctx, anim, bd, i, x, y, scale);
      const [bx, by] = split.pivots[bd]; const [lx, ly] = split.pivots[ld];
      layer.draw(ctx, anim, ld, i, x + (bx - lx) * scale, y + (by - ly) * scale, scale);
    },
  };
}

/** The same, from an index and an image you already have (a test, a bundled sheet). */
export function unitFrom(index, image, teamImage = null) {
  const tints = new Map();
  return {
    /**
     * The same unit in a player's colour (#rrggbb): the team-colour pixels repainted from a ramp
     * of it. Units without player colours come back unchanged. Each colour is made once.
     */
    inColour(hex) {
      if (!teamImage || !hex) return this;
      if (!tints.has(hex)) {
        const w = image.width; const h = image.height;
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
        g.drawImage(image, 0, 0); const px = g.getImageData(0, 0, w, h);
        const m = document.createElement('canvas'); m.width = w; m.height = h; const mg = m.getContext('2d'); mg.drawImage(teamImage, 0, 0);
        recolour(px.data, mg.getImageData(0, 0, w, h).data, hex); g.putImageData(px, 0, 0);
        tints.set(hex, unitFrom(index, c));
      }
      return tints.get(hex);
    },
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
