// Historical theatres H3: minor powers (docs/THEATRES.md section 5.4).
//
// A minor power (Massalia, Sparta, Tyre...) is an ordinary faction with `minor` set to its entry
// in minors.json: it has cities, units and turns like anyone else, but it never founds a city,
// never wins, and keeps a small army at home. Each minor has a type (minorTypes.json) whose
// effects go to its patron through the effects registry, plus, for some types, a unit handed
// over every few turns.
//
// Patronage. Every major faction has influence with every minor, earned by gifts of gold, by
// trade routes into the minor's cities and by killing the minor's enemies, and fading a little
// each round. The faction with the most influence (at least patronAt) becomes the patron; a
// rival takes over only by beating the patron by outbidBy. A minor joins its patron's wars and
// leaves them when the patron makes peace or loses the patronage. Declaring war on a minor
// loses all your influence with it. A minor whose cities are all taken is gone for good, and
// so is its bonus.
//
// All numbers live in tuning.minors.
//
// Envoys (December 2026 depth pass, docs/DEPTH.md section 5; Civilization VI). With
// tuning.envoys set, standing with a minor is counted in envoys instead: every major earns
// influence each turn and, at each threshold, an envoy to send (sendEnvoy); the first to meet a
// city-state gets one there free, great people and gifts bring more. Each minor's envoys from a
// faction (stored in m.influence, as whole numbers that never fade) give bonuses at 1, 3 and 6
// envoys (its type's envoyYield); the suzerain is whoever has the most, at least suzerainAt,
// and a rival must have more to take over. The suzerain has the type's own bonus and the minor
// fights its wars, as a patron did. Normal games get city-states too (tuning.cityStates by map
// size, from minors.json entries without a place on the map).

import { grantStartBuildings } from './districts.js';
import { currentFactionId } from './queries.js';
import { atWar, pairKey } from './diplomacy.js';
import { theatreOf } from './theatre.js';
import { canStand } from './units.js';
import { tileHex } from './map.js';
import { createRng, forkSeed } from '../core/rng.js';
import { questsTurn } from './quests.js';

const tun = (ruleset) => ruleset?.tuning?.minors ?? {};
const refuse = (code, message) => ({ code, message });

/** Is this faction a minor power? */
export const isMinor = (state, factionId) => Boolean(state.factions?.find((f) => f.id === factionId)?.minor);

/** Is standing with minors counted in envoys (docs/DEPTH.md 5)? */
export const envoysOn = (ruleset) => Boolean(ruleset?.tuning?.envoys);

/**
 * The minor powers this game uses: the loaded theatre's list; else, on a generated map,
 * city-states drawn from minors.json (those with no fixed place) by the seed, as many as the map
 * size and the setup's City-states option call for.
 */
export function minorsOf(ruleset, setup = null) {
  const t = theatreOf(ruleset);
  if (t) return (t.minors ?? []).filter((id) => ruleset.minors?.[id]);
  if (!setup?.map || setup.map.preset || !ruleset.tuning?.cityStates) return [];
  const pool = Object.values(ruleset.minors ?? {}).filter((m) => !m.retired && m.cities.every((c) => c.col === undefined)).map((m) => m.id);
  const size = setup.map.size ?? ruleset.tuning?.map?.defaultSize;
  const base = ruleset.tuning.cityStates.bySize?.[size] ?? 0;
  // A setup that does not ask (an old save, a rule test) has none; the setup screen asks for Normal.
  const k = { none: 0, few: 0.5, normal: 1, many: 1.5 }[setup.cityStates ?? 'none'] ?? 0;
  const n = Math.min(pool.length, Math.round(base * k));
  return createRng(forkSeed(setup.seed ?? 0, 'city-states')).shuffle(pool).slice(0, n);
}

/** The factions for the minor powers, appended after the players (ids carry on from theirs). */
export function minorFactions(ruleset, first, setup = null) {
  return minorsOf(ruleset, setup).map((id, k) => ({ id: `f${first + k}`, name: id, kind: 'ai', alive: true, minor: id }));
}

/** Every minor's record, keyed by its faction id: { id, influence, patron, since, joined }. */
export function emptyMinors(state) {
  // envoys: counted in envoys from the start (docs/DEPTH.md 5); a save from before has no flag.
  return Object.fromEntries(state.factions.filter((f) => f.minor).map((f) => [f.id, { id: f.minor, influence: {}, patron: null, since: null, joined: [], envoys: true }]));
}

