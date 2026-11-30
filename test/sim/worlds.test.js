// Several worlds in one game (Killzone Extrasolar War, phase K1a; docs/KILLZONE.md 8.1).
// Each world keeps its own map, fog, borders, units, cities and front line; nothing leaks
// between them; games stay reproducible; and a one-world game is untouched.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, view, fingerprint, currentFactionId } from '../../src/sim/index.js';
import { activeWorld, allCities, allUnits, lookAt, worldData, worldIds, wholeGame, switchTo } from '../../src/sim/worlds.js';
import { eliminate } from '../../src/sim/elimination.js';
import { cloneState } from '../../src/sim/commands.js';
import { aiGame } from '../ai/harness.js';

const two = (await loadReal(['base-ancient', 'test-two-worlds'])).ruleset;
// The Extrasolar War (once a two-world test mod on Killzone: The Front, folded into the war).
const kz = (await loadReal(['base-ancient', 'killzone-war'])).ruleset;
const KZ_CIVS = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
const war = (seed) => ({ seed, players: KZ_CIVS.map((c) => ({ kind: 'ai', faction: c })), map: { preset: 'kw_vekta' } });
const base = (await loadReal(['base-ancient'])).ruleset;

const setup = (seed, players = 2) => ({ seed, players: Array.from({ length: players }, (_, i) => ({ kind: i ? 'ai' : 'human' })), map: { size: 'small', type: 'continents' } });

test('a one-world game has no trace of the worlds system', () => {
  const s = createGame(base, setup(3));
  assert.equal(s.world, undefined);
  assert.equal(s.worlds, undefined);
  assert.equal(s.worldOrder, undefined);
  assert.equal(view(s, 'f0', base).worlds, undefined);
  assert.deepEqual(worldIds(s), ['main']);
  assert.equal(allUnits(s), s.units);
  assert.equal(wholeGame(s), s);
});

test('two worlds: each its own map, the start world holds the starting units, the other is empty', () => {
  const s = createGame(two, setup(4));
  assert.deepEqual(s.worldOrder, ['alpha', 'beta']);
  assert.equal(activeWorld(s), 'alpha');
  assert.equal(s.worlds.alpha, null, 'the active world lives at the top of the state');
  const beta = s.worlds.beta;
  assert.ok(beta.map && beta.owner && beta.units && beta.cities);
  assert.notDeepEqual(beta.map.terrain, s.map.terrain, 'the worlds have different maps');
  assert.ok(Object.keys(s.units).length > 0);
  assert.equal(Object.keys(beta.units).length, 0);
  // Nobody has seen anything of Beta.
  for (const fog of Object.values(beta.fog ?? {})) assert.ok(fog.every((v) => v === 0));
  assert.equal(Object.keys(allUnits(s)).length, Object.keys(s.units).length);
});

test('views show one world at a time and say which', () => {
  const s = createGame(two, setup(5));
  const a = view(s, 'f0', two);
  const b = view(s, 'f0', two, { world: 'beta' });
  assert.equal(a.world, 'alpha');
  assert.equal(b.world, 'beta');
  assert.deepEqual(a.worlds, ['alpha', 'beta']);
  assert.ok(a.units.length > 0);
  assert.equal(b.units.length, 0);
  assert.ok(b.map.terrain.every((t) => t === -1), 'Beta is unexplored');
  assert.equal(b.map.width, s.worlds.beta.map.width);
  assert.throws(() => view(s, 'f0', two, { world: 'gamma' }), /No world/);
  // Looking does not change the game.
  assert.equal(activeWorld(s), 'alpha');
});

test('a command for another world is checked there, and a refusal changes nothing', () => {
  const s = createGame(two, setup(6));
  const me = currentFactionId(s);
  const u = Object.values(s.units).find((x) => x.faction === me);
  const before = fingerprint(s);
  const there = applyCommand(s, { type: 'skip', faction: me, unit: u.id, world: 'beta' }, two);
  assert.equal(there.ok, false, 'the unit is not on Beta');
  assert.equal(applyCommand(s, { type: 'skip', faction: me, unit: u.id, world: 'gamma' }, two).error.code, 'unknownWorld');
  assert.equal(fingerprint(s), before);
  const here = applyCommand(s, { type: 'skip', faction: me, unit: u.id, world: 'alpha' }, two);
  assert.equal(here.ok, true);
});

test('switching worlds parks one and brings the other back intact', () => {
  const s = cloneState(createGame(two, setup(7)));
  const alphaUnits = JSON.stringify(s.units);
  const betaMap = JSON.stringify(s.worlds.beta.map);
  switchTo(s, 'beta');
  assert.equal(activeWorld(s), 'beta');
  assert.equal(JSON.stringify(s.map), betaMap);
  assert.equal(JSON.stringify(s.worlds.alpha.units), alphaUnits);
  switchTo(s, 'alpha');
  assert.equal(JSON.stringify(s.units), alphaUnits);
  assert.equal(s.worlds.beta.map && JSON.stringify(s.worlds.beta.map), betaMap);
});

