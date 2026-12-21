// Yields (section 3.3), all computed in one place, in one order:
//   1. tiles: every worked tile (terrain + hills + feature + resource +
//      improvement, with a resource's improved yields when its improvement is
//      built, plus tileYield effects such as Egypt's floodplain food), with
//      the city centre raised to its minimum
//   2. flat bonuses: the city's own culture, buildings and wonders, their
//      adjacency bonuses, specialists, and yieldBonus effects
//   3. percentage bonuses, last, so a +10% applies to everything above:
//      yieldPercent and cityYieldPercent effects and the city's amenities
// Every effect goes through the registry in src/sim/effects.

import { districtYieldSources, districtAdjacency, buildingPillaged } from './districts.js';
import { neighbourCache, resourceImproved } from './map.js';
import { cityTradeYields } from './trade.js';
import { effectsFor, yieldHook, buildingDef } from './effects/index.js';
import { adjacencyBonus } from './buildings.js';
import { amenitiesFor } from './amenities.js';

export const YIELD_NAMES = Object.freeze(['food', 'production', 'gold', 'science', 'culture', 'faith']);

export const zero = () => ({ food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 });

function add(into, from, k = 1) {
  for (const y of YIELD_NAMES) if (from?.[y]) into[y] += from[y] * k;
  return into;
}

/** Effects that apply to a faction (kept for callers that only want the list). */
export function factionEffects(state, ruleset, factionId) {
  return effectsFor(state, ruleset, factionId);
}

/** What one tile yields to whoever works it, before any city-wide bonus. */
export function tileYields(state, ruleset, tile, effects = [], factionId = null) {
  const map = state.map;
  const out = zero();
  const terrainId = map.terrainIds[map.terrain[tile]];
  add(out, ruleset.terrain[terrainId]?.yields);
  if (map.hills[tile]) out.production += ruleset.tuning?.yields?.hillsProduction ?? 1;
  const featureId = map.feature[tile] >= 0 ? map.featureIds[map.feature[tile]] : null;
  if (featureId) add(out, ruleset.features[featureId]?.yields);
  const resourceId = map.resource[tile] >= 0 ? map.resourceIds[map.resource[tile]] : null;
  const resource = resourceId ? ruleset.resources[resourceId] : null;
  if (resource) add(out, resource.yields);
  const improvementId = map.improvement && map.improvement[tile] >= 0 ? map.improvementIds[map.improvement[tile]] : null;
  // December 2026: a city centre on a resource works it as if improved (its improved yields).
  const owner = (state.owner ?? map.owner)?.[tile];
  const centre = owner !== null && owner !== undefined && state.cities?.[owner]?.tile === tile;
  if (centre && resource && resource.improvement !== improvementId && resourceImproved(state, ruleset, tile)) add(out, resource.improvedYields);
  if (improvementId) {
    const imp = ruleset.improvements?.[improvementId];
    add(out, imp?.yields);
    if (resource?.improvement === improvementId) add(out, resource.improvedYields);
    // D2: the Fishery's food from each sea resource next to it.
    if (imp?.bonusPerSeaResource) {
      const n = neighbourCache(map)[tile].filter((j) => j >= 0 && map.resource[j] >= 0 && ruleset.terrain[map.terrainIds[map.terrain[j]]]?.water).length;
      add(out, imp.bonusPerSeaResource, n);
    }
  }
  // December 2026: a natural wonder's own yields.
  const nw = map.natural?.[tile] ? ruleset.naturalWonders?.[map.natural[tile]] : null;
  if (nw) add(out, nw.yields);
  if (effects.length) add(out, yieldHook('tileYield', state, ruleset, factionId, { tile, terrainId, featureId, resourceId, improvementId }, effects));
  // Silt left by a flood (docs/DEPTH.md 7).
  if (map.fertility?.[tile]) out.food += map.fertility[tile];
  // A city centre never yields less than the minimum (tuning cities.centreMinimum: 2 food,
  // 1 production), wherever it is settled; a better tile keeps its own higher yields.
  if (centre) for (const [k, min] of Object.entries(ruleset.tuning?.cities?.centreMinimum ?? {})) out[k] = Math.max(out[k] ?? 0, min);
  return out;
}

/**
 * A city's yields with every source listed, in the documented order.
 * @returns {{ sources: Array<{step, kind, id?, yields}>, total: object, eaten: number, surplus: number, amenities: object }}
 */
