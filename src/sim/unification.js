// Historical theatres H7: unification (docs/THEATRES.md 4.3). In a theatre with a unification
// rule, the first civ to hold more than half of every heartland region at the end of a round
// becomes an empire: it takes the empire's name (theatre.unification.names[civ], else nameKey)
// and the empire's effects (a free policy slot, say), which reach it through the effects
// registry. It happens once a game; losing the regions later does not undo it.

import { theatreOf } from './theatre.js';
import { regionShare } from './goals.js';

/** The theatre's unification rule, or null. */
export const unificationOf = (ruleset) => theatreOf(ruleset)?.unification ?? null;

/** How many heartland regions a faction holds (more than half of each): { held, of }. */
export function heartlandHeld(state, ruleset, factionId) {
  const u = unificationOf(ruleset);
  if (!u || !state.map) return { held: 0, of: 0 };
  const held = u.regions.filter((r) => regionShare(state, ruleset, factionId, r) > 0.5).length;
  return { held, of: u.regions.length };
}

/** End of each round (working copy): the first civ to hold the whole heartland becomes an empire. */
export function unificationRound(state, ruleset, events) {
  const u = unificationOf(ruleset);
  if (!u || state.empire) return;
  for (const f of state.factions) {
    if (!f.alive || f.minor) continue;
    const { held, of } = heartlandHeld(state, ruleset, f.id);
    if (of && held === of) {
      state.empire = { faction: f.id, turn: state.turn, nameKey: u.names?.[f.civ] ?? u.nameKey ?? null };
      events.push({ type: 'empireProclaimed', faction: f.id, nameKey: state.empire.nameKey, global: true });
      return;
    }
  }
}

/** The empire's effects, for the faction that unified the heartland (effects registry). */
export function empireEffects(state, ruleset, factionId) {
  if (state.empire?.faction !== factionId) return [];
  return (unificationOf(ruleset)?.effects ?? []).map((e) => ({ ...e, scope: e.scope ?? 'everyCity', source: { kind: 'empire', id: 'unification' } }));
}
