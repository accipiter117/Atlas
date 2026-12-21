// December 2026: diplomatic access. Delegations and embassies raise what you know of a leader,
// please the host, and let you hear gossip about them; war sends them home.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset } from './fixtures.js';
import { createGame, applyCommand, accessLevel, opinionOf, view } from '../../src/sim/index.js';
import { pairKey } from '../../src/sim/diplomacy.js';
import { noteGossip } from '../../src/sim/access.js';

function game() {
  const s = createGame(ruleset, { seed: 5, players: [{ kind: 'human' }, { kind: 'ai' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } });
  const ids = s.factions.map((f) => f.id);
  for (const a of ids) for (const b of ids) if (a < b && !s.diplomacy.met.includes(pairKey(a, b))) s.diplomacy.met.push(pairKey(a, b));
  s.factions[0].stocks.gold = 500;
  return s;
}
const as = (s, f, cmd) => applyCommand({ ...s, seatIndex: s.seatOrder.indexOf(f) }, { ...cmd, faction: f }, ruleset);

test('a delegation, then an embassy: access rises, the host is pleased, gossip arrives', () => {
  let s = game();
  assert.equal(accessLevel(s, 'f0', 'f1'), 0);
  const before = opinionOf(s, ruleset, 'f1', 'f0').total;
  let r = as(s, 'f0', { type: 'openEmbassy', target: 'f1' });
  assert.equal(r.error.code, 'needsDelegation');
  r = as(s, 'f0', { type: 'sendDelegation', target: 'f1' });
  assert.ok(r.ok, r.error?.message);
  s = r.state;
  assert.equal(accessLevel(s, 'f0', 'f1'), 1);
  assert.ok(opinionOf(s, ruleset, 'f1', 'f0').total > before);
  s.factions[0].research.known.push('writing');
  s = as(s, 'f0', { type: 'openEmbassy', target: 'f1' }).state;
  assert.equal(accessLevel(s, 'f0', 'f1'), 2);
  noteGossip(s, ruleset, [{ type: 'techLearned', faction: 'f1', item: 'pottery' }, { type: 'techLearned', faction: 'f2', item: 'pottery' }]);
  const v = view(s, 'f0', ruleset);
  assert.ok(v.diplomacy.gossip.some((g) => g.faction === 'f1'), 'news of the leader you know');
  assert.ok(!v.diplomacy.gossip.some((g) => g.faction === 'f2'), 'none of the one you do not');
  assert.ok(v.intel.f1.researching !== undefined && v.intel.f2.researching === undefined);
  s = as(s, 'f0', { type: 'declareWar', target: 'f1' }).state;
  assert.equal(accessLevel(s, 'f0', 'f1'), 0, 'war sends them home');
});
