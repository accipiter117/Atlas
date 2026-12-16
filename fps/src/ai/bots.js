// Bot soldiers. Each bot reads only view() (what it could see or hear), and
// answers with the same command a player's keys produce. Their dice are their
// own (seeded from the match seed), so the rules never depend on the AI.

import { view, spawnOptions, weaponOf, eyeOf, heightOf, roundJob, allowedArea } from '../sim/match.js';
import { buildNav, patchNav, packed, nodeAt, goalNode, fieldTo, fieldFrom, JUMP, LADDER } from './nav.js';
import { lineClear, columnTop, floorUnder, blocked, wallBetween, wallCover, wallEdgeAhead, inRect } from '../sim/map.js';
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
  const dark = !!rules.conditions?.conditions[state.conditionId]?.dark;
  const bots = { brains, diff, brain: rules.bots.brain, fields: new Map(), rules, map, dark };
  // Big maps: long routes are planned to a coarse cell near the goal, the last stretch to the goal
  // itself with a short search (bots.json largeRoutes), so a few shared routes serve everyone.
  const lr = rules.bots.brain.largeRoutes;
  bots.large = lr && map.w * map.h >= lr.minTiles ? lr : null;
  // Build the route graph now, while the match loads, not on the first tick of play.
  if (brains.size) navFor(bots);
  return bots;
}

/**
 * How many ticks until a bot next thinks: often when in a fight or near the human player,
 * less often far away (bots.json thinkTiers). Depends only on the state, so replays stay exact.
 */
function thinkEvery(state, brain, s, b) {
  const tiers = brain.thinkTiers;
  if (!tiers || b.enemy >= 0 || state.timeMs - s.lastHurtMs < 3000) return brain.thinkEveryTicks;
  const me = state.playerId >= 0 ? state.soldiers.find((o) => o.id === state.playerId) : null;
  if (!me) return tiers[0].every;
  const d = Math.hypot(me.x - s.x, me.z - s.z);
  return (tiers.find((t) => t.within === undefined || d <= t.within) ?? tiers[tiers.length - 1]).every;
}

/** A bot's drone: straight to the nearest point its team does not hold (else the nearest point) and hover there. */
function flyBotDrone(state, s, b, cmd) {
  const d = state.drones.find((x) => x.id === s.droneId);
  if (!d) return cmd;
  const pts = state.points.length ? state.points : [];
  const goal = pts.filter((p) => p.owner !== s.team).sort((p, q) => Math.hypot(p.x - d.x, p.z - d.z) - Math.hypot(q.x - d.x, q.z - d.z))[0]
    ?? pts.slice().sort((p, q) => Math.hypot(p.x - d.x, p.z - d.z) - Math.hypot(q.x - d.x, q.z - d.z))[0];
  if (!goal) { cmd.gadget = true; return cmd; }
  const dx = goal.x - d.x, dz = goal.z - d.z;
  cmd.yaw = Math.atan2(-dx, -dz);
  cmd.mz = Math.hypot(dx, dz) > 4 ? 1 : 0;
  return cmd;
}

/** The boarded door or window nearest a point (x, z), and where to stand to claw at it from the far side. */
function boardedNear(map, x, z, radius, s) {
  const t = map.tile, c0 = Math.floor(x / t), r0 = Math.floor(z / t), n = Math.ceil(radius / t);
  let best = null, bd = Infinity;
  const consider = (type, ex, ez, nx, nz) => {
    if (!type?.boards) return;
    // Stand on the far side from the prey (outside, if they are holed up inside).
    const side = (x - ex) * nx + (z - ez) * nz >= 0 ? -1 : 1;
    const sx = ex + nx * side * 0.6, sz = ez + nz * side * 0.6;
    const d = Math.hypot(sx - s.x, sz - s.z) + Math.hypot(ex - x, ez - z);
    if (d < bd) { bd = d; best = { x: sx, y: columnTop(map, sx, sz), z: sz, ex, ez }; }
  };
  for (let r = Math.max(0, r0 - n); r <= Math.min(map.h - 1, r0 + n); r++) {
    for (let c = Math.max(0, c0 - n); c <= Math.min(map.w, c0 + n); c++) {
      consider(map.wallTypes[map.wallW[r * (map.w + 1) + c]], c * t, (r + 0.5) * t, 1, 0);
      if (c < map.w) consider(map.wallTypes[map.wallN[r * map.w + c]], (c + 0.5) * t, r * t, 0, 1);
    }
  }
  return best;
}

/**
 * The blighted: always after the nearest living soldier (they hunt by smell, so view() gives
 * them everyone), along the routes when there is one, straight at them when there is not.
 * Close enough to strike: they strike. Stopped by a boarded door or window: they claw at it.
 */
