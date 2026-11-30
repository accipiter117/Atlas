// Historical theatres H4: period goals and the historical victory (docs/THEATRES.md 2.3, 5.3).
//
// Each civ in a theatre has goals for its period (goals.json), each worth points, with a bonus
// for meeting it before a given year. A goal scores once, the first time its condition holds at
// the end of a round; goals that can only be judged at the end (gold at the end, "most" of
// something, never losing) are judged in the last round. The historical victory goes to the
// highest total at the end year, with the usual score as the tiebreak.
//
// Conditions (one key names the type; anyOf and allOf combine others):
//   holdRegion  { holdRegion: "italia", share: 1 }        own this share of the region's land (default more than half)
//   holdRegions { holdRegions: 4, except: ["italia"] }   hold this many regions (more than half of each)
//   holdCity    { holdCity: "Roma" } or { holdCity: { capitalOf: "rome" } }   own that city (or that civ's first capital)
//   civGone     { civGone: "carthage" }                   that civ was in the game and no longer exists
//   warWon      { warWon: "persia" }                      a war against that civ ended with you ahead (or with it gone)
//   tradeRoutes { tradeRoutes: 4 } or { tradeRoutes: "most" }
//   tradeRouteTo { tradeRouteTo: "Constantinople" }    a trade route of yours to that city (H6)
//   wonderBuilt { wonderBuilt: 3 } or { wonderBuilt: "pyramids" }
//   citiesFounded { citiesFounded: 6, coastal: true }     new cities founded since the start
//   roadLink    { roadLink: ["Persepolis", "Sardis"] } or { roadLink: { from: "capital", toRegion: "asia" } }
//   goldAtEnd   { goldAtEnd: 500 } or { goldAtEnd: "most" }   (at the end)
//   battlesWon  { battlesWon: 20, terrain?, region? }     enemy units destroyed
//   plunder     { plunder: 10 }                           cities taken from others
//   neverLost   { neverLost: ["Alexandria", "Memphis"] } or { neverLost: "battles", terrain?, region? }   (at the end)
//   cities      { cities: 12 } or { cities: "most" }      cities held
//
// Counters for these (battles, captures, wars won, foundings, wonders) are kept in state.goalStats
// from each command's events.

import { yearOf, theatreTurns } from './theatre.js';
import { pairKey } from './diplomacy.js';
import { neighbourCache } from './map.js';
import { scoreOf } from './score.js';

export const CONDITIONS = Object.freeze(['holdRegion', 'holdRegions', 'holdCity', 'tradeRouteTo', 'civGone', 'warWon', 'tradeRoutes', 'wonderBuilt', 'citiesFounded', 'roadLink', 'goldAtEnd', 'battlesWon', 'plunder', 'neverLost', 'cities', 'anyOf', 'allOf']);

const typeOf = (cond) => CONDITIONS.find((k) => k in cond) ?? null;

/** The goals of a civ in this ruleset (in data order). */
export const goalsOf = (ruleset, civ) => Object.values(ruleset.goals ?? {}).filter((g) => g.civ === civ);

/** Are goals in play (a theatre with goals)? */
export const goalsOn = (state, ruleset) => Boolean(state.theatre && ruleset.goals && Object.keys(ruleset.goals).length);

/** Is this condition judged only at the end of the theatre? */
export function atEndOnly(cond) {
  const type = typeOf(cond);
  if (type === 'anyOf' || type === 'allOf') return cond[type].some(atEndOnly);
  return type === 'goldAtEnd' || type === 'neverLost' || cond[type] === 'most';
}

const stats = (state, f) => {
  state.goalStats ??= {};
  return (state.goalStats[f] ??= { battlesWon: 0, wonOn: {}, lostOn: {}, captured: 0, lostCities: [], warsWon: [], founded: 0, foundedCoastal: 0, wonders: [] });
};
const readStats = (state, f) => state.goalStats?.[f] ?? { battlesWon: 0, wonOn: {}, lostOn: {}, captured: 0, lostCities: [], warsWon: [], founded: 0, foundedCoastal: 0, wonders: [] };

const waterAt = (state, ruleset, t) => ruleset.terrain[state.map.terrainIds[state.map.terrain[t]]]?.water;
const coastal = (state, ruleset, t) => neighbourCache(state.map)[t].some((j) => j >= 0 && waterAt(state, ruleset, j));
const terrainAt = (state, t) => state.map.terrainIds[state.map.terrain[t]];
const regionAt = (state, t) => (state.map.region?.[t] >= 0 ? state.map.regionIds[state.map.region[t]] : null);
const civOf = (state, f) => state.factions.find((x) => x.id === f)?.civ ?? null;
const majors = (state) => state.factions.filter((f) => !f.minor);

