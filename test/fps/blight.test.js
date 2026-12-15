// Blight: waves of the blighted against you and a bot squad, the shop between waves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch, step } from '../../fps/src/sim/match.js';
import { createBots, botCommands } from '../../fps/src/ai/bots.js';
import { wallEdgeAhead, setWall } from '../../fps/src/sim/map.js';

const rules = loadRules();
const mode = rules.modes.modes.blight;

function run(seed, ticks) {
  const { state, map } = createMatch(rules, { seed, mode: 'blight', map: 'colony', playerTeam: -1 });
  const bots = createBots(state, rules, map, 'veteran');
  const waves = [];
  for (let i = 0; i < ticks && !state.over; i++) {
    step(state, rules, map, botCommands(bots, state, new Map()));
    for (const e of state.events) if (e.type === 'waveStart') waves.push(e.count);
    for (const s of state.soldiers) assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.hp), 'no NaN');
  }
  return { state, waves };
}

test('blight: a bot squad holds out against growing waves, the run is reproducible, and it ends when the squad falls', () => {
  const a = run(5, 60 * 60 * 6), b = run(5, 60 * 60 * 6);
  assert.equal(a.state.soldiers.filter((s) => s.team === 0).length, mode.squadSize);
  assert.ok(a.waves.length >= 3, `waves came (${a.waves.length})`);
  for (let i = 1; i < a.waves.length; i++) assert.equal(a.waves[i] - a.waves[i - 1], mode.perWave, 'each wave is bigger');
  assert.deepEqual(a.waves, b.waves, 'same seed, same run');
  assert.equal(a.state.blight.wave, b.state.blight.wave);
  assert.ok(a.state.soldiers.filter((s) => s.team === 1 && s.alive).length <= mode.maxAlive);
  assert.ok(a.state.soldiers.some((s) => s.team === 0 && s.cash > mode.startCash), 'kills earn cash');
  // Everyone down: the run is over.
  const { state, map } = createMatch(rules, { seed: 2, mode: 'blight', map: 'colony', playerTeam: -1 });
  for (let i = 0; i < 60 * 17; i++) step(state, rules, map, new Map());
  assert.equal(state.blight.phase, 'wave');
  for (const s of state.soldiers) if (s.team === 0) { s.alive = false; s.deathMs = state.timeMs; }
  step(state, rules, map, new Map());
  assert.ok(state.over, 'overrun');
});

