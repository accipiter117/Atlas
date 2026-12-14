// The shooter's rules. A match is plain data; step() moves it on one tick
// using one command per soldier (the player's keys, or a bot's choices; both
// look the same). No screen, clock or loose dice here, so a match replays
// exactly from its seed and command log, in the browser or in Node.

import { buildMap, circleBlocked, raycast, lineClear, heightAt } from './map.js';
import { makeRng, next, range, pick } from './rng.js';

const DEG = Math.PI / 180;

/**
 * rules: { game, classes, modes, factions, maps, mapOrder } as loaded from fps/rules.
 * setup: { seed, mode, map, playerTeam (0, 1 or -1 to watch), playerClass, playerName }
 */
export function createMatch(rules, setup) {
  const g = rules.game;
  const mapId = rules.maps[setup.map] ? setup.map : rules.mapOrder[0];
  const map = buildMap(rules.maps[mapId]);
  const mode = rules.modes.modes[setup.mode];
  if (!mode) throw new Error(`unknown mode ${setup.mode}`);
  const rng = makeRng(setup.seed);
  const teamSize = setup.teamSize ?? g.teamSize;
  const state = {
    tick: 0, timeMs: 0, seed: setup.seed, rng, modeId: setup.mode, mapId, over: false, winner: -1,
    dt: 1000 / g.tickRate,
    teams: rules.factions.order.map((side) => ({ side, tickets: mode.tickets ?? 0, kills: 0 })),
    soldiers: [],
    points: mode.points ? map.points.map((p) => ({ id: p.id, x: p.x, z: p.z, r: p.r, owner: -1, progress: 0, contested: false })) : [],
    grenades: [],
    events: [],
    bleedMs: 0,
    nextId: 1,
    playerId: -1,
    // Labelled difficulty handicap: bots' damage to the human player (bots.json damageMul).
    botDamageMul: setup.botDamageMul ?? 1,
  };
  const names = [0, 1].map((t) => [...rules.factions.sides[state.teams[t].side].callsigns]);
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < teamSize; i++) {
      const isPlayer = team === setup.playerTeam && i === 0;
      const classId = isPlayer ? setup.playerClass : g.botClassMix[i % g.botClassMix.length];
      const name = isPlayer ? setup.playerName : names[team].splice(Math.floor(next(rng) * names[team].length), 1)[0] ?? `Bot ${i}`;
      const s = newSoldier(state, team, classId, name, !isPlayer);
      if (isPlayer) state.playerId = s.id;
      spawn(state, rules, map, s, 'base');
    }
  }
  return { state, map };
}

function newSoldier(state, team, classId, name, isBot) {
  const s = {
    id: state.nextId++, team, name, isBot, classId, unit: null,
    alive: false, hp: 0, x: 0, z: 0, px: 0, pz: 0, yaw: 0, pitch: 0,
    stance: 'stand', stanceMs: 0, moving: 0, sprinting: false, ads: false,
    mag: 0, reserve: 0, reloadMs: 0, fireMs: 0, bloom: 0, trigger: false,
    slot: 0, stash: { mag: 0, reserve: 0 }, switchMs: 0, cover: 0, peek: false,
    charges: 0, abilityMs: 0, lastHurtMs: -1e9, lastAttacker: -1, protectMs: 0,
    respawnMs: 0, deathMs: 0, killedBy: -1, lastShotMs: -1e9,
    kills: 0, deaths: 0, caps: 0,
  };
  state.soldiers.push(s);
  return s;
}

/** The weapon in the soldier's hands: slot 0 is the class's primary, slot 1 its sidearm. */
export function weaponOf(rules, s) {
  const cls = rules.classes.classes[s.classId];
  return rules.classes.weapons[s.slot === 1 && cls.secondary ? cls.secondary : cls.weapon];
}

/** Eye height: the stance's, or just over the cover when peeking over it. */
export function eyeOf(rules, s) {
  const so = rules.game.soldier;
  if (s.cover > 0 && s.peek) return s.cover + so.peek.eyeAbove;
  return so.stances[s.stance].eye;
}

