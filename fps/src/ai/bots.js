// Bot soldiers. Each bot reads only view() (what it could see or hear), and
// answers with the same command a player's keys produce. Their dice are their
// own (seeded from the match seed), so the rules never depend on the AI.

import { view, spawnOptions, weaponOf, eyeOf, heightOf } from '../sim/match.js';
import { tileSolid } from '../sim/map.js';
import { makeRng, next, range } from '../sim/rng.js';

const DEG = Math.PI / 180;

export function createBots(state, rules, map, difficulty) {
  const diff = rules.bots.difficulty[difficulty] ?? rules.bots.difficulty.veteran;
  const brains = new Map();
  for (const s of state.soldiers) {
    if (!s.isBot) continue;
    brains.set(s.id, {
      rng: makeRng((state.seed ^ (s.id * 2654435761)) >>> 0),
      goal: null, goalPoint: null, enemy: -1, reactMs: 0, errYaw: 0, errPitch: 0, settleMs: 0,
      burst: 0, pauseMs: 0, strafe: 1, strafeMs: 0, stance: 'stand', ads: false,
      lastX: s.x, lastZ: s.z, stuckMs: 0, unstickMs: 0, seen: [], thinkIn: s.id % rules.bots.brain.thinkEveryTicks,
      yaw: s.yaw, pitch: 0,
    });
  }
  return { brains, diff, brain: rules.bots.brain, fields: new Map(), rules, map };
}

/** Commands for every bot this tick. */
export function botCommands(bots, state, cmds) {
  for (const s of state.soldiers) {
    const b = bots.brains.get(s.id);
    if (b) cmds.set(s.id, think(bots, state, s, b));
  }
  return cmds;
}

