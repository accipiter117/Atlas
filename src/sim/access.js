// Diplomatic access (December 2026, Civilization VI): delegations, embassies and gossip.
//
// Access levels between a faction and another (from the first's side):
//   0 none     (met only)
//   1 limited  (a delegation in their capital)
//   2 open     (an embassy, which needs a delegation and tuning access.embassyTech)
//   3 secret   (also a declared friendship or alliance with them)
// A delegation costs tuning access.delegationGold, an embassy access.embassyGold. A computer
// leader turns a delegation away if it thinks badly enough of you (refuseBelow). Each pleases
// the host a little while it stands (the live opinion reasons delegation and embassy), and shows
// you their capital (a delegation) or all their cities (an embassy). War sends both home.
// Gossip: what other leaders do (cities founded, wonders built, great people, religions, wars,
// new governments, techs learned) is noted with the access level needed to hear of it, and the
// view only passes on gossip about leaders you know well enough.

import { currentFactionId } from './queries.js';
import { knows } from './progression.js';
import { EXPLORED, UNEXPLORED } from './visibility.js';
import { distance } from './borders.js';
import { opinionOf } from './diplomacy.js';

const tun = (ruleset) => ruleset.tuning?.access ?? {};
const refuse = (code, message) => ({ code, message });
const key = (a, b) => `${a}>${b}`;
const store = (state) => { state.diplomacy.access ??= {}; return state.diplomacy.access; };

export const accessOn = (ruleset) => Boolean(ruleset?.tuning?.access);
export const accessOf = (state, a, b) => state.diplomacy?.access?.[key(a, b)] ?? null;

/** What `a` knows of `b`: 0 none, 1 limited, 2 open, 3 secret. */
export function accessLevel(state, a, b) {
  if (a === b) return 3;
  const x = accessOf(state, a, b);
  let n = x?.embassy !== undefined ? 2 : x?.delegation !== undefined ? 1 : 0;
  const pair = a < b ? `${a}|${b}` : `${b}|${a}`;
  const t = state.diplomacy?.treaties?.[pair];
  if (n && (t?.kind === 'alliance' || state.diplomacy?.friendships?.[pair])) n += 1;
  return Math.min(3, n);
}

function reveal(state, faction, tiles, radius) {
  const fog = state.fog?.[faction];
  if (!fog) return;
  for (const c of tiles) for (let i = 0; i < fog.length; i += 1) if (fog[i] === UNEXPLORED && distance(state.map, c, i) <= radius) fog[i] = EXPLORED;
}

const met = (state, a, b) => (state.diplomacy?.met ?? []).includes(a < b ? `${a}|${b}` : `${b}|${a}`);
const atWarWith = (state, a, b) => (state.wars ?? []).includes(a < b ? `${a}|${b}` : `${b}|${a}`);

function common(state, cmd) {
  if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
  const target = state.factions.find((f) => f.id === cmd.target);
  if (!target?.alive || target.minor || cmd.target === cmd.faction) return refuse('unknownFaction', 'No such leader');
  if (!met(state, cmd.faction, cmd.target)) return refuse('notMet', 'You have not met them');
  if (atWarWith(state, cmd.faction, cmd.target)) return refuse('atWar', 'Not while at war');
  return null;
}

export const sendDelegation = {
  validate(state, cmd, ruleset) {
    const p = common(state, cmd);
    if (p) return p;
    if (accessOf(state, cmd.faction, cmd.target)?.delegation !== undefined) return refuse('already', 'You already have a delegation there');
    if ((state.factions.find((f) => f.id === cmd.faction).stocks.gold ?? 0) < (tun(ruleset).delegationGold ?? 25)) return refuse('tooDear', 'Not enough gold');
    const host = state.factions.find((f) => f.id === cmd.target);
    if (host.kind !== 'human' && opinionOf(state, ruleset, cmd.target, cmd.faction).total < (tun(ruleset).refuseBelow ?? -15)) return refuse('refused', 'They will not receive your delegation');
    return null;
  },
  apply(state, cmd, events, ruleset) {
    state.factions.find((f) => f.id === cmd.faction).stocks.gold -= tun(ruleset).delegationGold ?? 25;
    (store(state)[key(cmd.faction, cmd.target)] ??= {}).delegation = state.turn;
    const capital = Object.values(state.cities ?? {}).find((c) => c.faction === cmd.target && c.capital);
    if (capital) reveal(state, cmd.faction, [capital.tile], 2);
    events.push({ type: 'delegationSent', faction: cmd.faction, target: cmd.target });
  },
};

export const openEmbassy = {
  validate(state, cmd, ruleset) {
    const p = common(state, cmd);
    if (p) return p;
    const a = accessOf(state, cmd.faction, cmd.target);
    if (a?.delegation === undefined) return refuse('needsDelegation', 'Send a delegation first');
    if (a.embassy !== undefined) return refuse('already', 'You already have an embassy there');
    const tech = tun(ruleset).embassyTech;
    if (tech && !knows(state, cmd.faction, tech)) return refuse('needsTech', 'You need the tech for embassies');
    if ((state.factions.find((f) => f.id === cmd.faction).stocks.gold ?? 0) < (tun(ruleset).embassyGold ?? 50)) return refuse('tooDear', 'Not enough gold');
    return null;
  },
  apply(state, cmd, events, ruleset) {
    state.factions.find((f) => f.id === cmd.faction).stocks.gold -= tun(ruleset).embassyGold ?? 50;
    store(state)[key(cmd.faction, cmd.target)].embassy = state.turn;
    reveal(state, cmd.faction, Object.values(state.cities ?? {}).filter((c) => c.faction === cmd.target).map((c) => c.tile), 1);
    events.push({ type: 'embassyOpened', faction: cmd.faction, target: cmd.target });
  },
};

/** War sends delegations and embassies home, both ways (working copy). */
export function closeAccess(state, a, b) {
  const s = state.diplomacy?.access;
  if (!s) return;
  delete s[key(a, b)];
  delete s[key(b, a)];
}

// What each kind of news needs, and how it is told.
const GOSSIP = {
  cityFounded: 1, wonderBuilt: 1, greatPersonRecruited: 1, religionFounded: 1, pantheonChosen: 1, warDeclared: 1, denounced: 1, friendshipDeclared: 1,
  governmentAdopted: 2, districtBuilt: 2, techLearned: 2, civicLearned: 3, treatySigned: 2,
};

/** Note gossip from a command's events (working copy). */
export function noteGossip(state, ruleset, events) {
  if (!accessOn(ruleset) || !state.diplomacy) return;
  const d = state.diplomacy;
  for (const e of events) {
    const level = GOSSIP[e.type];
    if (!level || !e.faction || !state.factions.find((f) => f.id === e.faction && !f.minor)) continue;
    d.gossip ??= [];
    const params = {};
    for (const k of ['city', 'name', 'building', 'wonder', 'person', 'kind', 'religion', 'belief', 'target', 'government', 'district', 'item', 'other']) if (e[k] !== undefined) params[k] = e[k];
    d.gossip.push({ turn: state.turn, faction: e.faction, type: e.type, level, params });
  }
  const cap = tun(ruleset).gossipKept ?? 120;
  if (d.gossip && d.gossip.length > cap) d.gossip.splice(0, d.gossip.length - cap);
}

/** The gossip a faction hears: about leaders it knows well enough, newest first. */
export function gossipFor(state, factionId, limit = 40) {
  return (state.diplomacy?.gossip ?? []).filter((g) => g.faction !== factionId && accessLevel(state, factionId, g.faction) >= g.level).slice(-limit).reverse().map((g) => ({ ...g, params: { ...g.params } }));
}
