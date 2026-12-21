// Trade (section 3.9).
//
// A trader in one of your cities sets up a route to another city, yours or a
// rival's you have met and are not at war with, within landRange hexes over
// land, or seaRange hexes when the way crosses shallow water (the trader takes
// ship). The trader becomes the route: for routeTurns turns it walks back and
// forth along it (traderPlace), and the origin gains yields by the tables in
// trade.json; the destination gains a smaller share (December 2026, Matthew):
//   - domestic routes give food, production and science; foreign ones gold,
//     culture and faith;
//   - more for each region the way crosses (map areas, capped), for each
//     improved resource in either city, and for the destination's districts
//     (more for each building in them);
//   - the destination gets the table's base plus tuning destShare of that.
// A road is laid behind the trader on its first journey, not at once. A route
// to a city-state earns one envoy there; a rival's AI likes routes into its
// cities (diplomacy). An enemy combat unit standing on a route pillages it
// (pillageTradeRoute). When the route ends, or war breaks out with the
// destination's owner, the trader comes home. Routes carry religion both ways
// (religion.js).
//
// Every number lives in tuning.trade and trade.json.

import { currentFactionId } from './queries.js';
import { neighbourCache, resourceImproved } from './map.js';
import { atWar, hasMet } from './diplomacy.js';
import { createUnit, canStand } from './units.js';
import { yieldHook, effectsFor } from './effects/index.js';
import { addInfluence, isMinor } from './minors.js';
import { knows } from './progression.js';

const tun = (ruleset) => ruleset?.tuning?.trade ?? {};
const refuse = (code, message) => ({ code, message });

export const emptyTrade = () => ({ routes: [], nextRoute: 1 });
const trade = (state) => (state.trade ??= emptyTrade());

const isWater = (state, ruleset, t) => ruleset.terrain[state.map.terrainIds[state.map.terrain[t]]]?.water === true;
const isLand = (state, ruleset, t) => { const tr = ruleset.terrain[state.map.terrainIds[state.map.terrain[t]]]; return tr && !tr.water && !tr.impassable; };

/** Shortest path (breadth first) from a to b over allowed tiles, at most max steps; null if none. */
function bfs(state, a, b, ok, max) {
  const nbs = neighbourCache(state.map);
  const prev = new Map([[a, -1]]);
  let frontier = [a];
  for (let d = 0; d < max && frontier.length; d += 1) {
    const next = [];
    for (const t of frontier) {
      for (const j of nbs[t]) {
        if (j < 0 || prev.has(j)) continue;
        if (j !== b && !ok(j)) continue;
        prev.set(j, t);
        if (j === b) {
          const path = [];
          for (let k = b; k !== -1; k = prev.get(k)) path.push(k);
          return path.reverse();
        }
        next.push(j);
      }
    }
    frontier = next;
  }
  return null;
}

/** How a route between two cities would run: { domain, path } (all land preferred), or null. */
export function routePath(state, ruleset, origin, dest) {
  const t = tun(ruleset);
  const land = bfs(state, origin.tile, dest.tile, (j) => isLand(state, ruleset, j), t.landRange ?? 15);
  if (land) return { domain: 'land', path: land };
  // December 2026: otherwise the trader may take ship, over land and sea together; such a route
  // counts as a sea route. Only shallow water (tuning waterTerrains) until the owner knows
  // tuning oceanTech (Shipbuilding), then any water.
  const waters = t.oceanTech && knows(state, origin.faction, t.oceanTech) ? null : (t.waterTerrains ?? null);
  const shallow = (j) => isWater(state, ruleset, j) && (!waters || waters.includes(state.map.terrainIds[state.map.terrain[j]]));
  const mixed = bfs(state, origin.tile, dest.tile, (j) => isLand(state, ruleset, j) || shallow(j), t.seaRange ?? 30);
  if (mixed && mixed.some((j) => !isLand(state, ruleset, j))) return { domain: 'sea', path: mixed };
  return null;
}

/**
 * Where a route's trader is on a turn: it sets out from the origin when the route starts and walks
 * tuning traderSpeed hexes a turn to the destination and back, over and over. reached: how far
 * along the first journey it has got (roads are laid that far). { index, tile, reached }.
 */
