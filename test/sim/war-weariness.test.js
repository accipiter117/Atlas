// War weariness (the side holding fewer bases loses support each round) and the computer's
// push for the enemy home world (docs/AI_TUNING.md, after the K4 traits).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, view } from '../../src/sim/index.js';
import { sidesRound } from '../../src/sim/sides.js';
import { allCities } from '../../src/sim/worlds.js';
import { sideOf } from '../../src/sim/frontline.js';
import { chooseTarget } from '../../src/ai/planners/starmap.js';

const rs = (await loadReal(['base-ancient', 'killzone', 'killzone-war'])).ruleset;
const CIVS = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
const game = () => createGame(rs, { seed: 7, players: CIVS.map((c) => ({ kind: 'ai', faction: c })), map: { preset: 'kw_vekta' } });
const withWar = (set) => ({ ...rs, tuning: { ...rs.tuning, warSupport: { ...rs.tuning.warSupport, ...set } } });

test('war weariness: the side behind on bases loses support each round, up to the cap', () => {
  const rules = withWar({ weariness: 1, wearinessMax: 3, propagandaMax: 0 });
  const s = game();
  const isa = s.factions.find((f) => f.civ === 'isa').id;
  // Even bases: nobody tires.
  const before = { ...s.warSupport };
  let events = [];
  sidesRound(s, rules, events);
  assert.ok(!JSON.stringify(events).includes('weariness'));
  assert.deepEqual(s.warSupport, before);
  // The ISA takes a Helghast outpost: 6 bases to 4, so the Helghast lose 2 a round.
  const theirs = Object.values(allCities(s)).filter((c) => sideOf(s, rules, c.faction) === 1 && !c.originalCapital);
  theirs[0].faction = isa;
  events = [];
  sidesRound(s, rules, events);
  assert.equal(s.warSupport[1], before[1] - 2);
  assert.equal(s.warSupport[0], before[0]);
  // A second one: 7 to 3 would be 4 a round, capped at 3.
  theirs[1].faction = isa;
  sidesRound(s, rules, []);
  assert.equal(s.warSupport[1], before[1] - 2 - 3);
  // Off when tuning warSupport.weariness is 0.
  const t = game();
  const off = withWar({ weariness: 0, propagandaMax: 0 });
  for (const c of Object.values(allCities(t)).filter((x) => sideOf(t, off, x.faction) === 1 && !x.originalCapital).slice(0, 2)) c.faction = isa;
  const b2 = { ...t.warSupport };
  sidesRound(t, off, []);
  assert.deepEqual(t.warSupport, b2);
});

test('the push for the enemy home world: after its turn, the fleet aims at the enemy home', () => {
  const s = game();
  const navy = s.factions.find((f) => f.civ === 'helghast_navy').id;
  const v = view(s, navy, rs);
  const fleets = v.space.fleets.filter((f) => f.faction === navy);
  const weights = (set) => ({ ...rs, aiWeights: { ...rs.aiWeights, starmap: { ...rs.aiWeights.starmap, weights: { ...rs.aiWeights.starmap.weights, ...set } } } });
  const homeOfIsa = Object.keys(rs.worlds).find((w) => rs.worlds[w].homeOf === 0);
  const pushed = chooseTarget({ ...v, turn: 50 }, weights({ enemyHomeAfter: 30, enemyHome: 20, enemyHomeGrowth: 0, enemyHomeMax: 20 }), { done: {} }, fleets);
  assert.equal(pushed, homeOfIsa);
  const early = chooseTarget({ ...v, turn: 10 }, weights({ enemyHomeAfter: 30, enemyHome: 20, enemyHomeGrowth: 0, enemyHomeMax: 20 }), { done: {} }, fleets);
  const none = chooseTarget({ ...v, turn: 10 }, weights({}), { done: {} }, fleets);
  assert.equal(early, none, 'before its turn the push changes nothing');
});
