// Clearing woods and lumber mills (December 2026), and map layers copied before a change.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame, play } from './fixtures.js';
import { applyCommand, harvestYields, improvementProblem } from '../../src/sim/index.js';

function woodedCity() {
  let s = fixtureGame(['.......', '.......'], [{ type: 'settler', at: 3 }, { type: 'builder', at: 4 }]);
  s = play(s, { type: 'foundCity', faction: 'f0', unit: Object.values(s.units).find((u) => u.type === 'settler').id }).state;
  s.map.feature = s.map.feature.slice();
  s.map.feature[4] = s.map.featureIds.indexOf('forest');
  return s;
}

test('a builder clears the woods: a charge spent, production into the city build, the woods gone', () => {
  let s = woodedCity();
  const city = Object.values(s.cities)[0];
  const builder = Object.values(s.units).find((u) => u.type === 'builder');
  const featureBefore = s.map.feature;
  const gain = harvestYields(s, ruleset, 'f0', 'forest');
  assert.ok(gain.production > 0);
  const charges = builder.charges;
  const r = play(s, { type: 'harvestFeature', faction: 'f0', unit: builder.id });
  s = r.state;
  assert.equal(s.map.feature[4], -1);
  assert.equal(featureBefore[4], s.map.featureIds.indexOf('forest'), 'the state before keeps its woods');
  assert.equal(s.cities[city.id].progress, (city.progress ?? 0) + gain.production);
  assert.equal(s.units[builder.id].charges, charges - 1);
  assert.ok(r.events.some((e) => e.type === 'featureHarvested'));
  assert.equal(applyCommand(s, { type: 'harvestFeature', faction: 'f0', unit: builder.id }, ruleset).ok, false, 'nothing left to clear');
});

test('a lumber mill needs woods (and keeps them)', () => {
  const s = woodedCity();
  assert.equal(improvementProblem(s, ruleset, 'f0', 'lumber_mill', 4), null);
  assert.ok(improvementProblem(s, ruleset, 'f0', 'lumber_mill', 5));
});
