// Ages, era score, dedications, loyalty and emergencies (December 2026 depth pass,
// docs/DEPTH.md section 6; Civilization VI: Rise and Fall).
//
// Era score. Historic moments earn a civ era score (tuning.ages.moments: an event type to points,
// a few only the first time). When a civ enters a new era its age is judged on the score earned
// in the era just ended: below darkBelow a dark age, at goldenAt or more a golden age (a heroic
// age when the age before was dark), else a normal one. The bars rise with each era. In the
// final era (Real Era Stop) a new age begins every cycleTurns, so the sandbox keeps its rhythm.
//
// Dedications. At the start of each age a civ chooses a dedication (heroic: two): its effects
// last the age, and it makes some moments worth more. The age's own effects come from
// tuning.ages.effects (golden: content cities; dark: restless ones).
//
// Loyalty. Every city of a major civ has loyalty from 0 to 100. Each turn it moves by the
// pressure of nearby cities (their citizens, fading with distance, your own pushing up and
// everyone else's pushing down), its amenities, a governor in it, and your age. A capital never
// wavers. A city at 0 loyalty breaks away and joins the civ pressing on it hardest.
//
// Emergencies. When a civ takes another's original capital, every other civ that has met both
// joins an emergency to take it back within emergencyTurns. If the city changes hands again in
// time, they share the reward; if not, the conqueror is rewarded instead.

import { currentFactionId } from './queries.js';
import { eraOf } from './progression.js';
import { finalEraOf } from './calendar.js';
import { tileHex } from './map.js';
import { pairKey, FREE } from './diplomacy.js';
import { createUnit } from './units.js';
import { amenitiesFor } from './amenities.js';

const tun = (ruleset) => ruleset.tuning?.ages ?? null;
const refuse = (code, message) => ({ code, message });
export const agesOn = (ruleset) => Boolean(tun(ruleset));

/** A faction's age record. */
export function ageOf(state, factionId) {
  return state.ages?.[factionId] ?? null;
}

function record(state, ruleset, f) {
  state.ages ??= {};
  state.ages[f.id] ??= { era: eraOf(state, ruleset, f.id), age: 'normal', score: 0, total: 0, since: state.turn, dedications: [], choose: 0, firsts: [], history: [] };
  return state.ages[f.id];
}

/** Era score bars for an era: { dark, golden }. */
export function ageBars(ruleset, eraId) {
  const t = tun(ruleset);
  const k = ruleset.eras?.[eraId]?.index ?? 0;
  return { dark: (t.darkBelow ?? 12) + k * (t.barStep ?? 2), golden: (t.goldenAt ?? 24) + k * (t.barStep ?? 2) };
}

/** Points for one moment for a faction (with its dedications' extra), or 0. */
function momentPoints(state, ruleset, a, kind) {
  const t = tun(ruleset);
  const m = t.moments?.[kind];
  if (!m) return 0;
  const first = typeof m === 'object' && m.first;
  if (first && a.firsts.includes(kind)) return 0;
  if (first) a.firsts.push(kind);
  let n = typeof m === 'object' ? m.points : m;
  for (const d of a.dedications) n += ruleset.dedications?.[d]?.moments?.[kind] ?? 0;
  return n;
}

/** Score historic moments from a command's events (after each command). */
export function noteAgeEvents(state, ruleset, events) {
  if (!agesOn(ruleset) || !state.factions) return;
  const give = (fid, kind, extra = {}) => {
    const f = state.factions.find((x) => x.id === fid);
    if (!f || f.minor || !f.alive) return;
    const a = record(state, ruleset, f);
    const n = momentPoints(state, ruleset, a, kind);
    if (!n) return;
    a.score += n;
    a.total += n;
    events.push({ type: 'historicMoment', faction: fid, moment: kind, points: n, ...extra });
  };
  for (const e of events) {
    if (e.type === 'historicMoment') continue;
    switch (e.type) {
      case 'cityFounded': give(e.faction, 'cityFounded'); break;
      case 'wonderBuilt': give(e.faction, 'wonderBuilt'); break;
      case 'districtBuilt': give(e.faction, 'districtBuilt'); break;
      case 'cityCaptured': give(e.faction, 'cityCaptured'); break;
      case 'religionFounded': give(e.faction, 'religionFounded'); break;
      case 'pantheonChosen': give(e.faction, 'pantheonChosen'); break;
      case 'greatPersonRecruited': give(e.faction, 'greatPersonRecruited'); break;
      case 'tradeRouteStarted': give(e.faction, 'tradeRouteStarted'); break;
      case 'factionMet': give(e.faction, 'factionMet'); break;
      case 'patronGained': give(e.faction, 'suzerain'); break;
      case 'governorPromoted': give(e.faction, 'governorPromoted'); break;
      case 'campCleared': give(e.faction, 'campCleared'); break;
      case 'unitKilled': if (e.by) give(e.by, 'unitKilled'); break;
      case 'goalMet': give(e.faction, 'goalMet'); break;
      case 'repeatLearned': give(e.faction, 'repeatLearned'); break;
      default: break;
    }
  }
}