/** How tall a target the soldier is: behind cover only the top of the head shows, more when peeking. */
export function heightOf(rules, s) {
  const so = rules.game.soldier;
  if (s.cover > 0) return s.cover + (s.peek ? so.peek.exposed : so.peek.hidden);
  return so.stances[s.stance].height;
}

/** Low cover in front of a crouching soldier (the tallest within reach), or 0. */
function coverAhead(rules, map, s) {
  const pk = rules.game.soldier.peek;
  let best = 0;
  for (const d of pk.look) {
    const h = heightAt(map, s.x - Math.sin(s.yaw) * d, s.z - Math.cos(s.yaw) * d);
    if (h >= pk.minCover && h <= pk.maxCover) best = Math.max(best, h);
  }
  return best;
}

/** Where a dead soldier of this team may deploy: 'base' and any point the team holds. */
export function spawnOptions(state, rules, team) {
  const mode = rules.modes.modes[state.modeId];
  const opts = ['base'];
  if (mode.spawnAtPoints) for (const p of state.points) if (p.owner === team && !p.contested) opts.push(p.id);
  return opts;
}

function spawn(state, rules, map, s, where) {
  const g = rules.game;
  const rng = state.rng;
  let x, z;
  const point = state.points.find((p) => p.id === where && p.owner === s.team && !p.contested);
  for (let tries = 0; tries < 30; tries++) {
    if (point) {
      const a = next(rng) * Math.PI * 2;
      const d = point.r * 0.6 + next(rng) * 3;
      x = point.x + Math.cos(a) * d; z = point.z + Math.sin(a) * d;
    } else {
      const base = pick(rng, map.spawns[s.team]);
      x = base.x + range(rng, -0.6, 0.6); z = base.z + range(rng, -0.6, 0.6);
    }
    if (!circleBlocked(map, x, z, g.soldier.radius)) break;
  }
  const variants = rules.factions.sides[state.teams[s.team].side].classes[s.classId];
  if (!s.unit || !variants.includes(s.unit)) s.unit = pick(rng, variants);
  s.slot = 0;
  const w = weaponOf(rules, s);
  const side = rules.classes.classes[s.classId].secondary;
  const sw = side ? rules.classes.weapons[side] : null;
  const ab = rules.classes.classes[s.classId].ability;
  Object.assign(s, {
    stash: { mag: sw ? sw.mag : 0, reserve: sw ? sw.reserve : 0 }, switchMs: 0, cover: 0, peek: false,
    alive: true, hp: g.soldier.health, x, z, px: x, pz: z,
    yaw: Math.atan2(-(map.width / 2 - x), -(map.depth / 2 - z)), pitch: 0,
    stance: 'stand', stanceMs: 0, moving: 0, sprinting: false, ads: false,
    mag: w.mag, reserve: w.reserve, reloadMs: 0, fireMs: 0, bloom: 0, trigger: false,
    charges: ab ? rules.classes.abilities[ab].charges : 0, abilityMs: 0,
    lastHurtMs: -1e9, lastAttacker: -1, protectMs: g.soldier.spawnProtectMs, killedBy: -1,
  });
}

/** Move the match on one tick. cmds: Map of soldier id to command. */
export function step(state, rules, map, cmds) {
  if (state.over) return;
  const dt = state.dt;
  state.events = [];
  state.tick++;
  state.timeMs += dt;
  for (const s of state.soldiers) {
    s.px = s.x; s.pz = s.z;
    const cmd = cmds.get(s.id) ?? {};
    if (!s.alive) { stepDead(state, rules, map, s, cmd, dt); continue; }
    stepSoldier(state, rules, map, s, cmd, dt);
  }
  stepGrenades(state, rules, map, dt);
  for (const s of state.soldiers) {
    if (!s.alive) continue;
    const so = rules.game.soldier;
    if (state.timeMs - s.lastHurtMs > so.regenDelayMs && s.hp < so.regenCap) s.hp = Math.min(so.regenCap, s.hp + so.regenPerSecond * dt / 1000);
  }
  stepMode(state, rules, dt);
}

