// The World Congress and diplomatic favour (December 2026 depth pass, docs/DEPTH.md section 7;
// Civilization VI: Gathering Storm).
//
// Favour. Every major civ earns diplomatic favour each turn: perTurn, plus one for each city-state
// it is suzerain of, plus favourPerTurn effects (the Ambassador's Peacekeeper), plus goldenAge in
// a golden or heroic age.
//
// Sessions. Once any civ reaches tuning.congress.firstEra, the Congress meets every `every` turns.
// Each session puts `resolutions` resolutions (drawn by the seed from resolutions.json) to the
// vote. Every civ that has met another casts its free vote on each and may buy more with favour
// (voteCosts: the second vote costs voteCosts[1], and so on). A resolution aimed at a civ also
// names one (each vote names its own; the civ named most often is the target). The votes are
// counted at the end of the next round: the option with more votes wins (a tie goes to A), its
// effects last until the next session, and the civ that cast the most votes for the winning option
// (not tied) earns a diplomatic victory point. The first civ to dvpTarget points wins a diplomatic
// victory.

import { currentFactionId } from './queries.js';
import { forkSeed, createRng } from '../core/rng.js';
import { eraOf } from './progression.js';
import { sumHook } from './effects/index.js';

const tun = (ruleset) => ruleset.tuning?.congress ?? null;
const refuse = (code, message) => ({ code, message });
export const congressOn = (ruleset) => Boolean(tun(ruleset)?.every) && Object.keys(ruleset.resolutions ?? {}).length > 0;

function record(state) {
  state.congress ??= { favour: {}, points: {}, session: null, active: [], sessions: 0, next: null };
  return state.congress;
}

/** Favour a faction earns each turn. */
export function favourPerTurn(state, ruleset, factionId) {
  const t = tun(ruleset);
  const suzerain = Object.values(state.minors ?? {}).filter((m) => m.patron === factionId).length;
  const age = state.ages?.[factionId]?.age;
  return (t.perTurn ?? 1) + suzerain * (t.perSuzerain ?? 1) + (['golden', 'heroic'].includes(age) ? t.goldenAge ?? 1 : 0)
    + sumHook('favour', state, ruleset, factionId, {});
}

/** Start of a faction's turn (working copy): this turn's favour. */
export function startCongressTurn(state, ruleset, factionId) {
  if (!congressOn(ruleset)) return;
  const f = state.factions.find((x) => x.id === factionId);
  if (!f || f.minor) return;
  const c = record(state);
  c.favour[factionId] = (c.favour[factionId] ?? 0) + favourPerTurn(state, ruleset, factionId);
}

/** What the next extra vote costs a faction in favour, given the votes it has already bought. */
export const voteCost = (ruleset, extra) => (tun(ruleset).voteCosts ?? [10, 30, 60, 100])[extra] ?? Infinity;

/** Total favour for `votes` votes (the first is free). */
export function votesCost(ruleset, votes) {
  let n = 0;
  for (let k = 0; k < votes - 1; k += 1) n += voteCost(ruleset, k);
  return n;
}

