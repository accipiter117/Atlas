// December 2026: corps and armies, and Great Generals in the field.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame } from './fixtures.js';
import { applyCommand, formationProblem, leadershipModifiers } from '../../src/sim/index.js';

const game = () => fixtureGame(['.......', '.......', '.......'], [{ type: 'swordsman', at: 8 }, { type: 'swordsman', at: 9 }, { type: 'swordsman', at: 10 }, { type: 'swordsman', at: 11 }]);

test('two swordsmen side by side join into a corps, then two corps into an army', () => {
  const s = game();
  assert.equal(formationProblem(s, ruleset, s.units.u_0001, s.units.u_0002), 'needsCorpsCivic');
  s.factions[0].civicResearch.known.push('mercenaries', 'mercantilism');
  s.units.u_0001.hp = 40;
  let r = applyCommand(s, { type: 'formCorps', faction: 'f0', unit: 'u_0001', with: 'u_0002' }, ruleset);
  assert.ok(r.ok, r.error?.message);
  let st = r.state;
  assert.equal(st.units.u_0001.formation, 1);
  assert.equal(st.units.u_0001.hp, 100);
  assert.equal(st.units.u_0002, undefined);
  const corpsMods = leadershipModifiers(st, ruleset, st.units.u_0001);
  assert.equal(corpsMods.reduce((n, m) => n + m.amount, 0), ruleset.tuning.formations.corpsStrength);
  st.units.u_0003.moves = 2; st.units.u_0004.moves = 2;
  r = applyCommand(st, { type: 'formCorps', faction: 'f0', unit: 'u_0003', with: 'u_0004' }, ruleset);
  st = r.state;
  st.units.u_0001.moves = 2; st.units.u_0003.moves = 2;
  st.units.u_0003.tile = 9;
  r = applyCommand(st, { type: 'formCorps', faction: 'f0', unit: 'u_0001', with: 'u_0003' }, ruleset);
  assert.ok(r.ok, r.error?.message);
  assert.equal(r.state.units.u_0001.formation, 2);
  assert.equal(formationProblem(r.state, ruleset, r.state.units.u_0001, r.state.units.u_0001), 'notYours');
});

test('a Great General near your troops lends them strength', () => {
  const s = game();
  const before = leadershipModifiers(s, ruleset, s.units.u_0001);
  assert.equal(before.length, 0);
  s.units.u_9000 = { id: 'u_9000', type: 'great_general', faction: 'f0', tile: 10, hp: 100, moves: 4 };
  const after = leadershipModifiers(s, ruleset, s.units.u_0001);
  assert.equal(after.reduce((n, m) => n + m.amount, 0), ruleset.tuning.formations.greatGeneralBonus);
});
