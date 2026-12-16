// Breakthrough (large battles plan, step 3): sectors fall in order, the attackers' lives,
// locked points, and bots playing it out.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch, step, spawnOptions } from '../../fps/src/sim/match.js';
import { createBots, botCommands } from '../../fps/src/ai/bots.js';

const rules = loadRules();
const mode = rules.modes.modes.breakthrough;

function match(r = rules, seed = 'front', teamSize = 10) {
  return createMatch(r, { seed, mode: 'breakthrough', map: 'ridge', playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize });
}

/** Stand every living attacker on a point (and every defender far away) until it is taken. */
function take(state, map, id) {
  const p = state.points.find((q) => q.id === id);
  const att = state.front.attackers;
  for (let i = 0; i < 60 * 30 && !(p.owner === att) && !state.over; i++) {
    for (const s of state.soldiers) {
      if (!s.alive) continue;
      if (s.team === att) Object.assign(s, { x: p.x, z: p.z, y: p.y ?? 0, px: p.x, pz: p.z });
      else Object.assign(s, { x: 4, z: 4 });
    }
    step(state, rules, map, new Map());
  }
}

test('the defenders start with every point; only the first sector, nearest the attackers, is open', () => {
  const { state, map } = match();
  const att = state.front.attackers, def = 1 - att;
  assert.equal(state.teams[att].tickets, mode.attackerTickets);
  assert.ok(state.points.every((p) => p.owner === def));
  const open = state.points.filter((p) => !p.locked);
  assert.equal(open.length, 1);
  const base = map.spawns[att];
  const bx = base.reduce((a, p) => a + p.x, 0) / base.length, bz = base.reduce((a, p) => a + p.z, 0) / base.length;
  const d = (p) => Math.hypot(p.x - bx, p.z - bz);
  assert.ok(state.points.every((p) => d(open[0]) <= d(p)), 'the open point is the nearest to the attackers');
});

test('taking the sector moves the front on, tops up the attackers and locks what fell; the last sector wins it', () => {
  const { state, map } = match();
  const att = state.front.attackers;
  const order = state.front.sectors.map((s) => s[0]);
  take(state, map, order[0]);
  assert.equal(state.front.sector, 1);
  const fallen = state.points.find((p) => p.id === order[0]);
  assert.ok(fallen.locked && fallen.owner === att, 'fallen point locked with the attackers');
  assert.ok(!state.points.find((p) => p.id === order[1]).locked, 'next sector open');
  assert.equal(state.teams[att].tickets, mode.attackerTickets + mode.sectorBonus);
  // A fallen point is a forward spawn for the attackers.
  const dead = state.soldiers.find((s) => s.team === att);
  assert.ok(spawnOptions(state, rules, att, dead).includes(order[0]));
  take(state, map, order[1]);
  take(state, map, order[2]);
  assert.ok(state.over);
  assert.equal(state.winner, att);
});

test('nobody can take a locked point', () => {
  const { state, map } = match();
  const att = state.front.attackers;
  const locked = state.points.find((p) => p.locked);
  const before = locked.progress;
  for (let i = 0; i < 60 * 20; i++) {
    for (const s of state.soldiers) if (s.alive && s.team === att) Object.assign(s, { x: locked.x, z: locked.z, y: locked.y ?? 0 });
    step(state, rules, map, new Map());
  }
  assert.equal(locked.progress, before);
  assert.notEqual(locked.owner, att);
});

test('only the attackers lose lives; running out of them loses the match', () => {
  const { state, map } = match();
  const att = state.front.attackers;
  const defender = state.soldiers.find((s) => s.team !== att);
  const attacker = state.soldiers.find((s) => s.team === att);
  const t0 = [state.teams[0].tickets, state.teams[1].tickets];
  for (const victim of [defender, attacker]) {
    Object.assign(victim, { hp: 1, downed: true, bleedMs: 0 });
    step(state, rules, map, new Map());
  }
  assert.equal(state.teams[1 - att].tickets, t0[1 - att], 'defenders unlimited');
  assert.equal(state.teams[att].tickets, t0[att] - mode.ticketPerDeath, 'an attacker death costs one');
  state.teams[att].tickets = 0;
  step(state, rules, map, new Map());
  assert.ok(state.over);
  assert.equal(state.winner, 1 - att);
});

test('a map can set its own sectors, two points in one', () => {
  const maps = { ...rules.maps, ridge: { ...rules.maps.ridge, sectors: [['A', 'B'], ['C']] } };
  const { state, map } = match({ ...rules, maps });
  assert.deepEqual(state.points.filter((p) => !p.locked).map((p) => p.id).sort(), ['A', 'B']);
  take(state, map, 'A');
  assert.equal(state.front.sector, 0, 'one of two points is not enough');
  take(state, map, 'B');
  assert.equal(state.front.sector, 1);
});

test('bots play Breakthrough: the attackers push, the battle moves on, and it replays exactly', () => {
  const run = () => {
    const { state, map } = match(rules, 'front-bots', 10);
    const bots = createBots(state, rules, map, 'veteran');
    for (let i = 0; i < 60 * 240 && !state.over; i++) step(state, rules, map, botCommands(bots, state, new Map()));
    for (const s of state.soldiers) for (const k of ['x', 'y', 'z', 'hp']) assert.ok(Number.isFinite(s[k]), k);
    return state;
  };
  const a = run(), b = run();
  const att = a.front.attackers;
  assert.ok(a.front.sector > 0 || a.teams[att].tickets < mode.attackerTickets, 'something happened: a sector fell or attackers were lost');
  assert.ok(a.points.some((p) => !p.locked) || a.over);
  assert.equal(JSON.stringify([a.front, a.teams, a.points]), JSON.stringify([b.front, b.teams, b.points]));
});
