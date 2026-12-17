// Natural disasters (December 2026 depth pass, docs/DEPTH.md section 7; Civilization VI: Gathering
// Storm). Only with the setup's Disasters option on, as the phase 16 disaster events are.
//
// Each round, each kind in tuning.disasters may strike (its chance, rolled on the game's dice):
//   flood:   a river valley floods (a floodplain hex and the floodplains next to it). Improvements
//            there may be washed away and the city that owns the land may lose a citizen, but the
//            silt leaves each hex a little more fertile (+1 food, up to maxFertility).
//   drought: a city away from fresh water has a hard season (less food for some turns).
// Nothing here is a choice: the dice decide, and the news reports it.

import { random } from '../core/rng.js';
import { neighbourCache } from './map.js';
import { hasFreshWater } from './housing.js';

const tun = (ruleset) => ruleset.tuning?.disasters ?? null;

export function disastersRound(state, ruleset, events) {
  if (state.setup?.disasters !== 'on' || !tun(ruleset) || !state.map || !state.cities) return;
  const t = tun(ruleset);
  const map = state.map;
  if (t.flood && random(state) < t.flood.chance) {
    const fp = map.featureIds.indexOf('floodplain');
    const valley = [];
    for (let i = 0; i < map.feature.length && fp >= 0; i += 1) if (map.feature[i] === fp) valley.push(i);
    if (valley.length) {
      const centre = valley[Math.floor(random(state) * valley.length)];
      const hit = [centre, ...neighbourCache(map)[centre].filter((j) => j >= 0 && map.feature[j] === fp)].slice(0, t.flood.hexes ?? 4);
      map.fertility ??= new Array(map.width * map.height).fill(0);
      const cities = new Set();
      let washed = 0;
      for (const i of hit) {
        map.fertility[i] = Math.min(t.flood.maxFertility ?? 2, map.fertility[i] + 1);
        if (map.improvement?.[i] >= 0 && random(state) < (t.flood.washAway ?? 0.5)) { map.improvement[i] = -1; washed += 1; }
        const owner = state.owner?.[i];
        if (owner !== null && owner !== undefined && state.cities[owner]) cities.add(owner);
      }
      for (const id of cities) {
        const c = state.cities[id];
        if (c.pop > 1 && random(state) < (t.flood.popLoss ?? 0.3)) { c.pop -= 1; events.push({ type: 'popChanged', city: id, faction: c.faction, pop: c.pop }); }
      }
      events.push({ type: 'disaster', kind: 'flood', tile: centre, tiles: hit, washed, factions: [...new Set([...cities].map((id) => state.cities[id].faction))], global: true });
    }
  }
  if (t.drought && random(state) < t.drought.chance) {
    const dry = Object.values(state.cities).filter((c) => !hasFreshWater(state, c));
    if (dry.length) {
      const c = dry[Math.floor(random(state) * dry.length)];
      c.timed = [...(c.timed ?? []), { effect: 'yieldBonus', yield: 'food', amount: -(t.drought.food ?? 2), turns: t.drought.turns ?? 8 }];
      events.push({ type: 'disaster', kind: 'drought', city: c.id, name: c.name, factions: [c.faction], global: true });
    }
  }
}