function stepDead(state, rules, map, s, cmd, dt) {
  s.respawnMs = Math.max(0, s.respawnMs - dt);
  if (s.respawnMs > 0 || !cmd.deploy || state.over) return;
  const cls = cmd.deploy.classId;
  if (cls && rules.classes.classes[cls] && cls !== s.classId) { s.classId = cls; s.unit = null; }
  const opts = spawnOptions(state, rules, s.team);
  spawn(state, rules, map, s, opts.includes(cmd.deploy.spawn) ? cmd.deploy.spawn : 'base');
  state.events.push({ type: 'spawn', id: s.id });
}

function stepSoldier(state, rules, map, s, cmd, dt) {
  const g = rules.game;
  const so = g.soldier;
  const cls = rules.classes.classes[s.classId];
  s.protectMs = Math.max(0, s.protectMs - dt);

  // Switch weapon: the other weapon's ammunition is kept aside; a short pause while you swap.
  s.switchMs = Math.max(0, s.switchMs - dt);
  if ((cmd.slot === 0 || cmd.slot === 1) && cmd.slot !== s.slot && cls.secondary) {
    const held = { mag: s.mag, reserve: s.reserve };
    s.mag = s.stash.mag; s.reserve = s.stash.reserve; s.stash = held;
    s.slot = cmd.slot;
    s.switchMs = so.switchMs; s.reloadMs = 0; s.bloom = 0;
  }
  const w = weaponOf(rules, s);

  // Look.
  if (Number.isFinite(cmd.yaw)) s.yaw = cmd.yaw;
  if (Number.isFinite(cmd.pitch)) s.pitch = Math.max(-g.lookPitchMax, Math.min(g.lookPitchMax, cmd.pitch));

  // Stance.
  s.stanceMs = Math.max(0, s.stanceMs - dt);
  const want = so.stances[cmd.stance] ? cmd.stance : s.stance;
  if (want !== s.stance && s.stanceMs <= 0) { s.stance = want; s.stanceMs = so.stanceChangeMs; }
  const st = so.stances[s.stance];

  // Peek: crouched behind low cover you are hidden; aiming or firing raises you over it.
  s.cover = s.stance === 'crouch' && s.stanceMs <= 0 ? coverAhead(rules, map, s) : 0;
  s.peek = s.cover > 0 && (!!cmd.ads || !!cmd.fire || state.timeMs - s.lastShotMs < so.peek.holdMs);

  // Move.
  const mx = clamp1(cmd.mx), mz = clamp1(cmd.mz);
  const len = Math.hypot(mx, mz);
  s.ads = !!cmd.ads && s.reloadMs <= 0 && s.switchMs <= 0;
  s.sprinting = !!cmd.sprint && s.stance === 'stand' && mz > 0.3 && !s.ads && !cmd.fire;
  let speed = (s.sprinting ? so.sprintSpeed : st.speed) * cls.speedMul;
  if (s.ads) speed *= so.adsSpeedMul;
  s.moving = 0;
  if (len > 0.01) {
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    const k = speed * dt / 1000 / Math.max(1, len);
    const vx = (fx * mz + rx * mx) * k, vz = (fz * mz + rz * mx) * k;
    const steps = Math.ceil(Math.hypot(vx, vz) / 0.08) || 1;
    for (let i = 0; i < steps; i++) {
      if (!circleBlocked(map, s.x + vx / steps, s.z, so.radius)) s.x += vx / steps;
      if (!circleBlocked(map, s.x, s.z + vz / steps, so.radius)) s.z += vz / steps;
    }
    s.moving = Math.hypot(s.x - s.px, s.z - s.pz) / (dt / 1000);
  }

  // Reload.
  if (s.reloadMs > 0) {
    s.reloadMs -= dt;
    if (s.reloadMs <= 0) {
      const take = Math.min(w.mag - s.mag, s.reserve);
      s.mag += take; s.reserve -= take; s.reloadMs = 0;
    }
  } else if ((cmd.reload || s.mag === 0) && s.mag < w.mag && s.reserve > 0) {
    s.reloadMs = w.reloadMs; s.ads = false;
  }

  // Fire.
  s.fireMs = Math.max(-dt, s.fireMs - dt);
  s.bloom = Math.max(0, s.bloom - w.spread.recover * dt / 1000);
  const pulled = !!cmd.fire && (w.auto || !s.trigger);
  s.trigger = !!cmd.fire;
  if (pulled && s.fireMs <= 0 && s.reloadMs <= 0 && s.switchMs <= 0 && s.mag > 0 && !s.sprinting && s.stanceMs <= 0) {
    fire(state, rules, map, s, w, cls);
    s.fireMs += 60000 / w.rpm;
  }
  if (s.fireMs < 0) s.fireMs = 0;

  // Ability.
  const abId = cls.ability;
  if (abId) {
    const ab = rules.classes.abilities[abId];
    if (s.charges < ab.charges) {
      s.abilityMs += dt;
      if (s.abilityMs >= ab.cooldownMs) { s.charges++; s.abilityMs = 0; }
    }
    if (cmd.ability && s.charges > 0) { useAbility(state, rules, s, abId, ab); s.charges--; }
  }
}

