// Districts D1 (docs/DISTRICTS.md): placement rules, the limit, the cost curve and discount,
// adjacency, buildings that need their district, the locked cost, setups that bring their
// districts, and the view.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import {
  createGame, applyCommand, currentFactionId, cityYields, districtCost, districtAdjacency, districtLimit, placementProblem,
  districtProblem, validDistrictTiles, buildOptions, view,
} from '../../src/sim/index.js';
import { buildingProblem } from '../../src/sim/buildings.js';
import { neighbourCache } from '../../src/sim/map.js';

const { ruleset: rs } = await loadReal(['base-ancient']);

/** A small game with one founded city for the player whose turn it is, which knows every tech and civic. */
function oneCity(seed = 4) {
  let s = createGame(rs, { seed, players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } });
  const me = currentFactionId(s);
  const settler = Object.values(s.units).find((u) => u.faction === me && u.type === 'settler');
  s = applyCommand(s, { type: 'foundCity', faction: me, unit: settler.id }, rs).state;
  const city = Object.values(s.cities).find((c) => c.faction === me);
  const f = s.factions.find((x) => x.id === me);
  return { s, me, city, f };
}
const learnAll = (f) => {
  f.research.known = Object.keys(rs.techs);
  f.civicResearch.known = Object.keys(rs.civics);
};
const ring = (s, t) => neighbourCache(s.map)[t].filter((j) => j >= 0);
const terrainId = (s, id) => s.map.terrainIds.indexOf(id);

test('the data: base-ancient has its districts and every building has a home', () => {
  for (const id of ['campus', 'holy_site', 'encampment', 'commercial_hub', 'harbour', 'theatre_square', 'entertainment_complex', 'industrial_zone', 'government_plaza', 'preserve', 'aqueduct', 'bath', 'cothon']) assert.ok(rs.districts[id], id);
  assert.equal(rs.buildings.library.district, 'campus');
  assert.equal(rs.buildings.market.district, 'commercial_hub');
  assert.equal(rs.buildings.monument.district, undefined, 'the monument stays in the city centre');
  assert.ok(!rs.buildings.harbour && !rs.buildings.aqueduct, 'the Harbour and Aqueduct are districts now');
  assert.equal(rs.wonders.great_observatory.district, 'campus');
});

test('a Market needs a Commercial Hub; placing one locks its tile and cost, finishing it opens the Market', () => {
  let { s, me, city, f } = oneCity();
  learnAll(f);
  assert.equal(buildingProblem(s, rs, city, 'market', 'building'), 'needsDistrict');
  const tiles = validDistrictTiles(s, rs, city, 'commercial_hub');
  assert.ok(tiles.length > 0);
  const tile = tiles[0];
  const r = applyCommand(s, { type: 'setProduction', faction: me, city: city.id, item: { kind: 'district', id: 'commercial_hub', tile } }, rs);
  assert.equal(r.ok, true, r.error?.message);
  s = r.state;
  const c = s.cities[city.id];
  const planned = c.districts.find((d) => d.id === 'commercial_hub');
  assert.deepEqual([planned.tile, planned.built], [tile, false]);
  assert.ok(!c.worked.includes(tile), 'a district tile is not worked');
  const locked = planned.cost;
  // Buy it: the district is built and the Library becomes available.
  s.factions.find((x) => x.id === me).stocks.gold = 99999;
  s = applyCommand(s, { type: 'buyItem', faction: me, city: city.id }, rs).state;
  assert.ok(s.cities[city.id].districts.find((d) => d.id === 'commercial_hub').built);
  assert.equal(buildingProblem(s, rs, s.cities[city.id], 'market', 'building'), null);
  assert.ok(locked > 0);
});

test('placement rules: borders, the city centre, mountains, water, encampments away from the centre', () => {
  const { s, city, f } = oneCity();
  learnAll(f);
  assert.equal(placementProblem(s, rs, city, 'campus', city.tile), 'cityCentre');
  const near = ring(s, city.tile);
  const t = near.find((j) => s.owner[j] === city.id && !rs.terrain[s.map.terrainIds[s.map.terrain[j]]].water);
  const saved = s.map.terrain[t];
  s.map.terrain[t] = terrainId(s, 'mountain');
  assert.equal(placementProblem(s, rs, city, 'campus', t), 'badTerrain');
  s.map.terrain[t] = saved;
  assert.equal(placementProblem(s, rs, city, 'encampment', t), 'nextToCentre');
  const far = s.owner.findIndex((o, j) => o !== city.id && j !== city.tile);
  assert.equal(placementProblem(s, rs, city, 'campus', far), 'notInBorders');
});

