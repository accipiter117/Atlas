// City-state quests (December 2026, Civilization VI). Each city-state you have met and are
// not at war with gives you one quest at a time, drawn from quests.json by the seed (those
// that suit its type are likelier): train a kind of unit, build a district, building or
// improvement, found a city, learn a tech, or send a trade route to it. Doing it earns
// envoys there (tuning.envoys.quest.envoys). A quest is judged from your deeds since it was
// given (the same counters that pay tech and civic boosts), so what you had before never
// counts; one you leave too long lapses, and a new one comes a few turns later.

import { knows } from './progression.js';
import { atWar, pairKey } from './diplomacy.js';
import { createRng, forkSeed } from '../core/rng.js';

const tun = (ruleset) => ruleset.tuning?.envoys?.quest ?? null;

/** How far a faction has got with what a quest counts (from its deed counters). */
export function questCount(state, ruleset, factionId, q) {
  const f = state.factions.find((x) => x.id === factionId);
  const counters = f?.research?.counters ?? {};
  if (q.unitClass) {
    return Object.entries(counters).filter(([k]) => k.startsWith('unitBuilt:') && ruleset.units?.[k.slice(10)]?.class === q.unitClass).reduce((n, [, v]) => n + v, 0);
  }
  return counters[q.counter] ?? 0;
}

/** Is the quest done? */
function questDone(state, ruleset, factionId, minorId, active) {
  const q = ruleset.quests?.[active.id];
  if (!q) return false;
  if (q.kind === 'tech') return knows(state, factionId, active.tech);
  if (q.kind === 'tradeRoute') {
    return (state.trade?.routes ?? []).some((r) => state.cities?.[r.origin]?.faction === factionId && state.cities?.[r.dest]?.faction === minorId);
  }
  return questCount(state, ruleset, factionId, q) - (active.base ?? 0) >= (q.count ?? 1);
}

/** The quests this faction could be given now (its techs allow them). */
function offerable(state, ruleset, factionId, minorId) {
  const type = ruleset.minors?.[state.minors[minorId].id]?.type;
  const out = [];
  for (const q of Object.values(ruleset.quests ?? {})) {
    if (q.requires?.tech && !knows(state, factionId, q.requires.tech)) continue;
    if (q.requires?.civic && !(state.factions.find((f) => f.id === factionId)?.civicResearch?.known ?? []).includes(q.requires.civic)) continue;
    if (q.kind === 'tradeRoute' && !ruleset.trade) continue;
    if (q.kind === 'tech' && !nextTech(state, ruleset, factionId)) continue;
    const weight = (q.types ?? []).includes(type) ? (tun(ruleset).preferWeight ?? 3) : 1;
    out.push({ q, weight });
  }
  return out;
}

/** The cheapest tech the faction could research now (for "learn a tech" quests). */
function nextTech(state, ruleset, factionId) {
  const known = new Set(state.factions.find((f) => f.id === factionId)?.research?.known ?? []);
  return Object.values(ruleset.techs ?? {})
    .filter((t) => !known.has(t.id) && !t.repeatable && (t.requires ?? []).every((r) => known.has(r)))
    .sort((a, b) => a.cost - b.cost || (a.id < b.id ? -1 : 1))[0]?.id ?? null;
}

/** Start of a major's turn (working copy): finish, lapse and hand out quests. `reward(minor, n)` adds envoys. */
export function questsTurn(state, ruleset, factionId, events, reward) {
  const t = tun(ruleset);
  if (!t || !ruleset.quests || !state.minors) return;
  const met = state.diplomacy?.met ?? [];
  for (const [mid, m] of Object.entries(state.minors)) {
    if (!state.factions.find((f) => f.id === mid)?.alive) continue;
    if (state.diplomacy && !met.includes(pairKey(factionId, mid))) continue;
    m.quests ??= {};
    const active = m.quests[factionId];
    if (active?.id) {
      if (questDone(state, ruleset, factionId, mid, active)) {
        const n = t.envoys ?? 1;
        reward(mid, n);
        m.quests[factionId] = { next: state.turn + (t.every ?? 5) };
        events.push({ type: 'questCompleted', faction: factionId, minor: mid, quest: active.id, envoys: n, global: false });
        continue;
      }
      if (state.turn - active.since >= (t.expireTurns ?? 50) || atWar(state, factionId, mid)) {
        m.quests[factionId] = { next: state.turn + (t.every ?? 5) };
        events.push({ type: 'questLapsed', faction: factionId, minor: mid, quest: active.id });
      }
      continue;
    }
    if (atWar(state, factionId, mid) || state.turn < (active?.next ?? 0)) continue;
    const choices = offerable(state, ruleset, factionId, mid);
    if (!choices.length) continue;
    const rng = createRng(forkSeed(state.setup?.seed ?? 0, `quest:${mid}:${factionId}:${state.turn}`));
    let roll = rng.next() * choices.reduce((n, c) => n + c.weight, 0);
    let pick = choices[choices.length - 1].q;
    for (const c of choices) { roll -= c.weight; if (roll <= 0) { pick = c.q; break; } }
    const quest = { id: pick.id, since: state.turn, base: questCount(state, ruleset, factionId, pick) };
    if (pick.kind === 'tech') quest.tech = nextTech(state, ruleset, factionId);
    m.quests[factionId] = quest;
    events.push({ type: 'questGiven', faction: factionId, minor: mid, quest: pick.id, tech: quest.tech ?? null });
  }
}