function thinkBlighted(bots, state, s, b) {
  const { rules, map, diff, brain } = bots;
  const dt = state.dt;
  if (!s.alive) return {};
  const cmd = { mx: 0, mz: 0, yaw: b.yaw, pitch: b.pitch, stance: 'stand' };
  if (--b.thinkIn <= 0) {
    b.thinkIn = brain.thinkEveryTicks;
    const v = view(state, rules, map, s.id, diff.sightRange, brain.hearRange);
    b.prey = v.enemies.slice().sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z) - Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z))[0]?.id ?? -1;
  }
  const prey = state.soldiers.find((o) => o.id === b.prey && o.alive);
  let wantYaw = b.yaw, wantPitch = 0;
  if (prey) {
    const tx = prey.x - s.x, tz = prey.z - s.z, d = Math.hypot(tx, tz);
    const ty = prey.y + heightOf(rules, prey) * 0.6 - eyeOf(rules, s);
    // Close but out of reach (above them on a roof, or walled off): lay siege to the nearest
    // boarded door or window by them instead.
    if (d < brain.blight.siegeRange && Math.abs(prey.y - s.y) >= 1.5) b.siegeMs = brain.blight.siegeMs;
    b.siegeMs = Math.max(0, (b.siegeMs ?? 0) - dt);
    const board = b.siegeMs > 0 ? boardedNear(map, prey.x, prey.z, brain.blight.siegeRange, s) : null;
    if (d < brain.blight.strikeRange && Math.abs(prey.y - s.y) < 1.5) {
      wantYaw = Math.atan2(-tx, -tz); wantPitch = Math.atan2(ty, d);
      if (Math.abs(angleDiff(wantYaw, b.yaw)) < 0.35) cmd.fire = state.tick % 2 === 0;
    } else if (board && Math.hypot(board.x - s.x, board.z - s.z) < 0.9 && Math.abs(board.y - s.y) < 1) {
      wantYaw = Math.atan2(-(board.ex - s.x), -(board.ez - s.z)); wantPitch = 0;
      if (Math.abs(angleDiff(wantYaw, b.yaw)) < 0.3) cmd.fire = state.tick % 2 === 0;
      b.siegeMs = brain.blight.siegeMs; // keep at it until it gives
    } else {
      const goal = board ? { x: board.x, y: board.y, z: board.z } : { x: prey.x, y: prey.y, z: prey.z };
      const gx = goal.x - s.x, gz = goal.z - s.z, gd = Math.hypot(gx, gz) || 1;
      const dir = steer(bots, state, s, b, goal) ?? { x: gx / gd, z: gz / gd };
      wantYaw = Math.atan2(-dir.x, -dir.z);
      cmd.mz = 1;
      if (dir.jump && Math.abs(angleDiff(wantYaw, b.yaw)) < 0.5) cmd.jump = true;
      if (dir.crouch) cmd.stance = 'crouch';
      // Held up at a boarded door or window: claw it down.
      const moved = Math.hypot(s.x - b.lastX, s.z - b.lastZ);
      b.blockedMs = moved < 0.002 * dt ? (b.blockedMs ?? 0) + dt : 0;
      const ahead = b.blockedMs > brain.blight.stuckMs ? wallEdgeAhead(map, s.x, s.z, wantYaw, brain.blight.clawReach) : null;
      if (ahead?.type.boards) { cmd.mz = 0; wantPitch = 0; cmd.fire = state.tick % 2 === 0; }
      else if (b.blockedMs > brain.blight.stuckMs * 3) { b.blockedMs = 0; b.unstickMs = 600; b.strafe = next(b.rng) < 0.5 ? -1 : 1; }
    }
  }
  b.lastX = s.x; b.lastZ = s.z;
  if (b.unstickMs > 0) { b.unstickMs -= dt; cmd.mx = b.strafe; cmd.mz = 0.4; }
  const maxTurn = brain.blight.turnRate * dt / 1000;
  b.yaw += Math.max(-maxTurn, Math.min(maxTurn, angleDiff(wantYaw, b.yaw)));
  b.pitch += Math.max(-maxTurn, Math.min(maxTurn, wantPitch - b.pitch));
  cmd.yaw = b.yaw; cmd.pitch = b.pitch;
  return cmd;
}

/** Commands for every bot this tick. */
export function botCommands(bots, state, cmds) {
  bots.now = state.timeMs;
  bots.newFields = (bots.large?.newFieldsPerTick ?? bots.brain.newFieldsPerTick) ?? Infinity;
  for (const s of state.soldiers) {
    const b = bots.brains.get(s.id);
    // Range targets just stand there.
    if (!b || s.dummy) continue;
    const c = think(bots, state, s, b);
    // A bot squad leader passes its chosen point on to the squad.
    if (b.orderOut) { if (s.alive && !s.downed) c.squadOrder = b.orderOut; b.orderOut = null; }
    cmds.set(s.id, c);
  }
  return cmds;
}