/** Judge an age from the era score of the one before. */
function judge(ruleset, a, eraId) {
  const bars = ageBars(ruleset, eraId);
  if (a.score < bars.dark) return 'dark';
  if (a.score >= bars.golden) return a.age === 'dark' ? 'heroic' : 'golden';
  return 'normal';
}

/** End of each round (working copy): new eras and age cycles, loyalty, emergencies. */
export function agesRound(state, ruleset, events) {
  if (!agesOn(ruleset) || !state.cities) return;
  const t = tun(ruleset);
  const final = finalEraOf(ruleset);
  for (const f of state.factions) {
    if (!f.alive || f.minor || !f.research) continue;
    const a = record(state, ruleset, f);
    const era = eraOf(state, ruleset, f.id);
    const cycle = era === final && state.turn - a.since >= (t.cycleTurns ?? 40);
    if (era !== a.era || cycle) {
      const age = judge(ruleset, a, a.era);
      a.history.push({ era: a.era, age: a.age, score: a.score, until: state.turn });
      a.age = age;
      a.score = 0;
      // The first civ into an era earns a moment of its own (towards the age now beginning).
      if (era !== a.era && !(state.eraFirsts ??= {})[era]) { state.eraFirsts[era] = f.id; a.score += t.moments?.eraFirst ?? 0; a.total += t.moments?.eraFirst ?? 0; }
      a.era = era;
      a.since = state.turn;
      a.dedications = [];
      a.choose = age === 'heroic' ? (t.heroicDedications ?? 2) : 1;
      events.push({ type: 'ageBegan', faction: f.id, age, era, global: true });
    }
  }
  loyaltyRound(state, ruleset, events);
  emergenciesRound(state, ruleset, events);
}

/** The effects of a faction's age and its dedications. */
export function ageEffects(state, ruleset, factionId) {
  const a = state.ages?.[factionId];
  if (!a || !agesOn(ruleset)) return [];
  const out = [];
  for (const e of tun(ruleset).effects?.[a.age] ?? []) out.push({ ...e, scope: e.scope ?? 'everyCity', source: { kind: 'age', id: a.age } });
  for (const d of a.dedications) for (const e of ruleset.dedications?.[d]?.effects ?? []) out.push({ ...e, scope: e.scope ?? 'everyCity', source: { kind: 'dedication', id: d } });
  return out;
}

/** The dedications open to a faction now. */
export function dedicationsOpen(state, ruleset, factionId) {
  const a = state.ages?.[factionId];
  if (!a || a.choose < 1) return [];
  return Object.values(ruleset.dedications ?? {}).filter((d) => !a.dedications.includes(d.id) && (!d.ages || d.ages.includes(a.age))).map((d) => d.id);
}

export const chooseDedication = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    if (!dedicationsOpen(state, ruleset, cmd.faction).includes(cmd.dedication)) return refuse('notOpen', 'That dedication cannot be chosen now');
    return null;
  },
  apply(state, cmd, events) {
    const a = state.ages[cmd.faction];
    a.dedications.push(cmd.dedication);
    a.choose -= 1;
    events.push({ type: 'dedicationChosen', faction: cmd.faction, dedication: cmd.dedication });
  },
};

// ---- Loyalty ----

const hexes = (map, a, b) => {
  const x = tileHex(map, a);
  const y = tileHex(map, b);
  return (Math.abs(x.q - y.q) + Math.abs(x.r - y.r) + Math.abs(x.q + x.r - y.q - y.r)) / 2;
};

