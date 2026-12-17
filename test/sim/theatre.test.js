// Historical theatres H2 (docs/THEATRES.md sections 2 and 5.1): the theatre mod type and content
// type, the era window, true start locations, a historical setup, dates and the end year, and
// domination by region share. Two small test theatres: rules/test-theatre-tsl (600 BC, true
// starts) and rules/test-theatre-218bc (218 BC, a historical setup).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal, realMods } from '../data/helpers.js';
import { loadRuleset } from '../../src/data/loader.js';
import { createGame, ENGINE_VERSION, yearOf, theatreTurns, eraOf, regionsHeld } from '../../src/sim/index.js';
import { checkVictory } from '../../src/sim/victories/index.js';
import { dominationRound } from '../../src/sim/victories/domination.js';
import { cloneState } from '../../src/sim/commands.js';

const tsl = (await loadReal(['base-ancient', 'earth-maps', 'test-theatre-tsl'])).ruleset;
const hist = (await loadReal(['base-ancient', 'earth-maps', 'test-theatre-218bc'])).ruleset;
const players = (civ, n) => [{ kind: 'human', faction: civ }, ...Array.from({ length: n - 1 }, () => ({ kind: 'ai' }))];

test('a theatre mod: one per match, never with a conversion', async () => {
  const available = await realMods();
  const two = loadRuleset({ available, selection: ['base-ancient', 'earth-maps', 'test-theatre-tsl', 'test-theatre-218bc'], engineVersion: ENGINE_VERSION });
  assert.ok(two.report.messages.some((i) => i.code === 'twoTheatres'));
  const withConversion = loadRuleset({ available, selection: ['base-ancient', 'witcher', 'earth-maps', 'test-theatre-tsl'], engineVersion: ENGINE_VERSION });
  assert.ok(withConversion.report.messages.some((i) => i.code === 'theatreWithConversion'));
});

test('the era window: later eras are gone with what needs them, the start era is the first', () => {
  for (const rs of [tsl, hist]) {
    assert.ok(!Object.values(rs.techs).some((t) => ['medieval', 'renaissance'].includes(t.era)), 'no medieval or renaissance techs');
    assert.ok(!rs.units.knight && !rs.units.musketman && !rs.units.pikeman, 'no knights, pikemen or muskets');
    assert.ok(rs.units.legionary && rs.units.swordsman, 'classical units stay');
  }
  assert.equal(tsl.tuning.start.era, 'ancient');
  assert.equal(hist.tuning.start.era, 'classical');
  // 218 BC: every Ancient tech is known from the start, and the era shown is the Classical.
  const s = createGame(hist, { seed: 2, players: players('rome', 4), map: {} });
  const ancient = Object.values(hist.techs).filter((t) => !t.repeatable && t.era === 'ancient').map((t) => t.id);
  assert.ok(ancient.every((id) => s.factions[0].research.known.includes(id)));
  assert.equal(eraOf(s, hist, s.factions[0].id), 'classical');
});

test('dates: a real year each turn, and the theatre lasts from its start year to its end year', () => {
  assert.equal(yearOf(tsl, 1), -600);
  assert.equal(yearOf(tsl, 2), -597);
  assert.equal(theatreTurns(tsl), 191);
  assert.equal(yearOf(tsl, 191), -30);
  assert.equal(yearOf(hist, 1), -218);
  assert.equal(theatreTurns(hist), 37);
  assert.equal(yearOf(hist, theatreTurns(hist)), -146);
  assert.equal(yearOf({}, 1), null);
});

test('true start locations: every civ\'s first units stand at its marker; players come from the roster', () => {
  const s = createGame(tsl, { seed: 5, players: players('carthage', 6), map: {} });
  assert.equal(s.theatre, 'test_mediterranean_tsl');
  assert.equal(s.map.preset, 'earth_mediterranean');
  const roster = tsl.theatres.test_mediterranean_tsl.civs;
  assert.deepEqual(s.factions.filter((f) => !f.minor).map((f) => f.civ).sort(), roster.slice().sort());
  for (const f of s.factions.filter((x) => !x.minor)) {
    const at = tsl.theatres.test_mediterranean_tsl.starts[f.civ];
    const settler = Object.values(s.units).find((u) => u.faction === f.id && u.type === 'settler');
    assert.equal(settler.tile, at.row * s.map.width + at.col, `${f.civ} starts at its marker`);
  }
});

