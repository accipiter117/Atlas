// Ages, era score, dedications, loyalty and emergencies (docs/DEPTH.md section 6).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame, play } from './fixtures.js';
import { applyCommand, effectsFor, ageBars, dedicationsOpen, loyaltyChange } from '../../src/sim/index.js';
import { agesRound, noteAgeEvents, noteEmergencies } from '../../src/sim/ages.js';
import { grantErasBefore } from '../../src/sim/progression.js';

const fresh = () => fixtureGame(['..........', '..........', '..........'], [{ type: 'warrior', at: 0 }], { knowAll: false });

test('historic moments earn era score, a few only the first time', () => {
  const s = fresh();
  const events = [{ type: 'wonderBuilt', faction: 'f0' }, { type: 'tradeRouteStarted', faction: 'f0' }, { type: 'tradeRouteStarted', faction: 'f0' }];
  noteAgeEvents(s, ruleset, events);
  const m = ruleset.tuning.ages.moments;
  assert.equal(s.ages.f0.score, m.wonderBuilt + m.tradeRouteStarted.points);
  assert.equal(events.filter((e) => e.type === 'historicMoment').length, 2);
});

test('a new era judges the age: low score dark, high golden, golden after dark is heroic', () => {
  const s = fresh();
  noteAgeEvents(s, ruleset, []);
  agesRound(s, ruleset, []);
  const bars = ageBars(ruleset, 'ancient');
  s.ages.f0.score = bars.dark - 1;
  grantErasBefore(s, ruleset, 'f0', 'medieval');
  const events = [];
  agesRound(s, ruleset, events);
  assert.equal(s.ages.f0.age, 'dark');
  assert.ok(events.some((e) => e.type === 'ageBegan' && e.age === 'dark'));
  assert.ok(dedicationsOpen(s, ruleset, 'f0').includes('isolationism'), 'dark age dedications');
  s.ages.f0.score = ageBars(ruleset, 'classical').golden;
  grantErasBefore(s, ruleset, 'f0', 'renaissance');
  agesRound(s, ruleset, []);
  assert.equal(s.ages.f0.age, 'heroic');
  assert.equal(s.ages.f0.choose, ruleset.tuning.ages.heroicDedications);
});

test('a dedication lasts the age: its effects apply and its moments are worth more', () => {
  let s = fresh();
  agesRound(s, ruleset, []);
  s.ages.f0.choose = 1;
  s = play(s, { type: 'chooseDedication', faction: 'f0', dedication: 'free_inquiry' }).state;
  assert.ok(effectsFor(s, ruleset, 'f0').some((e) => e.source.kind === 'dedication' && e.yield === 'science'));
  assert.equal(applyCommand(s, { type: 'chooseDedication', faction: 'f0', dedication: 'to_arms' }, ruleset).ok, false, 'one only');
  const before = s.ages.f0.score;
  noteAgeEvents(s, ruleset, [{ type: 'greatPersonRecruited', faction: 'f0' }]);
  assert.equal(s.ages.f0.score - before, ruleset.tuning.ages.moments.greatPersonRecruited + 1);
});

test('loyalty: a small city beside big foreign ones loses loyalty, breaks free, then joins the presser', () => {
  const s = fixtureGame(['..........', '..........', '..........'], [{ type: 'warrior', at: 0 }, { type: 'warrior', at: 29, faction: 'f1' }]);
  const city = (id, faction, tile, pop, capital = false) => ({ id, name: id, faction, tile, pop, capital, buildings: [], districts: [], queue: [], foundedBy: faction });
  s.cities = { a: city('a', 'f0', 11, 1), b: city('b', 'f1', 14, 12, true), c: city('c', 'f1', 27, 12) };
  const ch = loyaltyChange(s, ruleset, s.cities.a);
  assert.ok(ch.parts.pressure < 0, JSON.stringify(ch));
  assert.ok(ch.total < 0);
  s.cities.a.loyalty = 5;
  const events = [];
  for (let i = 0; i < 5 && s.cities.a.faction === 'f0'; i += 1) agesRound(s, ruleset, events);
  // December 2026 (Civ VI): it becomes a free city first, held by a militia.
  assert.equal(s.cities.a.faction, 'free');
  assert.ok(events.some((e) => e.type === 'cityFreed'));
  assert.ok(Object.values(s.units).some((u) => u.faction === 'free' && u.tile === 11));
  for (let i = 0; i < 40 && s.cities.a.faction === 'free'; i += 1) agesRound(s, ruleset, events);
  assert.equal(s.cities.a.faction, 'f1', 'the big neighbour wins it over');
  assert.ok(events.some((e) => e.type === 'cityRevolted'));
  // A capital never wavers.
  assert.equal(s.cities.b.loyalty, 100);
});

test('taking an original capital calls an emergency against the taker', () => {
  const s = fresh();
  s.cities = { c1: { id: 'c1', name: 'Roma', faction: 'f1', foundedBy: 'f0', originalCapital: true, tile: 3, pop: 3, buildings: [] } };
  s.factions.push({ id: 'f2', alive: true, kind: 'ai', stocks: { gold: 0 } });
  s.diplomacy = { met: ['f1|f2'], treaties: {}, warSince: {} };
  const events = [{ type: 'cityCaptured', city: 'c1', faction: 'f1', from: 'f0' }];
  noteEmergencies(s, ruleset, events);
  assert.equal(s.emergencies.length, 1);
  assert.deepEqual(s.emergencies[0].members.sort(), ['f0', 'f2']);
  s.cities.c1.faction = 'f0';
  agesRound(s, ruleset, events);
  assert.equal(s.emergencies[0].won, true);
});