export function traderPlace(ruleset, route, turn) {
  const leg = route.path.length - 1;
  if (leg <= 0) return { index: 0, tile: route.path[0], reached: 0 };
  const started = route.started ?? route.until - (tun(ruleset).routeTurns ?? 30);
  const s = Math.max(0, turn - started) * (tun(ruleset).traderSpeed ?? 3);
  const m = s % (2 * leg);
  const index = m <= leg ? m : 2 * leg - m;
  return { index, tile: route.path[index], reached: Math.min(leg, s) };
}

/** Tiles within a few hexes of a tile (a city's land never reaches further), cached per map. */
const nearCache = new WeakMap();
function nearTiles(map, tile, radius = 6) {
  let byTile = nearCache.get(map);
  if (!byTile) { byTile = new Map(); nearCache.set(map, byTile); }
  let list = byTile.get(tile);
  if (!list) {
    const nbs = neighbourCache(map);
    const seen = new Set([tile]);
    let frontier = [tile];
    for (let d = 0; d < radius; d += 1) {
      const next = [];
      for (const t of frontier) for (const j of nbs[t]) if (j >= 0 && !seen.has(j)) { seen.add(j); next.push(j); }
      frontier = next;
    }
    list = [...seen];
    byTile.set(tile, list);
  }
  return list;
}

/** Kinds of improved luxury and strategic resource worked by a city's land. */
export function cityResourceKinds(state, ruleset, city) {
  const map = state.map;
  const kinds = new Set();
  for (const i of nearTiles(map, city.tile)) {
    if (state.owner[i] !== city.id || map.resource[i] < 0) continue;
    const id = map.resourceIds[map.resource[i]];
    const res = ruleset.resources[id];
    if (res && res.class !== 'bonus' && resourceImproved(state, ruleset, i)) kinds.add(id);
  }
  return kinds.size;
}

/** How many improved resources (any kind) a city's land holds. */
export function cityImprovedResources(state, ruleset, city) {
  if (!city) return 0;
  let n = 0;
  for (const i of nearTiles(state.map, city.tile)) if (state.owner[i] === city.id && state.map.resource[i] >= 0 && resourceImproved(state, ruleset, i)) n += 1;
  return n;
}

/** How many regions (map areas) a route's way crosses into, beyond the one it starts in. */
export function regionsCrossed(state, route) {
  const area = state.map?.area;
  if (!area) return 0;
  const seen = new Set();
  for (const t of route.path) if (area[t] >= 0) seen.add(area[t]);
  return Math.max(0, seen.size - 1);
}

const tableFor = (ruleset, kind, domain) => Object.values(ruleset.trade ?? {}).find((x) => x.kind === kind && x.domain === domain) ?? null;

/** What a city's working districts are worth to a route's table: districts plus a share for each building in them. */
function districtValue(state, ruleset, table, city) {
  const out = {};
  if (!city || !table?.perDistrict) return out;
  const share = tun(ruleset).perBuildingShare ?? 0.5;
  for (const d of city.districts ?? []) {
    if (!d.built || d.pillaged) continue;
    const base = ruleset.districts?.[d.id]?.replaces ?? d.id;
    const per = table.perDistrict[base] ?? table.perDistrict[d.id];
    if (!per) continue;
    const buildings = (city.buildings ?? []).filter((b) => { const bd = ruleset.buildings?.[b]?.district; return bd === base || bd === d.id; }).length;
    for (const [y, a] of Object.entries(per)) out[y] = (out[y] ?? 0) + a * (1 + share * buildings);
  }
  return out;
}

