// Housing (docs/DISTRICTS.md 4.1, D2): a soft ceiling on growth. Where a city is founded (fresh
// water, the coast) and what it builds (an Aqueduct, a granary, farms and fishing boats around
// it) set how many people it can house; food surplus is cut as the city nears that number.
// All numbers in tuning.housing; a ruleset without it (or with it null) has no housing.
//
//   housing { freshWater, coastal, dry, aqueductFresh, aqueductDry, radius,
//             improvements: { farm: 0.5, ... }, growth: [[atLeast, factor], ...] }

import { neighbourCache } from './map.js';
import { distance } from './borders.js';
import { sumHook } from './effects/index.js';

const terrainId = (state, t) => state.map.terrainIds[state.map.terrain[t]];
const featureId = (state, t) => (state.map.feature[t] >= 0 ? state.map.featureIds[state.map.feature[t]] : null);

/** Is the city centre beside fresh water (a river on its edges, a lake or an oasis next to it)? */
export function hasFreshWater(state, city) {
  if (state.map.river[city.tile] !== 0) return true;
  return neighbourCache(state.map)[city.tile].some((j) => j >= 0 && (terrainId(state, j) === 'lake' || featureId(state, j) === 'oasis'));
}

/** Is the city centre on the coast (next to sea water)? */
export function isCoastal(state, ruleset, city) {
  return neighbourCache(state.map)[city.tile].some((j) => j >= 0 && ruleset.terrain[terrainId(state, j)]?.water && terrainId(state, j) !== 'lake');
}

/** The ruleset's housing rules, or null when it has none. */
export const housingRules = (ruleset) => ruleset.tuning?.housing ?? null;

/** A city's housing: { total, parts: [{ source, id?, amount }] }, or null without housing rules. */
export function housingOf(state, ruleset, city) {
  const h = housingRules(ruleset);
  if (!h) return null;
  const parts = [];
  const fresh = hasFreshWater(state, city);
  let water = fresh ? h.freshWater ?? 5 : isCoastal(state, ruleset, city) ? h.coastal ?? 3 : h.dry ?? 2;
  parts.push({ source: fresh ? 'freshWater' : water === (h.coastal ?? 3) ? 'coastal' : 'dry', amount: water });
  for (const d of city.districts ?? []) {
    if (!d.built || d.pillaged) continue;
    const def = ruleset.districts?.[d.id];
    const base = def?.replaces ?? d.id;
    if (base === 'aqueduct') {
      // An Aqueduct adds 2 with fresh water, or brings a dry or coastal city's water up to 6.
      const gain = fresh ? h.aqueductFresh ?? 2 : Math.max(0, (h.aqueductDry ?? 6) - water);
      if (gain) parts.push({ source: 'aqueduct', id: d.id, amount: gain });
    }
    if (def?.housing) parts.push({ source: 'district', id: d.id, amount: def.housing });
  }
  for (const b of city.buildings ?? []) {
    const def = ruleset.buildings?.[b] ?? ruleset.wonders?.[b];
    if (def?.district && (city.districts ?? []).some((d) => d.pillaged && (d.id === def.district || ruleset.districts?.[d.id]?.replaces === def.district))) continue;
    if (def?.housing) parts.push({ source: 'building', id: b, amount: def.housing });
  }
  // Farms, pastures, plantations, camps and boats on the city's land nearby: +0.5 each.
  const per = h.improvements ?? {};
  if (Object.keys(per).length && state.map.improvement) {
    let n = 0;
    for (let t = 0; t < (state.owner?.length ?? 0); t += 1) {
      if (state.owner[t] !== city.id || state.map.improvement[t] < 0) continue;
      const imp = state.map.improvementIds[state.map.improvement[t]];
      if (per[imp] && distance(state.map, city.tile, t) <= (h.radius ?? 3)) n += per[imp];
    }
    if (n) parts.push({ source: 'improvements', amount: n });
  }
  // December 2026: effects that add housing (the Hanging Gardens).
  const extra = state.factions ? sumHook('housing', state, ruleset, city.faction, { city }) : 0;
  if (extra) parts.push({ source: 'effects', amount: extra });
  const total = parts.reduce((a, p) => a + p.amount, 0);
  return { total, parts };
}

/** How much of a food surplus goes to growth at this housing and size (1 with room to spare). */
export function growthFactor(ruleset, housing, pop) {
  const h = housingRules(ruleset);
  if (!h || housing === null || housing === undefined) return 1;
  const room = Math.floor(housing) - pop;
  for (const [atLeast, factor] of h.growth ?? [[2, 1], [1, 0.5], [-4, 0.25]]) if (room >= atLeast) return factor;
  return 0;
}

/** How much housing an item would add to the city (the AI and the build list). */
export function housingGain(state, ruleset, city, item) {
  const now = housingOf(state, ruleset, city);
  if (!now) return 0;
  const next = { ...city, buildings: [...(city.buildings ?? [])], districts: [...(city.districts ?? [])] };
  if (item.kind === 'district') next.districts.push({ id: item.id, tile: item.tile ?? -1, built: true });
  else next.buildings.push(item.id);
  return housingOf(state, ruleset, next).total - now.total;
}
