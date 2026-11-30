// H6: armies at sea (tuning.embark). With it, land units of a faction that knows the tech may go
// to sea on shallow water: going to sea or coming ashore ends their move, they cannot attack
// from the water, they defend at the embark strength and they do not heal. Without it (the
// base game) nothing changes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, findPath, canEmbark } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { buildSpec, attackProblem } from '../../src/sim/combat.js';
import { healAmount } from '../../src/sim/unitCommands.js';
import { canStand, createUnit } from '../../src/sim/units.js';
import { neighbourCache } from '../../src/sim/map.js';

const base = (await loadReal(['base-ancient', 'earth-maps', 'theatre-ancient-med'])).ruleset;
const EMBARK = { tech: 'sailing', waters: ['coast'], strength: 8 };
const rs = { ...base, tuning: { ...base.tuning, embark: EMBARK } };
const plain = { ...base, tuning: { ...base.tuning, embark: undefined } };

/** A game with Rome's warrior on the coast at Ostia: a land hex next to a coast hex. */
function setUp(ruleset, knowsSailing = true) {
  const s = cloneState(createGame(ruleset, { seed: 4, players: [{ kind: 'human', faction: 'rome' }, ...Array.from({ length: 7 }, () => ({ kind: 'ai' }))], map: {} }));
  const rome = s.factions.find((f) => f.civ === 'rome');
  if (knowsSailing && !rome.research.known.includes('sailing')) rome.research.known.push('sailing');
  const water = (t) => ruleset.terrain[s.map.terrainIds[s.map.terrain[t]]].water;
  const id = (t) => s.map.terrainIds[s.map.terrain[t]];
  const warrior = Object.values(s.units).find((u) => u.faction === rome.id && u.type === 'warrior');
  // A coast hex next to the warrior's land, with more coast beyond it.
  const shore = neighbourCache(s.map)[warrior.tile].find((j) => j >= 0 && id(j) === 'coast' && !Object.values(s.units).some((u) => u.tile === j) && neighbourCache(s.map)[j].some((k) => k >= 0 && k !== warrior.tile && id(k) === 'coast'));
  s.seatIndex = s.seatOrder.indexOf(rome.id);
  return { s, rome, warrior, shore, water, id };
}

test('without tuning.embark land units never go to sea (the base game is unchanged)', () => {
  const { s, rome, shore } = setUp(plain);
  assert.equal(canEmbark(s, plain, rome.id, shore), false);
  assert.equal(canStand(s, plain, 'warrior', rome.id, shore), false);
});

test('with it, only once the faction knows the tech, and only on the listed waters', () => {
  const { s, rome, shore } = setUp(rs, false);
  rome.research.known = rome.research.known.filter((t) => t !== 'sailing');
  assert.equal(canEmbark(s, rs, rome.id, shore), false, 'not before sailing');
  rome.research.known.push('sailing');
  assert.equal(canEmbark(s, rs, rome.id, shore), true);
  const ocean = s.map.terrain.findIndex((_, t) => s.map.terrainIds[s.map.terrain[t]] === 'ocean');
  assert.equal(canEmbark(s, rs, rome.id, ocean), false, 'never the open ocean');
});

test('going to sea ends the move; at sea a unit moves on, and coming ashore ends the move again', () => {
  const { s, rome, warrior, shore, id } = setUp(rs);
  const r = applyCommand(s, { type: 'moveUnit', faction: rome.id, unit: warrior.id, to: shore }, rs);
  assert.ok(r.ok, JSON.stringify(r.error));
  const at = r.state.units[warrior.id];
  assert.equal(at.tile, shore);
  assert.equal(at.moves, 0, 'boarding takes the rest of the turn');
  // Next turn: one hex along the coast costs one move.
  const t = cloneState(r.state);
  t.units[warrior.id].moves = 2;
  const along = neighbourCache(t.map)[shore].find((j) => j >= 0 && id(j) === 'coast' && !Object.values(t.units).some((u) => u.tile === j));
  const r2 = applyCommand(t, { type: 'moveUnit', faction: rome.id, unit: warrior.id, to: along }, rs);
  assert.ok(r2.ok);
  assert.equal(r2.state.units[warrior.id].moves, 1);
  // Coming ashore: back onto land, with no moves left after.
  const land = neighbourCache(t.map)[along].find((j) => j >= 0 && canStand(r2.state, rs, 'warrior', rome.id, j) && !rs.terrain[id(j)].water);
  if (land !== undefined) {
    const r3 = applyCommand(r2.state, { type: 'moveUnit', faction: rome.id, unit: warrior.id, to: land }, rs);
    assert.ok(r3.ok);
    assert.equal(r3.state.units[warrior.id].moves, 0);
  }
});

test('at sea: no attacking, a weak defence and no healing', () => {
  const { s, rome, warrior, shore } = setUp(rs);
  const u = s.units[warrior.id];
  u.tile = shore;
  u.hp = 50;
  assert.equal(healAmount(s, rs, u), 0, 'no healing at sea');
  // An enemy trireme beside it attacks: the warrior defends at the embark strength.
  const carthage = s.factions.find((f) => f.civ === 'carthage');
  s.wars.push([rome.id, carthage.id].sort().join('|'));
  const nextWater = neighbourCache(s.map)[shore].find((j) => j >= 0 && s.map.terrainIds[s.map.terrain[j]] === 'coast' && !Object.values(s.units).some((x) => x.tile === j));
  const ship = createUnit(s, rs, 'trireme', carthage.id, nextWater);
  const spec = buildSpec(s, rs, ship, shore);
  assert.equal(spec.defender.units[0].strength, EMBARK.strength);
  assert.ok(spec.defender.units[0].embarked);
  // And the embarked warrior may not strike the ship.
  assert.equal(attackProblem(s, rs, u, nextWater), 'embarked');
});

test('a path to an island crosses the water once the faction can embark', () => {
  const { s, warrior } = setUp(rs);
  // Open land on Sicily, west of Syracusae.
  const target = 20 * s.map.width + 32;
  assert.equal(s.map.terrainIds[s.map.terrain[target]], 'grassland');
  assert.equal(findPath(s, plain, warrior, target), null, 'no way to Sicily on foot');
  const path = findPath(s, rs, warrior, target);
  assert.ok(path, 'by sea, it can be reached');
});
