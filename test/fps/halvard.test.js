// Halvard Valley, the first large map (grey box): its layouts per mode, deep water and bridges,
// the battle area and its countdown, Breakthrough on a big map, and the route work that keeps
// bots quick on it (patched links, packed searches, coarse routes).

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch, step, allowedArea, spawnOptions } from '../../fps/src/sim/match.js';
import { buildMap, blocked, circleBlocked, inDeepWater, damageTile, damageWall, wallSolid, wallCover, raycast } from '../../fps/src/sim/map.js';
import { buildNav, patchNav, fieldTo, goalNode, nodeAt } from '../../fps/src/ai/nav.js';
import { createBots, botCommands } from '../../fps/src/ai/bots.js';

const rules = loadRules();
const data = rules.maps.halvard;
const setup = (mode, extra = {}) => ({ seed: 21, mode, map: 'halvard', playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize: 10, ...extra });

test('Halvard is listed, large, named, and offers Conquest and Breakthrough for up to 32 a side', () => {
  assert.ok(rules.mapOrder.includes('halvard'));
  assert.equal(data.large, true);
  assert.equal(data.maxTeamSize, 32);
  assert.deepEqual(data.modes, ['conquest', 'breakthrough']);
  assert.ok(rules.text[data.nameKey]);
  const map = buildMap(data, rules.terrain, 'conquest');
  assert.equal(map.width, 1000); assert.equal(map.depth, 700);
  // Dressing: signs and sensor pylons along the fence, the dam, landing pads at the spaceport.
  const kinds = new Set(map.decor.map((d) => d.kind));
  for (const k of ['sign', 'mineSign', 'pylon', 'dam']) assert.ok(kinds.has(k), `decor has ${k}`);
  assert.ok(map.kinds.filter((k) => k === 'pad').length > 100);
  // The dam's crest stands above the reservoir and the river, and point C is on it.
  const c = map.points.find((p) => p.id === 'C');
  assert.ok(c.y > 2.5, `C on the crest (${c.y})`);
});

test('each mode has its own points, bases and battle area, all on open ground and reachable by both sides', () => {
  for (const mode of ['conquest', 'breakthrough']) {
    const map = buildMap(data, rules.terrain, mode);
    assert.equal(map.points.length, mode === 'conquest' ? 7 : 9);
    assert.ok(map.spawns[0].length >= 12 && map.spawns[1].length >= 12);
    const nav = buildNav(map);
    for (const team of [0, 1]) for (const s of map.spawns[team]) assert.ok(!circleBlocked(map, s.x, s.z, 0.35), `${mode} spawn ${team} at ${s.x},${s.z} is clear`);
    for (const p of map.points) {
      const f = fieldTo(nav, goalNode(nav, p.x, p.y, p.z));
      for (const team of [0, 1]) {
        const s = map.spawns[team][0];
        assert.ok(f[nodeAt(nav, s.x, s.y, s.z)] < 1e9, `${mode}: team ${team} can reach ${p.id}`);
      }
    }
    for (const team of [0, 1]) for (const s of map.spawns[team]) assert.ok(s.x >= 0 && s.x <= map.width);
  }
  const bt = buildMap(data, rules.terrain, 'breakthrough');
  assert.equal(bt.sectors.length, 4);
  assert.deepEqual(bt.sectors[2], ['C', 'X1', 'X2']);
  // Breakthrough's bases lie outside the fence (in the opened band); Conquest's inside it.
  assert.ok(bt.spawns[0].every((s) => s.x < data.fence[0]) && bt.spawns[1].every((s) => s.x > data.fence[2]));
  const cq = buildMap(data, rules.terrain, 'conquest');
  assert.ok(cq.spawns[0].every((s) => s.x > data.fence[0] && s.x < data.fence[2]));
});

