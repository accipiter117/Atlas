// Districts D2 (docs/DISTRICTS.md 4): housing and growth, appeal, the Fishery, the Shipyard, and
// builders taking to the coast after Sailing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import {
  createGame, applyCommand, currentFactionId, housingOf, growthFactor, hasFreshWater, appealAt, appealBand, improvementProblem, tileYields, cityYields,
} from '../../src/sim/index.js';
import { neighbourCache } from '../../src/sim/map.js';
import { passable } from '../../src/sim/movement.js';

const { ruleset: rs } = await loadReal(['base-ancient']);
const ring = (s, t) => neighbourCache(s.map)[t].filter((j) => j >= 0);
const tid = (s, id) => s.map.terrainIds.indexOf(id);

function oneCity(seed = 4) {
  let s = createGame(rs, { seed, players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } });
  const me = currentFactionId(s);
  const settler = Object.values(s.units).find((u) => u.faction === me && u.type === 'settler');
  s = applyCommand(s, { type: 'foundCity', faction: me, unit: settler.id }, rs).state;
  const city = Object.values(s.cities).find((c) => c.faction === me);
  return { s, me, city, f: s.factions.find((x) => x.id === me) };
}
/** Make the city centre dry and inland: no river, no lake, no water next to it. */
function dry(s, city) {
  s.map.river[city.tile] = 0;
  for (const j of ring(s, city.tile)) { s.map.terrain[j] = tid(s, 'grassland'); if (s.map.feature[j] >= 0 && s.map.featureIds[s.map.feature[j]] === 'oasis') s.map.feature[j] = -1; }
}

test('housing: 2 dry, 3 on the coast, 5 with fresh water; a granary +2, a palace +1', () => {
  const { s, city } = oneCity();
  dry(s, city);
  city.buildings = [];
  assert.equal(housingOf(s, rs, city).total, 2);
  s.map.terrain[ring(s, city.tile)[0]] = tid(s, 'coast');
  assert.equal(housingOf(s, rs, city).total, 3);
  s.map.river[city.tile] = 1;
  assert.ok(hasFreshWater(s, city));
  assert.equal(housingOf(s, rs, city).total, 5);
  city.buildings = ['granary', 'palace'];
  assert.equal(housingOf(s, rs, city).total, 8);
});

test('an Aqueduct adds 2 with fresh water, or brings a dry city up to 6; farms add 0.5 each', () => {
  const { s, city } = oneCity();
  dry(s, city);
  city.buildings = [];
  const next = ring(s, city.tile)[0];
  city.districts = [{ id: 'aqueduct', tile: next, built: true, cost: 36 }];
  assert.equal(housingOf(s, rs, city).total, 6, 'dry: up to 6');
  s.map.river[city.tile] = 1;
  assert.equal(housingOf(s, rs, city).total, 7, 'fresh water: 5 + 2');
  const farmable = ring(s, city.tile).filter((j) => s.owner[j] === city.id && j !== next).slice(0, 2);
  for (const j of farmable) s.map.improvement[j] = s.map.improvementIds.indexOf('farm');
  assert.equal(housingOf(s, rs, city).total, 7 + farmable.length * 0.5);
});

test('growth slows near the cap: full with 2 spare, half with 1, a quarter from 0 to 4 over, none beyond', () => {
  assert.deepEqual([6, 5, 4, 3, 1, 0].map((pop) => growthFactor(rs, 6, pop)), [0.25, 0.5, 1, 1, 1, 1]);
  assert.equal(growthFactor(rs, 6, 10), 0.25);
  assert.equal(growthFactor(rs, 6, 11), 0);
});

test('appeal: mountains, coast and woods raise it, marsh and mines lower it; bands', () => {
  const { s, city } = oneCity();
  const t = ring(s, city.tile).find((j) => ring(s, j).length === 6);
  for (const j of ring(s, t)) { s.map.terrain[j] = tid(s, 'grassland'); s.map.feature[j] = -1; if (s.map.improvement) s.map.improvement[j] = -1; }
  const base = appealAt(s, rs, t);
  const [a, b, c] = ring(s, t).filter((j) => j !== city.tile);
  s.map.terrain[a] = tid(s, 'mountain');
  s.map.feature[b] = s.map.featureIds.indexOf('forest');
  assert.equal(appealAt(s, rs, t), base + 2);
  s.map.feature[c] = s.map.featureIds.indexOf('marsh');
  assert.equal(appealAt(s, rs, t), base + 1);
  assert.equal(appealBand(rs, 4), 'breathtaking');
  assert.equal(appealBand(rs, 0), 'average');
  assert.equal(appealBand(rs, -5), 'disgusting');
});

test('the Fishery: on coast next to land and a sea resource, +1 food and +1 per sea resource', () => {
  const { s, me, city, f } = oneCity();
  f.research.known.push('sailing');
  // Build a little bay: a coast tile next to the centre's land, with a fish resource beside it.
  const shore = ring(s, city.tile).find((j) => s.owner[j] === city.id);
  s.map.terrain[shore] = tid(s, 'coast');
  s.map.feature[shore] = -1;
  s.map.resource[shore] = -1;
  const sea = ring(s, shore).find((j) => j !== city.tile && s.owner[j] !== undefined);
  s.map.terrain[sea] = tid(s, 'coast');
  s.owner[sea] = city.id;
  const fishIdx = s.map.resourceIds.findIndex((r) => rs.resources[r]?.improvement === 'fishing_boats');
  assert.ok(fishIdx >= 0, 'a sea resource exists');
  s.map.resource[sea] = fishIdx;
  assert.equal(improvementProblem(s, rs, me, 'fishery', shore), null);
  s.map.improvement[shore] = s.map.improvementIds.indexOf('fishery');
  const y = tileYields(s, rs, shore);
  const coastFood = rs.terrain.coast.yields?.food ?? 0;
  assert.ok(y.food >= coastFood + 2, `food ${y.food}`);
  assert.equal(improvementProblem(s, rs, me, 'fishery', sea), 'resource', 'not on the resource itself');
});

test('builders take to the coast once Sailing is known; other land units do not', () => {
  const { s, f } = oneCity();
  const coast = s.map.terrain.findIndex((t) => s.map.terrainIds[t] === 'coast');
  assert.equal(passable(s, rs, 'builder', coast, f.id), false);
  f.research.known.push('sailing');
  assert.equal(passable(s, rs, 'builder', coast, f.id), true);
  assert.equal(passable(s, rs, 'warrior', coast, f.id), false);
});

test('the Shipyard: the Harbour\'s adjacency again as production, +1 per unimproved coast worked', () => {
  const { s, city } = oneCity();
  const coastTiles = ring(s, city.tile).filter((j) => s.owner[j] === city.id).slice(0, 2);
  for (const j of coastTiles) { s.map.terrain[j] = tid(s, 'coast'); s.map.feature[j] = -1; s.map.resource[j] = -1; if (s.map.improvement) s.map.improvement[j] = -1; }
  city.districts = [{ id: 'harbour', tile: coastTiles[0], built: true, cost: 54 }];
  city.worked = [coastTiles[1]];
  const without = cityYields(s, rs, city).total.production;
  city.buildings = [...city.buildings, 'dockyard'];
  const withYard = cityYields(s, rs, city).total.production;
  // The Harbour is next to the centre (+2 adjacency), and one unimproved coast tile is worked (+1).
  assert.ok(withYard >= without + 3, `production ${without} -> ${withYard}`);
});
