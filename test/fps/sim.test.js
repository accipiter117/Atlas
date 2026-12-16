// Frontier Strike (fps/): the shooter's rules and bots, played headless.

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch, step, rayCylinder, view, spawnOptions, weaponOf, eyeOf, heightOf, validLoadout, armed, attachOptions, aimMs } from '../../fps/src/sim/match.js';
import { buildMap, raycast, lineClear, circleBlocked, blocked } from '../../fps/src/sim/map.js';
import { createBots, botCommands, throwPitch } from '../../fps/src/ai/bots.js';

const rules = loadRules();

function play(seed, mode, ticks, playerTeam = -1, mapId = 'colony') {
  const { state, map } = createMatch(rules, { seed, mode, map: mapId, playerTeam, playerClass: 'rifleman', playerName: 'You' });
  const bots = createBots(state, rules, map, 'veteran');
  const log = [];
  for (let i = 0; i < ticks && !state.over; i++) {
    const cmds = botCommands(bots, state, new Map());
    log.push(cmds);
    step(state, rules, map, cmds);
  }
  return { state, map, log };
}

function fingerprint(state) {
  return JSON.stringify({ t: state.tick, teams: state.teams, s: state.soldiers.map((s) => [s.x.toFixed(4), s.z.toFixed(4), s.hp.toFixed(3), s.kills, s.deaths]), p: state.points });
}

test('every map is fair: the east half is the west half turned round', () => {
  assert.ok(rules.mapOrder.length >= 3);
  // Large maps are fair by distances, not by mirroring (test/fps/halvard.test.js).
  for (const id of rules.mapOrder.filter((m) => !rules.maps[m].large)) {
    const map = buildMap(rules.maps[id], rules.terrain);
    for (let r = 0; r < map.h; r++) {
      for (let c = 0; c < map.w; c++) {
        assert.equal(map.heights[r * map.w + c], map.heights[(map.h - 1 - r) * map.w + (map.w - 1 - c)], `${id} ${c},${r}`);
      }
    }
    assert.equal(map.spawns[0].length, map.spawns[1].length);
    const [a, b, c] = map.points;
    assert.equal(a.x + c.x, map.width); assert.equal(a.z + c.z, map.depth);
    assert.equal(b.x * 2, map.width); assert.equal(b.z * 2, map.depth);
    for (const p of map.points) assert.ok(!circleBlocked(map, p.x, p.z, 0.35), `${id} point ${p.id} stands on open ground`);
    assert.ok(rules.text[rules.maps[id].nameKey], `${id} has a name`);
  }
});

test('every map can be crossed: each spawn reaches every point', () => {
  for (const id of rules.mapOrder.filter((m) => !rules.maps[m].large)) {
    const map = buildMap(rules.maps[id], rules.terrain);
    const t = map.tile, seen = new Uint8Array(map.w * map.h);
    const start = map.spawns[0][0];
    const queue = [Math.floor(start.z / t) * map.w + Math.floor(start.x / t)];
    seen[queue[0]] = 1;
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i], c = k % map.w, r = (k - c) / map.w;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, nk = nr * map.w + nc;
        if (nc < 0 || nr < 0 || nc >= map.w || nr >= map.h || seen[nk] || map.heights[nk] >= 0.5) continue;
        seen[nk] = 1; queue.push(nk);
      }
    }
    const reach = (x, z) => seen[Math.floor(z / t) * map.w + Math.floor(x / t)] === 1;
    for (const p of map.points) assert.ok(reach(p.x, p.z), `${id}: point ${p.id}`);
    for (const s of map.spawns[1]) assert.ok(reach(s.x, s.z), `${id}: the other spawn`);
  }
});

test('a match replays exactly from its seed and command log', () => {
  const first = play(11, 'conquest', 1500);
  const { state, map } = createMatch(rules, { seed: 11, mode: 'conquest', playerTeam: -1, playerClass: 'rifleman', playerName: 'You' });
  for (const cmds of first.log) step(state, rules, map, cmds);
  assert.equal(fingerprint(state), fingerprint(first.state));
  assert.equal(fingerprint(play(11, 'conquest', 1500).state), fingerprint(first.state));
  assert.notEqual(fingerprint(play(12, 'conquest', 1500).state), fingerprint(first.state));
});

test('no NaN and values stay in range through a bot match', () => {
  const { state, map } = play(5, 'conquest', 3000);
  for (const s of state.soldiers) {
    for (const k of ['x', 'z', 'hp', 'yaw', 'pitch', 'mag', 'reserve', 'bloom']) assert.ok(Number.isFinite(s[k]), `${k} is ${s[k]}`);
    assert.ok(s.hp >= 0 && s.hp <= rules.game.soldier.health);
    assert.ok(s.mag >= 0 && s.reserve >= 0);
    if (s.alive) assert.ok(!blocked(map, s.x, s.z, rules.game.soldier.radius - 0.01, s.y, rules.game.soldier.stances[s.stance].height, rules.terrain.move.stepUp), `nobody stands inside a wall (${s.x.toFixed(2)}, ${s.y.toFixed(2)}, ${s.z.toFixed(2)})`);
    assert.ok(Number.isFinite(s.y) && s.y > -20 && s.y < 30, 'height in range');
  }
  for (const p of state.points) assert.ok(p.progress >= -1 && p.progress <= 1);
  for (const t of state.teams) assert.ok(t.tickets >= 0 && t.tickets <= rules.modes.modes.conquest.tickets);
});

test('bot matches finish in both modes, on every map', () => {
  for (const id of rules.mapOrder.filter((m) => !rules.maps[m].practice && !rules.maps[m].large)) {
    for (const mode of id === 'colony' ? ['conquest', 'tdm'] : ['conquest']) {
      const { state } = play(2, mode, 60 * 60 * 15, -1, id);
      assert.ok(state.over, `${id} ${mode} ended`);
      const kills = state.teams[0].kills + state.teams[1].kills;
      assert.ok(kills > 20, `${id} ${mode}: bots fought (${kills} kills)`);
      assert.ok(state.points.length === 0 || state.points.some((p) => p.owner >= 0), `${id}: points change hands`);
    }
  }
});