const hexesApart = (map, a, b) => {
  const x = tileHex(map, a);
  const y = tileHex(map, b);
  return (Math.abs(x.q - y.q) + Math.abs(x.r - y.r) + Math.abs(x.q + x.r - y.q - y.r)) / 2;
};

/** The nearest hex (within three) that takes this unit, else null. */
function spotFor(state, ruleset, type, faction, at) {
  if (canStand(state, ruleset, type, faction, at)) return at;
  for (let d = 1; d <= 3; d += 1) {
    for (let i = 0; i < state.owner.length; i += 1) if (hexesApart(state.map, at, i) === d && canStand(state, ruleset, type, faction, i)) return i;
  }
  return null;
}

/**
 * Put each minor on the map (working copy): its cities (capital first) with names, sizes,
 * buildings and borders, and its defenders around the capital. A city on a hex someone
 * already holds is left out. deps: { foundCity, createUnit, assignCitizens }.
 */
export function placeMinors(state, ruleset, deps, spots = null) {
  const w = state.map.width;
  for (const [k, f] of state.factions.filter((x) => x.minor).entries()) {
    const def = ruleset.minors[f.minor];
    // A city-state on a generated map (docs/DEPTH.md 5): one city, on a spot found for it.
    const spot = def.cities[0].col === undefined ? spots?.[k] : undefined;
    // No room left for it on this map: it never was (no news of its fall).
    if (def.cities[0].col === undefined && spot === undefined) { f.alive = false; f.unplaced = true; continue; }
    const cities = (spot !== undefined ? [{ ...def.cities[0], col: spot % w, row: Math.floor(spot / w), capital: true }] : def.cities.slice(0, 3)).sort((a, b) => Number(Boolean(b.capital)) - Number(Boolean(a.capital)));
    let capital = null;
    for (const c of cities) {
      // On its hex, else the nearest free land within two hexes (a slip in the data).
      const free = (i) => state.owner[i] === null && !ruleset.terrain[state.map.terrainIds[state.map.terrain[i]]]?.water && !ruleset.terrain[state.map.terrainIds[state.map.terrain[i]]]?.impassable;
      const at = c.row * w + c.col;
      let tile = free(at) ? at : null;
      for (let d = 1; tile === null && d <= 2; d += 1) for (let i = 0; i < state.owner.length && tile === null; i += 1) if (hexesApart(state.map, at, i) === d && free(i)) tile = i;
      if (tile === null) continue;
      const { city } = deps.foundCity(state, ruleset, f.id, tile);
      if (c.name) city.name = c.name;
      const radius = c.borders ?? (c.size >= 3 ? 2 : 1);
      for (let i = 0; i < state.owner.length; i += 1) {
        if (state.owner[i] === null && hexesApart(state.map, tile, i) <= radius) { state.owner[i] = city.id; city.tilesClaimed += 1; }
      }
      // D1: buildings in districts bring their district (placed on its best tile).
      grantStartBuildings(state, ruleset, city, c.buildings);
      // D2 (agreed before D1): a big city starts with its Aqueduct where one can go, so it isn't far over its housing.
      if ((c.size ?? 1) >= (ruleset.tuning?.districts?.setupAqueductAt ?? 5) && ruleset.tuning?.housing) grantStartBuildings(state, ruleset, city, ['aqueduct']);
      if (c.size) { city.pop = c.size; deps.assignCitizens(state, ruleset, city); }
      capital ??= city;
    }
    if (!capital) continue;
    for (const type of def.units ?? []) {
      if (!ruleset.units[type]) continue;
      const spot = spotFor(state, ruleset, type, f.id, capital.tile);
      if (spot !== null) deps.createUnit(state, ruleset, type, f.id, spot);
    }
    for (const id of def.techs ?? []) if (ruleset.techs?.[id] && f.research && !f.research.known.includes(id)) f.research.known.push(id);
  }
}

/** The minors a faction is patron of (alive ones only). */
export function protegesOf(state, factionId) {
  return Object.entries(state.minors ?? {}).filter(([mid, m]) => m.patron === factionId && state.factions.find((f) => f.id === mid)?.alive).map(([mid]) => mid);
}

