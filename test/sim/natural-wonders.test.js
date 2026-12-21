// December 2026: natural wonders. Placed from the seed on the terrain each needs, worked for their
// yields, with effects for the city whose land they are in.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset } from './fixtures.js';
import { createGame, effectsFor, tileYields, naturalTourism } from '../../src/sim/index.js';

const setup = { seed: 21, players: [{ kind: 'ai' }, { kind: 'ai' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } };

test('natural wonders are placed from the seed on the right terrain', () => {
  const s = createGame(ruleset, setup);
  const placed = Object.entries(s.map.natural ?? {});
  assert.ok(placed.length >= 2, `${placed.length} placed`);
  assert.deepEqual(Object.keys(createGame(ruleset, setup).map.natural), Object.keys(s.map.natural), 'the same from the same seed');
  for (const [tile, id] of placed) {
    const def = ruleset.naturalWonders[id];
    const terrain = s.map.terrainIds[s.map.terrain[Number(tile)]];
    assert.ok(def.terrain.includes(terrain) || def.setTerrain === terrain, `${id} on ${terrain}`);
  }
});

test('a natural wonder in your land gives its yields, effects and tourism', () => {
  const s = createGame(ruleset, setup);
  const [tile, id] = Object.entries(s.map.natural).map(([t, i]) => [Number(t), i]).find(([, i]) => ruleset.naturalWonders[i].effects.length);
  s.cities = { ...(s.cities ?? {}), cx: { id: 'cx', name: 'X', faction: 'f0', tile: tile === 0 ? 1 : 0, pop: 1, buildings: [], districts: [], queue: [] } };
  const city = s.cities.cx;
  s.owner[tile] = city.id;
  const fx = effectsFor(s, ruleset, city.faction).filter((e) => e.source.kind === 'natural');
  assert.equal(fx.length, ruleset.naturalWonders[id].effects.length);
  assert.ok(naturalTourism(s, ruleset, city.faction) >= 1);
  const y = tileYields(s, ruleset, tile, [], city.faction);
  for (const [k, n] of Object.entries(ruleset.naturalWonders[id].yields ?? {})) assert.ok(y[k] >= n);
});