function clamp1(v) { return Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0; }


function fire(state, rules, map, s, w, cls) {
  const so = rules.game.soldier;
  const st = so.stances[s.stance];
  s.mag--;
  s.lastShotMs = state.timeMs;
  const brace = s.stance === 'stand' ? 1 : cls.braceSpreadMul;
  const moveFrac = Math.min(1, s.moving / so.stances.stand.speed);
  const spread = ((s.ads ? w.spread.ads : w.spread.hip) * st.spread * brace + w.spread.move * moveFrac + s.bloom) * DEG;
  s.bloom = Math.min(w.spread.bloomMax, s.bloom + w.spread.bloom);
  const ox = s.x, oy = eyeOf(rules, s), oz = s.z;
  for (let p = 0; p < w.pellets; p++) {
    const a = next(state.rng) * Math.PI * 2;
    const r = Math.sqrt(next(state.rng)) * spread;
    const yaw = s.yaw + Math.cos(a) * r;
    const pitch = s.pitch + Math.sin(a) * r;
    const cp = Math.cos(pitch);
    const dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp;
    const wall = raycast(map, ox, oy, oz, dx, dy, dz, w.range);
    let best = wall, target = null, head = false;
    for (const o of state.soldiers) {
      if (!o.alive || o.team === s.team) continue;
      const oh = heightOf(rules, o);
      const hit = rayCylinder(ox, oy, oz, dx, dy, dz, o.x, o.z, 0.42, oh);
      if (hit && hit.t < best) { best = hit.t; target = o; head = o.stance !== 'prone' && hit.y >= oh - so.headZone; }
    }
    const ex = ox + dx * best, ey = oy + dy * best, ez = oz + dz * best;
    state.events.push({ type: 'shot', id: s.id, x: ox, y: oy, z: oz, ex, ey, ez, hit: !!target, pellet: p });
    if (target) {
      const fall = best <= w.falloffStart ? 1 : 1 - (1 - w.falloffMin) * Math.min(1, (best - w.falloffStart) / Math.max(1, w.range - w.falloffStart));
      damage(state, rules, target, s, w.damage * fall * (head ? so.headMul : 1), head, { x: ex, y: ey, z: ez, dx, dy, dz });
    }
  }
}

/** Ray against an upright cylinder standing on the ground. Returns { t, y } or null. */
export function rayCylinder(ox, oy, oz, dx, dy, dz, cx, cz, rad, height) {
  const fx = ox - cx, fz = oz - cz;
  const a = dx * dx + dz * dz;
  let t0, t1;
  if (a < 1e-9) {
    if (fx * fx + fz * fz > rad * rad) return null;
    t0 = -Infinity; t1 = Infinity;
  } else {
    const b = 2 * (fx * dx + fz * dz);
    const c = fx * fx + fz * fz - rad * rad;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    t0 = (-b - sq) / (2 * a); t1 = (-b + sq) / (2 * a);
  }
  let y0, y1;
  if (Math.abs(dy) < 1e-9) {
    if (oy < 0 || oy > height) return null;
    y0 = -Infinity; y1 = Infinity;
  } else {
    const ta = (0 - oy) / dy, tb = (height - oy) / dy;
    y0 = Math.min(ta, tb); y1 = Math.max(ta, tb);
  }
  const enter = Math.max(t0, y0, 0), exit = Math.min(t1, y1);
  if (enter > exit) return null;
  return { t: enter, y: oy + dy * enter };
}