/** What a route gives each end: { origin: yields, dest: yields }. originEffects: the origin faction's effects, if already worked out. */
export function routeYields(state, ruleset, route, originEffects = null) {
  const t = tun(ruleset);
  const table = tableFor(ruleset, route.kind, route.domain);
  const raw = { ...(table?.originYields ?? {}) };
  const add = (y, a) => { raw[y] = (raw[y] ?? 0) + a; };
  const originCity = state.cities?.[route.origin];
  const destCity = state.cities?.[route.dest];
  const crossed = Math.min(t.maxRegions ?? 3, regionsCrossed(state, route));
  for (const [y, a] of Object.entries(table?.perRegion ?? {})) add(y, a * crossed);
  const n = cityImprovedResources(state, ruleset, originCity) + cityImprovedResources(state, ruleset, destCity);
  for (const [y, a] of Object.entries(table?.perResource ?? {})) add(y, a * n);
  for (const [y, a] of Object.entries(districtValue(state, ruleset, table, destCity))) add(y, a);
  const origin = {};
  for (const [y, a] of Object.entries(raw)) if (Math.floor(a) > 0) origin[y] = Math.floor(a);
  const dest = { ...(table?.destinationYields ?? {}) };
  const share = t.destShare ?? 0.25;
  const base = table?.originYields ?? {};
  for (const [y, a] of Object.entries(raw)) {
    const extra = Math.floor((a - (base[y] ?? 0)) * share);
    if (extra > 0) dest[y] = (dest[y] ?? 0) + extra;
  }
  if (originCity) {
    const extra = yieldHook('tradeRoute', state, ruleset, originCity.faction, { city: originCity, route }, originEffects ?? effectsFor(state, ruleset, originCity.faction));
    for (const [y, a] of Object.entries(extra)) origin[y] = (origin[y] ?? 0) + a;
  }
  return { origin, dest };
}

/** A would-be route from a city to another, for the screen and the AI: { kind, domain, path, origin, dest } or null. */
export function previewRoute(state, ruleset, originId, destId) {
  const o = state.cities?.[originId];
  const d = state.cities?.[destId];
  if (!o || !d || o.id === d.id) return null;
  const how = routePath(state, ruleset, o, d);
  if (!how) return null;
  const route = { origin: o.id, dest: d.id, kind: o.faction === d.faction ? 'domestic' : 'foreign', domain: how.domain, path: how.path };
  return { ...route, ...routeYields(state, ruleset, route) };
}

/** Trade yields a city gets from every route that starts or ends there. effects: the city owner's effects, if known. */
export function cityTradeYields(state, ruleset, city, effects = null) {
  const out = {};
  for (const r of state.trade?.routes ?? []) {
    if (r.origin !== city.id && r.dest !== city.id) continue;
    const y = routeYields(state, ruleset, r, r.origin === city.id ? effects : null);
    for (const [k, v] of Object.entries(r.origin === city.id ? y.origin : y.dest)) out[k] = (out[k] ?? 0) + v;
  }
  return out;
}

export const routesFrom = (state, cityId) => (state.trade?.routes ?? []).filter((r) => r.origin === cityId);

/** Why a trader in `unitId` cannot start a route to `destId` (a code), or null. */
export function routeProblem(state, ruleset, factionId, unitId, destId) {
  const unit = state.units?.[unitId];
  if (!unit || unit.faction !== factionId) return 'notYourUnit';
  if (!(ruleset.units[unit.type]?.tags ?? []).includes('trader')) return 'notTrader';
  const origin = Object.values(state.cities ?? {}).find((c) => c.tile === unit.tile && c.faction === factionId);
  if (!origin) return 'traderNotInCity';
  const dest = state.cities?.[destId];
  if (!dest || dest.id === origin.id) return 'noSuchCity';
  if (dest.faction !== factionId && (!hasMet(state, factionId, dest.faction) || atWar(state, factionId, dest.faction))) return 'cannotTradeWith';
  if (routesFrom(state, origin.id).some((r) => r.dest === dest.id)) return 'routeExists';
  if (routesFrom(state, origin.id).length >= (tun(ruleset).routesPerCity ?? 3)) return 'tooManyRoutes';
  if (!routePath(state, ruleset, origin, dest)) return 'outOfRange';
  return null;
}

