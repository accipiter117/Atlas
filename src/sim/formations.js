// Corps and armies (December 2026, Civilization VI). Two units of the same type, side by side and
// both with moves left, join into one: a corps (a fleet at sea) once you know tuning
// formations.corpsCivic, and two corps into an army (an armada) with armyCivic. A corps fights at
// +corpsStrength, an army at +armyStrength (combat.js leadershipModifiers). The joined unit keeps
// the better health and experience of the two, and its moves are spent.

import { currentFactionId } from './queries.js';
import { knows } from './progression.js';
import { distance } from './borders.js';

const tun = (ruleset) => ruleset.tuning?.formations ?? null;
const refuse = (code, message) => ({ code, message });

/** Why these two cannot join now (a code), or null. */
export function formationProblem(state, ruleset, unit, other) {
  const t = tun(ruleset);
  if (!t) return 'noFormations';
  if (!unit || !other || unit.id === other.id || unit.faction !== other.faction) return 'notYours';
  if (unit.type !== other.type) return 'differentTypes';
  const def = ruleset.units[unit.type];
  if (!def || ruleset.unitClasses?.[def.class]?.civilian) return 'civilian';
  const level = unit.formation ?? 0;
  if ((other.formation ?? 0) !== level) return 'differentSizes';
  if (level >= 2) return 'alreadyArmy';
  const civic = level === 0 ? t.corpsCivic : t.armyCivic;
  if (civic && !knows(state, unit.faction, civic, 'civics')) return level === 0 ? 'needsCorpsCivic' : 'needsArmyCivic';
  if (distance(state.map, unit.tile, other.tile) > 1) return 'tooFar';
  if (unit.moves <= 0 || other.moves <= 0) return 'noMoves';
  return null;
}

export const formCorps = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    const unit = state.units?.[cmd.unit];
    const other = state.units?.[cmd.with];
    if (!unit || unit.faction !== cmd.faction) return refuse('notYourUnit', 'Not your unit');
    const p = formationProblem(state, ruleset, unit, other);
    return p ? refuse(p, `Cannot join (${p})`) : null;
  },
  apply(state, cmd, events) {
    const unit = state.units[cmd.unit];
    const other = state.units[cmd.with];
    unit.formation = (unit.formation ?? 0) + 1;
    unit.hp = Math.max(unit.hp, other.hp);
    unit.xp = Math.max(unit.xp ?? 0, other.xp ?? 0);
    unit.promotions = [...new Set([...(unit.promotions ?? []), ...(other.promotions ?? [])])];
    unit.moves = 0;
    delete state.units[other.id];
    events.push({ type: 'formationJoined', faction: cmd.faction, unit: unit.id, merged: other.id, formation: unit.formation, tile: unit.tile });
  },
};

/** The same-type units next to this one it could join now. */
export function formationPartners(state, ruleset, unit) {
  return Object.values(state.units ?? {}).filter((o) => !formationProblem(state, ruleset, unit, o));
}