test('a historical setup: cities, borders, armies, techs, wars and alliances as they stood', () => {
  const s = createGame(hist, { seed: 3, players: players('carthage', 4), map: {} });
  const civOf = (id) => s.factions.find((f) => f.id === id).civ;
  const byName = Object.fromEntries(Object.values(s.cities).filter((c) => !s.factions.find((f) => f.id === c.faction).minor).map((c) => [c.name, c]));
  assert.deepEqual(Object.keys(byName).sort(), ['Alexandria', 'Capua', 'Carthago', 'Corinthus', 'Gades', 'Memphis', 'Pella', 'Roma', 'Syracusae']);
  assert.equal(civOf(byName.Roma.faction), 'rome');
  assert.equal(byName.Roma.pop, 5);
  assert.ok(byName.Roma.buildings.includes('walls') && byName.Roma.buildings.includes('market'));
  assert.ok(byName.Roma.originalCapital && byName.Carthago.originalCapital && !byName.Capua.originalCapital, 'each civ\'s capital is its capital');
  assert.ok(s.owner.filter((o) => o === byName.Roma.id).length > 7, 'a big old city holds two rings of land');
  assert.ok(!Object.values(s.units).some((u) => u.type === 'settler'), 'nobody starts with settlers');
  assert.equal(Object.values(s.units).filter((u) => u.type === 'legionary' && civOf(u.faction) === 'rome').length, 2);
  const water = (t) => hist.terrain[s.map.terrainIds[s.map.terrain[t]]].water;
  assert.ok(!Object.values(s.units).some((u) => water(u.tile)), 'every soldier stands on land');
  const rome = s.factions.find((f) => f.civ === 'rome');
  const carthage = s.factions.find((f) => f.civ === 'carthage');
  const greece = s.factions.find((f) => f.civ === 'greece');
  assert.ok(rome.research.known.includes('iron_working'));
  assert.ok(s.wars.includes([rome.id, carthage.id].sort().join('|')), 'Rome and Carthage at war');
  assert.equal(s.diplomacy.treaties[[carthage.id, greece.id].sort().join('|')]?.kind, 'alliance');
  assert.equal(s.diplomacy.met.length, (s.factions.length * (s.factions.length - 1)) / 2, 'everyone knows everyone (the minor powers too)');
});

test('a historical unit put on the sea, or on a hex already taken, goes to the nearest hex that takes it', () => {
  const t = hist.theatres.test_punic_war;
  const units = [{ civ: 'rome', type: 'legionary', col: 32, row: 14 }, { civ: 'rome', type: 'legionary', col: 31, row: 12 }, { civ: 'rome', type: 'legionary', col: 31, row: 12 }];
  const rs = { ...hist, theatres: { test_punic_war: { ...t, setup: { ...t.setup, units } } } };
  const s = createGame(rs, { seed: 3, players: players('rome', 4), map: {} });
  const legions = Object.values(s.units).filter((u) => u.type === 'legionary');
  assert.equal(legions.length, 3);
  assert.ok(legions.every((u) => !hist.terrain[s.map.terrainIds[s.map.terrain[u.tile]]].water));
  assert.equal(new Set(legions.map((u) => u.tile)).size, 3);
});

test('the game ends and is scored at the end year', () => {
  const s = cloneState(createGame(hist, { seed: 3, players: players('carthage', 4), map: {} }));
  s.turn = theatreTurns(hist) - 1;
  checkVictory(s, hist, []);
  assert.equal(s.winner ?? null, null);
  s.turn = theatreTurns(hist);
  checkVictory(s, hist, []);
  assert.equal(s.winner?.victory, 'historical', 'the historical victory (goal points, score breaking a tie, H4)');
});

test('domination: hold the share of named regions for the turns needed', () => {
  const s = cloneState(createGame(hist, { seed: 3, players: players('carthage', 4), map: {} }));
  const me = s.factions.find((f) => f.civ === 'carthage');
  const { total } = regionsHeld(s, hist);
  assert.ok(total >= 30, 'the Mediterranean has its named regions');
  // Give Carthage's capital every land hex of 60% of the regions.
  const cap = Object.values(s.cities).find((c) => c.faction === me.id && c.originalCapital);
  const ids = s.map.regionIds.slice(0, Math.ceil(0.6 * total) + 1);
  for (let i = 0; i < s.map.region.length; i += 1) if (ids.includes(s.map.regionIds[s.map.region[i]])) s.owner[i] = cap.id;
  assert.ok((regionsHeld(s, hist).held[me.id] ?? 0) >= Math.ceil(0.6 * total));
  for (let k = 0; k < 9; k += 1) dominationRound(s, hist);
  checkVictory(s, hist, []);
  assert.equal(s.winner ?? null, null, 'nine turns is not enough');
  dominationRound(s, hist);
  checkVictory(s, hist, []);
  assert.deepEqual([s.winner?.victory, s.winner?.faction], ['domination', me.id]);
});

test('the computer plays a historical theatre to its end year with no refused orders', async () => {
  const { createSeatRunner } = await import('../../src/ai/index.js');
  let s = createGame(hist, { seed: 6, players: Array.from({ length: 4 }, () => ({ kind: 'ai' })), map: {} });
  const runner = createSeatRunner(hist, s.factions.map((f) => f.id), { recordOff: true });
  const refusals = [];
  while (!s.winner && s.turn <= 60) { const r = runner.play(s, { maxSeats: 4 }); s = r.state; refusals.push(...r.refusals); }
  assert.deepEqual(refusals, []);
  assert.ok(s.winner, 'the game ended');
  assert.ok(s.turn <= theatreTurns(hist));
  assert.ok(['historical', 'domination'].includes(s.winner.victory));
});