export const startTradeRoute = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    const p = routeProblem(state, ruleset, cmd.faction, cmd.unit, cmd.city);
    return p ? refuse(p, 'That trade route cannot be made') : null;
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    const origin = Object.values(state.cities).find((c) => c.tile === unit.tile && c.faction === cmd.faction);
    const dest = state.cities[cmd.city];
    const how = routePath(state, ruleset, origin, dest);
    const t = trade(state);
    const route = { id: `r${t.nextRoute++}`, faction: cmd.faction, origin: origin.id, dest: dest.id, kind: origin.faction === dest.faction ? 'domestic' : 'foreign',
      domain: how.domain, path: how.path, started: state.turn, until: state.turn + (tun(ruleset).routeTurns ?? 30), unitType: unit.type };
    t.routes.push(route);
    delete state.units[unit.id];
    // December 2026: a route to a city-state earns one envoy there (the road comes as the trader walks).
    if (isMinor(state, dest.faction)) addInfluence(state, ruleset, dest.faction, cmd.faction, tun(ruleset).envoysPerMinorRoute ?? 1);
    events.push({ type: 'tradeRouteStarted', route: route.id, faction: cmd.faction, origin: origin.id, dest: dest.id, destFaction: dest.faction, domain: how.domain });
  },
};

/** Lay road on the land hexes a trader has reached on its first journey (December 2026: not all at once). */
function layRoads(state, ruleset, route) {
  if (tun(ruleset).roads === false || !state.map.road) return;
  const { reached } = traderPlace(ruleset, route, state.turn);
  for (let k = 0; k <= reached; k += 1) {
    const tile = route.path[k];
    if (isLand(state, ruleset, tile)) state.map.road[tile] = 1;
  }
}

/** Start of a faction's turn: its traders lay road on their first journey; finished or broken routes end and the traders come home. */
export function startTradeTurn(state, ruleset, factionId, events) {
  const t = state.trade;
  if (!t?.routes.length) return;
  for (const r of t.routes) if (r.faction === factionId) layRoads(state, ruleset, r);
  const ending = t.routes.filter((r) => r.faction === factionId && (state.turn >= r.until || !state.cities[r.origin] || state.cities[r.origin].faction !== factionId
    || !state.cities[r.dest] || atWar(state, factionId, state.cities[r.dest].faction)));
  if (!ending.length) return;
  t.routes = t.routes.filter((r) => !ending.includes(r));
  for (const r of ending) {
    const home = state.cities[r.origin];
    let unit = null;
    if (home && home.faction === factionId) {
      const spots = [home.tile, ...neighbourCache(state.map)[home.tile].filter((j) => j >= 0)];
      const spot = spots.find((s) => canStand(state, ruleset, r.unitType, factionId, s));
      if (spot !== undefined) unit = createUnit(state, ruleset, r.unitType, factionId, spot);
    }
    events.push({ type: 'tradeRouteEnded', route: r.id, faction: factionId, origin: r.origin, dest: r.dest, unit: unit?.id ?? null });
  }
}

/** The route an enemy combat unit standing here could pillage, or null (December 2026). */
export function pillageableRoute(state, factionId, tile) {
  for (const r of state.trade?.routes ?? []) {
    if (r.faction === factionId || !atWar(state, factionId, r.faction)) continue;
    const k = r.path.indexOf(tile);
    if (k > 0 && k < r.path.length - 1) return r;
  }
  return null;
}

/**
 * pillageTradeRoute (December 2026): a combat unit standing on a route of a faction it is at war
 * with wrecks it. The trader is lost, the pillager takes tuning trade.pillageGold, and the unit's
 * moves end.
 */
export const pillageTradeRoute = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    const unit = state.units?.[cmd.unit];
    if (!unit || unit.faction !== cmd.faction) return refuse('notYourUnit', 'Not your unit');
    if (unit.moves <= 0) return refuse('noMoves', 'No moves left');
    if (ruleset.unitClasses?.[ruleset.units[unit.type]?.class]?.civilian) return refuse('civilian', 'Civilians cannot pillage');
    return pillageableRoute(state, cmd.faction, unit.tile) ? null : refuse('noRoute', 'There is no enemy trade route here');
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    const r = pillageableRoute(state, cmd.faction, unit.tile);
    state.trade.routes = state.trade.routes.filter((x) => x !== r);
    const gold = tun(ruleset).pillageGold ?? 30;
    state.factions.find((x) => x.id === cmd.faction).stocks.gold += gold;
    unit.moves = 0;
    events.push({ type: 'tradeRoutePillaged', route: r.id, faction: cmd.faction, victim: r.faction, origin: r.origin, dest: r.dest, tile: unit.tile, gold });
  },
};
