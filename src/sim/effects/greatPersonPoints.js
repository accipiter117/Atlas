// greatPersonPoints (December 2026): great person points each turn, of one kind or (perDistrict)
// so many for each working district in the city that earns points, of that district's kind.
//   { "effect": "greatPersonPoints", "kind": "scientist", "amount": 2 }
//   { "effect": "greatPersonPoints", "amount": 1, "perDistrict": true, "scope": "everyCity" }
import { reachesCity } from './index.js';

export default {
  name: 'greatPersonPoints',
  greatPoints(e, { ruleset, city, state }) {
    if (!reachesCity(ruleset, e, city, state)) return null;
    if (!e.perDistrict) return e.kind ? { [e.kind]: e.amount } : null;
    const out = {};
    for (const d of city.districts ?? []) {
      if (!d.built || d.pillaged) continue;
      for (const kind of Object.keys(ruleset.districts?.[d.id]?.greatPeople ?? {})) {
        if (!e.kind || e.kind === kind) out[kind] = (out[kind] ?? 0) + e.amount;
      }
    }
    return out;
  },
};
