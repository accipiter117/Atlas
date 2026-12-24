// The shooter's rules. A match is plain data; step() moves it on one tick
// using one command per soldier (the player's keys, or a bot's choices; both
// look the same). No screen, clock or loose dice here, so a match replays
// exactly from its seed and command log, in the browser or in Node.

import { buildMap, inDeepWater, inRect, circleBlocked, blocked, floorUnder, wallCover, raycast, lineClear, columnTop, surfaceAt, wallBetween, ladderAt, groundAt, setTile, damageTile, damageWall, breakablesNear } from './map.js';
import { makeRng, next, range, pick } from './rng.js';
import { setupBlight, stepBlight, buy } from './blight.js';

const DEG = Math.PI / 180;

/**
 * rules: { game, classes, modes, factions, maps, mapOrder, loadouts, terrain } as loaded from fps/rules.
 * setup: { seed, mode, map, playerTeam (0, 1 or -1 to watch), playerClass, playerLoadout, playerName, teamSize, botDamageMul }
 */
export function createMatch(rules, setup) {
  const g = rules.game;
  const modeData = rules.modes.modes[setup.mode];
  const mapId = modeData?.practice && rules.maps[modeData.map] ? modeData.map : rules.maps[setup.map] ? setup.map : rules.mapOrder[0];
  const teamSize = setup.teamSize ?? g.teamSize;
  const map = buildMap(rules.maps[mapId], rules.terrain, setup.mode, teamSize);
  const mode = rules.modes.modes[setup.mode];
  if (!mode) throw new Error(`unknown mode ${setup.mode}`);
  const rng = makeRng(setup.seed);
  // Weather and time of day: as chosen, or picked by the match's dice for 'random'.
  const conds = rules.conditions;
  let conditionId = conds?.conditions[setup.conditions] ? setup.conditions : conds && setup.conditions === 'random' ? pick(rng, conds.order) : 'day';
  // A map may allow only some weather (its conditions list, such as a district that is always
  // night): anything else becomes one of its own (random picks among them, a set choice its first).
  const allowed = rules.maps?.[setup.map]?.conditions?.filter((c) => conds?.conditions[c]);
  if (allowed?.length && !allowed.includes(conditionId)) conditionId = setup.conditions === 'random' ? pick(rng, allowed) : allowed[0];
  const dark = !!conds?.conditions[conditionId]?.dark;
  const state = {
    tick: 0, timeMs: 0, seed: setup.seed, rng, modeId: setup.mode, mapId, conditionId, over: false, winner: -1,
    dt: 1000 / g.tickRate,
    teams: rules.factions.order.map((side) => ({ side, tickets: mode.tickets ?? 0, kills: 0 })),
    soldiers: [],
    // The battle area on a large map (see allowedArea), kept so rules without the map can use it.
    bounds: map.bounds,
    points: mode.points || mode.showPoints ? map.points.map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z, r: p.r, owner: -1, progress: 0, contested: false })) : [],
    grenades: [], smokes: [], flares: [], mines: [], crates: [], beacons: [], builds: [], drones: [],
    events: [],
    bleedMs: 0,
    nextId: 1,
    playerId: -1,
    // Labelled difficulty handicap: bots' damage to the human player (bots.json damageMul).
    botDamageMul: setup.botDamageMul ?? 1,
  };
  // Round modes (Search and Destroy): the Legion attacks first; sides swap every round.
  state.vipMode = !!mode.vip;
  if (mode.rounds) {
    state.roundWins = [0, 0];
    state.round = newRound(state, map, 1, 0);
  }
  if (mode.practice) { practice(state, rules, map, setup, mode); return { state, map }; }
  if (mode.blight) { setupBlight(state, rules, map, setup, mode, blightHelpers); makeSquads(state, rules, [0]); return { state, map }; }
  const names = [0, 1].map((t) => [...rules.factions.sides[state.teams[t].side].callsigns]);
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < teamSize; i++) {
      const isPlayer = team === setup.playerTeam && i === 0;
      const classId = isPlayer ? setup.playerClass : g.botClassMix[i % g.botClassMix.length];
      const name = isPlayer ? setup.playerName : names[team].splice(Math.floor(next(rng) * names[team].length), 1)[0] ?? `Bot ${i}`;
      const s = newSoldier(state, team, classId, name, !isPlayer);
      // Bots are dealt a random kit from their class's options; the player brings their own.
      s.loadout = isPlayer ? validLoadout(rules, classId, setup.playerLoadout) : randomLoadout(rules, classId, () => next(rng), dark);
      if (isPlayer) state.playerId = s.id;
      spawn(state, rules, map, s, 'base');
    }
  }
  makeSquads(state, rules);
  if (mode.sectors) setupFront(state, rules, map, mode);
  if (mode.vip) chooseVip(state);
  return { state, map };
}

/** A full load for both of a soldier's guns (Blight: the shop's ammo, and the bots' top-up at each break). */
function refill(rules, s) {
  const extra = mod(s, 'extraMags', 0);
  const w = armed(rules, s.loadout.weapon, s.loadout.attach?.[s.loadout.weapon]);
  const sw = s.loadout.sidearm ? armed(rules, s.loadout.sidearm, s.loadout.attach?.[s.loadout.sidearm]) : w;
  const main = { mag: w.mag, reserve: w.reserve + w.mag * extra }, side = { mag: sw.mag, reserve: sw.reserve + sw.mag * extra };
  if (s.slot === 1) { Object.assign(s, side); s.stash = main; } else { Object.assign(s, main); s.stash = side; }
  s.reloadMs = 0;
}

/** The rules Blight (sim/blight.js) borrows from here. */
const blightHelpers = {
  newSoldier: (...a) => newSoldier(...a), validLoadout: (...a) => validLoadout(...a), randomLoadout: (...a) => randomLoadout(...a),
  spawn: (...a) => spawn(...a), active: (x) => active(x), explode: (...a) => explode(...a), end: (...a) => end(...a),
  damage: (...a) => damage(...a), refill: (...a) => refill(...a),
  placeMine: (state, rules, map, s) => useGadget(state, rules, map, s, 'mine', rules.loadouts.gadgets.mine),
};

/**
 * Breakthrough: order the points into sectors (the map's sectors, else one point per sector,
 * nearest the attackers' base first), give the defenders every point, and open the first sector.
 */
function setupFront(state, rules, map, mode) {
  const att = mode.attackers ?? 0, def = 1 - att;
  const base = map.spawns[att];
  const bx = base.reduce((a, p) => a + p.x, 0) / base.length, bz = base.reduce((a, p) => a + p.z, 0) / base.length;
  const sectors = map.sectors ?? [...state.points].sort((a, b) => Math.hypot(a.x - bx, a.z - bz) - Math.hypot(b.x - bx, b.z - bz)).map((p) => [p.id]);
  // Tickets are set for a team size (ticketsFor); bigger battles get proportionally more.
  const size = state.soldiers.filter((s) => s.team === att && !s.dummy).length;
  const scale = mode.ticketsFor ? Math.max(1, size / mode.ticketsFor) : 1;
  // The clock allows timePerSectorMs for every sector (at least timeLimitMs in all).
  const timeLimitMs = Math.max(mode.timeLimitMs, sectors.length * (mode.timePerSectorMs ?? 0));
  state.front = { attackers: att, sector: 0, sectors, areas: map.sectorAreas, attackFromWest: bx < map.width / 2, ticketScale: scale, timeLimitMs, startTickets: Math.floor(mode.attackerTickets * scale) };
  state.teams[att].tickets = state.front.startTickets;
  state.teams[def].tickets = 0;
  for (const p of state.points) {
    p.owner = def; p.progress = def === 1 ? 1 : -1;
    p.locked = !sectors[0].includes(p.id);
  }
  // The defenders start dug in at the first sector's points, not back at their base.
  const first = sectors[0].filter((id) => state.points.some((p) => p.id === id));
  if (!first.length) return;
  let i = 0;
  for (const s of state.soldiers) if (s.team === def && !s.dummy) spawn(state, rules, map, s, first[i++ % first.length]);
}

/**
 * Split each team into squads (game.json squads): as many squads of at least `size` as the team
 * allows, the rest shared out so none is short (10 a side: two of five); a team smaller than
 * `size` is one squad. The human player leads their squad; otherwise the first to join leads.
 * Squads start with no order, which means: follow the leader.
 */
function makeSquads(state, rules, teams = [0, 1]) {
  const sq = rules.game.squads;
  state.squads ??= [];
  if (!sq) return;
  for (const team of teams) {
    const members = state.soldiers.filter((s) => s.team === team && !s.dummy);
    const me = members.findIndex((s) => s.id === state.playerId);
    if (me > 0) members.unshift(...members.splice(me, 1));
    if (!members.length) continue;
    const count = Math.max(1, Math.floor(members.length / sq.size));
    const each = Math.floor(members.length / count), extra = members.length % count;
    let at = 0;
    for (let k = 0; k < count; k++) {
      const group = members.slice(at, at + each + (k < extra ? 1 : 0));
      at += group.length;
      const squad = { id: state.squads.length, team, nameKey: sq.nameKeys[k % sq.nameKeys.length], members: group.map((m) => m.id), leader: group[0].id, order: null };
      state.squads.push(squad);
      for (const m of group) m.squad = squad.id;
    }
  }
}

