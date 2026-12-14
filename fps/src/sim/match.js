// The shooter's rules. A match is plain data; step() moves it on one tick
// using one command per soldier (the player's keys, or a bot's choices; both
// look the same). No screen, clock or loose dice here, so a match replays
// exactly from its seed and command log, in the browser or in Node.

import { buildMap, circleBlocked, raycast, lineClear, heightAt } from './map.js';
import { makeRng, next, range, pick } from './rng.js';

const DEG = Math.PI / 180;

/**
 * rules: { game, classes, modes, factions, maps, mapOrder, loadouts } as loaded from fps/rules.
 * setup: { seed, mode, map, playerTeam (0, 1 or -1 to watch), playerClass, playerLoadout, playerName, teamSize, botDamageMul }
 */
export function createMatch(rules, setup) {
  const g = rules.game;
  const mapId = rules.maps[setup.map] ? setup.map : rules.mapOrder[0];
  const map = buildMap(rules.maps[mapId]);
  map.version = 0;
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
    grenades: [], smokes: [], mines: [], crates: [], beacons: [], builds: [],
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
      // Bots are dealt a random kit from their class's options; the player brings their own.
      s.loadout = isPlayer ? validLoadout(rules, classId, setup.playerLoadout) : randomLoadout(rules, classId, () => next(rng));
      if (isPlayer) state.playerId = s.id;
      spawn(state, rules, map, s, 'base');
    }
  }
  return { state, map };
}

function newSoldier(state, team, classId, name, isBot) {
  const s = {
    id: state.nextId++, team, name, isBot, classId, unit: null, loadout: null, mods: {},
    alive: false, downed: false, bleedMs: 0, reviveMs: 0, reviving: -1, reviveFor: -1, hp: 0, x: 0, z: 0, px: 0, pz: 0, yaw: 0, pitch: 0,
    stance: 'stand', stanceMs: 0, moving: 0, sprinting: false, ads: false,
    mag: 0, reserve: 0, reloadMs: 0, fireMs: 0, bloom: 0, trigger: false, burstLeft: 0,
    slot: 0, stash: { mag: 0, reserve: 0 }, switchMs: 0, cover: 0, peek: false,
    charges: 0, abilityMs: 0, gadgetCharges: 0, gadgetMs: 0,
    lastHurtMs: -1e9, lastAttacker: -1, protectMs: 0,
    respawnMs: 0, deathMs: 0, killedBy: -1, lastShotMs: -1e9, loudShotMs: -1e9,
    spottedUntil: [-1e9, -1e9], suppressedUntil: -1e9, boostUntil: -1e9,
    kills: 0, deaths: 0, caps: 0, revives: 0,
  };
  state.soldiers.push(s);
  return s;
}

/** A loadout made safe: anything not offered to the class falls back to the class default. */
export function validLoadout(rules, classId, lo) {
  const opt = rules.loadouts.classes[classId];
  const def = opt.default;
  const ok = (list, v, d) => (list.includes(v) ? v : d);
  const perks = Array.isArray(lo?.perks) ? lo.perks : [];
  // Attachments are kept per weapon, so swapping guns and back keeps each one's kit.
  const attach = {};
  for (const id of [...opt.weapons, ...opt.sidearms]) {
    const a = validAttach(rules, id, lo?.attach?.[id]);
    if (a) attach[id] = a;
  }
  return {
    weapon: ok(opt.weapons, lo?.weapon, def.weapon),
    sidearm: ok(opt.sidearms, lo?.sidearm, def.sidearm),
    gadget: ok(opt.gadgets, lo?.gadget, def.gadget),
    perks: [ok(rules.loadouts.generalPerks, perks[0], def.perks[0]), ok(opt.perks, perks[1], def.perks[1])],
    attach,
  };
}

/** The attachments that may go on this weapon, by slot. */
export function attachOptions(rules, weaponId) {
  const at = rules.loadouts.attachments;
  const kind = rules.classes.weapons[weaponId]?.model.kind;
  const out = {};
  if (!at || !kind) return out;
  for (const slot of at.slots) out[slot] = Object.keys(at.items).filter((id) => at.items[id].slot === slot && at.items[id].fits.includes(kind));
  return out;
}

/** Only attachments that exist, sit in their own slot and fit this weapon; null if none. */
function validAttach(rules, weaponId, a) {
  if (!a || typeof a !== 'object') return null;
  const opts = attachOptions(rules, weaponId);
  const out = {};
  for (const [slot, list] of Object.entries(opts)) if (list.includes(a[slot])) out[slot] = a[slot];
  return Object.keys(out).length ? out : null;
}

const armedCache = new WeakMap();
/**
 * A weapon with its attachments fitted: a copy of its numbers changed by each
 * attachment's mods, and its model changed by each attachment's look. Kept
 * once made, so the same kit is the same object every tick.
 */
