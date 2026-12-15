// Weather and time of day: who can see whom, torches, flares and muzzle flashes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch, step, view, weaponOf, aimSway } from '../../fps/src/sim/match.js';
import { createBots, botCommands } from '../../fps/src/ai/bots.js';

const rules = loadRules();

/** You and one enemy facing each other across open ground, 30 m apart. */
function duel(conditions) {
  const { state, map } = createMatch(rules, { seed: 'cond', mode: 'tdm', map: 'colony', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 1, conditions });
  const me = state.soldiers.find((s) => s.id === state.playerId);
  const foe = state.soldiers.find((s) => s.team === 1);
  Object.assign(me, { x: 30, y: 0, z: 30, yaw: -Math.PI / 2, loudShotMs: -1e9 });
  Object.assign(foe, { x: 60, y: 0, z: 30, yaw: Math.PI / 2, loudShotMs: -1e9 });
  return { state, map, me, foe };
}

const sight = 55, hear = 12;
const sees = (d, who, other) => view(d.state, rules, d.map, who.id, sight, hear).enemies.some((e) => e.id === other.id && e.seen);

test('by day you are seen at 30 m; at night, in a storm or fog only if lit up', () => {
  const day = duel('day');
  assert.ok(sees(day, day.foe, day.me));
  for (const c of ['night', 'sandstorm', 'fog']) {
    const d = duel(c);
    assert.equal(d.state.conditionId, c);
    assert.ok(!sees(d, d.foe, d.me), `${c}: unlit at 30 m you are hidden`);
  }
  // Night: your torch gives you away; your torch also shows you the enemy in its beam.
  const n = duel('night');
  n.me.torch = true;
  assert.ok(sees(n, n.foe, n.me), 'a torch is seen from afar');
  n.me.torch = false;
  n.foe.x = 55; // 25 m: inside torch range but beyond night sight (55 x 0.4 = 22 m)
  assert.ok(!sees(n, n.me, n.foe));
  n.me.torch = true;
  assert.ok(sees(n, n.me, n.foe), 'your torch shows the enemy in its beam');
  // A muzzle flash gives you away for a moment.
  const f = duel('night');
  f.me.flashShotMs = f.state.timeMs; f.me.flashSize = 1;
  assert.ok(sees(f, f.foe, f.me));
  // A burning flare lights everyone near it.
  const fl = duel('night');
  fl.state.flares.push({ id: 99, team: 1, x: 32, y: 0, z: 30, r: rules.conditions.flare.radius, leftMs: 10000 });
  assert.ok(sees(fl, fl.foe, fl.me), 'standing in flare light you are seen');
});

test('a thrown flare burns for its time; bots only carry flares in the dark; random weather is decided by the seed', () => {
  const d = duel('night');
  d.me.loadout = { ...d.me.loadout, gadget: 'flare' };
  d.me.gadgetCharges = 1;
  d.foe.alive = false; d.foe.respawnMs = 1e9;
  let lit = 0;
  for (let i = 0; i < 60 * 30; i++) {
    step(d.state, rules, d.map, new Map([[d.me.id, { gadget: i === 0, yaw: d.me.yaw }]]));
    if (d.state.flares.length) lit++;
  }
  assert.ok(Math.abs(lit / 60 - rules.conditions.flare.lastMs / 1000) < 1, `burned ${lit / 60} s`);
  const dayMatch = createMatch(rules, { seed: 1, mode: 'conquest', map: 'colony', playerTeam: -1, teamSize: 15, conditions: 'day' });
  assert.ok(dayMatch.state.soldiers.every((s) => s.loadout.gadget !== 'flare'));
  const a = createMatch(rules, { seed: 'w', mode: 'conquest', map: 'colony', playerTeam: -1, conditions: 'random' }).state.conditionId;
  const b = createMatch(rules, { seed: 'w', mode: 'conquest', map: 'colony', playerTeam: -1, conditions: 'random' }).state.conditionId;
  assert.equal(a, b);
  assert.ok(rules.conditions.order.includes(a));
});

test('night matches play out: bots use torches and flares and still fight', () => {
  const { state, map } = createMatch(rules, { seed: 'night', mode: 'conquest', map: 'refinery', playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize: 10, conditions: 'night' });
  const bots = createBots(state, rules, map, 'veteran');
  let torches = 0, flares = 0;
  for (let i = 0; i < 60 * 60 * 3; i++) {
    step(state, rules, map, botCommands(bots, state, new Map()));
    if (i % 600 === 0) torches = Math.max(torches, state.soldiers.filter((s) => s.alive && s.torch).length);
    flares += state.events.filter((e) => e.type === 'flare').length;
  }
  assert.ok(torches > 0, 'some bots carry torches');
  assert.ok(flares > 0, 'flares were thrown');
  assert.ok(state.teams[0].kills + state.teams[1].kills > 15, 'they still found each other');
});