test('bullets stop at walls and hit soldiers; crates hide crouching soldiers', () => {
  const map = buildMap(rules.maps.colony, rules.terrain);
  // Shooting straight down onto the ground stops at the ground.
  assert.ok(Math.abs(raycast(map, 10, 1.6, 19, 0, -1, 0, 100) - 1.6) < 1e-6);
  // A ray along the map's edge stops at the edge.
  assert.ok(raycast(map, 1, 1.6, 1, -1, 0, 0, 100) <= 1.001);
  // Cylinder hits: straight on, over the head and below the feet.
  assert.ok(Math.abs(rayCylinder(0, 1, 0, 1, 0, 0, 5, 0, 0.4, 1.8).t - 4.6) < 1e-6);
  assert.equal(rayCylinder(0, 2.5, 0, 1, 0, 0, 5, 0, 0.4, 1.8), null);
  assert.equal(rayCylinder(0, 1, 0, 0, 0, 1, 5, 0, 0.4, 1.8), null);
  // Find a crate with open ground either side along x.
  let crate = null;
  for (let r = 0; r < map.h && !crate; r++) {
    for (let c = 2; c < map.w - 2; c++) {
      const k = r * map.w + c;
      if (map.kinds[k] === 'crate' && [-2, -1, 1, 2].every((o) => map.heights[k + o] === 0 && level(map, c + o, r)) && level(map, c, r)) { crate = { c, r }; break; }
    }
  }
  assert.ok(crate, 'the map has a free-standing crate');
  const z = (crate.r + 0.5) * map.tile, x0 = (crate.c - 1.5) * map.tile, x1 = (crate.c + 2.5) * map.tile;
  const st = rules.game.soldier.stances;
  assert.ok(lineClear(map, x0, st.stand.eye, z, x1, st.stand.eye, z), 'standing soldiers see over a crate');
  assert.ok(!lineClear(map, x0, st.crouch.eye, z, x1, st.crouch.eye * 0.75, z), 'a crate hides crouching soldiers');
});

test('standing on a point captures it, and an engineer counts double', () => {
  const { state, map } = createMatch(rules, { seed: 3, mode: 'conquest', playerTeam: 0, playerClass: 'engineer', playerName: 'You', teamSize: 1 });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const enemy = state.soldiers.find((s) => s.team === 1);
  enemy.alive = false; enemy.respawnMs = 1e9;
  const a = state.points.find((p) => p.id === 'A');
  me.x = a.x; me.z = a.z;
  const mode = rules.modes.modes.conquest;
  const ticks = Math.ceil(mode.captureMs / 2 / state.dt) + 2;
  for (let i = 0; i < ticks; i++) step(state, rules, map, new Map([[me.id, {}]]));
  assert.equal(a.owner, 0);
  assert.equal(me.caps, 1);
  assert.ok(spawnOptions(state, rules, 0).includes('A'));
});

test('a soldier killed loses a ticket and respawns where asked', () => {
  const { state, map } = createMatch(rules, { seed: 4, mode: 'conquest', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 1 });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const enemy = state.soldiers.find((s) => s.team === 1);
  // Put the enemy right in front of us and fire until it falls.
  // Both on the open road through the middle of the west half, eight metres apart.
  me.x = 10; me.z = 19; enemy.x = 18; enemy.z = 19; me.protectMs = 0; enemy.protectMs = 0;
  assert.ok(lineClear(map, 10, 1.6, 19, 18, 1.2, 19));
  const before = state.teams[1].tickets;
  // Body shots put the enemy down wounded (the kill counts); the ticket goes when they die.
  for (let i = 0; i < 600 && !enemy.downed; i++) step(state, rules, map, new Map([[me.id, { fire: true, yaw: -Math.PI / 2, pitch: -0.12 }]]));
  assert.equal(enemy.downed, true);
  assert.equal(me.kills, 1);
  assert.equal(state.teams[1].tickets, before);
  for (let i = 0; i < 600 && enemy.alive; i++) step(state, rules, map, new Map([[me.id, { fire: true, yaw: -Math.PI / 2, pitch: -0.17 }]]));
  assert.equal(enemy.alive, false, 'a downed soldier is finished by another hit');
  assert.equal(me.kills, 1, 'finishing does not count twice');
  assert.equal(state.teams[1].tickets, before - 1);
  for (let i = 0; i < rules.game.soldier.respawnMs / state.dt + 2; i++) step(state, rules, map, new Map([[enemy.id, { deploy: { classId: 'medic', spawn: 'base' } }]]));
  assert.equal(enemy.alive, true);
  assert.equal(enemy.classId, 'medic');
  assert.ok(rules.factions.sides.coalition.classes.medic.includes(enemy.unit));
});

test('bots only see what is in their line of sight', () => {
  const { state, map } = createMatch(rules, { seed: 6, mode: 'tdm', playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize: 1 });
  const [a, b] = state.soldiers;
  a.x = 20; a.z = 21; b.x = 30; b.z = 21;
  assert.ok(view(state, rules, map, a.id, 90, 0).enemies.some((e) => e.id === b.id && e.seen));
  b.x = 300; b.z = 300;
  assert.equal(view(state, rules, map, a.id, 90, 0).enemies.length, 0);
});

test('every class, weapon, unit and text key the data names exists', () => {
  for (const [id, c] of Object.entries(rules.classes.classes)) {
    assert.ok(rules.classes.weapons[c.weapon], `${id} weapon`);
    if (c.ability) assert.ok(rules.classes.abilities[c.ability], `${id} ability`);
    // The blighted (Blight mode) are drawn by their own code and are not on the class menu.
    if (c.zombie) { assert.ok(rules.text[c.nameKey], c.nameKey); continue; }
    for (const key of [c.nameKey, c.blurbKey]) assert.ok(rules.text[key], key);
    for (const side of Object.values(rules.factions.sides)) assert.ok(side.classes[id]?.length, `${id} has sprites`);
  }
  for (const w of Object.values(rules.classes.weapons)) assert.ok(rules.text[w.nameKey], w.nameKey);
  for (const m of Object.values(rules.modes.modes)) assert.ok(rules.text[m.nameKey] && rules.text[m.blurbKey]);
  for (const s of Object.values(rules.factions.sides)) assert.ok(rules.text[s.nameKey]);
});