/** The effects a faction has from the minors it is patron of (for the effects registry). */
export function patronEffects(state, ruleset, factionId) {
  const out = [];
  for (const mid of protegesOf(state, factionId)) {
    const type = ruleset.minorTypes?.[ruleset.minors?.[state.minors[mid].id]?.type];
    for (const e of type?.effects ?? []) out.push({ ...e, scope: e.scope ?? 'everyCity', source: { kind: 'patron', id: state.minors[mid].id } });
  }
  // Envoys (docs/DEPTH.md 5): the type's yield at 1, 3 and 6 envoys, suzerain or not.
  if (envoysOn(ruleset)) {
    const tiers = ruleset.tuning.envoys.tiers ?? [];
    for (const [mid, m] of Object.entries(state.minors ?? {})) {
      const n = m.influence?.[factionId] ?? 0;
      const y = ruleset.minorTypes?.[ruleset.minors?.[m.id]?.type]?.envoyYield;
      if (!n || !y || !state.factions.find((f) => f.id === mid)?.alive) continue;
      for (const t of tiers) if (n >= t.at) out.push({ effect: 'yieldBonus', yield: y, amount: t.amount, scope: t.scope ?? 'everyCity', source: { kind: 'envoys', id: m.id } });
    }
  }
  return out;
}

/** A faction's envoy pool: { tokens, points, earned }. */
export function envoyPool(state, factionId) {
  state.envoys ??= {};
  state.envoys[factionId] ??= { tokens: 0, points: 0, earned: 0 };
  return state.envoys[factionId];
}

/** Influence needed for the next envoy. */
export const envoyCost = (ruleset, pool) => (ruleset.tuning.envoys.firstCost ?? 40) + (ruleset.tuning.envoys.costStep ?? 10) * (pool?.earned ?? 0);

export const addInfluence = (state, ruleset, mid, factionId, amount) => {
  const m = state.minors?.[mid];
  if (!m || isMinor(state, factionId) || factionId === mid || atWar(state, factionId, mid)) return;
  if (envoysOn(ruleset)) { m.influence[factionId] = (m.influence[factionId] ?? 0) + Math.floor(amount); return; }
  const cap = tun(ruleset).cap ?? 150;
  m.influence[factionId] = Math.min(cap, Math.round(((m.influence[factionId] ?? 0) + amount) * 10) / 10);
};

/** Influence a gift of this much gold buys (with envoys: how many envoys). */
export const giftInfluence = (ruleset, gold) => (envoysOn(ruleset) ? Math.floor(gold / (ruleset.tuning.envoys.goldPerEnvoy ?? 150)) : Math.floor(gold * (tun(ruleset).influencePerGold ?? 0.5)));

/** Units killed by a faction at war with a minor's enemy earn it influence with that minor (after each command). */
export function noteMinorEvents(state, ruleset, events) {
  if (!state.minors || envoysOn(ruleset)) return;
  const per = tun(ruleset).defenceInfluence ?? 8;
  for (const e of events) {
    if (e.type !== 'unitKilled' || !e.by || !state.factions.some((f) => f.id === e.by)) continue;
    for (const mid of Object.keys(state.minors)) {
      if (mid !== e.faction && atWar(state, mid, e.faction) && e.by !== mid) addInfluence(state, ruleset, mid, e.by, per);
    }
  }
}

/** War between two factions (working copy), as a minor joining its patron's war. */
function joinWar(state, a, b) {
  const k = pairKey(a, b);
  if ((state.wars ?? []).includes(k)) return false;
  state.wars = [...(state.wars ?? []), k].sort();
  if (state.diplomacy) {
    state.diplomacy.warSince[k] = state.turn;
    delete state.diplomacy.treaties[k];
    if (!state.diplomacy.met.includes(k)) { state.diplomacy.met.push(k); state.diplomacy.met.sort(); }
  }
  return true;
}

function leaveWar(state, a, b) {
  const k = pairKey(a, b);
  state.wars = (state.wars ?? []).filter((x) => x !== k);
  if (state.diplomacy) delete state.diplomacy.warSince[k];
}

/**
 * End of each round (working copy): trade routes earn influence, influence fades, patrons are
 * chosen (or outbid), minors join and leave their patrons' wars, and gift units arrive.
 * deps: { spawnUnit } (so this module needs nothing from cities and buildings).
 */
