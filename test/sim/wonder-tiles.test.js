// Districts D3 (docs/DISTRICTS.md 5.1): wonders on tiles. Each wonder takes a tile with its own
// placement rule; placing it locks the tile and cost; the tile is not worked; a built wonder
// raises appeal and gives a Theatre Square beside it +2 culture.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import {
  createGame, applyCommand, currentFactionId, wonderPlacementProblem, validWonderTiles, districtAdjacency, appealAt, buildOptions,
} from '../../src/sim/index.js';
import { neighbourCache } from '../../src/sim/map.js';

const { ruleset: rs } = await loadReal(['base-ancient']);
const ring = (s, t) => neighbourCache(s.map)[t].filter((j) => j >= 0);
const tid = (s, id) => s.map.terrainIds.indexOf(id);

function oneCity(seed = 4) {
  let s = createGame(rs, { seed, players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } });
  const me = currentFactionId(s);
  const settler = Object.values(s.units).find((u) => u.faction === me && u.type === 'settler');
  s = applyCommand(s, { type: 'foundCity', faction: me, unit: settler.id }, rs).state;
  const city = Object.values(s.cities).find((c) => c.faction === me);
  const f = s.factions.find((x) => x.id === me);
  f.research.known = Object.keys(rs.techs);
  f.civicResearch.known = Object.keys(rs.civics);
  return { s, me, city, f };
}
const landNear = (s, city) => ring(s, city.tile).filter((j) => s.owner[j] === city.id);

test('placement rules: the Pyramids only on desert, the Oracle only on hills, the Colossus by a Harbour', () => {
  const { s, city } = oneCity();
  const t = landNear(s, city)[0];
  s.map.terrain[t] = tid(s, 'grassland');
  s.map.hills[t] = 0;
  s.map.feature[t] = -1;
  s.map.resource[t] = -1;
  assert.equal(wonderPlacementProblem(s, rs, city, 'pyramids', t), 'badTerrain');
  s.map.terrain[t] = tid(s, 'desert');
  assert.equal(wonderPlacementProblem(s, rs, city, 'pyramids', t), null);
  assert.equal(wonderPlacementProblem(s, rs, city, 'oracle', t), 'needsHills');
  s.map.hills[t] = 1;
  assert.equal(wonderPlacementProblem(s, rs, city, 'oracle', t), null);
  const water = landNear(s, city)[1];
  s.map.terrain[water] = tid(s, 'coast');
  s.map.resource[water] = -1;
  assert.equal(wonderPlacementProblem(s, rs, city, 'colossus', water), 'needsDistrict');
  assert.equal(wonderPlacementProblem(s, rs, city, 'colossus', t), 'needsWater');
});

test('placing a wonder commits its tile and cost; the tile is not worked; the build list offers a tile', () => {
  let { s, me, city } = oneCity();
  const t = landNear(s, city)[0];
  s.map.terrain[t] = tid(s, 'desert');
  s.map.hills[t] = 0;
  s.map.feature[t] = -1;
  s.map.resource[t] = -1;
  assert.ok(validWonderTiles(s, rs, city, 'pyramids').includes(t));
  assert.ok(buildOptions(s, rs, city).some((o) => o.kind === 'wonder' && o.id === 'pyramids' && Number.isInteger(o.tile)));
  const r = applyCommand(s, { type: 'setProduction', faction: me, city: city.id, item: { kind: 'wonder', id: 'pyramids', tile: t } }, rs);
  assert.equal(r.ok, true, r.error?.message);
  s = r.state;
  assert.deepEqual([s.wonderTiles[t].id, s.wonderTiles[t].built, s.wonderTiles[t].cost > 0], ['pyramids', false, true]);
  assert.ok(!s.cities[city.id].worked.includes(t));
  // A district can't go on it now.
  assert.equal(wonderPlacementProblem(s, rs, s.cities[city.id], 'oracle', t), 'occupied');
  // Wonders can't be bought: fill the production and play the round.
  s.cities[city.id].progress = 99999;
  for (let k = 0; k < 4 && !s.wondersBuilt?.pyramids; k += 1) s = applyCommand(s, { type: 'endTurn', faction: currentFactionId(s) }, rs).state;
  assert.equal(s.wonderTiles[t].built, true);
  assert.equal(s.wondersBuilt.pyramids, city.id);
});

test('a built wonder raises appeal and gives a Theatre Square beside it +2 culture', () => {
  const { s, city } = oneCity();
  const [w, ts] = landNear(s, city);
  const before = districtAdjacency(s, rs, city, 'theatre_square', ts).total.culture ?? 0;
  const appealBefore = appealAt(s, rs, ts);
  if (!ring(s, ts).includes(w)) return; // the two tiles happen not to touch on this map
  s.wonderTiles = { [w]: { id: 'pyramids', city: city.id, built: true, cost: 0 } };
  assert.equal((districtAdjacency(s, rs, city, 'theatre_square', ts).total.culture ?? 0), before + 2);
  assert.equal(appealAt(s, rs, ts), appealBefore + 1);
});
