// Natural wonders (December 2026, Civilization VI). At the start a few one-of-a-kind tiles are
// placed from the game's seed (tuning naturalWonders: landPer, max, apart, fromStarts) on the
// terrain each needs (naturalWonders.json). They sit in map.natural (tile -> id). A workable one
// adds its yields to the tile; each gives its effects to the city whose land it is in (scope
// thisCity unless the effect says otherwise), its tourism to its owner, and appeal to its
// neighbours. A volcanic one (Vesuvius) is one of the map's volcanoes.

import { createRng, forkSeed } from '../core/rng.js';
import { distance } from './borders.js';

const tun = (ruleset) => ruleset.tuning?.naturalWonders ?? null;

export function placeNaturalWonders(state, ruleset) {
  const t = tun(ruleset);
  const defs = Object.values(ruleset.naturalWonders ?? {});
  if (!t || !defs.length || !state.map) return;
  const map = state.map;
  const rng = createRng(forkSeed(state.setup?.seed ?? 0, 'naturalWonders'));
  let land = 0;
  for (let i = 0; i < map.terrain.length; i += 1) if (!ruleset.terrain[map.terrainIds[map.terrain[i]]]?.water) land += 1;
  const want = Math.min(t.max ?? 8, Math.max(t.min ?? 2, Math.floor(land / (t.landPer ?? 300))));
  const avoid = [...Object.values(state.units ?? {}).map((u) => u.tile), ...Object.values(state.cities ?? {}).map((c) => c.tile)];
  const placed = {};
  const order = rng.shuffle(defs.map((d) => d.id).sort());
  for (const id of order) {
    if (Object.keys(placed).length >= want) break;
    const def = ruleset.naturalWonders[id];
    const spots = [];
    for (let i = 0; i < map.terrain.length; i += 1) {
      if (!def.terrain.includes(map.terrainIds[map.terrain[i]]) || state.owner?.[i] !== null && state.owner?.[i] !== undefined) continue;
      if (map.resource?.[i] >= 0) continue;
      if (avoid.some((a) => distance(map, a, i) < (t.fromStarts ?? 4))) continue;
      if (Object.keys(placed).some((p) => distance(map, Number(p), i) < (t.apart ?? 6))) continue;
      spots.push(i);
    }
    if (!spots.length) continue;
    const tile = spots[Math.floor(rng.next() * spots.length)];
    placed[tile] = id;
    if (def.setTerrain && map.terrainIds.includes(def.setTerrain)) {
      map.terrain[tile] = map.terrainIds.indexOf(def.setTerrain);
      if (map.feature) map.feature[tile] = -1;
    }
  }
  map.natural = placed;
}

/** The natural wonder on a tile, or null. */
export const naturalAt = (state, ruleset, tile) => {
  const id = state.map?.natural?.[tile];
  return id ? ruleset.naturalWonders?.[id] ?? null : null;
};

/** The effects of the natural wonders in a faction's lands, each from its city. */
export function naturalEffects(state, ruleset, factionId) {
  const out = [];
  for (const [tile, id] of Object.entries(state.map?.natural ?? {})) {
    const owner = state.owner?.[Number(tile)];
    const city = owner !== null && owner !== undefined ? state.cities?.[owner] : null;
    if (!city || city.faction !== factionId) continue;
    for (const e of ruleset.naturalWonders?.[id]?.effects ?? []) out.push({ ...e, scope: e.scope ?? 'thisCity', source: { kind: 'natural', id, city: city.id } });
  }
  return out;
}

/** Tourism a faction earns from the natural wonders in its lands. */
export function naturalTourism(state, ruleset, factionId) {
  let n = 0;
  for (const [tile, id] of Object.entries(state.map?.natural ?? {})) {
    const owner = state.owner?.[Number(tile)];
    if (owner !== null && owner !== undefined && state.cities?.[owner]?.faction === factionId) n += ruleset.naturalWonders?.[id]?.tourism ?? 0;
  }
  return n;
}
