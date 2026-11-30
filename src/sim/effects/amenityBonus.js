// amenityBonus: extra amenities (happiness) in the cities it reaches.
//   { "effect": "amenityBonus", "amount": 1 }
import { reachesCity } from './index.js';

export default {
  name: 'amenityBonus',
  amenities: (e, { ruleset, city, state }) => (reachesCity(ruleset, e, city, state) ? e.amount : 0),
};