export function cityYields(state, ruleset, city, effects = effectsFor(state, ruleset, city.faction)) {
  const tuning = ruleset.tuning?.cities ?? {};
  const sources = [];

  // 1. Tiles.
  const tiles = zero();
  for (const t of [city.tile, ...city.worked]) {
    const y = tileYields(state, ruleset, t, effects, city.faction);
    if (t === city.tile) {
      for (const [k, min] of Object.entries(tuning.centreMinimum ?? {})) y[k] = Math.max(y[k], min);
    }
    add(tiles, y);
  }
  sources.push({ step: 1, kind: 'tiles', yields: tiles });

  // 2. Flat bonuses.
  if (tuning.baseCulture) sources.push({ step: 2, kind: 'city', yields: { ...zero(), culture: tuning.baseCulture } });
  // Every citizen adds a little science and culture (cities.perCitizen), as in Civ VI.
  if (tuning.perCitizen) {
    const per = add(zero(), tuning.perCitizen, city.pop);
    if (YIELD_NAMES.some((y) => per[y])) sources.push({ step: 2, kind: 'citizens', yields: per });
  }
  for (const b of city.buildings ?? []) {
    const def = buildingDef(ruleset, b);
    // D4: a pillaged district's buildings give nothing until it is repaired.
    if (buildingPillaged(ruleset, city, b)) continue;
    if (def?.yields) sources.push({ step: 2, kind: 'building', id: b, yields: add(zero(), def.yields) });
    // D2: per worked tile of a kind (the Shipyard: unimproved coast), and its district's adjacency again.
    if (def?.perWorkedTile) {
      const w = def.perWorkedTile;
      const n = city.worked.filter((t) => (!w.terrain || state.map.terrainIds[state.map.terrain[t]] === w.terrain) && (!w.unimproved || !(state.map.improvement?.[t] >= 0))).length;
      if (n) sources.push({ step: 2, kind: 'building', id: b, yields: add(zero(), w.yields, n) });
    }
    if (def?.districtAdjacencyAs && def.district) {
      const d = (city.districts ?? []).find((x) => x.built && (x.id === def.district || ruleset.districts?.[x.id]?.replaces === def.district));
      if (d) {
        const n = Object.values(districtAdjacency(state, ruleset, city, d.id, d.tile).total).reduce((a, v) => a + v, 0);
        if (n) sources.push({ step: 2, kind: 'building', id: b, yields: { ...zero(), [def.districtAdjacencyAs]: n } });
      }
    }
    for (const a of adjacencyBonus(state, ruleset, city, b)) {
      if (a.amount) sources.push({ step: 2, kind: 'adjacency', id: b, count: a.count, yields: { ...zero(), [a.yield]: a.amount } });
    }
  }
  // D1: built districts' own yields and their adjacency.
  for (const d of districtYieldSources(state, ruleset, city)) sources.push({ step: 2, ...d, yields: add(zero(), d.yields) });
  const perSpecialist = ruleset.tuning?.specialists?.yield ?? 2;
  for (const [y, n] of Object.entries(city.specialists ?? {})) {
    if (n > 0) sources.push({ step: 2, kind: 'specialists', count: n, yields: { ...zero(), [y]: n * perSpecialist } });
  }
  // Trade routes starting or ending here (phase 14).
  if (state.trade?.routes?.length) {
    const tr = cityTradeYields(state, ruleset, city, effects);
    if (Object.keys(tr).length) sources.push({ step: 2, kind: 'trade', yields: add(zero(), tr) });
  }
  const flat = yieldHook('cityFlat', state, ruleset, city.faction, { city }, effects);
  if (Object.keys(flat).length) sources.push({ step: 2, kind: 'effects', yields: add(zero(), flat) });

  const subtotal = zero();
  for (const s of sources) add(subtotal, s.yields);

  // 3. Percentages, last, on everything above.
  const percent = add(zero(), yieldHook('cityPercent', state, ruleset, city.faction, { city }, effects));
  const amenities = state.owner ? amenitiesFor(state, ruleset, city.faction)[city.id] : null;
  const mood = amenities?.threshold?.yieldPercent ?? 0;
  const total = zero();
  for (const y of YIELD_NAMES) {
    // Unhappiness cuts output, but never eats into the food citizens need.
    const p = percent[y] + (y === 'food' && mood < 0 ? 0 : mood);
    total[y] = subtotal[y] + (subtotal[y] * p) / 100;
    if (p) sources.push({ step: 3, kind: 'percent', percent: p, yields: { ...zero(), [y]: (subtotal[y] * p) / 100 } });
  }
  const eaten = city.pop * (tuning.foodPerCitizen ?? 2);
  return { sources, total, eaten, surplus: total.food - eaten, amenities };
}
