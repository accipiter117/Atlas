// Historical theatres H3 (docs/THEATRES.md section 5.4): minor powers. Placement, never
// founding, patronage from gifts, trade routes and defence, outbidding, the patron's bonus,
// joining the patron's wars, conquest, never winning, and the AI courting and protecting them.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, effectsFor, cityYields, COMMANDS, view, worldFromView, victoryProgress } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { minorsRound, noteMinorEvents } from '../../src/sim/minors.js';
import { spawnUnit } from '../../src/sim/buildings.js';
import { eliminate } from '../../src/sim/elimination.js';
import { checkVictory } from '../../src/sim/victories/index.js';
import { canBuild } from '../../src/sim/cities.js';
import { nextCourtship } from '../../src/ai/planners/minors.js';

// These tests are about influence and patrons, the system envoys replace when tuning.envoys is set
// (docs/DEPTH.md 5; envoys have their own tests in envoys.test.js): here it is switched off.
const withEnvoys = (await loadReal(['base-ancient', 'earth-maps', 'test-theatre-tsl'])).ruleset;
const rs = { ...withEnvoys, tuning: { ...withEnvoys.tuning, envoys: null } };
const hist = (await loadReal(['base-ancient', 'earth-maps', 'test-theatre-218bc'])).ruleset;
const players = (n) => [{ kind: 'human', faction: 'rome' }, ...Array.from({ length: n - 1 }, () => ({ kind: 'ai' }))];
const fresh = () => cloneState(createGame(rs, { seed: 5, players: players(6), map: {} }));
const minorId = (s, id) => s.factions.find((f) => f.minor === id).id;
const civId = (s, civ) => s.factions.find((f) => f.civ === civ).id;
const round = (s) => { const ev = []; minorsRound(s, rs, ev, { spawnUnit }); return ev; };
const capitalOf = (s, f) => Object.values(s.cities).find((c) => c.faction === f && c.capital);
const war = (s, a, b) => s.wars.includes([a, b].sort().join('|'));
/** Act as faction f on its own turn. */
const as = (s, f, cmd) => { s.seatIndex = s.seatOrder.indexOf(f); return applyCommand(s, { ...cmd, faction: f }, rs); };

test('minor powers start settled, with a small army, after the players, and never found a city', () => {
  const s = fresh();
  const minors = s.factions.filter((f) => f.minor);
  assert.deepEqual(minors.map((f) => f.minor), rs.theatres.test_mediterranean_tsl.minors);
  assert.ok(s.factions.findIndex((f) => f.minor) === 6, 'minors come after the six players');
  for (const f of minors) {
    const cities = Object.values(s.cities).filter((c) => c.faction === f.id);
    assert.equal(cities.length, rs.minors[f.minor].cities.length, `${f.minor} has its cities`);
    assert.ok(Object.values(s.units).some((u) => u.faction === f.id), `${f.minor} has defenders`);
    assert.ok(!Object.values(s.units).some((u) => u.faction === f.id && u.type === 'settler'), 'no settlers');
    assert.equal(canBuild(s, rs, cities[0], { kind: 'unit', id: 'settler' }), false, 'a minor cannot train a settler');
  }
  assert.equal(Object.values(s.cities).find((c) => c.faction === minorId(s, 'massalia')).name, 'Massalia');
  // A historical setup has its minors too.
  const h = createGame(hist, { seed: 3, players: players(4), map: {} });
  assert.deepEqual(h.factions.filter((f) => f.minor).map((f) => f.minor), ['massalia', 'numidia']);
});

