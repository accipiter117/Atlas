// December 2026: casus belli, warmongering and fear (Matthew). A war needs a reason; a war
// without one costs everyone's opinion; a strong warmonger is feared, and fear wins deals.
// City-states never get settlers.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset, fixtureGame } from './fixtures.js';
import { createGame, applyCommand, opinionOf, evaluateDeal, casusBelli, fearOf, warmongerOf, view } from '../../src/sim/index.js';
import { pairKey } from '../../src/sim/diplomacy.js';
import { spawnUnit } from '../../src/sim/buildings.js';

function game() {
  const s = createGame(ruleset, { seed: 5, players: Array.from({ length: 3 }, () => ({ kind: 'ai' })), map: { size: 'small', type: 'continents' } });
  const ids = s.factions.map((f) => f.id);
  for (const a of ids) for (const b of ids) if (a < b && !s.diplomacy.met.includes(pairKey(a, b))) s.diplomacy.met.push(pairKey(a, b));
  return s;
}
function as(state, faction, cmd) {
  const r = applyCommand({ ...state, seatIndex: state.seatOrder.indexOf(faction) }, { ...cmd, faction }, ruleset);
  assert.ok(r.ok, r.error?.message);
  return r;
}
const T = ruleset.tuning.diplomacy.casusBelli;
const farApart = (s) => { for (const c of Object.values(s.cities)) c.foundedBy = c.faction; return s; };

test('reasons for war: a broken promise, a holy war, competing control, defending an ally', () => {
  const s = farApart(game());
  assert.ok(!casusBelli(s, ruleset, 'f0', 'f1').some((c) => c.id === 'brokenPromise'));
  s.diplomacy.modifiers['f0>f1'] = [{ id: 'caughtSpying', amount: -8 }];
  assert.ok(casusBelli(s, ruleset, 'f0', 'f1').some((c) => c.id === 'brokenPromise'));
  // Holy war: f1's religion has taken one of f0's cities.
  const c0 = Object.values(s.cities).find((c) => c.faction === 'f0');
  if (c0) {
    s.religion.religions.a = { id: 'a', founder: 'f0', beliefs: [] };
    s.religion.religions.b = { id: 'b', founder: 'f1', beliefs: [] };
    c0.followers = { b: 3 };
    assert.ok(casusBelli(s, ruleset, 'f0', 'f1').some((c) => c.id === 'religiousWar'));
  }
  // Defending an ally: f2 is f0's defensive partner, at war with f1.
  s.diplomacy.treaties[pairKey('f0', 'f2')] = { kind: 'defensivePact', until: s.turn + 30, team: false };
  s.wars = [pairKey('f1', 'f2')];
  assert.equal(casusBelli(s, ruleset, 'f0', 'f1')[0].id, 'protectAlly', 'the best reason comes first');
});

test('an unprovoked war makes a warmonger; a just war much less so', () => {
  let s = game();
  const reasons = casusBelli(s, ruleset, 'f0', 'f1');
  let r = as(s, 'f0', { type: 'declareWar', target: 'f1' });
  const e = r.events.find((x) => x.type === 'warDeclared');
  assert.equal(e.casusBelli, reasons[0]?.id ?? null);
  const points = warmongerOf(r.state, 'f0');
  assert.equal(points, T[reasons[0]?.id ?? 'none'].warmonger);
  // With no reason at all: the most points, and the world thinks less of you.
  s = game();
  for (const c of Object.values(s.cities)) c.foundedBy = c.faction;
  s.map = { ...s.map };
  const none = casusBelli(s, ruleset, 'f0', 'f2').length === 0;
  r = as(s, 'f0', { type: 'declareWar', target: 'f2' });
  if (none) {
    assert.equal(warmongerOf(r.state, 'f0'), T.none.warmonger);
    assert.ok(opinionOf(r.state, ruleset, 'f1', 'f0').reasons.some((x) => x.id === 'warmonger'), 'onlookers distrust a warmonger');
    assert.ok(r.events.find((x) => x.type === 'warDeclared').surprise);
  }
});

test('a strong warmonger is feared, and fear wins deals', () => {
  const s = game();
  // f0 gets a big army.
  const home = Object.values(s.units).find((u) => u.faction === 'f0');
  for (let i = 0; i < 2; i += 1) s.units[`u_x${i}`] = { ...home, id: `u_x${i}`, type: 'swordsman', hp: 100 };
  const calm = fearOf(s, ruleset, 'f1', 'f0');
  s.diplomacy.warmonger = { f0: 20 };
  const scared = fearOf(s, ruleset, 'f1', 'f0');
  assert.ok(scared > calm && scared > 0, `fear ${calm} -> ${scared}`);
  // A request for gold from the feared leader is worth more to give than from a weakling.
  const deal = { id: 'd1', from: 'f0', to: 'f1', give: [], get: [{ type: 'gold', amount: 50 }] };
  const feared = evaluateDeal(s, ruleset, 'f1', deal).value;
  s.diplomacy.warmonger = {};
  for (let i = 0; i < 2; i += 1) delete s.units[`u_x${i}`];
  assert.ok(feared > evaluateDeal(s, ruleset, 'f1', deal).value);
  assert.ok(view(s, 'f1', ruleset).fear, 'the view carries fear');
});

test('city-states never get settlers, from any source', () => {
  const s = fixtureGame(['.......', '.......'], [{ type: 'settler', at: 3 }]);
  const city = { id: 'c_x', faction: 'f0', tile: 3 };
  s.factions[0].minor = 'syracuse';
  assert.equal(spawnUnit(s, ruleset, city, 'settler'), null);
});