export function minorsRound(state, ruleset, events, deps) {
  if (!state.minors) return;
  const t = tun(ruleset);
  const alive = (id) => state.factions.find((f) => f.id === id)?.alive;
  for (const [mid, m] of Object.entries(state.minors)) {
    if (!alive(mid)) {
      if (m.patron) { events.push({ type: 'patronLost', minor: mid, faction: m.patron, conquered: true, global: true }); m.patron = null; }
      continue;
    }
    const envoys = envoysOn(ruleset);
    if (envoys) {
      // A game saved before envoys: its influence becomes envoys (one for each 10, at most 6).
      if (!m.envoys) {
        for (const f of Object.keys(m.influence)) m.influence[f] = Math.min(6, Math.floor(m.influence[f] / 10));
        m.envoys = true;
      }
      // Envoys never fade; war with the minor sends yours home.
      for (const f of Object.keys(m.influence)) if (!alive(f) || atWar(state, f, mid)) delete m.influence[f];
      // The first major to meet a city-state gets an envoy there.
      if (!m.welcomed && state.diplomacy) {
        const first = state.seatOrder.find((f) => f !== mid && !isMinor(state, f) && alive(f) && state.diplomacy.met.includes(pairKey(f, mid)));
        if (first) { m.welcomed = first; addInfluence(state, ruleset, mid, first, 1); events.push({ type: 'envoyWelcome', minor: mid, faction: first }); }
      }
    } else {
      // Trade routes into the minor's cities.
      for (const r of state.trade?.routes ?? []) {
        if (state.cities?.[r.dest]?.faction === mid) addInfluence(state, ruleset, mid, r.faction, t.routeInfluence ?? 3);
      }
      // Influence fades, and war ends it.
      for (const f of Object.keys(m.influence)) {
        if (!alive(f) || atWar(state, f, mid)) { delete m.influence[f]; continue; }
        m.influence[f] = Math.max(0, Math.round((m.influence[f] - (t.decay ?? 1)) * 10) / 10);
        if (!m.influence[f]) delete m.influence[f];
      }
    }
    // The patron (suzerain): the most influence or envoys (at least patronAt, or suzerainAt
    // envoys); a rival must beat the patron by outbidBy (with envoys: have more).
    const at = envoys ? ruleset.tuning.envoys.suzerainAt ?? 3 : t.patronAt ?? 30;
    const outbid = envoys ? 1 : t.outbidBy ?? 10;
    const ranked = Object.entries(m.influence).filter(([, v]) => v >= at).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    let next = m.patron && (m.influence[m.patron] ?? 0) >= at ? m.patron : null;
    const best = ranked[0];
    // With envoys, a tie for the most leaves nobody suzerain unless the holder is one of them.
    if (envoys && best && !next && ranked[1]?.[1] === best[1]) { /* a tie: nobody yet */ } else if (best && best[0] !== next && (!next || best[1] >= (m.influence[next] ?? 0) + outbid)) next = best[0];
    if (next !== m.patron) {
      if (m.patron) events.push({ type: 'patronLost', minor: mid, faction: m.patron, to: next, global: true });
      if (next) events.push({ type: 'patronGained', minor: mid, faction: next, from: m.patron, global: true });
      m.patron = next;
      m.since = next ? state.turn : null;
    }
    // Wars: the minor fights its patron's enemies, and stops when they are no longer.
    const enemies = m.patron ? state.factions.filter((f) => f.alive && f.id !== mid && f.id !== m.patron && atWar(state, m.patron, f.id)).map((f) => f.id) : [];
    for (const x of m.joined.filter((x) => !enemies.includes(x))) leaveWar(state, mid, x);
    m.joined = m.joined.filter((x) => enemies.includes(x));
    for (const x of enemies) {
      if (joinWar(state, mid, x)) { m.joined.push(x); events.push({ type: 'minorJoinedWar', minor: mid, faction: m.patron, target: x, global: true }); }
    }
    m.joined.sort();
    // A gift unit for the patron every few turns (militaristic minors).
    const gift = ruleset.minors?.[m.id]?.gift ?? ruleset.minorTypes?.[ruleset.minors?.[m.id]?.type]?.gift;
    if (gift && m.patron && m.since !== null && state.turn > m.since && (state.turn - m.since) % gift.every === 0) {
      // In the patron's capital, else its first city with room.
      const cities = Object.values(state.cities ?? {}).filter((c) => c.faction === m.patron).sort((a, b) => Number(b.capital) - Number(a.capital) || (a.id < b.id ? -1 : 1));
      let ev = null;
      for (const c of cities) { ev = deps.spawnUnit(state, ruleset, c, gift.unit); if (ev) break; }
      if (ev) events.push({ ...ev, type: 'minorGift', minor: mid });
    }
  }
}

/** Is this a gift a faction can make now? */
export function giftProblem(state, ruleset, faction, minor, gold) {
  const m = state.minors?.[minor];
  const f = state.factions.find((x) => x.id === faction);
  if (!m || !state.factions.find((x) => x.id === minor)?.alive) return refuse('unknownMinor', 'No such minor power');
  if (!f || f.minor) return refuse('notMajor', 'Only a major power can be a patron');
  if (atWar(state, faction, minor)) return refuse('atWar', 'You are at war with them');
  const least = envoysOn(ruleset) ? ruleset.tuning.envoys.goldPerEnvoy ?? 150 : tun(ruleset).minGift ?? 10;
  if (!Number.isInteger(gold) || gold < least) return refuse('badGift', 'Give at least the smallest gift');
  if ((f.stocks?.gold ?? 0) < gold) return refuse('notEnoughGold', 'Not enough gold');
  return null;
}

