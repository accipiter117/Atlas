// Districts (docs/DISTRICTS.md, D1): a city places districts on tiles around it, each earns an
// adjacency bonus from where it sits, and each holds its own buildings.
//
// A city's districts are city.districts: [{ id, tile, built, cost }], planned (built: false,
// its cost locked when placed) or built. The city centre is a district of its own, implied by
// the city's tile; buildings with no district field belong to it. All numbers live in data:
// districts.json (placement, adjacency, kind) and tuning.districts (limit, cost curve,
// discounts).
//
//   kind        specialty (counts towards the limit, once per city), exempt (no limit, once
//               per city), empire (once per empire), centre (the city centre, never placed)
//   placement   { water, nextToCentre, notNextToCentre, nextToAny: ['river', 'lake', 'oasis',
//               'mountain'], hills, flat }
//   adjacency   [{ yield, amount, per, from: { terrain, feature, resource, resourceClass,
//               improvement, district, anyDistrict, river, wonder, seaResource } }]
//               Minor bonuses (0.5) add up and the total is rounded down, as in Civ VI.
//   boostAdjacent   every specialty district next to this one gets this much of its own yield

import { neighbourCache, setLayer } from './map.js';
import { distance } from './borders.js';
import { knows, speedMultiplier } from './progression.js';
import { sumHook } from './effects/index.js';

const DEFAULT_LIMIT = { base: 1, every: 3 };

/** The district's definition, or null (the city centre is 'city_centre'). */
export const districtDef = (ruleset, id) => ruleset.districts?.[id] ?? null;

/** The city's districts (planned and built). */
export const districtsOf = (city) => city.districts ?? [];

/** Every district tile on the map: tile -> { city, entry }. City centres are not included. */
export function districtTiles(state) {
  const out = new Map();
  for (const c of Object.values(state.cities ?? {})) for (const d of districtsOf(c)) out.set(d.tile, { city: c, entry: d });
  return out;
}

/** The district a tile holds ({ city, entry }), or null. */
export function districtAt(state, tile) {
  for (const c of Object.values(state.cities ?? {})) for (const d of districtsOf(c)) if (d.tile === tile) return { city: c, entry: d };
  return null;
}

const kindOf = (def) => def?.kind ?? 'specialty';
const civOf = (state, factionId) => state.factions.find((f) => f.id === factionId)?.civ ?? null;

/** The district this faction builds for `id`: its unique version if it has one, else `id`. */
export function districtVersionOf(state, ruleset, factionId, id) {
  const civ = civOf(state, factionId);
  for (const d of Object.values(ruleset.districts ?? {})) if (d.replaces === id && d.requires?.faction === civ) return d.id;
  return id;
}

/** Does the city have a built district of this type (or a unique district that replaces it)? */
export function hasDistrict(ruleset, city, id) {
  if (id === 'city_centre') return true;
  return districtsOf(city).some((d) => d.built && (d.id === id || districtDef(ruleset, d.id)?.replaces === id));
}

/** How many specialty districts the city may have at its size: 1, then one more every 3 citizens. */
export function districtLimit(ruleset, city) {
  const t = { ...DEFAULT_LIMIT, ...(ruleset.tuning?.districts?.limit ?? {}) };
  return t.base + Math.floor(Math.max(0, city.pop - 1) / t.every);
}

/** The specialty districts the city has, planned or built. */
export const specialtyCount = (ruleset, city) => districtsOf(city).filter((d) => kindOf(districtDef(ruleset, d.id)) === 'specialty').length;

const terrainOf = (state, ruleset, t) => ruleset.terrain[state.map.terrainIds[state.map.terrain[t]]];
const featureOf = (state, t) => (state.map.feature[t] >= 0 ? state.map.featureIds[state.map.feature[t]] : null);
const resourceOf = (state, ruleset, t) => (state.map.resource[t] >= 0 ? ruleset.resources[state.map.resourceIds[state.map.resource[t]]] ?? null : null);
const isCentre = (state, t) => Object.values(state.cities ?? {}).some((c) => c.tile === t);

