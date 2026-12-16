// Squads, in every mode: teams split into squads of at least four, the player leading their
// own, spawning on a squad mate, orders from the leader, and members moving with their leader.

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

test('each team is split into squads of at least four (none left short), in join order, the first member leading', () => {
  const sizes = (n) => match(n).state.squads.filter((q) => q.team === 0).map((q) => q.members.length);
  assert.deepEqual(sizes(5), [5]);
  assert.deepEqual(sizes(15), [5, 5, 5]);
  assert.deepEqual(sizes(24), [4, 4, 4, 4, 4, 4]);
  assert.ok(sizes(32).every((n) => n >= sq.size) && sizes(32).reduce((a, n) => a + n, 0) === 32);
  const { state } = match(10);
  for (let team = 0; team < 2; team++) {
    const squads = state.squads.filter((q) => q.team === team);
    assert.deepEqual(squads.map((q) => q.members.length), [5, 5]);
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

test('you lead your own squad in every mode with squads; V-style orders send them, follow calls them back', () => {
  for (const mode of ['conquest', 'tdm', 'sd', 'vip', 'breakthrough', 'blight']) {
    const { state } = createMatch(rules, { seed: 3, mode, map: mode === 'blight' ? 'colony' : 'ridge', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 10 });
    const me = state.soldiers.find((s) => s.id === state.playerId);
    const squad = squadOf(state, me);
    assert.ok(squad, `${mode}: you have a squad`);
    assert.equal(squad.leader, me.id, `${mode}: you lead it`);
    assert.ok(squad.members.length >= sq.size, `${mode}: at least ${sq.size} strong`);
  }
  const { state, map } = createMatch(rules, { seed: 3, mode: 'conquest', map: 'ridge', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 10 });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const squad = squadOf(state, me);
  step(state, rules, map, new Map([[me.id, { squadOrder: { point: 'B', type: 'attack' } }]]));
  assert.equal(squad.order.point, 'B');
  step(state, rules, map, new Map([[me.id, { squadOrder: { type: 'follow' } }]]));
  assert.equal(squad.order, null, 'back to following you');
  assert.ok(state.events.some((e) => e.type === 'squadOrder' && e.order === 'follow'));
});

/** How far each living member is from their living leader, sampled through a bots-only match. */
function cohesion(mode, map, teamSize, seed) {
  const { state, map: m } = createMatch(rules, { seed, mode, map, playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize });
  const bots = createBots(state, rules, m, 'veteran');
  const near = [], others = [];
  for (let i = 0; i < 60 * 90 && !state.over; i++) {
    step(state, rules, m, botCommands(bots, state, new Map()));
    if (i < 60 * 20 || i % 60) continue;
    for (const q of state.squads) {
      const lead = state.soldiers.find((o) => o.id === q.leader);
      if (!lead.alive || lead.downed) continue;
      for (const s of state.soldiers) {
        if (s.id === lead.id || !s.alive || s.downed || s.team !== q.team) continue;
        (q.members.includes(s.id) ? near : others).push(Math.hypot(s.x - lead.x, s.z - lead.z));
      }
    }
    for (const s of state.soldiers) for (const k of ['x', 'y', 'z', 'hp']) assert.ok(Number.isFinite(s[k]), k);
  }
  const median = (a) => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)];
  return { mine: median(near), rest: median(others), fingerprint: JSON.stringify(state.soldiers.map((s) => [s.x.toFixed(3), s.z.toFixed(3), s.hp.toFixed(2)])) };
}

test('bot squads move with their leader (within about 12 m, closer than the rest of the team), in points and deathmatch modes; replays exactly', () => {
  for (const [mode, map] of [['conquest', 'ridge'], ['tdm', 'colony']]) {
    const a = cohesion(mode, map, 12, 'squad-follow');
    assert.ok(a.mine < 12 && a.mine < a.rest, `${mode}: squad mates a median ${a.mine.toFixed(1)} m from their leader, the rest of the team ${a.rest.toFixed(1)} m`);
    if (mode === 'conquest') assert.equal(cohesion(mode, map, 12, 'squad-follow').fingerprint, a.fingerprint, 'same seed, same match');
  }
});
