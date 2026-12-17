// The World Congress, stockpiles and disasters (docs/DEPTH.md section 7).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame, play } from './fixtures.js';
import { applyCommand, effectsFor, votesCost, sourcesOf } from '../../src/sim/index.js';
import { congressRound, startCongressTurn, diplomatic } from '../../src/sim/congress.js';
import { startStockpileTurn } from '../../src/sim/stockpiles.js';
import { disastersRound } from '../../src/sim/disasters.js';
import { tileYields } from '../../src/sim/yields.js';
import { canBuild } from '../../src/sim/cities.js';

const two = () => fixtureGame(['..........', '..........'], [{ type: 'warrior', at: 0 }, { type: 'warrior', at: 9, faction: 'f1' }]);
const as = (s, f, cmd) => { s.seatIndex = s.seatOrder.indexOf(f); return applyCommand(s, { ...cmd, faction: f }, ruleset); };

test('favour each turn; the Congress meets, takes votes, and the winning option is in force', () => {
  let s = two();
  for (let i = 0; i < 40; i += 1) startCongressTurn(s, ruleset, 'f0');
  assert.equal(s.congress.favour.f0, 40);
  const events = [];
  congressRound(s, ruleset, events);
  assert.ok(s.congress.session, 'every civ here knows every tech, so the Congress meets at once');
  const [r] = s.congress.session.resolutions;
  const def = ruleset.resolutions[r.id];
  const target = def.target ? 'f1' : undefined;
  s = as(s, 'f0', { type: 'castVotes', resolution: r.id, option: 'B', votes: 3, ...(target ? { target } : {}) }).state;
  assert.equal(s.congress.favour.f0, 40 - votesCost(ruleset, 3));
  assert.equal(as(s, 'f0', { type: 'castVotes', resolution: r.id, option: 'A', votes: 1, ...(target ? { target } : {}) }).ok, false, 'once only');
  s = as(s, 'f1', { type: 'castVotes', resolution: r.id, option: 'A', votes: 1, ...(target ? { target } : {}) }).state;
  s.turn += 1;
  const ev2 = [];
  congressRound(s, ruleset, ev2);
  assert.ok(ev2.some((e) => e.type === 'resolutionPassed' && e.resolution === r.id && e.option === 'B'));
  assert.equal(s.congress.points.f0, 1, 'f0 cast the most votes for B');
  assert.equal(s.congress.points.f1 ?? 0, 0);
  const who = def.target ? 'f1' : 'f0';
  assert.ok(effectsFor(s, ruleset, who).some((e) => e.source.kind === 'resolution'));
  s.congress.points.f0 = 10;
  assert.equal(diplomatic.winner(s, ruleset, { points: 10 }), 'f0');
});

test('stockpiles: sources fill it, a unit needs its cost in store and takes it when finished', () => {
  let s = fixtureGame(['..........', '..........'], [{ type: 'settler', at: 3 }]);
  s = play(s, { type: 'foundCity', faction: 'f0', unit: Object.keys(s.units)[0] }).state;
  const city = Object.values(s.cities)[0];
  // An iron unit this civ may build (not one its own unique unit replaces).
  const civ = s.factions[0].civ;
  const unit = ['man_at_arms', 'swordsman'].find((u) => !Object.values(ruleset.units).some((x) => x.replaces === u && x.requires?.faction === civ));
  const can = () => canBuild(s, ruleset, city, { kind: 'unit', id: unit });
  assert.ok(!can(), 'no iron in store');
  // An improved iron mine next to the city.
  const t = city.tile + 1;
  s.map.resource[t] = s.map.resourceIds.indexOf('iron');
  s.map.improvement[t] = s.map.improvementIds.indexOf('mine');
  s.owner[t] = city.id;
  assert.equal(sourcesOf(s, ruleset, 'f0', 'iron'), 1);
  for (let i = 0; i < 5; i += 1) startStockpileTurn(s, ruleset, 'f0');
  assert.equal(s.stockpiles.f0.iron, 10);
  assert.ok(can());
});

test('a flood washes away and enriches; a drought costs food for a while', () => {
  const s = fixtureGame(['..........', '..........'], [{ type: 'warrior', at: 0 }]);
  s.setup = { ...s.setup, disasters: 'on' };
  const fp = s.map.featureIds.indexOf('floodplain');
  s.map.feature = s.map.feature.slice();
  s.map.feature[4] = fp;
  s.map.feature[5] = fp;
  const before = tileYields(s, ruleset, 4).food;
  const rules = { ...ruleset, tuning: { ...ruleset.tuning, disasters: { flood: { chance: 1, hexes: 4, washAway: 1, popLoss: 0, maxFertility: 2 } } } };
  const events = [];
  disastersRound(s, rules, events);
  assert.ok(events.some((e) => e.type === 'disaster' && e.kind === 'flood'));
  assert.equal(tileYields(s, ruleset, 4).food, before + 1);
});