function damage(state, rules, target, attacker, amount, head, at = null) {
  if (!target.alive || target.protectMs > 0 || state.over) return;
  if (attacker?.isBot && !target.isBot) amount *= state.botDamageMul;
  target.hp -= amount;
  target.lastHurtMs = state.timeMs;
  target.lastAttacker = attacker ? attacker.id : -1;
  state.events.push({ type: 'hit', id: target.id, by: attacker ? attacker.id : -1, amount, head, ...(at ? { at } : {}) });
  if (target.hp > 0) return;
  target.hp = 0;
  target.alive = false;
  target.deaths++;
  target.deathMs = state.timeMs;
  target.killedBy = attacker ? attacker.id : -1;
  target.respawnMs = rules.game.soldier.respawnMs;
  target.reloadMs = 0;
  const mode = rules.modes.modes[state.modeId];
  if (attacker && attacker.team !== target.team) { attacker.kills++; state.teams[attacker.team].kills++; }
  if (mode.ticketPerDeath) state.teams[target.team].tickets = Math.max(0, state.teams[target.team].tickets - mode.ticketPerDeath);
  state.events.push({ type: 'kill', id: target.id, by: target.killedBy, head });
}

function useAbility(state, rules, s, abId, ab) {
  const so = rules.game.soldier;
  if (abId === 'grenade') {
    const gr = rules.game.grenade;
    const cp = Math.cos(s.pitch);
    const dx = -Math.sin(s.yaw) * cp, dy = Math.sin(s.pitch) + gr.upward, dz = -Math.cos(s.yaw) * cp;
    const n = Math.hypot(dx, dy, dz);
    state.grenades.push({ id: state.nextId++, owner: s.id, team: s.team, x: s.x + dx / n * 0.4, y: eyeOf(rules, s), z: s.z + dz / n * 0.4, vx: dx / n * gr.throwSpeed, vy: dy / n * gr.throwSpeed, vz: dz / n * gr.throwSpeed, fuseMs: gr.fuseMs });
    state.events.push({ type: 'throw', id: s.id });
    return;
  }
  for (const o of state.soldiers) {
    if (!o.alive || o.team !== s.team || Math.hypot(o.x - s.x, o.z - s.z) > ab.radius) continue;
    if (abId === 'heal') o.hp = Math.min(so.health, o.hp + ab.amount);
    if (abId === 'resupply') {
      const w = weaponOf(rules, o);
      o.reserve = Math.min(w.reserve, o.reserve + w.mag * ab.mags);
      const c = rules.classes.classes[o.classId];
      const other = rules.classes.weapons[o.slot === 1 ? c.weapon : c.secondary];
      if (other) o.stash.reserve = Math.min(other.reserve, o.stash.reserve + other.mag * ab.mags);
    }
  }
  state.events.push({ type: abId, id: s.id, x: s.x, z: s.z, r: ab.radius });
}

function stepGrenades(state, rules, map, dt) {
  const gr = rules.game.grenade;
  const sec = dt / 1000;
  const keep = [];
  for (const n of state.grenades) {
    n.vy -= gr.gravity * sec;
    const nx = n.x + n.vx * sec, nz = n.z + n.vz * sec;
    if (heightAt(map, nx, n.z) > n.y) { n.vx = -n.vx * gr.bounce; } else n.x = nx;
    if (heightAt(map, n.x, nz) > n.y) { n.vz = -n.vz * gr.bounce; } else n.z = nz;
    n.y += n.vy * sec;
    const floor = Math.max(0.06, heightAt(map, n.x, n.z) < 50 ? Math.min(heightAt(map, n.x, n.z), n.y + 0.2) : 0.06);
    if (n.y < floor) { n.y = floor; n.vy = -n.vy * gr.bounce; n.vx *= 0.6; n.vz *= 0.6; }
    n.fuseMs -= dt;
    if (n.fuseMs > 0) { keep.push(n); continue; }
    const thrower = state.soldiers.find((s) => s.id === n.owner) ?? null;
    state.events.push({ type: 'explode', x: n.x, y: n.y, z: n.z, r: gr.radius });
    for (const s of state.soldiers) {
      if (!s.alive || s.team === n.team) continue;
      const d = Math.hypot(s.x - n.x, s.z - n.z);
      if (d > gr.radius) continue;
      if (!lineClear(map, n.x, n.y + 0.3, n.z, s.x, 0.8, s.z)) continue;
      damage(state, rules, s, thrower, gr.damage * (1 - d / gr.radius), false);
    }
  }
  state.grenades = keep;
}

