// Wonders on tiles (docs/DISTRICTS.md 5.1, D3): a wonder takes a tile for good, chosen when it
// is placed (its cost locked, as for a district), with its own placement rule from data. The tile
// gives no yields; a built wonder raises appeal and gives a Theatre Square next to it +2 culture.
// If a rival finishes the wonder first, the production becomes gold (claimWonder) and the tile
// is freed.
//
// state.wonderTiles: { tile: { id, city, built, cost } }, planned and built. Projects (the
// science victory's) are not placed: they are built in a Campus.
//
//   placement { terrain: [...], water, flat, hills, river, nextToDistrict, districtBuilding,
//               nextToImprovement, nextToResource }

import { neighbourCache, setLayer } from './map.js';
import { distance } from './borders.js';
import { knows } from './progression.js';
import { districtAt } from './districts.js';

/** Does this wonder go on a tile (a real wonder, not a project)? */
export const placesOnTile = (ruleset, id) => Boolean(ruleset.wonders?.[id] && !ruleset.wonders[id].project);

/** The tile a city has planned for a wonder, or null. */
export function plannedWonderTile(state, cityId, id) {
  for (const [t, w] of Object.entries(state.wonderTiles ?? {})) if (w.city === cityId && w.id === id && !w.built) return Number(t);
  return null;
}

const terrainId = (state, t) => state.map.terrainIds[state.map.terrain[t]];

/** Why the wonder can't go on this tile for this city (a code), or null. */
export function wonderPlacementProblem(state, ruleset, city, id, tile) {
  const def = ruleset.wonders?.[id];
  if (!def || def.project) return 'unknown';
  const map = state.map;
  if (!Number.isInteger(tile) || tile < 0 || tile >= map.width * map.height) return 'badTile';
  if (state.owner?.[tile] !== city.id) return 'notInBorders';
  if (tile === city.tile) return 'cityCentre';
  if (distance(map, city.tile, tile) > (ruleset.tuning?.districts?.radius ?? 3)) return 'tooFar';
  if (state.wonderTiles?.[tile] || districtAt(state, tile)) return 'occupied';
  if (state.map.works?.[tile]) return 'warWork';
  const tid = terrainId(state, tile);
  const terrain = ruleset.terrain[tid];
  const p = def.placement ?? {};
  if (!terrain || terrain.impassable || tid === 'mountain') return 'badTerrain';
  if (Boolean(p.water) !== Boolean(terrain.water)) return p.water ? 'needsWater' : 'badTerrain';
  const res = map.resource[tile] >= 0 ? ruleset.resources[map.resourceIds[map.resource[tile]]] : null;
  if (res && (res.class === 'strategic' || res.class === 'fuel' || res.class === 'luxury') && (!res.revealedBy || knows(state, city.faction, res.revealedBy))) return 'resource';
  if (p.terrain?.length && !p.terrain.includes(tid)) return 'badTerrain';
  // D4: on the shore (a water tile with land next to it), as Civ VI's Colossus and Great Lighthouse.
  if (p.shore && !neighbourCache(map)[tile].some((j) => j >= 0 && !ruleset.terrain[terrainId(state, j)]?.water)) return 'needsShore';
  if (p.flat && map.hills[tile]) return 'needsFlat';
  if (p.hills && !map.hills[tile]) return 'needsHills';
  if (p.river && map.river[tile] === 0) return 'needsRiver';
  const nbs = neighbourCache(map)[tile].filter((j) => j >= 0);
  // D4: on one of these features (Mont Saint-Michel: floodplains or marsh).
  if (p.feature?.length && !(map.feature[tile] >= 0 && p.feature.includes(map.featureIds[map.feature[tile]]))) return 'needsFeature';
  if (p.nextToDistrict === 'city_centre') {
    if (!nbs.includes(city.tile)) return 'needsCentre';
  } else if (p.nextToDistrict) {
    const ok = nbs.some((j) => {
      const d = districtAt(state, j);
      if (!d?.entry.built || d.city.id !== city.id) return false;
      if (d.entry.id !== p.nextToDistrict && ruleset.districts?.[d.entry.id]?.replaces !== p.nextToDistrict) return false;
      return !p.districtBuilding || [].concat(p.districtBuilding).some((b) => d.city.buildings.includes(b));
    });
    if (!ok) return 'needsDistrict';
  }
  if (p.nextToImprovement && !nbs.some((j) => map.improvement?.[j] >= 0 && map.improvementIds[map.improvement[j]] === p.nextToImprovement)) return 'needsImprovement';
  if (p.nextToResource && !nbs.some((j) => map.resource[j] >= 0 && map.resourceIds[map.resource[j]] === p.nextToResource)) return 'needsResource';
  return null;
}

/** Every tile where the city could place the wonder now (its planned tile, if it has one). */
export function validWonderTiles(state, ruleset, city, id) {
  const planned = plannedWonderTile(state, city.id, id);
  if (planned !== null) return [planned];
  const out = [];
  for (let t = 0; t < (state.owner?.length ?? 0); t += 1) if (state.owner[t] === city.id && !wonderPlacementProblem(state, ruleset, city, id, t)) out.push(t);
  return out;
}

/** The tile the computer (and the build list's suggestion) would use: the one that gives least up. */
export function bestWonderTile(state, ruleset, city, id, yieldsOf) {
  const tiles = validWonderTiles(state, ruleset, city, id);
  if (!tiles.length) return -1;
  let best = tiles[0];
  let lowest = Infinity;
  for (const t of tiles) {
    const y = yieldsOf(t);
    const sum = Object.values(y).reduce((a, b) => a + b, 0);
    if (sum < lowest || (sum === lowest && t < best)) { lowest = sum; best = t; }
  }
  return best;
}

/** Place (plan) a wonder: the tile is committed and cleared, the cost locked. */
export function placeWonder(state, ruleset, city, id, tile, cost) {
  const planned = plannedWonderTile(state, city.id, id);
  if (planned !== null) return planned;
  state.wonderTiles = { ...(state.wonderTiles ?? {}), [tile]: { id, city: city.id, built: false, cost } };
  const map = state.map;
  const f = map.feature[tile] >= 0 ? map.featureIds[map.feature[tile]] : null;
  if (f && (ruleset.tuning?.districts?.clears ?? ['forest', 'jungle', 'marsh']).includes(f)) setLayer(map, 'feature', tile, -1);
  if (map.resource[tile] >= 0 && ruleset.resources[map.resourceIds[map.resource[tile]]]?.class === 'bonus') setLayer(map, 'resource', tile, -1);
  if (map.improvement && map.improvement[tile] >= 0) map.improvement[tile] = -1;
  city.worked = (city.worked ?? []).filter((t) => t !== tile);
  city.locks = (city.locks ?? []).filter((t) => t !== tile);
  return tile;
}

/** The wonder is built: its tile is done (placing it first if it never was, as in a setup). */
export function completeWonderTile(state, ruleset, city, id, tile) {
  let at = plannedWonderTile(state, city.id, id);
  if (at === null && Number.isInteger(tile)) at = placeWonder(state, ruleset, city, id, tile, 0);
  if (at !== null) state.wonderTiles[at] = { ...state.wonderTiles[at], built: true };
}

/** A rival finished the wonder: every other city's plan for it is dropped and its tile freed. */
export function freeWonderTiles(state, id) {
  if (!state.wonderTiles) return;
  for (const [t, w] of Object.entries(state.wonderTiles)) if (w.id === id && !w.built) delete state.wonderTiles[t];
}
