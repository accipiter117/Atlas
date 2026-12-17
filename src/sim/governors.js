// Governors (December 2026 depth pass, docs/DEPTH.md section 4; Civilization VI: Rise and Fall).
//
// A faction earns governor titles from civics (tuning.governors.titles: civic id to titles) and
// from great people. A title appoints a new governor or buys one promotion for a governor you
// have. A governor is sent to one of your cities; after establishTurns there (fewer for a city
// already holding a district of his trade, none if he has been there before) his effects and his
// promotions' effects reach that city only. Moving him starts the count again. Each governor also
// steadies his city's loyalty (ages.js).
//
// Governors and promotions are data (rules/<mod>/governors.json); promotions come in tiers: a
// tier needs at least one promotion of the tier before it.

import { currentFactionId } from './queries.js';

const tun = (ruleset) => ruleset.tuning?.governors ?? {};
const refuse = (code, message) => ({ code, message });

/** Is this ruleset using governors? */
export const governorsOn = (ruleset) => Object.keys(ruleset.governors ?? {}).length > 0;

/** A faction's governor record: { titles, spent, list: { id: { city, establishing, promotions, been } } }. */
export function governorsOf(state, factionId) {
  state.governors ??= {};
  state.governors[factionId] ??= { titles: 0, spent: 0, list: {} };
  return state.governors[factionId];
}

/** Titles a faction has not yet spent. */
export function titlesFree(state, factionId) {
  const g = state.governors?.[factionId];
  return g ? g.titles - g.spent : 0;
}

/** The effects of a faction's established governors, each scoped to its city. */
export function governorEffects(state, ruleset, factionId) {
  const out = [];
  const g = state.governors?.[factionId];
  if (!g) return out;
  for (const [id, gov] of Object.entries(g.list)) {
    const def = ruleset.governors?.[id];
    if (!def || gov.city === null || gov.establishing > 0 || state.cities?.[gov.city]?.faction !== factionId) continue;
    const add = (e, source) => out.push({ ...e, scope: e.scope ?? 'thisCity', source: { kind: 'governor', id: source, city: gov.city } });
    for (const e of def.effects ?? []) add(e, id);
    for (const p of gov.promotions) for (const e of def.promotions?.find((x) => x.id === p)?.effects ?? []) add(e, `${id}:${p}`);
  }
  return out;
}

/** Start of a faction's turn (working copy): titles from civics, governors settling in. */
export function startGovernorsTurn(state, ruleset, factionId, events) {
  if (!governorsOn(ruleset)) return;
  const f = state.factions.find((x) => x.id === factionId);
  if (!f || f.minor) return;
  const g = governorsOf(state, factionId);
  const known = new Set(f.civicResearch?.known ?? []);
  const fromCivics = Object.entries(tun(ruleset).titles ?? {}).reduce((n, [civic, k]) => n + (known.has(civic) ? k : 0), 0);
  const earned = fromCivics + (tun(ruleset).startTitles ?? 0) + (g.bonus ?? 0);
  if (earned > g.titles) events.push({ type: 'governorTitle', faction: factionId, titles: earned - g.spent });
  g.titles = Math.max(g.titles, earned);
  for (const [id, gov] of Object.entries(g.list)) {
    if (gov.city !== null && state.cities?.[gov.city]?.faction !== factionId) { gov.city = null; gov.establishing = 0; }
    if (gov.city !== null && gov.establishing > 0) {
      gov.establishing -= 1;
      if (gov.establishing === 0) events.push({ type: 'governorEstablished', faction: factionId, governor: id, city: gov.city });
    }
  }
}

/** How many turns a governor needs to settle into a city. */
export function establishTurns(state, ruleset, factionId, id, cityId) {
  const gov = state.governors?.[factionId]?.list?.[id];
  if (gov?.been?.includes(cityId)) return 0;
  const def = ruleset.governors?.[id];
  const city = state.cities?.[cityId];
  const base = def?.establish ?? tun(ruleset).establishTurns ?? 5;
  const trade = def?.district && (city?.districts ?? []).some((d) => d.built && (d.id === def.district || ruleset.districts?.[d.id]?.replaces === def.district));
  return Math.max(1, base - (trade ? tun(ruleset).districtFaster ?? 2 : 0));
}

