// Seasons on the map (Dec 2026, Matthew: as on Woodland's Witcher campaign map). Presentation
// only: the season follows the turn number and changes nothing in the game. A skin turns them on
// with a "seasons" block (rules/<mod>/skin/skin.json):
//
//   "seasons": {
//     "turns": 2,                                   turns per season
//     "order": ["spring", "summer", "autumn", "winter"], "start": "spring",
//     "land": { "autumn": { "tint": "#a08a3a", "k": 0.16 } },   ground tint per season
//     "snowLine": { "winter": 0.42, "spring": 0.78 },          snow from this far towards the poles (0 equator, 1 pole)
//     "snowNoise": 0.16, "snow": { "colour": "#e4e9ec", "k": 0.82 }, "noSnow": ["desert"],
//     "swap": { "autumn": { "world-meadow-autumn": "" } },          stand-ins per season ("" draws nothing)
//     "snowSwap": { "world-paddock": "world-paddock-snow" },      stand-ins on any tile under snow
//     "thaw": { "winter": { "world-hill-0-winter": "world-hill-0-autumn" } }   stand-ins where the season's snow has not reached
//   }
//
// Scenery sprite ids may say {season} (the season's name) and {snow} ("snow" where the tile is
// under snow, else "green"); then the season's swap, then snowSwap or thaw.

import { fxRandom } from '../fxRandom.js';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

/** The season shown on turn `turn` (turn 1 is the first), or null if the skin has no seasons. */
export function seasonOf(cfg, turn) {
  if (!cfg) return null;
  const order = cfg.order?.length ? cfg.order : SEASONS;
  const len = Math.max(1, Math.floor(cfg.turns ?? 2));
  const start = Math.max(0, order.indexOf(cfg.start ?? order[0]));
  const n = Math.floor(Math.max(0, (Number.isFinite(turn) ? turn : 1) - 1) / len);
  return order[(start + n) % order.length];
}

/**
 * Which tiles lie under snow in a season: one flag per tile, by distance from the map's middle row
 * towards either edge, roughened per tile so the snow line is ragged. null when the season has none.
 */
export function snowCover(cfg, season, width, height) {
  const line = cfg?.snowLine?.[season];
  if (line === undefined || line === null || line >= 1.5) return null;
  const noise = cfg.snowNoise ?? 0.16;
  const out = new Uint8Array(width * height);
  const mid = height / 2;
  for (let r = 0; r < height; r += 1) {
    const lat = Math.abs(r + 0.5 - mid) / mid;
    for (let c = 0; c < width; c += 1) {
      const i = r * width + c;
      // Two scales of roughness: neighbouring tiles mostly agree, single tiles still break the line.
      const coarse = fxRandom(Math.floor(c / 3), Math.floor(r / 3), 613)();
      const fine = fxRandom(i, 617)();
      if (lat + (coarse * 0.7 + fine * 0.3 - 0.5) * noise * 2 > line) out[i] = 1;
    }
  }
  return out;
}

/** A scenery id for a season: {season} and {snow} filled in, then the season's swap table. */
export function seasonalId(id, cfg, season, snowy) {
  let out = id.replace('{season}', season ?? 'summer').replace('{snow}', snowy ? 'snow' : 'green');
  const pick = (table) => { if (table && Object.hasOwn(table, out)) out = table[out]; };
  if (season) pick(cfg?.swap?.[season]);
  if (snowy) pick(cfg?.snowSwap);
  else if (season) pick(cfg?.thaw?.[season]);
  return out || null;
}

/** "#rrggbb" as [r, g, b]. */
export const rgbOfHex = (h) => { const n = parseInt(String(h).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
