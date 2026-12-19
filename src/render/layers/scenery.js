// Sprite Forge 3D scenery on the map (December 2026 depth pass, docs/DEPTH.md section 3).
//
// The Witcher campaign map's rendered scenery (mountains, hills, trees, reeds, dunes, farms,
// paddocks, orchards, fishing boats) drawn on Atlas's hexes in place of the code-drawn pixel
// props. Which sprites go where is data: a skin's "scenery" block (rules/<mod>/skin/skin.json):
//
//   "scenery": {
//     "path": "forge/voxel/sheets/", "scale": 2,
//     "rules": [
//       { "layer": "mountain", "terrain": ["snow", "tundra"], "sprites": ["world-blue-0-snow"], "count": 2 },
//       { "layer": "wood", "feature": "forest", "sprites": ["world-pine-0-green", "world-broad-0-summer"], "count": 5 },
//       { "layer": "improvement", "improvement": "farm", "sprites": ["world-farm-wheat-s-summer"], "count": 1 }
//     ]
//   }
//
// Layers: mountain, hill, wood (forest and jungle), ground (marsh, desert and the like, drawn
// first) and improvement. The first rule that fits a tile wins for its layer. A skin with no
// scenery (Killzone) keeps the pixel props. Sheets load the first time they are needed; until
// then the tile is simply bare. Placement is seeded by the tile (fxRandom), so the same map
// always looks the same, and nothing here touches the game.
//
// Small pieces such as Woodland's pixel trees can be scattered over the whole hex instead:
//   { "layer": "wood", ..., "place": "scatter", "step": 12, "density": 0.8, "inset": 0.86, "scale": 1.5, "jitter": false }
// a jittered grid every `step` world pixels, each point kept with chance `density`, inside the hex
// shrunk to `inset`; `scale` (world pixels per sheet pixel) replaces the skin's scale for the rule, and
// "jitter": false keeps every piece at exactly that size so the pixels stay crisp. Positions snap to
// `snap` world pixels (default 3, one art pixel). Sprite ids may name the season (see art/seasons.js).

import { fxRandom } from '../fxRandom.js';
import { HEX_SCREEN } from '../hexDraw.js';
import { seasonalId } from '../art/seasons.js';

const LAYERS = ['ground', 'hill', 'mountain', 'wood', 'improvement'];

/** Is a scenery rule a fit for tile i? */
function fits(rule, map, ruleset, i) {
  const t = map.terrainIds[map.terrain[i]];
  const f = map.feature[i] >= 0 ? map.featureIds[map.feature[i]] : null;
  const imp = map.improvement?.[i] >= 0 ? map.improvementIds[map.improvement[i]] : null;
  const list = (x) => (x === undefined ? null : Array.isArray(x) ? x : [x]);
  if (list(rule.terrain) && !list(rule.terrain).includes(t)) return false;
  if (rule.feature !== undefined && !list(rule.feature).includes(f)) return false;
  if (rule.improvement !== undefined && !list(rule.improvement).includes(imp)) return false;
  const role = ruleset.terrain[t]?.mapgen?.role ?? (ruleset.terrain[t]?.water ? 'ocean' : 'land');
  if (rule.layer === 'mountain' && role !== 'mountain') return false;
  if (rule.layer === 'hill' && (!map.hills[i] || role === 'mountain')) return false;
  if (rule.layer === 'wood' && !f) return false;
  if (rule.layer === 'improvement' && !imp) return false;
  if (rule.chance !== undefined && fxRandom(i, 977)() >= rule.chance) return false;
  return true;
}

/**
 * scenery: the skin's block. load(id) returns a promise of { index, image } for a forge sheet.
 * onReady() is called when a sheet arrives (the map redraws).
 */