/** giftMinor: give a minor power gold for influence. */
export const giftMinor = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    return giftProblem(state, ruleset, cmd.faction, cmd.minor, cmd.gold);
  },
  apply(state, cmd, events, ruleset) {
    const f = state.factions.find((x) => x.id === cmd.faction);
    const m = state.factions.find((x) => x.id === cmd.minor);
    f.stocks.gold -= cmd.gold;
    if (m.stocks) m.stocks.gold += cmd.gold;
    const amount = giftInfluence(ruleset, cmd.gold);
    addInfluence(state, ruleset, cmd.minor, cmd.faction, amount);
    events.push({ type: 'minorGifted', faction: cmd.faction, minor: cmd.minor, gold: cmd.gold, influence: amount });
  },
};

/** Start of a major's turn (working copy, envoys on): influence towards the next envoy. */
export function startEnvoysTurn(state, ruleset, factionId, events, sumHook) {
  if (!envoysOn(ruleset) || !state.minors) return;
  const f = state.factions.find((x) => x.id === factionId);
  if (!f || f.minor) return;
  const pool = envoyPool(state, factionId);
  const known = new Set(f.civicResearch?.known ?? []);
  const t = ruleset.tuning.envoys;
  const civics = Object.entries(t.perTurnFromCivics ?? {}).reduce((n, [c, k]) => n + (known.has(c) ? k : 0), 0);
  pool.points += (t.perTurn ?? 1) + civics + (sumHook ? sumHook('influence', state, ruleset, factionId, {}) : 0);
  for (let guard = 0; guard < 5 && pool.points >= envoyCost(ruleset, pool); guard += 1) {
    pool.points -= envoyCost(ruleset, pool);
    pool.earned += 1;
    pool.tokens += 1;
    events.push({ type: 'envoyEarned', faction: factionId, tokens: pool.tokens });
  }
  // December 2026: quests from the city-states you know; each one done brings envoys there.
  questsTurn(state, ruleset, factionId, events, (mid, n) => addInfluence(state, ruleset, mid, factionId, n));
}

/** Envoy points a faction earns each turn (shown in Diplomacy). */
export function envoyRate(state, ruleset, factionId, sumHook = null) {
  if (!envoysOn(ruleset)) return 0;
  const f = state.factions.find((x) => x.id === factionId);
  const known = new Set(f?.civicResearch?.known ?? []);
  const t = ruleset.tuning.envoys;
  const civics = Object.entries(t.perTurnFromCivics ?? {}).reduce((n, [c, k]) => n + (known.has(c) ? k : 0), 0);
  return (t.perTurn ?? 1) + civics + (sumHook ? sumHook('influence', state, ruleset, factionId, {}) : 0);
}

/** Why a faction cannot send an envoy to this minor now (or null). */
export function envoyProblem(state, ruleset, faction, minor) {
  if (!envoysOn(ruleset)) return refuse('noEnvoys', 'These rules have no envoys');
  const m = state.minors?.[minor];
  if (!m || !state.factions.find((x) => x.id === minor)?.alive) return refuse('unknownMinor', 'No such city-state');
  if (isMinor(state, faction)) return refuse('notMajor', 'Only a major power sends envoys');
  if (atWar(state, faction, minor)) return refuse('atWar', 'You are at war with them');
  if (state.diplomacy && !state.diplomacy.met.includes(pairKey(faction, minor))) return refuse('notMet', 'Meet them first');
  if ((state.envoys?.[faction]?.tokens ?? 0) < 1) return refuse('noEnvoy', 'You have no envoy to send');
  return null;
}

/** sendEnvoy: one of your envoys goes to a city-state (docs/DEPTH.md 5). */
export const sendEnvoy = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    return envoyProblem(state, ruleset, cmd.faction, cmd.minor);
  },
  apply(state, cmd, events, ruleset) {
    envoyPool(state, cmd.faction).tokens -= 1;
    addInfluence(state, ruleset, cmd.minor, cmd.faction, 1);
    events.push({ type: 'envoySent', faction: cmd.faction, minor: cmd.minor, envoys: state.minors[cmd.minor].influence[cmd.faction] });
  },
};
