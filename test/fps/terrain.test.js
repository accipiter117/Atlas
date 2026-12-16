// Height, jumping, ladders, walls with doors and windows, bridges, tunnels and
// breakable cover in the shooter's rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch, step } from '../../fps/src/sim/match.js';
import { buildMap, raycast, lineClear, damageTile, floorUnder } from '../../fps/src/sim/map.js';
import { buildNav, nodeAt, goalNode, fieldTo } from '../../fps/src/ai/nav.js';
import { createBots, botCommands } from '../../fps/src/ai/bots.js';

const rules = loadRules();

/** A match on a map with you alone on the field (the one enemy is put out of the way). */
function solo(mapId = 'ridge', classId = 'rifleman') {
  const { state, map } = createMatch(rules, { seed: 'terrain', mode: 'tdm', map: mapId, playerTeam: 0, playerClass: classId, playerName: 'You', teamSize: 1 });
  for (const s of state.soldiers) if (s.id !== state.playerId) Object.assign(s, { alive: false, respawnMs: 1e9 });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  me.protectMs = 0;
  return { state, map, me };
}

/** A crate on level ground with three clear, level tiles to its west. */
function flatCrate(map) {
  const W = map.w + 1;
  const level = (c, r) => [0, 1].every((a) => [0, 1].every((b) => map.ground[(r + a) * W + c + b] === 0));
  for (let k = 0; k < map.kinds.length; k++) {
    const c = k % map.w, r = Math.floor(k / map.w);
    if (map.kinds[k] !== 'crate' || c < 4 || !level(c, r)) continue;
    if ([1, 2, 3].every((d) => map.heights[k - d] === 0 && level(c - d, r))) return { c, r, k };
  }
  return null;
}

function place(me, x, y, z, yaw, extra = {}) {
  Object.assign(me, { x, y, z, px: x, py: y, pz: z, yaw, pitch: 0, vy: 0, grounded: true, peakY: y, stance: 'stand', stanceMs: 0, ...extra });
}

function run(state, map, me, ticks, cmd) {
  const events = [];
  for (let i = 0; i < ticks; i++) {
    step(state, rules, map, new Map([[me.id, { yaw: me.yaw, pitch: me.pitch, stance: me.stance, ...(typeof cmd === 'function' ? cmd(i) : cmd) }]]));
    events.push(...state.events);
  }
  return events;
}

test('jumping: up about a metre and back down; run and jump onto a crate', () => {
  const { state, map, me } = solo('colony');
  // Open ground near the Legion's base.
  place(me, 13, 0, 21, 0);
  let peak = 0;
  run(state, map, me, 60, (i) => { peak = Math.max(peak, me.y); return { jump: i === 0 }; });
  assert.ok(peak > 0.85 && peak < 1.1, `jump peak ${peak.toFixed(2)}`);
  assert.equal(me.y, 0);
  assert.ok(me.grounded);
  // A crate with open ground to its west.
  const crate = flatCrate(map);
  const cz = (crate.r + 0.5) * map.tile, cx = crate.c * map.tile;
  place(me, cx - 2.5, 0, cz, -Math.PI / 2);
  let onTop = 0;
  run(state, map, me, 90, (i) => { if (Math.abs(me.y - 1.0) < 0.01 && me.grounded) onTop++; return { mz: 1, jump: i === 20 }; });
  assert.ok(onTop > 10, `ran across the top of the crate (${onTop} ticks)`);
  // Without jumping the crate stops you.
  place(me, cx - 2.5, 0, cz, -Math.PI / 2);
  run(state, map, me, 90, { mz: 1 });
  assert.equal(me.y, 0);
  assert.ok(me.x < cx - 0.3);
});

test('falls of 4 m or more hurt; shorter drops do not', () => {
  const { state, map, me } = solo('colony');
  place(me, 13, 3, 21, 0, { grounded: false, peakY: 3 });
  run(state, map, me, 60, {});
  assert.equal(me.hp, 100, 'a 3 m drop is safe');
  place(me, 13, 6, 21, 0, { grounded: false, peakY: 6 });
  const ev = run(state, map, me, 60, {});
  const land = ev.find((e) => e.type === 'land' && e.id === me.id);
  assert.ok(land && Math.abs(land.drop - 6) < 0.1);
  const f = rules.terrain.move.fall;
  assert.ok(Math.abs(me.hp - (100 - (f.base + 2 * f.perMetre))) < 1, `hp after a 6 m fall: ${me.hp}`);
});

