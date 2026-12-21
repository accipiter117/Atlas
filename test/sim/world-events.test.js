// December 2026: tribal villages, volcanoes and storms, traders kept to coastal water until
// Shipbuilding, and out-of-region resources tidied from saved games.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame } from './fixtures.js';
import { createGame, reconcileResources, previewRoute } from '../../src/sim/index.js';
import { popVillageAt } from '../../src/sim/villages.js';
import { disastersRound, volcanoesOf } from '../../src/sim/disasters.js';
import { pairKey } from '../../src/sim/diplomacy.js';

const setup = (extra = {}) => ({ seed: 9, players: [{ kind: 'ai' }, { kind: 'ai' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' }, ...extra });

test('tribal villages: scattered at the start with the option on, popped by the first unit in', () => {
  assert.equal(Object.keys(createGame(ruleset, setup()).villages ?? {}).length, 0, 'off unless chosen');
  const s = createGame(ruleset, setup({ villages: 'on' }));
  const tiles = Object.keys(s.villages).map(Number);
  assert.ok(tiles.length >= 3, `${tiles.length} villages`);
  assert.deepEqual(Object.keys(createGame(ruleset, setup({ villages: 'on' })).villages), Object.keys(s.villages), 'the same from the same seed');
  const unit = Object.values(s.units).find((u) => !s.factions.find((f) => f.id === u.faction)?.minor);
  const f = s.factions.find((x) => x.id === unit.faction);
  const before = JSON.stringify([f.stocks, f.research, f.civicResearch, Object.keys(s.units).length]);
  const events = [];
  popVillageAt(s, ruleset, unit, tiles[0], events);
  assert.ok(events.some((e) => e.type === 'villagePopped'));
  assert.equal(s.villages[tiles[0]], undefined, 'gone once popped');
  assert.ok(JSON.stringify([f.stocks, f.research, f.civicResearch, Object.keys(s.units).length]) !== before || events[0].kind === 'map' || events[0].kind === 'pop', 'a reward was given');
});

test('volcanoes erupt and storms drift; units are hurt, never killed, and nothing breaks', () => {
  const s = createGame(ruleset, setup({ disasters: 'on' }));
  const t = ruleset.tuning.disasters;
  const v = volcanoesOf(s, ruleset);
  assert.ok(Array.isArray(v));
  const tuned = { ...ruleset, tuning: { ...ruleset.tuning, disasters: { ...t, flood: null, drought: null, volcano: { ...t.volcano, chance: 1 }, storm: { ...t.storm, chance: 1 } } } };
  const unitsBefore = Object.keys(s.units).length;
  for (let i = 0; i < 8; i += 1) disastersRound(s, tuned, []);
  assert.equal(Object.keys(s.units).length, unitsBefore, 'no unit killed');
  for (const u of Object.values(s.units)) assert.ok(u.hp >= 1 && Number.isFinite(u.hp));
  assert.ok((s.storms ?? []).length >= 1, 'storms formed');
  for (const st of s.storms) assert.ok(st.tile >= 0 && st.turns >= 1);
});

test('traders keep to coastal water until Shipbuilding', () => {
  const W = 24;
  const rows = ['....' + '~'.repeat(W - 8) + '....', '....' + '~'.repeat(W - 8) + '....'];
  const units = [{ type: 'settler', at: 1 }, { type: 'settler', at: W - 2 }];
  let s = fixtureGame(rows, units, { knowAll: false });
  s.diplomacy.met = [pairKey('f0', 'f1')];
  s.cities = {
    a: { id: 'a', faction: 'f0', tile: 1, buildings: [], districts: [], pop: 1 },
    b: { id: 'b', faction: 'f0', tile: W - 2, buildings: [], districts: [], pop: 1 },
  };
  const ocean = ruleset.terrain.ocean;
  if (!ocean) return;
  assert.equal(previewRoute(s, ruleset, 'a', 'b'), null, 'no route over open ocean');
  s.factions[0].research.known.push('shipbuilding');
  assert.ok(previewRoute(s, ruleset, 'a', 'b'), 'with Shipbuilding the ocean is open');
});

test('a saved game loses regional resources outside their regions, unless improved', () => {
  const s = createGame(ruleset, setup());
  const map = s.map;
  map.areaFixed = true;
  map.area = new Array(map.terrain.length).fill(0);
  map.areaResources = [[]];
  const regional = Object.values(ruleset.resources).find((r) => r.regional);
  map.resourceIds = map.resourceIds.includes(regional.id) ? map.resourceIds : [...map.resourceIds, regional.id];
  const k = map.resourceIds.indexOf(regional.id);
  map.resource = map.resource.slice();
  map.improvement = map.improvement.slice();
  map.resource[0] = k;
  map.resource[1] = k;
  map.improvement[1] = 0;
  reconcileResources(s, ruleset);
  assert.equal(map.resource[0], -1);
  assert.equal(map.resource[1], k, 'an improved one stays');
});