test('small Conquest (16 a side and under) uses the central strip: the three crossings and forward outposts', () => {
  const small = buildMap(data, rules.terrain, 'conquest', 16), full = buildMap(data, rules.terrain, 'conquest', 24);
  assert.deepEqual(small.points.map((p) => p.id), ['C', 'D', 'E']);
  assert.equal(full.points.length, 7);
  const b = small.bounds;
  assert.ok(b[2] - b[0] < 400 && b[0] > data.fence[0] && b[2] < data.fence[2], 'a narrower area inside the fence');
  const nav = buildNav(small);
  for (const team of [0, 1]) {
    for (const s of small.spawns[team]) {
      assert.ok(s.x > b[0] && s.x < b[2] && s.z > b[1] && s.z < b[3], 'bases inside the area');
      assert.ok(!circleBlocked(small, s.x, s.z, 0.35));
    }
    const s = small.spawns[team][0];
    for (const p of small.points) assert.ok(fieldTo(nav, goalNode(nav, p.x, p.y, p.z))[nodeAt(nav, s.x, s.y, s.z)] < 1e9, `team ${team} reaches ${p.id}`);
  }
  // Each side's outpost is as far from the middle point as the other's.
  const d = small.points.find((p) => p.id === 'D');
  const dist = (t) => Math.hypot(small.spawns[t].reduce((a, s) => a + s.x, 0) / small.spawns[t].length - d.x, small.spawns[t].reduce((a, s) => a + s.z, 0) / small.spawns[t].length - d.z);
  assert.ok(Math.abs(dist(0) - dist(1)) < 1);
  const { state } = createMatch(rules, setup('conquest', { teamSize: 10 }));
  assert.equal(state.points.length, 3);
});

test('deep water stops you walking in, bridges carry you over it, and falling in drowns you', () => {
  const map = buildMap(data, rules.terrain, 'conquest');
  const tm = rules.terrain.move;
  let wet = -1;
  for (let k = 0; k < map.w * map.h; k++) if (map.water[k] && !map.deckN[k]) { wet = k; break; }
  assert.ok(wet >= 0, 'the river has open water');
  const x = (wet % map.w + 0.5) * map.tile, z = (Math.floor(wet / map.w) + 0.5) * map.tile;
  assert.ok(blocked(map, x, z, 0.35, map.base[wet], 1.8, tm.stepUp), 'you cannot wade in');
  // Nor step off a high bank or quay into it (a bot once walked off the dam's shore).
  for (const feet of [1, 3, map.waterLevel + map.waterClear - 0.1]) assert.ok(blocked(map, x, z, 0.35, feet, 1.8, tm.stepUp), `closed with feet at ${feet}`);
  assert.ok(inDeepWater(map, x, z, map.base[wet]));
  // Point D sits on the main road bridge over the river.
  const d = map.points.find((p) => p.id === 'D');
  const k = Math.floor(d.z / map.tile) * map.w + Math.floor(d.x / map.tile);
  assert.ok(map.water[k] && map.deckN[k], 'the bridge spans the water');
  assert.ok(!blocked(map, d.x, d.z, 0.35, d.y, 1.8, tm.stepUp), 'the bridge deck is open to walk on');
  assert.ok(!inDeepWater(map, d.x, d.z, d.y));
  // The routes never stand in the river.
  const nav = buildNav(map);
  assert.ok(Number.isNaN(nav.y[wet * 3]));
  // Dropped into the river: drowned at once.
  const { state, map: m } = createMatch(rules, setup('conquest'));
  const s = state.soldiers[3];
  Object.assign(s, { x, z, px: x, pz: z, y: m.base[wet], vy: 0, grounded: true });
  step(state, rules, m, new Map());
  assert.equal(s.alive, false);
  assert.ok(state.events.some((e) => e.type === 'drown' && e.id === s.id));
});

test('outside the battle area a countdown runs, then you die; coming back in clears it', () => {
  const { state, map } = createMatch(rules, setup('conquest', { teamSize: 24 }));
  const s = state.soldiers.find((o) => o.team === 0);
  const area = allowedArea(state, map, 0);
  assert.deepEqual(area, data.fence);
  // Out past the northern fence, on the valley side away from both bases.
  const put = () => Object.assign(s, { x: 500, z: 60, px: 500, pz: 60, vy: 0 });
  put();
  step(state, rules, map, new Map());
  assert.ok(s.oobMs > 0 && s.alive);
  assert.ok(state.events.some((e) => e.type === 'oob' && e.id === s.id));
  const ticks = Math.ceil(rules.game.outOfBounds.graceMs / state.dt);
  for (let i = 0; i < ticks && s.alive; i++) { put(); step(state, rules, map, new Map()); }
  assert.equal(s.alive, false, 'out too long');
  // Coming back in clears the countdown.
  const t = state.soldiers.find((o) => o.team === 0 && o.alive);
  Object.assign(t, { x: 500, z: 60, px: 500, pz: 60 });
  step(state, rules, map, new Map());
  assert.ok(t.oobMs > 0);
  Object.assign(t, { x: 500, z: 350, px: 500, pz: 350 });
  step(state, rules, map, new Map());
  assert.equal(t.oobMs, 0);
});