/** One bot facing a player who stands still in the open; returns the average time to kill in seconds. */
function duel(difficulty, cls, dist, seeds = 12) {
  let total = 0, n = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const { state, map } = createMatch(rules, { seed, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 1, botDamageMul: rules.bots.difficulty[difficulty].damageMul });
    const me = state.soldiers.find((s) => s.id === state.playerId), bot = state.soldiers.find((s) => s.team === 1);
    bot.classId = cls; bot.unit = null;
    const w = rules.classes.weapons[rules.classes.classes[cls].weapon];
    bot.mag = w.mag; bot.reserve = w.reserve;
    me.x = 6; me.z = 19; bot.x = 6 + dist; bot.z = 19; me.protectMs = 0; bot.protectMs = 0;
    const bots = createBots(state, rules, map, difficulty);
    bots.brains.get(bot.id).yaw = -Math.PI / 2;
    const up = () => me.alive && !me.downed;
    for (let i = 0; i < 900 && up(); i++) { const c = botCommands(bots, state, new Map()); c.set(me.id, {}); step(state, rules, map, c); }
    total += up() ? 15 : state.timeMs / 1000; n++;
  }
  return total / n;
}

test('bots are beatable: even a still, exposed player is not cut down instantly', () => {
  // A player fires back in about half a second and kills in 0.4 s, so these leave room to win.
  assert.ok(duel('recruit', 'rifleman', 10) > 2.4, 'recruit rifleman at 10 m');
  assert.ok(duel('veteran', 'rifleman', 10) > 1.7, 'veteran rifleman at 10 m');
  assert.ok(duel('elite', 'rifleman', 10) > 1.2, 'elite rifleman at 10 m');
  assert.ok(duel('recruit', 'engineer', 6) > 2.4, 'recruit shotgun at 6 m');
});

test('the difficulty damage handicap only applies to bots shooting the human player', () => {
  const { state, map } = createMatch(rules, { seed: 8, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 2, botDamageMul: 0.5 });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const ally = state.soldiers.find((s) => s.team === 0 && s.isBot);
  const [e1] = state.soldiers.filter((s) => s.team === 1);
  for (const s of state.soldiers) { s.protectMs = 0; s.x = 2 + s.id * 0.01; s.z = 30; }
  // Enemy bot fires one shot at the player, then one at the bot ally, from the same spot.
  me.x = 10; me.z = 19; ally.x = 10; ally.z = 23; e1.x = 16; e1.z = 19;
  step(state, rules, map, new Map([[e1.id, { fire: true, yaw: Math.PI / 2, pitch: -0.1, ads: true }]]));
  const meLost = 100 - me.hp;
  e1.x = 16; e1.z = 23; e1.fireMs = 0;
  for (let i = 0; i < 10; i++) step(state, rules, map, new Map([[e1.id, { fire: i === 9, yaw: Math.PI / 2, pitch: -0.1, ads: true }]]));
  const allyLost = 100 - ally.hp;
  assert.ok(meLost > 0 && allyLost > 0, `both hit (${meLost}, ${allyLost})`);
  assert.ok(Math.abs(meLost * 2 - allyLost) < 1e-6 || Math.abs(meLost - allyLost * 0.5) < 1e-6, `player takes half (${meLost} vs ${allyLost})`);
});

/** Is a tile's ground level at height 0 (no hill or crater)? */
function level(map, c, r) {
  const W = map.w + 1;
  return [0, 1].every((a) => [0, 1].every((b) => map.ground[(r + a) * W + c + b] === 0));
}

function crateScene() {
  const { state, map } = createMatch(rules, { seed: 9, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 1 });
  let crate = null;
  for (let r = 0; r < map.h && !crate; r++) for (let c = 6; c < map.w - 3; c++) {
    const k = r * map.w + c;
    if (map.kinds[k] === 'crate' && [-3, -2, -1, 0, 1, 2].every((o) => (o === 0 || map.heights[k + o] === 0) && level(map, c + o, r))) { crate = { c, r }; break; }
  }
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const foe = state.soldiers.find((s) => s.team === 1);
  const z = (crate.r + 0.5) * map.tile;
  me.x = (crate.c - 0.5) * map.tile + 0.3; me.z = z; me.protectMs = 0; foe.protectMs = 0;
  foe.x = (crate.c + 2.5) * map.tile; foe.z = z; foe.stance = 'crouch';
  return { state, map, me, foe, crate };
}

test('peeking: crouched behind a crate you are hidden, aiming raises you over it', () => {
  const { state, map, me, foe } = crateScene();
  const look = { yaw: -Math.PI / 2, pitch: 0, stance: 'crouch' };
  for (let i = 0; i < 30; i++) step(state, rules, map, new Map([[me.id, look], [foe.id, { stance: 'crouch' }]]));
  assert.ok(me.cover >= 0.5, `in cover (${me.cover})`);
  assert.equal(me.peek, false);
  const hidden = heightOf(rules, me);
  assert.ok(hidden <= me.cover + 0.15, 'only the top of the head shows');
  step(state, rules, map, new Map([[me.id, { ...look, ads: true }]]));
  assert.equal(me.peek, true);
  assert.ok(heightOf(rules, me) > hidden + 0.3, 'head and shoulders show when peeking');
  assert.ok(eyeOf(rules, me) > me.cover + 0.2, 'the eye line clears the cover');
  // Aiming over the crate at a soldier beyond it is clear when peeking, blocked when not.
  assert.ok(lineClear(map, me.x, eyeOf(rules, me), me.z, foe.x, 1.0, foe.z));
  assert.ok(!lineClear(map, me.x, rules.game.soldier.stances.crouch.eye, me.z, foe.x, 0.5, foe.z));
});