export function armed(rules, weaponId, attach) {
  const base = rules.classes.weapons[weaponId];
  const at = rules.loadouts?.attachments;
  if (!base || !at || !attach) return base;
  const ids = at.slots.map((slot) => attach[slot]).filter((id) => at.items[id]);
  if (!ids.length) return base;
  let cache = armedCache.get(rules);
  if (!cache) { cache = new Map(); armedCache.set(rules, cache); }
  const key = `${weaponId}|${ids.join(',')}`;
  let w = cache.get(key);
  if (w) return w;
  const m = {};
  const model = { ...base.model };
  for (const id of ids) {
    const it = at.items[id];
    for (const [k, v] of Object.entries(it.mods ?? {})) {
      if (typeof v === 'boolean') m[k] = m[k] || v;
      else if (k.endsWith('Mul')) m[k] = (m[k] ?? 1) * v;
      else m[k] = v;
    }
    const look = it.look ?? {};
    if (look.sight) { model.sight = look.sight; model.scope = look.sight === 'scope'; }
    if (look.muzzle) model.muzzle = look.muzzle;
    if (look.barrelAdd) model.barrel = Math.max(0.04, (model.barrel ?? BARREL[model.kind] ?? 0.2) + look.barrelAdd);
    if (look.magScale) model.magScale = look.magScale;
    if (look.magStyle) model.mag = look.magStyle;
    if (look.magTab) model.magTab = true;
    if (look.under) model.under = look.under;
  }
  const mul = (k) => m[k] ?? 1;
  w = {
    ...base, model, attachKey: ids.join(','),
    damage: base.damage * mul('damageMul'),
    range: base.range * mul('rangeMul'),
    falloffStart: base.falloffStart * mul('falloffMul'),
    botRange: base.botRange * mul('rangeMul'),
    mag: Math.max(1, Math.round(base.mag * mul('magMul'))),
    reloadMs: base.reloadMs * mul('reloadMul'),
    kick: base.kick * mul('kickMul'),
    carryMul: (base.carryMul ?? 1) * mul('carryMul'),
    adsMoveMul: mul('adsMoveMul'),
    braceMul: mul('braceMul'),
    adsZoom: m.zoom ?? base.adsZoom,
    silent: !!(base.silent || m.silent),
    spread: {
      ...base.spread,
      ads: base.spread.ads * mul('adsSpreadMul'),
      hip: base.spread.hip * mul('hipSpreadMul'),
      move: base.spread.move * mul('moveSpreadMul'),
      bloom: base.spread.bloom * mul('bloomMul'),
    },
  };
  w.reserve = Math.max(base.reserve, w.mag * 2);
  cache.set(key, w);
  return w;
}
/** Barrel lengths the gun drawings use when a weapon does not give one. */
const BARREL = { rifle: 0.2, lmg: 0.3, dmr: 0.3, shotgun: 0.28 };

/** A random loadout from the class's options (for bots). rand returns 0 to 1. */
export function randomLoadout(rules, classId, rand) {
  const opt = rules.loadouts.classes[classId];
  const one = (list) => list[Math.floor(rand() * list.length) % list.length];
  const lo = { weapon: one(opt.weapons), sidearm: one(opt.sidearms), gadget: one(opt.gadgets), perks: [one(rules.loadouts.generalPerks), one(opt.perks)], attach: {} };
  // Bots fit about half the slots on their guns, at random.
  for (const id of [lo.weapon, lo.sidearm]) {
    const a = {};
    for (const [slot, list] of Object.entries(attachOptions(rules, id))) if (list.length && rand() < 0.5) a[slot] = one(list);
    lo.attach[id] = a;
  }
  return lo;
}

/** Perk modifiers merged: multipliers multiply, numbers add, flags combine. */
function mergeMods(rules, perks) {
  const m = {};
  for (const id of perks) {
    for (const [k, v] of Object.entries(rules.loadouts.perks[id]?.mods ?? {})) {
      if (typeof v === 'boolean') m[k] = m[k] || v;
      else if (k.endsWith('Mul')) m[k] = (m[k] ?? 1) * v;
      else if (k === 'regenCap') m[k] = Math.max(m[k] ?? 0, v);
      else m[k] = (m[k] ?? 0) + v;
    }
  }
  return m;
}
const mod = (s, k, d) => s.mods[k] ?? d;

/** The weapon in the soldier's hands: slot 0 is the main weapon, slot 1 the sidearm. */
export function weaponOf(rules, s) {
  const id = weaponIdOf(rules, s);
  return armed(rules, id, s.loadout?.attach?.[id]);
}

/** The id of the weapon in hand. */
export function weaponIdOf(rules, s) {
  const cls = rules.classes.classes[s.classId];
  return s.slot === 1 ? (s.loadout?.sidearm ?? cls.secondary) : (s.loadout?.weapon ?? cls.weapon);
}

/** Eye height: the stance's, or just over the cover when peeking over it. */
export function eyeOf(rules, s) {
  const so = rules.game.soldier;
  if (s.downed) return so.stances.prone.eye;
  if (s.cover > 0 && s.peek) return s.cover + so.peek.eyeAbove;
  return so.stances[s.stance].eye;
}

/** How tall a target the soldier is: behind cover only the top of the head shows, more when peeking. */
export function heightOf(rules, s) {
  const so = rules.game.soldier;
  if (s.downed) return so.stances.prone.height;
  if (s.cover > 0) return s.cover + (s.peek ? so.peek.exposed : so.peek.hidden);
  return so.stances[s.stance].height;
}

