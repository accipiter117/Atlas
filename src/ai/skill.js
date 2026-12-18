// Difficulty as skill (December 2026). A difficulty level no longer hands the
// AI free yields or units; its aiSkill.weights replace parts of the planners'
// weights (rules/<mod>/ai/weights.json), so a harder level plays better:
// it musters before it attacks, focus fires, picks on the runaway leader,
// expands harder and drives harder bargains. Easy levels play fairly but
// cautiously and rarely start wars. The game's own rules never change.

const CACHE = new WeakMap();

/** The AI's thinking ruleset for a difficulty level (memoised; the base ruleset when the level changes nothing). */
export function skilledRuleset(ruleset, levelId) {
  const all = ruleset.difficulty ?? {};
  const level = all[levelId] ?? Object.values(all).find((d) => d.default);
  const over = level?.aiSkill?.weights;
  if (!over || !Object.keys(over).length) return ruleset;
  let byLevel = CACHE.get(ruleset);
  if (!byLevel) {
    byLevel = new Map();
    CACHE.set(ruleset, byLevel);
  }
  if (!byLevel.has(level.id)) {
    const aiWeights = { ...(ruleset.aiWeights ?? {}) };
    for (const [id, w] of Object.entries(over)) aiWeights[id] = { ...(aiWeights[id] ?? { id }), weights: { ...(aiWeights[id]?.weights ?? {}), ...w } };
    byLevel.set(level.id, { ...ruleset, aiWeights });
  }
  return byLevel.get(level.id);
}