test('a pistol for every class: switching keeps each weapon\'s ammunition and takes a moment', () => {
  const { state, map, me } = crateScene();
  for (const c of Object.values(rules.classes.classes)) if (!c.zombie) assert.ok(rules.classes.weapons[c.secondary], 'every class has a sidearm');
  me.mag = 7;
  step(state, rules, map, new Map([[me.id, { slot: 1 }]]));
  assert.equal(weaponOf(rules, me), rules.classes.weapons.pistol);
  assert.equal(me.mag, rules.classes.weapons.pistol.mag);
  assert.ok(me.switchMs > 0);
  step(state, rules, map, new Map([[me.id, { slot: 1, fire: true }]]));
  assert.equal(me.mag, rules.classes.weapons.pistol.mag, 'no shot while swapping');
  for (let i = 0; i < 40; i++) step(state, rules, map, new Map([[me.id, { slot: 1 }]]));
  step(state, rules, map, new Map([[me.id, { slot: 1, fire: true }]]));
  assert.equal(me.mag, rules.classes.weapons.pistol.mag - 1, 'fires after the swap');
  step(state, rules, map, new Map([[me.id, { slot: 0 }]]));
  assert.equal(me.mag, 7, 'the rifle kept its magazine');
});

test('hits carry where the bullet struck and its direction (for blood on the ground and walls)', () => {
  const { state, map, me, foe } = crateScene();
  foe.x = me.x + 6; foe.z = me.z - 5; foe.stance = 'stand';
  const yaw = Math.atan2(-(foe.x - me.x), -(foe.z - me.z));
  let hit = null;
  for (let i = 0; i < 300 && !hit; i++) {
    step(state, rules, map, new Map([[me.id, { yaw, pitch: -0.08, fire: true }]]));
    hit = state.events.find((e) => e.type === 'hit' && e.id === foe.id);
  }
  assert.ok(hit && hit.at, 'a hit with an impact point');
  for (const k of ['x', 'y', 'z', 'dx', 'dy', 'dz']) assert.ok(Number.isFinite(hit.at[k]));
  assert.ok(Math.abs(Math.hypot(hit.at.dx, hit.at.dy, hit.at.dz) - 1) < 1e-6);
});

test('downed soldiers bleed out unless a medic revives them', () => {
  const { state, map } = createMatch(rules, { seed: 12, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'medic', playerName: 'You', teamSize: 2 });
  const medic = state.soldiers.find((s) => s.id === state.playerId);
  const ally = state.soldiers.find((s) => s.team === 0 && s !== medic);
  for (const s of state.soldiers) { s.protectMs = 0; }
  const down = (s) => Object.assign(s, { downed: true, bleedMs: rules.loadouts.downed.bleedMs, hp: 0 });
  down(ally);
  ally.x = 10; ally.z = 19; medic.x = 11; medic.z = 19;
  const ticks = Math.ceil(rules.loadouts.downed.reviveMs / state.dt) + 2;
  for (let i = 0; i < ticks; i++) step(state, rules, map, new Map([[medic.id, { revive: true }], [ally.id, {}]]));
  assert.equal(ally.downed, false, 'revived');
  assert.equal(ally.hp, rules.loadouts.downed.reviveHp);
  assert.equal(medic.revives, 1);
  // Left alone, a downed soldier dies when the bleed-out runs out.
  down(ally); medic.x = 30;
  const before = state.teams[0].tickets;
  for (let i = 0; i < rules.loadouts.downed.bleedMs / state.dt + 5; i++) step(state, rules, map, new Map());
  assert.equal(ally.alive, false);
  assert.equal(state.teams[0].tickets, before - (rules.modes.modes.tdm.ticketPerDeath ?? 0));
});

test('loadouts: invalid choices fall back to the class default; every option deploys', () => {
  const lo = validLoadout(rules, 'gunner', { weapon: 'bolt', sidearm: 'mpistol', gadget: 'ping', perks: ['ghost', 'spotter'] });
  const def = rules.loadouts.classes.gunner.default;
  assert.deepEqual(lo, { weapon: def.weapon, sidearm: 'mpistol', gadget: def.gadget, perks: ['ghost', def.perks[1]], attach: {} });
  for (const [classId, opt] of Object.entries(rules.loadouts.classes)) {
    assert.ok(rules.classes.classes[classId], classId);
    for (const w of [...opt.weapons, ...opt.sidearms]) { assert.ok(rules.classes.weapons[w], w); assert.ok(rules.text[rules.classes.weapons[w].nameKey], w); }
    for (const g of opt.gadgets) { assert.ok(rules.loadouts.gadgets[g], g); assert.ok(rules.text[rules.loadouts.gadgets[g].nameKey], g); }
    for (const p of [...opt.perks, ...rules.loadouts.generalPerks]) { assert.ok(rules.loadouts.perks[p], p); assert.ok(rules.text[rules.loadouts.perks[p].nameKey] && rules.text[rules.loadouts.perks[p].blurbKey], p); }
    for (const side of Object.values(rules.factions.sides)) assert.ok(side.classes[classId]?.length, `${classId} sprites`);
  }
  // Every weapon and gadget can be deployed and used for a while without errors.
  for (const [classId, opt] of Object.entries(rules.loadouts.classes)) {
    for (const weapon of opt.weapons) for (const gadget of opt.gadgets) {
      const { state, map } = createMatch(rules, { seed: 3, mode: 'conquest', map: 'colony', playerTeam: 0, playerClass: classId, playerName: 'You', teamSize: 1, playerLoadout: { weapon, gadget, sidearm: opt.sidearms.at(-1), perks: [rules.loadouts.generalPerks[1], opt.perks.at(-1)] } });
      const me = state.soldiers.find((s) => s.id === state.playerId);
      assert.equal(me.loadout.weapon, weapon);
      for (let i = 0; i < 240; i++) step(state, rules, map, new Map([[me.id, { fire: i % 3 === 0, gadget: i === 10, ability: i === 20, slot: i > 120 ? 1 : 0, yaw: -Math.PI / 2 }]]));
      for (const k of ['x', 'z', 'hp', 'mag', 'reserve']) assert.ok(Number.isFinite(me[k]), `${classId} ${weapon} ${gadget} ${k}`);
    }
  }
});