/** Loyalty pressure on a city, by faction (citizens of nearby cities, fading with distance). */
export function pressureOn(state, ruleset, city) {
  const t = ruleset.tuning?.loyalty ?? {};
  const reach = t.reach ?? 9;
  const out = {};
  for (const c of Object.values(state.cities ?? {})) {
    const d = hexes(state.map, c.tile, city.tile);
    if (d > reach) continue;
    const who = state.factions.find((f) => f.id === c.faction);
    if (!who || who.minor) continue;
    out[c.faction] = (out[c.faction] ?? 0) + c.pop * (reach + 1 - d) / (reach + 1) * (c.capital ? t.capitalWeight ?? 1.5 : 1);
  }
  return out;
}

/** How a city's loyalty moves this turn, and why: { total, parts: { pressure, amenities, governor, age } }. */
export function loyaltyChange(state, ruleset, city, amen = null) {
  const t = ruleset.tuning?.loyalty ?? {};
  const p = pressureOn(state, ruleset, city);
  const own = p[city.faction] ?? 0;
  const foreign = Object.entries(p).filter(([f]) => f !== city.faction).reduce((n, [, v]) => n + v, 0);
  const pressure = Math.max(-(t.maxPressure ?? 15), Math.min(t.maxPressure ?? 15, (own - foreign) * (t.pressureScale ?? 0.5)));
  let amenities = 0;
  const balance = (amen ?? amenitiesFor(state, ruleset, city.faction))[city.id]?.balance ?? 0;
  amenities = Math.max(-(t.maxAmenities ?? 6), Math.min(t.maxAmenities ?? 6, balance * (t.perAmenity ?? 1)));
  const gov = state.governors?.[city.faction] && Object.values(state.governors[city.faction].list).some((g) => g.city === city.id && g.establishing === 0) ? t.governor ?? 8 : 0;
  const age = t.age?.[state.ages?.[city.faction]?.age] ?? 0;
  const parts = { pressure: Math.round(pressure * 10) / 10, amenities, governor: gov, age, base: t.base ?? 1 };
  return { total: Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * 10) / 10, parts };
}

/**
 * December 2026 (Civ VI): a city that loses all loyalty becomes a free city, with its garrison and a
 * militia to hold it. A free city takes no turns; its loyalty (to its independence) recovers a little
 * each round and falls under the pressure of nearby major civs, and at nothing it joins whichever
 * presses on it hardest. Anyone may take a free city by force without declaring war.
 */
function freeCityRound(state, ruleset, city, events) {
  const t = ruleset.tuning.loyalty.free ?? {};
  const p = pressureOn(state, ruleset, city);
  const foreign = Object.values(p).reduce((n, v) => n + v, 0);
  const change = (t.recovery ?? 2) - Math.min(t.maxPressure ?? 15, foreign * (ruleset.tuning.loyalty.pressureScale ?? 0.5));
  city.loyalty = Math.max(0, Math.min(100, Math.round(((city.loyalty ?? 50) + change) * 10) / 10));
  if (city.loyalty > 0) return;
  const to = Object.entries(p).filter(([fid]) => state.factions.find((x) => x.id === fid)?.alive).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0];
  if (!to) { city.loyalty = 25; return; }
  city.faction = to;
  city.loyalty = ruleset.tuning.loyalty.afterFlip ?? 50;
  city.queue = [];
  city.progress = 0;
  for (const u of Object.values(state.units ?? {})) if (u.faction === FREE && u.tile === city.tile) delete state.units[u.id];
  events.push({ type: 'cityRevolted', city: city.id, name: city.name, faction: to, from: FREE, global: true });
}

