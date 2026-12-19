// The terrain layer, cached in chunks of 16 x 16 hexes (sections 3.1 and 11.6
// of docs/PLAN.md), redrawn for the graphics overhaul G3 (docs/OVERHAUL.md 4.1).
//
// Each chunk is drawn once at pixel-art resolution into its own offscreen
// canvas, then every frame only copies the chunks on screen, scaled up with
// smoothing off, so panning costs the same as before. Building a chunk:
//
//   1. The ground, pixel by pixel: each pixel finds its hex and the nearest
//      hex edge, and close to an edge it dithers into the neighbour's colour
//      (an ordered 4x4 pattern anchored to the world, so chunks meet
//      seamlessly). Water meeting land gets a line of foam on the water side
//      and a fringe of beach on the land side; deep and shallow water blend.
//      Explored land fraying into unexplored land (or the world's edge) is
//      left see-through, so the parchment drawn behind shows through.
//   2. Ground patterns, rivers (wider towards the sea, with a light centre)
//      and dirt roads with stones and bridges.
//   3. Props, row by row from the back: hills, mountains and trees, lit from
//      the top left and taller than their hex, so they overlap the row behind.
//   4. Improvements. (Resources are tokens drawn each frame at screen resolution: layers/overlays.js.)
//
// The strategic view (below 60% zoom) uses a second, simpler set of chunks:
// the blended ground and rivers only.

import { HEX_ART, ART_SCALE, SQRT3, cornerOffsets, edgeCorners } from '../hexDraw.js';
import { placeholderColour, drawTerrainPattern, drawFeature, shade } from '../art/placeholders.js';
import { drawMountain, drawHillMounds, drawTrees, drawImprovementArt } from '../art/terrainProps.js';
import { neighbourCache } from '../../sim/index.js';
import { fxRandom } from '../fxRandom.js';

export const CHUNK = 16;
// Props may rise this many art pixels above the top of their hex.
const PROP_TOP = 10;
const BLEND = 3;       // art pixels either side of an edge where two land terrains mix
const WATER_BLEND = 4; // the same between deep and shallow water
const FRAY = 3;        // how far explored land frays into the unexplored
const FOG_BLEND = 4;   // art pixels either side of an edge where the fog of war dithers out (G9)
const FOG_RGBA = [28, 30, 36, 133]; // the fog wash over land you have seen but cannot see now
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const D = SQRT3 * HEX_ART; // distance between neighbouring hex centres, in art pixels
const INNER2 = (D / 2 - Math.max(BLEND, WATER_BLEND, FRAY, 4)) ** 2; // closer than this to the centre, no edge is near

/** Centre of a tile in art pixels (unscaled), matching hexDraw.tileCentre / ART_SCALE. */
function artCentre(map, i) {
  const r = Math.floor(i / map.width);
  const c = i - r * map.width;
  return { x: SQRT3 * HEX_ART * (c + (r % 2) / 2) + (SQRT3 * HEX_ART) / 2, y: 1.5 * HEX_ART * r + HEX_ART };
}

