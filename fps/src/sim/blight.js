// Blight: you and a bot squad hold out against endless waves of the blighted
// (colonists turned feral by spores from the mines). Waves come in from the
// map's edges; between waves the squad spends the cash its kills earned in the
// shop (ammo, health, barricades, upgrades, other guns, sentry guns, mines);
// the fallen come back at each break. The run ends when nobody is left
// standing. Rules only: every number is in rules/modes.json (blight). The
// blighted are soldiers of team 1 driven by their own brain in ai/bots.js,
// through the same commands as everyone else.

import { next } from './rng.js';
import { lineClear, columnTop, groundAt, wallEdgeAhead, setWall, wallBetween } from './map.js';

/** Open ground: nothing standing on the tile. */
const open = (map, x, z) => Math.abs(columnTop(map, x, z) - groundAt(map, x, z)) < 0.05;

/**
 * Places at the map's edge where the blighted can come in: open ground two metres inside the
 * border that can be walked to from the squad's base (a flood over open ground, through doors
 * but not walls), so nobody comes in where they could never get out.
 */
function edgeSpots(map) {
  const t = map.tile, W = map.w, H = map.h, seen = new Uint8Array(W * H);
  const at = (c, r) => ({ x: (c + 0.5) * t, z: (r + 0.5) * t });
  const base = map.spawns[0][0];
  const queue = [[Math.floor(base.x / t), Math.floor(base.z / t)]];
  seen[queue[0][1] * W + queue[0][0]] = 1;
  while (queue.length) {
    const [c, r] = queue.pop();
    const a = at(c, r);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c2 = c + dc, r2 = r + dr;
      if (c2 < 0 || r2 < 0 || c2 >= W || r2 >= H || seen[r2 * W + c2]) continue;
      const b = at(c2, r2);
      if (!open(map, b.x, b.z)) continue;
      const wall = wallBetween(map, a.x, a.z, b.x, b.z);
      if (wall && !wall.type.open.some(([lo, hi]) => lo <= 0.05 && hi >= 1.8)) continue;
      seen[r2 * W + c2] = 1;
      queue.push([c2, r2]);
    }
  }
  const out = [];
  for (let c = 1; c < W - 1; c++) for (const r of [1, H - 2]) if (seen[r * W + c]) out.push(at(c, r));
  for (let r = 2; r < H - 2; r++) for (const c of [1, W - 2]) if (seen[r * W + c]) out.push(at(c, r));
  return out;
}

/** The squad and a pool of blighted bodies (brought in as each wave needs them). */
export function setupBlight(state, rules, map, setup, mode, h) {
  const names = [...rules.factions.sides[state.teams[0].side].callsigns];
  for (let i = 0; i < mode.squadSize; i++) {
    const isPlayer = i === 0 && setup.playerTeam === 0;
    const classId = isPlayer ? setup.playerClass : rules.game.botClassMix[i % rules.game.botClassMix.length];
    const name = isPlayer ? setup.playerName : names.splice(Math.floor(next(state.rng) * names.length), 1)[0] ?? `Bot ${i}`;
    const s = h.newSoldier(state, 0, classId, name, !isPlayer);
    s.loadout = isPlayer ? h.validLoadout(rules, classId, setup.playerLoadout) : h.randomLoadout(rules, classId, () => next(state.rng), false);
    s.cash = mode.startCash;
    if (isPlayer) state.playerId = s.id;
    h.spawn(state, rules, map, s, 'base');
  }
  for (let i = 0; i < mode.maxAlive; i++) {
    const z = h.newSoldier(state, 1, 'shambler', '', true);
    z.loadout = { weapon: 'claws' };
    z.alive = false; z.pooled = true; z.respawnMs = Infinity; z.deathMs = -1e9;
    z.spottedUntil = [-1e9, -1e9];
  }
  state.blight = { wave: 0, phase: 'build', timerMs: mode.firstBuildMs, toSpawn: 0, spawnMs: 0, edges: edgeSpots(map) };
  state.sentries = [];
}

const blightedClass = (rules, s) => rules.classes.classes[s.classId];
export const isBlighted = (rules, s) => !!blightedClass(rules, s)?.zombie;

/** Which kind the next one is: shares grow with the wave, the rest are shamblers. */
function pickKind(state, mode, wave) {
  const r = next(state.rng);
  let acc = 0;
  for (const [kind, m] of Object.entries(mode.mix)) {
    if (wave < m.from) continue;
    acc += Math.min(m.max, m.share + m.grow * (wave - m.from));
    if (r < acc) return kind;
  }
  return 'shambler';
}