test('Breakthrough on Halvard: defenders start at the first sector, each side keeps to its side of the front, tickets scale with team size', () => {
  const { state, map } = createMatch(rules, setup('breakthrough', { teamSize: 32 }));
  const att = state.front.attackers;
  assert.equal(att, 0);
  assert.equal(state.front.attackFromWest, true);
  assert.equal(state.teams[att].tickets, Math.floor(rules.modes.modes.breakthrough.attackerTickets * 32 / 15));
  const first = state.points.filter((p) => state.front.sectors[0].includes(p.id));
  for (const s of state.soldiers.filter((o) => o.team !== att)) {
    assert.ok(first.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < p.r + 5), `defender ${s.id} starts at the first sector`);
  }
  // Sector 1's area runs from the attackers' base to 420 m; defenders may stand anywhere east of 0.
  const a0 = allowedArea(state, map, 0), a1 = allowedArea(state, map, 1);
  assert.equal(a0[0], 0); assert.equal(a0[2], 420);
  assert.equal(a1[0], 0); assert.equal(a1[2], 1000);
  // Defenders deploy at sectors 1 and 2, not at the rear ones; attackers only at their base yet.
  const opts = spawnOptions(state, rules, 1);
  assert.ok(opts.includes('A') && opts.includes('W1') && !opts.includes('F') && !opts.includes('C'));
  assert.deepEqual(spawnOptions(state, rules, 0).filter((o) => o !== 'base' && !o.startsWith('squad:')), []);
  // Take sector 1: the area moves east, and the defenders' rear limit moves with it.
  for (const p of first) { p.owner = att; p.progress = -1; p.contested = false; }
  step(state, rules, map, new Map());
  assert.equal(state.front.sector, 1);
  assert.equal(allowedArea(state, map, 0)[2], 620);
  assert.equal(allowedArea(state, map, 1)[0], 160);
  assert.equal(state.teams[att].tickets, Math.floor(150 * 32 / 15) + Math.floor(40 * 32 / 15));
});

test('patched routes match a full rebuild after cover breaks', () => {
  for (const [id, mode] of [['colony', 'tdm'], ['halvard', 'conquest']]) {
    const map = buildMap(rules.maps[id], rules.terrain, mode);
    const nav = buildNav(map);
    let broke = 0;
    for (let k = 0; k < map.w * map.h && broke < 5; k++) if (map.hp[k] > 0) { damageTile(map, k, 1e9); broke++; }
    assert.ok(broke > 0);
    assert.ok(patchNav(nav), `${id}: patched`);
    const full = buildNav(map);
    for (let a = 0; a < full.y.length; a++) {
      assert.ok(Object.is(full.y[a], nav.y[a]) || full.y[a] === nav.y[a], `${id}: node ${a}`);
      assert.equal(nav.out[a].join(), full.out[a].join(), `${id}: links of ${a}`);
    }
    const g = goalNode(full, map.points[0].x, map.points[0].y, map.points[0].z);
    assert.deepEqual(Array.from(fieldTo(nav, g)), Array.from(fieldTo(full, g)), `${id}: same routes`);
  }
  // A broken wall too (Broken ridge has breakable walls; patches near ladders fall back to a rebuild).
  const map = buildMap(rules.maps.ridge, rules.terrain);
  let nav = buildNav(map), tested = 0;
  for (let i = 0; i < map.wallHpN.length && tested < 4; i++) {
    if (!(map.wallHpN[i] > 0)) continue;
    damageWall(map, false, i, 1e9);
    if (!patchNav(nav)) { nav = buildNav(map); continue; }
    tested++;
    const full = buildNav(map);
    for (let a = 0; a < full.y.length; a++) assert.equal(nav.out[a].join(), full.out[a].join());
  }
  assert.ok(tested > 0);
});

test('a short search stays short, and compact routes agree with full ones', () => {
  const map = buildMap(data, rules.terrain, 'conquest');
  const nav = buildNav(map);
  const p = map.points[3];
  const g = goalNode(nav, p.x, p.y, p.z);
  const full = fieldTo(nav, g), small = fieldTo(nav, g, Infinity, Float32Array), near = fieldTo(nav, g, 20);
  let reached = 0;
  for (let i = 0; i < full.length; i++) {
    if (full[i] < 1e9) assert.ok(Math.abs(small[i] - full[i]) < 1e-3 * Math.max(1, full[i]));
    if (near[i] < 1e9) { reached++; assert.ok(near[i] <= 20 && Math.abs(near[i] - full[i]) < 1e-9); }
  }
  assert.ok(reached > 10 && reached < 2000, `the short search reached ${reached} places`);
});