function think(bots, state, s, b) {
  const { rules, map, diff, brain } = bots;
  const dt = state.dt;
  if (!s.alive) {
    b.goal = null; b.goalPoint = null; b.enemy = -1; b.stance = 'stand';
    const opts = spawnOptions(state, rules, s.team, s);
    // Often beside a squad mate when one is safe to join; otherwise a held point or beacon, or base.
    const mates = opts.filter((o) => o.startsWith('squad:'));
    const others = opts.filter((o) => o !== 'base' && !o.startsWith('squad:'));
    let choice = 'base';
    // Squad members would rather join their leader; otherwise any squad mate.
    const sq = state.squads?.[s.squad];
    const onLeader = sq && sq.leader !== s.id && mates.includes(`squad:${sq.leader}`);
    if (onLeader && next(b.rng) < (brain.squad?.spawnOnLeaderChance ?? 0)) choice = `squad:${sq.leader}`;
    else if (mates.length && next(b.rng) < (brain.squad?.spawnOnSquadChance ?? 0)) choice = mates[Math.floor(next(b.rng) * mates.length)];
    else if (others.length && next(b.rng) < 0.6) choice = others[Math.floor(next(b.rng) * others.length)];
    return { deploy: { classId: s.classId, spawn: choice } };
  }
  const cls = rules.classes.classes[s.classId];
  if (cls.zombie) return thinkBlighted(bots, state, s, b);
  const w = weaponOf(rules, s);
  // At night some bots carry their torches on (decided afresh each life).
  if (b.torchLife !== s.deaths) { b.torchLife = s.deaths; b.torch = bots.dark && next(b.rng) < brain.torchChance; }
  const cmd = { mx: 0, mz: 0, yaw: b.yaw, pitch: b.pitch, stance: b.stance, torch: b.torch };
  // Flying a drone: head for the nearest point the team does not hold and hover over it.
  if (s.droneId) return flyBotDrone(state, s, b, cmd);

  // Perception, a few times a second.
  if (--b.thinkIn <= 0) {
    b.thinkIn = thinkEvery(state, brain, s, b);
    const v = view(state, rules, map, s.id, diff.sightRange, brain.hearRange);
    b.seen = v.enemies.filter((e) => e.seen || e.dist <= brain.hearRange);
    b.drones = v.drones ?? [];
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
      b.cover = null;
      b.useCover = next(b.rng) < brain.coverChance;
      b.contactAt = state.timeMs;
      b.reactMs = diff.reactionMs;
      b.trackMs = 0;
      b.wanderMs = 0;
      const r = next(b.rng);
      b.stance = best.dist > 12 && r < brain.proneToShootChance ? 'prone' : best.dist > 8 && r < brain.crouchToShootChance + brain.proneToShootChance ? 'crouch' : 'stand';
      if (s.classId === 'marksman') b.stance = best.dist > 20 ? (next(b.rng) < 0.5 ? 'prone' : 'crouch') : 'stand';
      if (s.classId === 'gunner' && best.dist > 10) b.stance = next(b.rng) < 0.5 ? 'prone' : 'crouch';
    }
    if (!best) { b.enemy = -1; b.stance = 'stand'; }
    // Out of the battle area for a while: break off the fight and head back in.
    if (s.oobMs > (brain.oobReturnMs ?? 2000)) { b.enemy = -1; b.stance = 'stand'; }
    // Strayed too far from a living squad leader chasing a fight: break off and catch up,
    // unless the enemy is close.
    const sqv = v.squad, ld = sqv && sqv.leader !== s.id ? sqv.lead : null;
    if (ld && ld.alive && !ld.downed && !(sqv.order && !ld.isBot) && Math.hypot(ld.x - s.x, ld.z - s.z) > (brain.squad?.leash ?? Infinity)) {
      const foe = b.enemy >= 0 ? v.enemies.find((e) => e.id === b.enemy) : null;
      if (!foe || foe.dist > (brain.squad?.leashFight ?? 0)) { b.enemy = -1; b.stance = 'stand'; }
    }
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
      if (gid === 'drone' && quiet && !onOwnPoint && r < brain.droneChance) cmd.gadget = true;
      // Night: light up the ground near a point before walking into it.
      const near = state.points.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < p.r + 14);
      if (gid === 'flare' && bots.dark && quiet && near && r < brain.flareChance) cmd.gadget = true;
    }
    // Officers plant a rally beacon out at the front, away from their base, when no enemy is near.
    if (cls.ability === 'rally' && s.charges > 0 && !best && !state.beacons.some((x) => x.owner === s.id)) {
      const base = map.spawns[s.team][0];
      if (Math.hypot(base.x - s.x, base.z - s.z) > 30 && next(b.rng) < 0.05) cmd.ability = true;
    }

    // Medics put reviving first: the nearest wounded ally in reach, unless an enemy is right on top of them.
    b.reviveId = -1;
    const mb = brain.medic;
    if (cls.revive && mb && (!best || best.dist > mb.fightRange)) {
      const near = v.downedAllies.map((a) => ({ a, d: Math.hypot(a.x - s.x, a.z - s.z) })).filter((x) => x.d < mb.seekRange).sort((x, y) => x.d - y.d)[0];
      if (near) {
        b.reviveId = near.a.id;
        // Gunfight territory: enemies about, or the ally only just went down.
        b.danger = b.seen.some((e) => e.dist < mb.dangerRange || Math.hypot(e.x - near.a.x, e.z - near.a.z) < mb.dangerRange) || state.timeMs - near.a.downAtMs < 2500;
      }
    }

    // Abilities.
    if (cls.ability === 'heal' && s.charges > 0 && (s.hp < brain.healBelow || v.allies.some((a) => a.hp < brain.healBelow && Math.hypot(a.x - s.x, a.z - s.z) < 6))) cmd.ability = true;
    if (cls.ability === 'resupply' && s.charges > 0 && (s.reserve < w.mag || v.allies.some((a) => a.reserve < 20 && Math.hypot(a.x - s.x, a.z - s.z) < 6))) cmd.ability = true;
    // Grenades are for flushing out: far likelier against an enemy behind cover or inside a building.
    const foe = best ? state.soldiers.find((o) => o.id === best.id) : null;
    const dug = foe && (foe.cover > 0 || map.kinds[Math.floor(foe.z / map.tile) * map.w + Math.floor(foe.x / map.tile)] === 'floor');
    if (cls.ability === 'grenade' && s.charges > 0 && best && best.dist >= brain.grenadeRange[0] && best.dist <= brain.grenadeRange[1] && next(b.rng) < brain.grenadeChance * (dug ? brain.grenadeCoverMul : 1)) {
      b.throwing = true;
    }
  }

  const seenTarget = b.enemy >= 0 ? state.soldiers.find((o) => o.id === b.enemy && o.alive) : null;
  if (b.enemy >= 0 && !seenTarget) { b.enemy = -1; b.stance = 'stand'; }
  // A medic on the way to a wounded ally only stops to fight an enemy that is very close.
  const patient = b.reviveId >= 0 ? state.soldiers.find((o) => o.id === b.reviveId && o.alive && o.downed) : null;
  const mb = brain.medic;
  const onMission = !!patient && (!seenTarget || Math.hypot(seenTarget.x - s.x, seenTarget.z - s.z) > mb.fightRange);
  const target = onMission ? null : seenTarget;
  const visible = target && b.seen.some((e) => e.id === target.id && e.seen);

  let wantYaw = b.yaw, wantPitch = 0;
  if (target) {
    const tx = target.x - s.x, tz = target.z - s.z;
    const d = Math.hypot(tx, tz);
    const ty = target.y + heightOf(rules, target) * brain.aimHeight - eyeOf(rules, s);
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
    // (Enemy drones are shot at below, when no soldier is the target.)
    // Long shots: hold breath to steady the sight (the same breath rules as the player).
    cmd.breath = cmd.ads && d > brain.breathRange;
    // Strafe while fighting standing up; hold still when crouched or prone.
    if (b.stance === 'stand') {
      b.strafeMs -= dt;
      if (b.strafeMs <= 0) { b.strafe = next(b.rng) < 0.5 ? -1 : 1; b.strafeMs = brain.strafeChangeMs * range(b.rng, 0.6, 1.4); }
      cmd.mx = b.strafe;
      if (d > 30) cmd.mz = 0.6;
    }
    // Too far to hit anything: stand up and close the distance instead of firing.
    if (!inRange) { b.stance = 'stand'; cmd.mz = 1; cmd.mx = 0; }
    // Fight from cover: move to low cover or a window facing the enemy and crouch there (peeking
    // over it to shoot, like a player). Badly hurt: fall back to cover further away.
    const hurt = s.hp < brain.retreatHp;
    if (inRange && visible && (b.useCover || hurt) && (d > brain.coverMinDist || hurt) && s.cover === 0) {
      if (!b.cover || state.timeMs > b.cover.until || (hurt && !b.cover.away)) {
        b.cover = findCover(bots, s, target, hurt) ?? { none: true, until: state.timeMs + 2500 };
      }
      if (b.cover && !b.cover.none) {
        const vx = b.cover.x - s.x, vz = b.cover.z - s.z, vd = Math.hypot(vx, vz);
        if (vd > 0.12 && !(b.cover.stuckAt && state.timeMs - b.cover.stuckAt > 900)) {
          // Move there while still facing the enemy: turn the world direction into forward and sideways.
          const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
          cmd.mz = (vx * fx + vz * fz) / vd; cmd.mx = (vx * rx + vz * rz) / vd;
          if (b.cover.lastD !== undefined && vd > b.cover.lastD - 0.002) b.cover.stuckAt ??= state.timeMs; else b.cover.stuckAt = undefined;
          b.cover.lastD = vd;
          b.stance = 'stand';
        } else { cmd.mz = 0; cmd.mx = 0; b.stance = 'crouch'; }
      } else if (hurt) { cmd.mz = -1; cmd.mx = b.strafe; }
    }
    if (s.cover > 0) { cmd.mx = 0; cmd.mz = 0; b.stance = 'crouch'; }
    if (!visible && b.reactMs < -2500) { b.enemy = -1; b.stance = 'stand'; }
  }

  // Primary empty in a close fight: draw the pistol. Fight over: back to the primary.
  if (cls.secondary) {
    if (target && s.slot === 0 && s.mag === 0 && Math.hypot(target.x - s.x, target.z - s.z) < 22) cmd.slot = 1;
    if (!target && s.slot === 1) cmd.slot = 0;
  }

  // Search and Destroy: plant or defuse when at the objective and nobody is shooting at us up close.
  const job = state.round ? roundJob(state, rules, s) : null;
  if (job && (!target || Math.hypot(target.x - s.x, target.z - s.z) > 12)) {
    b.stance = 'crouch';
    return { ...cmd, mx: 0, mz: 0, revive: true, stance: 'crouch', yaw: b.yaw, pitch: b.pitch };
  }

  if (onMission) {
    cmd.reviveFor = patient.id;
    const pd = Math.hypot(patient.x - s.x, patient.z - s.z);
    // Under fire, throw smoke onto the wounded ally first (once per ally), then go in under its cover.
    const smokeLanding = state.smokes.some((sm) => Math.hypot(sm.x - patient.x, sm.z - patient.z) < sm.r * 0.6)
      || state.grenades.some((n) => n.kind === 'smoke' && n.team === s.team && Math.hypot(n.x - patient.x, n.z - patient.z) < 6);
    const wantSmoke = b.danger && s.loadout?.gadget === 'smoke' && s.gadgetCharges > 0 && b.smokedFor !== patient.id && !smokeLanding && pd <= mb.smokeMax;
    if (wantSmoke) {
      const aimYaw = Math.atan2(-(patient.x - s.x), -(patient.z - s.z));
      const aimPitch = throwPitch(rules, Math.max(0.5, pd), eyeOf(rules, s) - patient.y);
      const maxTurn = diff.turnRate * dt / 1000;
      b.yaw += Math.max(-maxTurn, Math.min(maxTurn, angleDiff(aimYaw, b.yaw)));
      b.pitch += Math.max(-maxTurn, Math.min(maxTurn, aimPitch - b.pitch));
      b.stance = 'stand';
      if (Math.abs(angleDiff(aimYaw, b.yaw)) < 4 * DEG && Math.abs(aimPitch - b.pitch) < 3 * DEG) { cmd.gadget = true; b.smokedFor = patient.id; }
      return { ...cmd, mx: 0, mz: 0, yaw: b.yaw, pitch: b.pitch, stance: 'stand' };
    }
    // Beside the wounded ally: crouch and hold the revive key.
    if (pd < 1.4) {
      cmd.revive = true;
      cmd.stance = 'crouch'; b.stance = 'crouch';
      return { ...cmd, yaw: b.yaw, pitch: b.pitch };
    }
    b.stance = 'stand';
  }

  if (!target) {
    if (b.via && Math.hypot(b.via.x - s.x, b.via.z - s.z) < 4) b.via = null;
    const dir = steer(bots, state, s, b, !onMission && b.via ? b.via : onMission ? { x: patient.x, y: patient.y, z: patient.z } : b.goal);
    if (dir) {
      wantYaw = Math.atan2(-dir.x, -dir.z);
      cmd.mz = 1;
      cmd.sprint = (dir.far || onMission) && s.hp > 50 && !dir.crouch;
      // Up onto a ledge: jump once facing it. Low roofs and tunnels: crouch through.
      if (dir.jump && Math.abs(angleDiff(wantYaw, b.yaw)) < 0.5) cmd.jump = true;
      if (dir.crouch) { b.stance = 'crouch'; } else if (b.stance === 'crouch' && b.enemy < 0) b.stance = 'stand';
    }
    if (s.mag < w.mag * brain.reloadBelow && s.reserve > 0) cmd.reload = true;
    // An enemy drone overhead and nobody else to fight: stop and shoot it down.
    const dr = !onMission && (b.drones ?? []).filter((x) => x.dist <= brain.droneRange && state.drones.some((y) => y.id === x.id)).sort((x, y) => x.dist - y.dist)[0];
    if (dr) {
      const live = state.drones.find((y) => y.id === dr.id);
      const tx = live.x - s.x, tz = live.z - s.z, d = Math.hypot(tx, tz);
      wantYaw = Math.atan2(-tx, -tz);
      wantPitch = Math.atan2(live.y - eyeOf(rules, s), d);
      cmd.mz = 0; cmd.sprint = false; cmd.ads = true;
      const aimed = Math.abs(angleDiff(wantYaw, b.yaw)) < 3 * DEG && Math.abs(wantPitch - b.pitch) < 3 * DEG;
      if (aimed && s.reloadMs <= 0) cmd.fire = w.auto ? true : state.tick % 2 === 0;
    }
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
  // Pull back down against their own recoil, as a player does (part of it, brain.recoilComp).
  cmd.yaw = b.yaw - (s.recoilY ?? 0) * brain.recoilComp;
  cmd.pitch = b.pitch - (s.recoilP ?? 0) * brain.recoilComp;
  cmd.stance = b.stance;
  if (cmd.stance === 'prone' && !target) cmd.stance = 'stand';
  return cmd;
}