test('40 AI turns on two worlds: no refusals, nothing leaks into the empty world, the same every time', () => {
  const run = () => aiGame(two, { seed: 31, players: 3, turns: 40 });
  const g = run();
  assert.deepEqual(g.refusals, []);
  const s = g.state;
  const beta = worldData(s, 'beta');
  // Raiders live on every world (their camps can appear on Beta); no player's units or cities do.
  const players = new Set(s.factions.map((f) => f.id));
  assert.deepEqual(Object.values(beta.units).filter((u) => players.has(u.faction)), []);
  assert.equal(Object.keys(beta.cities).length, 0);
  assert.ok(beta.owner.every((o) => o === null), 'no borders on Beta');
  for (const fog of Object.values(beta.fog ?? {})) assert.ok(fog.every((v) => v === 0), 'no sight of Beta');
  assert.ok(Object.keys(s.cities).length > 0, 'cities were founded on Alpha');
  assert.equal(fingerprint(run().state), fingerprint(s), 'reproducible');
});

test('the Extrasolar War: a front on every world, each world keeps its own units and front', () => {
  let s = createGame(kz, war(8));
  assert.equal(s.worldOrder.length, 8);
  assert.equal(activeWorld(s), 'vekta');
  const hel = s.worlds.helghan;
  assert.ok(hel.frontline && s.frontline, 'a front on each world');
  assert.ok(Object.keys(hel.cities).length >= 2 && Object.keys(s.cities).length >= 2);
  const ids = (o) => new Set(Object.keys(o));
  const vUnits = ids(s.units);
  for (const id of ids(hel.units)) assert.ok(!vUnits.has(id), 'unit ids are unique across worlds');
  // A round of ending turns: every world's cities take their turn, and nothing is lost.
  for (let k = 0; k < 6; k += 1) s = applyCommand(s, { type: 'endTurn', faction: currentFactionId(s) }, kz).state;
  const helCity = Object.values(s.worlds.helghan.cities)[0];
  assert.ok(helCity.pop >= 1);
  const total = Object.keys(s.cities).length + s.worldOrder.filter((w) => w !== activeWorld(s)).reduce((n, w) => n + Object.keys(s.worlds[w]?.cities ?? {}).length, 0);
  assert.equal(Object.keys(allCities(s)).length, total);
});

test('a faction with cities only on another world is not knocked out', () => {
  const s = cloneState(createGame(kz, war(9)));
  // The ISA Fleet holds Cobalt Bay on Vekta and Tether Point on Bastion.
  const idx = s.factions.findIndex((f) => f.civ === 'isa_fleet');
  const f = s.factions[idx].id;
  for (const c of Object.values(s.cities)) if (c.faction === f) delete s.cities[c.id];
  for (const u of Object.values(s.units)) if (u.faction === f) delete s.units[u.id];
  const events = [];
  eliminate(s, kz, events);
  assert.equal(s.factions[idx].alive, true, 'it still holds a base on Bastion');
  for (const w of s.worldOrder) for (const c of Object.values(s.worlds[w]?.cities ?? {})) if (c.faction === f) delete s.worlds[w].cities[c.id];
  for (const w of s.worldOrder) for (const u of Object.values(s.worlds[w]?.units ?? {})) if (u.faction === f) delete s.worlds[w].units[u.id];
  for (const fl of Object.values(s.space?.fleets ?? {})) if (fl.faction === f) delete s.space.fleets[fl.id];
  eliminate(s, kz, events);
  assert.equal(s.factions[idx].alive, false);
  assert.ok(events.some((e) => e.type === 'factionEliminated'));
});

test('lookAt is read only', () => {
  const s = createGame(two, setup(10));
  const b = lookAt(s, 'beta');
  assert.equal(b.map, s.worlds.beta.map);
  assert.equal(activeWorld(s), 'alpha');
  assert.equal(lookAt(s, 'alpha'), s);
  // Looking at Beta still knows where Alpha's data is (the active world is not lost).
  assert.equal(worldData(b, 'alpha').units, s.units);
  assert.equal(worldData(b, 'beta').map, s.worlds.beta.map);
});

test('an Extrasolar War game saves, packs and replays exactly (orders keep their world)', async () => {
  const { createSeatRunner } = await import('../../src/ai/index.js');
  const { createSave, replay, packSave, unpackSave } = await import('../../src/save/save.js');
  let s = createGame(kz, { ...war(12), mods: ['base-ancient', 'killzone-war'] });
  const ids = s.factions.map((f) => f.id);
  const runner = createSeatRunner(kz, ids, { recordOff: true });
  const log = [];
  while (s.turn <= 12 && !s.winner) { const r = runner.play(s, { maxSeats: ids.length }); s = r.state; log.push(...r.commands); }
  assert.ok(log.some((c) => c.world === 'helghan') && log.some((c) => c.world === 'vekta'), 'orders on both worlds');
  // Cities never share a name, and each faction has one capital across both worlds.
  const cities = Object.values(allCities(s));
  assert.equal(new Set(cities.map((c) => c.name)).size, cities.length);
  for (const f of ids) assert.equal(cities.filter((c) => c.faction === f && c.capital).length, 1, `${f} has one capital`);
  const save = createSave({ state: s, log, now: '2026-11-27T00:00:00Z' });
  const back = await unpackSave((await packSave(save)).text);
  assert.ok(back.log.some((c) => c.world === 'helghan'), 'the world survives packing');
  assert.equal(replay(back, kz).ok, true);
});
