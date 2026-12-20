// tileYield: extra yield on matching tiles worked by the faction's cities.
//   { "effect": "tileYield", "yield": "food", "amount": 1, "feature": "floodplain" }
import { reachesCity } from './index.js';

export default {
  name: 'tileYield',
  tileYield(e, { state, ruleset, tile, terrainId, featureId, resourceId, improvementId }) {
    // December 2026: a scoped effect (a wonder's "thisCity") reaches only the tiles of the cities it reaches.
    if (e.scope && e.scope !== 'everyCity') {
      const city = state?.cities?.[state.owner?.[tile]];
      if (!city || !reachesCity(ruleset, e, city, state)) return null;
    }
    if (e.terrain && e.terrain !== terrainId) return null;
    if (e.feature && e.feature !== featureId) return null;
    if (e.resource && e.resource !== resourceId) return null;
    if (e.improvement && e.improvement !== improvementId) return null;
    return { [e.yield]: e.amount };
  },
};