/**
 * A spot near the bot with cover between it and the enemy: a crate, wall top, sandbags or a
 * window sill 0.6 to 1.4 m high just ahead, standable, and with a clear line over the cover
 * when peeking. Falling back (away), spots further from the enemy score better.
 */
function findCover(bots, s, enemy, away) {
  const { map, brain } = bots;
  const t = map.tile, pk = bots.rules.game.soldier.peek;
  let best = null, bs = Infinity;
  const c0 = Math.floor(s.x / t), r0 = Math.floor(s.z / t), reach = Math.ceil(brain.coverRange / t);
  for (let r = r0 - reach; r <= r0 + reach; r++) {
    for (let c = c0 - reach; c <= c0 + reach; c++) {
      if (c < 0 || r < 0 || c >= map.w || r >= map.h) continue;
      const cx = (c + 0.5) * t, cz = (r + 0.5) * t;
      const ex = enemy.x - cx, ez = enemy.z - cz, el = Math.hypot(ex, ez) || 1;
      const ux = ex / el, uz = ez / el;
      for (const back of [0.45, 0.05]) {
        const px = cx + ux * back, pz = cz + uz * back;
        const d = Math.hypot(px - s.x, pz - s.z);
        if (d > brain.coverRange) continue;
        const floor = floorUnder(map, px, pz, 0.35, s.y + 0.6);
        if (Math.abs(floor - s.y) > 0.6 || blocked(map, px, pz, 0.36, floor, 1.2, 0.45)) continue;
        let h = 0;
        // Checked a little short of where the rules look, so stopping a few centimetres early still counts.
        for (const ahead of pk.look.map((v) => v - 0.25)) {
          const qx = px + ux * ahead, qz = pz + uz * ahead;
          const top = columnTop(map, qx, qz) - floor;
          if (top >= pk.minCover && top <= pk.maxCover) h = Math.max(h, top);
          const wl = wallBetween(map, px, pz, qx, qz);
          const sill = wl ? wallCover(wl.type, wl.base, floor, wl.u) : null;
          if (sill !== null && sill >= pk.minCover && sill <= pk.maxCover) h = Math.max(h, sill);
        }
        if (h < 0.6) continue;
        if (!lineClear(map, px, floor + h + pk.eyeAbove, pz, enemy.x, enemy.y + 1.2, enemy.z)) continue;
        const score = d + (away ? -Math.hypot(enemy.x - px, enemy.z - pz) * 0.6 : 0);
        if (score < bs) { bs = score; best = { x: px, z: pz, until: 0, away }; }
      }
    }
  }
  if (best) best.until = (bots.now ?? 0) + 6000;
  return best;
}

