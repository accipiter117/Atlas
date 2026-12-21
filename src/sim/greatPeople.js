// Great people (December 2026 depth pass, docs/DEPTH.md section 4; Civilization VI).
//
// Districts earn great person points of their kind each turn (a district's greatPeople field,
// plus one for each building inside it). Each kind has a line of named great people
// (rules/<mod>/greatPeople.json, in order); the next one in a line is open once the world has
// reached their era. At the end of each round, whoever has the most points of a kind, and at
// least that person's cost, recruits them (their points drop by the cost). A faction short of
// the cost can patronise: pay gold or faith for the points it lacks.
//
// A great person is used the moment they are recruited (no unit to walk anywhere): their
// one-off deeds happen at once (gold, faith, production into a build, boosts to techs or civics,
// a free unit, envoys, a governor title) and their lasting effects settle in one city: the one
// with the most of their district's buildings (the capital if none). All numbers are data.

import { currentFactionId } from './queries.js';
import { worldEra } from './calendar.js';
import { available, costOf, researchOf, speedMultiplier } from './progression.js';
import { districtDef } from './districts.js';
import { spawnUnit } from './buildings.js';
import { createWork } from './greatWorks.js';
import { effectsFor, yieldHook } from './effects/index.js';
import { prophetFounding, prophetKind, religionsFull, foundedBy, prophetWaiting } from './religion.js';

const tun = (ruleset) => ruleset.tuning?.greatPeople ?? {};
const refuse = (code, message) => ({ code, message });

export const greatPeopleOn = (ruleset) => Object.keys(ruleset.greatPeople ?? {}).length > 0;

/** The kinds in use, in the order the data lists them. */
export function greatKinds(ruleset) {
  return [...new Set(Object.values(ruleset.greatPeople ?? {}).map((g) => g.kind))];
}

/** state.greatPeople: { points: { faction: { kind: n } }, recruited: { person: { faction, turn, city } } }. */
function record(state) {
  state.greatPeople ??= { points: {}, recruited: {} };
  return state.greatPeople;
}

/**
 * Whether a faction may recruit this kind: with prophets founding religions (December 2026, Civ VI),
 * no more Great Prophets once every religion is founded, and none for a faction that already has a
 * religion or a prophet waiting to found one.
 */
export function mayRecruit(state, ruleset, factionId, kind) {
  if (!prophetFounding(ruleset) || kind !== prophetKind(ruleset)) return true;
  return !religionsFull(state, ruleset) && !foundedBy(state, factionId) && !prophetWaiting(state, factionId);
}

/** Great person points one working district earns each turn, by kind (one more per building in it). */
export function districtPoints(ruleset, city, d) {
  const out = {};
  if (!d?.built || d.pillaged) return out;
  const def = districtDef(ruleset, d.id);
  const base = def?.replaces ?? d.id;
  const inside = (city.buildings ?? []).filter((b) => { const h = ruleset.buildings?.[b]?.district; return h && (h === d.id || h === base); }).length;
  for (const [kind, n] of Object.entries(def?.greatPeople ?? {})) out[kind] = n + inside * (tun(ruleset).perBuilding ?? 1);
  return out;
}

/** The next great person of a kind, open now (their era reached by the world), or null. */
export function nextGreat(state, ruleset, kind) {
  if (prophetFounding(ruleset) && kind === prophetKind(ruleset) && religionsFull(state, ruleset)) return null;
  const era = ruleset.eras?.[worldEra(state, ruleset)]?.index ?? 0;
  const taken = state.greatPeople?.recruited ?? {};
  for (const g of Object.values(ruleset.greatPeople ?? {})) {
    if (g.kind !== kind || taken[g.id]) continue;
    return (ruleset.eras?.[g.era]?.index ?? 0) <= era ? g : null;
  }
  return null;
}

/** Points a great person costs (their era's cost from tuning, times the game speed). */
export function greatCost(state, ruleset, person) {
  const base = tun(ruleset).cost?.[person.era] ?? person.cost ?? 60;
  return Math.max(1, Math.round(base * speedMultiplier(state, ruleset)));
}