test('muzzle flashes: a plain gun or compensator gives you away at night, a flash hider or suppressor does not', () => {
  const shoot = (barrel) => {
    const d = duel('night');
    d.me.loadout = { ...d.me.loadout, weapon: 'rifle', attach: { rifle: barrel ? { barrel } : {} } };
    d.me.slot = 0;
    d.me.mag = 30;
    d.foe.alive = true;
    step(d.state, rules, d.map, new Map([[d.me.id, { fire: true, yaw: d.me.yaw, pitch: 0.3 }], [d.foe.id, {}]]));
    return { seen: sees(d, d.foe, d.me), flash: weaponOf(rules, d.me).flash, d };
  };
  const plain = shoot(null), comp = shoot('compensator'), hider = shoot('flashHider'), quiet = shoot('suppressor');
  assert.ok(plain.flash === 1 && comp.flash > 1 && hider.flash < 0.5 && quiet.flash < hider.flash);
  assert.ok(plain.seen, 'a plain rifle flash is seen at 30 m');
  assert.ok(comp.seen, 'a compensator flash is seen');
  assert.ok(!hider.seen, 'a flash hider keeps you hidden');
  assert.ok(!quiet.seen, 'a suppressor keeps you hidden');
  const ev = plain.d.state.events.find((e) => e.type === 'shot');
  assert.equal(ev.flash, 1);
  // Every flash-changing barrel item says so in its blurb, and every item still has a cost.
  for (const id of ['suppressor', 'compensator', 'flashHider', 'longBarrel', 'shortBarrel']) {
    assert.ok(/flash/i.test(rules.text[`attach.${id}.blurb`]), `${id} blurb mentions the flash`);
  }
  const fh = rules.loadouts.attachments.items.flashHider.mods;
  assert.ok(fh.kickMul > 1 || fh.rangeMul < 1, 'the flash hider has a cost');
});

test('special optics: a thermal scope sees through fog, darkness and smoke while aiming; a night scope through darkness only', () => {
  const fit = (d, optic) => { d.me.loadout.attach = { [d.me.loadout.weapon]: { optic } }; };
  for (const c of ['night', 'fog']) {
    const d = duel(c);
    fit(d, 'thermal');
    assert.ok(!sees(d, d.me, d.foe), `${c}: not while the scope is down`);
    d.me.ads = true;
    assert.ok(sees(d, d.me, d.foe), `${c}: thermal sees the enemy`);
  }
  const s = duel('day');
  s.state.smokes.push({ id: 98, x: 45, y: 1.5, z: 30, r: 4, leftMs: 10000 });
  assert.ok(!sees(s, s.me, s.foe), 'smoke hides by day');
  fit(s, 'thermal'); s.me.ads = true;
  assert.ok(sees(s, s.me, s.foe), 'thermal sees through smoke');
  const n = duel('night');
  fit(n, 'nightScope'); n.me.ads = true;
  assert.ok(sees(n, n.me, n.foe), 'a night scope sees in the dark');
  const f = duel('fog');
  fit(f, 'nightScope'); f.me.ads = true;
  assert.ok(!sees(f, f.me, f.foe), 'but not through fog');
  assert.equal(weaponOf(rules, f.me).nightSight, true);
});

test('scope glint: a scope aimed your way by day gives its owner away from further off; not at night or aimed elsewhere', () => {
  const setUp = (c) => {
    const d = duel(c);
    // An open line across the colony, 68 m long.
    Object.assign(d.me, { x: 14, z: 16 });
    Object.assign(d.foe, { x: 82, z: 16, ads: true });
    d.foe.loadout = { ...d.foe.loadout, weapon: 'dmr', attach: {} };
    return d;
  };
  const day = setUp('day');
  assert.equal(weaponOf(rules, day.foe).glint, true);
  assert.ok(sees(day, day.me, day.foe), '68 m: beyond normal sight, but the glint shows');
  day.foe.ads = false;
  assert.ok(!sees(day, day.me, day.foe), 'not aiming: no glint');
  day.foe.ads = true; day.foe.yaw = 0;
  assert.ok(!sees(day, day.me, day.foe), 'aimed elsewhere: no glint');
  const night = setUp('night');
  assert.ok(!sees(night, night.me, night.foe), 'no glint at night');
  const plain = setUp('day');
  plain.foe.loadout = { ...plain.foe.loadout, weapon: 'rifle', attach: { rifle: { optic: 'holo' } } };
  assert.ok(!sees(plain, plain.me, plain.foe), 'a holographic sight does not glint');
});

test('holding breath steadies the sight until breath runs out; then it drifts more until you recover', () => {
  const d = duel('day');
  const { state, map, me } = d;
  const sw = rules.game.soldier.sway;
  const cmd = (breath) => new Map([[me.id, { ads: true, breath, yaw: me.yaw }]]);
  for (let i = 0; i < 60; i++) step(state, rules, map, cmd(false));
  const calm = me.swayK;
  for (let i = 0; i < 40; i++) step(state, rules, map, cmd(true));
  assert.ok(me.holding && me.swayK < calm * 0.4, 'holding breath steadies the sight');
  const ticks = Math.ceil(sw.holdMs / state.dt) + 5;
  for (let i = 0; i < ticks; i++) step(state, rules, map, cmd(true));
  assert.ok(!me.holding && me.tiredMs > 0, 'out of breath');
  for (let i = 0; i < 40; i++) step(state, rules, map, cmd(true));
  assert.ok(me.swayK > calm, 'out of breath, the sight drifts more');
  for (let i = 0; i < Math.ceil((sw.tiredMs + sw.refillMs) / state.dt) + 5; i++) step(state, rules, map, cmd(false));
  assert.equal(me.tiredMs, 0);
  assert.ok(Math.abs(me.breathMs - sw.holdMs) < 1, 'breath refilled');
  const a = aimSway(rules, state, me);
  assert.ok(Number.isFinite(a.yaw) && Math.abs(a.yaw) <= sw.amp * sw.tiredMul && Math.abs(a.pitch) <= sw.amp * sw.tiredMul);
});
