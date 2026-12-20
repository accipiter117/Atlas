// Improvements and roads (section 3.4).
//
// Builders spend charges (tuning builders.charges) to build farms, mines and
// the rest. An improvement must suit the tile: its terrain and feature, hills
// if it needs them, or the tile's resource if that resource names it (a mine
// on iron needs no hills). Water improvements such as fishing boats are built
// from the shore on a neighbouring water hex. Roads cost no charge.

import { neighbourCache } from './map.js';
import { knows } from './progression.js';
import { workProblem, noteWork } from './war.js';
import { hasResource } from './cities.js';

export function improvementIndex(map, id) {
  return map.improvementIds ? map.improvementIds.indexOf(id) : -1;
}

/** Why this improvement cannot go on this tile for this faction (a code), or null. */
export function improvementProblem(state, ruleset, factionId, id, tile) {
  const def = ruleset.improvements?.[id];
  const map = state.map;
  if (!def) return 'unknown';
  if (def.requires?.tech && !knows(state, factionId, def.requires.tech)) return 'needsTech';
  if (def.requires?.civic) return 'needsCivic';
  // D4: a civ's own improvement (Persia's Pairidaeza).
  if (def.requires?.faction && state.factions.find((f) => f.id === factionId)?.civ !== def.requires.faction) return 'otherFaction';
  const terrainId = map.terrainIds[map.terrain[tile]];
  const terrain = ruleset.terrain[terrainId];
  if (!terrain || terrain.impassable) return 'badTile';
  if (Object.values(state.cities ?? {}).some((c) => c.tile === tile)) return 'cityTile';
  if (def.road) {
    if (terrain.water) return 'badTile';
    return map.road[tile] ? 'alreadyBuilt' : null;
  }
  // K3: war infrastructure goes wherever your side holds the ground, not only inside your borders.
  if (def.war) {
    const why = workProblem(state, ruleset, factionId, def, tile);
    if (why) return why;
  }
  if (!def.war) {
    const owner = state.owner?.[tile];
    if (owner === null || owner === undefined || state.cities[owner]?.faction !== factionId) return 'notYourLand';
  }
  // K3: a resource the builder's faction must have (an arc tower needs petrusite).
  if (def.requires?.resource && !hasResource(state, ruleset, factionId, def.requires.resource)) return 'needsResource';
  if (Boolean(def.water) !== Boolean(terrain.water)) return 'badTile';
  if (map.improvement[tile] === improvementIndex(map, id)) return 'alreadyBuilt';
  const resourceId = map.resource[tile] >= 0 ? map.resourceIds[map.resource[tile]] : null;
  const resource = resourceId ? ruleset.resources[resourceId] : null;
  if (resource?.improvement === id) return null; // the resource asks for exactly this
  // December 2026 (Matthew): a resource takes only its own improvement (no mine on marble hills:
  // stone and marble want a quarry); forts and roads still go anywhere.
  // (Only a resource you can see: iron or nitre you have not discovered does not stop a farm.)
  if (resource?.improvement && !def.defence && !def.war && !def.nextToSeaResource && (!resource.revealedBy || knows(state, factionId, resource.revealedBy))) return 'resourceImprovement';
  if (def.needsResource) return 'needsResource';
  // D2: the Fishery goes on water next to land and next to a sea resource (not on one).
  if (def.nextToSeaResource) {
    const nbs = neighbourCache(map)[tile].filter((j) => j >= 0);
    if (resource) return 'resource';
    if (!nbs.some((j) => !ruleset.terrain[map.terrainIds[map.terrain[j]]]?.water)) return 'needsShore';
    if (!nbs.some((j) => map.resource[j] >= 0 && ruleset.terrain[map.terrainIds[map.terrain[j]]]?.water)) return 'needsSeaResource';
  }
  if (def.needsHills && !map.hills[tile]) return 'needsHills';
  if (def.validTerrain && !def.validTerrain.includes(terrainId)) return 'badTerrain';
  const featureId = map.feature[tile] >= 0 ? map.featureIds[map.feature[tile]] : null;
  if (featureId && !(def.validFeatures ?? []).includes(featureId)) return 'badFeature';
  if (!featureId && def.validFeatures && !def.validTerrain) return 'badFeature';
  return null;
}

/** Hexes a builder on `tile` could improve: its own hex, and neighbouring water for water improvements. */
export function builderTargets(state, ruleset, id, tile) {
  const def = ruleset.improvements?.[id];
  if (def?.water) return neighbourCache(state.map)[tile].filter((j) => j >= 0);
  return [tile];
}

export function placeImprovement(state, ruleset, id, tile, faction = null) {
  const def = ruleset.improvements[id];
  if (def.road) { state.map.road[tile] = 1; return; }
  state.map.improvement[tile] = improvementIndex(state.map, id);
  if (def.war) noteWork(state, tile, faction);
  else if (state.map.works?.[tile]) delete state.map.works[tile];
}

/** Lay road on the shortest land path between two tiles (no road onto water or mountains). Returns the tiles roaded. */
export function roadBetween(state, ruleset, from, to) {
  const map = state.map;
  const nbs = neighbourCache(map);
  const ok = (t) => {
    const terrain = ruleset.terrain[map.terrainIds[map.terrain[t]]];
    return terrain && !terrain.water && !terrain.impassable;
  };
  const prev = new Map([[from, -1]]);
  const queue = [from];
  for (let h = 0; h < queue.length && !prev.has(to); h += 1) {
    for (const j of nbs[queue[h]]) if (j >= 0 && !prev.has(j) && ok(j)) { prev.set(j, queue[h]); queue.push(j); }
  }
  if (!prev.has(to)) return [];
  const tiles = [];
  for (let t = to; t !== -1; t = prev.get(t)) {
    if (!map.road[t]) { map.road[t] = 1; tiles.push(t); }
  }
  return tiles;
}

/**
 * December 2026: bring a saved game's improvements in line with the current rules when it is
 * loaded, so a rules change reaches a match in progress. An improvement on a resource that now
 * asks for a different one (a mine on marble, from before quarries took stone and marble) becomes
 * that resource's own improvement. Forts and war works are left alone. Returns how many changed.
 */
export function reconcileImprovements(state, ruleset) {
  const map = state.map;
  if (!map?.improvement || !map.improvementIds) return 0;
  let changed = 0;
  for (let i = 0; i < map.improvement.length; i += 1) {
    if (map.improvement[i] < 0 || map.resource[i] < 0) continue;
    const id = map.improvementIds[map.improvement[i]];
    const def = ruleset.improvements?.[id];
    const want = ruleset.resources?.[map.resourceIds[map.resource[i]]]?.improvement;
    if (!def || !want || want === id || def.defence || def.war || def.road) continue;
    if (!map.improvementIds.includes(want)) map.improvementIds.push(want);
    map.improvement[i] = map.improvementIds.indexOf(want);
    changed += 1;
  }
  return changed;
}