/** Great person points a faction earns each turn, by kind. */
export function pointsPerTurn(state, ruleset, factionId) {
  const out = {};
  let effects = null;
  for (const city of Object.values(state.cities ?? {})) {
    if (city.faction !== factionId) continue;
    for (const d of city.districts ?? []) {
      for (const [kind, n] of Object.entries(districtPoints(ruleset, city, d))) out[kind] = (out[kind] ?? 0) + n;
    }
    // December 2026: wonders and other effects that earn great person points (greatPersonPoints).
    effects ??= effectsFor(state, ruleset, factionId).filter((e) => e.effect === 'greatPersonPoints');
    if (effects.length) for (const [kind, n] of Object.entries(yieldHook('greatPoints', state, ruleset, factionId, { city }, effects))) out[kind] = (out[kind] ?? 0) + n;
  }
  return out;
}

/** Start of a faction's turn (working copy): this turn's points. */
export function startGreatPeopleTurn(state, ruleset, factionId) {
  if (!greatPeopleOn(ruleset)) return;
  const f = state.factions.find((x) => x.id === factionId);
  if (!f || f.minor) return;
  const mine = (record(state).points[factionId] ??= {});
  for (const [kind, n] of Object.entries(pointsPerTurn(state, ruleset, factionId))) mine[kind] = (mine[kind] ?? 0) + n;
}

/** The city a great person settles in: the most of their district's buildings, else the capital. */
function homeCity(state, ruleset, factionId, kind) {
  const cities = Object.values(state.cities ?? {}).filter((c) => c.faction === factionId);
  let best = null;
  for (const c of cities) {
    let n = -1;
    for (const d of c.districts ?? []) {
      const def = districtDef(ruleset, d.id);
      if (!d.built || !def?.greatPeople?.[kind]) continue;
      const base = def.replaces ?? d.id;
      n = Math.max(n, (c.buildings ?? []).filter((b) => { const h = ruleset.buildings?.[b]?.district; return h && (h === d.id || h === base); }).length);
    }
    if (n >= 0 && (!best || n > best.n || (n === best.n && c.pop > best.c.pop))) best = { c, n };
  }
  return (best?.c ?? cities.find((c) => c.capital) ?? cities[0] ?? null);
}

/** Boost the n cheapest open, unboosted techs (or civics) of a faction (working copy). */
export function boostResearch(state, ruleset, factionId, tree, n) {
  const f = state.factions.find((x) => x.id === factionId);
  if (!f || !ruleset[tree]) return;
  const r = researchOf(f, tree);
  const share = ruleset.tuning?.progression?.boostShare ?? 0.4;
  const open = available(state, ruleset, factionId, tree).filter((id) => !ruleset[tree][id].repeatable && !r.boosted.includes(id))
    .sort((a, b) => costOf(state, ruleset, a, tree, factionId) - costOf(state, ruleset, b, tree, factionId) || (a < b ? -1 : 1));
  for (const id of open.slice(0, n)) {
    r.boosted.push(id);
    r.progress[id] = (r.progress[id] ?? 0) + Math.round(costOf(state, ruleset, id, tree, factionId) * share);
  }
}

/** Recruit a great person for a faction (working copy): their deeds now, their effects from now on. */
export function recruit(state, ruleset, factionId, person, events) {
  const rec = record(state);
  const city = homeCity(state, ruleset, factionId, person.kind);
  rec.recruited[person.id] = { faction: factionId, turn: state.turn, city: city?.id ?? null };
  const f = state.factions.find((x) => x.id === factionId);
  for (const deed of person.deeds ?? []) {
    if (deed.gold) f.stocks.gold += deed.gold;
    if (deed.faith) f.stocks.faith = (f.stocks.faith ?? 0) + deed.faith;
    if (deed.production && city?.queue?.length) city.progress = (city.progress ?? 0) + deed.production;
    if (deed.boostTechs || deed.boostCivics) {
      boostResearch(state, ruleset, factionId, deed.boostTechs ? 'techs' : 'civics', deed.boostTechs ?? deed.boostCivics);
    }
    if (deed.unit && city && ruleset.units?.[deed.unit]) { const e = spawnUnit(state, ruleset, city, deed.unit); if (e) events.push(e); }
    if (deed.governorTitles) { state.governors ??= {}; const g = (state.governors[factionId] ??= { titles: 0, spent: 0, list: {} }); g.bonus = (g.bonus ?? 0) + deed.governorTitles; g.titles += deed.governorTitles; }
    if (deed.envoys) { state.envoys ??= {}; const e = (state.envoys[factionId] ??= { tokens: 0, points: 0, sent: {} }); e.tokens += deed.envoys; }
  }
  events.push({ type: 'greatPersonRecruited', faction: factionId, person: person.id, kind: person.kind, city: city?.id ?? null, global: true });
  // December 2026: Great Writers, Artists and Musicians create a great work; a Great Prophet brings a relic.
  const workKind = ruleset.tuning?.greatWorks?.fromPeople?.[person.kind];
  if (workKind) createWork(state, ruleset, factionId, workKind, person.id, city?.id ?? null, events);
  // December 2026: Great Generals and Admirals also take the field, leading the units around them.
  const commander = ruleset.tuning?.formations?.commanders?.[person.kind];
  if (commander && city && ruleset.units?.[commander]) { const e = spawnUnit(state, ruleset, city, commander); if (e) events.push({ ...e, person: person.id }); }
  // December 2026: a Great Prophet waits to found your religion.
  if (prophetFounding(ruleset) && person.kind === prophetKind(ruleset) && !foundedBy(state, factionId) && !religionsFull(state, ruleset)) {
    state.religion ??= { pantheons: {}, religions: {} };
    (state.religion.prophets ??= {})[factionId] = person.id;
    events.push({ type: 'prophetReady', faction: factionId, person: person.id });
  }
}

