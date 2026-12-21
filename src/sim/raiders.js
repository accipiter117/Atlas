// Raiders, the barbarians of section 6 (setup option raiders: off, on, raging).
//
// At the end of each round: now and then a camp appears on land nobody can
// see, away from every city; each camp sends out a raider every few turns
// (warriors at first, archers and horsemen later); raiders go for the
// nearest unit or city within aggroRange and attack it, otherwise they stay
// near their camp. A unit that walks into an empty camp clears it for gold.
// Every choice uses the game's seeded dice, so raids replay exactly.

import { random } from '../core/rng.js';
import { neighbourCache } from './map.js';
import { distance } from './borders.js';
import { createUnit, unitsAt, canStand } from './units.js';
import { findPath } from './movement.js';
import { attackProblem, buildSpec, combatKind, defenderAt } from './combat.js';
import { VISIBLE, UNEXPLORED } from './visibility.js';
import { currentFactionId } from './queries.js';
import { FREE } from './diplomacy.js';

export const RAIDERS = 'raiders';

export function raidersOn(state) {
  return state.setup?.raiders === 'on' || state.setup?.raiders === 'raging';
}

/** Clear a camp if a non-raider fighting unit stands on it now. */
export function clearCampAt(state, ruleset, unit, tile, events) {
  if (!state.raiders?.camps?.[tile] || unit.faction === RAIDERS || combatKind(ruleset, unit) === 'none') return;
  if (unitsAt(state, tile).some((u) => u.faction === RAIDERS)) return;
  delete state.raiders.camps[tile];
  const gold = ruleset.tuning?.raiders?.campGold ?? 30;
  const f = state.factions.find((x) => x.id === unit.faction);
  if (f?.stocks) f.stocks.gold += gold;
  events.push({ type: 'campCleared', tile, faction: unit.faction, gold });
}

function landTiles(state, ruleset) {
  const out = [];
  const map = state.map;
  for (let i = 0; i < map.terrain.length; i += 1) {
    const t = ruleset.terrain[map.terrainIds[map.terrain[i]]];
    if (t && !t.water && !t.impassable) out.push(i);
  }
  return out;
}

function spawnCamp(state, ruleset, events) {
  const r = ruleset.tuning.raiders;
  const cities = Object.values(state.cities ?? {});
  const seenByAnyone = (t) => Object.values(state.fog ?? {}).some((f) => f[t] === VISIBLE);
  const options = landTiles(state, ruleset).filter((t) => state.owner[t] === null && !seenByAnyone(t) && !state.raiders.camps[t]
    && !unitsAt(state, t).length && cities.every((c) => distance(state.map, c.tile, t) >= (r.campDistance ?? 6)));
  if (!options.length) return;
  const tile = options[Math.floor(random(state) * options.length)];
  state.raiders.camps[tile] = { founded: state.turn, age: 0, progress: 0, name: Math.floor(random(state) * 1000) };
  events.push({ type: 'campAppeared', tile });
}

function raiderType(state, ruleset) {
  let type = 'warrior';
  for (const u of ruleset.tuning.raiders.units ?? []) if (state.turn >= u.fromTurn && ruleset.units[u.unit]) type = u.unit;
  return type;
}

// ---------- Barbarian clans (December 2026, Civ VI's Barbarian Clans mode) ----------
//
// With tuning raiders.clans, each camp is a clan with a name. Anyone who has found a camp may deal
// with it: bribe it (its raiders leave you alone for bribeTurns), hire from it (a raider unit joins
// you), or incite it against a rival (it sends raiders sooner, and only at them, for inciteTurns).
// A camp left standing gains a point a round (more when paid), and at convertAt it settles down as
// a free city (src/sim/ages.js), with its raiders as the garrison.

const clans = (ruleset) => ruleset.tuning?.raiders?.clans ?? null;
export const clansOn = (state, ruleset) => raidersOn(state) && Boolean(clans(ruleset));