function stepMode(state, rules, dt) {
  const mode = rules.modes.modes[state.modeId];
  if (mode.points) {
    for (const p of state.points) {
      const weight = [0, 0];
      for (const s of state.soldiers) {
        if (s.alive && Math.hypot(s.x - p.x, s.z - p.z) <= p.r) weight[s.team] += rules.classes.classes[s.classId].captureWeight;
      }
      p.contested = weight[0] > 0 && weight[1] > 0;
      if (p.contested || (weight[0] === 0 && weight[1] === 0)) continue;
      const team = weight[0] > 0 ? 0 : 1;
      const dir = team === 0 ? -1 : 1;
      p.progress = Math.max(-1, Math.min(1, p.progress + dir * Math.min(weight[team], mode.captureMaxRate) * dt / mode.captureMs));
      if (p.owner !== -1 && p.owner !== team && (team === 0 ? p.progress < 0 : p.progress > 0)) {
        p.owner = -1;
        state.events.push({ type: 'neutral', point: p.id, team });
      }
      if (p.owner !== team && Math.abs(p.progress) >= 1) {
        p.owner = team;
        state.events.push({ type: 'capture', point: p.id, team });
        for (const s of state.soldiers) if (s.alive && s.team === team && Math.hypot(s.x - p.x, s.z - p.z) <= p.r) s.caps++;
      }
    }
    state.bleedMs += dt;
    if (state.bleedMs >= mode.bleedEveryMs) {
      state.bleedMs = 0;
      const held = [0, 1].map((t) => state.points.filter((p) => p.owner === t).length);
      if (held[0] !== held[1]) {
        const loser = held[0] > held[1] ? 1 : 0;
        state.teams[loser].tickets = Math.max(0, state.teams[loser].tickets - Math.abs(held[0] - held[1]));
      }
    }
    if (state.teams[0].tickets <= 0 || state.teams[1].tickets <= 0) {
      end(state, state.teams[0].tickets > state.teams[1].tickets ? 0 : state.teams[1].tickets > state.teams[0].tickets ? 1 : -1);
      return;
    }
  } else if (mode.scoreLimit) {
    for (let t = 0; t < 2; t++) if (state.teams[t].kills >= mode.scoreLimit) { end(state, t); return; }
  }
  if (state.timeMs >= mode.timeLimitMs) {
    const a = mode.points ? state.teams[0].tickets : state.teams[0].kills;
    const b = mode.points ? state.teams[1].tickets : state.teams[1].kills;
    end(state, a > b ? 0 : b > a ? 1 : -1);
  }
}

function end(state, winner) {
  state.over = true;
  state.winner = winner;
  state.events.push({ type: 'end', winner });
}

/**
 * What a soldier can know: itself, its team, the points and the enemies it
 * could see (clear line of sight within sightRange) or hear (within hearRange).
 * Bots read only this.
 */
export function view(state, rules, map, id, sightRange, hearRange) {
  const me = state.soldiers.find((s) => s.id === id);
  const eye = eyeOf(rules, me);
  const enemies = [];
  for (const o of state.soldiers) {
    if (!o.alive || o.team === me.team) continue;
    const d = Math.hypot(o.x - me.x, o.z - me.z);
    if (d > sightRange) continue;
    const oh = heightOf(rules, o);
    const seen = lineClear(map, me.x, eye, me.z, o.x, oh * 0.75, o.z) || lineClear(map, me.x, eye, me.z, o.x, oh * 0.95, o.z);
    const heard = d <= hearRange || (state.timeMs - o.lastShotMs < 400 && d <= hearRange * 3);
    if (seen || heard) enemies.push({ id: o.id, x: o.x, z: o.z, stance: o.stance, height: oh, dist: d, seen });
  }
  return {
    me, enemies,
    allies: state.soldiers.filter((s) => s.alive && s.team === me.team && s.id !== id),
    points: state.points,
    timeMs: state.timeMs,
  };
}