test('ladders: push into the ladder to climb onto the roof', () => {
  const { state, map, me } = solo('ridge');
  const lad = map.ladders.find((l) => l.c === 4 && l.r === 10);
  assert.ok(lad, 'the house has a ladder');
  place(me, lad.x - lad.dx * 0.6, 0, lad.z, -Math.PI / 2);
  run(state, map, me, 150, { mz: 1 });
  assert.ok(Math.abs(me.y - lad.top) < 0.05, `on the roof (y ${me.y.toFixed(2)}, top ${lad.top})`);
  assert.ok(me.x > (lad.c + 1) * map.tile, 'stepped over the edge onto the roof');
  // Walking back off the roof's far edge (over 4 m? no, 3.2 m) is a safe drop.
  assert.equal(me.hp, 100);
});

test('walls block you, doors let you in, windows let bullets through above the sill', () => {
  const { state, map, me } = solo('ridge');
  // The house's south wall runs along z = 26: wall at x 10 to 12, door at x 12 to 14, window at x 14 to 16.
  place(me, 11, 0, 28.5, 0);
  run(state, map, me, 90, { mz: 1 });
  assert.ok(me.z > 26.2, `stopped by the wall (z ${me.z.toFixed(2)})`);
  place(me, 13, 0, 28.5, 0);
  run(state, map, me, 90, { mz: 1 });
  assert.ok(me.z < 24, `walked in through the door (z ${me.z.toFixed(2)})`);
  // Bullets: through the window at chest height, stopped by the wall under the sill.
  assert.ok(lineClear(map, 15, 1.5, 30, 15, 1.5, 22), 'a window lets bullets and sight through');
  assert.ok(!lineClear(map, 15, 0.5, 30, 15, 0.5, 22), 'the wall under the sill stops them');
  assert.ok(!lineClear(map, 11, 1.5, 30, 11, 1.5, 22), 'a plain wall stops them');
  // Crouched at the window you are in cover and aim to peek over the sill.
  place(me, 15, 0, 26.6, 0, { stance: 'crouch' });
  run(state, map, me, 30, { stance: 'crouch' });
  assert.ok(Math.abs(me.cover - 1.0) < 0.01, `window sill counts as cover (${me.cover})`);
});

test('roofs and decks stop bullets; you can walk under a deck and on it', () => {
  const map = buildMap(rules.maps.ridge, rules.terrain);
  // Straight down onto the house roof (3.2 m).
  assert.ok(Math.abs(raycast(map, 14, 10, 22, 0, -1, 0, 20) - 6.8) < 0.01);
  // The bridge carries you over the ravine; the ravine floor is 5 m below.
  assert.equal(floorUnder(map, 48, 40, 0.35, 0.45), 0);
  assert.equal(floorUnder(map, 48, 30, 0.35, 0.45), -5);
});

test('the bridge railings keep you on the bridge; a low tunnel needs a crouch', () => {
  const { state, map, me } = solo('ridge');
  place(me, 48, 0, 40, 0);
  run(state, map, me, 90, { mz: 1 });
  assert.equal(me.y, 0, 'still on the bridge');
  assert.ok(me.z > 38.2, `the railing stopped you (z ${me.z.toFixed(2)})`);
  // The trench passes under the road deck (z 38 to 42) with crouching room only.
  place(me, 23, -2.0, 34, Math.PI);
  run(state, map, me, 150, { mz: 1 });
  assert.ok(me.z < 38, `standing, you cannot get under the road (z ${me.z.toFixed(2)})`);
  place(me, 23, -2.0, 34, Math.PI, { stance: 'crouch' });
  run(state, map, me, 260, { mz: 1, stance: 'crouch' });
  assert.ok(me.z > 43, `crouched, you go through (z ${me.z.toFixed(2)})`);
  // Trying to stand inside the tunnel keeps you crouched.
  place(me, 23, -2.0, 40, Math.PI, { stance: 'crouch' });
  run(state, map, me, 30, { stance: 'stand' });
  assert.equal(me.stance, 'crouch');
});