test('a gift of gold buys influence, and enough influence makes you patron with the bonus', () => {
  const s = fresh();
  const rome = civId(s, 'rome');
  const tyre = minorId(s, 'tyre');
  s.factions.find((f) => f.id === rome).stocks.gold = 500;
  const cap = capitalOf(s, rome) ?? null;
  const r = as(s, rome, { type: 'giftMinor', minor: tyre, gold: 80 });
  assert.ok(r.ok, JSON.stringify(r.error));
  assert.equal(r.state.minors[tyre].influence[rome], 40);
  assert.equal(r.state.factions.find((f) => f.id === rome).stocks.gold, 420);
  assert.equal(as(r.state, rome, { type: 'giftMinor', minor: tyre, gold: 5 }).error.code, 'badGift');
  assert.equal(as(r.state, rome, { type: 'giftMinor', minor: tyre, gold: 9999 }).error.code, 'notEnoughGold');
  const t = r.state;
  const ev = round(t);
  assert.equal(t.minors[tyre].patron, rome);
  assert.ok(ev.some((e) => e.type === 'patronGained' && e.faction === rome));
  // Tyre is mercantile: +4 gold in the patron's capital, through the effects registry.
  assert.ok(effectsFor(t, rs, rome).some((e) => e.source.kind === 'patron' && e.source.id === 'tyre'));
  if (cap) {
    const c = t.cities[cap.id];
    const before = cityYields(s, rs, s.cities[cap.id]).gold;
    assert.equal(cityYields(t, rs, c).gold, before + 4);
  }
  // A minor cannot be anyone's patron, and gifts never go to a minor at war with you.
  t.wars.push([rome, tyre].sort().join('|'));
  assert.equal(as(t, rome, { type: 'giftMinor', minor: tyre, gold: 20 }).error.code, 'atWar');
});

test('trade routes into a minor\'s city and killing its enemies earn influence; influence fades', () => {
  const s = fresh();
  const egypt = civId(s, 'egypt');
  const judea = minorId(s, 'judea');
  const city = Object.values(s.cities).find((c) => c.faction === judea);
  s.trade.routes.push({ id: 'r1', faction: egypt, origin: 'cX', dest: city.id, path: [] });
  round(s);
  assert.equal(s.minors[judea].influence[egypt], rs.tuning.minors.routeInfluence - rs.tuning.minors.decay);
  // Defence: Persia is at war with Judea; Egypt kills a Persian unit.
  const persia = civId(s, 'persia');
  s.wars.push([persia, judea].sort().join('|'));
  noteMinorEvents(s, rs, [{ type: 'unitKilled', faction: persia, by: egypt, unit: 'u0', tile: 0 }]);
  assert.equal(s.minors[judea].influence[egypt], rs.tuning.minors.routeInfluence - rs.tuning.minors.decay + rs.tuning.minors.defenceInfluence);
  // Without the route, influence fades each round.
  s.trade.routes = [];
  const was = s.minors[judea].influence[egypt];
  round(s);
  assert.equal(s.minors[judea].influence[egypt], was - rs.tuning.minors.decay);
});

test('a rival outbids the patron only by beating them by the margin', () => {
  const s = fresh();
  const [rome, carthage] = [civId(s, 'rome'), civId(s, 'carthage')];
  const m = minorId(s, 'syracuse');
  s.minors[m].influence = { [rome]: 41 };
  round(s);
  assert.equal(s.minors[m].patron, rome);
  s.minors[m].influence = { [rome]: 41, [carthage]: 46 };
  round(s);
  assert.equal(s.minors[m].patron, rome, 'not enough to outbid');
  s.minors[m].influence = { [rome]: 41, [carthage]: 52 };
  const ev = round(s);
  assert.equal(s.minors[m].patron, carthage, 'outbid');
  assert.ok(ev.some((e) => e.type === 'patronLost' && e.faction === rome && e.to === carthage));
  // Declaring war on a minor loses all your influence with it.
  s.seatIndex = s.seatOrder.indexOf(carthage);
  const r = applyCommand(s, { type: 'declareWar', faction: carthage, target: m }, rs);
  assert.ok(r.ok);
  round(r.state);
  assert.equal(r.state.minors[m].influence[carthage], undefined);
  assert.equal(r.state.minors[m].patron, rome, 'the patronage goes back to the next in line');
});

