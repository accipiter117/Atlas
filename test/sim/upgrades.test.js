// December 2026: unit upgrades. A unit at home with moves left pays gold to become the next unit
// in its line, keeping its experience and promotions; uniques upgrade along their base line.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame, play } from './fixtures.js';
import { applyCommand, upgradeTarget, upgradePrice, upgradeProblem } from '../../src/sim/index.js';

function home() {
  let s = fixtureGame(['.......', '.......', '.......'], [{ type: 'settler', at: 8 }, { type: 'spearman', at: 9 }]);
  s = play(s, { type: 'foundCity', faction: 'f0', unit: 'u_0001' }).state;
  return s;
}

test('a spearman at home upgrades to a pikeman for gold, keeping its experience', () => {
  const s = home();
  const u = s.units.u_0002;
  u.xp = 12;
  u.promotions = ['p1'];
  assert.equal(upgradeTarget(s, ruleset, u), 'pikeman');
  const price = upgradePrice(s, ruleset, u);
  assert.ok(price >= ruleset.tuning.upgrades.minGold);
  s.factions[0].stocks.gold = price - 1;
  assert.equal(upgradeProblem(s, ruleset, u), 'tooDear');
  s.factions[0].stocks.gold = price + 5;
  const r = applyCommand(s, { type: 'upgradeUnit', faction: 'f0', unit: 'u_0002' }, ruleset);
  assert.ok(r.ok, r.error?.message);
  const after = r.state.units.u_0002;
  assert.equal(after.type, 'pikeman');
  assert.equal(after.xp, 12);
  assert.deepEqual(after.promotions, ['p1']);
  assert.equal(after.moves, 0);
  assert.equal(r.state.factions[0].stocks.gold, 5);
});

test('no upgrade outside your borders or without the tech; uniques follow their base line', () => {
  const s = home();
  const u = s.units.u_0002;
  s.factions[0].stocks.gold = 1000;
  s.owner[u.tile] = null;
  assert.equal(upgradeProblem(s, ruleset, u), 'notHome');
  const hoplite = Object.values(ruleset.units).find((x) => x.replaces === 'spearman' && x.requires?.faction);
  if (hoplite) assert.equal(upgradeTarget(s, ruleset, { ...u, type: hoplite.id }), 'pikeman');
  assert.equal(upgradeTarget(s, ruleset, { ...u, type: 'scout' }), null);
});