function chooseGoal(bots, state, s, b, v) {
  const { rules, map, brain } = bots;
  const mode = rules.modes.modes[state.modeId];
  // The VIP's escorts stay with the VIP, and a planted charge is guarded or rushed by everyone.
  const special = v.round && ((v.vip && s.team === v.round.attackers) || v.round.bomb);
  if (s.oobMs <= 0 && !special && squadFollow(bots, state, s, b, v)) return;
  if (v.round && v.vip) { vipGoal(bots, s, b, v.round, v.vip); return; }
  if (v.round) { roundGoal(bots, s, b, v.round); return; }
  if (b.following) { b.following = false; b.goal = null; }
  const here = b.goal && Math.hypot(b.goal.x - s.x, b.goal.z - s.z);
  // Out of the battle area: drop any flank and head straight back in, to the nearest spot a
  // little way inside it, until back.
  if (s.oobMs > 0) {
    b.via = null;
    const area = allowedArea(state, map, s.team);
    if (area) {
      const m = brain.oobMargin ?? 15;
      const x = Math.min(area[2] - m, Math.max(area[0] + m, s.x)), z = Math.min(area[3] - m, Math.max(area[1] + m, s.z));
      b.goal = { x, y: columnTop(map, x, z), z };
      b.goalPoint = null;
      return;
    }
  }
  if (mode.points && state.points.length) {
    const open = state.points.filter((p) => !p.locked);
    const point = b.goalPoint && open.find((p) => p.id === b.goalPoint);
    const done = point && point.owner === s.team && !point.contested && !b.defending;
    const sq = v.squad, follows = sq && sq.leader !== s.id && sq.order;
    const newOrder = follows && b.orderAt !== sq.order.atMs;
    if (!point || !b.goal || done || newOrder || (b.defending && next(b.rng) < 0.02)) {
      const wanted = open.filter((p) => p.owner !== s.team || p.contested);
      let chosen;
      const ordered = follows && open.find((p) => p.id === sq.order.point);
      if (follows) b.orderAt = sq.order.atMs;
      if (ordered && next(b.rng) < (brain.squad?.followChance ?? 0)) {
        // Follow the squad's order.
        chosen = ordered;
        b.defending = sq.order.type === 'defend';
        b.via = null;
      } else if (!wanted.length || next(b.rng) < brain.defendChance) {
        chosen = open[Math.floor(next(b.rng) * open.length)];
        b.defending = true;
      } else {
        // Nearer points are likelier, but not certain, so bots spread out.
        const scored = wanted.map((p) => ({ p, w: 1 / (10 + Math.hypot(p.x - s.x, p.z - s.z)) }));
        let roll = next(b.rng) * scored.reduce((a, x) => a + x.w, 0);
        chosen = scored.find((x) => (roll -= x.w) <= 0)?.p ?? scored[0].p;
        b.defending = false;
        // Some attackers swing wide and come in from the side.
        b.via = null;
        if (next(b.rng) < brain.flankChance) {
          const ax = chosen.x - s.x, az = chosen.z - s.z, al = Math.hypot(ax, az) || 1;
          const side = next(b.rng) < 0.5 ? -1 : 1, off = brain.flankOffset;
          const vx = chosen.x - ax / al * off * 0.6 + (-az / al) * off * side, vz = chosen.z - az / al * off * 0.6 + (ax / al) * off * side;
          const area = allowedArea(state, map, s.team);
          if (vx > 2 && vz > 2 && vx < map.width - 2 && vz < map.depth - 2 && (!area || inRect(area, vx, vz))) b.via = { x: vx, y: columnTop(map, vx, vz), z: vz };
        }
      }
      b.goalPoint = chosen.id;
      // A leader's choice becomes the squad's order.
      if (sq && sq.leader === s.id) b.orderOut = { point: chosen.id, type: b.defending ? 'defend' : 'attack' };
      const a = next(b.rng) * Math.PI * 2, d = next(b.rng) * chosen.r * 0.7;
      b.goal = { x: chosen.x + Math.cos(a) * d, y: chosen.y, z: chosen.z + Math.sin(a) * d };
      // Defenders often watch the point from above: a roof, an upper floor or a ledge.
      if (b.defending && next(b.rng) < brain.perchChance) {
        const spots = perchesFor(bots, chosen);
        if (spots.length) b.goal = { ...spots[Math.floor(next(b.rng) * spots.length)] };
      }
    }
    return;
  }
  // Blight: the squad sticks close to the player (or to whoever is still standing).
  if (state.blight) {
    const lead = state.soldiers.find((o) => o.id === state.playerId && o.alive && !o.downed) ?? v.allies.find((a) => !a.downed && !a.isBot) ?? null;
    if (lead && (!b.goal || here > brain.squadSpread * 2 || Math.hypot(b.goal.x - lead.x, b.goal.z - lead.z) > brain.squadSpread * 1.5)) {
      const a = next(b.rng) * Math.PI * 2;
      b.goal = { x: lead.x + Math.cos(a) * brain.squadSpread, y: lead.y, z: lead.z + Math.sin(a) * brain.squadSpread };
    }
    if (lead) return;
  }
  // Deathmatch: head for the last enemy heard of, or roam between the map's points.
  const heard = v.enemies[0];
  if (heard && next(b.rng) < 0.3) { b.goal = { x: heard.x, y: heard.y, z: heard.z }; return; }
  if (!b.goal || here < 3) {
    const p = map.points[Math.floor(next(b.rng) * map.points.length)];
    b.goal = { x: p.x + range(b.rng, -8, 8), y: p.y, z: p.z + range(b.rng, -8, 8) };
  }
}