/** What a clan asks of a faction: { bribe, hire, incite } gold. */
export function clanPrices(state, ruleset) {
  const c = clans(ruleset) ?? {};
  const era = Math.max(0, ...state.factions.map((f) => (f.research?.known?.length ?? 0))) ;
  const k = 1 + Math.floor(era / 10) * (c.priceStep ?? 0.25);
  return { bribe: Math.round((c.bribeGold ?? 60) * k), hire: Math.round((c.hireGold ?? 90) * k), incite: Math.round((c.inciteGold ?? 80) * k) };
}

const refuseC = (code, message) => ({ code, message });
function clanProblem(state, ruleset, cmd, price) {
  if (cmd.faction !== currentFactionId(state)) return refuseC('notYourTurn', 'Wait for your turn');
  if (!clansOn(state, ruleset)) return refuseC('noClans', 'There are no clans in this game');
  const camp = state.raiders?.camps?.[cmd.tile];
  if (!camp) return refuseC('noCamp', 'No camp there');
  if ((state.fog?.[cmd.faction]?.[cmd.tile] ?? UNEXPLORED) === UNEXPLORED) return refuseC('unknownCamp', 'You have not found that camp');
  const f = state.factions.find((x) => x.id === cmd.faction);
  if (!f || f.minor) return refuseC('unknownFaction', 'No such leader');
  if ((f.stocks?.gold ?? 0) < price) return refuseC('tooDear', 'Not enough gold');
  return null;
}
const pay = (state, faction, n) => { state.factions.find((x) => x.id === faction).stocks.gold -= n; };

export const bribeClan = {
  validate(state, cmd, ruleset) { return clanProblem(state, ruleset, cmd, clanPrices(state, ruleset).bribe); },
  apply(state, cmd, events, ruleset) {
    const c = clans(ruleset);
    const camp = state.raiders.camps[cmd.tile];
    pay(state, cmd.faction, clanPrices(state, ruleset).bribe);
    (camp.bribed ??= {})[cmd.faction] = state.turn + (c.bribeTurns ?? 15);
    camp.progress = (camp.progress ?? 0) + (c.paidProgress ?? 5);
    events.push({ type: 'clanBribed', faction: cmd.faction, tile: cmd.tile, until: camp.bribed[cmd.faction] });
  },
};

export const hireFromClan = {
  validate(state, cmd, ruleset) {
    const p = clanProblem(state, ruleset, cmd, clanPrices(state, ruleset).hire);
    if (p) return p;
    const type = raiderType(state, ruleset);
    const spot = [cmd.tile, ...neighbourCache(state.map)[cmd.tile].filter((j) => j >= 0)].find((t) => canStand(state, ruleset, type, cmd.faction, t));
    return spot === undefined ? refuseC('noRoom', 'No room by the camp') : null;
  },
  apply(state, cmd, events, ruleset) {
    const c = clans(ruleset);
    const camp = state.raiders.camps[cmd.tile];
    pay(state, cmd.faction, clanPrices(state, ruleset).hire);
    const type = raiderType(state, ruleset);
    const spot = [cmd.tile, ...neighbourCache(state.map)[cmd.tile].filter((j) => j >= 0)].find((t) => canStand(state, ruleset, type, cmd.faction, t));
    const u = createUnit(state, ruleset, type, cmd.faction, spot);
    u.moves = 0;
    camp.progress = (camp.progress ?? 0) + (c.paidProgress ?? 5);
    events.push({ type: 'clanHired', faction: cmd.faction, tile: cmd.tile, unit: u.id, unitType: type });
  },
};

export const inciteClan = {
  validate(state, cmd, ruleset) {
    const p = clanProblem(state, ruleset, cmd, clanPrices(state, ruleset).incite);
    if (p) return p;
    const t = state.factions.find((x) => x.id === cmd.target);
    if (!t?.alive || cmd.target === cmd.faction || t.minor) return refuseC('badTarget', 'Choose a rival to incite them against');
    return null;
  },
  apply(state, cmd, events, ruleset) {
    const c = clans(ruleset);
    const camp = state.raiders.camps[cmd.tile];
    pay(state, cmd.faction, clanPrices(state, ruleset).incite);
    camp.incited = { by: cmd.faction, target: cmd.target, until: state.turn + (c.inciteTurns ?? 15) };
    camp.progress = (camp.progress ?? 0) + (c.paidProgress ?? 5);
    events.push({ type: 'clanIncited', faction: cmd.faction, target: cmd.target, tile: cmd.tile });
  },
};

