// Appeal (docs/DISTRICTS.md 4.2, D2), a simple version of Civ VI's: how pleasant a tile is, from
// what lies next to it. Mountains, the coast, woods, wonders and some districts raise it; marsh,
// floodplains, jungle, mines, quarries and industry lower it. Later districts and improvements
// (the Neighbourhood, the Preserve's buildings) read it. Numbers in tuning.appeal.
//
//   appeal { terrain: { mountain: 1 }, water: 1, feature: { forest: 1, marsh: -1 },
//            improvement: { mine: -1 }, district: { holy_site: 1 }, wonder: 1,
//            bands: [[4, 'breathtaking'], [2, 'charming'], [-1, 'average'], [-3, 'uninviting']] }

import { neighbourCache } from './map.js';

/** A tile's appeal (a whole number), or 0 when the ruleset has no appeal rules. */
export function appealAt(state, ruleset, tile) {
  const a = ruleset.tuning?.appeal;
  if (!a) return 0;
  const map = state.map;
  const districts = new Map();
  for (const c of Object.values(state.cities ?? {})) for (const d of c.districts ?? []) if (d.built) districts.set(d.tile, ruleset.districts?.[d.id]?.replaces ?? d.id);
  let n = 0;
  for (const j of neighbourCache(map)[tile]) {
    if (j < 0) continue;
    const terrain = map.terrainIds[map.terrain[j]];
    n += a.terrain?.[terrain] ?? 0;
    if (ruleset.terrain[terrain]?.water) n += a.water ?? 0;
    if (map.feature[j] >= 0) n += a.feature?.[map.featureIds[map.feature[j]]] ?? 0;
    if (map.improvement && map.improvement[j] >= 0) n += a.improvement?.[map.improvementIds[map.improvement[j]]] ?? 0;
    if (districts.has(j)) n += a.district?.[districts.get(j)] ?? 0;
    if (state.wonderTiles?.[j]?.built) n += a.wonder ?? 0;
    if (map.natural?.[j]) n += a.naturalWonder ?? 2;
  }
  return n;
}

/** The band a value falls in: breathtaking, charming, average, uninviting or disgusting. */
export function appealBand(ruleset, value) {
  for (const [atLeast, band] of ruleset.tuning?.appeal?.bands ?? []) if (value >= atLeast) return band;
  return 'disgusting';
}