function bringIn(state, rules, map, mode, h) {
  const b = state.blight;
  const z = state.soldiers.find((s) => s.team === 1 && s.pooled && !s.alive);
  if (!z) return false;
  const squad = state.soldiers.filter((s) => s.team === 0 && s.alive);
  const far = (p) => Math.min(...squad.map((s) => Math.hypot(s.x - p.x, s.z - p.z)), 1e9);
  const ok = b.edges.filter((p) => far(p) >= mode.spawnAway);
  const from = ok.length ? ok : [...b.edges].sort((p, q) => far(q) - far(p)).slice(0, 8);
  const at = from[Math.floor(next(state.rng) * from.length)];
  const kind = pickKind(state, mode, b.wave);
  z.classId = kind;
  z.loadout = { weapon: 'claws' };
  h.spawn(state, rules, map, z, 'base');
  const so = rules.game.soldier, cls = rules.classes.classes[kind];
  Object.assign(z, { x: at.x, z: at.z, px: at.x, pz: at.z, y: columnTop(map, at.x, at.z), protectMs: 0 });
  z.py = z.y;
  z.hp = so.health * cls.healthMul * (1 + mode.hpGrowth * (b.wave - 1));
  z.maxHp = z.hp;
  z.waveSpeed = Math.min(mode.speedCap, 1 + mode.speedGrowth * (b.wave - 1));
  z.mods = { ...z.mods, regenCap: 0 };
  z.mag = 999; z.reserve = 0; z.burst = false;
  state.events.push({ type: 'blightIn', id: z.id, kind });
  return true;
}

function startWave(state, mode) {
  const b = state.blight;
  b.wave++;
  b.phase = 'wave';
  b.toSpawn = mode.base + mode.perWave * b.wave;
  b.spawnMs = 0;
  state.events.push({ type: 'waveStart', wave: b.wave, count: b.toSpawn });
}

/** A wave beaten: a break, a bonus for everyone standing, the fallen back, bots topped up. */
function endWave(state, rules, map, mode, h) {
  const b = state.blight;
  b.phase = 'build';
  b.timerMs = mode.buildMs;
  for (const s of state.soldiers) {
    if (s.team !== 0) continue;
    if (h.active(s)) s.cash += mode.waveBonus;
    if (s.alive && s.downed) { s.downed = false; s.hp = rules.game.soldier.health * 0.5; }
    else if (!s.alive) { h.spawn(state, rules, map, s, 'base'); state.events.push({ type: 'spawn', id: s.id }); }
    // Bots do not shop: they are given a full load at each break instead.
    if (s.isBot) h.refill(rules, s);
  }
  state.events.push({ type: 'waveEnd', wave: b.wave });
}

/** Every tick of a Blight match. */
export function stepBlight(state, rules, map, dt, h) {
  const mode = rules.modes.modes[state.modeId];
  const b = state.blight;
  // Kills this tick: cash for the killer, and bloaters burst.
  for (const e of state.events) {
    if (e.type !== 'kill') continue;
    const dead = state.soldiers.find((s) => s.id === e.id);
    if (!dead || dead.team !== 1) continue;
    const cls = blightedClass(rules, dead);
    const killer = state.soldiers.find((s) => s.id === e.by);
    if (killer && killer.team === 0) killer.cash += cls?.cash ?? 0;
    if (cls?.burst && !dead.burst) {
      dead.burst = true;
      h.explode(state, rules, map, dead.x, dead.y + 1, dead.z, cls.burst.radius, cls.burst.damage, 1, dead.id);
      state.events.push({ type: 'burst', id: dead.id, x: dead.x, y: dead.y + 1, z: dead.z, r: cls.burst.radius });
    }
  }
  stepSentries(state, rules, map, dt, h);
  if (b.phase === 'build') {
    b.timerMs -= dt;
    if (b.timerMs <= 0) startWave(state, mode);
    return;
  }
  b.spawnMs -= dt;
  const alive = state.soldiers.filter((s) => s.team === 1 && s.alive).length;
  if (b.toSpawn > 0 && alive < mode.maxAlive && b.spawnMs <= 0 && bringIn(state, rules, map, mode, h)) { b.toSpawn--; b.spawnMs = mode.spawnGapMs; }
  // One that has kept far from the squad for too long (lost, or stuck somewhere) comes in again elsewhere.
  for (const z of state.soldiers) {
    if (z.team !== 1 || !z.alive) continue;
    const near = state.soldiers.some((s) => s.team === 0 && h.active(s) && Math.hypot(s.x - z.x, s.z - z.z) < mode.lostRange);
    z.lostMs = near ? 0 : (z.lostMs ?? 0) + dt;
    if (z.lostMs > mode.lostMs) { z.alive = false; z.lostMs = 0; z.deathMs = -1e9; b.toSpawn++; state.events.push({ type: 'blightLost', id: z.id }); }
  }
  if (!state.soldiers.some((s) => s.team === 0 && h.active(s))) {
    b.phase = 'over';
    state.events.push({ type: 'runOver', wave: b.wave });
    h.end(state, 1);
    return;
  }
  if (b.toSpawn === 0 && alive === 0) endWave(state, rules, map, mode, h);
}