/** The camp a raider belongs to (its own, else the nearest). */
function campOf(state, unit) {
  if (unit.camp !== undefined && state.raiders.camps[unit.camp]) return state.raiders.camps[unit.camp];
  const near = Object.keys(state.raiders.camps).map(Number).sort((a, b) => distance(state.map, unit.tile, a) - distance(state.map, unit.tile, b) || a - b)[0];
  return near === undefined ? null : state.raiders.camps[near];
}

/** A camp that has stood long enough settles as a free city (working copy). */
function settleCamp(state, ruleset, tile, events, foundCity) {
  const c = clans(ruleset);
  if ((state.owner[tile] ?? null) !== null) return false;
  if (Object.values(state.cities ?? {}).some((x) => distance(state.map, x.tile, tile) < (c.settleDistance ?? 4))) return false;
  const camp = state.raiders.camps[tile];
  delete state.raiders.camps[tile];
  const { city } = foundCity(state, ruleset, FREE, tile);
  city.capital = false;
  city.originalCapital = false;
  city.buildings = [];
  const names = c.names ?? [];
  if (names.length) city.name = names[(camp.name ?? 0) % names.length];
  city.loyalty = ruleset.tuning?.loyalty?.free?.startLoyalty ?? 50;
  for (const u of Object.values(state.units)) if (u.faction === RAIDERS && (u.camp === tile || distance(state.map, u.tile, tile) <= 1)) { u.faction = FREE; u.activity = 'fortify'; delete u.camp; }
  events.push({ type: 'campSettled', tile, city: city.id, name: city.name, global: true });
  return true;
}

/** Move and fight one raider (working copy). */
function actRaider(state, ruleset, unit, events, runBattle) {
  const r = ruleset.tuning.raiders;
  const camp = campOf(state, unit);
  const incited = camp?.incited && camp.incited.until > state.turn ? camp.incited : null;
  const range = (r.aggroRange ?? 4) * (incited ? 2 : 1);
  // Bribed: this camp's raiders leave the payer alone; incited: they go only for the target.
  const spared = (f) => (camp?.bribed?.[f] ?? -1) > state.turn || (incited && f !== incited.target);
  const targets = [];
  for (const u of Object.values(state.units)) if (u.faction !== RAIDERS && !spared(u.faction) && distance(state.map, unit.tile, u.tile) <= range) targets.push(u.tile);
  for (const c of Object.values(state.cities ?? {})) if (!spared(c.faction) && distance(state.map, unit.tile, c.tile) <= range) targets.push(c.tile);
  targets.sort((a, b) => distance(state.map, unit.tile, a) - distance(state.map, unit.tile, b) || a - b);
  const target = targets[0];
  if (target === undefined) {
    // Nothing near: drift back towards the nearest camp.
    const camps = Object.keys(state.raiders.camps).map(Number).sort((a, b) => distance(state.map, unit.tile, a) - distance(state.map, unit.tile, b) || a - b);
    if (camps.length && distance(state.map, unit.tile, camps[0]) > 2) walkTowards(state, ruleset, unit, camps[0]);
    return;
  }
  if (attackProblem(state, ruleset, unit, target) !== null) walkTowards(state, ruleset, unit, target);
  if (state.units[unit.id] && attackProblem(state, ruleset, unit, target) === null) {
    // Only civilians there: the raiders carry them off.
    const city = Object.values(state.cities ?? {}).find((c) => c.tile === target);
    if (!city && !defenderAt(state, ruleset, unit.faction, target)) {
      for (const u of unitsAt(state, target)) {
        if (u.faction === RAIDERS) continue;
        delete state.units[u.id];
        events.push({ type: 'unitKilled', unit: u.id, unitType: u.type, faction: u.faction, tile: target, by: RAIDERS });
      }
      unit.tile = target;
      unit.moves = 0;
      return;
    }
    const spec = buildSpec(state, ruleset, unit, target);
    spec.from = unit.tile;
    // Raiders never take cities: they wound units and batter walls.
    if (spec.kind === 'city') {
      const city = state.cities[spec.defender.city.ref];
      if ((city.hp ?? 1) <= 1) return;
    }
    runBattle(state, ruleset, spec, events, { forceAuto: true });
    if (city && city.hp === 0) city.hp = 1;
    if (state.pendingCapture?.faction === RAIDERS) state.pendingCapture = null;
  }
}

