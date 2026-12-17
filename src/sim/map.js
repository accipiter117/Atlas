// The map's storage and the questions everything else asks of it.
//
// A map is plain data, stored as flat arrays (one slot per tile) for speed
// and small saves:
//   terrain[i]  index into map.terrainIds
//   hills[i]    1 if the tile is hilly
//   feature[i]  index into map.featureIds, or -1
//   resource[i] index into map.resourceIds, or -1
//   river[i]    six bits, one per hex edge (bit d set = a river runs along
//               the edge shared with the neighbour in direction d)
// Tiles are laid out in rows. Row r holds the hexes whose axial r equals r,
// and column c in that row is axial q = c - floor(r / 2), so the map is a
// rectangle on screen. Tile index is r * width + c (section 3.1).

import { DIRECTIONS } from '../core/hex.js';

/**
 * Change one hex of a map layer that commands share between states (terrain, hills, feature,
 * resource: commands.js FIXED_MAP_LAYERS). The layer is copied first, so earlier states (undo,
 * replays, the AI's looks ahead) keep theirs.
 */
export function setLayer(map, key, tile, value) {
  if (map[key][tile] === value) return;
  map[key] = map[key].slice();
  map[key][tile] = value;
}

export function tileIndex(map, q, r) {
  if (r < 0 || r >= map.height) return -1;
  const c = q + Math.floor(r / 2);
  if (c < 0 || c >= map.width) return -1;
  return r * map.width + c;
}

export function tileHex(map, i) {
  const r = Math.floor(i / map.width);
  const c = i - r * map.width;
  return { q: c - Math.floor(r / 2), r };
}

/** Neighbour tile indexes in the six directions (-1 off the map). */
export function neighbourTiles(map, i) {
  const { q, r } = tileHex(map, i);
  return DIRECTIONS.map((d) => tileIndex(map, q + d.q, r + d.r));
}

export function terrainOf(map, ruleset, i) {
  return ruleset.terrain[map.terrainIds[map.terrain[i]]];
}

export function isWater(map, ruleset, i) {
  return terrainOf(map, ruleset, i)?.water === true;
}

export function hasRiver(map, i) {
  return map.river[i] !== 0;
}

const NEIGHBOURS = new Map();

/** Neighbour lists for every tile, cached per map size (they depend only on width and height). */
export function neighbourCache(map) {
  const key = `${map.width}x${map.height}`;
  if (!NEIGHBOURS.has(key)) {
    const n = map.width * map.height;
    NEIGHBOURS.set(key, Array.from({ length: n }, (_, i) => neighbourTiles(map, i)));
  }
  return NEIGHBOURS.get(key);
}

/**
 * Is the resource on this hex worked as if improved? Its own improvement is built on it, or a
 * city centre stands on it (December 2026: settling on a resource counts as improving it).
 */
export function resourceImproved(state, ruleset, tile) {
  const map = state.map;
  if (!map || map.resource[tile] < 0) return false;
  const res = ruleset.resources?.[map.resourceIds[map.resource[tile]]];
  if (!res) return false;
  if (map.improvement && map.improvement[tile] >= 0 && map.improvementIds[map.improvement[tile]] === res.improvement) return true;
  const o = (state.owner ?? map.owner)?.[tile];
  const city = o !== null && o !== undefined ? state.cities?.[o] : null;
  if (city?.tile !== tile) return false;
  // A strategic resource counts only once its owner can see it (its revealing tech).
  if (!res.revealedBy) return true;
  const known = state.factions?.find((f) => f.id === city.faction)?.research?.known;
  return !known || known.includes(res.revealedBy);
}