/**
 * A squad member moves with a living leader, in a loose formation behind and beside them
 * (bots.json squad.slots, metres to the side and behind the way the leader faces), spreading
 * wider when the leader is on an objective. The exception: when a human leader has ordered the
 * squad onto a point, the members go there instead (they come back when the leader orders
 * follow). With the leader dead or down, members carry on towards the squad's objective.
 * Returns true when it set the goal.
 */
function squadFollow(bots, state, s, b, v) {
  const { brain } = bots;
  const sq = v.squad, cfg = brain.squad;
  if (!sq || !cfg?.slots || sq.leader === s.id) return false;
  const lead = sq.lead;
  if (!lead || !lead.alive || lead.downed) return false;
  // A human leader's point order sends the squad there; a bot leader leads it there itself.
  if (sq.order && !lead.isBot) return false;
  const i = sq.members.filter((id) => id !== sq.leader).indexOf(s.id);
  const [side, back] = cfg.slots[Math.max(0, i) % cfg.slots.length];
  const onObjective = state.points.some((p) => !p.locked && Math.hypot(p.x - lead.x, p.z - lead.z) < p.r) ||
    (v.round?.sites ?? []).some((p) => Math.hypot(p.x - lead.x, p.z - lead.z) < (p.r ?? 6));
  const k = onObjective ? cfg.spreadOnObjective : 1;
  const fx = -Math.sin(lead.yaw), fz = -Math.cos(lead.yaw), rx = Math.cos(lead.yaw), rz = -Math.sin(lead.yaw);
  const x = lead.x + (rx * side - fx * back) * k, z = lead.z + (rz * side - fz * back) * k;
  // Move the goal only when the slot has moved on (no twitching while the leader turns on the spot).
  if (!b.goal || !b.following || Math.hypot(b.goal.x - x, b.goal.z - z) > cfg.regoal) {
    b.goal = { x, y: lead.y, z };
    b.via = null;
  }
  b.following = true;
  b.goalPoint = null;
  b.defending = onObjective;
  return true;
}