test('blight shop: between waves only, costs cash, and each item does its job', () => {
  const { state, map } = createMatch(rules, { seed: 3, mode: 'blight', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You' });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  for (const s of state.soldiers) if (s.team === 0 && s !== me) s.alive = false;
  const buy = (item, extra = {}) => { const c0 = me.cash; step(state, rules, map, new Map([[me.id, { buy: item, yaw: me.yaw, ...extra }]])); return c0 - me.cash; };
  const items = mode.shop.items;
  me.cash = 5000;
  me.mag = 1; me.reserve = 0;
  assert.equal(buy('ammo'), items.ammo.cost);
  assert.ok(me.mag > 1 && me.reserve > 0, 'ammo refilled');
  assert.equal(buy('health'), 0, 'nothing to heal: not bought');
  me.hp = 40; assert.equal(buy('health'), items.health.cost); assert.equal(me.hp, rules.game.soldier.health);
  assert.equal(buy('upgrade'), items.upgrade.cost); assert.equal(buy('upgrade'), items.upgrade.cost * 2);
  assert.ok(Math.abs(me.dmgMul - (1 + 2 * items.upgrade.damageStep)) < 1e-9);
  assert.equal(buy('lmg'), items.lmg.cost); assert.equal(me.loadout.weapon, 'lmg');
  // Board up the operations block's west door from outside.
  Object.assign(me, { x: 31, z: 23, px: 31, pz: 23, y: 0, yaw: -Math.PI / 2 });
  assert.equal(wallEdgeAhead(map, me.x, me.z, me.yaw, 2.5).type.id, 'doorwin2');
  assert.equal(buy('barricade', { yaw: -Math.PI / 2 }), items.barricade.cost);
  assert.equal(wallEdgeAhead(map, me.x, me.z, me.yaw, 2.5).type.id, 'doorwin2Boarded');
  assert.equal(buy('barricade', { yaw: -Math.PI / 2 }), 0, 'already boarded');
  // A sentry, then the wave: it shoots a blighted one that walks up.
  Object.assign(me, { x: 20, z: 40, px: 20, pz: 40, yaw: Math.PI / 2 });
  assert.equal(buy('sentry', { yaw: Math.PI / 2 }), items.sentry.cost);
  assert.equal(state.sentries.length, 1);
  me.cash = 0;
  assert.equal(buy('ammo'), 0, 'no cash, no sale');
  while (state.blight.phase === 'build') step(state, rules, map, new Map([[me.id, {}]]));
  me.cash = 5000;
  assert.equal(buy('ammo'), 0, 'the shop is shut during a wave');
  let z = null;
  for (let i = 0; i < 600 && !z; i++) { step(state, rules, map, new Map([[me.id, {}]])); z = state.soldiers.find((s) => s.team === 1 && s.alive); }
  const g = state.sentries[0];
  Object.assign(z, { x: g.x + 8, z: g.z, px: g.x + 8, pz: g.z, y: 0 });
  const hp0 = z.hp;
  for (let i = 0; i < 30; i++) { Object.assign(z, { x: g.x + 8, z: g.z }); step(state, rules, map, new Map([[me.id, {}]])); }
  assert.ok(z.hp < hp0 || !z.alive, 'the sentry fired on it');
});

test('blight: a bloater bursts when killed, hurting those near it; the blighted claw down a barricade', () => {
  const { state, map } = createMatch(rules, { seed: 4, mode: 'blight', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You' });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  for (const s of state.soldiers) if (s.team === 0 && s !== me) s.alive = false;
  while (state.blight.phase === 'build') step(state, rules, map, new Map([[me.id, {}]]));
  let z = null;
  for (let i = 0; i < 600 && !z; i++) { step(state, rules, map, new Map([[me.id, {}]])); z = state.soldiers.find((s) => s.team === 1 && s.alive); }
  z.classId = 'bloater';
  Object.assign(me, { x: 30, z: 40, px: 30, pz: 40, y: 0, protectMs: 0 });
  Object.assign(z, { x: 32, z: 40, px: 32, pz: 40, y: 0, hp: 1 });
  const hp0 = me.hp;
  step(state, rules, map, new Map([[me.id, { fire: true, yaw: Math.PI / 2 + Math.PI, pitch: -0.05 }]]));
  for (let i = 0; i < 3 && z.alive; i++) step(state, rules, map, new Map([[me.id, { fire: true, yaw: -Math.PI / 2, pitch: -0.05 }]]));
  assert.ok(!z.alive && z.burst, 'it burst');
  assert.ok(me.hp < hp0 || me.downed || !me.alive, 'the burst hurt you');

  // Barricade: both doors of a corner barracks boarded up from inside; a blighted one outside claws through.
  const s2 = createMatch(rules, { seed: 7, mode: 'blight', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You' });
  const me2 = s2.state.soldiers.find((s) => s.id === s2.state.playerId);
  for (const s of s2.state.soldiers) if (s.team === 0 && s !== me2) s.alive = false;
  me2.cash = 1000;
  const board = (x, z, yaw) => { Object.assign(me2, { x, z, px: x, pz: z, y: 0, yaw }); step(s2.state, rules, s2.map, new Map([[me2.id, { buy: 'barricade', yaw }]])); };
  board(11, 13, -Math.PI / 2);
  board(9, 15, Math.PI);
  assert.equal(wallEdgeAhead(s2.map, 11, 13, -Math.PI / 2, 2.5).type.id, 'doorBoarded');
  assert.equal(wallEdgeAhead(s2.map, 9, 15, Math.PI, 2.5).type.id, 'doorBoarded');
  // (Its windows are bricked up for this test, so the boarded doors are the only ways in.)
  const m2 = s2.map;
  for (let r = 4; r < 8; r++) for (const c of [2, 6]) { const i = r * (m2.w + 1) + c; if (m2.wallTypes[m2.wallW[i]]?.id === 'window') setWall(m2, true, i, 'wall'); }
  for (const r of [4, 8]) for (let c = 2; c < 6; c++) { const i = r * m2.w + c; if (m2.wallTypes[m2.wallN[i]]?.id === 'window') setWall(m2, false, i, 'wall'); }
  Object.assign(me2, { x: 8, z: 11, px: 8, pz: 11 });
  const bots = createBots(s2.state, rules, s2.map, 'veteran');
  s2.state.blight.timerMs = 0;
  let zz = null;
  for (let i = 0; i < 600 && !zz; i++) { step(s2.state, rules, s2.map, new Map([[me2.id, {}]])); zz = s2.state.soldiers.find((s) => s.team === 1 && s.alive); }
  for (const o of s2.state.soldiers) if (o.team === 1 && o !== zz) { o.alive = false; o.deathMs = s2.state.timeMs; }
  s2.state.blight.toSpawn = 0;
  zz.classId = 'shambler';
  Object.assign(zz, { x: 14, z: 13, px: 14, pz: 13, y: 0 });
  let broken = false;
  for (let i = 0; i < 60 * 60 && !broken; i++) {
    const c = botCommands(bots, s2.state, new Map());
    c.set(me2.id, {});
    me2.hp = 100;
    step(s2.state, rules, s2.map, c);
    broken = wallEdgeAhead(s2.map, 11, 13, -Math.PI / 2, 2.5)?.type.id === 'door' || wallEdgeAhead(s2.map, 9, 15, Math.PI, 2.5)?.type.id === 'door';
  }
  assert.ok(broken, 'the barricade was clawed down');
});
