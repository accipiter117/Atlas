// researchBoost (December 2026): when the wonder is built, boost the cheapest open techs or civics
// (the Great Library).
//   { "effect": "researchBoost", "tree": "techs", "count": 3 }
import { boostResearch } from '../greatPeople.js';

export default {
  name: 'researchBoost',
  onBuilt(e, { state, ruleset, city, built }) {
    if (e.source?.kind !== 'building' || e.source.id !== built) return [];
    boostResearch(state, ruleset, city.faction, e.tree ?? 'techs', e.count ?? 1);
    return [];
  },
};
