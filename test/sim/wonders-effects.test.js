// December 2026: wonders with lasting effects (Matthew: big, unique, snowballing bonuses).
// The Great Library boosts techs, Stonehenge brings a Great Prophet, the Oracle adds great person
// points per district, the Hanging Gardens add housing, scoped tile yields stay in their city.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame, play } from './fixtures.js';
import { effectsFor, pointsPerTurn, housingOf, tileYields } from '../../src/sim/index.js';
import { runHook } from '../../src/sim/effects/index.js';

function withCity() {
  let s = fixtureGame(['.......', '.......', '.......'], [{ type: 'settler', at: 8 }], { knowAll: false });
  s = play(s, { type: 'foundCity', faction: 'f0', unit: 'u_0001' }).state;
  return s;
}
const cityOf = (s) => Object.values(s.cities)[0];
function build(s, id) {
  const city = cityOf(s);
  city.buildings.push(id);
  return runHook('onBuilt', s, ruleset, effectsFor(s, ruleset, 'f0'), { city, built: id });
}

test('every base wonder has lasting effects, not just yields', () => {
  for (const w of Object.values(ruleset.wonders)) {
    if (w.project) continue;
    assert.ok((w.effects ?? []).length >= 1, `${w.id} has effects`);
  }
});

test('Great Library boosts three techs; Stonehenge brings a Great Prophet', () => {
  const s = withCity();
  const before = s.factions[0].research.boosted?.length ?? 0;
  build(s, 'great_library');
  assert.equal(s.factions[0].research.boosted.length, before + 3);
  assert.ok((pointsPerTurn(s, ruleset, 'f0').scientist ?? 0) >= 2, 'Great Scientist points from the wonder');
  build(s, 'stonehenge');
  const prophet = Object.entries(s.greatPeople?.recruited ?? {}).find(([id]) => ruleset.greatPeople[id].kind === 'prophet');
  assert.ok(prophet, 'a prophet was recruited');
});

test('the Oracle adds a point to every district that earns them', () => {
  const s = withCity();
  const city = cityOf(s);
  city.districts = [{ id: 'campus', tile: city.tile + 1, built: true }];
  const before = pointsPerTurn(s, ruleset, 'f0').scientist;
  build(s, 'oracle');
  assert.equal(pointsPerTurn(s, ruleset, 'f0').scientist, before + 1);
});

test('the Hanging Gardens add housing; a thisCity tile yield stays in its city', () => {
  const s = withCity();
  const city = cityOf(s);
  const h = housingOf(s, ruleset, city).total;
  build(s, 'hanging_gardens');
  assert.equal(housingOf(s, ruleset, city).total, h + 1);
  // Farms in this city: +1 food; the same farm owned by nobody gets nothing.
  const tile = city.tile + 1;
  s.map.improvement = s.map.improvement.slice();
  s.map.improvement[tile] = s.map.improvementIds.indexOf('farm');
  const mine = tileYields(s, ruleset, tile, effectsFor(s, ruleset, 'f0'), 'f0').food;
  s.owner[tile] = null;
  assert.equal(tileYields(s, ruleset, tile, effectsFor(s, ruleset, 'f0'), 'f0').food, mine - 1);
});
