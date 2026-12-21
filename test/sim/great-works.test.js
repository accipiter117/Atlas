// December 2026: great works, tourism, antiquity sites and archaeologists.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame, play } from './fixtures.js';
import { applyCommand, createGame, influencePerTurn, worksIn, workSlotsOf } from '../../src/sim/index.js';
import { createWork, startGreatWorksTurn, placeAntiquity } from '../../src/sim/greatWorks.js';
import { recruit } from '../../src/sim/greatPeople.js';

function city() {
  let s = fixtureGame(['.......', '.......', '.......'], [{ type: 'settler', at: 8 }, { type: 'warrior', at: 9 }]);
  s = play(s, { type: 'foundCity', faction: 'f0', unit: 'u_0001' }).state;
  return s;
}

test('a Great Writer writes a work into the palace slot, and it earns tourism', () => {
  const s = city();
  const c = Object.values(s.cities)[0];
  c.capital = true;
  if (!c.buildings.includes('palace')) c.buildings.push('palace');
  assert.deepEqual(workSlotsOf(s, ruleset, c), { any: 1 });
  const before = influencePerTurn(s, ruleset, 'f0');
  const events = [];
  recruit(s, ruleset, 'f0', ruleset.greatPeople.homer, events);
  const w = worksIn(s, c.id);
  assert.equal(w.length, 1);
  assert.equal(w[0].kind, 'writing');
  assert.equal(w[0].by, 'homer');
  assert.equal(influencePerTurn(s, ruleset, 'f0') - before, ruleset.tuning.greatWorks.tourism.writing);
  assert.ok(events.some((e) => e.type === 'greatWorkCreated'));
  // A second work has no room and waits in storage until an amphitheatre opens slots.
  createWork(s, ruleset, 'f0', 'writing', 'test', null, []);
  assert.equal(Object.values(s.greatWorks.works).filter((x) => !x.city).length, 1);
  c.buildings.push('amphitheatre');
  startGreatWorksTurn(s, ruleset, 'f0');
  assert.equal(worksIn(s, c.id).length, 2);
});

test('antiquity sites are placed from the seed, and an archaeologist digs an artifact into a museum', () => {
  const setup = { seed: 21, players: [{ kind: 'ai' }, { kind: 'ai' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } };
  const a = createGame(ruleset, setup);
  assert.ok(Object.keys(a.antiquity).length > 0);
  assert.deepEqual(createGame(ruleset, setup).antiquity, a.antiquity);
  const s = city();
  const c = Object.values(s.cities)[0];
  c.buildings = c.buildings.filter((b) => b !== 'palace');
  s.antiquity = { 10: true };
  s.units.u_0002.type = 'archaeologist';
  s.units.u_0002.tile = 10;
  s.units.u_0002.moves = 3;
  s.units.u_0002.charges = 3;
  let r = applyCommand(s, { type: 'excavate', faction: 'f0', unit: 'u_0002' }, ruleset);
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'noSlot');
  c.buildings.push('museum');
  r = applyCommand(s, { type: 'excavate', faction: 'f0', unit: 'u_0002' }, ruleset);
  assert.ok(r.ok, r.error?.message);
  assert.equal(r.state.antiquity[10], undefined);
  assert.equal(worksIn(r.state, c.id)[0].kind, 'artifact');
  assert.equal(r.state.units.u_0002.charges, 2);
  placeAntiquity(r.state, ruleset);
});