/** A soldier's squad, or null. */
export function squadOf(state, s) {
  return s && s.squad >= 0 ? state.squads?.[s.squad] ?? null : null;
}

/**
 * A squad leader orders the squad to attack or defend a point, or to follow them (regroup).
 * Anyone else's order is ignored.
 */
function giveOrder(state, s, o) {
  const squad = squadOf(state, s);
  if (!squad || squad.leader !== s.id || !o) return;
  if (o.type === 'follow') {
    if (!squad.order) return;
    squad.order = null;
    state.events.push({ type: 'squadOrder', squad: squad.id, by: s.id, order: 'follow' });
    return;
  }
  if (o.type !== 'attack' && o.type !== 'defend') return;
  const p = state.points.find((q) => q.id === o.point && !q.locked);
  if (!p) return;
  if (squad.order && squad.order.point === p.id && squad.order.type === o.type) return;
  squad.order = { point: p.id, type: o.type, atMs: state.timeMs };
  state.events.push({ type: 'squadOrder', squad: squad.id, by: s.id, point: p.id, order: o.type });
}

/** Squad mates a soldier may deploy beside now: alive, standing, not hurt lately, no enemy close. */
function squadSpawns(state, rules, s) {
  const sq = rules.game.squads, squad = squadOf(state, s);
  if (!sq || !squad) return [];
  const out = [];
  for (const id of squad.members) {
    if (id === s.id) continue;
    const m = state.soldiers.find((o) => o.id === id);
    if (!m || !active(m) || m.climbing || !m.grounded || m.oobMs > 0 || state.timeMs - m.lastHurtMs < sq.safeMs) continue;
    if (state.soldiers.some((o) => active(o) && o.team !== s.team && Math.hypot(o.x - m.x, o.z - m.z) < sq.enemyRange)) continue;
    out.push(m);
  }
  return out;
}

/** The firing range: you, and targets standing at marked distances down the lane. */
function practice(state, rules, map, setup, mode) {
  const me = newSoldier(state, 0, setup.playerClass ?? 'rifleman', setup.playerName ?? 'You', false);
  me.loadout = validLoadout(rules, me.classId, setup.playerLoadout);
  state.playerId = me.id;
  spawn(state, rules, map, me, 'base');
  const sp = map.spawns[0];
  const x0 = Math.max(...sp.map((p) => p.x)) + 3, z0 = sp.reduce((a, p) => a + p.z, 0) / sp.length;
  me.yaw = -Math.PI / 2;
  let i = 0;
  for (const d of mode.targets) {
    for (const lane of mode.targetLanes) {
      const t = newSoldier(state, 1, rules.game.botClassMix[i++ % rules.game.botClassMix.length], `${d} m`, true);
      t.dummy = true;
      t.anchor = { x: x0 + d, z: z0 + lane };
      t.loadout = validLoadout(rules, t.classId, null);
      standDummy(state, rules, map, t);
    }
  }
}

function standDummy(state, rules, map, t) {
  spawn(state, rules, map, t, 'base');
  Object.assign(t, { x: t.anchor.x, z: t.anchor.z, px: t.anchor.x, pz: t.anchor.z, y: columnTop(map, t.anchor.x, t.anchor.z), yaw: Math.PI / 2, protectMs: 0 });
  t.py = t.y;
}

function newSoldier(state, team, classId, name, isBot) {
  const s = {
    id: state.nextId++, team, name, isBot, classId, unit: null, loadout: null, mods: {},
    alive: false, downed: false, bleedMs: 0, reviveMs: 0, reviving: -1, reviveFor: -1, hp: 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, using: null, useMs: 0, vy: 0, grounded: true, peakY: 0, climbing: false, yaw: 0, pitch: 0,
    stance: 'stand', stanceMs: 0, moving: 0, sprinting: false, ads: false, torch: false,
    mag: 0, reserve: 0, reloadMs: 0, fireMs: 0, bloom: 0, aimK: 0, swayK: 1, breathMs: 0, tiredMs: 0, holding: false, recoilP: 0, recoilY: 0, recoilN: 0, trigger: false, burstLeft: 0,
    slot: 0, stash: { mag: 0, reserve: 0 }, switchMs: 0, cover: 0, peek: false,
    charges: 0, abilityMs: 0, gadgetCharges: 0, gadgetMs: 0,
    lastHurtMs: -1e9, lastAttacker: -1, protectMs: 0,
    respawnMs: 0, deathMs: 0, killedBy: -1, lastShotMs: -1e9, loudShotMs: -1e9, flashShotMs: -1e9, flashSize: 0,
    spottedUntil: [-1e9, -1e9], suppressedUntil: -1e9, boostUntil: -1e9,
    kills: 0, deaths: 0, caps: 0, revives: 0, squad: -1,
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
    adsTimeMul: mul('adsTimeMul'),
    glint: !!(m.glint ?? base.glint),
    thermal: !!m.thermal,
    nightSight: !!m.nightSight,
    silent: !!(base.silent || m.silent),
    flash: (base.flash ?? 1) * mul('flashMul'),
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
export function randomLoadout(rules, classId, rand, dark = false) {
  const opt = rules.loadouts.classes[classId];
  const one = (list) => list[Math.floor(rand() * list.length) % list.length];
  // Flares are only worth carrying in the dark.
  const gadgets = dark ? opt.gadgets : opt.gadgets.filter((g) => g !== 'flare');
  const lo = { weapon: one(opt.weapons), sidearm: one(opt.sidearms), gadget: one(gadgets.length ? gadgets : opt.gadgets), perks: [one(rules.loadouts.generalPerks), one(opt.perks)], attach: {} };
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
/**
 * Holding your breath while aiming (cmd.breath, Shift) steadies the sight until your breath
 * runs out; then you are out of breath for a while and the sight drifts more. swayK eases the
 * drift towards its current size so the sight never jumps.
 */
function stepBreath(rules, state, s, cmd) {
  const sw = rules.game.soldier.sway, dt = state.dt;
  s.holding = s.ads && !!cmd.breath && s.tiredMs <= 0 && s.breathMs > 0;
  if (s.holding) {
    s.breathMs -= dt;
    if (s.breathMs <= 0) { s.breathMs = 0; s.tiredMs = sw.tiredMs; s.holding = false; }
  } else {
    s.tiredMs = Math.max(0, s.tiredMs - dt);
    if (s.tiredMs <= 0) s.breathMs = Math.min(sw.holdMs, s.breathMs + dt * sw.holdMs / sw.refillMs);
  }
  let k = s.stance === 'prone' ? sw.proneMul : s.stance === 'crouch' ? sw.crouchMul : 1;
  if (s.moving > 0.5) k *= sw.moveMul;
  if (s.holding) k *= sw.holdMul; else if (s.tiredMs > 0) k *= sw.tiredMul;
  s.swayK += (k - s.swayK) * Math.min(1, dt / sw.ease);
}

/**
 * Where your sight has drifted to while aiming (radians, added to where you look), from the
 * match clock so a replay drifts the same way. Shots go where the drifted sight points, and
 * your view shows the same drift.
 */
export function aimSway(rules, state, s) {
  if (!s.alive || !s.aimK) return { yaw: 0, pitch: 0 };
  const a = rules.game.soldier.sway.amp * s.aimK * (s.swayK ?? 1);
  const t = state.timeMs / 1000, ph = s.id * 1.7;
  return {
    yaw: a * (Math.sin(t * 0.9 + ph) + 0.5 * Math.sin(t * 2.3 + ph * 2)) / 1.5,
    pitch: a * (Math.sin(t * 1.3 + ph * 1.3) + 0.4 * Math.sin(t * 3.1 + ph)) / 1.4,
  };
}

/** Whether o's scope is catching the light towards a viewer at (x, z): aiming a scope at them by day. */
export function glinting(rules, cond, o, x, z) {
  if (!cond.glint || !o.alive || o.downed || !o.ads || !weaponOf(rules, o).glint) return false;
  const to = Math.atan2(-(x - o.x), -(z - o.z));
  const off = Math.abs(Math.atan2(Math.sin(to - o.yaw), Math.cos(to - o.yaw)));
  return off < rules.game.soldier.glint.cone;
}

/** Recoil settles back once you stop firing; the pattern starts again when it has. */
function settleRecoil(rules, state, s) {
  const rc = rules.game.soldier.recoil;
  if (state.timeMs - s.lastShotMs < rc.delayMs) return;
  const step = rc.recoverDegPerSec * DEG * state.dt / 1000;
  const m = Math.hypot(s.recoilP, s.recoilY);
  if (m <= step) { s.recoilP = 0; s.recoilY = 0; s.recoilN = 0; return; }
  s.recoilP -= s.recoilP / m * step; s.recoilY -= s.recoilY / m * step;
}

/** A shot's recoil: the aim climbs by the weapon's kick and steps along the sideways pattern. */
function addRecoil(rules, s, w) {
  const rc = rules.game.soldier.recoil;
  const k = (w.kick ?? 1) * (rc.stanceMul[s.stance] ?? 1) * DEG;
  s.recoilP = Math.min(rc.maxDeg * DEG, s.recoilP + rc.upPerKick * k);
  s.recoilY += rc.sidePerKick * k * rc.pattern[s.recoilN % rc.pattern.length];
  s.recoilN++;
}

/** Fly a drone with its pilot's controls: forward, back and sideways at its speed, holding its height over the ground. */
function flyDrone(state, rules, map, s, d, cmd, dt) {
  const gd = rules.loadouts.gadgets.drone, sec = dt / 1000;
  if (cmd.gadget) { endDrone(state, d, 'home'); return; }
  if (Number.isFinite(cmd.yaw)) d.yaw = cmd.yaw;
  const mx = Math.max(-1, Math.min(1, cmd.mx ?? 0)), mz = Math.max(-1, Math.min(1, cmd.mz ?? 0));
  const len = Math.hypot(mx, mz) || 1;
  const fx = -Math.sin(d.yaw), fz = -Math.cos(d.yaw), rx = Math.cos(d.yaw), rz = -Math.sin(d.yaw);
  const v = gd.speed * sec / Math.max(1, len);
  d.x = Math.max(1, Math.min(map.width - 1, d.x + (fx * mz + rx * mx) * v));
  d.z = Math.max(1, Math.min(map.depth - 1, d.z + (fz * mz + rz * mx) * v));
  // Hold its height over whatever is below (roofs included), climbing at its climb rate.
  const c = Math.max(0, Math.min(map.w - 1, Math.floor(d.x / map.tile))), r = Math.max(0, Math.min(map.h - 1, Math.floor(d.z / map.tile)));
  const want = Math.max(columnTop(map, d.x, d.z), map.tileMax[r * map.w + c]) + gd.height;
  d.y += Math.max(-gd.climb * sec, Math.min(gd.climb * sec, want - d.y));
}

/** Every drone: the battery runs down, it marks enemies it can see, and it is lost with its pilot. */
function stepDrones(state, rules, map, dt) {
  const gd = rules.loadouts.gadgets.drone;
  for (const d of [...state.drones]) {
    const pilot = state.soldiers.find((s) => s.id === d.owner);
    if (!pilot || !active(pilot)) { endDrone(state, d, 'lost'); continue; }
    d.leftMs -= dt;
    if (d.leftMs <= 0) { endDrone(state, d, 'home'); continue; }
    d.spotMs -= dt;
    if (d.spotMs > 0) continue;
    d.spotMs = gd.spotEveryMs;
    for (const o of state.soldiers) {
      if (!active(o) || o.team === d.team) continue;
      if (Math.hypot(o.x - d.x, o.z - d.z) > gd.spotRange) continue;
      if (lineClear(map, d.x, d.y, d.z, o.x, o.y + heightOf(rules, o) * 0.8, o.z)) o.spottedUntil[d.team] = state.timeMs + gd.spotMs;
    }
  }
}

/** A drone ends: flown home, out of battery, shot down or its pilot lost. */
function endDrone(state, d, why) {
  state.drones = state.drones.filter((x) => x !== d);
  const pilot = state.soldiers.find((s) => s.id === d.owner);
  if (pilot && pilot.droneId === d.id) pilot.droneId = 0;
  state.events.push({ type: 'droneEnd', id: d.id, owner: d.owner, why, x: d.x, y: d.y, z: d.z });
}

/** Where a ray meets a sphere (a drone), or Infinity. */
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const fx = ox - cx, fy = oy - cy, fz = oz - cz;
  const b = fx * dx + fy * dy + fz * dz, c = fx * fx + fy * fy + fz * fz - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : Infinity;
}

/** How long it takes to raise this weapon's sight fully, in milliseconds (the weapon's own time, or the soldier default, times its optic's). */
export function aimMs(rules, w) {
  return Math.max(1, (w.adsMs ?? rules.game.soldier.adsMs) * (w.adsTimeMul ?? 1));
}

export function weaponOf(rules, s) {
  const id = weaponIdOf(rules, s);
  return armed(rules, id, s.loadout?.attach?.[id]);
}

/** The id of the weapon in hand. */
export function weaponIdOf(rules, s) {
  const cls = rules.classes.classes[s.classId];
  return s.slot === 1 ? (s.loadout?.sidearm ?? cls.secondary) : (s.loadout?.weapon ?? cls.weapon);
}

/** Eye height above sea level: feet plus the stance's eye, or just over the cover when peeking over it. */
export function eyeOf(rules, s) {
  const so = rules.game.soldier;
  if (s.downed) return s.y + so.stances.prone.eye;
  if (s.cover > 0 && s.peek) return s.y + s.cover + so.peek.eyeAbove;
  return s.y + so.stances[s.stance].eye;
}

/** How tall a target the soldier is above their feet: behind cover only the top of the head shows, more when peeking. */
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
    const x = s.x - Math.sin(s.yaw) * d, z = s.z - Math.cos(s.yaw) * d;
    const h = columnTop(map, x, z) - s.y;
    if (h >= pk.minCover && h <= pk.maxCover) best = Math.max(best, h);
    // A window sill or a railing counts too: the solid part below its first gap.
    const wall = wallBetween(map, s.x, s.z, x, z);
    const top = wall ? wallCover(wall.type, wall.base, s.y, wall.u) : null;
    if (top !== null && top >= pk.minCover && top <= pk.maxCover) best = Math.max(best, top);
  }
  return best;
}

