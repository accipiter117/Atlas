// Period goals planner (historical theatres H4, docs/THEATRES.md 5.3): turn this civ's unmet
// goals into a plan the other planners read, once a turn:
//   rivals    civ ids worth a war (they hold a goal city or most of a goal region, or the goal
//             is to see them gone or beaten), so considerWar needs less of an edge against them
//   cities    named cities to march on first (holdCity, and a rival's cities in a goal region)
//   regions   regions where a new city counts double (holdRegion), for the expansion planner
//   boost     category multipliers for production and policy choices (wonders, gold, settlers,
//             the army), and extra traders for a trade-route goal
// Numbers in ai/weights.json ("goals").

import { weightsOf } from '../evaluate.js';

const typeOf = (cond) => Object.keys(cond).find((k) => ['holdRegion', 'holdRegions', 'holdCity', 'tradeRouteTo', 'civGone', 'warWon', 'tradeRoutes', 'wonderBuilt', 'citiesFounded', 'roadLink', 'goldAtEnd', 'battlesWon', 'plunder', 'neverLost', 'cities', 'anyOf', 'allOf'].includes(k));

/** The plan from the view's own goals (empty when there are none). */
export function goalPlan(view, ruleset) {
  const plan = { rivals: new Set(), cities: new Set(), regions: new Set(), boost: {}, traders: 0 };
  if (!view.myGoals) return plan;
  const w = weightsOf(ruleset, 'goals');
  const up = (cat) => { plan.boost[cat] = Math.max(plan.boost[cat] ?? 1, w.categoryBoost ?? 1); };
  const civOfFaction = (f) => view.factions.find((x) => x.id === f)?.civ ?? null;
  const regionOf = (t) => (view.map?.region?.[t] >= 0 ? view.map.regionIds[view.map.region[t]] : null);
  const read = (cond) => {
    const type = typeOf(cond);
    if (type === 'anyOf' || type === 'allOf') { for (const c of cond[type]) read(c); return; }
    if (type === 'holdRegion') {
      plan.regions.add(cond.holdRegion);
      up('settle');
      for (const c of view.cities) if (c.faction !== view.me && regionOf(c.tile) === cond.holdRegion) { plan.cities.add(c.name); const civ = civOfFaction(c.faction); if (civ) plan.rivals.add(civ); }
    }
    if (type === 'holdRegions') up('settle');
    if (type === 'holdCity') {
      const want = typeof cond.holdCity === 'string' ? (c) => c.name === cond.holdCity : (c) => c.originalCapital && civOfFaction(c.faction) === cond.holdCity.capitalOf;
      const owner = view.cities.find((c) => want(c) && c.faction !== view.me);
      if (owner) plan.cities.add(owner.name);
      if (!owner && typeof cond.holdCity !== 'string') plan.rivals.add(cond.holdCity.capitalOf);
      if (typeof cond.holdCity === 'string') plan.cities.add(cond.holdCity);
      const civ = owner && civOfFaction(owner.faction);
      if (civ) plan.rivals.add(civ);
    }
    if (type === 'civGone' || type === 'warWon') plan.rivals.add(cond[type]);
    if (type === 'tradeRoutes' || type === 'tradeRouteTo') plan.traders += w.extraTraders ?? 0;
    if (type === 'wonderBuilt') up('wonder');
    if (type === 'citiesFounded' || type === 'cities') up('settle');
    if (type === 'goldAtEnd') up('gold');
    if (type === 'battlesWon' || type === 'plunder') up('military');
  };
  for (const g of view.myGoals) {
    if (g.scored) continue;
    const goal = ruleset.goals?.[g.id];
    if (goal) read(goal.condition);
  }
  return plan;
}

/** How much more a war against this faction is worth for our goals (1 when it is not a goal). */
export function goalWarPull(ruleset, memory, civ) {
  return memory.goalPlan?.rivals?.has(civ) ? (weightsOf(ruleset, 'goals').warPull ?? 1) : 1;
}
