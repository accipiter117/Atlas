// K10: events say which world they happened on; a close war at the time limit goes to the side
// holding more bases; the war news turns a round's events into lines for your side; routes for
// operations count jumps along the lanes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, currentFactionId } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { allCities } from '../../src/sim/worlds.js';
import { sideOf } from '../../src/sim/frontline.js';
import { checkVictory } from '../../src/sim/victories/index.js';
import { warNews } from '../../src/ui/hud/warNews.js';
import { jumpsBetween } from '../../src/ui/hud/warInfo.js';
import { t } from '../../src/data/text.js';
import { readFileSync } from 'node:fs';

const rs = (await loadReal(['base-ancient', 'killzone', 'killzone-war'])).ruleset;
const CIVS = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
const game = () => cloneState(createGame(rs, { seed: 4, players: CIVS.map((c) => ({ kind: c === 'helghast' ? 'human' : 'ai', faction: c })), map: { preset: 'kw_vekta' } }));

test('an order\'s events and the turn\'s events say which world they happened on', () => {
  let s = game();
  let tagged = 0;
  let untagged = 0;
  // Enough rounds for a base to grow or finish something (none starts out starving since D5).
  for (let i = 0; i < s.factions.length * 6 && !tagged; i += 1) {
    const r = applyCommand(s, { type: 'endTurn', faction: currentFactionId(s) }, rs);
    assert.ok(r.ok, r.error?.message);
    for (const e of r.events) if (['cityStarved', 'cityGrew', 'borderGrew', 'unitBuilt', 'buildingBuilt'].includes(e.type)) { if (e.world) tagged += 1; else untagged += 1; }
    s = r.state;
  }
  assert.ok(tagged > 0, 'some world events were raised');
  assert.equal(untagged, 0);
});

test('a close war at the time limit goes to the side holding more bases', () => {
  const s = game();
  s.turn = 999;
  s.warSupport = { 0: 50, 1: 51 };
  // The Helghast take one ISA base: 6 bases to 4.
  const isaBase = Object.values(allCities(s)).find((c) => sideOf(s, rs, c.faction) === 0 && !c.originalCapital);
  isaBase.faction = s.factions.find((f) => f.civ === 'helghast').id;
  checkVictory(s, rs, []);
  assert.equal(s.winner?.victory, 'war_time');
  assert.equal(sideOf(s, rs, s.winner.faction ?? s.winner.factions?.[0]), 1);
});

test('the war news: losses first, allies\' gains, enemy fleets near our worlds, support moves', () => {
  const s = game();
  const fid = (civ) => s.factions.find((f) => f.civ === civ).id;
  const me = fid('helghast');
  const text = { ...rs.text };
  const engine = JSON.parse(readFileSync(new URL('../../text/engine.en-GB.json', import.meta.url), 'utf8'));
  Object.assign(text, engine.strings ?? engine, rs.text);
  const g = {
    v: { war: { side: 1 }, space: { worlds: [{ id: 'helghan', baseList: [{ faction: me }] }, { id: 'vekta', baseList: [{ faction: fid('isa') }] }], fleets: [] } },
    human: me, ruleset: rs, tt: (k, a) => t(text, k, a), sideOf: (f) => sideOf(s, rs, f), civName: (f) => f,
    worldName: (w) => w, cityNameOf: (c) => c,
  };
  const news = warNews(g, [
    { type: 'cityCaptured', city: 'c1', name: 'Tether Point', faction: fid('helghast_navy'), from: fid('isa_fleet'), world: 'bastion', tile: 3 },
    { type: 'fleetArrived', faction: fid('isa_fleet'), world: 'helghan' },
    { type: 'fleetArrived', faction: fid('isa_fleet'), world: 'kerberos' },
    { type: 'cityCaptured', city: 'c2', name: 'Visari Square', faction: fid('isa'), from: me, world: 'morrow', tile: 5 },
    { type: 'warSupport', side: 1, delta: -3, why: 'weariness' },
    { type: 'warSupport', side: 0, delta: 2, why: 'battleWon' },
  ]);
  const texts = news.map((n) => n.text);
  assert.match(texts[0], /We lost Visari Square on morrow/);
  assert.ok(texts.some((x) => /took Tether Point on bastion/.test(x)));
  assert.ok(texts.some((x) => /sighted over helghan/.test(x)));
  assert.ok(!texts.some((x) => /kerberos/.test(x)), 'a fleet far from our worlds is not news');
  assert.ok(texts.some((x) => /war support down 3 \(fewer bases than the enemy\)/.test(x)));
  assert.equal(news.find((n) => /Tether/.test(n.text)).world, 'bastion');
});

test('operations count jumps along the lanes', () => {
  assert.equal(jumpsBetween(rs, 'helghan', 'helghan'), 0);
  assert.equal(jumpsBetween(rs, 'helghan', 'morrow'), 1);
  assert.equal(jumpsBetween(rs, 'helghan', 'halcyon'), 3);
  assert.equal(jumpsBetween(rs, 'vekta', 'helghan') >= 3, true);
});