/** Keep the counters from a command's events (and the round's). */
export function noteGoalEvents(state, ruleset, events) {
  if (!state.theatre || !state.map) return;
  for (const e of events) {
    if (e.type === 'unitKilled' && e.by && state.factions.some((f) => f.id === e.by) && state.factions.some((f) => f.id === e.faction)) {
      const w = stats(state, e.by);
      w.battlesWon += 1;
      const l = stats(state, e.faction);
      for (const [bag, key] of [['terrain', terrainAt(state, e.tile)], ['region', regionAt(state, e.tile)]]) {
        if (!key) continue;
        w.wonOn[`${bag}:${key}`] = (w.wonOn[`${bag}:${key}`] ?? 0) + 1;
        l.lostOn[`${bag}:${key}`] = (l.lostOn[`${bag}:${key}`] ?? 0) + 1;
      }
    }
    if (e.type === 'cityCaptured' && e.from && state.factions.some((f) => f.id === e.from)) {
      stats(state, e.faction).captured += 1;
      const l = stats(state, e.from);
      if (!l.lostCities.includes(e.name)) l.lostCities.push(e.name);
      // The war's ledger: cities taken from each other since the war began.
      const k = pairKey(e.faction, e.from);
      state.goalStats.ledger ??= {};
      const led = (state.goalStats.ledger[k] ??= {});
      led[e.faction] = (led[e.faction] ?? 0) + 1;
    }
    if (e.type === 'warDeclared' && state.goalStats?.ledger) delete state.goalStats.ledger[pairKey(e.faction, e.target)];
    if (e.type === 'peaceMade') settleWar(state, e.faction, e.target);
    if (e.type === 'cityFounded' && state.factions.some((f) => f.id === e.faction)) {
      const s = stats(state, e.faction);
      s.founded += 1;
      if (coastal(state, ruleset, e.tile)) s.foundedCoastal += 1;
    }
    if (e.type === 'wonderBuilt') { const s = stats(state, e.faction); if (!s.wonders.includes(e.wonder)) s.wonders.push(e.wonder); }
  }
}

/** A war ends: whoever took more of the other's cities won it. */
function settleWar(state, a, b) {
  const led = state.goalStats?.ledger?.[pairKey(a, b)] ?? {};
  const [x, y] = [led[a] ?? 0, led[b] ?? 0];
  const winner = x > y ? a : y > x ? b : null;
  if (winner) {
    const loser = winner === a ? b : a;
    const civ = civOf(state, loser);
    const s = stats(state, winner);
    if (civ && !s.warsWon.includes(civ)) s.warsWon.push(civ);
  }
  if (state.goalStats?.ledger) delete state.goalStats.ledger[pairKey(a, b)];
}

/** The share of a region's land a faction's cities own. */
export function regionShare(state, ruleset, f, region) {
  const map = state.map;
  const r = map.regionIds?.indexOf(region) ?? -1;
  if (r < 0) return 0;
  let land = 0;
  let mine = 0;
  for (let i = 0; i < map.region.length; i += 1) {
    if (map.region[i] !== r || waterAt(state, ruleset, i)) continue;
    land += 1;
    const c = state.owner[i];
    if (c !== null && c !== undefined && state.cities[c]?.faction === f) mine += 1;
  }
  return land ? mine / land : 0;
}

/** Are two of a faction's cities joined by road (road hexes and its own cities)? */
function roadLinked(state, a, b) {
  const map = state.map;
  const ok = (t) => map.road?.[t] > 0 || Object.values(state.cities).some((c) => c.tile === t);
  const seen = new Set([a]);
  const queue = [a];
  for (let h = 0; h < queue.length; h += 1) {
    const t = queue[h];
    if (t === b) return true;
    for (const j of neighbourCache(map)[t]) if (j >= 0 && !seen.has(j) && ok(j)) { seen.add(j); queue.push(j); }
  }
  return false;
}

const most = (state, f, measure) => {
  const mine = measure(f);
  return mine > 0 && majors(state).filter((x) => x.alive && x.id !== f).every((x) => measure(x.id) < mine);
};

/**
 * How far a faction is with a condition: { met, value, target }. end: the theatre's last
 * round, when end-only conditions count.
 */