/** Where a dead soldier of this team may deploy: 'base', any point the team holds, and rally beacons. */
/** Whether a team can spawn at a point: it holds it, nobody is fighting over it, and no enemy is close by. */
function pointSpawnable(state, mode, p, team) {
  if (p.owner !== team || p.contested) return false;
  const r = mode.spawnSafeRange ?? 0;
  return !state.soldiers.some((o) => o.team !== team && active(o) && Math.hypot(o.x - p.x, o.z - p.z) < r);
}

/**
 * Breakthrough: defenders deploy only at the sector under attack and the one behind it (not
 * at points far to the rear); attackers at any point they have taken. Other modes: any point.
 */
function frontSpawn(state, team, p) {
  const f = state.front;
  if (!f || team === f.attackers) return true;
  return f.sectors[f.sector]?.includes(p.id) || f.sectors[f.sector + 1]?.includes(p.id);
}

export function spawnOptions(state, rules, team, s = null) {
  const mode = rules.modes.modes[state.modeId];
  const opts = ['base'];
  if (mode.spawnAtPoints) for (const p of state.points) if (pointSpawnable(state, mode, p, team) && frontSpawn(state, team, p)) opts.push(p.id);
  // Never a rally beacon or squad mate outside your side's battle area.
  const area = allowedArea(state, null, team);
  const ok = (x, z) => !area || inRect(area, x, z);
  for (const b of state.beacons) if (b.team === team && ok(b.x, b.z)) opts.push(`rally:${b.id}`);
  if (s) for (const m of squadSpawns(state, rules, s)) if (ok(m.x, m.z)) opts.push(`squad:${m.id}`);
  return opts;
}