/**
 * Why the city can't place district `id` on `tile` (a refusal code), or null if it can. Checks the
 * tile only (borders, distance, terrain, neighbours); the tech, limit and once-per rules are in
 * districtProblem.
 */
export function placementProblem(state, ruleset, city, id, tile) {
  const def = districtDef(ruleset, id);
  if (!def || kindOf(def) === 'centre') return 'unknownDistrict';
  const map = state.map;
  if (!Number.isInteger(tile) || tile < 0 || tile >= map.width * map.height) return 'badTile';
  if (state.owner?.[tile] !== city.id) return 'notInBorders';
  if (tile === city.tile) return 'cityCentre';
  if (distance(map, city.tile, tile) > (ruleset.tuning?.districts?.radius ?? 3)) return 'tooFar';
  if (districtAt(state, tile) || state.wonderTiles?.[tile]) return 'occupied';
  if (state.map.works?.[tile]) return 'warWork';
  const terrain = terrainOf(state, ruleset, tile);
  if (!terrain || terrain.impassable || state.map.terrainIds[state.map.terrain[tile]] === 'mountain') return 'badTerrain';
  const p = def.placement ?? {};
  const nbs = neighbourCache(map)[tile].filter((j) => j >= 0);
  if (p.water) {
    if (!terrain.water) return 'needsWater';
    if (!nbs.some((j) => !terrainOf(state, ruleset, j)?.water)) return 'needsShore';
  } else if (terrain.water) return 'badTerrain';
  // Only resources the faction can see block a district (one still hidden by a tech does not).
  const res = resourceOf(state, ruleset, tile);
  if (res && (res.class === 'strategic' || res.class === 'fuel' || res.class === 'luxury') && (!res.revealedBy || knows(state, city.faction, res.revealedBy))) return 'resource';
  // Another city's centre next door (only one the faction has found: unexplored land hides it).
  const fog = state.fog?.[city.faction];
  for (const j of nbs) if (j !== city.tile && (!fog || fog[j] !== 0) && isCentre(state, j)) return 'nextToOtherCity';
  if (p.nextToCentre && !nbs.includes(city.tile)) return 'needsCentre';
  if (p.notNextToCentre && nbs.includes(city.tile)) return 'nextToCentre';
  if (p.hills && !map.hills[tile]) return 'needsHills';
  if (p.flat && map.hills[tile]) return 'needsFlat';
  if (p.nextToAny?.length) {
    const ok = p.nextToAny.some((k) => {
      if (k === 'river') return map.river[tile] !== 0;
      if (k === 'lake') return nbs.some((j) => state.map.terrainIds[state.map.terrain[j]] === 'lake');
      if (k === 'oasis') return nbs.some((j) => featureOf(state, j) === 'oasis');
      if (k === 'mountain') return nbs.some((j) => state.map.terrainIds[state.map.terrain[j]] === 'mountain');
      return false;
    });
    if (!ok) return 'needsWaterSource';
  }
  return null;
}

/**
 * Why the city can't start district `id` now (tech, once per city or empire, the limit), or null.
 * A district already planned in this city is always fine to keep building.
 */
export function districtProblem(state, ruleset, city, id) {
  const def = districtDef(ruleset, id);
  if (!def || kindOf(def) === 'centre') return 'unknownDistrict';
  const civ = civOf(state, city.faction);
  if (def.requires?.faction && def.requires.faction !== civ) return 'otherFaction';
  if (!def.requires?.faction && districtVersionOf(state, ruleset, city.faction, id) !== id) return 'replaced';
  if (def.inactive) return 'notYet';
  if (districtsOf(city).some((d) => d.id === id && !d.built)) return null;
  // A unique district skips its tech (docs/DISTRICTS.md 5.2), the rest need theirs.
  if (!def.requires?.faction || def.requires.tech) {
    if (def.requires?.tech && !knows(state, city.faction, def.requires.tech)) return 'needsTech';
    if (def.requires?.civic && !knows(state, city.faction, def.requires.civic, 'civics')) return 'needsCivic';
  }
  const base = def.replaces ?? id;
  if (districtsOf(city).some((d) => d.id === id || d.id === base || districtDef(ruleset, d.id)?.replaces === base)) return 'built';
  const kind = kindOf(def);
  if (kind === 'empire' || def.onePerEmpire) {
    for (const c of Object.values(state.cities)) if (c.faction === city.faction && districtsOf(c).some((d) => d.id === id)) return 'onePerEmpire';
  }
  if (kind === 'specialty' && specialtyCount(ruleset, city) >= districtLimit(ruleset, city)) return 'districtLimit';
  return null;
}