/**
 * VIP Escort: the VIP heads for extraction; escorts move with the VIP, a few metres ahead towards
 * the ring; hunters split between holding the ring and going after the VIP.
 */
function vipGoal(bots, s, b, r, vip) {
  if (b.roundN !== r.n) { b.roundN = r.n; b.hunter = next(b.rng) < 0.5; b.goal = null; b.via = null; }
  if (r.phase !== 'live') { b.goal = null; return; }
  const ex = r.sites[0];
  if (s.team === r.attackers) {
    if (s.id === vip.id) { b.goal = { x: ex.x, y: ex.y, z: ex.z }; return; }
    const dx = ex.x - vip.x, dz = ex.z - vip.z, dl = Math.hypot(dx, dz) || 1;
    const side = (s.id % 3) - 1;
    b.goal = { x: vip.x + dx / dl * 5 - dz / dl * side * 4, y: vip.y, z: vip.z + dz / dl * 5 + dx / dl * side * 4 };
    return;
  }
  if (b.hunter && vip.alive) { b.goal = { x: vip.x, y: vip.y, z: vip.z }; return; }
  if (!b.goal || b.goal.site !== ex.id) {
    const a = next(b.rng) * Math.PI * 2, d = 2 + next(b.rng) * 8;
    b.goal = { x: ex.x + Math.cos(a) * d, y: ex.y, z: ex.z + Math.sin(a) * d, site: ex.id };
    if (next(b.rng) < bots.brain.perchChance) { const spots = perchesFor(bots, ex); if (spots.length) b.goal = { ...spots[Math.floor(next(b.rng) * spots.length)], site: ex.id }; }
  }
}

/**
 * Search and Destroy: attackers pick a site each round and go to plant; once the charge is down
 * they guard it. Defenders hold the sites (often from above) and rush a planted charge to defuse it.
 */
function roundGoal(bots, s, b, r) {
  const { brain } = bots;
  if (b.roundN !== r.n) {
    b.roundN = r.n;
    b.siteId = r.sites[Math.floor(next(b.rng) * r.sites.length)].id;
    b.goal = null; b.via = null;
  }
  if (r.phase !== 'live') { b.goal = null; return; }
  const att = s.team === r.attackers;
  if (r.bomb && !r.bomb.defused) {
    if (att) {
      if (!b.goal || !b.guarding) { const a = next(b.rng) * Math.PI * 2, d = 3 + next(b.rng) * 6; b.goal = { x: r.bomb.x + Math.cos(a) * d, y: r.bomb.y, z: r.bomb.z + Math.sin(a) * d }; b.guarding = true; }
    } else b.goal = { x: r.bomb.x, y: r.bomb.y, z: r.bomb.z };
    return;
  }
  b.guarding = false;
  const site = r.sites.find((p) => p.id === b.siteId) ?? r.sites[0];
  if (att) { if (!b.goal || b.goal.site !== site.id) b.goal = { x: site.x + range(b.rng, -1.5, 1.5), y: site.y, z: site.z + range(b.rng, -1.5, 1.5), site: site.id }; return; }
  if (!b.goal || b.goal.site !== site.id) {
    const a = next(b.rng) * Math.PI * 2, d = next(b.rng) * site.r;
    b.goal = { x: site.x + Math.cos(a) * d, y: site.y, z: site.z + Math.sin(a) * d, site: site.id };
    if (next(b.rng) < brain.perchChance) { const spots = perchesFor(bots, site); if (spots.length) b.goal = { ...spots[Math.floor(next(b.rng) * spots.length)], site: site.id }; }
  }
}