/** End of each round (working copy): each kind's open great person goes to whoever has earned them. */
export function greatPeopleRound(state, ruleset, events) {
  if (!greatPeopleOn(ruleset)) return;
  const rec = record(state);
  for (const kind of greatKinds(ruleset)) {
    const person = nextGreat(state, ruleset, kind);
    if (!person) continue;
    const cost = greatCost(state, ruleset, person);
    let best = null;
    for (const id of state.seatOrder) {
      const f = state.factions.find((x) => x.id === id);
      if (!f?.alive || f.minor || !mayRecruit(state, ruleset, id, kind)) continue;
      const p = rec.points[id]?.[kind] ?? 0;
      if (p >= cost && (!best || p > best.p)) best = { id, p };
    }
    if (!best) continue;
    rec.points[best.id][kind] -= cost;
    recruit(state, ruleset, best.id, person, events);
  }
}

/** What patronising the open great person of a kind costs a faction now: { gold, faith } (null if none open). */
export function patronPrice(state, ruleset, factionId, kind) {
  const person = nextGreat(state, ruleset, kind);
  if (!person) return null;
  const short = Math.max(0, greatCost(state, ruleset, person) - (state.greatPeople?.points?.[factionId]?.[kind] ?? 0));
  return { person: person.id, short, gold: Math.ceil(short * (tun(ruleset).goldPerPoint ?? 3)), faith: Math.ceil(short * (tun(ruleset).faithPerPoint ?? 2)) };
}

export const patronGreatPerson = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    if (!greatPeopleOn(ruleset)) return refuse('noGreatPeople', 'There are no great people in these rules');
    const price = patronPrice(state, ruleset, cmd.faction, cmd.kind);
    if (!price) return refuse('noneOpen', 'Nobody of that kind can be recruited yet');
    if (!mayRecruit(state, ruleset, cmd.faction, cmd.kind)) return refuse('hasReligion', 'Your Great Prophet has already come');
    if (!['gold', 'faith'].includes(cmd.with)) return refuse('badPayment', 'Pay with gold or faith');
    const f = state.factions.find((x) => x.id === cmd.faction);
    if ((f.stocks?.[cmd.with] ?? 0) < price[cmd.with]) return refuse('tooDear', `Not enough ${cmd.with}`);
    return null;
  },
  apply(state, cmd, events, ruleset) {
    const price = patronPrice(state, ruleset, cmd.faction, cmd.kind);
    const f = state.factions.find((x) => x.id === cmd.faction);
    f.stocks[cmd.with] -= price[cmd.with];
    const pts = (record(state).points[cmd.faction] ??= {});
    pts[cmd.kind] = Math.max(0, (pts[cmd.kind] ?? 0) + price.short - greatCost(state, ruleset, ruleset.greatPeople[price.person]));
    recruit(state, ruleset, cmd.faction, ruleset.greatPeople[price.person], events);
  },
};

/** The lasting effects of a faction's great people, each in the city they settled in. */
export function greatPeopleEffects(state, ruleset, factionId) {
  const out = [];
  for (const [id, r] of Object.entries(state.greatPeople?.recruited ?? {})) {
    if (r.faction !== factionId || r.city === null || state.cities?.[r.city]?.faction !== factionId) continue;
    for (const e of ruleset.greatPeople?.[id]?.effects ?? []) out.push({ ...e, scope: e.scope ?? 'thisCity', source: { kind: 'greatPerson', id, city: r.city } });
  }
  return out;
}
