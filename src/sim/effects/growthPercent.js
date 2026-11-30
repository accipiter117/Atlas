// growthPercent: food surplus counts for more (or less) towards growing.
//   { "effect": "growthPercent", "amount": 25 }
import { reachesCity } from './index.js';

export default {
  name: 'growthPercent',
  growth: (e, { ruleset, city, state }) => (reachesCity(ruleset, e, city, state) ? e.amount : 0),
};