test('gadgets: smoke blocks sight, a rally beacon is a place to deploy, sandbags make cover', () => {
  const { state, map } = createMatch(rules, { seed: 5, mode: 'conquest', map: 'colony', playerTeam: 0, playerClass: 'officer', playerName: 'You', teamSize: 1, playerLoadout: { gadget: 'smoke' } });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const foe = state.soldiers.find((s) => s.team === 1);
  me.x = 10; me.z = 21; foe.x = 26; foe.z = 21;
  assert.ok(view(state, rules, map, me.id, 90, 0).enemies.some((e) => e.seen));
  state.smokes.push({ id: 999, x: 18, y: 1.2, z: 21, r: 5, leftMs: 5000 });
  assert.ok(!view(state, rules, map, me.id, 90, 0).enemies.some((e) => e.seen), 'smoke hides the enemy');
  state.smokes = [];
  step(state, rules, map, new Map([[me.id, { ability: true }]]));
  assert.equal(state.beacons.length, 1);
  assert.ok(spawnOptions(state, rules, 0).some((o) => o.startsWith('rally:')));
  // An engineer's sandbags raise the tile ahead to low cover; bots' paths learn about it.
  const eng = createMatch(rules, { seed: 6, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'engineer', playerName: 'You', teamSize: 1, playerLoadout: { gadget: 'sandbags' } });
  const e = eng.state.soldiers.find((s) => s.id === eng.state.playerId);
  e.x = 11; e.z = 21; e.yaw = -Math.PI / 2;
  const v0 = eng.map.version;
  step(eng.state, rules, eng.map, new Map([[e.id, { gadget: true, yaw: -Math.PI / 2 }]]));
  assert.equal(eng.state.builds.length, 1);
  assert.ok(eng.map.version > v0);
  const b = eng.state.builds[0];
  assert.equal(eng.map.heights[b.r * eng.map.w + b.c], rules.loadouts.gadgets.sandbags.height);
});

test('attachments: each fits its slot and weapons, changes the numbers, and bad picks are dropped', () => {
  const at = rules.loadouts.attachments;
  const kinds = new Set(Object.values(rules.classes.weapons).map((w) => w.model.kind));
  for (const [id, it] of Object.entries(at.items)) {
    assert.ok(at.slots.includes(it.slot), `${id} slot`);
    assert.ok(it.fits.length && it.fits.every((k) => kinds.has(k)), `${id} fits`);
    assert.ok(rules.text[`attach.${id}`] && rules.text[`attach.${id}.blurb`], `${id} text`);
  }
  for (const slot of at.slots) assert.ok(rules.text[at.slotNames[slot]], slot);
  const rifle = rules.classes.weapons.rifle;
  const ext = armed(rules, 'rifle', { mag: 'extendedMag', barrel: 'suppressor', optic: 'prism' });
  assert.equal(ext.mag, Math.round(rifle.mag * 1.5));
  assert.ok(ext.reloadMs > rifle.reloadMs && ext.silent && ext.adsZoom === 3 && ext.model.sight === 'prism' && ext.model.muzzle === 'suppressor');
  assert.equal(armed(rules, 'rifle', { mag: 'extendedMag', barrel: 'suppressor', optic: 'prism' }), ext, 'the same kit is made once');
  assert.equal(armed(rules, 'rifle', {}), rifle);
  assert.ok(!attachOptions(rules, 'smg').optic.includes('longScope'));
  const lo = validLoadout(rules, 'medic', { weapon: 'smg', attach: { smg: { optic: 'longScope', mag: 'drumMag', under: 'nonsense' }, bolt: { optic: 'reflex' } } });
  assert.deepEqual(lo.attach, { smg: { mag: 'drumMag' } });
  // Every attachment deploys and fires on every weapon it fits.
  for (const [classId, opt] of Object.entries(rules.loadouts.classes)) {
    for (const weapon of opt.weapons) {
      const opts = attachOptions(rules, weapon);
      const attach = Object.fromEntries(Object.entries(opts).filter(([, l]) => l.length).map(([slot, l]) => [slot, l.at(-1)]));
      const { state, map } = createMatch(rules, { seed: 4, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: classId, playerName: 'You', teamSize: 1, playerLoadout: { weapon, attach: { [weapon]: attach } } });
      const me = state.soldiers.find((s) => s.id === state.playerId);
      assert.equal(me.mag, weaponOf(rules, me).mag);
      for (let i = 0; i < 120; i++) step(state, rules, map, new Map([[me.id, { fire: true, ads: i > 30, stance: i > 60 ? 'prone' : 'stand', yaw: 0 }]]));
      for (const k of ['x', 'z', 'mag', 'reserve', 'bloom']) assert.ok(Number.isFinite(me[k]), `${weapon} ${k}`);
    }
  }
});

test('a bipod steadies a braced gunner; a grip steadies a moving one', () => {
  const lmg = rules.classes.weapons.lmg;
  assert.ok(armed(rules, 'lmg', { under: 'bipod' }).braceMul < 1);
  assert.ok(armed(rules, 'lmg', { under: 'vgrip' }).spread.move < lmg.spread.move);
});

/** A wounded player with a medic bot nearby; only the medic thinks. */
function medicScene(enemyX) {
  const { state, map } = createMatch(rules, { seed: 8, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 3 });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const medic = state.soldiers.find((s) => s.team === 0 && s.classId === 'medic');
  medic.loadout = validLoadout(rules, 'medic', { gadget: 'smoke' });
  medic.gadgetCharges = 2;
  Object.assign(me, { x: 10, z: 21, px: 10, pz: 21, downed: true, downAtMs: -1e9, bleedMs: 10000, hp: 0 });
  Object.assign(medic, { x: 22, z: 21, px: 22, pz: 21, protectMs: 0 });
  const foes = state.soldiers.filter((s) => s.team === 1);
  foes.forEach((f, i) => Object.assign(f, { x: enemyX ?? 88, z: enemyX ? 21 : 70 + i * 2, px: enemyX ?? 88, pz: 21, yaw: Math.PI / 2 }));
  const bots = createBots(state, rules, map, 'veteran');
  const seen = [];
  for (let i = 0; i < 60 * 9 && me.downed; i++) {
    const cmds = botCommands(bots, state, new Map());
    step(state, rules, map, new Map([[medic.id, cmds.get(medic.id)]]));
    seen.push(...state.events.map((e) => e.type));
  }
  return { state, me, medic, seen };
}

test('medic bots go straight to a wounded ally, say they are coming, and revive them', () => {
  const { me, seen } = medicScene(null);
  assert.ok(seen.includes('medicComing'));
  assert.ok(!me.downed && me.alive, 'revived');
  assert.ok(!seen.includes('throw'), 'no smoke when nobody is shooting');
});

