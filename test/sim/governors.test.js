// Governors and great people (docs/DEPTH.md section 4).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame, play } from './fixtures.js';
import { applyCommand, effectsFor, titlesFree, promotionsOpen, cityYields, nextGreat, greatCost, pointsPerTurn, patronPrice, view } from '../../src/sim/index.js';
import { startGovernorsTurn } from '../../src/sim/governors.js';
import { greatPeopleRound, startGreatPeopleTurn } from '../../src/sim/greatPeople.js';
import { cityStrength } from '../../src/sim/combat.js';

function withCity() {
  let s = fixtureGame(['.......', '.......', '.......'], [{ type: 'settler', at: 8 }]);
  s = play(s, { type: 'foundCity', faction: 'f0', unit: Object.keys(s.units)[0] }).state;
  return s;
}
const cityOf = (s) => Object.values(s.cities)[0];

test('civics grant governor titles; a title appoints, another promotes', () => {
  let s = withCity();
  assert.equal(titlesFree(s, 'f0'), 0);
  s.factions[0].civicResearch.known.push('early_empire', 'political_philosophy');
  startGovernorsTurn(s, ruleset, 'f0', []);
  assert.equal(titlesFree(s, 'f0'), 2);
  s = play(s, { type: 'appointGovernor', faction: 'f0', governor: 'scholar' }).state;
  assert.equal(titlesFree(s, 'f0'), 1);
  assert.equal(applyCommand(s, { type: 'appointGovernor', faction: 'f0', governor: 'scholar' }, ruleset).ok, false);
  // Tier 2 waits for a tier 1 promotion.
  assert.deepEqual(promotionsOpen(s, ruleset, 'f0', 'scholar').sort(), ['librarian', 'muse']);
  s = play(s, { type: 'promoteGovernor', faction: 'f0', governor: 'scholar', promotion: 'librarian' }).state;
  assert.ok(promotionsOpen(s, ruleset, 'f0', 'scholar').includes('patron_of_learning'));
  assert.equal(titlesFree(s, 'f0'), 0);
});

test('a governor works in his city once settled in, and only there', () => {
  let s = withCity();
  s.governors = { f0: { titles: 1, spent: 0, list: {} } };
  s = play(s, { type: 'appointGovernor', faction: 'f0', governor: 'treasurer' }).state;
  const city = cityOf(s);
  const before = cityYields(s, ruleset, city).total.gold;
  s = play(s, { type: 'assignGovernor', faction: 'f0', governor: 'treasurer', city: city.id }).state;
  assert.ok(s.governors.f0.list.treasurer.establishing > 0);
  assert.ok(!effectsFor(s, ruleset, 'f0').some((e) => e.source.kind === 'governor'), 'nothing until he has settled in');
  for (let i = 0; i < 6; i += 1) startGovernorsTurn(s, ruleset, 'f0', []);
  assert.equal(s.governors.f0.list.treasurer.establishing, 0);
  const fx = effectsFor(s, ruleset, 'f0').filter((e) => e.source.kind === 'governor');
  assert.ok(fx.length && fx.every((e) => e.scope === 'thisCity' && e.source.city === city.id));
  assert.ok(cityYields(s, ruleset, city).total.gold >= before);
  // The view shows your own governors, and the rules check them on it.
  assert.ok(view(s, 'f0', ruleset).governors.list.treasurer);
});

test('a Castellan makes his city stronger', () => {
  let s = withCity();
  s.governors = { f0: { titles: 1, spent: 0, list: {} } };
  s = play(s, { type: 'appointGovernor', faction: 'f0', governor: 'castellan' }).state;
  const city = cityOf(s);
  const before = cityStrength(s, ruleset, city);
  s = play(s, { type: 'assignGovernor', faction: 'f0', governor: 'castellan', city: city.id }).state;
  for (let i = 0; i < 6; i += 1) startGovernorsTurn(s, ruleset, 'f0', []);
  assert.equal(cityStrength(s, ruleset, cityOf(s)), before + 4);
});

test('districts earn great person points; the first to the cost recruits, deeds at once', () => {
  const s = withCity();
  const city = cityOf(s);
  city.districts = [{ id: 'campus', tile: city.tile + 1, built: true }];
  city.buildings.push('library');
  assert.deepEqual(pointsPerTurn(s, ruleset, 'f0'), { scientist: 2 });
  const first = nextGreat(s, ruleset, 'scientist');
  assert.equal(first.id, 'thales');
  const cost = greatCost(s, ruleset, first);
  const events = [];
  for (let i = 0; i < Math.ceil(cost / 2); i += 1) startGreatPeopleTurn(s, ruleset, 'f0');
  greatPeopleRound(s, ruleset, events);
  assert.equal(s.greatPeople.recruited.thales.faction, 'f0');
  assert.equal(s.greatPeople.recruited.thales.city, city.id);
  assert.ok(events.some((e) => e.type === 'greatPersonRecruited'));
  assert.ok(effectsFor(s, ruleset, 'f0').some((e) => e.source.kind === 'greatPerson' && e.source.city === city.id));
  // This test civ knows every tech, so the world is in its last era and the next scientist is open.
  assert.equal(nextGreat(s, ruleset, 'scientist').id, 'pythagoras');
});

test('a great person waits for the world to reach their era', () => {
  const s = fixtureGame(['.....'], [{ type: 'warrior', at: 0 }], { knowAll: false });
  assert.equal(nextGreat(s, ruleset, 'scientist').id, 'thales');
  s.greatPeople = { points: {}, recruited: { thales: { faction: 'f0', turn: 1, city: null }, pythagoras: { faction: 'f0', turn: 1, city: null } } };
  assert.equal(nextGreat(s, ruleset, 'scientist'), null);
});

test('patronage pays gold for the missing points', () => {
  let s = withCity();
  s.factions[0].stocks.gold = 1000;
  const price = patronPrice(s, ruleset, 'f0', 'merchant');
  assert.equal(price.person, 'croesus');
  assert.equal(price.gold, Math.ceil(price.short * ruleset.tuning.greatPeople.goldPerPoint));
  s = play(s, { type: 'patronGreatPerson', faction: 'f0', kind: 'merchant', with: 'gold' }).state;
  assert.equal(s.greatPeople.recruited.croesus.faction, 'f0');
  // Croesus brings 120 gold.
  assert.equal(s.factions[0].stocks.gold, 1000 - price.gold + 120);
  assert.equal(applyCommand(s, { type: 'patronGreatPerson', faction: 'f0', kind: 'merchant', with: 'diamonds' }, ruleset).ok, false);
});