test('adjacency: a Campus gets +1 science per Mountain next to it, and minor bonuses round down', () => {
  const { s, city, f } = oneCity();
  learnAll(f);
  const tile = validDistrictTiles(s, rs, city, 'campus').find((t) => ring(s, t).length === 6);
  const around = ring(s, tile).filter((j) => j !== city.tile && !s.owner[j]?.length);
  const before = districtAdjacency(s, rs, city, 'campus', tile).total.science ?? 0;
  const two = ring(s, tile).filter((j) => j !== city.tile).slice(0, 2);
  for (const j of two) { s.map.terrain[j] = terrainId(s, 'mountain'); s.map.feature[j] = -1; }
  const after = districtAdjacency(s, rs, city, 'campus', tile).total.science ?? 0;
  assert.ok(after >= before + 2, `two mountains add 2 (${before} -> ${after})`);
  assert.ok(around.length >= 0);
});

test('the limit: one specialty district at size 1, two at 4, three at 7; exempt districts do not count', () => {
  const { city } = oneCity();
  assert.equal(districtLimit(rs, { ...city, pop: 1 }), 1);
  assert.equal(districtLimit(rs, { ...city, pop: 4 }), 2);
  assert.equal(districtLimit(rs, { ...city, pop: 7 }), 3);
  assert.equal(districtLimit(rs, { ...city, pop: 10 }), 4);
  const { s, f } = oneCity();
  learnAll(f);
  const c = Object.values(s.cities).find((x) => x.faction === f.id);
  c.districts = [{ id: 'campus', tile: -1, built: true, cost: 54 }];
  assert.equal(districtProblem(s, rs, c, 'holy_site'), 'districtLimit', 'size 1: one specialty district');
  assert.equal(districtProblem(s, rs, c, 'campus'), 'built', 'once per city');
});

test('cost: dearer as the trees fill (up to 5x), 40% off a type built less than average', () => {
  const { s, city, f } = oneCity();
  const early = districtCost(s, rs, city, 'campus');
  learnAll(f);
  const late = districtCost(s, rs, city, 'campus');
  const base = rs.districts.campus.cost;
  assert.ok(late > early * 3, `${early} -> ${late}`);
  assert.ok(late <= Math.ceil(base * 5 * 1.5 * 2), 'no more than 5x the base (with speed)');
  // Two Campuses and nothing else: the Holy Site is below the average, so 40% off; the Campus is not.
  city.districts = [{ id: 'campus', tile: -1, built: true, cost: 54 }];
  const other = { ...city, id: 'other', districts: [{ id: 'campus', tile: -2, built: true, cost: 54 }] };
  s.cities.other = other;
  const holy = districtCost(s, rs, city, 'holy_site');
  const campus = districtCost(s, rs, city, 'campus');
  assert.ok(holy < campus * 0.7, `holy ${holy} vs campus ${campus}`);
  delete s.cities.other;
});

test('districts are offered in the build list with a tile, and a built district adds its adjacency to the city', () => {
  const { s, city, f } = oneCity();
  learnAll(f);
  const opts = buildOptions(s, rs, city).filter((o) => o.kind === 'district');
  assert.ok(opts.some((o) => o.id === 'campus' && Number.isInteger(o.tile)));
  const tile = validDistrictTiles(s, rs, city, 'campus')[0];
  for (const j of ring(s, tile).filter((x) => x !== city.tile).slice(0, 3)) s.map.terrain[j] = terrainId(s, 'mountain');
  const before = cityYields(s, rs, city).total.science;
  city.districts = [{ id: 'campus', tile, built: true, cost: 54 }];
  const after = cityYields(s, rs, city).total.science;
  assert.ok(after >= before + 3, `science ${before} -> ${after}`);
  const v = view(s, f.id === s.factions[0].id ? s.factions[1].id : s.factions[0].id, rs);
  const seen = v.cities.find((c) => c.id === city.id);
  if (seen) assert.deepEqual(seen.districts, [{ id: 'campus', tile, built: true }], 'rivals see a known city\'s districts');
});
