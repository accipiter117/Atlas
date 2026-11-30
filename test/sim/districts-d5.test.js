// Districts D5 (docs/DISTRICTS.md 6): the Witcher's districts under setting names with four
// unique districts, and the Extrasolar War's nine districts, six faction uniques, housing and
// Hydroponics bays (no base starts out starving).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, cityYields, housingOf, districtProblem } from '../../src/sim/index.js';
import { switchTo } from '../../src/sim/worlds.js';

const witcher = (await loadReal(['base-ancient', 'witcher'])).ruleset;
const war = (await loadReal(['base-ancient', 'killzone', 'killzone-war'])).ruleset;
const front = (await loadReal(['base-ancient', 'killzone'])).ruleset;

test('the Witcher: setting names, unique buildings in their districts, four unique districts', () => {
  assert.equal(witcher.text['district.campus.name'], 'Academy quarter');
  assert.equal(witcher.text['district.harbour.name'], 'Docks');
  assert.equal(witcher.buildings.oxenfurt_college.district, 'campus');
  assert.equal(witcher.buildings.mead_hall.district, 'entertainment_complex');
  for (const [id, rep, civ] of [['longship_haven', 'harbour', 'skellige'], ['legion_camp', 'encampment', 'nilfgaard'], ['banking_house', 'commercial_hub', 'kovir'], ['forest_refuge', 'preserve', 'scoiatael']]) {
    assert.equal(witcher.districts[id].replaces, rep, id);
    assert.equal(witcher.districts[id].requires.faction, civ, id);
    assert.deepEqual(witcher.factions[civ].uniqueDistricts, [id]);
  }
});

test('the Extrasolar War: nine districts on its own techs, buildings inside, six uniques', () => {
  const ids = ['garrison', 'research_complex', 'industrial_sector', 'supply_yard', 'landing_pad', 'propaganda_ministry', 'command_centre', 'power_station', 'hydroponics_bay'];
  for (const id of ids) assert.ok(war.districts[id] && war.techs[war.districts[id].requires.tech], id);
  assert.ok(!war.districts.campus && !war.districts.holy_site, 'no ancient or religious districts');
  assert.equal(war.buildings.factory.district, 'industrial_sector');
  assert.equal(war.buildings.barracks.district, 'garrison');
  assert.equal(war.buildings.shipyard.district, undefined, 'stations can still build ships');
  for (const civ of ['stahl', 'helghast_navy', 'helghast', 'isa', 'home_guard', 'isa_fleet']) {
    const [u] = war.factions[civ].uniqueDistricts;
    assert.ok(war.districts[u]?.replaces && war.districts[u].requires.faction === civ, civ);
  }
  assert.ok(war.tuning.housing, 'housing is back');
  assert.equal(war.districts.hydroponics_bay.housing, 2);
});

test('no Extrasolar War base starts out starving; Helghan bases start with a Hydroponics bay', () => {
  const civs = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
  const s = createGame(war, { seed: 7, players: civs.map((c) => ({ kind: 'ai', faction: c })), map: { preset: 'kw_vekta' } });
  let seen = 0;
  for (const w of s.worldOrder) {
    switchTo(s, w);
    for (const c of Object.values(s.cities)) {
      seen += 1;
      assert.ok(cityYields(s, war, c).surplus >= 0, `${c.name} starts starving`);
      assert.ok(Number.isFinite(housingOf(s, war, c).total));
      if (w === 'helghan') assert.ok(c.districts.some((d) => d.id === 'hydroponics_bay' && d.built), c.name);
      // Starting buildings are kept even where their district found no room.
      if (c.pop >= 4) assert.ok(c.buildings.includes('barracks'), c.name);
    }
  }
  assert.ok(seen >= 8);
});

test('Killzone: The Front keeps the base districts, under war names', () => {
  assert.equal(front.text['district.campus.name'], 'Research complex');
  assert.ok(front.districts.encampment);
  const s = createGame(front, { seed: 7, players: [{ kind: 'ai' }, { kind: 'ai' }], map: { preset: 'corinth_front' } });
  const c = Object.values(s.cities)[0];
  if (c) assert.equal(districtProblem(s, front, c, 'campus') === 'unknownDistrict', false);
});