/** Every tile where the city could place district `id` now. */
export function validDistrictTiles(state, ruleset, city, id) {
  if (districtProblem(state, ruleset, city, id)) return [];
  const planned = districtsOf(city).find((d) => d.id === id && !d.built);
  if (planned) return [planned.tile];
  const out = [];
  for (let t = 0; t < (state.owner?.length ?? 0); t += 1) if (state.owner[t] === city.id && !placementProblem(state, ruleset, city, id, t)) out.push(t);
  return out;
}

/** Share of a tree known, counting only what lies in the game's era window (a theatre's start). */
function treeShare(state, ruleset, factionId, tree) {
  const all = Object.values(ruleset[tree] ?? {});
  if (!all.length) return 0;
  const eras = ruleset.eras ?? {};
  const from = eras[ruleset.tuning?.start?.grantErasBefore]?.index ?? -1;
  const inWindow = all.filter((x) => (eras[x.era]?.index ?? 0) >= from);
  if (!inWindow.length) return 0;
  return inWindow.filter((x) => knows(state, factionId, x.id, tree)).length / inWindow.length;
}

/**
 * What the next district of this type costs the faction: base x (1 + costScale x progress), with
 * progress the greater share of the tech or civics tree known; 40% off (25% for once-per-empire
 * districts) for a type built fewer times than the faction's average; then cost effects and the
 * game speed.
 */
export function districtCost(state, ruleset, city, id) {
  const def = districtDef(ruleset, id);
  if (!def) return 1;
  const t = ruleset.tuning?.districts ?? {};
  const progress = Math.max(treeShare(state, ruleset, city.faction, 'techs'), treeShare(state, ruleset, city.faction, 'civics'));
  let cost = def.cost * (1 + (t.costScale ?? 4) * progress);
  const kind = kindOf(def);
  if (kind === 'specialty' || kind === 'empire') {
    const counts = new Map();
    for (const c of Object.values(state.cities)) {
      if (c.faction !== city.faction) continue;
      for (const d of districtsOf(c)) {
        const dk = kindOf(districtDef(ruleset, d.id));
        if (dk !== 'specialty' && dk !== 'empire') continue;
        const base = districtDef(ruleset, d.id)?.replaces ?? d.id;
        counts.set(base, (counts.get(base) ?? 0) + 1);
      }
    }
    const types = Object.values(ruleset.districts).filter((d) => !d.replaces && !d.inactive && ['specialty', 'empire'].includes(kindOf(d)) && (!d.requires?.tech || knows(state, city.faction, d.requires.tech)) && (!d.requires?.civic || knows(state, city.faction, d.requires.civic, 'civics')));
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const avg = types.length ? total / types.length : 0;
    if ((counts.get(def.replaces ?? id) ?? 0) < avg) cost *= 1 - (kind === 'empire' || def.onePerEmpire ? t.empireDiscount ?? 0.25 : t.discount ?? 0.4);
  }
  const pct = sumHook('cost', state, ruleset, city.faction, { city, item: { kind: 'district', id } });
  return Math.max(1, Math.round(cost * (1 + pct / 100) * speedMultiplier(state, ruleset)));
}

