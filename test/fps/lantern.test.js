// Frontier Strike: Lantern Row (the neon district) and maps that allow only some weather.

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { createMatch } from '../../fps/src/sim/match.js';

const rules = loadRules();

test('Lantern Row is always night: any other weather becomes its own, random picks among its own', () => {
  const allowed = rules.maps.lantern.conditions;
  assert.deepEqual(allowed, ['rainNight', 'night']);
  for (const c of allowed) assert.ok(rules.conditions.conditions[c]?.dark, `${c} is dark`);
  const day = createMatch(rules, { seed: 'l1', mode: 'conquest', map: 'lantern', conditions: 'day', playerTeam: 0, playerClass: 'rifleman', playerName: 'You' });
  assert.equal(day.state.conditionId, 'rainNight');
  const night = createMatch(rules, { seed: 'l1', mode: 'conquest', map: 'lantern', conditions: 'night', playerTeam: 0, playerClass: 'rifleman', playerName: 'You' });
  assert.equal(night.state.conditionId, 'night');
  const seen = new Set();
  for (let i = 0; i < 24; i++) seen.add(createMatch(rules, { seed: `r${i}`, mode: 'conquest', map: 'lantern', conditions: 'random', playerTeam: 0, playerClass: 'rifleman', playerName: 'You' }).state.conditionId);
  assert.ok([...seen].every((c) => allowed.includes(c)), `random stays within ${allowed}: ${[...seen]}`);
});

test('other maps keep every weather, and the rainy night is never picked at random for them', () => {
  assert.ok(!rules.conditions.order.includes('rainNight'));
  const dusk = createMatch(rules, { seed: 'c1', mode: 'conquest', map: 'colony', conditions: 'dusk', playerTeam: 0, playerClass: 'rifleman', playerName: 'You' });
  assert.equal(dusk.state.conditionId, 'dusk');
  for (let i = 0; i < 24; i++) {
    const c = createMatch(rules, { seed: `c${i}`, mode: 'conquest', map: 'colony', conditions: 'random', playerTeam: 0, playerClass: 'rifleman', playerName: 'You' }).state.conditionId;
    assert.ok(rules.conditions.order.includes(c));
  }
});

test('Lantern Row has walkways and stairs up to them, and text for its name and weather', () => {
  const m = rules.maps.lantern;
  assert.ok(m.decks.filter((d) => d.y >= 3).length > 60, 'roofs and skywalks');
  assert.ok(m.decks.some((d) => d.y2 !== undefined), 'stairs');
  assert.ok(m.ladders.length >= 4);
  assert.ok(m.walls.filter((w) => w.type === 'rail').length > 40, 'railed walkways');
  assert.ok(rules.text['map.lantern'] && rules.text['cond.rainNight']);
});