/** Up and fighting (alive and not lying wounded). */
export const active = (s) => s.alive && !s.downed;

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

/** Where a dead soldier of this team may deploy: 'base', any point the team holds, and rally beacons. */
export function spawnOptions(state, rules, team) {
  const mode = rules.modes.modes[state.modeId];
  const opts = ['base'];
  if (mode.spawnAtPoints) for (const p of state.points) if (p.owner === team && !p.contested) opts.push(p.id);
  for (const b of state.beacons) if (b.team === team) opts.push(`rally:${b.id}`);
  return opts;
}

function spawn(state, rules, map, s, where) {
  const g = rules.game;
  const rng = state.rng;
  let x, z;
  const point = state.points.find((p) => p.id === where && p.owner === s.team && !p.contested);
  const beacon = where.startsWith?.('rally:') ? state.beacons.find((b) => `rally:${b.id}` === where && b.team === s.team) : null;
  for (let tries = 0; tries < 30; tries++) {
    if (point) {
      const a = next(rng) * Math.PI * 2;
      const d = point.r * 0.6 + next(rng) * 3;
      x = point.x + Math.cos(a) * d; z = point.z + Math.sin(a) * d;
    } else if (beacon) {
      const a = next(rng) * Math.PI * 2;
      x = beacon.x + Math.cos(a) * 1.2; z = beacon.z + Math.sin(a) * 1.2;
    } else {
      const base = pick(rng, map.spawns[s.team]);
      x = base.x + range(rng, -0.6, 0.6); z = base.z + range(rng, -0.6, 0.6);
    }
    if (!circleBlocked(map, x, z, g.soldier.radius)) break;
  }
  const variants = rules.factions.sides[state.teams[s.team].side].classes[s.classId];
  if (!s.unit || !variants.includes(s.unit)) s.unit = pick(rng, variants);
  s.loadout = validLoadout(rules, s.classId, s.loadout);
  s.mods = mergeMods(rules, s.loadout.perks);
  const extra = mod(s, 'extraMags', 0);
  const w = armed(rules, s.loadout.weapon, s.loadout.attach?.[s.loadout.weapon]);
  const sw = armed(rules, s.loadout.sidearm, s.loadout.attach?.[s.loadout.sidearm]);
  const cls = rules.classes.classes[s.classId];
  const ab = cls.ability ? rules.classes.abilities[cls.ability] : null;
  const gd = rules.loadouts.gadgets[s.loadout.gadget];
  Object.assign(s, {
    slot: 0, stash: { mag: sw.mag, reserve: sw.reserve + sw.mag * extra }, switchMs: 0, cover: 0, peek: false,
    alive: true, downed: false, bleedMs: 0, reviveMs: 0, reviving: -1, reviveFor: -1, hp: g.soldier.health, x, z, px: x, pz: z,
    yaw: Math.atan2(-(map.width / 2 - x), -(map.depth / 2 - z)), pitch: 0,
    stance: 'stand', stanceMs: 0, moving: 0, sprinting: false, ads: false,
    mag: w.mag, reserve: w.reserve + w.mag * extra, reloadMs: 0, fireMs: 0, bloom: 0, trigger: false, burstLeft: 0,
    charges: ab ? ab.charges + (cls.ability === 'grenade' ? mod(s, 'chargesBonus', 0) : 0) : 0, abilityMs: 0,
    gadgetCharges: gd ? gd.charges : 0, gadgetMs: 0,
    lastHurtMs: -1e9, lastAttacker: -1, protectMs: g.soldier.spawnProtectMs, killedBy: -1,
    suppressedUntil: -1e9, boostUntil: -1e9,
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
    if (s.downed) { stepDowned(state, rules, s, cmd, dt); continue; }
    stepSoldier(state, rules, map, s, cmd, dt);
  }
  stepGrenades(state, rules, map, dt);
  stepPlaced(state, rules, map, dt);
  const so = rules.game.soldier;
  for (const s of state.soldiers) {
    if (!active(s)) continue;
    const cap = mod(s, 'regenCap', so.regenCap);
    const delay = so.regenDelayMs + mod(s, 'regenDelayDelta', 0);
    const officer = nearAura(state, rules, s);
    const rate = so.regenPerSecond * (officer ? mod(officer, 'auraRegenMul', 1) : 1);
    if (state.timeMs - s.lastHurtMs > delay && s.hp < cap) s.hp = Math.min(cap, s.hp + rate * dt / 1000);
  }
  stepMode(state, rules, dt);
}

/** An allied Officer within aura range (not the soldier itself), or null. */
function nearAura(state, rules, s) {
  for (const o of state.soldiers) {
    if (o === s || !active(o) || o.team !== s.team) continue;
    const aura = rules.classes.classes[o.classId].aura;
    if (aura && Math.hypot(o.x - s.x, o.z - s.z) <= aura.radius) return o;
  }
  return null;
}

function stepDead(state, rules, map, s, cmd, dt) {
  s.respawnMs = Math.max(0, s.respawnMs - dt);
  if (s.respawnMs > 0 || !cmd.deploy || state.over) return;
  const cls = cmd.deploy.classId;
  if (cls && rules.classes.classes[cls] && cls !== s.classId) { s.classId = cls; s.unit = null; s.loadout = null; }
  if (cmd.deploy.loadout) s.loadout = validLoadout(rules, s.classId, cmd.deploy.loadout);
  const opts = spawnOptions(state, rules, s.team);
  spawn(state, rules, map, s, opts.includes(cmd.deploy.spawn) ? cmd.deploy.spawn : 'base');
  state.events.push({ type: 'spawn', id: s.id });
}

/** Lying wounded: bleed out unless a medic revives you; you can give up and respawn. */
function stepDowned(state, rules, s, cmd, dt) {
  s.bleedMs -= dt;
  s.moving = 0;
  if (s.bleedMs <= 0 || cmd.giveUp) die(state, rules, s, true);
}

function stepSoldier(state, rules, map, s, cmd, dt) {
  const g = rules.game;
  const so = g.soldier;
  const cls = rules.classes.classes[s.classId];
  s.protectMs = Math.max(0, s.protectMs - dt);

  // Switch weapon: the other weapon's ammunition is kept aside; a short pause while you swap.
  s.switchMs = Math.max(0, s.switchMs - dt);
  if ((cmd.slot === 0 || cmd.slot === 1) && cmd.slot !== s.slot) {
    const held = { mag: s.mag, reserve: s.reserve };
    s.mag = s.stash.mag; s.reserve = s.stash.reserve; s.stash = held;
    s.slot = cmd.slot;
    s.switchMs = so.switchMs * mod(s, 'switchMul', 1); s.reloadMs = 0; s.bloom = 0; s.burstLeft = 0;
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

  // A medic heading for a wounded ally says so (cmd.reviveFor), so the wounded soldier can be told help is coming.
  const forId = cls.revive && Number.isInteger(cmd.reviveFor) ? cmd.reviveFor : -1;
  const patient = forId >= 0 ? state.soldiers.find((o) => o.id === forId && o.alive && o.downed && o.team === s.team) : null;
  const was = s.reviveFor;
  s.reviveFor = patient ? patient.id : -1;
  if (patient && was !== patient.id) state.events.push({ type: 'medicComing', id: patient.id, by: s.id });

  // Revive (medics): hold the revive key beside a downed ally.
  const reviving = cls.revive && cmd.revive ? reviveTarget(state, rules, s) : null;
  if (reviving && reviving.id === s.reviving) s.reviveMs += dt;
  else { s.reviving = reviving ? reviving.id : -1; s.reviveMs = reviving ? dt : 0; }
  if (reviving && s.reviveMs >= rules.loadouts.downed.reviveMs) {
    Object.assign(reviving, { downed: false, hp: rules.loadouts.downed.reviveHp, stance: 'crouch', protectMs: 1000, lastHurtMs: state.timeMs, bleedMs: 0 });
    s.revives++; s.reviveMs = 0; s.reviving = -1; s.reviveFor = -1;
    if (s.mods.boostMs) s.boostUntil = state.timeMs + s.mods.boostMs;
    state.events.push({ type: 'revive', id: reviving.id, by: s.id });
  }

  // Move (not while reviving).
  const mx = reviving ? 0 : clamp1(cmd.mx), mz = reviving ? 0 : clamp1(cmd.mz);
  const len = Math.hypot(mx, mz);
  s.ads = !!cmd.ads && s.reloadMs <= 0 && s.switchMs <= 0;
  s.sprinting = !!cmd.sprint && s.stance === 'stand' && mz > 0.3 && !s.ads && !cmd.fire;
  let speed = (s.sprinting ? so.sprintSpeed * mod(s, 'sprintMul', 1) : st.speed) * cls.speedMul * (w.carryMul ?? 1);
  if (s.ads) speed *= so.adsSpeedMul * (w.adsMoveMul ?? 1);
  if (state.timeMs < s.boostUntil) speed *= mod(s, 'boostMul', 1);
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

  // Reload (faster near an Officer, faster with perks).
  if (s.reloadMs > 0) {
    const officer = nearAura(state, rules, s);
    s.reloadMs -= dt / (officer ? rules.classes.classes[officer.classId].aura.reloadMul : 1);
    if (s.reloadMs <= 0) {
      const take = Math.min(w.mag - s.mag, s.reserve);
      s.mag += take; s.reserve -= take; s.reloadMs = 0;
    }
  } else if ((cmd.reload || s.mag === 0) && s.mag < w.mag && s.reserve > 0 && !reviving) {
    s.reloadMs = w.reloadMs * mod(s, 'reloadMul', 1); s.ads = false; s.burstLeft = 0;
  }

  // Fire: automatic, single shots, or three-round bursts.
  s.fireMs = Math.max(-dt, s.fireMs - dt);
  s.bloom = Math.max(0, s.bloom - w.spread.recover * dt / 1000);
  const pulled = !!cmd.fire && (w.auto || !s.trigger);
  s.trigger = !!cmd.fire;
  const ready = s.fireMs <= 0 && s.reloadMs <= 0 && s.switchMs <= 0 && s.mag > 0 && !s.sprinting && s.stanceMs <= 0 && !reviving;
  if (w.burst && pulled && ready && s.burstLeft === 0) s.burstLeft = w.burst;
  if (ready && (w.burst ? s.burstLeft > 0 : pulled)) {
    fire(state, rules, map, s, w, cls);
    if (w.burst) { s.burstLeft--; s.fireMs += s.burstLeft > 0 ? 60000 / w.burstRpm : 60000 / w.rpm; }
    else s.fireMs += 60000 / w.rpm;
  }
  if (s.mag === 0) s.burstLeft = 0;
  if (s.fireMs < 0) s.fireMs = 0;

  // Class ability (Q) and gadget (G).
  const cool = mod(s, 'cooldownMul', 1);
  const abId = cls.ability;
  if (abId) {
    const ab = rules.classes.abilities[abId];
    const maxCharges = ab.charges + (abId === 'grenade' ? mod(s, 'chargesBonus', 0) : 0);
    if (s.charges < maxCharges) {
      s.abilityMs += dt;
      if (s.abilityMs >= ab.cooldownMs * cool) { s.charges++; s.abilityMs = 0; }
    }
    if (cmd.ability && s.charges > 0 && useAbility(state, rules, map, s, abId, ab)) s.charges--;
  }
  const gid = s.loadout?.gadget;
  if (gid) {
    const gd = rules.loadouts.gadgets[gid];
    if (s.gadgetCharges < gd.charges) {
      s.gadgetMs += dt;
      if (s.gadgetMs >= gd.cooldownMs * cool) { s.gadgetCharges++; s.gadgetMs = 0; }
    }
    if (cmd.gadget && s.gadgetCharges > 0 && useGadget(state, rules, map, s, gid, gd)) s.gadgetCharges--;
  }
}

function reviveTarget(state, rules, s) {
  let best = null, bd = rules.loadouts.downed.reviveRange;
  for (const o of state.soldiers) {
    if (!o.alive || !o.downed || o.team !== s.team) continue;
    const d = Math.hypot(o.x - s.x, o.z - s.z);
    if (d <= bd) { best = o; bd = d; }
  }
  return best;
}

function clamp1(v) { return Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0; }

/** How close a line from (ox, oy, oz) along d for t metres passes to a point. */
function passDistance(ox, oy, oz, dx, dy, dz, t, px, py, pz) {
  const k = Math.max(0, Math.min(t, (px - ox) * dx + (py - oy) * dy + (pz - oz) * dz));
  return Math.hypot(ox + dx * k - px, oy + dy * k - py, oz + dz * k - pz);
}

function fire(state, rules, map, s, w, cls) {
  const so = rules.game.soldier;
  const st = so.stances[s.stance];
  s.mag--;
  s.lastShotMs = state.timeMs;
  const silent = !!(w.silent || s.mods.silent);
  if (!silent) s.loudShotMs = state.timeMs;
  const brace = s.stance === 'stand' ? 1 : cls.braceSpreadMul * (w.braceMul ?? 1);
  const moveFrac = Math.min(1, s.moving / so.stances.stand.speed);
  const aimSpread = s.ads ? w.spread.ads * mod(s, 'adsSpreadMul', 1) : w.spread.hip;
  const spread = (aimSpread * st.spread * brace + w.spread.move * moveFrac * mod(s, 'moveSpreadMul', 1) + s.bloom) * DEG;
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
      if (hit && hit.t < best) { best = hit.t; target = o; head = o.stance !== 'prone' && !o.downed && hit.y >= oh - so.headZone; }
    }
    const ex = ox + dx * best, ey = oy + dy * best, ez = oz + dz * best;
    state.events.push({ type: 'shot', id: s.id, x: ox, y: oy, z: oz, ex, ey, ez, hit: !!target, pellet: p, silent });
    // Suppression perk: a near miss throws off an enemy's aim for a moment.
    if (s.mods.suppressMs && p === 0) {
      for (const o of state.soldiers) {
        if (!active(o) || o.team === s.team || o === target) continue;
        if (passDistance(ox, oy, oz, dx, dy, dz, best, o.x, eyeOf(rules, o), o.z) < 1.5) o.suppressedUntil = state.timeMs + s.mods.suppressMs;
      }
    }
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
  // A wounded soldier on the ground is finished by any further hit.
  if (target.downed) {
    state.events.push({ type: 'hit', id: target.id, by: attacker ? attacker.id : -1, amount, head, ...(at ? { at } : {}) });
    die(state, rules, target, true);
    return;
  }
  target.hp -= amount;
  target.lastHurtMs = state.timeMs;
  target.lastAttacker = attacker ? attacker.id : -1;
  if (attacker?.mods.spotMs && attacker.team !== target.team) target.spottedUntil[attacker.team] = state.timeMs + attacker.mods.spotMs;
  state.events.push({ type: 'hit', id: target.id, by: attacker ? attacker.id : -1, amount, head, ...(at ? { at } : {}) });
  if (target.hp > 0) return;
  target.hp = 0;
  target.killedBy = attacker ? attacker.id : -1;
  if (attacker && attacker.team !== target.team) {
    attacker.kills++; state.teams[attacker.team].kills++;
    if (attacker.mods.scavenge) attacker.reserve += weaponOf(rules, attacker).mag;
  }
  // Downed: lying wounded for a while unless a medic comes, or killed outright by a headshot.
  if (rules.loadouts?.downed && !head) {
    Object.assign(target, { downed: true, downAtMs: state.timeMs, bleedMs: rules.loadouts.downed.bleedMs, reloadMs: 0, ads: false, sprinting: false, cover: 0, peek: false, burstLeft: 0, reviving: -1, reviveMs: 0, reviveFor: -1 });
    state.events.push({ type: 'down', id: target.id, by: target.killedBy });
    return;
  }
  die(state, rules, target, false, head);
}

/** Dead for good this life: lose a ticket and wait to deploy again. */
function die(state, rules, target, wasDown, head = false) {
  target.hp = 0;
  target.alive = false;
  target.downed = false;
  target.reviveFor = -1;
  target.deaths++;
  target.deathMs = wasDown ? target.downAtMs : state.timeMs;
  target.respawnMs = rules.game.soldier.respawnMs;
  target.reloadMs = 0;
  const mode = rules.modes.modes[state.modeId];
  if (mode.ticketPerDeath) state.teams[target.team].tickets = Math.max(0, state.teams[target.team].tickets - mode.ticketPerDeath);
  state.events.push({ type: 'kill', id: target.id, by: target.killedBy, head, wasDown });
}

function throwFrom(rules, s, kind, fuseMs) {
  const gr = rules.game.grenade;
  const cp = Math.cos(s.pitch);
  const dx = -Math.sin(s.yaw) * cp, dy = Math.sin(s.pitch) + gr.upward, dz = -Math.cos(s.yaw) * cp;
  const n = Math.hypot(dx, dy, dz);
  return { owner: s.id, team: s.team, kind, x: s.x + dx / n * 0.4, y: eyeOf(rules, s), z: s.z + dz / n * 0.4, vx: dx / n * gr.throwSpeed, vy: dy / n * gr.throwSpeed, vz: dz / n * gr.throwSpeed, fuseMs };
}

/** Q: the class ability. Returns false if it could not be used here. */
function useAbility(state, rules, map, s, abId, ab) {
  const so = rules.game.soldier;
  if (abId === 'grenade') {
    state.grenades.push({ id: state.nextId++, ...throwFrom(rules, s, 'frag', rules.game.grenade.fuseMs) });
    state.events.push({ type: 'throw', id: s.id });
    return true;
  }
  if (abId === 'rally') {
    const max = ab.beacons + mod(s, 'beaconBonus', 0);
    const mine = state.beacons.filter((b) => b.owner === s.id);
    if (mine.length >= max) state.beacons = state.beacons.filter((b) => b !== mine[0]);
    state.beacons.push({ id: state.nextId++, owner: s.id, team: s.team, x: s.x, z: s.z, threatMs: 0 });
    state.events.push({ type: 'rally', id: s.id, x: s.x, z: s.z });
    return true;
  }
  for (const o of state.soldiers) {
    if (!active(o) || o.team !== s.team || Math.hypot(o.x - s.x, o.z - s.z) > ab.radius) continue;
    if (abId === 'heal') o.hp = Math.min(so.health, o.hp + ab.amount);
    if (abId === 'resupply') resupply(rules, o, ab.mags);
  }
  if (abId === 'heal' && s.mods.boostMs) s.boostUntil = state.timeMs + s.mods.boostMs;
  state.events.push({ type: abId, id: s.id, x: s.x, z: s.z, r: ab.radius });
  return true;
}

/** Give a soldier more ammunition: mags magazines for each weapon, up to what they can carry. */
function resupply(rules, o, mags) {
  const w = weaponOf(rules, o);
  const extra = mod(o, 'extraMags', 0);
  o.reserve = Math.min(w.reserve + w.mag * extra, o.reserve + w.mag * mags);
  const lo = o.loadout;
  const otherId = o.slot === 1 ? lo.weapon : lo.sidearm;
  const other = armed(rules, otherId, lo.attach?.[otherId]);
  if (other) o.stash.reserve = Math.min(other.reserve + other.mag * extra, o.stash.reserve + other.mag * mags);
}

/** G: the loadout's gadget. Returns false if it could not be used here. */
function useGadget(state, rules, map, s, gid, gd) {
  const ahead = (d) => [s.x - Math.sin(s.yaw) * d, s.z - Math.cos(s.yaw) * d];
  if (gid === 'smoke' || gid === 'impact') {
    state.grenades.push({ id: state.nextId++, ...throwFrom(rules, s, gid, gid === 'smoke' ? gd.fuseMs : 3000) });
    state.events.push({ type: 'throw', id: s.id });
    return true;
  }
  if (gid === 'mine') {
    const [x, z] = ahead(0.8);
    if (circleBlocked(map, x, z, 0.2)) return false;
    const mine = state.mines.filter((m) => m.owner === s.id);
    if (mine.length >= gd.maxActive) state.mines = state.mines.filter((m) => m !== mine[0]);
    state.mines.push({ id: state.nextId++, owner: s.id, team: s.team, x, z, armMs: gd.armMs, fuseMs: -1 });
    state.events.push({ type: 'place', what: 'mine', id: s.id, x, z });
    return true;
  }
  if (gid === 'ammoCrate') {
    const [x, z] = ahead(0.8);
    if (circleBlocked(map, x, z, 0.3)) return false;
    state.crates = state.crates.filter((c) => c.owner !== s.id);
    state.crates.push({ id: state.nextId++, owner: s.id, team: s.team, x, z, leftMs: gd.lastMs, nextMs: 0 });
    state.events.push({ type: 'place', what: 'crate', id: s.id, x, z });
    return true;
  }
  if (gid === 'sandbags') {
    // One tile of sandbags on open ground just ahead, if nobody stands there.
    const [x, z] = ahead(1.6);
    const c = Math.floor(x / map.tile), r = Math.floor(z / map.tile);
    if (c < 0 || r < 0 || c >= map.w || r >= map.h) return false;
    const k = r * map.w + c;
    if (map.heights[k] > 0 || map.kinds[k] === 'spawn') return false;
    const x0 = c * map.tile, z0 = r * map.tile, pad = rules.game.soldier.radius;
    if (state.soldiers.some((o) => o.alive && o.x > x0 - pad && o.x < x0 + map.tile + pad && o.z > z0 - pad && o.z < z0 + map.tile + pad)) return false;
    const mine = state.builds.filter((b) => b.owner === s.id);
    if (mine.length >= gd.maxActive) unbuild(state, map, mine[0]);
    const b = { id: state.nextId++, owner: s.id, c, r, kind: map.kinds[k], yaw: s.yaw };
    map.heights[k] = gd.height; map.kinds[k] = 'sandbag'; map.version++;
    state.builds.push(b);
    state.events.push({ type: 'build', id: b.id, c, r, on: true, yaw: s.yaw });
    return true;
  }
  if (gid === 'traumaKit') {
    if (s.hp >= rules.game.soldier.health) return false;
    s.hp = rules.game.soldier.health;
    state.events.push({ type: 'heal', id: s.id, x: s.x, z: s.z, r: 1 });
    return true;
  }
  if (gid === 'ping') {
    // Recon: enemies in a cone ahead show on your team's minimap (and to its bots) for a few seconds, walls or not.
    for (const o of state.soldiers) {
      if (!active(o) || o.team === s.team) continue;
      const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz);
      if (d > gd.range) continue;
      let diff = Math.atan2(-dx, -dz) - s.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= gd.cone * DEG / 2) o.spottedUntil[s.team] = state.timeMs + gd.lastMs;
    }
    state.events.push({ type: 'ping', id: s.id, x: s.x, z: s.z, yaw: s.yaw, range: gd.range, cone: gd.cone });
    return true;
  }
  return false;
}