export function createScenery(scenery, ruleset, { load, onReady = () => {}, seasons = null }) {
  const rules = (scenery?.rules ?? []).filter((r) => LAYERS.includes(r.layer) && r.sprites?.length);
  const scale = scenery?.scale ?? 2;
  const sheets = new Map(); // id -> { index, image } once loaded, null while loading
  const plans = new Map(); // tile -> [{ id, x, y, k }] in back-to-front order
  let mapRef = null;
  let season = null; // the season on show, and which tiles lie under snow (art/seasons.js)
  let snowy = null;

  /** The rule for a tile's layer, or null. */
  const ruleFor = (map, i, layer) => rules.find((r) => r.layer === layer && fits(r, map, ruleset, i)) ?? null;

  /** Does the scenery draw this layer on tile i (so the pixel props leave it out)? Cached per tile. */
  const coverCache = new Map();
  let coverMap = null;
  function covers(map, i, layer) {
    if (map.terrain[i] < 0) return false;
    if (coverMap !== map) { coverCache.clear(); coverMap = map; }
    let c = coverCache.get(i);
    if (!c) { c = Object.fromEntries(LAYERS.map((l) => [l, ruleFor(map, i, l) !== null])); coverCache.set(i, c); }
    return c[layer];
  }

  function sheet(id) {
    if (!sheets.has(id)) {
      sheets.set(id, null);
      load(id).then((s) => { sheets.set(id, s); onReady(); }).catch(() => { /* bare tile: no art for it */ });
    }
    return sheets.get(id);
  }

  /** Where each sprite of a tile stands: offsets from the hex centre in world pixels. */
  function plan(map, i) {
    if (mapRef !== map) { plans.clear(); mapRef = map; }
    if (plans.has(i)) return plans.get(i);
    const out = [];
    const R = HEX_SCREEN;
    for (const layer of LAYERS) {
      const rule = ruleFor(map, i, layer);
      if (!rule) continue;
      const rand = fxRandom(i, 401 + LAYERS.indexOf(layer));
      const [lo, hi] = Array.isArray(rule.count) ? rule.count : [rule.count ?? 1, rule.count ?? 1];
      const n = lo + Math.floor(rand() * (hi - lo + 1));
      const spread = rule.spread ?? (layer === 'wood' ? 0.62 : layer === 'mountain' ? 0.34 : 0.3);
      const sc = rule.scale ?? scale;
      if (rule.place === 'scatter') {
        // A jittered grid over the hex (pointy-top: inside when |x| <= 0.866 R and |x| / 1.732 + |y| <= R).
        const step = rule.step ?? 12;
        const inset = (rule.inset ?? 0.86) * R;
        const snap = rule.snap ?? 3;
        const sn = (v) => Math.round(v / snap) * snap;
        for (let gy = -inset; gy <= inset; gy += step * 0.9) {
          for (let gx = -inset; gx <= inset; gx += step) {
            const x = gx + (rand() - 0.5) * step * 0.9;
            const y = gy + (rand() - 0.5) * step * 0.7;
            const keep = rand() < (rule.density ?? 0.8);
            const id = rule.sprites[Math.floor(rand() * rule.sprites.length)];
            const frame = Math.floor(rand() * 4);
            if (!keep || Math.abs(x) > inset * 0.866 || Math.abs(x) / 1.732 + Math.abs(y) > inset) continue;
            out.push({ layer, id, x: sn(x), y: sn(y), k: rule.size ?? 1, s: sc, frame });
          }
        }
        continue;
      }
      for (let k = 0; k < n; k += 1) {
        // Spread evenly round the centre (the first one in the middle for a single big piece).
        const a = (k / n) * Math.PI * 2 + rand() * 0.9;
        const d = n === 1 ? rand() * 0.12 : (0.35 + rand() * 0.65) * spread;
        const big = layer === 'mountain' && k === n - 1;
        out.push({
          layer, id: rule.sprites[Math.floor(rand() * rule.sprites.length)],
          x: n === 1 || big ? (rand() - 0.5) * R * 0.15 : Math.cos(a) * d * R,
          y: n === 1 || big ? R * 0.18 : Math.sin(a) * d * R * 0.75 + R * 0.05,
          k: (rule.size ?? 1) * (layer === 'mountain' && !big ? 0.78 : 1) * (rule.jitter === false ? 1 : 0.9 + rand() * 0.2),
          s: sc,
          frame: Math.floor(rand() * 4),
        });
      }
    }
    // Back to front within the tile; ground pieces always first.
    const groundFirst = (p) => (p.layer === 'ground' ? 0 : 1);
    out.sort((p, q) => groundFirst(p) - groundFirst(q) || p.y - q.y);
    plans.set(i, out);
    return out;
  }

  /** Forget a tile's plan (its wood was cut, an improvement built). */
  function forget(tiles) { for (const i of tiles) { plans.delete(i); coverCache.delete(i); } }

  /**
   * Draw tile i's scenery. cx, cy: the hex centre in world pixels; sway: a wood in a gust plays
   * its sway frames. Returns false when a sheet is still loading.
   */
  function drawTile(ctx, cam, map, i, cx, cy, sway = false, now = 0) {
    let all = true;
    const cold = Boolean(snowy?.[i]);
    for (const p of plan(map, i)) {
      const id = seasonalId(p.id, seasons, season, cold);
      if (!id) continue;
      const s = sheet(id);
      if (!s) { all = false; continue; }
      const a = s.index.anims.idle ?? s.index.anims.walk;
      const n = sway && a.length > 1 ? Math.floor(now / (a.ms ?? 200) + p.frame) % a.length : 0;
      const col = a.cols ? a.cols[n] : n;
      const k = p.s * p.k * cam.zoom;
      ctx.drawImage(s.image, col * a.frame.w, a.y, a.frame.w, a.frame.h,
        Math.round((cx + p.x - cam.x) * cam.zoom - a.origin.x * k), Math.round((cy + p.y - cam.y) * cam.zoom - a.origin.y * k),
        Math.ceil(a.frame.w * k), Math.ceil(a.frame.h * k));
    }
    return all;
  }

  /** Show a season (null for none): name, and one snow flag per tile (or null). */
  function setSeason(name, cover = null) { season = name; snowy = cover; }

  return { on: rules.length > 0, covers, drawTile, forget, setSeason };
}