test('in a gunfight a medic bot smokes the wounded ally first, then revives', () => {
  const { me, seen } = medicScene(40);
  const thrown = seen.indexOf('smoke'), revived = seen.indexOf('revive');
  assert.ok(thrown >= 0, 'smoke thrown');
  assert.ok(revived > thrown && !me.downed, 'revived after the smoke');
});

test('the medic\'s smoke throw lands near where it aimed', () => {
  for (const d of [3, 8, 14]) {
    const { state, map } = createMatch(rules, { seed: 2, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'medic', playerName: 'You', teamSize: 1, playerLoadout: { gadget: 'smoke' } });
    const me = state.soldiers.find((s) => s.id === state.playerId);
    Object.assign(me, { x: 30, z: 21, px: 30, pz: 21 });
    const yaw = Math.PI / 2; // facing west, along open ground
    const pitch = throwPitch(rules, d, eyeOf(rules, me));
    for (let i = 0; i < 150 && !state.smokes.length; i++) step(state, rules, map, new Map([[me.id, { yaw, pitch, gadget: i === 0 }]]));
    assert.equal(state.smokes.length, 1, `${d} m`);
    const got = Math.hypot(state.smokes[0].x - me.x, state.smokes[0].z - me.z);
    assert.ok(Math.abs(got - d) < 1.5, `aimed ${d} m, smoke at ${got.toFixed(1)} m`);
  }
});

test('where a bullet lands: head and torso hit 10% harder than before, legs at full damage', () => {
  const so = rules.game.soldier;
  assert.equal(so.headMul, 1.98);
  assert.equal(so.torsoMul, 1.1);
  const shootAt = (pitchTo) => {
    const { state, map } = createMatch(rules, { seed: 3, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'marksman', playerName: 'You', teamSize: 1, playerLoadout: { weapon: 'dmr' } });
    const me = state.soldiers.find((s) => s.id === state.playerId);
    const foe = state.soldiers.find((s) => s.team === 1);
    Object.assign(me, { x: 10, z: 21, px: 10, pz: 21, protectMs: 0, stance: 'stand' });
    Object.assign(foe, { x: 18, z: 21, px: 18, pz: 21, protectMs: 0, stance: 'stand', hp: 500 });
    const eye = eyeOf(rules, me);
    const yaw = Math.atan2(-(foe.x - me.x), -(foe.z - me.z));
    const pitch = Math.atan2(pitchTo - eye, Math.hypot(foe.x - me.x, foe.z - me.z));
    step(state, rules, map, new Map([[me.id, { yaw, pitch, ads: true }]]));
    step(state, rules, map, new Map([[me.id, { yaw, pitch, ads: true, fire: true }]]));
    return 500 - foe.hp;
  };
  const base = rules.classes.weapons.dmr.damage;
  assert.ok(shootAt(1.7) >= rules.game.soldier.health, 'head (a large calibre round puts someone down in one)');
  assert.ok(Math.abs(shootAt(1.2) - base * 1.1) < 1e-6, 'torso');
  assert.ok(Math.abs(shootAt(0.5) - base) < 1e-6, 'legs');
});

/** Fire one shot from weapon at a standing enemy d metres away, aimed at height aimY; returns the damage done. */
function oneShot(classId, weapon, d, aimY, hp = 1000) {
  const { state, map } = createMatch(rules, { seed: 3, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: classId, playerName: 'You', teamSize: 1, playerLoadout: { weapon } });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const foe = state.soldiers.find((s) => s.team === 1);
  Object.assign(me, { x: 10, z: 21, px: 10, pz: 21, protectMs: 0, stance: 'stand' });
  Object.assign(foe, { x: 10 + d, z: 21, px: 10 + d, pz: 21, protectMs: 0, stance: 'stand', hp });
  const yaw = Math.atan2(-(foe.x - me.x), -(foe.z - me.z));
  const pitch = Math.atan2(aimY - eyeOf(rules, me), d);
  // Raise the sight fully first (aiming takes a moment), then fire.
  // Holding breath, as a careful shot would.
  for (let i = 0; i < 40; i++) step(state, rules, map, new Map([[me.id, { yaw, pitch, ads: true, breath: true }]]));
  step(state, rules, map, new Map([[me.id, { yaw, pitch, ads: true, breath: true, fire: true }]]));
  return { dealt: hp - Math.max(0, foe.hp), foe };
}

test('headshots by calibre: small rounds take 3, medium 2, large 1, at any range', () => {
  const health = rules.game.soldier.health;
  const need = { small: 3, medium: 2, large: 1 };
  for (const [id, w] of Object.entries(rules.classes.weapons)) {
    if (!w.calibre) continue;
    const n = need[w.calibre];
    const per = health / n + 0.01;
    assert.ok(per * n >= health && per * (n - 1) < health, `${id}: ${n} head hits`);
  }
  for (const [classId, weapon, d] of [['rifleman', 'rifle', 8], ['rifleman', 'rifle', 60], ['medic', 'smg', 8], ['marksman', 'bolt', 80]]) {
    const { dealt } = oneShot(classId, weapon, d, 1.7);
    const n = need[rules.classes.weapons[weapon].calibre];
    assert.ok(Math.abs(dealt - (health / n + 0.01)) < 1e-6, `${weapon} at ${d} m: ${dealt}`);
  }
});

test('shotguns: a torso or head hit up close is one shot; damage rises as you close in; legs are not a one shot kill', () => {
  const health = rules.game.soldier.health;
  for (const [classId, weapon] of [['engineer', 'shotgun'], ['medic', 'cshotgun']]) {
    const px = rules.classes.weapons[weapon].proximity;
    const torso = oneShot(classId, weapon, px.killRange - 1, 1.2, health);
    assert.ok(torso.foe.downed || !torso.foe.alive, `${weapon}: torso up close puts them down`);
    const head = oneShot(classId, weapon, 2, 1.7, health);
    assert.ok(!head.foe.alive, `${weapon}: head up close kills`);
    const near = oneShot(classId, weapon, (px.killRange + px.boostRange) / 2, 1.2).dealt;
    const far = oneShot(classId, weapon, px.boostRange + 3, 1.2).dealt;
    assert.ok(near > far && far > 0, `${weapon}: nearer hits harder (${near.toFixed(1)} against ${far.toFixed(1)})`);
  }
});