function think(bots, state, s, b) {
  const { rules, map, diff, brain } = bots;
  const dt = state.dt;
  if (!s.alive) {
    b.goal = null; b.goalPoint = null; b.enemy = -1; b.stance = 'stand';
    const opts = spawnOptions(state, rules, s.team);
    const choice = opts.length > 1 && next(b.rng) < 0.6 ? opts[1 + Math.floor(next(b.rng) * (opts.length - 1))] : 'base';
    return { deploy: { classId: s.classId, spawn: choice } };
  }
  const cls = rules.classes.classes[s.classId];
  const w = weaponOf(rules, s);
  const cmd = { mx: 0, mz: 0, yaw: b.yaw, pitch: b.pitch, stance: b.stance };

  // Perception, a few times a second.
  if (--b.thinkIn <= 0) {
    b.thinkIn = brain.thinkEveryTicks;
    const v = view(state, rules, map, s.id, diff.sightRange, brain.hearRange);
    b.seen = v.enemies.filter((e) => e.seen || e.dist <= brain.hearRange);
    // Who to fight: whoever just hurt us, else the nearest we can see in our field of view.
    let best = null;
    for (const e of b.seen) {
      const ang = Math.abs(angleDiff(Math.atan2(-(e.x - s.x), -(e.z - s.z)), s.yaw));
      const noticed = e.id === s.lastAttacker && state.timeMs - s.lastHurtMs < 3000 || ang <= diff.fov * DEG / 2 || e.dist <= brain.hearRange;
      if (!noticed) continue;
      if (!best || e.dist < best.dist) best = e;
    }
    if (best && best.id !== b.enemy) {
      b.enemy = best.id;
      b.reactMs = diff.reactionMs;
      b.trackMs = 0;
      b.wanderMs = 0;
      const r = next(b.rng);
      b.stance = best.dist > 12 && r < brain.proneToShootChance ? 'prone' : best.dist > 8 && r < brain.crouchToShootChance + brain.proneToShootChance ? 'crouch' : 'stand';
      if (s.classId === 'marksman') b.stance = best.dist > 20 ? (next(b.rng) < 0.5 ? 'prone' : 'crouch') : 'stand';
      if (s.classId === 'gunner' && best.dist > 10) b.stance = next(b.rng) < 0.5 ? 'prone' : 'crouch';
    }
    if (!best) { b.enemy = -1; b.stance = 'stand'; }
    chooseGoal(bots, state, s, b, v);

    // Gadgets, by what each is for.
    const gid = s.loadout?.gadget;
    if (gid && s.gadgetCharges > 0) {
      const quiet = !best;
      const onOwnPoint = state.points.some((p) => p.owner === s.team && Math.hypot(p.x - s.x, p.z - s.z) < p.r + 3);
      const r = next(b.rng);
      if (gid === 'smoke' && best && best.seen && s.hp < 40 && state.timeMs - s.lastHurtMs < 500 && r < 0.1) cmd.gadget = true;
      if (gid === 'impact' && best && best.dist >= 8 && best.dist <= 24 && r < 0.2) b.throwing = 'gadget';
      if (gid === 'traumaKit' && s.hp < 40) cmd.gadget = true;
      if ((gid === 'mine' || gid === 'sandbags') && quiet && onOwnPoint && r < 0.08) cmd.gadget = true;
      if (gid === 'ammoCrate' && quiet && (s.reserve < weaponOf(rules, s).mag * 2 || v.allies.filter((a) => Math.hypot(a.x - s.x, a.z - s.z) < 6).length >= 2) && r < 0.2) cmd.gadget = true;
      if (gid === 'ping' && quiet && r < 0.04) cmd.gadget = true;
    }
    // Officers plant a rally beacon out at the front, away from their base, when no enemy is near.
    if (cls.ability === 'rally' && s.charges > 0 && !best && !state.beacons.some((x) => x.owner === s.id)) {
      const base = map.spawns[s.team][0];
      if (Math.hypot(base.x - s.x, base.z - s.z) > 30 && next(b.rng) < 0.05) cmd.ability = true;
    }

    // Medics go to wounded allies nearby when no enemy is close.
    b.reviveId = -1;
    if (cls.revive && (!best || best.dist > 18)) {
      const near = v.downedAllies.map((a) => ({ a, d: Math.hypot(a.x - s.x, a.z - s.z) })).filter((x) => x.d < 25).sort((x, y) => x.d - y.d)[0];
      if (near) { b.reviveId = near.a.id; b.goal = { x: near.a.x, z: near.a.z }; }
    }

    // Abilities.
    if (cls.ability === 'heal' && s.charges > 0 && (s.hp < brain.healBelow || v.allies.some((a) => a.hp < brain.healBelow && Math.hypot(a.x - s.x, a.z - s.z) < 6))) cmd.ability = true;
    if (cls.ability === 'resupply' && s.charges > 0 && (s.reserve < w.mag || v.allies.some((a) => a.reserve < 20 && Math.hypot(a.x - s.x, a.z - s.z) < 6))) cmd.ability = true;
    if (cls.ability === 'grenade' && s.charges > 0 && best && best.dist >= brain.grenadeRange[0] && best.dist <= brain.grenadeRange[1] && next(b.rng) < brain.grenadeChance) {
      b.throwing = true;
    }
  }

  const target = b.enemy >= 0 ? state.soldiers.find((o) => o.id === b.enemy && o.alive) : null;
  if (b.enemy >= 0 && !target) { b.enemy = -1; b.stance = 'stand'; }
  const visible = target && b.seen.some((e) => e.id === target.id && e.seen);

  let wantYaw = b.yaw, wantPitch = 0;
  if (target) {
    const tx = target.x - s.x, tz = target.z - s.z;
    const d = Math.hypot(tx, tz);
    const ty = heightOf(rules, target) * brain.aimHeight - eyeOf(rules, s);
    // Aim is never perfect: the error starts wide, tightens the longer the bot tracks
    // you, but never below the difficulty's floor; distance and your movement add more.
    // The aim point wanders inside that error, so bursts land some hits and many misses.
    b.trackMs = (b.trackMs ?? 0) + dt;
    const settle = Math.min(1, b.trackMs / diff.aimSettleMs);
    const errDeg = diff.aimError + (diff.aimFloor - diff.aimError) * settle + d * brain.rangeErrorDeg + (target.moving > 1 ? brain.movingErrorDeg : 0)
      + (state.timeMs < s.suppressedUntil ? brain.suppressedErrorDeg : 0);
    b.wanderMs = (b.wanderMs ?? 0) - dt;
    if (b.wanderMs <= 0) {
      b.wanderMs = brain.aimWanderMs;
      b.offYaw = range(b.rng, -1, 1); b.offPitch = range(b.rng, -1, 1);
    }
    b.errYaw = (b.offYaw ?? 0) * errDeg * DEG;
    b.errPitch = (b.offPitch ?? 0) * errDeg * 0.5 * DEG;
    wantYaw = Math.atan2(-tx, -tz) + b.errYaw;
    wantPitch = Math.atan2(ty, d) + b.errPitch;
    b.reactMs -= dt;
    if (b.throwing) {
      wantPitch = Math.min(0.5, Math.atan2(ty, d) + 0.18 + d * 0.006);
      if (Math.abs(angleDiff(wantYaw, b.yaw)) < 6 * DEG) { if (b.throwing === 'gadget') cmd.gadget = true; else cmd.ability = true; b.throwing = false; }
    }
    const aimed = Math.abs(angleDiff(wantYaw, b.yaw)) < Math.max(2.5 * DEG, 0.5 / Math.max(1, d)) + 2 * DEG;
    const inRange = d <= w.botRange;
    if (visible && inRange && b.reactMs <= 0 && aimed && s.reloadMs <= 0 && !b.throwing) {
      if (b.pauseMs > 0) b.pauseMs -= dt;
      else {
        cmd.fire = w.auto ? true : state.tick % 2 === 0;
        if (w.auto && s.fireMs <= 0 && cmd.fire) {
          if (b.burst <= 0) b.burst = Math.round(range(b.rng, diff.burst[0], diff.burst[1]));
          b.burst--;
          if (b.burst <= 0) b.pauseMs = diff.burstPauseMs;
        }
      }
    }
    cmd.ads = d > 14 || s.classId === 'marksman';
    // Strafe while fighting standing up; hold still when crouched or prone.
    if (b.stance === 'stand') {
      b.strafeMs -= dt;
      if (b.strafeMs <= 0) { b.strafe = next(b.rng) < 0.5 ? -1 : 1; b.strafeMs = brain.strafeChangeMs * range(b.rng, 0.6, 1.4); }
      cmd.mx = b.strafe;
      if (d > 30) cmd.mz = 0.6;
    }
    // Too far to hit anything: stand up and close the distance instead of firing.
    if (!inRange) { b.stance = 'stand'; cmd.mz = 1; cmd.mx = 0; }
    if (!visible && b.reactMs < -2500) { b.enemy = -1; b.stance = 'stand'; }
  }

  // Primary empty in a close fight: draw the pistol. Fight over: back to the primary.
  if (cls.secondary) {
    if (target && s.slot === 0 && s.mag === 0 && Math.hypot(target.x - s.x, target.z - s.z) < 22) cmd.slot = 1;
    if (!target && s.slot === 1) cmd.slot = 0;
  }

  // Reviving: stand over the wounded ally and hold the revive key.
  const patient = b.reviveId >= 0 ? state.soldiers.find((o) => o.id === b.reviveId && o.alive && o.downed) : null;
  if (!target && patient && Math.hypot(patient.x - s.x, patient.z - s.z) < 1.4) {
    cmd.revive = true;
    cmd.stance = 'crouch'; b.stance = 'crouch';
    return { ...cmd, yaw: b.yaw, pitch: b.pitch };
  }

  if (!target) {
    const dir = steer(bots, state, s, b);
    if (dir) {
      wantYaw = Math.atan2(-dir.x, -dir.z);
      cmd.mz = 1;
      cmd.sprint = dir.far && s.hp > 50;
    }
    if (s.mag < w.mag * brain.reloadBelow && s.reserve > 0) cmd.reload = true;
  }

  // Unstick: if we meant to move but barely did, sidestep for a moment.
  const moved = Math.hypot(s.x - b.lastX, s.z - b.lastZ);
  b.lastX = s.x; b.lastZ = s.z;
  if ((cmd.mz || cmd.mx) && moved < 0.002 * dt) b.stuckMs += dt; else b.stuckMs = Math.max(0, b.stuckMs - dt);
  if (b.stuckMs > brain.stuckMs) { b.unstickMs = 700; b.stuckMs = 0; b.strafe = next(b.rng) < 0.5 ? -1 : 1; }
  if (b.unstickMs > 0) { b.unstickMs -= dt; cmd.mx = b.strafe; cmd.mz = 0.3; }

  // Turn toward what we want at the bot's turn rate.
  const maxTurn = diff.turnRate * dt / 1000;
  b.yaw += Math.max(-maxTurn, Math.min(maxTurn, angleDiff(wantYaw, b.yaw)));
  b.pitch += Math.max(-maxTurn, Math.min(maxTurn, wantPitch - b.pitch));
  cmd.yaw = b.yaw; cmd.pitch = b.pitch; cmd.stance = b.stance;
  if (cmd.stance === 'prone' && !target) cmd.stance = 'stand';
  return cmd;
}

