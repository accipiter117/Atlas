// housingBonus (December 2026): more housing in the cities it reaches (the Hanging Gardens).
//   { "effect": "housingBonus", "amount": 1, "scope": "everyCity" }
import { reachesCity } from './index.js';

export default {
  name: 'housingBonus',
  housing: (e, { ruleset, city, state }) => (reachesCity(ruleset, e, city, state) ? e.amount : 0),
};