test('search and destroy: rounds are won by planting, defusing or wiping out, sides swap, first to four wins', () => {
  // How rounds end varies from match to match, so up to three matches are played until two
  // different endings have been seen (each match is still checked in full).
  const seen = new Set();
  for (const seed of [1, 2, 3]) {
    sdMatch(seed, seen);
    if (seen.size >= 2) break;
  }
  assert.ok(seen.size >= 2, `rounds ended in more than one way (${[...seen]})`);
});

function sdMatch(seed, seen) {
  const { state, map } = createMatch(rules, { seed, mode: 'sd', map: 'outpost', playerTeam: -1, teamSize: 6 });
  const bots = createBots(state, rules, map, 'veteran');
  const attackers = [];
  let lastRound = 0;
  for (let i = 0; i < 60 * 60 * 25 && !state.over; i++) {
    step(state, rules, map, botCommands(bots, state, new Map()));
    for (const e of state.events) if (e.type === 'roundEnd') seen.add(e.why);
    if (state.round.n !== lastRound) { lastRound = state.round.n; attackers.push(state.round.attackers); }
    // Nobody comes back mid-round.
    if (state.round.phase === 'live' && !state.events.some((e) => e.type === 'roundStart')) for (const e of state.events) assert.ok(e.type !== 'spawn', 'no respawns during a round');
  }
  assert.ok(state.over, 'the match finished');
  assert.equal(Math.max(...state.roundWins), rules.modes.modes.sd.roundsToWin);
  for (let i = 1; i < attackers.length; i++) assert.notEqual(attackers[i], attackers[i - 1], 'sides swap every round');
  for (const s of state.soldiers) assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y));
}

test('firing range: targets at the marked distances stand still, drop when shot and stand up again', () => {
  const { state, map } = createMatch(rules, { seed: 1, mode: 'range', map: 'colony', playerTeam: 0, playerClass: 'marksman', playerName: 'You' });
  assert.equal(state.mapId, 'range');
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const targets = state.soldiers.filter((s) => s.dummy);
  const mode = rules.modes.modes.range;
  assert.equal(targets.length, mode.targets.length * mode.targetLanes.length);
  const bots = createBots(state, rules, map, 'veteran');
  const near = targets.find((s) => s.name === '10 m');
  const aim = { yaw: Math.atan2(-(near.x - me.x), -(near.z - me.z)), pitch: Math.atan2(near.y + 1.2 - (me.y + 1.6), Math.hypot(near.x - me.x, near.z - me.z)) };
  let down = false, back = false;
  for (let i = 0; i < 60 * 6; i++) {
    const cmds = botCommands(bots, state, new Map());
    assert.equal(cmds.size, 0, 'targets do nothing');
    cmds.set(me.id, { ...aim, fire: !down && i % 12 < 6, ads: true, reload: me.mag === 0 });
    step(state, rules, map, cmds);
    if (!near.alive) down = true;
    if (down && near.alive) back = true;
    assert.ok(!near.downed, 'targets never lie wounded');
  }
  assert.ok(down && back, 'the target fell and stood up again');
  assert.ok(Math.abs(near.x - near.anchor.x) < 1e-6, 'back on its mark');
  // A new kit is handed over on the spot.
  const x0 = me.x;
  step(state, rules, map, new Map([[me.id, { redeploy: { classId: 'gunner', loadout: null } }]]));
  assert.equal(me.classId, 'gunner');
  assert.equal(me.x, x0);
});

test('VIP escort: one marked VIP a round on the escorting side; rounds end on extraction or the VIP going down', () => {
  const { state, map } = createMatch(rules, { seed: 7, mode: 'vip', map: 'ridge', playerTeam: -1, teamSize: 6 });
  const bots = createBots(state, rules, map, 'veteran');
  const why = new Set();
  for (let i = 0; i < 60 * 60 * 20 && !state.over; i++) {
    const r = state.round;
    if (r.phase === 'live') {
      const vips = state.soldiers.filter((s) => s.vip);
      assert.equal(vips.length, 1, 'exactly one VIP');
      assert.equal(vips[0].team, r.attackers, 'the VIP is on the escorting side');
      assert.equal(r.sites.length, 1, 'one extraction ring');
    }
    step(state, rules, map, botCommands(bots, state, new Map()));
    for (const e of state.events) if (e.type === 'roundEnd') why.add(e.why);
  }
  assert.ok(state.over);
  assert.equal(Math.max(...state.roundWins), rules.modes.modes.vip.roundsToWin);
  assert.ok([...why].every((w) => ['extracted', 'vipDown', 'time', 'wiped'].includes(w)));
});

test('sights: aimed spread comes in over the aim time; every optic has its look, reticle and zoom steps', () => {
  const { state, map } = createMatch(rules, { seed: 2, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'marksman', playerName: 'You', teamSize: 1, playerLoadout: { weapon: 'dmr', attach: { dmr: { optic: 'varScope' } } } });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const w = weaponOf(rules, me);
  const ms = aimMs(rules, w);
  assert.ok(ms > (w.adsMs ?? rules.game.soldier.adsMs), 'a big scope is slower to raise');
  const ticks = Math.ceil(ms / state.dt);
  let last = -1;
  for (let i = 0; i < ticks; i++) {
    step(state, rules, map, new Map([[me.id, { ads: true, yaw: 0 }]]));
    assert.ok(me.aimK > last && me.aimK <= 1 && Number.isFinite(me.aimK));
    last = me.aimK;
  }
  assert.equal(me.aimK, 1);
  step(state, rules, map, new Map([[me.id, { ads: false, yaw: 0 }]]));
  assert.ok(me.aimK < 1);
  const reflex = armed(rules, 'rifle', { optic: 'reflex' }), holo = armed(rules, 'rifle', { optic: 'holo' });
  assert.ok(aimMs(rules, reflex) < aimMs(rules, holo), 'a red dot is quicker to raise than a holographic sight');
  assert.ok(reflex.adsZoom < holo.adsZoom && holo.spread.move < reflex.spread.move, 'the holo zooms more and steadies you on the move');
  const op = rules.loadouts.optics;
  for (const [id, it] of Object.entries(rules.loadouts.attachments.items)) {
    if (it.slot !== 'optic') continue;
    const look = op.sights[it.look.sight];
    assert.ok(look, `${id} has a look`);
    assert.ok(op.reticles[look.reticle], `${id} reticle`);
    assert.ok(look.porthole || look.window, `${id} is seen through a window or an eyepiece`);
    if (look.steps) assert.equal(look.steps[0], it.mods.zoom, `${id} starts on its first zoom step`);
    if (look.picture) assert.ok(op.pictures[look.picture], `${id} picture`);
  }
  for (const [id, wp] of Object.entries(rules.classes.weapons)) if (wp.model.reticle) assert.ok(op.reticles[wp.model.reticle], `${id} reticle`);
});