/** Which promotions of a governor can be bought now. */
export function promotionsOpen(state, ruleset, factionId, id) {
  const gov = state.governors?.[factionId]?.list?.[id];
  const def = ruleset.governors?.[id];
  if (!gov || !def) return [];
  const has = new Set(gov.promotions);
  const tierOf = (p) => def.promotions.find((x) => x.id === p)?.tier ?? 1;
  return (def.promotions ?? []).filter((p) => !has.has(p.id) && (p.tier <= 1 || gov.promotions.some((q) => tierOf(q) === p.tier - 1))).map((p) => p.id);
}

const mine = (state, cmd) => (cmd.faction !== currentFactionId(state) ? refuse('notYourTurn', 'Wait for your turn') : null);

export const appointGovernor = {
  validate(state, cmd, ruleset) {
    const turn = mine(state, cmd);
    if (turn) return turn;
    if (!ruleset.governors?.[cmd.governor]) return refuse('unknownGovernor', 'No such governor');
    if (state.governors?.[cmd.faction]?.list?.[cmd.governor]) return refuse('appointed', 'That governor already serves you');
    if (titlesFree(state, cmd.faction) < 1) return refuse('noTitle', 'You need a governor title');
    return null;
  },
  apply(state, cmd, events) {
    const g = governorsOf(state, cmd.faction);
    g.spent += 1;
    g.list[cmd.governor] = { city: null, establishing: 0, promotions: [], been: [] };
    events.push({ type: 'governorAppointed', faction: cmd.faction, governor: cmd.governor });
  },
};

export const promoteGovernor = {
  validate(state, cmd, ruleset) {
    const turn = mine(state, cmd);
    if (turn) return turn;
    if (!state.governors?.[cmd.faction]?.list?.[cmd.governor]) return refuse('notAppointed', 'Appoint that governor first');
    if (titlesFree(state, cmd.faction) < 1) return refuse('noTitle', 'You need a governor title');
    if (!promotionsOpen(state, ruleset, cmd.faction, cmd.governor).includes(cmd.promotion)) return refuse('notOpen', 'That promotion is not open yet');
    return null;
  },
  apply(state, cmd, events) {
    const g = governorsOf(state, cmd.faction);
    g.spent += 1;
    g.list[cmd.governor].promotions.push(cmd.promotion);
    events.push({ type: 'governorPromoted', faction: cmd.faction, governor: cmd.governor, promotion: cmd.promotion });
  },
};

export const assignGovernor = {
  validate(state, cmd) {
    const turn = mine(state, cmd);
    if (turn) return turn;
    const gov = state.governors?.[cmd.faction]?.list?.[cmd.governor];
    if (!gov) return refuse('notAppointed', 'Appoint that governor first');
    if (state.cities?.[cmd.city]?.faction !== cmd.faction) return refuse('notYourCity', 'Send governors to your own cities');
    if (gov.city === cmd.city) return refuse('alreadyThere', 'That governor is already there');
    if (Object.values(state.governors[cmd.faction].list).some((x) => x.city === cmd.city)) return refuse('cityTaken', 'A city takes one governor');
    return null;
  },
  apply(state, cmd, events, ruleset) {
    const gov = governorsOf(state, cmd.faction).list[cmd.governor];
    gov.establishing = establishTurns(state, ruleset, cmd.faction, cmd.governor, cmd.city);
    gov.city = cmd.city;
    if (!gov.been.includes(cmd.city)) gov.been.push(cmd.city);
    if (gov.establishing === 0) events.push({ type: 'governorEstablished', faction: cmd.faction, governor: cmd.governor, city: cmd.city });
    else events.push({ type: 'governorSent', faction: cmd.faction, governor: cmd.governor, city: cmd.city, turns: gov.establishing });
  },
};

/** The governor serving in a city (established or not), or null. */
export function governorIn(state, cityId) {
  const city = state.cities?.[cityId];
  const g = city && state.governors?.[city.faction];
  if (!g) return null;
  for (const [id, gov] of Object.entries(g.list)) if (gov.city === cityId) return { id, ...gov };
  return null;
}