function chooseGoal(bots, state, s, b, v) {
  const { rules, map, brain } = bots;
  const mode = rules.modes.modes[state.modeId];
  const here = b.goal && Math.hypot(b.goal.x - s.x, b.goal.z - s.z);
  if (mode.points && state.points.length) {
    const point = b.goalPoint && state.points.find((p) => p.id === b.goalPoint);
    const done = point && point.owner === s.team && !point.contested && !b.defending;
    if (!point || !b.goal || done || (b.defending && next(b.rng) < 0.02)) {
      const wanted = state.points.filter((p) => p.owner !== s.team || p.contested);
      let chosen;
      if (!wanted.length || next(b.rng) < brain.defendChance) {
        chosen = state.points[Math.floor(next(b.rng) * state.points.length)];
        b.defending = true;
      } else {
        // Nearer points are likelier, but not certain, so bots spread out.
        const scored = wanted.map((p) => ({ p, w: 1 / (10 + Math.hypot(p.x - s.x, p.z - s.z)) }));
        let roll = next(b.rng) * scored.reduce((a, x) => a + x.w, 0);
        chosen = scored.find((x) => (roll -= x.w) <= 0)?.p ?? scored[0].p;
        b.defending = false;
      }
      b.goalPoint = chosen.id;
      const a = next(b.rng) * Math.PI * 2, d = next(b.rng) * chosen.r * 0.7;
      b.goal = { x: chosen.x + Math.cos(a) * d, z: chosen.z + Math.sin(a) * d };
    }
    return;
  }
  // Deathmatch: head for the last enemy heard of, or roam between the map's points.
  const heard = v.enemies[0];
  if (heard && next(b.rng) < 0.3) { b.goal = { x: heard.x, z: heard.z }; return; }
  if (!b.goal || here < 3) {
    const p = map.points[Math.floor(next(b.rng) * map.points.length)];
    b.goal = { x: p.x + range(b.rng, -8, 8), z: p.z + range(b.rng, -8, 8) };
  }
}

