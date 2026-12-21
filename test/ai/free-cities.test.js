// December 2026: a city that loses all loyalty becomes a free city. AI games go on around it
// without errors: it can be taken by force, or join the civ that presses on it hardest.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset } from '../sim/fixtures.js';
import { aiGame } from './harness.js';
import { breakFree } from '../../src/sim/ages.js';
import { atWar, view, createGame } from '../../src/sim/index.js';

const createGameVillages = (setup) => createGame(ruleset, setup).villages ?? {};

test('a free city in an AI game: no errors, and it is held, taken or joins someone', () => {
  let freed = null;
  const g = aiGame(ruleset, {
    seed: 11,
    turns: 90,
    onTurn: (s) => {
      if (freed || s.turn < 40) return;
      const city = Object.values(s.cities).find((c) => !c.capital && s.factions.find((f) => f.id === c.faction && !f.minor));
      if (!city) return;
      const events = [];
      breakFree(s, ruleset, city, events);
      freed = city.id;
      assert.ok(events.some((e) => e.type === 'cityFreed'));
      assert.equal(city.faction, 'free');
      assert.ok(Object.values(s.units).some((u) => u.faction === 'free' && u.tile === city.tile), 'a garrison holds it');
      assert.ok(atWar(s, 'f0', 'free'));
      assert.ok(view(s, 'f0', ruleset).cities.length >= 1, 'views still work');
    },
  });
  assert.ok(freed, 'a city was freed');
  assert.deepEqual(g.refusals, [], JSON.stringify(g.refusals.slice(0, 3)));
  const c = g.state.cities[freed];
  assert.ok(!c || c.faction === 'free' || g.state.factions.some((f) => f.id === c.faction));
  for (const city of Object.values(g.state.cities)) assert.ok(Number.isFinite(city.loyalty ?? 100) && city.pop >= 1);
});

test('an AI game with tribal villages and disasters: villages get popped, no errors', () => {
  const g = aiGame(ruleset, { seed: 4, turns: 80, extra: { villages: 'on', disasters: 'on' } });
  assert.deepEqual(g.refusals, [], JSON.stringify(g.refusals.slice(0, 3)));
  const start = Object.keys(createGameVillages(g.setup)).length;
  assert.ok(Object.keys(g.state.villages ?? {}).length < start, 'some villages were popped');
  for (const u of Object.values(g.state.units)) assert.ok(Number.isFinite(u.hp) && u.hp > 0);
});
