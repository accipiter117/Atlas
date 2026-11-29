// K9, money for the war: ore seams and salvage fields with their mines and yards, extractors
// that earn credits, the War exchange, and home worlds that start developed (bases with
// buildings, worked mines, extractors and farms, set by the map preset).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, tileYields } from '../../src/sim/index.js';
import { worldData } from '../../src/sim/worlds.js';
import { improvementProblem } from '../../src/sim/improvements.js';

const rs = (await loadReal(['base-ancient', 'killzone', 'killzone-war'])).ruleset;
const CIVS = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
const game = () => createGame(rs, { seed: 4, players: CIVS.map((c) => ({ kind: c === 'helghast' ? 'human' : 'ai', faction: c })), map: { preset: 'kw_vekta' } });
const fid = (s, civ) => s.factions.find((f) => f.civ === civ).id;
const impAt = (d, t) => (d.map.improvement[t] >= 0 ? d.map.improvementIds[d.map.improvement[t]] : null);
const resAt = (d, t) => (d.map.resource[t] >= 0 ? d.map.resourceIds[d.map.resource[t]] : null);

test('the new income: mines, salvage yards, extractors and the War exchange', () => {
  assert.equal(rs.resources.ore.improvement, 'mine');
  assert.equal(rs.resources.salvage.improvement, 'salvage_yard');
  assert.equal(rs.resources.ore.improvedYields.gold, 1);
  assert.equal(rs.resources.salvage.improvedYields.gold, 2);
  assert.equal(rs.resources.petrusite.improvedYields.gold, 1);
  assert.equal(rs.improvements.mine.requires, undefined, 'mines need no research');
  assert.equal(rs.buildings.war_exchange.yields.gold, 3);
  assert.equal(rs.buildings.war_exchange.amenities, 1);
  assert.equal(rs.buildings.war_exchange.requires, undefined);
  assert.equal(rs.tuning.amenities.citizensPerAmenity, 4);
});

test('home worlds start developed, on both sides alike', () => {
  const s = game();
  for (const [world, side] of [['helghan', 1], ['vekta', 0]]) {
    const d = worldData(s, world);
    const bases = Object.values(d.cities);
    assert.equal(bases.length, 3);
    for (const c of bases) {
      assert.ok(c.buildings.includes('barracks') && c.buildings.includes('war_exchange'), `${c.name} starts with a barracks and an exchange`);
      assert.ok(c.pop >= 4);
    }
    const built = d.map.improvement.map((_, t) => impAt(d, t)).filter(Boolean);
    assert.ok(built.filter((x) => x === 'mine').length >= 2, `${world} has worked mines (side ${side})`);
    assert.ok(built.filter((x) => x === 'extractor').length >= 2, `${world} has running extractors`);
    assert.ok(built.filter((x) => x === 'farm').length >= 6, `${world} has worked farms`);
    // Ore and salvage still to develop.
    const open = d.map.resource.map((_, t) => t).filter((t) => ['ore', 'salvage'].includes(resAt(d, t)) && !impAt(d, t));
    assert.ok(open.length >= 5);
  }
  assert.ok(Object.values(worldData(s, 'helghan').cities).find((c) => c.name === 'Stahl Foundry').buildings.includes('petrusite_refinery'));
});

test('a mine on an ore seam earns industry and credits, and a pioneer may build one', () => {
  const s = game();
  const d = worldData(s, 'helghan');
  const t = d.map.improvement.findIndex((_, i) => impAt(d, i) === 'mine');
  assert.ok(t >= 0);
  const y = tileYields(s.world === 'helghan' ? s : { ...s, ...d, map: d.map }, rs, t, fid(s, 'helghast'));
  assert.ok((y.gold ?? 0) >= 1 && (y.production ?? 0) >= 3);
  // An open salvage field inside a base's borders can take a salvage yard.
  const open = d.map.resource.map((_, i) => i).find((i) => resAt(d, i) === 'salvage' && !impAt(d, i) && d.owner[i] !== null && d.cities[d.owner[i]]?.faction === fid(s, 'helghast'));
  if (open !== undefined) assert.equal(improvementProblem({ ...s, ...d, map: d.map }, rs, fid(s, 'helghast'), 'salvage_yard', open), null);
});