function spawn(state, rules, map, s, where) {
  const g = rules.game;
  const rng = state.rng;
  let x, z, y = 0;
  const point = state.points.find((p) => p.id === where && pointSpawnable(state, rules.modes.modes[state.modeId], p, s.team));
  const beacon = where.startsWith?.('rally:') ? state.beacons.find((b) => `rally:${b.id}` === where && b.team === s.team) : null;
  const mate = where.startsWith?.('squad:') ? state.soldiers.find((o) => `squad:${o.id}` === where && o.team === s.team) : null;
  for (let tries = 0; tries < 30; tries++) {
    if (mate) {
      // Beside a squad mate: a couple of metres behind them, else anywhere round them that is clear.
      const a = tries === 0 ? mate.yaw : next(rng) * Math.PI * 2;
      const d = g.squads.behind * (tries === 0 ? 1 : 0.6 + next(rng) * 0.6);
      x = mate.x + Math.sin(a) * d; z = mate.z + Math.cos(a) * d;
      y = surfaceAt(map, x, z, mate.y + 0.5).floor;
      if (Math.abs(y - mate.y) <= 0.6 && !circleBlocked(map, x, z, g.soldier.radius, y)) break;
      x = mate.x; z = mate.z; y = mate.y;
      continue;
    }
    if (point) {
      const a = next(rng) * Math.PI * 2;
      const d = point.r * 0.6 + next(rng) * 3;
      x = point.x + Math.cos(a) * d; z = point.z + Math.sin(a) * d;
    } else if (beacon) {
      const a = next(rng) * Math.PI * 2;
      x = beacon.x + Math.cos(a) * 1.2; z = beacon.z + Math.sin(a) * 1.2;
      y = surfaceAt(map, x, z, beacon.y + 0.5).floor;
      if (Math.abs(y - beacon.y) > 0.6 || circleBlocked(map, x, z, g.soldier.radius, y)) { x = beacon.x; z = beacon.z; y = beacon.y; }
      break;
    } else {
      const base = pick(rng, map.spawns[s.team]);
      x = base.x + range(rng, -0.6, 0.6); z = base.z + range(rng, -0.6, 0.6);
    }
    y = columnTop(map, x, z);
    if (!circleBlocked(map, x, z, g.soldier.radius)) break;
  }
  const cls = rules.classes.classes[s.classId];
  // The blighted (Blight mode) are no army's soldiers: no uniform, no kit choices, only claws.
  const variants = cls.zombie ? [null] : rules.factions.sides[state.teams[s.team].side].classes[s.classId];
  if (!variants.includes(s.unit)) s.unit = pick(rng, variants);
  s.loadout = cls.zombie ? { weapon: cls.weapon, attach: {}, perks: [] } : validLoadout(rules, s.classId, s.loadout);
  s.mods = mergeMods(rules, s.loadout.perks);
  const extra = mod(s, 'extraMags', 0);
  const w = armed(rules, s.loadout.weapon, s.loadout.attach?.[s.loadout.weapon]);
  const sw = s.loadout.sidearm ? armed(rules, s.loadout.sidearm, s.loadout.attach?.[s.loadout.sidearm]) : w;
  const ab = cls.ability ? rules.classes.abilities[cls.ability] : null;
  const gd = rules.loadouts.gadgets[s.loadout.gadget];
  Object.assign(s, {
    oobMs: 0, oobLimitMs: 0, slot: 0, stash: { mag: sw.mag, reserve: sw.reserve + sw.mag * extra }, switchMs: 0, cover: 0, peek: false,
    alive: true, downed: false, bleedMs: 0, reviveMs: 0, reviving: -1, reviveFor: -1, hp: g.soldier.health, x, y, z, px: x, py: y, pz: z, vy: 0, grounded: true, peakY: y, climbing: false,
    yaw: Math.atan2(-(map.width / 2 - x), -(map.depth / 2 - z)), pitch: 0,
    stance: 'stand', stanceMs: 0, moving: 0, sprinting: false, ads: false,
    mag: w.mag, reserve: w.reserve + w.mag * extra, reloadMs: 0, fireMs: 0, bloom: 0, aimK: 0, swayK: 1, breathMs: rules.game.soldier.sway.holdMs, tiredMs: 0, holding: false, recoilP: 0, recoilY: 0, recoilN: 0, trigger: false, burstLeft: 0,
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
    s.px = s.x; s.py = s.y; s.pz = s.z;
    const cmd = cmds.get(s.id) ?? {};
    if (!s.alive) { stepDead(state, rules, map, s, cmd, dt); continue; }
    if (s.downed) { stepDowned(state, rules, s, cmd, dt); continue; }
    // Flying a drone: the controls fly it, and the soldier stands still (and can be shot).
    const drone = s.droneId ? state.drones.find((d) => d.id === s.droneId) : null;
    if (drone) {
      flyDrone(state, rules, map, s, drone, cmd, dt);
      stepSoldier(state, rules, map, s, { yaw: s.yaw, pitch: s.pitch, stance: s.stance }, dt);
      continue;
    }
    stepSoldier(state, rules, map, s, cmd, dt);
  }
  stepDrones(state, rules, map, dt);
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
  stepBounds(state, rules, map, dt);
  stepMode(state, rules, dt, map);
}

/**
 * Where a team may be right now ([x0, z0, x1, z1]), or null when the whole map is open.
 * Conquest on a large map: the fenced valley plus your own base. Breakthrough: the active
 * sector's stretch of valley, running back to your own base (attackers may not slip round
 * behind the defenders, nor defenders forward past the sector).
 */
export function allowedArea(state, map, team) {
  const b = map?.bounds ?? state.bounds;
  if (!b) return null;
  const f = state.front;
  if (f?.areas?.[f.sector]) {
    const a = f.areas[f.sector];
    const west = f.attackFromWest === (team === f.attackers);
    return west ? [b[0], a[1], a[2], a[3]] : [a[0], a[1], b[2], a[3]];
  }
  return b;
}

/** Out of bounds: a countdown to get back, then death. Deep water drowns at once. */
function stepBounds(state, rules, map, dt) {
  const ob = rules.game.outOfBounds;
  const base = (team) => map.spawns[team];
  for (const s of state.soldiers) {
    if (!active(s) || s.dummy) { s.oobMs = 0; continue; }
    if (s.grounded && !s.climbing && inDeepWater(map, s.x, s.z, s.y)) {
      s.hp = 0; s.killedBy = -1;
      state.events.push({ type: 'drown', id: s.id });
      die(state, rules, s, false);
      continue;
    }
    const area = allowedArea(state, map, s.team);
    if (!area || inRect(area, s.x, s.z)) { s.oobMs = 0; s.oobLimitMs = 0; continue; }
    // Your own base is always safe, even when it lies outside the battle area.
    if (base(s.team).some((p) => Math.hypot(p.x - s.x, p.z - s.z) < ob.baseSafe)) { s.oobMs = 0; s.oobLimitMs = 0; continue; }
    if (!s.oobMs) state.events.push({ type: 'oob', id: s.id });
    s.oobMs = (s.oobMs || 0) + dt;
    if (s.oobMs >= (s.oobLimitMs || ob.graceMs)) {
      s.hp = 0; s.killedBy = -1; s.oobMs = 0; s.oobLimitMs = 0;
      state.events.push({ type: 'oobDeath', id: s.id });
      die(state, rules, s, false);
    }
  }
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
  if (s.dummy) {
    const mode = rules.modes.modes[state.modeId];
    if (state.timeMs - s.deathMs >= mode.targetRespawnMs) { standDummy(state, rules, map, s); state.events.push({ type: 'spawn', id: s.id }); }
    return;
  }
  // Blight: nobody deploys; the squad comes back at each break and the blighted when a wave needs them.
  if (rules.modes.modes[state.modeId].blight) return;
  if (s.respawnMs > 0 || !cmd.deploy || state.over) return;
  // No coming back mid-round in round modes: everyone returns at the next round.
  if (state.round) { if (cmd.deploy.classId && rules.classes.classes[cmd.deploy.classId]) s.nextClass = cmd.deploy.classId; if (cmd.deploy.loadout) s.nextLoadout = cmd.deploy.loadout; return; }
  const cls = cmd.deploy.classId;
  if (cls && rules.classes.classes[cls] && cls !== s.classId) { s.classId = cls; s.unit = null; s.loadout = null; }
  if (cmd.deploy.loadout) s.loadout = validLoadout(rules, s.classId, cmd.deploy.loadout);
  const opts = spawnOptions(state, rules, s.team, s);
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
  // A squad leader's order (attack or defend a point) goes to the whole squad.
  if (cmd.squadOrder) giveOrder(state, s, cmd.squadOrder);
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

  // On the firing range a new kit is handed over on the spot.
  if (cmd.redeploy && rules.modes.modes[state.modeId].practice) {
    const cl = rules.classes.classes[cmd.redeploy.classId] ? cmd.redeploy.classId : s.classId;
    if (cl !== s.classId) { s.classId = cl; s.unit = null; }
    s.loadout = validLoadout(rules, s.classId, cmd.redeploy.loadout);
    const at = { x: s.x, y: s.y, z: s.z, yaw: s.yaw };
    spawn(state, rules, map, s, 'base');
    Object.assign(s, at, { px: at.x, py: at.y, pz: at.z });
    state.events.push({ type: 'spawn', id: s.id });
    return;
  }

  // Weapon torch on or off.
  if (cmd.torch !== undefined) s.torch = !!cmd.torch;

  // Look.
  if (Number.isFinite(cmd.yaw)) s.yaw = cmd.yaw;
  if (Number.isFinite(cmd.pitch)) s.pitch = Math.max(-g.lookPitchMax, Math.min(g.lookPitchMax, cmd.pitch));

  // Stance.
  s.stanceMs = Math.max(0, s.stanceMs - dt);
  const want = so.stances[cmd.stance] ? cmd.stance : s.stance;
  // Standing up needs head room (under a stair, a deck or in a tunnel you stay low).
  const fits = so.stances[want].height <= so.stances[s.stance].height || !blocked(map, s.x, s.z, so.radius, s.y, so.stances[want].height, 0.02);
  if (want !== s.stance && s.stanceMs <= 0 && fits) { s.stance = want; s.stanceMs = so.stanceChangeMs; }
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

  // Search and Destroy: the use key plants the charge (attackers, inside a site) or defuses it (defenders, beside it).
  const job = state.round && cmd.revive ? roundJob(state, rules, s) : null;
  if (job && job === s.using) s.useMs += dt;
  else { s.using = job; s.useMs = job ? dt : 0; }
  if (job) {
    const mode = rules.modes.modes[state.modeId];
    if (job === 'plant' && s.useMs >= mode.plantMs) {
      const site = state.round.sites.find((p) => Math.hypot(p.x - s.x, p.z - s.z) <= mode.siteRadius);
      state.round.bomb = { x: s.x, y: s.y, z: s.z, site: site.id, leftMs: mode.bombMs, by: s.id };
      s.using = null; s.useMs = 0;
      state.events.push({ type: 'plant', id: s.id, site: site.id, x: s.x, y: s.y, z: s.z });
    } else if (job === 'defuse' && s.useMs >= mode.defuseMs) {
      state.round.bomb.defused = true;
      s.using = null; s.useMs = 0;
      state.events.push({ type: 'defuse', id: s.id });
      endRound(state, rules, 1 - state.round.attackers, 'defused');
    }
  }

  // Revive (medics): hold the revive key beside a downed ally.
  const reviving = !job && cls.revive && cmd.revive ? reviveTarget(state, rules, s) : null;
  if (reviving && reviving.id === s.reviving) s.reviveMs += dt;
  else { s.reviving = reviving ? reviving.id : -1; s.reviveMs = reviving ? dt : 0; }
  if (reviving && s.reviveMs >= rules.loadouts.downed.reviveMs) {
    Object.assign(reviving, { downed: false, hp: rules.loadouts.downed.reviveHp, stance: 'crouch', protectMs: 1000, lastHurtMs: state.timeMs, bleedMs: 0 });
    s.revives++; s.reviveMs = 0; s.reviving = -1; s.reviveFor = -1;
    if (s.mods.boostMs) s.boostUntil = state.timeMs + s.mods.boostMs;
    state.events.push({ type: 'revive', id: reviving.id, by: s.id });
  }

  // Move (not while reviving, planting or defusing).
  const busy = reviving || job;
  const mx = busy ? 0 : clamp1(cmd.mx), mz = busy ? 0 : clamp1(cmd.mz);
  const len = Math.hypot(mx, mz);
  s.ads = !!cmd.ads && s.reloadMs <= 0 && s.switchMs <= 0;
  // Raising the sight takes a moment (longer for heavy guns and big optics); spread
  // only reaches its aimed value once you are fully on the sight. Lowering is twice as quick.
  const aimStep = state.dt / aimMs(rules, w);
  s.aimK = s.ads ? Math.min(1, (s.aimK ?? 0) + aimStep) : Math.max(0, (s.aimK ?? 0) - aimStep * 2);
  stepBreath(rules, state, s, cmd);
  settleRecoil(rules, state, s);
  s.sprinting = !!cmd.sprint && s.stance === 'stand' && mz > 0.3 && !s.ads && !cmd.fire;
  let speed = (s.sprinting ? so.sprintSpeed * mod(s, 'sprintMul', 1) : st.speed) * cls.speedMul * (w.carryMul ?? 1) * (s.waveSpeed ?? 1);
  if (s.ads) speed *= so.adsSpeedMul * (w.adsMoveMul ?? 1);
  if (state.timeMs < s.boostUntil) speed *= mod(s, 'boostMul', 1);
  s.moving = 0;
  const tm = rules.terrain.move;
  const stature = st.height;
  // Wedged against a wall, deck edge or ledge (it can happen on slopes): step out to the nearest clear spot first.
  if (s.grounded && !s.climbing && blocked(map, s.x, s.z, so.radius, s.y, stature, tm.stepUp)) unwedge(map, tm, s, so.radius, stature);
  let mvx = 0, mvz = 0;
  if (len > 0.01) {
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    const k = speed * dt / 1000 / Math.max(1, len);
    mvx = (fx * mz + rx * mx) * k; mvz = (fz * mz + rz * mx) * k;
    // Hanging on a ladder you cannot walk away from it in mid air: you climb down to the bottom first.
    const hold = s.grounded ? null : ladderAt(map, s.x, s.z);
    if (hold && s.y > hold.base + 0.05) {
      const away = mvx * hold.dx + mvz * hold.dz;
      if (away < 0) { mvx -= away * hold.dx; mvz -= away * hold.dz; }
    }
    const steps = Math.ceil(Math.hypot(mvx, mvz) / 0.08) || 1;
    for (let i = 0; i < steps; i++) {
      tryMove(map, tm, s, so.radius, stature, mvx / steps, 0);
      tryMove(map, tm, s, so.radius, stature, 0, mvz / steps);
    }
    s.moving = Math.hypot(s.x - s.px, s.z - s.pz) / (dt / 1000);
  }
  stepVertical(state, rules, map, s, cmd, dt, mvx, mvz);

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
  // Blight: the shop, between waves.
  if (cmd.buy && state.blight) buy(state, rules, map, s, cmd.buy, blightHelpers);
}

/** Move a soldier who overlaps something to the nearest spot within 0.6 m where they fit (no dice: a fixed search order). */
function unwedge(map, tm, s, rad, stature) {
  for (let d = 0.05; d <= 0.6; d += 0.05) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const nx = s.x + Math.cos(a) * d, nz = s.z + Math.sin(a) * d;
      if (!blocked(map, nx, nz, rad, s.y, stature, tm.stepUp)) { s.x = nx; s.z = nz; return; }
    }
  }
}