function walkTowards(state, ruleset, unit, goal) {
  const nbs = neighbourCache(state.map);
  let best = null;
  for (const j of nbs[goal]) {
    if (j < 0 || !canStand(state, ruleset, unit.type, unit.faction, j, unit.id)) continue;
    const plan = j === unit.tile ? { tiles: [] } : findPath(state, ruleset, unit, j);
    if (plan && (!best || plan.tiles.length < best.tiles.length)) best = { tiles: plan.tiles };
  }
  if (!best) return;
  for (const t of best.tiles) {
    if (unit.moves <= 0 || !canStand(state, ruleset, unit.type, unit.faction, t, unit.id)) break;
    unit.tile = t;
    unit.moves -= 1;
  }
}

/** End of round: camps appear, camps send out raiders, raiders act and heal. */
export function runRaiders(state, ruleset, events, runBattle, foundCity = null) {
  // No raiders in a front-line war (phase 19): the two armies are the only threat.
  if (!raidersOn(state) || !state.map || !ruleset.tuning?.raiders || state.frontline) return;
  const r = ruleset.tuning.raiders;
  const raging = state.setup.raiders === 'raging' ? 2 : 1;
  state.raiders ??= { camps: {}, lastCamp: 0 };
  const maxCamps = Math.max(1, Math.floor(landTiles(state, ruleset).length / (r.campsPerLand ?? 250))) * raging;
  if (state.turn >= (r.firstCampTurn ?? 6) && state.turn - state.raiders.lastCamp >= Math.ceil((r.campEvery ?? 10) / raging)
    && Object.keys(state.raiders.camps).length < maxCamps) {
    spawnCamp(state, ruleset, events);
    state.raiders.lastCamp = state.turn;
  }
  for (const [key, camp] of Object.entries(state.raiders.camps)) {
    const tile = Number(key);
    camp.age += 1;
    // December 2026: a clan settles into a free city in time.
    if (clansOn(state, ruleset) && foundCity) {
      camp.progress = (camp.progress ?? 0) + 1;
      if (camp.progress >= (clans(ruleset).convertAt ?? 60) && settleCamp(state, ruleset, tile, events, foundCity)) continue;
    }
    const near = Object.values(state.units).filter((u) => u.faction === RAIDERS && distance(state.map, u.tile, tile) <= 3).length;
    const incited = camp.incited && camp.incited.until > state.turn;
    if (camp.age % Math.ceil((r.spawnEvery ?? 6) / raging / (incited ? 2 : 1)) === 0 && near < (r.maxPerCamp ?? 2) + (incited ? 1 : 0)) {
      const type = raiderType(state, ruleset);
      const spot = [tile, ...neighbourCache(state.map)[tile].filter((j) => j >= 0)].find((t) => canStand(state, ruleset, type, RAIDERS, t));
      if (spot !== undefined) {
        const u = createUnit(state, ruleset, type, RAIDERS, spot);
        u.camp = tile;
        events.push({ type: 'raiderAppeared', unit: u.id, tile: spot });
      }
    }
  }
  const raiders = Object.values(state.units).filter((u) => u.faction === RAIDERS).sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const unit of raiders) {
    if (!state.units[unit.id]) continue;
    unit.moves = ruleset.units[unit.type].moves;
    if (unit.hp < 100 && !unit.acted) unit.hp = Math.min(100, unit.hp + (ruleset.tuning?.healing?.neutral ?? 10));
    unit.acted = false;
    actRaider(state, ruleset, unit, events, runBattle);
  }
}
