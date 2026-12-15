// Weather and time of day: who can see whom, torches, flares and muzzle flashes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch, step, view } from '../../fps/src/sim/match.js';
import { createBots, botCommands } from '../../fps/src/ai/bots.js';

const rules = loadRules();

/** You and one enemy facing each other across open ground, 30 m apart. */
function duel(conditions) {
  const { state, map } = createMatch(rules, { seed: 'cond', mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 1, conditions });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const foe = state.soldiers.find((s) => s.team === 1);
  Object.assign(me, { x: 30, y: 0, z: 30, yaw: -Math.PI / 2, loudShotMs: -1e9 });
  Object.assign(foe, { x: 60, y: 0, z: 30, yaw: Math.PI / 2, loudShotMs: -1e9 });
  return { state, map, me, foe };
}

const sight = 55, hear = 12;
const sees = (d, who, other) => view(d.state, rules, d.map, who.id, sight, hear).enemies.some((e) => e.id === other.id && e.seen);

test('by day you are seen at 30 m; at night, in a storm or fog only if lit up', () => {
  const day = duel('day');
  assert.ok(sees(day, day.foe, day.me));
  for (const c of ['night', 'sandstorm', 'fog']) {
    const d = duel(c);
    assert.equal(d.state.conditionId, c);
    assert.ok(!sees(d, d.foe, d.me), `${c}: unlit at 30 m you are hidden`);
  }
  // Night: your torch gives you away; your torch also shows you the enemy in its beam.
  const n = duel('night');
  n.me.torch = true;
  assert.ok(sees(n, n.foe, n.me), 'a torch is seen from afar');
  n.me.torch = false;
  n.foe.x = 55; // 25 m: inside torch range but beyond night sight (55 x 0.4 = 22 m)
  assert.ok(!sees(n, n.me, n.foe));
  n.me.torch = true;
  assert.ok(sees(n, n.me, n.foe), 'your torch shows the enemy in its beam');
  // A muzzle flash gives you away for a moment.
  const f = duel('night');
  f.me.loudShotMs = f.state.timeMs;
  assert.ok(sees(f, f.foe, f.me));
  // A burning flare lights everyone near it.
  const fl = duel('night');
  fl.state.flares.push({ id: 99, team: 1, x: 32, y: 0, z: 30, r: rules.conditions.flare.radius, leftMs: 10000 });
  assert.ok(sees(fl, fl.foe, fl.me), 'standing in flare light you are seen');
});

test('a thrown flare burns for its time; bots only carry flares in the dark; random weather is decided by the seed', () => {
  const d = duel('night');
  d.me.loadout = { ...d.me.loadout, gadget: 'flare' };
  d.me.gadgetCharges = 1;
  d.foe.alive = false; d.foe.respawnMs = 1e9;
  let lit = 0;
  for (let i = 0; i < 60 * 30; i++) {
    step(d.state, rules, d.map, new Map([[d.me.id, { gadget: i === 0, yaw: d.me.yaw }]]));
    if (d.state.flares.length) lit++;
  }
  assert.ok(Math.abs(lit / 60 - rules.conditions.flare.lastMs / 1000) < 1, `burned ${lit / 60} s`);
  const dayMatch = createMatch(rules, { seed: 1, mode: 'conquest', map: 'colony', playerTeam: -1, teamSize: 15, conditions: 'day' });
  assert.ok(dayMatch.state.soldiers.every((s) => s.loadout.gadget !== 'flare'));
  const a = createMatch(rules, { seed: 'w', mode: 'conquest', map: 'colony', playerTeam: -1, conditions: 'random' }).state.conditionId;
  const b = createMatch(rules, { seed: 'w', mode: 'conquest', map: 'colony', playerTeam: -1, conditions: 'random' }).state.conditionId;
  assert.equal(a, b);
  assert.ok(rules.conditions.order.includes(a));
});

test('night matches play out: bots use torches and flares and still fight', () => {
  const { state, map } = createMatch(rules, { seed: 'night', mode: 'conquest', map: 'refinery', playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize: 10, conditions: 'night' });
  const bots = createBots(state, rules, map, 'veteran');
  let torches = 0, flares = 0;
  for (let i = 0; i < 60 * 60 * 3; i++) {
    step(state, rules, map, botCommands(bots, state, new Map()));
    if (i % 600 === 0) torches = Math.max(torches, state.soldiers.filter((s) => s.alive && s.torch).length);
    flares += state.events.filter((e) => e.type === 'flare').length;
  }
  assert.ok(torches > 0, 'some bots carry torches');
  assert.ok(flares > 0, 'flares were thrown');
  assert.ok(state.teams[0].kills + state.teams[1].kills > 15, 'they still found each other');
});
