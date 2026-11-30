// Playtest refinement (Nov 2026): orders into the fog of war. A move order with throughFog may
// cross unexplored ground and end on it: the plan guesses unexplored tiles as open ground (land
// for armies) at 1 move each, reads nothing about them from the map, and the unit re-plans as
// the walk reveals what is really there. Orders without the flag behave exactly as before.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, findPath, currentFactionId, UNEXPLORED, VISIBLE } from '../../src/sim/index.js';

const { ruleset: rs } = await loadReal(['base-ancient']);

function setup(seed = 7) {
  const s = createGame(rs, { seed, players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } });
  const me = currentFactionId(s);
  const unit = Object.values(s.units).find((u) => u.faction === me && ['warrior', 'scout'].includes(u.type));
  const fog = s.fog[me];
  // An unexplored land tile the unit could really reach in a few steps.
  let target = -1;
  for (let t = 0; t < fog.length && target < 0; t += 1) {
    if (fog[t] !== UNEXPLORED) continue;
    const real = findPath(s, rs, unit, t);
    if (real && real.tiles.length >= 4 && real.tiles.length <= 8) target = t;
  }
  assert.ok(target >= 0, 'an unexplored land tile within reach');
  return { s, me, unit, target, fogOf: (st) => ({ known: (t) => st.fog[me][t] !== UNEXPLORED, seen: (t) => st.fog[me][t] === VISIBLE }) };
}

test('without throughFog an order into unexplored land is refused, as before', () => {
  const { s, me, unit, target } = setup();
  const r = applyCommand(s, { type: 'moveUnit', faction: me, unit: unit.id, to: target }, rs);
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'noPath');
});

test('with throughFog the unit sets off into the fog and arrives in a few turns', () => {
  let { s, me, unit, target } = setup();
  let r = applyCommand(s, { type: 'moveUnit', faction: me, unit: unit.id, to: target, throughFog: true }, rs);
  assert.equal(r.ok, true, r.error?.message);
  s = r.state;
  assert.ok(s.units[unit.id].tile !== unit.tile, 'it moved this turn');
  for (let k = 0; k < 40 && s.units[unit.id]?.goto !== null; k += 1) {
    r = applyCommand(s, { type: 'endTurn', faction: currentFactionId(s) }, rs);
    assert.equal(r.ok, true);
    s = r.state;
  }
  assert.equal(s.units[unit.id].tile, target, 'it got there');
  assert.equal(s.units[unit.id].gotoFog, undefined, 'the fog order is cleared on arrival');
  assert.notEqual(s.fog[me][target], UNEXPLORED, 'the ground it walked to is now explored');
});

test('a route through the fog reads nothing about unexplored tiles (no peeking)', () => {
  const { s, unit, target, fogOf } = setup();
  const plan = findPath(s, rs, unit, target, { ...fogOf(s), fogOpen: true });
  // Turn every unexplored tile into mountain and ocean: the guessed route must not change.
  const hidden = structuredClone(s);
  const ids = hidden.map.terrainIds;
  const fog = s.fog[currentFactionId(s)];
  for (let t = 0; t < fog.length; t += 1) if (fog[t] === UNEXPLORED) hidden.map.terrain[t] = ids.indexOf(t % 2 ? 'mountain' : 'ocean');
  const again = findPath(hidden, rs, unit, target, { ...fogOf(hidden), fogOpen: true });
  assert.deepEqual(again, plan);
});

test('a fog order whose target turns out to be impassable stops and reports it', () => {
  let { s, me, unit, fogOf } = setup(11);
  const fog = s.fog[me];
  // The nearest unexplored mountain or water tile: unreachable for real, but a guess says go.
  let target = -1;
  let best = Infinity;
  for (let t = 0; t < fog.length; t += 1) {
    if (fog[t] !== UNEXPLORED || !['mountain', 'ocean', 'coast'].includes(s.map.terrainIds[s.map.terrain[t]])) continue;
    const guess = findPath(s, rs, unit, t, { ...fogOf(s), fogOpen: true });
    if (guess && guess.tiles.length < best) { best = guess.tiles.length; target = t; }
  }
  assert.ok(target >= 0);
  let r = applyCommand(s, { type: 'moveUnit', faction: me, unit: unit.id, to: target, throughFog: true }, rs);
  assert.equal(r.ok, true);
  s = r.state;
  let blocked = false;
  for (let k = 0; k < 80 && !blocked; k += 1) {
    r = applyCommand(s, { type: 'endTurn', faction: currentFactionId(s) }, rs);
    s = r.state;
    blocked = r.events.some((e) => e.type === 'unitBlocked' && e.unit === unit.id) || s.units[unit.id]?.goto === null;
  }
  assert.ok(blocked, 'the order ends once the unit learns it cannot get there');
});
