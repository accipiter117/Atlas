// What a leader says in diplomacy (December 2026). A leader's own line for the moment
// (leader.<id>.say.<moment>) if the rules have one, else its voice's line
// (voice.<voice>.<moment>, voices: proud, warm, cunning, stern, fierce), else the stern one.

import { formatText } from '../data/text.js';

/** The leader id for a faction in a view. */
export function leaderOf(ruleset, view, factionId) {
  const civ = view.factions.find((f) => f.id === factionId)?.civ;
  return ruleset.factions?.[civ]?.leaders?.[0] ?? null;
}

/** Greeting moment by opinion: greetGood, greetNeutral or greetBad. */
export const greetingFor = (opinion) => (opinion >= 8 ? 'greetGood' : opinion <= -8 ? 'greetBad' : 'greetNeutral');

export function leaderLine(ruleset, text, leaderId, moment, params = {}) {
  const leader = ruleset.leaders?.[leaderId];
  const look = (k) => ruleset.text?.[k] ?? text?.[k];
  const line = look(`leader.${leaderId}.say.${moment}`) ?? look(`voice.${leader?.voice ?? 'stern'}.${moment}`) ?? look(`voice.stern.${moment}`) ?? '';
  return formatText(line, params);
}