/** The way to the bot's goal, read from a distance field built once per goal tile. */
function steer(bots, state, s, b) {
  if (!b.goal) return null;
  const { map } = bots;
  const t = map.tile;
  const dx = b.goal.x - s.x, dz = b.goal.z - s.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1.2) return null;
  const gc = clampI(Math.floor(b.goal.x / t), 0, map.w - 1), gr = clampI(Math.floor(b.goal.z / t), 0, map.h - 1);
  const field = fieldFor(bots, gc, gr);
  const c = Math.floor(s.x / t), r = Math.floor(s.z / t);
  if (c === gc && r === gr) return { x: dx / dist, z: dz / dist, far: false };
  let best = field[r * map.w + c], bc = c, br = r;
  for (let oz = -1; oz <= 1; oz++) {
    for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oz) continue;
      const nc = c + ox, nr = r + oz;
      if (tileSolid(map, nc, nr)) continue;
      if (ox && oz && (tileSolid(map, c + ox, r) || tileSolid(map, c, r + oz))) continue;
      const v = field[nr * map.w + nc];
      if (v < best) { best = v; bc = nc; br = nr; }
    }
  }
  if (bc === c && br === r) return { x: dx / dist, z: dz / dist, far: dist > 25 };
  const tx = (bc + 0.5) * t - s.x, tz = (br + 0.5) * t - s.z;
  const n = Math.hypot(tx, tz) || 1;
  return { x: tx / n, z: tz / n, far: dist > 25 };
}

function fieldFor(bots, gc, gr) {
  const { map, fields } = bots;
  // Built or removed cover changes the routes: forget old distance fields.
  if (bots.mapVersion !== map.version) { fields.clear(); bots.mapVersion = map.version; }
  const key = gr * map.w + gc;
  let f = fields.get(key);
  if (f) return f;
  f = new Float32Array(map.w * map.h).fill(1e9);
  const queue = [key];
  f[key] = 0;
  // Dijkstra-lite: a few passes of a queue are enough on a grid this small.
  for (let qi = 0; qi < queue.length; qi++) {
    const k = queue[qi];
    const c = k % map.w, r = (k - c) / map.w;
    for (let oz = -1; oz <= 1; oz++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oz) continue;
        const nc = c + ox, nr = r + oz;
        if (tileSolid(map, nc, nr)) continue;
        if (ox && oz && (tileSolid(map, c + ox, r) || tileSolid(map, c, r + oz))) continue;
        const nk = nr * map.w + nc;
        const cost = f[k] + (ox && oz ? 1.414 : 1);
        if (cost < f[nk] - 1e-6) { f[nk] = cost; queue.push(nk); }
      }
    }
  }
  fields.set(key, f);
  return f;
}

function clampI(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
