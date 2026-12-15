// Squads (large battles plan, step 1): teams split into squads, spawning on a squad
// mate, squad orders from the leader and bots following them.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch, step, spawnOptions, squadOf } from '../../fps/src/sim/match.js';
import { createBots, botCommands } from '../../fps/src/ai/bots.js';

const rules = loadRules();
const sq = rules.game.squads;

function match(teamSize, mode = 'conquest', map = 'colony', seed = 'squads') {
  return createMatch(rules, { seed, mode, map, playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize });
}

test('each team is split into squads of the set size, in join order, the first member leading', () => {
  const { state } = match(10);
  for (let team = 0; team < 2; team++) {
    const squads = state.squads.filter((q) => q.team === team);
    assert.deepEqual(squads.map((q) => q.members.length), [4, 4, 2]);
    for (const q of squads) {
      assert.equal(q.leader, q.members[0]);
      assert.ok(rules.text[q.nameKey], q.nameKey);
      for (const id of q.members) assert.equal(squadOf(state, state.soldiers.find((s) => s.id === id)), q);
    }
  }
  assert.equal(new Set(state.soldiers.map((s) => s.squad)).size, state.squads.length);
});

/** A squad with one member dead and the rest standing somewhere quiet. */
function deadAndMate() {
  const { state, map } = match(10);
  const squad = state.squads[0];
  const [deadId, mateId] = squad.members;
  const dead = state.soldiers.find((s) => s.id === deadId);
  const mate = state.soldiers.find((s) => s.id === mateId);
  Object.assign(dead, { alive: false, respawnMs: 0 });
  // Everyone else far away on the other side of the map.
  for (const s of state.soldiers) if (s.team === 1) Object.assign(s, { x: 80, z: 70 });
  Object.assign(mate, { x: 20, z: 20, y: 0, lastHurtMs: -1e9, yaw: 0 });
  state.timeMs = 10000;
  return { state, map, dead, mate };
}

test('a dead soldier may deploy beside a squad mate who is safe, and lands close behind them', () => {
  const { state, map, dead, mate } = deadAndMate();
  const opts = spawnOptions(state, rules, dead.team, dead);
  assert.ok(opts.includes(`squad:${mate.id}`), opts.join(','));
  step(state, rules, map, new Map([[dead.id, { deploy: { classId: dead.classId, spawn: `squad:${mate.id}` } }]]));
  assert.ok(dead.alive);
  const d = Math.hypot(dead.x - mate.x, dead.z - mate.z);
  assert.ok(d < sq.behind * 1.4 + 0.1, `landed ${d.toFixed(2)} m away`);
  assert.ok(Number.isFinite(dead.y));
});

test('no squad spawn on a mate who was just hurt or has an enemy close', () => {
  const a = deadAndMate();
  a.mate.lastHurtMs = a.state.timeMs - 500;
  assert.ok(!spawnOptions(a.state, rules, a.dead.team, a.dead).includes(`squad:${a.mate.id}`), 'hurt');
  const b = deadAndMate();
  const foe = b.state.soldiers.find((s) => s.team === 1);
  Object.assign(foe, { x: b.mate.x + sq.enemyRange - 2, z: b.mate.z });
  assert.ok(!spawnOptions(b.state, rules, b.dead.team, b.dead).includes(`squad:${b.mate.id}`), 'enemy close');
  // Someone else's squad is never offered.
  const other = b.state.squads.find((q) => q.team === b.dead.team && q.id !== b.dead.squad);
  for (const id of other.members) assert.ok(!spawnOptions(b.state, rules, b.dead.team, b.dead).includes(`squad:${id}`));
});

test('only the squad leader can give orders, and only for an open point', () => {
  const { state, map } = match(10);
  const squad = state.squads[0];
  const [leader, member] = squad.members;
  step(state, rules, map, new Map([[member, { squadOrder: { point: 'B', type: 'attack' } }]]));
  assert.equal(squad.order, null, 'a member cannot order');
  step(state, rules, map, new Map([[leader, { squadOrder: { point: 'nowhere', type: 'attack' } }]]));
  assert.equal(squad.order, null, 'not a point');
  step(state, rules, map, new Map([[leader, { squadOrder: { point: 'B', type: 'charge' } }]]));
  assert.equal(squad.order, null, 'not an order');
  step(state, rules, map, new Map([[leader, { squadOrder: { point: 'B', type: 'defend' } }]]));
  assert.equal(squad.order.point, 'B');
  assert.equal(squad.order.type, 'defend');
  assert.ok(state.events.some((e) => e.type === 'squadOrder' && e.squad === squad.id));
});

test('bot squads take orders from their leader and mostly follow them; matches replay exactly', () => {
  const run = () => {
    const { state, map } = match(16, 'conquest', 'ridge', 'squad-follow');
    const bots = createBots(state, rules, map, 'veteran');
    let following = 0, ordered = 0;
    for (let i = 0; i < 60 * 90; i++) {
      step(state, rules, map, botCommands(bots, state, new Map()));
      if (i % 60) continue;
      for (const q of state.squads) {
        if (!q.order) continue;
        for (const id of q.members) {
          if (id === q.leader) continue;
          const b = bots.brains.get(id);
          const s = state.soldiers.find((o) => o.id === id);
          if (!b || !s.alive || s.downed || !b.goalPoint) continue;
          ordered++;
          if (b.goalPoint === q.order.point) following++;
        }
      }
    }
    for (const s of state.soldiers) for (const k of ['x', 'y', 'z', 'hp']) assert.ok(Number.isFinite(s[k]), k);
    return { following, ordered, fingerprint: JSON.stringify(state.soldiers.map((s) => [s.x.toFixed(3), s.z.toFixed(3), s.hp.toFixed(2), s.kills])) + JSON.stringify(state.squads.map((q) => q.order)) };
  };
  const a = run(), b = run();
  assert.equal(a.fingerprint, b.fingerprint, 'same seed, same match');
  assert.ok(a.ordered > 0, 'leaders gave orders');
  assert.ok(a.following / a.ordered > 0.5, `followers on their squad's point ${a.following} of ${a.ordered}`);
});
