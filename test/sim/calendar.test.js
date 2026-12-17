// Real Era Stop and the calendar (docs/DEPTH.md section 2).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, available, costOf, researchOf, yearNow, calendarStopped, finalEraOf, effectsFor, scoreOf, turnLimit } from '../../src/sim/index.js';
import { addResearch, grantErasBefore } from '../../src/sim/progression.js';
import { calendarRound, eraOpens } from '../../src/sim/calendar.js';

const { ruleset: base } = await loadReal(['base-ancient']);
const { ruleset: stopped } = await loadReal(['base-ancient', 'real-era-stop'], { 'real-era-stop': { era: 'classical' } });
const setup = (extra = {}) => ({ seed: 7, players: [{ kind: 'ai' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' }, ...extra });
const f0 = (s) => s.factions.find((f) => f.id === 'f0');

test('a new game opens in 4000 BC, or at the opening year of the starting era', () => {
  assert.equal(yearNow(createGame(base, setup()), base), -4000);
  const later = createGame(base, setup({ startEra: 'medieval' }));
  assert.equal(yearNow(later, base), eraOpens(base, 'medieval'));
  assert.equal(yearNow(later, base), base.tuning.calendar.eraEnd.classical);
});

test('the year moves on by the world era\'s pace and never runs ahead of the era', () => {
  const s = createGame(base, setup());
  const pace = base.tuning.calendar.pace.ancient;
  calendarRound(s, base, []);
  assert.equal(yearNow(s, base), -4000 + pace);
  for (let i = 0; i < 400; i += 1) calendarRound(s, base, []);
  // Still in the Ancient era: the year waits at the era's closing year, and has not stopped.
  assert.equal(yearNow(s, base), base.tuning.calendar.eraEnd.ancient);
  assert.equal(calendarStopped(s, base), false);
});

test('Real Era Stop: the game still starts in the Ancient era, later eras are gone, science victory is off', () => {
  const s = createGame(stopped, setup());
  assert.equal(yearNow(s, stopped), -4000);
  assert.equal(researchOf(f0(s)).known.length, 0);
  assert.equal(finalEraOf(stopped), 'classical');
  assert.ok(Object.values(stopped.techs).every((t) => stopped.eras[t.era].index <= 1));
  assert.equal(stopped.victories.science.enabled, false);
  assert.equal(turnLimit(s, stopped), null);
});

test('Real Era Stop: in the final era the calendar stops at its closing year', () => {
  const s = createGame(stopped, setup());
  for (const f of s.factions) grantErasBefore(s, stopped, f.id, 'medieval');
  const events = [];
  for (let i = 0; i < 600; i += 1) calendarRound(s, stopped, events);
  assert.equal(yearNow(s, stopped), stopped.tuning.calendar.eraEnd.classical);
  assert.equal(calendarStopped(s, stopped), true);
  assert.equal(events.filter((e) => e.type === 'calendarStopped').length, 1);
});

test('repeatables open only when the rest of the tree is known, then go on and on', () => {
  const s = createGame(stopped, setup());
  assert.ok(!available(s, stopped, 'f0').includes('mastery_of_craft'));
  grantErasBefore(s, stopped, 'f0', 'medieval');
  grantErasBefore(s, stopped, 'f0', 'medieval');
  assert.deepEqual(available(s, stopped, 'f0'), ['mastery_of_craft']);
  const first = costOf(s, stopped, 'mastery_of_craft', 'techs', 'f0');
  const events = [];
  // Nothing chosen: the science goes into the repeatable rather than waiting.
  addResearch(s, stopped, 'f0', first * 3, events);
  const r = researchOf(f0(s));
  assert.ok(r.repeats.mastery_of_craft >= 2, JSON.stringify(r.repeats));
  assert.ok(!r.known.includes('mastery_of_craft'));
  assert.ok(costOf(s, stopped, 'mastery_of_craft', 'techs', 'f0') > first);
  assert.ok(events.some((e) => e.type === 'repeatLearned'));
  // Each study adds its effect once more, and a little score.
  const prod = effectsFor(s, stopped, 'f0').filter((e) => e.source.kind === 'repeat' && e.yield === 'production');
  assert.equal(prod[0].amount, 3 * r.repeats.mastery_of_craft);
  assert.ok(scoreOf(s, stopped, 'f0') >= r.repeats.mastery_of_craft * stopped.tuning.score.perRepeat);
});

test('a theatre played on closes its period at the end year and goes on', async () => {
  const { ruleset: med } = await loadReal(['base-ancient', 'earth-maps', 'theatre-ancient-med']);
  const civs = med.theatres.ancient_mediterranean.civs;
  const s = createGame(med, { seed: 3, players: civs.slice(0, 2).map((c) => ({ kind: 'ai', faction: c })), map: { preset: 'earth_mediterranean' }, periodEnd: 'playOn' });
  assert.equal(turnLimit(s, med), null);
  const ends = createGame(med, { seed: 3, players: civs.slice(0, 2).map((c) => ({ kind: 'ai', faction: c })), map: { preset: 'earth_mediterranean' } });
  assert.ok(turnLimit(ends, med) > 0);
});
