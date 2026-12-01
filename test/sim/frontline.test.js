// Phase 19: the optional front-line system, on the Extrasolar War's worlds (once tested on
// Killzone: The Front's Corinth map; that mod was folded into the war). Control maths, sites
// changing hands, battles pushing the front, no settling and no peace in a front-line war, a
// world's fixed map, and base-ancient untouched.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, frontShares, frontlineOn } from '../../src/sim/index.js';
import { frontlineRound, frontlineBattle, sideOf, updateSites } from '../../src/sim/frontline.js';
import { canBuild } from '../../src/sim/cities.js';
import { switchTo } from '../../src/sim/worlds.js';
import { ruleset as base } from './fixtures.js';

const rs = (await loadReal(['base-ancient', 'killzone-war'])).ruleset;
const T = rs.tuning.frontline;
const CIVS = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
const fid = (s, civ) => s.factions.find((f) => f.civ === civ).id;

// The invasion of Vekta: the ISA's bases on Vekta, the Helghast already landed on its eastern shore.
function game(seed = 1) {
  return createGame(rs, { seed, players: CIVS.map((c) => ({ kind: c === 'isa' ? 'human' : 'ai', faction: c })), map: { preset: 'kw_vekta' }, scenario: 'invasion_of_vekta', speed: 'quick' });
}
const landOf = (s, t) => !rs.terrain[s.map.terrainIds[s.map.terrain[t]]]?.water;

test('a front-line world starts on its fixed map: bases, landed armies, a split front, at war, map known', () => {
  const s = game();
  assert.equal(frontlineOn(rs), true);
  assert.equal(s.world, 'vekta');
  assert.deepEqual([s.map.width, s.map.height], [56, 36]); // K11: Vekta is a whole planet now
  const isa = fid(s, 'isa');
  const hel = fid(s, 'helghast');
  assert.ok(Object.values(s.cities).some((c) => c.faction === isa));
  assert.ok(Object.values(s.units).some((u) => sideOf(s, rs, u.faction) === 1), 'the Helghast have landed');
  assert.equal(Object.values(s.units).filter((u) => u.type === 'settler').length, 0);
  assert.ok(s.wars.some((w) => w.split('|').includes(isa) && w.split('|').includes(hel)), 'at war');
  assert.equal(sideOf(s, rs, isa), 0);
  assert.equal(sideOf(s, rs, hel), 1);
  const [west, east] = frontShares(s, rs);
  assert.ok(west > 200 && east > 20, `${west} against ${east}`);
  for (const fog of Object.values(s.fog)) assert.ok(fog.every((v) => v >= 1), 'every tile explored');
});

test('control maths: armies push control towards their side by at most maxStep, it stays within -100 to 100, bases hold', () => {
  const s = game();
  const isa = fid(s, 'isa');
  s.units = {};
  const tile = s.frontline.control.findIndex((v, t) => v < -20 && landOf(s, t) && !Object.values(s.cities).some((c) => c.tile === t));
  assert.ok(tile >= 0, 'some Helghast-held ground');
  s.frontline.control[tile] = -60;
  s.units.u1 = { id: 'u1', type: 'rifle_squad', faction: isa, tile, hp: 100, moves: 2, activity: 'none', fortifiedTurns: 0, goto: null };
  const before = s.frontline.control.slice();
  frontlineRound(s, rs, []);
  const after = s.frontline.control;
  assert.ok(after[tile] > before[tile], 'pushed towards the ISA');
  assert.ok(after[tile] - before[tile] <= T.maxStep + Math.ceil(T.spread * 200), 'by a bounded step');
  for (const v of after) assert.ok(v >= -100 && v <= 100);
  for (const c of Object.values(s.cities)) assert.equal(after[c.tile], sideOf(s, rs, c.faction) === 0 ? 100 : -100);
});

test('sites switch owners when control crosses captureAt, with an event', () => {
  const s = game();
  switchTo(s, 'bastion');
  const reactor = Object.values(s.frontline.sites).find((x) => x.site === 'reactor');
  assert.equal(reactor.owner, 0);
  const events = [];
  s.frontline.control[reactor.tile] = -(T.captureAt - 1);
  updateSites(s, rs, events);
  assert.equal(reactor.owner, 0, 'not yet');
  s.frontline.control[reactor.tile] = -T.captureAt;
  updateSites(s, rs, events);
  assert.equal(reactor.owner, 1);
  assert.deepEqual(events.map((e) => [e.type, e.site, e.side]), [['siteCaptured', 'reactor', 1]]);
});

test('a battle pushes the front towards the side that came off better', () => {
  const s = game();
  const isa = fid(s, 'isa');
  const hel = fid(s, 'helghast');
  const target = s.frontline.control.findIndex((v, t) => landOf(s, t) && Math.abs(v) < 100 && !Object.values(s.cities).some((c) => c.tile === t));
  s.frontline.control[target] = 0;
  const spec = { attacker: { faction: isa, units: [{ ref: 'a', hp: 100 }] }, defender: { faction: hel, units: [{ ref: 'd', hp: 100 }], city: null }, target };
  frontlineBattle(s, rs, spec, { winner: 'none', units: [{ ref: 'a', hp: 90 }, { ref: 'd', hp: 40 }] }, []);
  assert.ok(s.frontline.control[target] > 0, 'the ISA did better: towards them');
  const s2 = game();
  s2.frontline.control[target] = 0;
  frontlineBattle(s2, rs, spec, { winner: 'defender', units: [{ ref: 'a', hp: 0 }, { ref: 'd', hp: 80 }] }, []);
  assert.ok(s2.frontline.control[target] < 0, 'the Helghast held: towards them');
});

test('no settling and no peace in a front-line war', () => {
  const s = game();
  const isa = fid(s, 'isa');
  const hel = fid(s, 'helghast');
  const city = Object.values(s.cities).find((c) => c.faction === isa);
  assert.equal(Object.values(rs.units).some((u) => (u.tags ?? []).includes('founder')), false, 'no settlers at all');
  assert.equal(canBuild(s, rs, city, { kind: 'unit', id: 'settler' }), false);
  s.diplomacy.met = [...new Set([...(s.diplomacy.met ?? []), [isa, hel].sort().join('|')])];
  const seat = { ...s, seatIndex: s.seatOrder.indexOf(isa) };
  const peace = applyCommand(seat, { type: 'proposeDeal', faction: isa, target: hel, deal: { give: [{ type: 'peace' }], get: [] } }, rs);
  assert.equal(peace.ok, false);
});

test('base-ancient games are untouched: no front, settlers found cities', () => {
  assert.equal(frontlineOn(base), false);
  const s = createGame(base, { seed: 5, players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' }, speed: 'quick' });
  assert.equal(s.frontline, undefined);
  assert.ok(Object.values(s.units).some((u) => u.type === 'settler'));
  const settler = Object.values(s.units).find((u) => u.type === 'settler' && u.faction === s.seatOrder[0]);
  const r = applyCommand(s, { type: 'foundCity', faction: settler.faction, unit: settler.id }, base);
  assert.equal(r.ok, true);
});