function unbuild(state, map, b) {
  const k = b.r * map.w + b.c;
  map.heights[k] = 0; map.kinds[k] = b.kind; map.version++;
  state.builds = state.builds.filter((x) => x !== b);
  state.events.push({ type: 'build', id: b.id, c: b.c, r: b.r, on: false });
}

/** An explosion: damages enemies of the thrower in the open, destroys rally beacons. */
function explode(state, rules, map, x, y, z, radius, dmg, team, ownerId) {
  const owner = state.soldiers.find((s) => s.id === ownerId) ?? null;
  state.events.push({ type: 'explode', x, y, z, r: radius });
  for (const s of state.soldiers) {
    if (!s.alive || s.team === team) continue;
    const d = Math.hypot(s.x - x, s.z - z);
    if (d > radius) continue;
    if (!lineClear(map, x, y + 0.3, z, s.x, 0.8, s.z)) continue;
    damage(state, rules, s, owner, dmg * (1 - d / radius), false);
  }
  const before = state.beacons.length;
  state.beacons = state.beacons.filter((b) => b.team === team || Math.hypot(b.x - x, b.z - z) > 3);
  if (state.beacons.length < before) state.events.push({ type: 'beaconLost' });
}

function stepGrenades(state, rules, map, dt) {
  const gr = rules.game.grenade;
  const gadgets = rules.loadouts?.gadgets ?? {};
  const sec = dt / 1000;
  const keep = [];
  for (const n of state.grenades) {
    n.vy -= gr.gravity * sec;
    let bounced = false;
    const nx = n.x + n.vx * sec, nz = n.z + n.vz * sec;
    if (heightAt(map, nx, n.z) > n.y) { n.vx = -n.vx * gr.bounce; bounced = true; } else n.x = nx;
    if (heightAt(map, n.x, nz) > n.y) { n.vz = -n.vz * gr.bounce; bounced = true; } else n.z = nz;
    n.y += n.vy * sec;
    const floor = Math.max(0.06, heightAt(map, n.x, n.z) < 50 ? Math.min(heightAt(map, n.x, n.z), n.y + 0.2) : 0.06);
    if (n.y < floor) { n.y = floor; n.vy = -n.vy * gr.bounce; n.vx *= 0.6; n.vz *= 0.6; bounced = true; }
    n.fuseMs -= dt;
    if (n.kind === 'impact' && bounced) n.fuseMs = 0;
    if (n.fuseMs > 0) { keep.push(n); continue; }
    if (n.kind === 'smoke') {
      const sm = gadgets.smoke;
      state.smokes.push({ id: n.id, x: n.x, y: Math.max(1.2, n.y), z: n.z, r: sm.radius, leftMs: sm.lastMs });
      state.events.push({ type: 'smoke', id: n.id, x: n.x, z: n.z, r: sm.radius });
    } else if (n.kind === 'impact') {
      const im = gadgets.impact;
      explode(state, rules, map, n.x, n.y, n.z, im.radius, im.damage, n.team, n.owner);
    } else {
      explode(state, rules, map, n.x, n.y, n.z, gr.radius, gr.damage, n.team, n.owner);
    }
  }
  state.grenades = keep;
}

