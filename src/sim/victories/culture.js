// Culture: your tourism (kept as influence) exceeds the lifetime culture of every living rival
// (each faction with cities), and at least params.minInfluence.
// December 2026 (Civ VI): tourism lands harder on a rival you have an embassy with or a trade
// route into, each adding tuning.greatWorks.tourismBonus (a share, 0.25 = a quarter more).

import { accessLevel } from '../access.js';

const rivalsOf = (state, id) => state.factions.filter((f) => f.alive && f.id !== id && Object.values(state.cities ?? {}).some((c) => c.faction === f.id));

/** How much harder a faction's tourism lands on one rival (1 = no bonus). */
export function tourismReach(state, ruleset, a, b) {
  const t = ruleset.tuning?.greatWorks?.tourismBonus;
  if (!t) return 1;
  let m = 1;
  if (accessLevel(state, a, b) >= 2) m += t.embassy ?? 0;
  const cities = state.cities ?? {};
  if ((state.trade?.routes ?? []).some((r) => cities[r.origin]?.faction === a && cities[r.dest]?.faction === b)) m += t.tradeRoute ?? 0;
  return m;
}

const beats = (state, ruleset, f, r) => (f.influence ?? 0) * tourismReach(state, ruleset, f.id, r.id) > (r.lifetimeCulture ?? 0);

export default {
  winner(state, ruleset, params) {
    const min = params?.minInfluence ?? 100;
    const contenders = state.seatOrder.map((id) => state.factions.find((f) => f.id === id)).filter((f) => f?.alive && (f.influence ?? 0) >= min);
    for (const f of contenders.sort((a, b) => (b.influence ?? 0) - (a.influence ?? 0))) {
      const rivals = rivalsOf(state, f.id);
      if (rivals.length && rivals.every((r) => beats(state, ruleset, f, r))) return f.id;
    }
    return null;
  },
  progress(state, ruleset, params, factionId) {
    const f = state.factions.find((x) => x.id === factionId);
    const rivals = rivalsOf(state, factionId);
    return { value: f ? rivals.filter((r) => beats(state, ruleset, f, r)).length : 0, target: Math.max(1, rivals.length), influence: Math.floor(f?.influence ?? 0) };
  },
};