/** Does a neighbouring tile count for an adjacency rule's `from`? */
function counts(state, ruleset, from, j, dmap) {
  const map = state.map;
  if (from.terrain && map.terrainIds[map.terrain[j]] !== from.terrain) return false;
  if (from.feature && featureOf(state, j) !== from.feature) return false;
  if (from.resource && (map.resource[j] < 0 || map.resourceIds[map.resource[j]] !== from.resource)) return false;
  if (from.resourceClass && resourceOf(state, ruleset, j)?.class !== from.resourceClass) return false;
  if (from.seaResource && !(map.resource[j] >= 0 && terrainOf(state, ruleset, j)?.water)) return false;
  if (from.improvement && (!map.improvement || map.improvement[j] < 0 || map.improvementIds[map.improvement[j]] !== from.improvement)) return false;
  if (from.wonder && !state.wonderTiles?.[j]?.built) return false;
  if (from.district) {
    if (from.district === 'city_centre') return isCentre(state, j);
    const d = dmap.get(j);
    if (!d?.entry.built) return false;
    if (d.entry.id !== from.district && districtDef(ruleset, d.entry.id)?.replaces !== from.district) return false;
  }
  if (from.anyDistrict && !(isCentre(state, j) || dmap.get(j)?.entry.built)) return false;
  return true;
}

/**
 * A district's adjacency on its tile: { total: { yield: amount }, parts: [{ yield, amount, count,
 * from }] }. Works for a planned or hypothetical district too (the placement preview, the AI).
 */
export function districtAdjacency(state, ruleset, city, id, tile, dmap = districtTiles(state)) {
  const def = districtDef(ruleset, id);
  const parts = [];
  const raw = {};
  if (!def) return { total: {}, parts };
  const map = state.map;
  const nbs = neighbourCache(map)[tile].filter((j) => j >= 0);
  for (const rule of def.adjacency ?? []) {
    let n = 0;
    if (rule.from?.river) n = map.river[tile] !== 0 ? 1 : 0;
    else n = nbs.filter((j) => counts(state, ruleset, rule.from ?? {}, j, dmap)).length;
    const per = rule.per ?? 1;
    const amount = Math.floor(n / per) * rule.amount;
    if (amount) {
      parts.push({ yield: rule.yield, amount, count: n, from: rule.from });
      raw[rule.yield] = (raw[rule.yield] ?? 0) + amount;
    }
  }
  // A Government Plaza (boostAdjacent) lifts every specialty district next to it.
  if (kindOf(def) === 'specialty') {
    const mainYield = def.adjacency?.[0]?.yield;
    for (const j of nbs) {
      const d = dmap.get(j);
      const boost = d?.entry.built ? districtDef(ruleset, d.entry.id)?.boostAdjacent : 0;
      if (boost && mainYield) {
        parts.push({ yield: mainYield, amount: boost, count: 1, from: { district: d.entry.id } });
        raw[mainYield] = (raw[mainYield] ?? 0) + boost;
      }
    }
  }
  const total = {};
  for (const [y, v] of Object.entries(raw)) if (Math.floor(v)) total[y] = Math.floor(v);
  return { total, parts };
}

/** The best tile for a district by adjacency (sum of yields), ties to the lower tile; or -1. */
export function bestDistrictTile(state, ruleset, city, id) {
  const tiles = validDistrictTiles(state, ruleset, city, id);
  if (!tiles.length) return -1;
  const dmap = districtTiles(state);
  let best = -1;
  let bestScore = -Infinity;
  for (const t of tiles) {
    const total = districtAdjacency(state, ruleset, city, id, t, dmap).total;
    const s = Object.values(total).reduce((a, b) => a + b, 0);
    if (s > bestScore || (s === bestScore && t < best)) { bestScore = s; best = t; }
  }
  return best;
}

/** Place (plan) a district: the tile is committed, cleared of woods and bonus resources, and the cost locked. */
export function placeDistrict(state, ruleset, city, id, tile) {
  const existing = districtsOf(city).find((d) => d.id === id && !d.built);
  if (existing) return existing;
  const entry = { id, tile, built: false, cost: districtCost(state, ruleset, city, id) };
  city.districts = [...districtsOf(city), entry];
  const map = state.map;
  const f = featureOf(state, tile);
  if (f && (ruleset.tuning?.districts?.clears ?? ['forest', 'jungle', 'marsh']).includes(f)) setLayer(map, 'feature', tile, -1);
  if (resourceOf(state, ruleset, tile)?.class === 'bonus') setLayer(map, 'resource', tile, -1);
  if (map.improvement && map.improvement[tile] >= 0) map.improvement[tile] = -1;
  city.worked = (city.worked ?? []).filter((t) => t !== tile);
  city.locks = (city.locks ?? []).filter((t) => t !== tile);
  return entry;
}