export function conditionProgress(state, ruleset, f, cond, { end = false } = {}) {
  const type = typeOf(cond);
  const s = readStats(state, f);
  const own = Object.values(state.cities ?? {}).filter((c) => c.faction === f);
  const n = (v, want) => ({ met: v >= want, value: v, target: want });
  switch (type) {
    case 'holdRegion': {
      const share = regionShare(state, ruleset, f, cond.holdRegion);
      const want = cond.share ?? 0.5;
      return { met: cond.share === undefined ? share > 0.5 : share >= want - 1e-9, value: Math.floor(share * 100), target: Math.round(want * 100), percent: true };
    }
    case 'holdCity': {
      // A city by name, or { capitalOf: civ }: that civ's first capital, whatever it is called (H5).
      const want = typeof cond.holdCity === 'string' ? (c) => c.name === cond.holdCity : (c) => c.originalCapital && civOf(state, c.foundedBy) === cond.holdCity.capitalOf;
      const has = own.some(want);
      return { met: has, value: has ? 1 : 0, target: 1 };
    }
    case 'holdRegions': {
      // H5: hold this many named regions (more than half of each one's land), leaving out some.
      const count = (state.map.regionIds ?? []).filter((r) => !(cond.except ?? []).includes(r) && regionShare(state, ruleset, f, r) > 0.5).length;
      return n(count, cond.holdRegions);
    }
    case 'civGone': {
      const them = state.factions.filter((x) => x.civ === cond.civGone);
      const gone = them.length > 0 && them.every((x) => !x.alive);
      return { met: gone, value: gone ? 1 : 0, target: 1 };
    }
    case 'warWon': return { met: s.warsWon.includes(cond.warWon), value: s.warsWon.includes(cond.warWon) ? 1 : 0, target: 1 };
    case 'tradeRoutes': {
      const count = (x) => (state.trade?.routes ?? []).filter((r) => r.faction === x).length;
      if (cond.tradeRoutes === 'most') return { met: end && most(state, f, count), value: count(f), target: null };
      return n(count(f), cond.tradeRoutes);
    }
    case 'tradeRouteTo': {
      // H6: a trade route of yours running to the city of that name (whoever holds it).
      const has = (state.trade?.routes ?? []).some((r) => r.faction === f && state.cities?.[r.dest]?.name === cond.tradeRouteTo);
      return { met: has, value: has ? 1 : 0, target: 1 };
    }
    case 'wonderBuilt': {
      if (typeof cond.wonderBuilt === 'string') { const has = s.wonders.includes(cond.wonderBuilt); return { met: has, value: has ? 1 : 0, target: 1 }; }
      return n(s.wonders.length, cond.wonderBuilt);
    }
    case 'citiesFounded': return n(cond.coastal ? s.foundedCoastal : s.founded, cond.citiesFounded);
    case 'roadLink': {
      // Two of your cities by name, or { from: "capital", toRegion }: your capital joined by road to
      // one of your cities in that region (the Royal Road, H5).
      let linked = false;
      if (Array.isArray(cond.roadLink)) {
        const [a, b] = cond.roadLink.map((name) => own.find((c) => c.name === name));
        linked = Boolean(a && b && roadLinked(state, a.tile, b.tile));
      } else {
        const cap = own.find((c) => c.capital);
        linked = Boolean(cap && own.some((c) => c !== cap && regionAt(state, c.tile) === cond.roadLink.toRegion && roadLinked(state, cap.tile, c.tile)));
      }
      return { met: linked, value: linked ? 1 : 0, target: 1 };
    }
    case 'goldAtEnd': {
      const gold = (x) => Math.floor(state.factions.find((y) => y.id === x)?.stocks?.gold ?? 0);
      if (cond.goldAtEnd === 'most') return { met: end && most(state, f, gold), value: gold(f), target: null };
      return { met: end && gold(f) >= cond.goldAtEnd, value: gold(f), target: cond.goldAtEnd };
    }
    case 'battlesWon': {
      const key = cond.terrain ? `terrain:${cond.terrain}` : cond.region ? `region:${cond.region}` : null;
      return n(key ? s.wonOn[key] ?? 0 : s.battlesWon, cond.battlesWon);
    }
    case 'plunder': return n(s.captured, cond.plunder);
    case 'neverLost': {
      if (Array.isArray(cond.neverLost)) {
        const kept = cond.neverLost.every((name) => !s.lostCities.includes(name)) && cond.neverLost.every((name) => own.some((c) => c.name === name));
        return { met: end && kept, value: kept ? 1 : 0, target: 1 };
      }
      const key = cond.terrain ? `terrain:${cond.terrain}` : cond.region ? `region:${cond.region}` : null;
      const lost = key ? s.lostOn[key] ?? 0 : Object.entries(s.lostOn).filter(([k]) => k.startsWith('terrain:')).reduce((a, [, v]) => a + v, 0);
      return { met: end && lost === 0, value: lost === 0 ? 1 : 0, target: 1 };
    }
    case 'cities': {
      const count = (x) => Object.values(state.cities ?? {}).filter((c) => c.faction === x).length;
      if (cond.cities === 'most') return { met: end && most(state, f, count), value: count(f), target: null };
      return n(count(f), cond.cities);
    }
    case 'anyOf': {
      const parts = cond.anyOf.map((c) => conditionProgress(state, ruleset, f, c, { end }));
      return { met: parts.some((p) => p.met), value: parts.filter((p) => p.met).length, target: 1 };
    }
    case 'allOf': {
      const parts = cond.allOf.map((c) => conditionProgress(state, ruleset, f, c, { end }));
      return { met: parts.every((p) => p.met), value: parts.filter((p) => p.met).length, target: parts.length };
    }
    default: return { met: false, value: 0, target: null };
  }
}