/** Sentry guns: turn to the nearest blighted one in sight and fire until they run dry or time out. */
function stepSentries(state, rules, map, dt, h) {
  const it = rules.modes.modes[state.modeId].shop.items.sentry;
  for (const g of [...state.sentries]) {
    g.leftMs -= dt; g.fireMs -= dt;
    if (g.leftMs <= 0 || g.ammo <= 0) {
      state.sentries = state.sentries.filter((x) => x !== g);
      state.events.push({ type: 'sentryGone', id: g.id });
      continue;
    }
    if (g.fireMs > 0) continue;
    let best = null, bd = it.range;
    for (const z of state.soldiers) {
      if (z.team === g.team || !h.active(z)) continue;
      const d = Math.hypot(z.x - g.x, z.z - g.z);
      if (d < bd && lineClear(map, g.x, g.y + 1.1, g.z, z.x, z.y + 1.1, z.z)) { best = z; bd = d; }
    }
    if (!best) continue;
    g.yaw = Math.atan2(-(best.x - g.x), -(best.z - g.z));
    g.fireMs = it.fireMs; g.ammo--;
    const owner = state.soldiers.find((s) => s.id === g.owner) ?? null;
    state.events.push({ type: 'sentryShot', id: g.id, x: g.x, y: g.y + 1.1, z: g.z, ex: best.x, ey: best.y + 1.1, ez: best.z });
    h.damage(state, rules, best, owner, it.damage, false, { x: best.x, y: best.y + 1.1, z: best.z, dx: best.x - g.x, dy: 0, dz: best.z - g.z });
  }
}

/** Buy something from the shop (between waves only). Returns true if it was bought. */
export function buy(state, rules, map, s, itemId, h) {
  const mode = rules.modes.modes[state.modeId];
  const it = mode.shop?.items[itemId];
  if (!it || state.blight?.phase !== 'build' || !h.active(s)) return false;
  const tier = s.dmgTier ?? 0;
  const cost = itemId === 'upgrade' ? it.cost * (tier + 1) : it.cost;
  if ((s.cash ?? 0) < cost) return false;
  let ok = true;
  if (itemId === 'ammo') h.refill(rules, s);
  else if (itemId === 'health') { if (s.hp >= rules.game.soldier.health) ok = false; else s.hp = rules.game.soldier.health; }
  else if (itemId === 'upgrade') { if (tier >= it.maxTier) ok = false; else { s.dmgTier = tier + 1; s.dmgMul = 1 + it.damageStep * s.dmgTier; } }
  else if (it.weapon) {
    if (s.loadout?.weapon === it.weapon) ok = false;
    else { s.loadout = { ...s.loadout, weapon: it.weapon, attach: {} }; s.slot = 0; h.refill(rules, s); }
  } else if (itemId === 'barricade') ok = barricade(state, map, s, it.reach);
  else if (itemId === 'sentry') {
    if (state.sentries.filter((g) => g.owner === s.id).length >= it.maxEach) ok = false;
    else {
      const x = s.x - Math.sin(s.yaw) * 1.5, z = s.z - Math.cos(s.yaw) * 1.5;
      if (!lineClear(map, s.x, s.y + 0.5, s.z, x, s.y + 0.5, z)) ok = false;
      else {
        const g = { id: state.nextId++, owner: s.id, team: s.team, x, y: s.y, z, yaw: s.yaw, leftMs: it.lastMs, ammo: it.ammo, fireMs: 0 };
        state.sentries.push(g);
        state.events.push({ type: 'sentryUp', id: g.id, x, y: g.y, z });
      }
    }
  } else if (itemId === 'mine') ok = h.placeMine(state, rules, map, s);
  if (!ok) return false;
  s.cash -= cost;
  state.events.push({ type: 'buy', id: s.id, item: itemId });
  return true;
}

const BOARDED = { door: 'doorBoarded', window: 'windowBoarded', doorwin2: 'doorwin2Boarded', winwin2: 'winwin2Boarded', breach: 'doorBoarded' };

/** Board up the door or window you face, if one is within reach. */
function barricade(state, map, s, reach) {
  const e = wallEdgeAhead(map, s.x, s.z, s.yaw, reach);
  if (!e || !BOARDED[e.type.id]) return false;
  setWall(map, e.vertical, e.idx, BOARDED[e.type.id]);
  state.events.push({ type: 'build', id: s.id, barricade: true });
  return true;
}