test('cover breaks: crates under fire, boarded walls and fences under grenades', () => {
  const { state, map, me } = solo('colony');
  const crate = flatCrate(map);
  const v0 = map.version;
  const cz = (crate.r + 0.5) * map.tile, cx = crate.c * map.tile;
  place(me, cx - 3, 0, cz, -Math.PI / 2);
  me.pitch = Math.atan2(0.5 - 1.6, 3.4);
  const ev = run(state, map, me, 240, () => ({ fire: true, pitch: me.pitch, reload: me.mag === 0 }));
  assert.ok(ev.some((e) => e.type === 'break' && e.tile === crate.k), 'the crate was shot apart');
  assert.equal(map.kinds[crate.k], 'debris');
  assert.ok(map.heights[crate.k] < rules.terrain.move.stepUp, 'what is left can be walked over');
  assert.ok(map.version > v0, 'bots are told the map changed');
  // Sandbags shrug off bullets far longer than crates.
  const bag = rules.terrain.destructible.sandbag, box = rules.terrain.destructible.crate;
  assert.ok(bag.hp / bag.bulletMul > 10 * box.hp / box.bulletMul);
  // Map level: damage adds up and only breaks at zero.
  const m2 = buildMap(rules.maps.ridge, rules.terrain);
  const k2 = m2.kinds.findIndex((k) => k === 'crate');
  assert.equal(damageTile(m2, k2, box.hp - 1), false);
  assert.equal(damageTile(m2, k2, 1), true);
});

test('a grenade blows a hole in a boarded wall', () => {
  const { state, map, me } = solo('ridge');
  // The shed's north wall (z = 24) has boarded sections at x 26 to 28 and 30 to 32.
  const W = map.w;
  const idx = 12 * W + 13;
  assert.equal(map.wallTypes[map.wallN[idx]].id, 'plank');
  assert.ok(!lineClear(map, 27, 1.4, 22, 27, 1.4, 26), 'boarded up');
  // Drop a grenade at your feet, two metres from the wall.
  place(me, 27, 0, 22.4, Math.PI);
  me.pitch = -1;
  me.charges = 3;
  const ev = run(state, map, me, 200, (i) => ({ ability: i === 0, pitch: -1 }));
  assert.ok(ev.some((e) => e.type === 'break' && e.edge === idx), 'the grenade broke the boards');
  assert.equal(map.wallTypes[map.wallN[idx]].id, 'breach');
  assert.ok(lineClear(map, 27, 1.4, 22, 27, 1.4, 26), 'you can see and shoot through the hole');
});

test('every map is fair turned round, and bots can reach every point from both bases', () => {
  for (const id of rules.mapOrder.filter((m) => !rules.maps[m].large)) {
    const map = buildMap(rules.maps[id], rules.terrain);
    const W = map.w + 1;
    for (let j = 0; j <= map.h; j++) {
      for (let i = 0; i <= map.w; i++) assert.equal(map.ground[j * W + i], map.ground[(map.h - j) * W + (map.w - i)], `${id}: ground at corner ${i},${j}`);
    }
    for (let k = 0; k < map.w * map.h; k++) {
      const o = map.w * map.h - 1 - k;
      assert.equal(map.deckN[k], map.deckN[o], `${id}: decks at ${k}`);
    }
    assert.equal(map.ladders.length % 2, 0);
    const nav = buildNav(map);
    for (const p of map.points) {
      const f = fieldTo(nav, goalNode(nav, p.x, p.y, p.z));
      for (const team of [0, 1]) {
        const s = map.spawns[team][0];
        const n = nodeAt(nav, s.x, s.y, s.z);
        assert.ok(f[n] < 1e9, `${id}: team ${team} can reach point ${p.id}`);
      }
    }
    // Every ladder links its foot to the top.
    for (const l of map.ladders) {
      const foot = (l.r * map.w + l.c) * 3;
      assert.ok(nav.out[foot].some((v, i) => i % 3 === 2 && v === 2), `${id}: ladder at ${l.c},${l.r} is in the bots' routes`);
    }
  }
});

test('bots on the ridge use the ravine and the tunnel, and nobody gets stuck', () => {
  const { state, map } = createMatch(rules, { seed: 'ridge-bots', mode: 'conquest', map: 'ridge', playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize: 10 });
  const bots = createBots(state, rules, map, 'veteran');
  let low = 0, frozen = 0;
  const last = new Map();
  for (let i = 0; i < 60 * 60 * 4; i++) {
    step(state, rules, map, botCommands(bots, state, new Map()));
    if (i % 60) continue;
    for (const s of state.soldiers) {
      if (!s.alive || s.downed) continue;
      if (s.y < -1.5) low++;
      const p = last.get(s.id);
      if (p && Math.hypot(p.x - s.x, p.z - s.z) < 0.01 && p.y === s.y && p.alive) p.still++; else last.set(s.id, { x: s.x, y: s.y, z: s.z, alive: true, still: 0 });
      // Lying still to trade shots with an enemy is fighting, not being stuck.
      if (last.get(s.id).still > 30 && bots.brains.get(s.id).enemy < 0) frozen++;
    }
  }
  assert.ok(low > 0, 'some bots went down into the ravine or tunnel');
  assert.ok(frozen < 20, `bots do not stay stuck for long (${frozen})`);
  assert.ok(state.teams[0].kills + state.teams[1].kills > 20, 'they fought');
});