/** Points a goal is worth if met on this turn (its points plus the early bonus). */
export function goalPoints(ruleset, goal, turn) {
  const year = yearOf(ruleset, turn);
  const early = goal.earlyBonus && year !== null && year < goal.earlyBonus.beforeYear ? goal.earlyBonus.points : 0;
  return goal.points + early;
}

/** A faction's goal points so far. */
export const goalTotal = (state, f) => Object.values(state.goals?.[f] ?? {}).reduce((a, g) => a + g.points, 0);

/** Every goal of a faction with its progress: [{ goal, scored, met, value, target, endOnly }]. */
export function goalProgress(state, ruleset, f) {
  const civ = civOf(state, f);
  const end = state.turn >= (theatreTurns(ruleset) ?? Infinity);
  return goalsOf(ruleset, civ).map((goal) => {
    const scored = state.goals?.[f]?.[goal.id] ?? null;
    const p = conditionProgress(state, ruleset, f, goal.condition, { end });
    return { goal, scored, ...p, endOnly: atEndOnly(goal.condition) };
  });
}

/**
 * End of each round (working copy): goals met now score (with the early bonus), and in the
 * theatre's last round the end-only goals are judged too. A war still running against a civ
 * that is now gone counts as won by whoever took its cities.
 */
export function goalsRound(state, ruleset, events) {
  if (!goalsOn(state, ruleset)) return;
  for (const f of state.factions) {
    if (f.alive || !state.goalStats?.ledger) continue;
    for (const k of Object.keys(state.goalStats.ledger)) {
      const [a, b] = k.split('|');
      if (a === f.id || b === f.id) settleWar(state, a, b);
    }
  }
  const end = state.turn >= (theatreTurns(ruleset) ?? Infinity);
  state.goals ??= {};
  for (const f of majors(state)) {
    if (!f.alive) continue;
    for (const goal of goalsOf(ruleset, f.civ)) {
      if (state.goals[f.id]?.[goal.id]) continue;
      if (atEndOnly(goal.condition) && !end) continue;
      if (!conditionProgress(state, ruleset, f.id, goal.condition, { end }).met) continue;
      const points = goalPoints(ruleset, goal, state.turn);
      (state.goals[f.id] ??= {})[goal.id] = { turn: state.turn, points };
      events.push({ type: 'goalMet', faction: f.id, goal: goal.id, points, early: points > goal.points, global: true });
    }
  }
}

/** The historical victory: the most goal points at the end year (score breaks a tie). */
export const historical = {
  winner(state, ruleset, params, limit) {
    if (!limit || state.turn < limit) return null;
    const alive = state.seatOrder.map((id) => state.factions.find((f) => f.id === id)).filter((f) => f?.alive && !f.minor);
    let best = null;
    for (const f of alive) {
      const k = [goalTotal(state, f.id), scoreOf(state, ruleset, f.id)];
      if (!best || k[0] > best.k[0] || (k[0] === best.k[0] && k[1] > best.k[1])) best = { id: f.id, k };
    }
    return best?.id ?? null;
  },
  progress(state, ruleset, params, factionId, limit) {
    const civ = civOf(state, factionId);
    const target = goalsOf(ruleset, civ).reduce((a, g) => a + g.points + (g.earlyBonus?.points ?? 0), 0);
    return { value: goalTotal(state, factionId), target: target || null, turnsLeft: limit ? Math.max(0, limit - state.turn) : null };
  },
};