/** Things soldiers leave on the field: smoke clouds, mines, ammo crates, rally beacons. */
function stepPlaced(state, rules, map, dt) {
  const gd = rules.loadouts?.gadgets ?? {};
  for (const sm of state.smokes) sm.leftMs -= dt;
  state.smokes = state.smokes.filter((sm) => sm.leftMs > 0);
  const keepMines = [];
  for (const m of state.mines) {
    m.armMs -= dt;
    if (m.armMs <= 0 && m.fuseMs < 0 && state.soldiers.some((s) => active(s) && s.team !== m.team && Math.hypot(s.x - m.x, s.z - m.z) <= gd.mine.trigger)) {
      m.fuseMs = gd.mine.delayMs;
      state.events.push({ type: 'mineClick', x: m.x, z: m.z });
    }
    if (m.fuseMs >= 0) {
      m.fuseMs -= dt;
      if (m.fuseMs <= 0) { explode(state, rules, map, m.x, 0.15, m.z, gd.mine.radius, gd.mine.damage, m.team, m.owner); continue; }
    }
    keepMines.push(m);
  }
  state.mines = keepMines;
  for (const c of state.crates) {
    c.leftMs -= dt; c.nextMs -= dt;
    if (c.nextMs <= 0) {
      c.nextMs = gd.ammoCrate.everyMs;
      for (const o of state.soldiers) if (active(o) && o.team === c.team && Math.hypot(o.x - c.x, o.z - c.z) <= gd.ammoCrate.radius) resupply(rules, o, 1);
    }
  }
  state.crates = state.crates.filter((c) => c.leftMs > 0);
  const ab = rules.classes.abilities.rally;
  if (ab) {
    const before = state.beacons.length;
    state.beacons = state.beacons.filter((b) => {
      const threat = state.soldiers.some((s) => active(s) && s.team !== b.team && Math.hypot(s.x - b.x, s.z - b.z) <= ab.destroyRadius);
      b.threatMs = threat ? b.threatMs + dt : 0;
      return b.threatMs < ab.destroyMs;
    });
    if (state.beacons.length < before) state.events.push({ type: 'beaconLost' });
  }
}