/** Any CSS colour as [r, g, b] (via a canvas, so hsl() placeholders work too). */
function rgbOf(doc, colour) {
  let hex = colour;
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    const probe = doc.createElement('canvas').getContext('2d');
    probe.fillStyle = '#000000';
    probe.fillStyle = colour;
    hex = probe.fillStyle;
  }
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return [128, 128, 128];
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
const hexOf = ([r, g, b]) => `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
const mixRgb = (a, b, k) => a.map((v, n) => Math.round(v + (b[n] - v) * k));

export function createTerrainLayer(doc, initialMap, ruleset, registry, art = null, scenery = null) {
  let map = initialMap;
  const chunksX = Math.ceil(map.width / CHUNK);
  const chunksY = Math.ceil(map.height / CHUNK);
  const cache = new Map();
  const colourOf = (group, id) => placeholderColour(registry, group, id);
  // K7: a world's own look (worlds.art): its land and water blended towards a tint.
  const tint = art?.tint ? rgbOf(doc, art.tint) : null;
  const tinted = (id, rgb) => (tint ? mixRgb(rgb, tint, ruleset.terrain[id]?.water ? art.water ?? 0 : art.land ?? 0.5) : rgb);
  const terrainColour = map.terrainIds.map((id) => hexOf(tinted(id, rgbOf(doc, colourOf('terrain', id)))));
  const terrainRgb = terrainColour.map((c) => rgbOf(doc, c));
  const featureColour = map.featureIds.map((id) => (tint ? hexOf(mixRgb(rgbOf(doc, colourOf('feature', id)), tint, art.land ?? 0.5)) : colourOf('feature', id)));
  const roles = map.terrainIds.map((id) => ruleset.terrain[id]?.mapgen?.role ?? (ruleset.terrain[id]?.water ? 'ocean' : 'land'));
  const water = map.terrainIds.map((id) => ruleset.terrain[id]?.water === true);
  // K11: how a terrain is drawn (its look) and which ambient effect plays on it, from data; the
  // ancient terrains' own ids stand in when a terrain names neither.
  const LEGACY_AMBIENT = { grassland: 'grass', plains: 'grass', desert: 'desert', snow: 'snow', tundra: 'tundra' };
  const lookOf = (id) => ruleset.terrain[id]?.look ?? id;
  const ambientOf = (id) => ruleset.terrain[id]?.ambient ?? LEGACY_AMBIENT[id] ?? (ruleset.terrain[id]?.water ? 'water' : 'none');
  const mountain = roles.map((r) => r === 'mountain');
  const mapColour = (id) => colourOf('map', id);
  const foamRgb = rgbOf(doc, mapColour('foam'));
  const beachRgb = rgbOf(doc, mapColour('beach'));
  const snow = hexOf(rgbOf(doc, mapColour('snow')));
  const river = { edge: mapColour('river'), light: mapColour('riverLight') };
  const road = { track: mapColour('road'), stone: mapColour('roadStone'), bridge: mapColour('bridge') };
  const improvementColours = {
    ink: mapColour('ink'), crop: mapColour('crop'), spoil: mapColour('spoil'), timber: mapColour('timber'), metal: mapColour('metal'),
    fence: mapColour('fence'), bush: mapColour('bush'), stone: mapColour('stone'), hide: mapColour('hide'),
  };
  // Shallow water by the shore is a touch lighter than open water of the same kind.
  const shoreRgb = terrainRgb.map((c) => mixRgb(c, [255, 255, 255], 0.08));
  // Seasons (presentation only, skin "seasons"): each land tile's ground colour, tinted for the
  // season and whitened where snow lies. null: every tile keeps its terrain's own colour.
  let seasonRgb = null; // { tinted: rgb per terrain, snowed: rgb per terrain (null: never snowy), snowy: flag per tile }
  const tileRgb = (i) => {
    const t = map.terrain[i];
    if (!seasonRgb) return terrainRgb[t];
    return seasonRgb.snowy?.[i] && seasonRgb.snowed[t] ? seasonRgb.snowed[t] : seasonRgb.tinted[t];
  };

  const nbs = neighbourCache(map);
  // Neighbour offsets in art pixels, by direction (the same for every hex).
  const probe = Math.min(map.height - 2, 2) * map.width + Math.min(map.width - 2, 2);
  const pc = artCentre(map, probe);
  const delta = nbs[probe].map((j) => { const q = artCentre(map, j); return { x: q.x - pc.x, y: q.y - pc.y }; });
  const centres = new Float64Array(map.width * map.height * 2);
  for (let i = 0; i < map.width * map.height; i += 1) { const p = artCentre(map, i); centres[i * 2] = p.x; centres[i * 2 + 1] = p.y; }
  const nearWater = (i) => nbs[i].some((j) => j >= 0 && map.terrain[j] >= 0 && water[map.terrain[j]]);

  function bounds(cx, cy) {
    const c0 = cx * CHUNK;
    const r0 = cy * CHUNK;
    const x = SQRT3 * HEX_ART * c0 - 2;
    const y = 1.5 * HEX_ART * r0 - 2 - PROP_TOP;
    const w = SQRT3 * HEX_ART * (CHUNK + 1) + 4;
    const h = 1.5 * HEX_ART * CHUNK + HEX_ART * 0.5 + 4 + PROP_TOP;
    return { x: Math.floor(x), y: Math.floor(y), w: Math.ceil(w), h: Math.ceil(h) };
  }

  /** Step 1: the ground, blended and frayed, straight into pixels. */
  function ground(ctx, b) {
    const img = ctx.createImageData(b.w, b.h);
    const data = img.data;
    const W = map.width;
    const H = map.height;
    for (let py = 0; py < b.h; py += 1) {
      const Y = b.y + py;
      for (let px = 0; px < b.w; px += 1) {
        const X = b.x + px;
        // Which hex (pixelToHex in core/hex.js, inlined: this runs for every pixel).
        const ax = X + 0.5 - D / 2;
        const ay = Y + 0.5 - HEX_ART;
        const fq = ((SQRT3 / 3) * ax - ay / 3) / HEX_ART;
        const fr = ((2 / 3) * ay) / HEX_ART;
        const fs = -fq - fr;
        let q = Math.round(fq);
        let r = Math.round(fr);
        const rs = Math.round(fs);
        const eq = Math.abs(q - fq);
        const er = Math.abs(r - fr);
        const es = Math.abs(rs - fs);
        if (eq > er && eq > es) q = -r - rs;
        else if (er > es) r = -q - rs;
        const c = q + Math.floor(r / 2);
        if (r < 0 || r >= H || c < 0 || c >= W) continue;
        const i = r * W + c;
        const t = map.terrain[i];
        if (t < 0) continue;
        // The nearest edge: s = distance from the pixel to the edge shared with neighbour d.
        const dx = X + 0.5 - centres[i * 2];
        const dy = Y + 0.5 - centres[i * 2 + 1];
        let s = Infinity;
        let dir = 0;
        // Deep inside the hex nothing blends: skip the edge search.
        if (dx * dx + dy * dy < INNER2) {
          const k = (py * b.w + px) * 4;
          const rgb = tileRgb(i);
          data[k] = rgb[0];
          data[k + 1] = rgb[1];
          data[k + 2] = rgb[2];
          data[k + 3] = 255;
          continue;
        }
        for (let d = 0; d < 6; d += 1) {
          const sd = D / 2 - (dx * delta[d].x + dy * delta[d].y) / D;
          if (sd < s) { s = sd; dir = d; }
        }
        const j = nbs[i][dir];
        const tj = j >= 0 ? map.terrain[j] : -1;
        const B = BAYER[(Y & 3) * 4 + (X & 3)];
        let rgb = tileRgb(i);
        if (tj < 0) {
          // Fray into the unexplored (or the world's edge): leave it see-through.
          if (s < FRAY && B > s / FRAY) continue;
        } else if (water[t] && !water[tj]) {
          if (s < 1.25 && B < 0.8) rgb = foamRgb;
          else if (s < 4) rgb = shoreRgb[t];
        } else if (!water[t] && water[tj]) {
          if (s < 1.6 && B < 0.75 && !mountain[t]) rgb = mixRgb(beachRgb, rgb, 0.25);
        } else if (t !== tj) {
          const w = water[t] ? WATER_BLEND : BLEND;
          if (s < w && B < 0.5 * (1 - s / w)) rgb = tileRgb(j);
        }
        const k = (py * b.w + px) * 4;
        data[k] = rgb[0];
        data[k + 1] = rgb[1];
        data[k + 2] = rgb[2];
        data[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /** Rivers along hex edges: 3 pixels wide with a light centre, 4 where they meet the sea. */
  function rivers(ctx, b, tiles) {
    const corners = cornerOffsets(HEX_ART);
    ctx.lineCap = 'round';
    for (const pass of ['edge', 'light']) {
      ctx.strokeStyle = river[pass];
      for (const i of tiles) {
        if (!map.river[i] || map.terrain[i] < 0) continue;
        const p = artCentre(map, i);
        const wide = nearWater(i);
        ctx.lineWidth = pass === 'edge' ? (wide ? 4 : 3) : 1;
        for (let d = 0; d < 6; d += 1) {
          if (!(map.river[i] & (1 << d))) continue;
          const [a, c] = edgeCorners(d);
          ctx.beginPath();
          ctx.moveTo(p.x - b.x + corners[a].x, p.y - b.y + corners[a].y);
          ctx.lineTo(p.x - b.x + corners[c].x, p.y - b.y + corners[c].y);
          ctx.stroke();
        }
      }
    }
  }

  /** Dirt roads: a track from each road hex towards its road neighbours, stones along it, bridges over rivers. */
  function roads(ctx, b, tiles) {
    for (const i of tiles) {
      if (!map.road?.[i] || map.terrain[i] < 0) continue;
      const p = artCentre(map, i);
      const x0 = Math.round(p.x - b.x);
      const y0 = Math.round(p.y - b.y);
      const rand = fxRandom(i, 4242);
      let joined = false;
      for (let d = 0; d < 6; d += 1) {
        const j = nbs[i][d];
        if (j < 0 || !map.road[j] || map.terrain[j] < 0) continue;
        const q = artCentre(map, j);
        const mx = Math.round((p.x + q.x) / 2 - b.x);
        const my = Math.round((p.y + q.y) / 2 - b.y);
        ctx.strokeStyle = road.track;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(mx, my);
        ctx.stroke();
        ctx.fillStyle = road.stone;
        for (let n = 1; n < 3; n += 1) {
          const k = n / 3 + (rand() - 0.5) * 0.1;
          ctx.fillRect(Math.round(x0 + (mx - x0) * k), Math.round(y0 + (my - y0) * k), 1, 1);
        }
        // A bridge where the road crosses a river on this edge.
        if (map.river[i] & (1 << d)) {
          const nx = -(my - y0);
          const ny = mx - x0;
          const len = Math.hypot(nx, ny) || 1;
          ctx.strokeStyle = road.bridge;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(mx - (mx - x0) * 0.35, my - (my - y0) * 0.35);
          ctx.lineTo(mx + (mx - x0) * 0.2, my + (my - y0) * 0.2);
          ctx.stroke();
          ctx.fillStyle = shade(road.bridge, -0.2);
          ctx.fillRect(Math.round(mx + (nx / len) * 2.5) - 1, Math.round(my + (ny / len) * 2.5), 2, 1);
          ctx.fillRect(Math.round(mx - (nx / len) * 2.5) - 1, Math.round(my - (ny / len) * 2.5), 2, 1);
        }
        joined = true;
      }
      if (!joined) { ctx.fillStyle = road.track; ctx.fillRect(x0 - 2, y0 - 1, 4, 2); }
    }
  }

  const covered = (i, layer) => Boolean(scenery?.on && scenery.covers(map, i, layer));
  const anyScenery = (i) => Boolean(scenery?.on) && ['ground', 'hill', 'mountain', 'wood', 'improvement'].some((l) => scenery.covers(map, i, l));

  function build(cx, cy, simple) {
    const b = bounds(cx, cy);
    const canvas = doc.createElement('canvas');
    canvas.width = b.w;
    canvas.height = b.h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ground(ctx, b);
    // Every tile whose art can reach this chunk: one row and column beyond it each way.
    const tiles = [];
    for (let r = Math.max(0, cy * CHUNK - 1); r < Math.min(map.height, (cy + 1) * CHUNK + 1); r += 1) {
      for (let c = Math.max(0, cx * CHUNK - 1); c < Math.min(map.width, (cx + 1) * CHUNK + 1); c += 1) tiles.push(r * map.width + c);
    }
    const at = (i) => { const p = artCentre(map, i); return { x: Math.round(p.x - b.x), y: Math.round(p.y - b.y) }; };
    if (!simple) {
      for (const i of tiles) {
        const t = map.terrain[i];
        if (t < 0 || mountain[t]) continue;
        const p = at(i);
        drawTerrainPattern(ctx, p.x, p.y, HEX_ART - 2, map.terrainIds[t], roles[t], terrainColour[t], i, lookOf(map.terrainIds[t]));
        const f = map.feature[i];
        if (f >= 0 && !['forest', 'jungle'].includes(map.featureIds[f])) drawFeature(ctx, p.x, p.y, HEX_ART, map.featureIds[f], featureColour[f], i);
      }
    }
    rivers(ctx, b, tiles);
    if (simple) return { canvas, b };
    roads(ctx, b, tiles);
    // Props, back rows first (tiles are in row order).
    for (const i of tiles) {
      const t = map.terrain[i];
      if (t < 0) continue;
      const p = at(i);
      // Sprite Forge scenery (docs/DEPTH.md 3) draws its own mountains and hills, live.
      if (mountain[t]) { if (!covered(i, 'mountain')) drawMountain(ctx, p.x, p.y, terrainColour[t], snow, i); } else if (map.hills[i] && !covered(i, 'hill')) drawHillMounds(ctx, p.x, p.y, terrainColour[t], i);
      // (Woods are drawn live by drawWoods, so they can sway in the wind.)
    }
    for (const i of tiles) {
      if (map.terrain[i] < 0) continue;
      const p = at(i);
      if (map.improvement?.[i] >= 0 && !covered(i, 'improvement')) drawImprovementArt(ctx, p.x, p.y, map.improvementIds[map.improvement[i]], improvementColours);

    }
    return { canvas, b };
  }

  function chunk(cx, cy, simple) {
    const key = (cy * chunksX + cx) * 2 + (simple ? 1 : 0);
    if (!cache.has(key)) cache.set(key, build(cx, cy, simple));
    return cache.get(key);
  }

  /** Draw the visible chunks. `view` is the visible world rectangle at 100% zoom; `simple` is the strategic view. */
  function draw(ctx, cam, view, simple = false) {
    const scale = ART_SCALE * cam.zoom;
    for (let cy = 0; cy < chunksY; cy += 1) {
      for (let cx = 0; cx < chunksX; cx += 1) {
        const b = bounds(cx, cy);
        const wx = b.x * ART_SCALE;
        const wy = b.y * ART_SCALE;
        if (wx > view.x + view.w || wy > view.y + view.h || wx + b.w * ART_SCALE < view.x || wy + b.h * ART_SCALE < view.y) continue;
        const ch = chunk(cx, cy, simple);
        ctx.drawImage(ch.canvas, Math.round((wx - cam.x) * cam.zoom), Math.round((wy - cam.y) * cam.zoom), Math.ceil(b.w * scale), Math.ceil(b.h * scale));
      }
    }
  }

  // ---- Wind: swaying woods and grass, in gusts ----
  // Woods are not baked into the chunks: they are drawn live from small cached frames (still, or
  // one of 4 sway frames), back rows first, so a gust can sway them. A gust picks one tile and 1 or
  // 2 matching neighbours, and fades in and out over a few seconds; most of the map is still at
  // any moment. Grassland and plains gust together; woods (forest and jungle) gust on their own.
  const WOOD = ['forest', 'jungle'];
  const isWood = (j) => map.feature[j] >= 0 && WOOD.includes(map.featureIds[map.feature[j]]);
  const isGrass = (j) => map.terrain[j] >= 0 && ambientOf(map.terrainIds[map.terrain[j]]) === 'grass' && !isWood(j);
  const GUST = {
    wood: { every: 3200, chance: 0.09, salt: 41, member: isWood },
    grass: { every: 4000, chance: 0.08, salt: 43, member: isGrass },
  };
  // A gust's strength over its cycle (x from 0 to 1): it rises and falls over the first
  // GUST_SPAN, leaving room for the tiles it passes on to, a step later each.
  const GUST_SPAN = 0.7;
  const GUST_LAG = 0.14;
  const envelope = (x) => (x > 0 && x < GUST_SPAN ? Math.sin((Math.PI * x) / GUST_SPAN) : 0);
  // Downwind first: the wind blows from the west, so a gust passes on to its eastern neighbours.
  const downwind = (s, gust) => {
    return nbs[s].filter((j) => j >= 0 && gust.member(j)).sort((a, b) => artCentre(map, b).x - artCentre(map, a).x || a - b);
  };
  /**
   * How strongly a gust is blowing on tile i now (0 still, up to 1). Any tile can start a gust,
   * on its own if it has no matching neighbour; one that has them passes the gust on to 1 or 2
   * of them downwind, each a moment later, so the wind seems to sweep across.
   */
  function gustLevel(i, gust, now) {
    let best = 0;
    const consider = (s) => {
      const u = now / gust.every + fxRandom(s, gust.salt)();
      const rand = fxRandom(s * 13 + gust.salt, Math.floor(u));
      if (rand() > gust.chance) return;
      const phase = u % 1;
      if (s === i) { best = Math.max(best, envelope(phase)); return; }
      const mates = downwind(s, gust).slice(0, rand() < 0.5 ? 1 : 2);
      const k = mates.indexOf(i);
      if (k >= 0) best = Math.max(best, envelope(phase - GUST_LAG * (k + 1)));
    };
    consider(i);
    for (const j of nbs[i]) if (j >= 0 && gust.member(j)) consider(j);
    return best;
  }

  const propFrames = new Map();
  const TREE_BOX = Math.ceil(HEX_ART * 2 + 6);
  const PROP_BOX = Math.ceil(HEX_ART * 3 + 8);
  function cached(key, box, paint) {
    if (!propFrames.has(key)) {
      const c = doc.createElement('canvas');
      c.width = box;
      c.height = box;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      paint(g, box / 2);
      propFrames.set(key, c);
    }
    return propFrames.get(key);
  }
  // frame: 0 to 3 swaying, or null for still trees.
  const woodFrame = (i, frame) => cached(`w${i}:${frame}`, TREE_BOX, (g, m) => {
    const f = map.feature[i];
    drawTrees(g, m, m, HEX_ART, map.featureIds[f], featureColour[f], i, frame);
  });
  // A mountain or hill in front of a wood, redrawn over the wood's tree tops (as in the chunks).
  const frontProp = (i) => cached(`p${i}`, PROP_BOX, (g, m) => {
    const t = map.terrain[i];
    if (mountain[t]) drawMountain(g, m, m, terrainColour[t], snow, i);
    else drawHillMounds(g, m, m, terrainColour[t], i);
  });

  const improvementProp = (i) => cached(`i${i}:${map.improvement[i]}`, PROP_BOX, (g, m) => drawImprovementArt(g, m, m, map.improvementIds[map.improvement[i]], improvementColours));

  /** Draw every wood in view, swaying where a gust blows (in sight only), still otherwise. */
  function drawWoods(ctx, cam, view, now, still = false, fog = null) {
    const rowH = HEX_ART * ART_SCALE * 1.5;
    const colW = D * ART_SCALE;
    const r0 = Math.max(0, Math.floor(view.y / rowH) - 1);
    const r1 = Math.min(map.height - 1, Math.ceil((view.y + view.h) / rowH) + 2);
    const c0 = Math.max(0, Math.floor(view.x / colW) - 1);
    const c1 = Math.min(map.width - 1, Math.ceil((view.x + view.w) / colW) + 1);
    const k = ART_SCALE * cam.zoom;
    const put = (img, p, box) => ctx.drawImage(img, Math.round(((p.x - box / 2) * ART_SCALE - cam.x) * cam.zoom), Math.round(((p.y - box / 2) * ART_SCALE - cam.y) * cam.zoom), Math.ceil(box * k), Math.ceil(box * k));
    ctx.imageSmoothingEnabled = false;
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const i = r * map.width + c;
        const t = map.terrain[i];
        if (t < 0) continue;
        // Sprite Forge scenery (docs/DEPTH.md 3): everything on the tile, back to front, live.
        if (anyScenery(i)) {
          if (fog && fog[i] === 0) continue;
          const blowing = !still && (!fog || fog[i] === 2) && isWood(i) && gustLevel(i, GUST.wood, now) > 0.15;
          const p = artCentre(map, i);
          scenery.drawTile(ctx, cam, map, i, p.x * ART_SCALE, p.y * ART_SCALE, blowing, now);
          // Pixel woods the scenery does not cover still sway as before.
          if (isWood(i) && !covered(i, 'wood')) put(woodFrame(i, blowing ? Math.floor(now / 320) % 4 : null), p, TREE_BOX);
          continue;
        }
        if (isWood(i)) {
          const blowing = !still && (!fog || fog[i] === 2) && gustLevel(i, GUST.wood, now) > 0.15;
          put(woodFrame(i, blowing ? Math.floor(now / 320) % 4 : null), artCentre(map, i), TREE_BOX);
          // An improvement on a wood (a lumber camp) stays on top of its trees, as in the chunks.
          if (map.improvement?.[i] >= 0) put(improvementProp(i), artCentre(map, i), PROP_BOX);
        } else if ((mountain[t] || map.hills[i]) && r > 0 && !covered(i, mountain[t] ? 'mountain' : 'hill')) {
          // Tree tops of the rows behind reach down over this prop: draw it again on top.
          let behind = false;
          for (let dr = 1; dr <= 2 && !behind; dr += 1) {
            for (let dc = -1; dc <= 1 && !behind; dc += 1) {
              const rr = r - dr;
              const cc = c + dc;
              if (rr >= 0 && cc >= 0 && cc < map.width) behind = isWood(rr * map.width + cc);
            }
          }
          if (behind) put(frontProp(i), artCentre(map, i), PROP_BOX);
        }
      }
    }
  }

  /**
   * Ambient sparkle (cosmetic, only when motion is allowed): small pixels that come and go so
   * the map feels alive. Each kind of ground has its own recipe (AMBIENT): sun glints on the sea
   * and lakes (every 0.5 s), a few slow glints drifting along rivers, wisps of hot air rising off
   * desert, and glitter on snow and tundra. All the
   * randomness is fxRandom seeded by the tile and a time bucket, so nothing here touches the game.
   * `now` in ms.
   */
  const AMBIENT = {
    water: { every: 500, chance: 0.3, colour: 'rgba(255, 255, 255, 0.75)', w: 2, h: 1 },
    river: { every: 2600, chance: 0.35, colour: 'rgba(255, 255, 255, 0.75)' },
    desert: { every: 1800, chance: 0.1, colour: [255, 246, 214] },
    snow: { every: 450, chance: 0.28, colour: 'rgba(255, 255, 255, 0.9)', w: 1, h: 1 },
    tundra: { every: 600, chance: 0.1, colour: 'rgba(240, 248, 255, 0.7)', w: 1, h: 1 },
  };
  const tid = (t) => map.terrainIds[t];
  const fid = (f) => (f >= 0 ? map.featureIds[f] : null);
  // River edges: direction d of a hex points at its neighbour (0 east, then anticlockwise in 60s).
  const DIR_ANGLE = [0, -60, -120, 180, 120, 60].map((a) => (a * Math.PI) / 180);

  function drawSparkle(ctx, cam, view, fog, now) {
    const rowH = HEX_ART * ART_SCALE * 1.5;
    const colW = D * ART_SCALE;
    const r0 = Math.max(0, Math.floor(view.y / rowH) - 1);
    const r1 = Math.min(map.height - 1, Math.ceil((view.y + view.h) / rowH) + 1);
    const c0 = Math.max(0, Math.floor(view.x / colW) - 1);
    const c1 = Math.min(map.width - 1, Math.ceil((view.x + view.w) / colW) + 1);
    const px = Math.max(1, Math.round(ART_SCALE * cam.zoom));
    const dot = (ax, ay, w, h, colour) => {
      ctx.fillStyle = colour;
      ctx.fillRect(Math.round((ax * ART_SCALE - cam.x) * cam.zoom), Math.round((ay * ART_SCALE - cam.y) * cam.zoom), px * w, px * h);
    };
    // A scattered glint: in some time buckets, at a random spot of the hex.
    const scatter = (i, p, recipe, salt) => {
      const rand = fxRandom(i * 7 + salt, Math.floor(now / recipe.every));
      if (rand() > recipe.chance) return;
      const colour = recipe.colours ? recipe.colours[Math.floor(rand() * recipe.colours.length)] : recipe.colour;
      dot(p.x + (rand() - 0.5) * HEX_ART, p.y + (rand() - 0.5) * HEX_ART, recipe.w ?? 1, recipe.h ?? 1, colour);
    };
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const i = r * map.width + c;
        const t = map.terrain[i];
        if (t < 0 || (fog && fog[i] !== 2)) continue;
        const p = artCentre(map, i);
        const ground = ambientOf(tid(t));
        if (water[t]) { if (ground === 'water') scatter(i, p, AMBIENT.water, 0); else if (ground === 'snow') scatter(i, p, AMBIENT.snow, 3); continue; }
        const f = fid(map.feature[i]);
        // (Woods sway in drawWoods.)
        if (f === 'forest' || f === 'jungle') { /* swaying instead */ } else if (ground === 'desert') {
          // Heat rising: now and then a short wisp of pale air lifts off the sand and fades.
          const cycle = Math.floor(now / AMBIENT.desert.every);
          const rand = fxRandom(i * 7 + 2, cycle);
          if (rand() < AMBIENT.desert.chance) {
            const phase = (now % AMBIENT.desert.every) / AMBIENT.desert.every;
            const x0 = p.x + (rand() - 0.5) * HEX_ART;
            const y0 = p.y + (rand() - 0.2) * HEX_ART * 0.6;
            const alpha = Math.sin(Math.PI * phase) * 0.55;
            const [cr, cg, cb] = AMBIENT.desert.colour;
            for (let k = 0; k < 3; k += 1) {
              const rise = phase * 7 + k * 2;
              dot(x0 + Math.sin(phase * Math.PI * 2 + k) * 0.8, y0 - rise, 1, 1, `rgba(${cr}, ${cg}, ${cb}, ${(alpha * (1 - k * 0.25)).toFixed(2)})`);
            }
          }
        } else if (isGrass(i)) {
          // Wind over grass: while a gust blows, blade tips in the tile's own shades catch the
          // light in a soft wave rolling across, fading in and out with the gust.
          const level = gustLevel(i, GUST.grass, now);
          if (level > 0.05) {
            const base = terrainColour[t];
            const tones = [shade(base, 0.16), shade(base, 0.08), shade(base, -0.1), shade(base, 0.22)];
            const rand = fxRandom(i, 31);
            ctx.globalAlpha = Math.min(1, level * 1.4);
            for (let k = 0; k < 9; k += 1) {
              const bx = p.x + (rand() - 0.5) * HEX_ART * 1.3;
              const by = p.y + (rand() - 0.5) * HEX_ART * 1.1;
              const seed = rand();
              const tone = tones[Math.floor(rand() * tones.length)];
              if (Math.sin(now / 1100 - bx / 9 + seed * 1.6) > 0.72) dot(bx, by, 1, 1, tone);
            }
            ctx.globalAlpha = 1;
          }
        } else if (ground === 'snow') scatter(i, p, AMBIENT.snow, 3);
        else if (ground === 'tundra') scatter(i, p, AMBIENT.tundra, 4);
        else if (ground === 'water') scatter(i, p, AMBIENT.tundra, 5); // K11: glints in a swamp's pools
        // Rivers: a glint drifting along each river edge of the hex.
        const bits = map.river?.[i] ?? 0;
        if (bits) {
          // Each edge is stored on both its hexes; draw it from one side only (directions 0 to 2).
          for (let d = 0; d < 3; d += 1) {
            if (!(bits & (1 << d))) continue;
            const offset = fxRandom(i, d)();
            const cycleR = Math.floor(now / AMBIENT.river.every + offset);
            if (fxRandom(i * 6 + d, cycleR)() > AMBIENT.river.chance) continue;
            const phase = ((now / AMBIENT.river.every + offset) % 1);
            const a = DIR_ANGLE[d];
            const mx = p.x + Math.cos(a) * (D / 2);
            const my = p.y + Math.sin(a) * (D / 2);
            const along = (phase - 0.5) * HEX_ART * 0.9;
            dot(mx - Math.sin(a) * along, my + Math.cos(a) * along, 1, 1, AMBIENT.river.colour);
          }
        }
      }
    }
  }

  // ---- The fog of war (graphics overhaul G9) ----
  // Drawn like the ground: per art pixel, in chunks, dithering across the edge between fogged
  // and visible hexes with the same world-anchored pattern, so no hex outline shows (at sea
  // above all). A chunk is rebuilt only when the fog over it changes.
  const fogCache = new Map();

  function fogSignature(fog, cx, cy) {
    let h = 2166136261;
    for (let r = Math.max(0, cy * CHUNK - 1); r < Math.min(map.height, (cy + 1) * CHUNK + 1); r += 1) {
      for (let c = Math.max(0, cx * CHUNK - 1); c < Math.min(map.width, (cx + 1) * CHUNK + 1); c += 1) {
        h = Math.imul(h ^ fog[r * map.width + c], 16777619);
      }
    }
    return h;
  }

  function buildFog(fog, cx, cy) {
    const b = bounds(cx, cy);
    const canvas = doc.createElement('canvas');
    canvas.width = b.w;
    canvas.height = b.h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(b.w, b.h);
    const data = img.data;
    const W = map.width;
    const H = map.height;
    let any = false;
    for (let py = 0; py < b.h; py += 1) {
      const Y = b.y + py;
      for (let px = 0; px < b.w; px += 1) {
        const X = b.x + px;
        const ax = X + 0.5 - D / 2;
        const ay = Y + 0.5 - HEX_ART;
        const fq = ((SQRT3 / 3) * ax - ay / 3) / HEX_ART;
        const fr = ((2 / 3) * ay) / HEX_ART;
        const fs = -fq - fr;
        let q = Math.round(fq);
        let r = Math.round(fr);
        const rs = Math.round(fs);
        const eq = Math.abs(q - fq);
        const er = Math.abs(r - fr);
        const es = Math.abs(rs - fs);
        if (eq > er && eq > es) q = -r - rs;
        else if (er > es) r = -q - rs;
        const c = q + Math.floor(r / 2);
        if (r < 0 || r >= H || c < 0 || c >= W) continue;
        // Only this chunk's own hexes: neighbouring chunks overlap by a column and a row, and
        // fog is see-through, so drawing a hex twice would darken it (a band at every seam).
        if (c < cx * CHUNK || c >= (cx + 1) * CHUNK || r < cy * CHUNK || r >= (cy + 1) * CHUNK) continue;
        const i = r * W + c;
        if (fog[i] === 0 || map.terrain[i] < 0) continue;
        const own = fog[i] === 1;
        const dx = X + 0.5 - centres[i * 2];
        const dy = Y + 0.5 - centres[i * 2 + 1];
        let fogged = own;
        if (dx * dx + dy * dy >= INNER2) {
          let s = Infinity;
          let dir = 0;
          for (let d = 0; d < 6; d += 1) {
            const sd = D / 2 - (dx * delta[d].x + dy * delta[d].y) / D;
            if (sd < s) { s = sd; dir = d; }
          }
          const j = nbs[i][dir];
          const B = BAYER[(Y & 3) * 4 + (X & 3)];
          if (j < 0 || fog[j] === 0 || map.terrain[j] < 0) {
            // The ground frays here into the parchment: leave the same pixels clear.
            if (s < FRAY && B > s / FRAY) continue;
          } else if ((fog[j] === 1) !== own && s < FOG_BLEND && B < 0.5 * (1 - s / FOG_BLEND)) {
            fogged = !own;
          }
        }
        if (!fogged) continue;
        const k = (py * b.w + px) * 4;
        data[k] = FOG_RGBA[0];
        data[k + 1] = FOG_RGBA[1];
        data[k + 2] = FOG_RGBA[2];
        data[k + 3] = FOG_RGBA[3];
        any = true;
      }
    }
    if (any) ctx.putImageData(img, 0, 0);
    return { canvas: any ? canvas : null, b };
  }

  /** Draw the fog of war over the chunks in view (fog: 0 unexplored, 1 seen before, 2 visible). */
  function drawFog(ctx, cam, view, fog) {
    if (!fog) return;
    const scale = ART_SCALE * cam.zoom;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let cy = 0; cy < chunksY; cy += 1) {
      for (let cx = 0; cx < chunksX; cx += 1) {
        const b = bounds(cx, cy);
        const wx = b.x * ART_SCALE;
        const wy = b.y * ART_SCALE;
        if (wx > view.x + view.w || wy > view.y + view.h || wx + b.w * ART_SCALE < view.x || wy + b.h * ART_SCALE < view.y) continue;
        const key = cy * chunksX + cx;
        const sig = fogSignature(fog, cx, cy);
        let ch = fogCache.get(key);
        if (!ch || ch.sig !== sig || ch.map !== map) { ch = { ...buildFog(fog, cx, cy), sig, map }; fogCache.set(key, ch); }
        if (ch.canvas) ctx.drawImage(ch.canvas, Math.round((wx - cam.x) * cam.zoom), Math.round((wy - cam.y) * cam.zoom), Math.ceil(b.w * scale), Math.ceil(b.h * scale));
      }
    }
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Swap in newer map data (more of it explored) and redraw only the chunks those tiles touch. */
  function update(newMap, changed) {
    map = newMap;
    // Woods cut or planted, improvements built: their live frames are drawn afresh.
    if (changed.length) propFrames.clear();
    scenery?.forget(changed);
    for (const i of changed) {
      const r = Math.floor(i / map.width);
      const c = i - r * map.width;
      // A tile also appears in the border of neighbouring chunks.
      for (const dr of [-1, 0, 1]) {
        for (const dc of [-1, 0, 1]) {
          const cy = Math.floor((r + dr) / CHUNK);
          const cx = Math.floor((c + dc) / CHUNK);
          if (cx >= 0 && cy >= 0 && cx < chunksX && cy < chunksY) {
            cache.delete((cy * chunksX + cx) * 2);
            cache.delete((cy * chunksX + cx) * 2 + 1);
          }
        }
      }
    }
  }

  /** Build one not-yet-built chunk near the view (call when the page is idle); false when there is none. */
  function prebuild(view, simple = false) {
    const margin = 1;
    for (let cy = 0; cy < chunksY; cy += 1) {
      for (let cx = 0; cx < chunksX; cx += 1) {
        if (cache.has((cy * chunksX + cx) * 2 + (simple ? 1 : 0))) continue;
        const b = bounds(cx, cy);
        const wx = b.x * ART_SCALE;
        const wy = b.y * ART_SCALE;
        const ww = b.w * ART_SCALE;
        const wh = b.h * ART_SCALE;
        if (wx > view.x + view.w + ww * margin || wy > view.y + view.h + wh * margin || wx + ww * (1 + margin) < view.x || wy + wh * (1 + margin) < view.y) continue;
        chunk(cx, cy, simple);
        return true;
      }
    }
    return false;
  }

  /**
   * A season's ground: tint { rgb, k } mixed into every land tile, snowy (one flag per tile) mixed
   * towards snow { rgb, k }. Pass null to go back to the terrains' own colours. Clears the drawn chunks.
   */
  function setSeason(season) {
    if (!season) { seasonRgb = null; cache.clear(); return; }
    const { tint = null, snowy = null, snow: sn = null, noSnow = [] } = season;
    const tinted = terrainRgb.map((c, t) => (tint && !water[t] && !mountain[t] ? mixRgb(c, tint.rgb, tint.k) : c));
    const snowed = tinted.map((c, t) => (sn && !water[t] && !noSnow.includes(map.terrainIds[t]) ? mixRgb(c, sn.rgb, sn.k) : null));
    seasonRgb = { tinted, snowed, snowy };
    cache.clear();
  }

  return { draw, drawWoods, drawSparkle, drawFog, update, prebuild, setSeason, chunkCount: chunksX * chunksY, builtCount: () => cache.size, shade };
}
