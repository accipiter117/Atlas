// Districts D4 (docs/DISTRICTS.md 2, 3, 5): every district in the data (the later ones waiting),
// the Government Plaza and Diplomatic Quarter once per empire, the Encampment's garrison and shot,
// pillage and repair, the unique districts, buildings and improvements, and the theatres' wonders.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import {
  createGame, applyCommand, currentFactionId, districtProblem, cityYields, buildOptions, improvementProblem, wonderPlacementProblem,
} from '../../src/sim/index.js';
import { terrainModifiers } from '../../src/sim/combat.js';
import { spyCap } from '../../src/sim/espionage.js';
import { neighbourCache } from '../../src/sim/map.js';

const { ruleset: rs } = await loadReal(['base-ancient']);
const ring = (s, t) => neighbourCache(s.map)[t].filter((j) => j >= 0);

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

test('every district is in the data; the later ones wait for their eras and are never buildable', () => {
  for (const id of ['campus', 'holy_site', 'encampment', 'commercial_hub', 'harbour', 'theatre_square', 'entertainment_complex', 'industrial_zone',
    'government_plaza', 'preserve', 'aqueduct', 'diplomatic_quarter', 'dam', 'canal', 'neighbourhood', 'spaceport', 'aerodrome', 'water_park']) assert.ok(rs.districts[id], id);
  const { s, city } = oneCity();
  for (const id of ['dam', 'canal', 'neighbourhood', 'spaceport', 'aerodrome', 'water_park']) assert.equal(districtProblem(s, rs, city, id), 'notYet', id);
});

test('the Government Plaza counts towards the limit and is once per empire; so is the Diplomatic Quarter', () => {
  const { s, city } = oneCity();
  city.pop = 1;
  city.districts = [{ id: 'government_plaza', tile: ring(s, city.tile)[0], built: true, cost: 30 }];
  assert.equal(districtProblem(s, rs, city, 'campus'), 'districtLimit', 'the Plaza used the one slot of a size-1 city');
  city.pop = 4;
  const other = { ...city, id: 'c_other', districts: [] };
  s.cities.c_other = other;
  assert.equal(districtProblem(s, rs, other, 'government_plaza'), 'onePerEmpire');
  delete s.cities.c_other;
});

test('the Consulate lets you keep one more spy', () => {
  const { s, me, city } = oneCity();
  const before = spyCap(s, rs, me);
  city.districts = [{ id: 'diplomatic_quarter', tile: ring(s, city.tile)[0], built: true, cost: 30 }];
  city.buildings = [...city.buildings, 'consulate'];
  assert.equal(spyCap(s, rs, me), before + 1);
});

test('the Encampment: a unit in it defends at +5, and it shoots once walls are known', () => {
  const { s, me, city } = oneCity();
  const t = ring(s, ring(s, city.tile)[0]).find((j) => !ring(s, city.tile).includes(j) && j !== city.tile);
  city.districts = [{ id: 'encampment', tile: t, built: true, cost: 54 }];
  assert.ok(terrainModifiers(s, rs, t).some((m) => m.source === 'encampment' && m.amount === 5));
  const r = applyCommand(s, { type: 'cityAttack', faction: me, city: city.id, target: t, from: t }, rs);
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'noEnemy', 'it may shoot: there is just nothing to shoot at');
});

test('pillage and repair: a pillaged district gives nothing until mended', () => {
  const { s, city } = oneCity();
  const t = ring(s, city.tile).find((j) => s.owner[j] === city.id);
  city.districts = [{ id: 'commercial_hub', tile: t, built: true, cost: 54 }];
  city.buildings = [...city.buildings, 'market'];
  const gold = cityYields(s, rs, city).total.gold;
  city.districts[0].pillaged = true;
  assert.ok(cityYields(s, rs, city).total.gold <= gold - 3, 'the market gives nothing while its hub is pillaged');
  const opts = buildOptions(s, rs, city);
  assert.ok(opts.some((o) => o.kind === 'repair' && o.id === 'commercial_hub'));
});