function stepMode(state, rules, dt) {
  const mode = rules.modes.modes[state.modeId];
  if (mode.points) {
    for (const p of state.points) {
      const weight = [0, 0];
      for (const s of state.soldiers) {
        if (active(s) && Math.hypot(s.x - p.x, s.z - p.z) <= p.r) weight[s.team] += rules.classes.classes[s.classId].captureWeight + mod(s, 'captureBonus', 0);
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
        for (const s of state.soldiers) if (active(s) && s.team === team && Math.hypot(s.x - p.x, s.z - p.z) <= p.r) s.caps++;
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

/** Does any smoke cloud lie across the line between two points? */
export function smokeBlocks(state, ax, ay, az, bx, by, bz) {
  if (!state.smokes.length) return false;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 1;
  for (const sm of state.smokes) {
    if (passDistance(ax, ay, az, dx / len, dy / len, dz / len, len, sm.x, sm.y, sm.z) < sm.r * 0.85) return true;
  }
  return false;
}

/**
 * What a soldier can know: itself, its team, the points and the enemies it
 * could see (clear line of sight within sightRange, not through smoke), hear
 * (within hearRange, less for light-footed soldiers) or that its team has
 * spotted. Wounded enemies on the ground are left out. Bots read only this.
 */
export function view(state, rules, map, id, sightRange, hearRange) {
  const me = state.soldiers.find((s) => s.id === id);
  const eye = eyeOf(rules, me);
  const enemies = [];
  for (const o of state.soldiers) {
    if (!active(o) || o.team === me.team) continue;
    const d = Math.hypot(o.x - me.x, o.z - me.z);
    const spotted = o.spottedUntil[me.team] > state.timeMs;
    if (d > sightRange && !spotted) continue;
    const oh = heightOf(rules, o);
    const clear = (h) => lineClear(map, me.x, eye, me.z, o.x, h, o.z) && !smokeBlocks(state, me.x, eye, me.z, o.x, h, o.z);
    const seen = d <= sightRange && (clear(oh * 0.75) || clear(oh * 0.95));
    const hear = hearRange * mod(o, 'hearMul', 1);
    const heard = d <= hear || (state.timeMs - o.loudShotMs < 400 && d <= hearRange * 3);
    if (seen || heard || spotted) enemies.push({ id: o.id, x: o.x, z: o.z, stance: o.stance, height: oh, dist: d, seen });
  }
  return {
    me, enemies,
    allies: state.soldiers.filter((s) => s.alive && s.team === me.team && s.id !== id),
    downedAllies: state.soldiers.filter((s) => s.alive && s.downed && s.team === me.team),
    points: state.points,
    timeMs: state.timeMs,
  };
}
