// cityDefence (docs/DEPTH.md 4): a city fights with more strength (a Castellan governor).
//   { "effect": "cityDefence", "amount": 5 }
import { reachesCity } from './index.js';

export default {
  name: 'cityDefence',
  cityStrength: (e, { ruleset, city, state }) => (reachesCity(ruleset, e, city, state) ? e.amount : 0),
};