/** Finish a placed district. Returns its events. */
export function completeDistrict(state, ruleset, city, id, tile) {
  let entry = districtsOf(city).find((d) => d.id === id && !d.built);
  if (!entry) entry = placeDistrict(state, ruleset, city, id, tile);
  entry.built = true;
  return [{ type: 'districtBuilt', city: city.id, district: id, building: id, tile: entry.tile, faction: city.faction }];
}

/** Districts' own yields and adjacency for a city, as yield sources (built districts only). */
export function districtYieldSources(state, ruleset, city) {
  const out = [];
  if (!districtsOf(city).length) return out;
  const dmap = districtTiles(state);
  for (const d of districtsOf(city)) {
    if (!d.built || d.pillaged) continue;
    const def = districtDef(ruleset, d.id);
    if (def?.yields) out.push({ kind: 'district', id: d.id, yields: { ...def.yields } });
    const adj = districtAdjacency(state, ruleset, city, d.id, d.tile, dmap);
    if (Object.keys(adj.total).length) out.push({ kind: 'adjacency', id: d.id, district: true, yields: adj.total });
  }
  return out;
}

/**
 * A historical setup's starting buildings (theatre setups and minor powers): a district id is
 * placed and built on its best tile, and a building that sits in a district gets that district
 * first. The limit and techs are waived (it stood there on the start date); a district with
 * nowhere to go is skipped, and its buildings with it.
 */
export function grantStartBuildings(state, ruleset, city, ids, { keepHomeless = false } = {}) {
  const build = (id) => {
    if (districtsOf(city).some((d) => d.built && (d.id === id || districtDef(ruleset, d.id)?.replaces === id))) return true;
    const want = districtVersionOf(state, ruleset, city.faction, id);
    const dmap = districtTiles(state);
    let best = -1;
    let bestScore = -Infinity;
    for (let t = 0; t < (state.owner?.length ?? 0); t += 1) {
      if (state.owner[t] !== city.id || placementProblem(state, ruleset, city, want, t)) continue;
      // D5: a setup district keeps off built improvements (farms, mines) where it has the choice.
      const s = Object.values(districtAdjacency(state, ruleset, city, want, t, dmap).total).reduce((a, b) => a + b, 0)
        - (state.map.improvement?.[t] >= 0 ? 10 : 0);
      if (s > bestScore) { bestScore = s; best = t; }
    }
    if (best < 0) return false;
    placeDistrict(state, ruleset, city, want, best).built = true;
    return true;
  };
  for (const id of ids ?? []) {
    if (ruleset.districts?.[id]) { build(id); continue; }
    const def = ruleset.buildings?.[id];
    if (!def || city.buildings.includes(id)) continue;
    // D5: a war base keeps its starting building even when its district finds no room (keepHomeless).
    if (def.district && def.district !== 'city_centre' && ruleset.districts?.[def.district] && !build(def.district) && !keepHomeless) continue;
    city.buildings.push(id);
  }
}

/** D4: is the district that holds this building pillaged in this city? (Its buildings then give nothing.) */
export function buildingPillaged(ruleset, city, buildingId) {
  const home = (ruleset.buildings?.[buildingId] ?? ruleset.wonders?.[buildingId])?.district;
  if (!home || home === 'city_centre') return false;
  return districtsOf(city).some((d) => d.pillaged && (d.id === home || districtDef(ruleset, d.id)?.replaces === home));
}

/** D4: a city's built, unpillaged district on this tile that can shoot (an Encampment, the Oppidum), or null. */
export function shootingDistrictAt(ruleset, city, tile) {
  return districtsOf(city).find((d) => d.tile === tile && d.built && !d.pillaged && districtDef(ruleset, d.id)?.shoots) ?? null;
}