/** A city breaks free (working copy): its garrison and a militia stay to hold it for the free cities. */
export function breakFree(state, ruleset, city, events) {
  const from = city.faction;
  const t = ruleset.tuning.loyalty.free ?? {};
  city.faction = FREE;
  city.capital = false;
  city.loyalty = t.startLoyalty ?? 50;
  city.queue = [];
  city.progress = 0;
  for (const u of Object.values(state.units ?? {})) {
    if (u.tile !== city.tile || u.faction !== from) continue;
    if (ruleset.unitClasses?.[ruleset.units[u.type]?.class]?.civilian) delete state.units[u.id];
    else { u.faction = FREE; u.activity = 'fortify'; u.goto = null; }
  }
  const militia = t.militia ?? 'spearman';
  if (ruleset.units[militia] && !Object.values(state.units).some((u) => u.tile === city.tile && u.faction === FREE)) {
    const u = createUnit(state, ruleset, militia, FREE, city.tile);
    if (u) u.activity = 'fortify';
  }
  events.push({ type: 'cityFreed', city: city.id, name: city.name, from, global: true });
}

function loyaltyRound(state, ruleset, events) {
  if (!ruleset.tuning?.loyalty) return;
  const amen = {};
  for (const city of Object.values(state.cities)) {
    if (city.faction === FREE) { freeCityRound(state, ruleset, city, events); continue; }
    const f = state.factions.find((x) => x.id === city.faction);
    if (!f || f.minor) continue;
    city.loyalty ??= 100;
    if (city.capital) { city.loyalty = 100; continue; }
    amen[city.faction] ??= amenitiesFor(state, ruleset, city.faction);
    city.loyalty = Math.max(0, Math.min(100, Math.round((city.loyalty + loyaltyChange(state, ruleset, city, amen[city.faction]).total) * 10) / 10));
    if (city.loyalty > 0) continue;
    // December 2026: with free cities in the rules, it breaks free first (Civ VI).
    if (ruleset.tuning.loyalty.free) { breakFree(state, ruleset, city, events); continue; }
    // The city breaks away to whoever presses hardest (another major), and settles down.
    const p = pressureOn(state, ruleset, city);
    const to = Object.entries(p).filter(([fid]) => fid !== city.faction && state.factions.find((x) => x.id === fid)?.alive).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0];
    if (!to) { city.loyalty = 25; continue; }
    const from = city.faction;
    city.faction = to;
    city.loyalty = ruleset.tuning.loyalty.afterFlip ?? 50;
    city.queue = [];
    city.progress = 0;
    // Its units go home (removed: they were the old owner's garrison).
    for (const u of Object.values(state.units ?? {})) if (u.tile === city.tile && u.faction === from) delete state.units[u.id];
    events.push({ type: 'cityRevolted', city: city.id, name: city.name, faction: to, from, global: true });
  }
}

// ---- Emergencies ----

function emergenciesRound(state, ruleset, events) {
  const t = tun(ruleset);
  if (!t.emergencyTurns) return;
  state.emergencies ??= [];
  for (const em of state.emergencies) {
    if (em.over) continue;
    const city = state.cities?.[em.city];
    const held = city && city.faction === em.target;
    if (!held || state.turn >= em.ends) {
      em.over = true;
      em.won = !held;
      const winners = em.won ? em.members : [em.target];
      for (const fid of winners) {
        const f = state.factions.find((x) => x.id === fid);
        if (!f?.alive) continue;
        const a = record(state, ruleset, f);
        a.score += t.emergencyScore ?? 4;
        a.total += t.emergencyScore ?? 4;
        f.stocks.gold += t.emergencyGold ?? 100;
      }
      events.push({ type: 'emergencyEnded', target: em.target, city: em.city, won: em.won, members: em.members, global: true });
    }
  }
}

/** A capital taken (after each command): an emergency against the taker. */
export function noteEmergencies(state, ruleset, events) {
  const t = tun(ruleset);
  if (!t?.emergencyTurns) return;
  for (const e of events) {
    if (e.type !== 'cityCaptured') continue;
    const city = state.cities?.[e.city];
    const from = state.factions.find((x) => x.id === e.from);
    if (!city || !from || from.minor || !city.originalCapital || city.foundedBy !== e.from) continue;
    const members = state.factions.filter((f) => f.alive && !f.minor && f.id !== e.faction && (f.id === e.from || state.diplomacy?.met?.includes(pairKey(f.id, e.faction)))).map((f) => f.id);
    if (members.length < 2) continue;
    state.emergencies ??= [];
    state.emergencies.push({ target: e.faction, city: e.city, members, began: state.turn, ends: state.turn + t.emergencyTurns, over: false });
    events.push({ type: 'emergencyBegan', target: e.faction, city: e.city, name: city.name, members, global: true });
  }
}