/** The way to the bot's goal, read from a distance field built once per goal (over every level, ladders included). */
function steer(bots, state, s, b, goal = b.goal) {
  if (!goal) return null;
  const { map } = bots;
  const dx = goal.x - s.x, dz = goal.z - s.z;
  const dist = Math.hypot(dx, dz);
  const nav = navFor(bots);
  if (dist < 1.2 && Math.abs((goal.y ?? s.y) - s.y) < 1.5) return null;
  const gy = goal.y ?? 0;
  const lr = bots.large;
  let gx = goal.x, gz = goal.z, bound = Infinity, kind = '';
  if (lr && dist > lr.within) { gx = (Math.floor(gx / lr.cell) + 0.5) * lr.cell; gz = (Math.floor(gz / lr.cell) + 0.5) * lr.cell; kind = 'c'; }
  else if (lr) { bound = lr.bound; kind = 'n'; }
  const key = `${kind}${Math.floor(gx / map.tile)},${Math.floor(gz / map.tile)},${Math.round(gy)}`;
  let field = bots.fields.get(key);
  if (field) { bots.fields.delete(key); bots.fields.set(key, field); } else {
    // Only so many new long routes are worked out each tick (spikes at the start of a big match);
    // until its turn comes a bot heads straight for its goal. Short searches near the goal are cheap.
    if (bound === Infinity) {
      if (bots.newFields <= 0) return { x: dx / dist, z: dz / dist, far: dist > 25 };
      bots.newFields--;
    }
    field = fieldTo(nav, goalNode(nav, gx, gy, gz), bound, lr ? Float32Array : Float64Array);
    bots.fields.set(key, field);
    // Keep only the most recently used route fields.
    if (bots.fields.size > ((lr ? lr.maxFields : bots.brain.maxFields) ?? Infinity)) bots.fields.delete(bots.fields.keys().next().value);
  }
  const here = nodeAt(nav, s.x, s.y, s.z);
  const direct = { x: dx / dist, z: dz / dist, far: dist > 25 };
  if (here < 0 || field[here] >= 1e9) return direct;
  if (field[here] === 0) return { ...direct, crouch: !!nav.crouch[here] };
  const links = nav.out[here];
  let best = field[here], to = -1, type = 0;
  for (let i = 0; i < links.length; i += 3) {
    const v = field[links[i]] + links[i + 1] * 0.01;
    if (v < best) { best = v; to = links[i]; type = links[i + 2]; }
  }
  if (to < 0) return direct;
  const t = map.tile, k = Math.floor(to / 3), c = k % map.w, r = (k - c) / map.w;
  let tx = (c + 0.5) * t - s.x, tz = (r + 0.5) * t - s.z;
  if (type === LADDER) {
    // Walk to the foot of the ladder, then push into the wall to climb.
    const l = map.ladders.find((q) => q.c === Math.floor(s.x / t) && q.r === Math.floor(s.z / t));
    if (l) {
      const fx = l.x - l.dx * 0.45 - s.x, fz = l.z - l.dz * 0.45 - s.z;
      if (Math.hypot(fx, fz) > 0.35 && s.y < l.base + 0.3) { tx = fx; tz = fz; } else { tx = l.dx; tz = l.dz; }
    }
  }
  const n = Math.hypot(tx, tz) || 1;
  return { x: tx / n, z: tz / n, far: dist > 25, jump: type === JUMP, crouch: !!nav.crouch[to] || !!nav.crouch[here] };
}

/** High places with a clear view of a point that can be reached from it (worked out once per map state). */
function perchesFor(bots, p) {
  const nav = navFor(bots);
  const { map } = bots;
  const brain = bots.brain;
  bots.perches ??= new Map();
  const key = `${p.id}:${nav.built}`;
  if (bots.perches.has(key)) return bots.perches.get(key);
  const t = map.tile, out = [];
  const from = goalNode(nav, p.x, p.y ?? 0, p.z);
  // One search outwards from the point (bounded) says which perches can be reached from it.
  const reach = fieldFrom(nav, from, brain.perchRange * (brain.perchRouteMul ?? 4));
  // Only the tiles within perchRange of the point (on a big map, a small corner of it).
  const c0 = Math.max(0, Math.floor((p.x - brain.perchRange) / t)), c1 = Math.min(map.w - 1, Math.floor((p.x + brain.perchRange) / t));
  const r0 = Math.max(0, Math.floor((p.z - brain.perchRange) / t)), r1 = Math.min(map.h - 1, Math.floor((p.z + brain.perchRange) / t));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) for (let L = 0; L < 3; L++) {
    const n = (r * map.w + c) * 3 + L;
    const y = nav.y[n];
    if (Number.isNaN(y) || y < (p.y ?? 0) + brain.perchAbove || nav.crouch[n]) continue;
    const x = (c + 0.5) * t, z = (r + 0.5) * t;
    if (Math.hypot(x - p.x, z - p.z) > brain.perchRange) continue;
    if (!lineClear(map, x, y + 1.3, z, p.x, (p.y ?? 0) + 1, p.z)) continue;
    if (reach[n] >= 1e9) continue;
    out.push({ x, y, z, perch: true });
  }
  bots.perches.set(key, out);
  return out;
}

/** The navigation links, rebuilt when cover is built or broken (and old routes forgotten). */
function navFor(bots) {
  const { map } = bots;
  if (!bots.nav || bots.nav.version !== map.version) {
    // A few tiles changed: patch the links there and keep the routes worked out so far (a
    // broken crate only opens ways). Otherwise rebuild everything and forget the routes.
    if (!bots.nav || !patchNav(bots.nav)) {
      bots.nav = buildNav(map);
      bots.fields.clear();
    }
    packed(bots.nav);
  }
  return bots.nav;
}

/**
 * The look-up angle that lobs a smoke grenade so it comes to rest about dist metres
 * ahead on flat ground. It replays the rules' own throw (match.js throwFrom and
 * stepGrenades: speed, lift, gravity, bounces) for each angle and keeps the best.
 */
export function throwPitch(rules, dist, eye) {
  const gr = rules.game.grenade;
  const fuse = rules.loadouts.gadgets.smoke?.fuseMs ?? gr.fuseMs;
  const sec = 1 / rules.game.tickRate;
  let best = -1.2, bestErr = Infinity;
  for (let p = -1.4; p <= 0.6; p += 0.02) {
    const cp = Math.cos(p);
    const dy = Math.sin(p) + gr.upward, n = Math.hypot(cp, dy);
    let x = (cp / n) * 0.4, y = eye, vx = (cp / n) * gr.throwSpeed, vy = (dy / n) * gr.throwSpeed;
    for (let t = 0; t < fuse; t += sec * 1000) {
      vy -= gr.gravity * sec;
      x += vx * sec; y += vy * sec;
      if (y < 0.06) { y = 0.06; vy = -vy * gr.bounce; vx *= 0.6; }
    }
    const err = Math.abs(x - dist);
    if (err < bestErr) { bestErr = err; best = p; }
  }
  return best;
}


export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