test('a minor joins its patron\'s wars and leaves them at the peace', () => {
  const s = fresh();
  const [rome, gaul] = [civId(s, 'rome'), civId(s, 'gaul')];
  const m = minorId(s, 'massalia');
  s.minors[m].influence = { [rome]: 60 };
  s.wars.push([rome, gaul].sort().join('|'));
  const ev = round(s);
  assert.ok(war(s, m, gaul), 'Massalia fights Rome\'s war');
  assert.deepEqual(s.minors[m].joined, [gaul]);
  assert.ok(ev.some((e) => e.type === 'minorJoinedWar' && e.target === gaul));
  s.wars = s.wars.filter((k) => k !== [rome, gaul].sort().join('|'));
  round(s);
  assert.ok(!war(s, m, gaul), 'and makes peace with Rome');
  assert.deepEqual(s.minors[m].joined, []);
});

test('a militaristic minor hands its patron a unit every few turns', () => {
  const s = fresh();
  const carthage = civId(s, 'rome');
  const m = minorId(s, 'numidia');
  // Rome needs a capital to receive the horsemen.
  const settler = Object.values(s.units).find((u) => u.faction === carthage && u.type === 'settler');
  const r = as(s, carthage, { type: 'foundCity', unit: settler.id });
  assert.ok(r.ok);
  const t = r.state;
  t.minors[m].influence = { [carthage]: 140 };
  round(t);
  const every = rs.minors.numidia.gift.every;
  const horses = () => Object.values(t.units).filter((u) => u.faction === carthage && u.type === 'horseman').length;
  const before = horses();
  for (let k = 1; k < every; k += 1) { t.turn += 1; round(t); }
  assert.equal(horses(), before);
  t.turn += 1;
  const ev = round(t);
  assert.equal(horses(), before + 1);
  assert.ok(ev.some((e) => e.type === 'minorGift' && e.unitType === 'horseman'));
});

test('conquest: a minor with no cities is gone, and so is its bonus', () => {
  const s = fresh();
  const rome = civId(s, 'rome');
  const m = minorId(s, 'tyre');
  s.minors[m].influence = { [rome]: 60 };
  round(s);
  assert.ok(effectsFor(s, rs, rome).some((e) => e.source.kind === 'patron'));
  for (const c of Object.values(s.cities)) if (c.faction === m) c.faction = rome;
  eliminate(s, rs, []);
  const ev = round(s);
  assert.equal(s.factions.find((f) => f.id === m).alive, false);
  assert.equal(s.minors[m].patron, null);
  assert.ok(ev.some((e) => e.type === 'patronLost' && e.conquered));
  assert.ok(!effectsFor(s, rs, rome).some((e) => e.source.kind === 'patron'));
});

test('minor powers never win and are left out of the victory table', () => {
  const s = fresh();
  s.turn = 191;
  checkVictory(s, rs, []);
  assert.ok(s.winner);
  assert.ok(!s.factions.find((f) => f.id === s.winner.faction).minor);
  for (const v of victoryProgress(s, rs)) assert.ok(v.rows.every((r) => !s.factions.find((f) => f.id === r.faction).minor));
  assert.ok(COMMANDS.giftMinor);
});

test('the AI courts a minor when it has gold to spare, and goes to war to protect its own', () => {
  const s = fresh();
  const egypt = civId(s, 'egypt');
  const tyre = minorId(s, 'tyre');
  s.factions.find((f) => f.id === egypt).stocks.gold = 400;
  s.fog[egypt] = s.fog[egypt].map(() => 2); // Egypt knows the whole map
  s.seatIndex = s.seatOrder.indexOf(egypt);
  let v = view(s, egypt, rs);
  const gift = nextCourtship(worldFromView(v), v, rs, {});
  assert.equal(gift?.cmd.type, 'giftMinor');
  // Protecting: Persia attacks Tyre, whose patron is Egypt.
  const persia = civId(s, 'persia');
  s.minors[tyre].influence = { [egypt]: 100 };
  s.minors[tyre].patron = egypt;
  s.wars.push([persia, tyre].sort().join('|'));
  for (const u of Object.values(s.units)) if (u.faction === persia) delete s.units[u.id];
  v = view(s, egypt, rs);
  const protect = nextCourtship(worldFromView(v), v, rs, {});
  assert.deepEqual([protect?.cmd.type, protect?.cmd.target], ['declareWar', persia]);
});