/**
 * One small sideways step, if nothing is in the way. Low things are stepped
 * onto; in the air you can pull yourself onto a ledge (mantle).
 */
function tryMove(map, tm, s, rad, stature, ddx, ddz) {
  if (!ddx && !ddz) return;
  const nx = s.x + ddx, nz = s.z + ddz;
  const step = s.grounded || s.climbing ? tm.stepUp : Math.max(tm.stepUp, s.vy > -2 ? tm.mantle : 0);
  if (blocked(map, nx, nz, rad, s.y, stature, step)) return;
  // Walking up a slope or step lifts the head too: make sure it fits at the new height.
  if (s.grounded) {
    const f = floorUnder(map, nx, nz, rad, s.y + step);
    if (f > s.y + 0.01 && blocked(map, nx, nz, rad, f, stature, 0.02)) return;
  }
  // Too steep to walk up: the ground rises faster than maxSlope.
  if (s.grounded) {
    const rise = groundAt(map, nx, nz) - groundAt(map, s.x, s.z);
    const onGround = Math.abs(groundAt(map, s.x, s.z) - s.y) < 0.05;
    if (onGround && rise > tm.maxSlope * Math.hypot(ddx, ddz) + 1e-4 && rise > 0.01) return;
  }
  s.x = nx; s.z = nz;
}