test('unique districts and improvements: the Acropolis needs hills, the Oppidum shoots, only Persia builds a Pairidaeza', () => {
  assert.equal(rs.districts.acropolis.replaces, 'theatre_square');
  assert.ok(rs.districts.acropolis.placement.hills);
  assert.ok(rs.districts.oppidum.shoots && rs.districts.oppidum.replaces === 'industrial_zone');
  assert.ok(!rs.buildings.acropolis && !rs.buildings.oppidum && !rs.buildings.pairidaeza);
  const { s, me, city } = oneCity();
  const t = ring(s, city.tile).find((j) => s.owner[j] === city.id && !rs.terrain[s.map.terrainIds[s.map.terrain[j]]].water);
  s.map.terrain[t] = s.map.terrainIds.indexOf('grassland');
  s.map.feature[t] = -1;
  s.map.resource[t] = -1;
  s.map.hills[t] = 0;
  const civ = s.factions.find((f) => f.id === me).civ;
  assert.equal(improvementProblem(s, rs, me, 'pairidaeza', t), civ === 'persia' ? null : 'otherFaction');
});

test('the theatres bring their period wonders, with Civ VI placement rules', async () => {
  const med = (await loadReal(['base-ancient', 'earth-maps', 'theatre-medieval-europe'])).ruleset;
  assert.ok(med.wonders.hagia_sophia && med.wonders.mont_saint_michel && med.wonders.alhambra);
  assert.equal(med.districts.hippodrome.replaces, 'entertainment_complex');
  assert.equal(med.buildings.stave_church.replaces, 'temple');
  const asia = (await loadReal(['base-ancient', 'earth-maps', 'theatre-east-asia'])).ruleset;
  assert.ok(asia.wonders.terracotta_army && asia.wonders.forbidden_city && asia.wonders.kotoku_in);
  const anc = (await loadReal(['base-ancient', 'earth-maps', 'theatre-ancient-med'])).ruleset;
  assert.ok(anc.wonders.colosseum && anc.wonders.petra && anc.wonders.mausoleum);
  assert.equal(anc.buildings.basilikoi_paides.replaces, 'barracks');
  // The Forbidden City goes on flat land next to the city centre.
  const { s, city } = oneCity();
  const t = ring(s, city.tile).find((j) => s.owner[j] === city.id && !rs.terrain[s.map.terrainIds[s.map.terrain[j]]].water);
  s.map.terrain[t] = s.map.terrainIds.indexOf('plains');
  s.map.hills[t] = 0;
  s.map.resource[t] = -1;
  assert.equal(wonderPlacementProblem(s, asia, city, 'forbidden_city', t), null);
});

test('Mining unlocks quarries; stone and marble take a quarry, never a mine; a save picks this up', async () => {
  const { reconcileImprovements } = await import('../../src/sim/index.js');
  assert.equal(rs.improvements.quarry.requires.tech, 'mining');
  assert.equal(rs.resources.stone.improvement, 'quarry');
  assert.equal(rs.resources.marble.improvement, 'quarry');
  const { s, me, city, f } = oneCity();
  const t = ring(s, city.tile).find((j) => s.owner[j] === city.id && !rs.terrain[s.map.terrainIds[s.map.terrain[j]]].water);
  s.map.terrain[t] = s.map.terrainIds.indexOf('grassland');
  s.map.feature[t] = -1;
  s.map.improvement[t] = -1;
  // Stone on flat grassland: a quarry with only Mining known.
  s.map.hills[t] = 0;
  s.map.resource[t] = s.map.resourceIds.indexOf('stone');
  f.research.known = ['mining'];
  assert.equal(improvementProblem(s, rs, me, 'quarry', t), null);
  // Marble on hills: a quarry, not a mine.
  s.map.hills[t] = 1;
  s.map.resource[t] = s.map.resourceIds.indexOf('marble');
  assert.equal(improvementProblem(s, rs, me, 'mine', t), 'resourceImprovement');
  assert.equal(improvementProblem(s, rs, me, 'quarry', t), null);
  // An old save's mine on marble becomes a quarry when it is loaded.
  s.map.improvementIds ??= [];
  if (!s.map.improvementIds.includes('mine')) s.map.improvementIds.push('mine');
  s.map.improvement[t] = s.map.improvementIds.indexOf('mine');
  assert.equal(reconcileImprovements(s, rs), 1);
  assert.equal(s.map.improvementIds[s.map.improvement[t]], 'quarry');
  assert.equal(reconcileImprovements(s, rs), 0);
});