/** End of each round (working copy): convene a session when due, count last session's votes. */
export function congressRound(state, ruleset, events) {
  if (!congressOn(ruleset)) return;
  const t = tun(ruleset);
  const c = record(state);
  // Count the votes of an open session (opened in the round before).
  if (c.session && state.turn > c.session.opened) {
    c.active = [];
    for (const r of c.session.resolutions) {
      const def = ruleset.resolutions[r.id];
      const tally = { A: 0, B: 0 };
      const targets = {};
      for (const v of Object.values(r.votes)) {
        tally[v.option] += v.votes;
        if (v.target) targets[v.target] = (targets[v.target] ?? 0) + v.votes;
      }
      const option = tally.B > tally.A ? 'B' : 'A';
      const target = def.target ? Object.entries(targets).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null : null;
      if (def.target && !target) continue;
      c.active.push({ id: r.id, option, target });
      // The civ that cast the most votes for the winning option carried it: a victory point (a tie
      // for the most carries nobody).
      const backers = Object.entries(r.votes).filter(([, v]) => v.option === option).sort((a, b) => b[1].votes - a[1].votes);
      if (backers.length && (backers.length === 1 || backers[0][1].votes > backers[1][1].votes)) c.points[backers[0][0]] = (c.points[backers[0][0]] ?? 0) + (t.pointsForWinning ?? 1);
      events.push({ type: 'resolutionPassed', resolution: r.id, option, target, tally, global: true });
    }
    c.session = null;
  }
  // Convene when due: once any civ has reached the first era, every `every` turns.
  if (c.session) return;
  const first = ruleset.eras?.[t.firstEra]?.index ?? 0;
  const ready = state.factions.some((f) => f.alive && !f.minor && f.research && (ruleset.eras?.[eraOf(state, ruleset, f.id)]?.index ?? 0) >= first);
  if (!ready) return;
  c.next ??= state.turn;
  if (state.turn < c.next) return;
  const rand = createRng(forkSeed(state.rng, `congress-${c.sessions}`));
  const pool = Object.keys(ruleset.resolutions).sort();
  const picks = rand.shuffle(pool).slice(0, t.resolutions ?? 2);
  c.session = { opened: state.turn, resolutions: picks.map((id) => ({ id, votes: {} })) };
  c.sessions += 1;
  c.next = state.turn + (t.every ?? 30);
  events.push({ type: 'congressConvened', resolutions: picks, global: true });
}

/** The effects of the resolutions in force, for one faction. */
export function congressEffects(state, ruleset, factionId) {
  const out = [];
  for (const a of state.congress?.active ?? []) {
    const def = ruleset.resolutions?.[a.id];
    const opt = def?.options?.[a.option];
    if (!opt) continue;
    for (const e of opt.everyone ?? []) out.push({ ...e, scope: e.scope ?? 'everyCity', source: { kind: 'resolution', id: a.id } });
    if (a.target === factionId) for (const e of opt.target ?? []) out.push({ ...e, scope: e.scope ?? 'everyCity', source: { kind: 'resolution', id: a.id } });
  }
  return out;
}

export const castVotes = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    const r = state.congress?.session?.resolutions?.find((x) => x.id === cmd.resolution);
    if (!r) return refuse('noVote', 'That is not before the Congress now');
    if (r.votes[cmd.faction]) return refuse('voted', 'You have voted on that already');
    if (state.factions.find((f) => f.id === cmd.faction)?.minor) return refuse('notMajor', 'City-states have no vote');
    if (!['A', 'B'].includes(cmd.option)) return refuse('badOption', 'Vote A or B');
    if (!Number.isInteger(cmd.votes) || cmd.votes < 1 || cmd.votes > (tun(ruleset).maxVotes ?? 5)) return refuse('badVotes', 'Cast between one vote and the most allowed');
    if (votesCost(ruleset, cmd.votes) > (state.congress.favour[cmd.faction] ?? 0)) return refuse('noFavour', 'Not enough favour');
    const def = ruleset.resolutions[cmd.resolution];
    if (def.target && !state.factions.find((f) => f.id === cmd.target && f.alive && !f.minor)) return refuse('badTarget', 'Name a civ');
    return null;
  },
  apply(state, cmd, events, ruleset) {
    const c = state.congress;
    c.favour[cmd.faction] -= votesCost(ruleset, cmd.votes);
    const r = c.session.resolutions.find((x) => x.id === cmd.resolution);
    r.votes[cmd.faction] = { option: cmd.option, votes: cmd.votes, ...(cmd.target ? { target: cmd.target } : {}) };
    events.push({ type: 'votesCast', faction: cmd.faction, resolution: cmd.resolution });
  },
};

/** Diplomatic victory: the first to the target in victory points. */
export const diplomatic = {
  winner(state, ruleset, params) {
    const pts = state.congress?.points ?? {};
    const target = params.points ?? tun(ruleset)?.dvpTarget ?? 10;
    const ranked = Object.entries(pts).filter(([f]) => state.factions.find((x) => x.id === f)?.alive).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return ranked[0] && ranked[0][1] >= target ? ranked[0][0] : null;
  },
  progress(state, ruleset, params, factionId) {
    return { value: state.congress?.points?.[factionId] ?? 0, target: params.points ?? tun(ruleset)?.dvpTarget ?? 10, turnsLeft: null };
  },
};
