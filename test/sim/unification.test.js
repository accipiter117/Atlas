// H7: unification. With a theatre's unification rule, the first civ to hold more than half of
// every heartland region at the end of a round becomes an empire, once a game: a new name and
// the empire's effects (a free policy slot) through the effects registry.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, effectsFor, heartlandHeld, view } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { unificationRound } from '../../src/sim/unification.js';

const base = (await loadReal(['base-ancient', 'earth-maps', 'theatre-ancient-med'])).ruleset;
const t = base.theatres.ancient_mediterranean;
const UNI = { regions: ['italia', 'sicilia'], nameKey: 'theatre.ancient_mediterranean.name', names: { rome: 'faction.rome.name' }, effects: [{ effect: 'freePolicySlot', slot: 'wildcard', amount: 1 }] };
const rs = { ...base, theatres: { ancient_mediterranean: { ...t, unification: UNI } } };

function setUp() {
  const s = cloneState(createGame(rs, { seed: 2, players: [{ kind: 'human', faction: 'rome' }, ...Array.from({ length: 7 }, () => ({ kind: 'ai' }))], map: {} }));
  const rome = s.factions.find((f) => f.civ === 'rome');
  // Rome gets a city, and then the land of both heartland regions.
  const settler = Object.values(s.units).find((u) => u.faction === rome.id && u.type === 'settler');
  const id = 'c_test';
  s.cities[id] = { id, name: 'Roma', faction: rome.id, tile: settler.tile, pop: 1, buildings: [], queue: [], followers: {}, worked: [], locks: [], specialists: {}, capital: true };
  return { s, rome, id };
}
const give = (s, id, region) => { for (let i = 0; i < s.owner.length; i += 1) if (s.map.regionIds[s.map.region[i]] === region) s.owner[i] = id; };

test('holding part of the heartland is not enough', () => {
  const { s, rome, id } = setUp();
  give(s, id, 'italia');
  assert.deepEqual(heartlandHeld(s, rs, rome.id), { held: 1, of: 2 });
  unificationRound(s, rs, []);
  assert.equal(s.empire, undefined);
});

test('holding all of it makes an empire: once, with its name and a free policy slot', () => {
  const { s, rome, id } = setUp();
  give(s, id, 'italia');
  give(s, id, 'sicilia');
  const ev = [];
  unificationRound(s, rs, ev);
  assert.equal(s.empire.faction, rome.id);
  assert.equal(s.empire.nameKey, 'faction.rome.name', 'the civ\'s own empire name when it has one');
  assert.ok(ev.some((e) => e.type === 'empireProclaimed' && e.faction === rome.id));
  assert.ok(effectsFor(s, rs, rome.id).some((e) => e.source.kind === 'empire' && e.effect === 'freePolicySlot'));
  assert.deepEqual(view(s, rome.id, rs).empire.faction, rome.id, 'everyone can see it');
  // Losing the land later does not undo it, and nobody else can be proclaimed.
  for (let i = 0; i < s.owner.length; i += 1) s.owner[i] = null;
  const again = [];
  unificationRound(s, rs, again);
  assert.equal(s.empire.faction, rome.id);
  assert.deepEqual(again, []);
});

test('without a unification rule nothing happens', () => {
  const s = cloneState(createGame(base, { seed: 2, players: [{ kind: 'human', faction: 'rome' }, ...Array.from({ length: 7 }, () => ({ kind: 'ai' }))], map: {} }));
  unificationRound(s, base, []);
  assert.equal(s.empire, undefined);
});