test('conquest: you cannot spawn at a point you hold while an enemy is close to it', () => {
  const { state } = createMatch(rules, { seed: 3, mode: 'conquest', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 2 });
  const p = state.points[0];
  p.owner = 0; p.contested = false;
  for (const s of state.soldiers) Object.assign(s, { x: 5, z: 40 });
  assert.ok(spawnOptions(state, rules, 0).includes(p.id), 'held and quiet: a spawn choice');
  const foe = state.soldiers.find((s) => s.team === 1);
  Object.assign(foe, { x: p.x + 12, z: p.z });
  assert.ok(!spawnOptions(state, rules, 0).includes(p.id), 'an enemy 12 m away: not a spawn choice');
  foe.alive = false;
  assert.ok(spawnOptions(state, rules, 0).includes(p.id), 'once they are dead it is again');
});

test('recoil: firing climbs the aim along a fixed pattern, a compensator and crouching tame it, and it settles when you stop', () => {
  const spray = (attach, stance = 'stand') => {
    const { state, map } = createMatch(rules, { seed: 4, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 1, playerLoadout: { weapon: 'rifle', attach: { rifle: attach } } });
    const me = state.soldiers.find((s) => s.id === state.playerId);
    for (const s of state.soldiers) if (s.id !== me.id) s.alive = false;
    const cmd = (fire) => new Map([[me.id, { fire, yaw: me.yaw, pitch: 0, stance }]]);
    for (let i = 0; i < 30; i++) step(state, rules, map, cmd(false));
    const ys = [];
    for (let i = 0; i < 40; i++) { step(state, rules, map, cmd(true)); ys.push(me.recoilY); }
    const climbed = me.recoilP;
    for (let i = 0; i < 120; i++) step(state, rules, map, cmd(false));
    return { climbed, ys, settled: me.recoilP, n: me.recoilN };
  };
  const plain = spray({});
  const rc = rules.game.soldier.recoil;
  assert.ok(plain.climbed > 0 && plain.climbed <= rc.maxDeg * Math.PI / 180 + 1e-9, 'the aim climbs, up to the cap');
  assert.equal(plain.settled, 0); assert.equal(plain.n, 0);
  assert.deepEqual(spray({}).ys, plain.ys, 'the same pattern every spray');
  assert.ok(spray({ barrel: 'compensator' }).climbed < plain.climbed, 'a compensator tames it');
  assert.ok(spray({}, 'crouch').climbed < plain.climbed, 'crouching steadies it');
});

test('recon drone: G launches it, your controls fly it while you stand still, it marks enemies below, and it can be shot down', () => {
  const gd = rules.loadouts.gadgets.drone;
  const make = () => {
    const { state, map } = createMatch(rules, { seed: 6, mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'officer', playerName: 'You', teamSize: 1, playerLoadout: { gadget: 'drone' } });
    const me = state.soldiers.find((s) => s.id === state.playerId);
    const foe = state.soldiers.find((s) => s.team === 1);
    Object.assign(me, { x: 20, y: 0, z: 40, yaw: Math.PI / 2 });
    Object.assign(foe, { x: 70, y: 0, z: 40, yaw: Math.PI / 2 });
    return { state, map, me, foe };
  };
  const { state, map, me, foe } = make();
  assert.equal(me.loadout.gadget, 'drone');
  step(state, rules, map, new Map([[me.id, { gadget: true, yaw: me.yaw }]]));
  assert.ok(me.droneId && state.drones.length === 1, 'launched');
  const d = state.drones[0];
  // Fly east (yaw -pi/2 faces +x) for 4 s: the drone moves, the soldier does not.
  for (let i = 0; i < 240; i++) step(state, rules, map, new Map([[me.id, { mz: 1, yaw: -Math.PI / 2 }]]));
  assert.ok(d.x > 45, 'the drone flew');
  assert.ok(Math.abs(me.x - 20) < 0.01, 'the pilot stood still');
  assert.ok(d.y > 5 && Number.isFinite(d.y), 'it climbed to its height');
  for (let i = 0; i < 120; i++) step(state, rules, map, new Map([[me.id, { mz: 1, yaw: -Math.PI / 2 }]]));
  assert.ok(foe.spottedUntil[0] > state.timeMs, 'the enemy under it is marked for your team');
  // G again: home.
  step(state, rules, map, new Map([[me.id, { gadget: true }]]));
  assert.equal(state.drones.length, 0); assert.equal(me.droneId, 0);

  // Shot down: an enemy fires straight at it.
  const s2 = make();
  step(s2.state, rules, s2.map, new Map([[s2.me.id, { gadget: true }]]));
  const d2 = s2.state.drones[0];
  Object.assign(d2, { x: s2.foe.x - 10, y: 6, z: s2.foe.z });
  const eye = s2.foe.y + rules.game.soldier.stances.stand.eye;
  for (let i = 0; i < 300 && s2.state.drones.length; i++) {
    const aim = { yaw: Math.PI / 2, pitch: Math.atan2(d2.y - eye, s2.foe.x - d2.x) };
    step(s2.state, rules, s2.map, new Map([[s2.foe.id, { ...aim, fire: true }], [s2.me.id, {}]]));
  }
  assert.equal(s2.state.drones.length, 0, 'shot down');
  assert.ok(gd.hp > 0);

  // Battery: it comes home on its own.
  const s3 = make();
  step(s3.state, rules, s3.map, new Map([[s3.me.id, { gadget: true }]]));
  for (let i = 0; i < Math.ceil(gd.batteryMs / s3.state.dt) + 2; i++) step(s3.state, rules, s3.map, new Map());
  assert.equal(s3.state.drones.length, 0, 'battery ran out');
});
