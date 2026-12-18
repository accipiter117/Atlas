// December 2026: a theatre's final era can be chosen in setup (through Real Era Stop's option):
// later eras open their techs and units and run the period on to that era's closing year;
// an earlier one closes the trees sooner; never before the theatre's first era.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from './helpers.js';
import { theatreOf, theatreTurns, theatreEndYear, yearOf } from '../../src/sim/index.js';
import { finalEraOf } from '../../src/sim/calendar.js';

const load = (mod, era) => loadReal(['base-ancient', 'earth-maps', mod, ...(era ? ['real-era-stop'] : [])], era ? { 'real-era-stop': { era } } : {});

test('the Mediterranean can run on to the medieval or renaissance era', async () => {
  const own = (await load('theatre-ancient-med')).ruleset;
  assert.equal(theatreOf(own).eras.to, 'classical');
  assert.equal(own.units.knight, undefined);
  for (const era of ['medieval', 'renaissance']) {
    const rs = (await load('theatre-ancient-med', era)).ruleset;
    assert.equal(theatreOf(rs).eras.to, era);
    assert.equal(theatreOf(rs).eras.historicalTo, 'classical');
    assert.equal(finalEraOf(rs), era);
    assert.ok(rs.units.knight, 'medieval units open');
    assert.equal(theatreEndYear(rs), rs.tuning.calendar.eraEnd[era]);
    assert.ok(theatreTurns(rs) > theatreTurns(own));
    assert.equal(yearOf(rs, theatreTurns(rs)), theatreEndYear(rs));
    // The historical window keeps its own dates and pace.
    assert.equal(yearOf(rs, theatreTurns(own)), yearOf(own, theatreTurns(own)));
  }
  assert.ok((await load('theatre-ancient-med', 'renaissance')).ruleset.units.musketman);
});

test('medieval Europe can stop in the medieval era; an era before the theatre starts is ignored', async () => {
  const rs = (await load('theatre-medieval-europe', 'medieval')).ruleset;
  assert.equal(theatreOf(rs).eras.to, 'medieval');
  assert.equal(rs.units.musketman, undefined);
  assert.equal(theatreEndYear(rs), theatreOf(rs).dates.end);
  const early = (await load('theatre-medieval-europe', 'classical')).ruleset;
  assert.equal(theatreOf(early).eras.to, 'renaissance');
});