test('bots fight a Halvard Breakthrough: no NaN, nobody inside walls or water, replays exactly', () => {
  const run = () => {
    const { state, map } = createMatch(rules, setup('breakthrough', { teamSize: 15, seed: 5 }));
    const bots = createBots(state, rules, map, 'veteran');
    for (let i = 0; i < 60 * 60 && !state.over; i++) step(state, rules, map, botCommands(bots, state, new Map()));
    return { state, map };
  };
  const { state, map } = run();
  const moved = state.soldiers.filter((s) => s.alive && s.team === 0 && s.x > 120).length;
  assert.ok(moved > 0, 'attackers have left their base');
  for (const s of state.soldiers) {
    for (const k of ['x', 'y', 'z', 'hp']) assert.ok(Number.isFinite(s[k]), `${k} is ${s[k]}`);
    if (s.alive && !s.downed) {
      assert.ok(!blocked(map, s.x, s.z, rules.game.soldier.radius - 0.01, s.y, rules.game.soldier.stances[s.stance].height, rules.terrain.move.stepUp), `soldier ${s.id} stands clear`);
      assert.ok(!inDeepWater(map, s.x, s.z, s.y));
    }
  }
  const again = run().state;
  assert.equal(JSON.stringify(again.soldiers.map((s) => [s.x, s.z, s.hp])), JSON.stringify(state.soldiers.map((s) => [s.x, s.z, s.hp])));
});

test('narrow doors and windows: a door you fit through only in its middle, windows with wall either side', () => {
  const ty = rules.terrain.walls;
  // A 1.4 m door: a soldier (0.35 m round) fits in its middle, not at the edge's end.
  assert.ok(!wallSolid(ty.houseDoor, 0.45, 1.8, -0.35, 0.35));
  assert.ok(wallSolid(ty.houseDoor, 0.45, 1.8, 1.0, 1.7));
  // A 1.8 m window: sight through its middle at chest height, solid beside it and below the sill.
  assert.ok(!wallSolid(ty.houseWindow, 1.5, 1.5, 0.5, 0.5));
  assert.ok(wallSolid(ty.houseWindow, 1.5, 1.5, 1.2, 1.2));
  assert.ok(wallSolid(ty.houseWindow, 0.5, 0.5, 0, 0));
  // Crouched at a window: the sill is cover; beside it, the full wall (too tall to peek over).
  assert.equal(wallCover(ty.houseWindow, 0, 0, 0), 1.0);
  assert.equal(wallCover(ty.houseWindow, 0, 0, 1.5), 3.2);
  // Old full-width walls are unchanged.
  assert.ok(!wallSolid(ty.door, 0.45, 1.8, 0.9, 0.9));
  // On Halvard: walking out of a building through its door works, through the wall beside it does not,
  // and a shot through a window's middle goes out while one beside it hits the wall.
  const map = buildMap(data, rules.terrain, 'conquest', 32);
  const t = map.tile;
  let found = null;
  for (let r = 0; r <= map.h && !found; r++) for (let c = 0; c < map.w && !found; c++) {
    const wi = map.wallN[r * map.w + c];
    if (wi && map.wallTypes[wi].id === 'houseDoor') found = { c, r };
  }
  assert.ok(found, 'a house door on the map');
  const x = (found.c + 0.5) * t, z = found.r * t, feet = map.base[found.r * map.w + found.c];
  const stand = (px) => blocked(map, px, z, 0.35, feet, 1.8, rules.terrain.move.stepUp);
  assert.ok(!stand(x), 'standing in the doorway');
  assert.ok(stand(x + 1.3), 'standing in the wall beside it');
  let win = null;
  for (let r = 0; r <= map.h && !win; r++) for (let c = 0; c < map.w && !win; c++) {
    const wi = map.wallN[r * map.w + c];
    if (wi && map.wallTypes[wi].id === 'houseWindow') win = { c, r };
  }
  const wx = (win.c + 0.5) * t, wz = win.r * t, wy = map.base[Math.min(map.h - 1, win.r) * map.w + win.c] + 1.5;
  assert.ok(raycast(map, wx, wy, wz - 1, 0, 0, 1, 2) >= 2 - 1e-6, 'through the window');
  assert.ok(raycast(map, wx + 1.4, wy, wz - 1, 0, 0, 1, 2) < 1.5, 'into the wall beside it');
});