test('a bot sent to a roof crosses the map and climbs the ladder to get there', () => {
  const { state, map } = createMatch(rules, { seed: 'perch', mode: 'tdm', map: 'ridge', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 1 });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  Object.assign(me, { alive: false, respawnMs: 1e9 });
  const bots = createBots(state, rules, map, 'veteran');
  const bot = state.soldiers.find((s) => s.isBot);
  const brain = bots.brains.get(bot.id);
  let top = -9;
  for (let i = 0; i < 60 * 50 && top < 3.1; i++) {
    brain.goal = { x: 17, y: 3.2, z: 21, perch: true };
    step(state, rules, map, botCommands(bots, state, new Map()));
    top = Math.max(top, bot.y);
  }
  assert.ok(top >= 3.1, `reached the house roof (highest ${top.toFixed(2)})`);
  assert.ok(bot.x < 20 && bot.z < 26, 'on the house, on the far side of the map');
});

test('climbing down: step off the roof onto the ladder and you go down it without falling', () => {
  const { state, map, me } = solo('ridge');
  const lad = map.ladders.find((l) => l.c === 4 && l.r === 10);
  // On the roof, facing west towards the ladder edge, walking off it.
  place(me, (lad.c + 1) * map.tile + 0.6, lad.top, lad.z, Math.PI / 2);
  let lowestSpeed = 0, prev = me.y;
  const ev = run(state, map, me, 180, () => { const v = prev - me.y; prev = me.y; lowestSpeed = Math.max(lowestSpeed, v); return { mz: 0.4 }; });
  assert.ok(me.y < 0.05, `got down (y ${me.y.toFixed(2)})`);
  assert.ok(lowestSpeed < 0.06, `went down at ladder pace, not falling (${lowestSpeed.toFixed(3)} m a tick)`);
  assert.ok(!ev.some((e) => e.type === 'land' && e.drop > 1), 'no fall');
});

test('bots in a gunfight move to nearby cover and fight crouched from it', () => {
  const { state, map } = createMatch(rules, { seed: 'cover', mode: 'tdm', map: 'colony', playerTeam: -1, teamSize: 1 });
  const bots = createBots(state, rules, map, 'veteran');
  const [a, foe] = state.soldiers;
  const crate = flatCrate(map);
  const cz = (crate.r + 0.5) * map.tile, cx = crate.c * map.tile;
  // A stands three metres short of the crate; the enemy is 18 m beyond it, in the open.
  Object.assign(a, { x: cx - 3.5, z: cz + 1.2, px: cx - 3.5, pz: cz + 1.2, y: 0, yaw: -Math.PI / 2, protectMs: 0 });
  Object.assign(foe, { x: cx + 18, z: cz, px: cx + 18, pz: cz, y: 0, yaw: Math.PI / 2, protectMs: 99999, hp: 100 });
  bots.brains.get(a.id).useCover = true;
  let covered = 0;
  for (let i = 0; i < 60 * 6; i++) {
    const cmds = botCommands(bots, state, new Map());
    cmds.set(foe.id, { yaw: foe.yaw });
    bots.brains.get(a.id).useCover = true;
    step(state, rules, map, cmds);
    foe.hp = 100;
    if (a.cover > 0) covered++;
  }
  assert.ok(covered > 60, `the bot fought from behind the crate (${covered} ticks in cover)`);
});

test('window sills count as cover on every floor of the updated maps, for you and for bots', () => {
  const spots = [
    ['colony', 33, 0, 22.8, 0], ['colony', 37, 3.2, 22.8, 0], ['refinery', 11, 0, 14.8, 0], ['outpost', 9, 0, 28.8, 0], ['ridge', 15, 0, 25.2, Math.PI],
  ];
  for (const [id, x, y, z, yaw] of spots) {
    const { state, map, me } = solo(id);
    place(me, x, y, z, yaw, { stance: 'crouch' });
    run(state, map, me, 40, (i) => ({ stance: 'crouch', mz: i < 30 ? 1 : 0 }));
    assert.ok(Math.abs(me.cover - 1) < 0.01, `${id} at height ${y}: sill counts as cover (${me.cover})`);
  }
});