/** Gravity, jumping, ladders, landing and fall damage; and low ceilings force a crouch. */
function stepVertical(state, rules, map, s, cmd, dt, mvx, mvz) {
  const tm = rules.terrain.move;
  const so = rules.game.soldier;
  const sec = dt / 1000;
  const grab = !s.grounded && s.vy > -2;
  const wasClimbing = s.climbing;
  const ceil = surfaceAt(map, s.x, s.z, s.y + tm.stepUp).ceil;
  const floor = floorUnder(map, s.x, s.z, so.radius, s.y + tm.stepUp);
  // Headroom: tunnels and low decks make you crouch (or crawl).
  const room = ceil - s.y;
  if (room < tm.standClear && s.stance === 'stand') s.stance = 'crouch';
  if (room < tm.crouchClear && s.stance !== 'prone') s.stance = 'prone';
  // Ladders: push towards the wall to climb.
  const lad = ladderAt(map, s.x, s.z);
  const toward = lad ? mvx * lad.dx + mvz * lad.dz : 0;
  s.climbing = !!lad && toward > 1e-4 && s.y < lad.top + 0.05;
  if (s.climbing) {
    s.vy = 0; s.grounded = false;
    s.y = Math.min(lad.top + 0.02, s.y + tm.ladderSpeed * sec);
    s.peakY = s.y;
    // At the top, step forward over the edge.
    if (s.y >= lad.top - 0.05 && !blocked(map, s.x + lad.dx * 0.12, s.z + lad.dz * 0.12, so.radius, s.y, so.stances.stand.height, tm.stepUp)) {
      s.x += lad.dx * 0.12; s.z += lad.dz * 0.12;
    }
    return;
  }
  // Climbing down: step off a roof onto a ladder (or let go of it partway) and you go down it
  // hand over hand instead of falling. Push into the wall again to climb back up.
  if (lad && !s.grounded && s.vy <= 0 && (s.y > lad.base + 0.6 || wasClimbing) && s.y > lad.base && s.y <= lad.top + 0.3) {
    s.vy = 0;
    s.y = Math.max(lad.base, s.y - tm.ladderSpeed * sec);
    s.peakY = s.y;
    s.climbing = true;
    if (s.y <= lad.base + 0.01) { s.y = lad.base; s.grounded = true; s.climbing = false; }
    return;
  }
  if (s.grounded) {
    if (cmd.jump && s.stance === 'stand' && room > so.stances.stand.height + 0.3) {
      s.vy = tm.jumpSpeed; s.grounded = false; s.peakY = s.y;
      state.events.push({ type: 'jump', id: s.id });
    } else if (floor >= s.y - tm.stepUp && floor <= s.y + tm.stepUp) {
      s.y = floor; s.vy = 0; return;
    } else if (floor < s.y) {
      s.grounded = false; s.vy = 0; s.peakY = s.y;
    } else {
      s.y = floor; return;
    }
  }
  s.vy -= tm.gravity * sec;
  s.y += s.vy * sec;
  if (s.vy > 0 && s.y + so.stances[s.stance].height > ceil) { s.y = ceil - so.stances[s.stance].height; s.vy = 0; }
  s.peakY = Math.max(s.peakY, s.y);
  // Mantle: a ledge reached while rising or near the top of a jump pulls you up onto it.
  const land = floorUnder(map, s.x, s.z, so.radius, s.y + (grab ? tm.mantle : tm.stepUp));
  if (s.y <= land) {
    const drop = s.peakY - land;
    s.y = land; s.vy = 0; s.grounded = true;
    state.events.push({ type: 'land', id: s.id, drop });
    if (drop >= tm.fall.safe) {
      const harm = tm.fall.base + (drop - tm.fall.safe) * tm.fall.perMetre;
      damage(state, rules, s, null, harm, false, null);
    }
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
  // The muzzle flash: how big depends on the gun and what is on its muzzle.
  s.flashShotMs = state.timeMs;
  s.flashSize = w.flash ?? 1;
  const brace = s.stance === 'stand' ? 1 : cls.braceSpreadMul * (w.braceMul ?? 1);
  const moveFrac = Math.min(1, s.moving / so.stances.stand.speed);
  const aimK = s.ads ? (s.aimK ?? 1) : 0;
  const aimSpread = w.spread.hip + (w.spread.ads * mod(s, 'adsSpreadMul', 1) - w.spread.hip) * aimK;
  const spread = (aimSpread * st.spread * brace + w.spread.move * moveFrac * mod(s, 'moveSpreadMul', 1) + s.bloom) * DEG;
  s.bloom = Math.min(w.spread.bloomMax, s.bloom + w.spread.bloom);
  const sway = aimSway(rules, state, s);
  const ox = s.x, oy = eyeOf(rules, s), oz = s.z;
  const killed = new Set(); // soldiers already killed outright by this shot's close-range pellets
  for (let p = 0; p < w.pellets; p++) {
    const a = next(state.rng) * Math.PI * 2;
    const r = Math.sqrt(next(state.rng)) * spread;
    const yaw = s.yaw + sway.yaw + s.recoilY + Math.cos(a) * r;
    const pitch = s.pitch + sway.pitch + s.recoilP + Math.sin(a) * r;
    const cp = Math.cos(pitch);
    const dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp;
    const hitInfo = {};
    const wall = raycast(map, ox, oy, oz, dx, dy, dz, w.range, hitInfo);
    let best = wall, target = null, head = false, torso = false, zoneMul = 1;
    for (const o of state.soldiers) {
      if (!o.alive || o.team === s.team) continue;
      const oh = heightOf(rules, o);
      const hit = rayCylinder(ox, oy - o.y, oz, dx, dy, dz, o.x, o.z, 0.42, oh);
      if (hit && hit.t < best) {
        best = hit.t; target = o;
        // Where it landed: head, torso (from the stance's torsoFrom height up) or legs.
        head = o.stance !== 'prone' && !o.downed && hit.y >= oh - so.headZone;
        torso = !head && hit.y >= (so.stances[o.downed ? 'prone' : o.stance].torsoFrom ?? 0);
        zoneMul = head ? so.headMul : torso ? (so.torsoMul ?? 1) : 1;
      }
    }
    // An enemy drone in the way takes the bullet instead.
    let droneHit = null;
    for (const d of state.drones) {
      if (d.team === s.team) continue;
      const t = raySphere(ox, oy, oz, dx, dy, dz, d.x, d.y, d.z, rules.loadouts.gadgets.drone.radius);
      if (t < best) { best = t; droneHit = d; target = null; }
    }
    if (droneHit) {
      droneHit.hp -= w.damage;
      if (droneHit.hp <= 0) endDrone(state, droneHit, 'shot');
    }
    const ex = ox + dx * best, ey = oy + dy * best, ez = oz + dz * best;
    state.events.push({ type: 'shot', id: s.id, x: ox, y: oy, z: oz, ex, ey, ez, hit: !!target, pellet: p, silent, flash: w.flash ?? 1 });
    // Suppression perk: a near miss throws off an enemy's aim for a moment.
    if (s.mods.suppressMs && p === 0) {
      for (const o of state.soldiers) {
        if (!active(o) || o.team === s.team || o === target) continue;
        if (passDistance(ox, oy, oz, dx, dy, dz, best, o.x, eyeOf(rules, o), o.z) < 1.5) o.suppressedUntil = state.timeMs + s.mods.suppressMs;
      }
    }
    // Bullets chew through breakable cover (crates fast, sandbags slowly).
    if (!target && best >= wall - 1e-6 && wall < w.range) hitCover(state, rules, map, hitInfo, w.damage, ex, ey, ez);
    if (target) {
      const fall = best <= w.falloffStart ? 1 : 1 - (1 - w.falloffMin) * Math.min(1, (best - w.falloffStart) / Math.max(1, w.range - w.falloffStart));
      // Class strength (the blighted's claws) and the Blight shop's damage upgrades.
      let amount = w.damage * fall * zoneMul * (cls.damageMul ?? 1) * (s.dmgMul ?? 1);
      // Headshots by calibre: small rounds take headShots.small hits to the head, medium and large fewer, at any range.
      const shots = head && w.calibre ? so.headShots?.[w.calibre] : 0;
      if (shots) amount = so.health / shots + 0.01;
      // Shotguns up close: more damage the nearer you are, and inside killRange a hit to the head or torso is fatal.
      const px = w.proximity;
      if (px && best <= px.boostRange) {
        if (best <= px.killRange && (head || torso)) {
          if (!killed.has(target.id)) { killed.add(target.id); amount = so.health * px.killMul; } else amount = 0;
        } else amount *= 1 + (px.boostMul - 1) * Math.min(1, (px.boostRange - best) / Math.max(0.01, px.boostRange - px.killRange));
      }
      if (amount > 0) damage(state, rules, target, s, amount, head, { x: ex, y: ey, z: ez, dx, dy, dz });
    }
  }
  addRecoil(rules, s, w);
  // A bloater that reaches you bursts.
  if (cls.burst && state.events.some((e) => e.type === 'shot' && e.id === s.id && e.hit)) { s.killedBy = -1; die(state, rules, s, false); }
}

/** Damage whatever cover a ray hit, and announce it if it breaks. */
function hitCover(state, rules, map, info, amount, x, y, z) {
  const tr = rules.terrain;
  if (info.kind === 'block' && info.k >= 0 && map.hp[info.k] > 0) {
    const kind = map.kinds[info.k];
    if (damageTile(map, info.k, amount * (tr.destructible[kind]?.bulletMul ?? 1))) state.events.push({ type: 'break', tile: info.k, kind, x, y, z });
  } else if (info.kind === 'wall' && info.edge >= 0) {
    if (damageWall(map, info.vertical, info.edge, amount * tr.wallBulletMul)) state.events.push({ type: 'break', edge: info.edge, vertical: info.vertical, x, y, z });
  }
}

/** Ray against an upright cylinder standing on the ground (y measured from its feet). Returns { t, y } or null. */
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
  if (target.vip) amount *= rules.modes.modes[state.modeId].vipDamageMul ?? 1;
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
  if (rules.loadouts?.downed && !head && !target.dummy && !rules.classes.classes[target.classId].zombie) {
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
  // In Breakthrough only the attackers' lives are counted.
  if (mode.ticketPerDeath && !(state.front && target.team !== state.front.attackers)) state.teams[target.team].tickets = Math.max(0, state.teams[target.team].tickets - mode.ticketPerDeath);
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
    state.beacons.push({ id: state.nextId++, owner: s.id, team: s.team, x: s.x, y: s.y, z: s.z, threatMs: 0 });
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
  if (gid === 'smoke' || gid === 'impact' || gid === 'flare') {
    state.grenades.push({ id: state.nextId++, ...throwFrom(rules, s, gid, gid === 'impact' ? 3000 : gd.fuseMs) });
    state.events.push({ type: 'throw', id: s.id });
    return true;
  }
  if (gid === 'mine') {
    const [x, z] = ahead(0.8);
    const y = surfaceAt(map, x, z, s.y + 0.5).floor;
    if (Math.abs(y - s.y) > 0.6 || circleBlocked(map, x, z, 0.2, y)) return false;
    const mine = state.mines.filter((m) => m.owner === s.id);
    if (mine.length >= gd.maxActive) state.mines = state.mines.filter((m) => m !== mine[0]);
    state.mines.push({ id: state.nextId++, owner: s.id, team: s.team, x, y, z, armMs: gd.armMs, fuseMs: -1 });
    state.events.push({ type: 'place', what: 'mine', id: s.id, x, y, z });
    return true;
  }
  if (gid === 'ammoCrate') {
    const [x, z] = ahead(0.8);
    const y = surfaceAt(map, x, z, s.y + 0.5).floor;
    if (Math.abs(y - s.y) > 0.6 || circleBlocked(map, x, z, 0.3, y)) return false;
    state.crates = state.crates.filter((c) => c.owner !== s.id);
    state.crates.push({ id: state.nextId++, owner: s.id, team: s.team, x, y, z, leftMs: gd.lastMs, nextMs: 0 });
    state.events.push({ type: 'place', what: 'crate', id: s.id, x, y, z });
    return true;
  }
  if (gid === 'sandbags') {
    // One tile of sandbags on open ground just ahead, if nobody stands there.
    const [x, z] = ahead(1.6);
    const c = Math.floor(x / map.tile), r = Math.floor(z / map.tile);
    if (c < 0 || r < 0 || c >= map.w || r >= map.h) return false;
    const k = r * map.w + c;
    if (map.heights[k] > 0 || map.kinds[k] === 'spawn' || map.deckN[k] || Math.abs(map.base[k] - s.y) > 0.6) return false;
    const x0 = c * map.tile, z0 = r * map.tile, pad = rules.game.soldier.radius;
    if (state.soldiers.some((o) => o.alive && o.x > x0 - pad && o.x < x0 + map.tile + pad && o.z > z0 - pad && o.z < z0 + map.tile + pad)) return false;
    const mine = state.builds.filter((b) => b.owner === s.id);
    if (mine.length >= gd.maxActive) unbuild(state, map, mine[0]);
    const b = { id: state.nextId++, owner: s.id, c, r, kind: map.kinds[k], yaw: s.yaw };
    setTile(map, k, gd.height, 'sandbag');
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
  if (gid === 'drone') {
    // Up from just above your head; you fly it until its battery runs out or you bring it home.
    const d = { id: state.nextId++, owner: s.id, team: s.team, x: s.x, y: s.y + 2, z: s.z, yaw: s.yaw, hp: gd.hp, leftMs: gd.batteryMs, spotMs: 0 };
    state.drones.push(d);
    s.droneId = d.id;
    state.events.push({ type: 'droneUp', id: d.id, owner: s.id, x: d.x, y: d.y, z: d.z });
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
  // Sandbags already shot to pieces leave their debris.
  if (map.kinds[k] === 'sandbag') setTile(map, k, 0, b.kind);
  state.builds = state.builds.filter((x) => x !== b);
  state.events.push({ type: 'build', id: b.id, c: b.c, r: b.r, on: false });
}

/** An explosion: damages enemies of the thrower in the open, destroys rally beacons. */
function explode(state, rules, map, x, y, z, radius, dmg, team, ownerId) {
  const owner = state.soldiers.find((s) => s.id === ownerId) ?? null;
  state.events.push({ type: 'explode', x, y, z, r: radius });
  for (const s of state.soldiers) {
    if (!s.alive || s.team === team) continue;
    const d = Math.hypot(s.x - x, s.z - z, (s.y + 0.5 - y) * 0.7);
    if (d > radius) continue;
    if (!lineClear(map, x, y + 0.3, z, s.x, s.y + 0.8, s.z)) continue;
    damage(state, rules, s, owner, dmg * (1 - d / radius), false);
  }
  // Blasts break cover nearby.
  const tr = rules.terrain;
  for (const b of breakablesNear(map, x, z, radius)) {
    const amount = dmg * tr.explosionMul * (1 - b.d / radius);
    if (b.tile !== undefined) {
      const kind = map.kinds[b.tile];
      if (damageTile(map, b.tile, amount)) state.events.push({ type: 'break', tile: b.tile, kind, x, y, z });
    } else if (damageWall(map, b.vertical, b.edge, amount)) state.events.push({ type: 'break', edge: b.edge, vertical: b.vertical, x, y, z });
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
    // Fly along this tick's path; bounce off whatever it meets (walls, roofs, the ground).
    const mx = n.vx * sec, my = n.vy * sec, mz = n.vz * sec;
    const len = Math.hypot(mx, my, mz);
    if (len > 1e-6) {
      const info = {};
      const t = raycast(map, n.x, n.y, n.z, mx / len, my / len, mz / len, len, info);
      if (t < len) {
        const back = Math.max(0, t - 0.05);
        n.x += mx / len * back; n.y += my / len * back; n.z += mz / len * back;
        if (info.nx) n.vx = -n.vx * gr.bounce;
        if (info.nz) n.vz = -n.vz * gr.bounce;
        if (info.ny) { n.vy = -n.vy * gr.bounce; n.vx *= 0.6; n.vz *= 0.6; }
        if (!info.nx && !info.ny && !info.nz) { n.vx *= -gr.bounce; n.vz *= -gr.bounce; }
        bounced = true;
      } else { n.x += mx; n.y += my; n.z += mz; }
    }
    const fl = surfaceAt(map, n.x, n.z, n.y + 0.05).floor;
    if (n.y < fl + 0.06 && fl < 50) { n.y = fl + 0.06; if (n.vy < 0) n.vy = -n.vy * gr.bounce; n.vx *= 0.9; n.vz *= 0.9; }
    n.fuseMs -= dt;
    if (n.kind === 'impact' && bounced) n.fuseMs = 0;
    if (n.fuseMs > 0) { keep.push(n); continue; }
    if (n.kind === 'smoke') {
      const sm = gadgets.smoke;
      state.smokes.push({ id: n.id, x: n.x, y: Math.max(1.2, n.y), z: n.z, r: sm.radius, leftMs: sm.lastMs });
      state.events.push({ type: 'smoke', id: n.id, x: n.x, z: n.z, r: sm.radius });
    } else if (n.kind === 'flare') {
      const fl = rules.conditions?.flare ?? { radius: 18, lastMs: 25000 };
      state.flares.push({ id: n.id, team: n.team, x: n.x, y: n.y, z: n.z, r: fl.radius, leftMs: fl.lastMs });
      state.events.push({ type: 'flare', id: n.id, x: n.x, y: n.y, z: n.z });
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
  for (const f of state.flares) f.leftMs -= dt;
  state.flares = state.flares.filter((f) => f.leftMs > 0);
  const keepMines = [];
  for (const m of state.mines) {
    m.armMs -= dt;
    if (m.armMs <= 0 && m.fuseMs < 0 && state.soldiers.some((s) => active(s) && s.team !== m.team && Math.hypot(s.x - m.x, s.z - m.z) <= gd.mine.trigger && Math.abs(s.y - m.y) < 1.2)) {
      m.fuseMs = gd.mine.delayMs;
      state.events.push({ type: 'mineClick', x: m.x, z: m.z });
    }
    if (m.fuseMs >= 0) {
      m.fuseMs -= dt;
      if (m.fuseMs <= 0) { explode(state, rules, map, m.x, m.y + 0.15, m.z, gd.mine.radius, gd.mine.damage, m.team, m.owner); continue; }
    }
    keepMines.push(m);
  }
  state.mines = keepMines;
  for (const c of state.crates) {
    c.leftMs -= dt; c.nextMs -= dt;
    if (c.nextMs <= 0) {
      c.nextMs = gd.ammoCrate.everyMs;
      for (const o of state.soldiers) if (active(o) && o.team === c.team && Math.hypot(o.x - c.x, o.z - c.z) <= gd.ammoCrate.radius && Math.abs(o.y - c.y) < 1.5) resupply(rules, o, 1);
    }
  }
  state.crates = state.crates.filter((c) => c.leftMs > 0);
  const ab = rules.classes.abilities.rally;
  if (ab) {
    const before = state.beacons.length;
    state.beacons = state.beacons.filter((b) => {
      const threat = state.soldiers.some((s) => active(s) && s.team !== b.team && Math.hypot(s.x - b.x, s.z - b.z) <= ab.destroyRadius && Math.abs(s.y - b.y) < 1.2);
      b.threatMs = threat ? b.threatMs + dt : 0;
      return b.threatMs < ab.destroyMs;
    });
    if (state.beacons.length < before) state.events.push({ type: 'beaconLost' });
  }
}

/** VIP Escort: a bot on the escorting side becomes the VIP for this round (the match's dice choose). */
function chooseVip(state) {
  const r = state.round;
  for (const s of state.soldiers) s.vip = false;
  const pool = state.soldiers.filter((s) => s.team === r.attackers && s.isBot);
  const list = pool.length ? pool : state.soldiers.filter((s) => s.team === r.attackers);
  const v = pick(state.rng, list);
  v.vip = true;
  r.vip = v.id;
}

/** What the use key does for this soldier in a round, if anything: 'plant', 'defuse' or null. */
export function roundJob(state, rules, s) {
  const r = state.round, mode = rules.modes.modes[state.modeId];
  if (!r || r.phase !== 'live' || !active(s) || mode.vip) return null;
  if (s.team === r.attackers && !r.bomb && r.sites.some((p) => Math.hypot(p.x - s.x, p.z - s.z) <= mode.siteRadius)) return 'plant';
  if (s.team !== r.attackers && r.bomb && !r.bomb.defused && Math.hypot(r.bomb.x - s.x, r.bomb.z - s.z) <= mode.defuseRange && Math.abs(r.bomb.y - s.y) < 1.5) return 'defuse';
  return null;
}

/** A fresh round: the two sites on the defenders' half (B and their near point). */
function newRound(state, map, n, attackers) {
  const defenders = 1 - attackers;
  const near = defenders === 0 ? 'A' : 'C';
  // VIP Escort: one extraction ring, the defenders' near point; otherwise two charge sites.
  const pick = state.vipMode ? (p) => p.id === near : (p) => p.id === 'B' || p.id === near;
  const sites = map.points.filter(pick).map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z, r: p.r }));
  return { n, attackers, sites, bomb: null, phase: 'live', timeMs: 0, overMs: 0, winner: -1, why: '', vip: -1 };
}

function endRound(state, rules, winner, why) {
  const r = state.round;
  if (r.phase !== 'live') return;
  r.phase = 'over'; r.winner = winner; r.why = why;
  r.overMs = rules.modes.modes[state.modeId].betweenMs;
  state.roundWins[winner]++;
  state.events.push({ type: 'roundEnd', winner, why, n: r.n });
}

/** Rounds: count down the charge, check for a wiped-out side or the clock, and start the next round. */
function stepRounds(state, rules, map, dt) {
  const mode = rules.modes.modes[state.modeId];
  const r = state.round;
  if (r.phase === 'over') {
    r.overMs -= dt;
    if (r.overMs > 0) return;
    if (state.roundWins[r.winner] >= mode.roundsToWin) { end(state, r.winner); return; }
    state.round = newRound(state, map, r.n + 1, 1 - r.attackers);
    // Everyone back at their base, fresh: a dead soldier comes back as the class they picked.
    state.grenades = []; state.smokes = []; state.flares = []; state.mines = []; state.crates = []; state.beacons = [];
    for (const s of state.soldiers) {
      if (s.nextClass && s.nextClass !== s.classId) { s.classId = s.nextClass; s.unit = null; s.loadout = null; }
      if (s.nextLoadout) s.loadout = validLoadout(rules, s.classId, s.nextLoadout);
      s.nextClass = null; s.nextLoadout = null;
      spawn(state, rules, map, s, 'base');
      s.respawnMs = 0;
      state.events.push({ type: 'spawn', id: s.id });
    }
    if (mode.vip) chooseVip(state);
    state.events.push({ type: 'roundStart', n: state.round.n, attackers: state.round.attackers });
    return;
  }
  if (mode.vip) {
    const vip = state.soldiers.find((s) => s.id === r.vip);
    const ex = r.sites[0];
    if (!vip || !active(vip)) { endRound(state, rules, 1 - r.attackers, 'vipDown'); return; }
    if (Math.hypot(vip.x - ex.x, vip.z - ex.z) <= mode.extractRadius) { endRound(state, rules, r.attackers, 'extracted'); return; }
    r.timeMs += dt;
    if (r.timeMs >= mode.roundMs) endRound(state, rules, 1 - r.attackers, 'time');
    const upV = [0, 1].map((t) => state.soldiers.some((s) => s.team === t && s.alive));
    if (!upV[0] || !upV[1]) endRound(state, rules, upV[0] ? 0 : 1, 'wiped');
    return;
  }
  r.timeMs += dt;
  if (r.bomb && !r.bomb.defused) {
    r.bomb.leftMs -= dt;
    if (r.bomb.leftMs <= 0) {
      const b = r.bomb;
      explode(state, rules, map, b.x, b.y + 0.3, b.z, mode.bombRadius, mode.bombDamage, -1, b.by);
      endRound(state, rules, r.attackers, 'bomb');
      return;
    }
  }
  const up = [0, 1].map((t) => state.soldiers.some((s) => s.team === t && s.alive));
  if (!up[0] || !up[1]) { endRound(state, rules, up[0] ? 0 : 1, 'wiped'); return; }
  if (!r.bomb && r.timeMs >= mode.roundMs) endRound(state, rules, 1 - r.attackers, 'time');
}

/** Soldiers standing on a point push it towards their side; locked points (Breakthrough) cannot be taken. */
function capturePoints(state, rules, mode, dt) {
  for (const p of state.points) {
    if (p.locked) { p.contested = false; continue; }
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
}

/** Breakthrough: fight over the active sector; when the attackers hold all of it the front moves on. */
function stepFront(state, rules, mode, dt, map) {
  const f = state.front, att = f.attackers;
  capturePoints(state, rules, mode, dt);
  const open = f.sectors[f.sector].map((id) => state.points.find((p) => p.id === id)).filter(Boolean);
  if (open.length && open.every((p) => p.owner === att && !p.contested)) {
    for (const p of open) p.locked = true;
    f.sector++;
    if (f.sector >= f.sectors.length) { state.events.push({ type: 'sectorFall', sector: f.sector, last: true }); end(state, att); return; }
    for (const id of f.sectors[f.sector]) { const p = state.points.find((q) => q.id === id); if (p) p.locked = false; }
    state.teams[att].tickets += Math.floor(mode.sectorBonus * (f.ticketScale ?? 1));
    state.events.push({ type: 'sectorFall', sector: f.sector, next: f.sectors[f.sector] });
    // Anyone the moved front leaves outside their side's area gets longer to fall back.
    if (f.areas) {
      for (const s of state.soldiers) {
        if (!active(s)) continue;
        const area = allowedArea(state, map, s.team);
        if (area && !inRect(area, s.x, s.z)) s.oobLimitMs = rules.game.outOfBounds.fallBackMs;
      }
    }
  }
  if (state.teams[att].tickets <= 0) { end(state, 1 - att); return; }
  if (state.timeMs >= (f.timeLimitMs ?? mode.timeLimitMs)) end(state, 1 - att);
}

function stepMode(state, rules, dt, map) {
  const mode = rules.modes.modes[state.modeId];
  if (mode.blight) { stepBlight(state, rules, map, dt, blightHelpers); return; }
  if (mode.rounds) { stepRounds(state, rules, map, dt); return; }
  if (mode.sectors) { stepFront(state, rules, mode, dt, map); return; }
  if (mode.points) {
    capturePoints(state, rules, mode, dt);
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
/** Can a soldier be seen from afar in poor light? Torch on in the dark, near a burning flare, or a fresh muzzle flash of at least half size. */
export function lit(state, cond, o) {
  if (cond.dark && o.torch) return true;
  // A muzzle flash gives you away unless it is small (a suppressor or flash hider).
  if (cond.flashMs && state.timeMs - o.flashShotMs < cond.flashMs && o.flashSize >= 0.5) return true;
  for (const f of state.flares) if (Math.hypot(o.x - f.x, o.z - f.z) <= f.r) return true;
  return false;
}

export function view(state, rules, map, id, sightRange, hearRange) {
  const me = state.soldiers.find((s) => s.id === id);
  const eye = eyeOf(rules, me);
  const enemies = [];
  const cond = rules.conditions?.conditions[state.conditionId] ?? { sightMul: 1, hearMul: 1 };
  const torch = rules.conditions?.torch;
  const hearing = hearRange * (cond.hearMul ?? 1);
  // Special optics only help while you are looking through them.
  const optic = me.ads ? weaponOf(rules, me) : null;
  const thermal = !!optic?.thermal, night = !!optic?.nightSight;
  const hunts = !!rules.classes.classes[me.classId]?.zombie;
  for (const o of state.soldiers) {
    if (!active(o) || o.team === me.team) continue;
    const d = Math.hypot(o.x - me.x, o.z - me.z);
    const spotted = o.spottedUntil[me.team] > state.timeMs;
    // In the dark, in fog or a storm you see only so far, unless the other soldier is lit
    // (their torch, a flare, a muzzle flash) or caught in the beam of your own torch.
    let reach = lit(state, cond, o) ? sightRange : sightRange * (cond.sightMul ?? 1);
    // Looking through a thermal scope, poor conditions do not shorten your sight; through a
    // night scope, darkness does not (fog and storms still do).
    if (thermal || (night && cond.dark)) reach = sightRange;
    // A scope glinting your way gives its owner away from further off.
    if (glinting(rules, cond, o, me.x, me.z)) reach = Math.max(reach, sightRange * rules.game.soldier.glint.reachMul);
    // Bigger flashes show from further off (a compensator's from the full sight range).
    if (cond.flashMs && state.timeMs - o.flashShotMs < cond.flashMs) reach = Math.max(reach, sightRange * Math.min(1, o.flashSize));
    if (cond.dark && me.torch && torch && d <= torch.range) {
      const off = Math.abs(((Math.atan2(-(o.x - me.x), -(o.z - me.z)) - me.yaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      if (off <= torch.coneDeg * DEG / 2) reach = Math.max(reach, torch.range);
    }
    if (d > reach && !spotted && !hunts) continue;
    const oh = heightOf(rules, o);
    const clear = (h) => lineClear(map, me.x, eye, me.z, o.x, o.y + h, o.z) && (thermal || !smokeBlocks(state, me.x, eye, me.z, o.x, o.y + h, o.z));
    // The blighted hunt by smell: they always know where the living are.
    const seen = hunts || (d <= reach && (clear(oh * 0.75) || clear(oh * 0.95)));
    const hear = hearing * mod(o, 'hearMul', 1);
    const heard = d <= hear || (state.timeMs - o.loudShotMs < 400 && d <= hearing * 3);
    if (seen || heard || spotted) enemies.push({ id: o.id, x: o.x, y: o.y, z: o.z, stance: o.stance, height: oh, dist: d, seen });
  }
  const squad = squadOf(state, me);
  return {
    me, enemies,
    squad: squad ? { id: squad.id, leader: squad.leader, members: squad.members, order: squad.order, lead: state.soldiers.find((o) => o.id === squad.leader) ?? null } : null,
    allies: state.soldiers.filter((s) => s.alive && s.team === me.team && s.id !== id),
    downedAllies: state.soldiers.filter((s) => s.alive && s.downed && s.team === me.team),
    points: state.points,
    // Enemy drones in sight (in the air they stand out against the sky: always within sight range).
    drones: state.drones.filter((d) => d.team !== me.team && Math.hypot(d.x - me.x, d.z - me.z) <= sightRange && lineClear(map, me.x, eye, me.z, d.x, d.y, d.z))
      .map((d) => ({ id: d.id, x: d.x, y: d.y, z: d.z, dist: Math.hypot(d.x - me.x, d.y - eye, d.z - me.z) })),
    round: state.round ?? null,
    // VIP Escort: the VIP is marked for everyone.
    vip: (() => { const v = state.round && state.round.vip >= 0 ? state.soldiers.find((o) => o.id === state.round.vip) : null; return v ? { id: v.id, x: v.x, y: v.y, z: v.z, alive: active(v) } : null; })(),
    timeMs: state.timeMs,
  };
}
