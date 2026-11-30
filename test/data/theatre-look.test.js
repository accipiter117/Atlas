// Historical theatres H8: each theatre looks its age. Every civ and minor power has a city
// style for its culture, every theatre has a period introduction for the setup screen, and
// every unique unit's sprite and every leader's portrait is its own picture (no two the same).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadReal } from './helpers.js';
import { CITY_STYLES } from '../../src/render/art/cityArt.js';
import { createGame, cityYields } from '../../src/sim/index.js';

const THEATRES = ['theatre-ancient-med', 'theatre-medieval-europe', 'theatre-east-asia'];

for (const mod of THEATRES) {
  const { ruleset: rs } = await loadReal(['base-ancient', 'earth-maps', mod]);
  const theatre = Object.values(rs.theatres)[0];

  test(`${mod}: every civ and minor power builds in a style the city art knows, and the period has an introduction`, () => {
    for (const civ of theatre.civs) assert.ok(CITY_STYLES[rs.factions[civ].cityStyle], `${civ} has a city style`);
    for (const m of theatre.minors ?? []) assert.ok(CITY_STYLES[rs.minors[m].cityStyle], `${m} has a city style`);
    assert.ok(rs.text[theatre.introKey]?.length > 80, 'a period introduction');
  });

  if (theatre.startStyle === 'setup') {
    test(`${mod}: no city starts out starving (every starting city feeds itself)`, () => {
      const s = createGame(rs, { seed: 1, players: theatre.civs.map(() => ({ kind: 'ai' })), map: {} });
      const hungry = Object.values(s.cities).filter((c) => cityYields(s, rs, c).surplus < 0).map((c) => c.name);
      assert.deepEqual(hungry, []);
    });
  }

  test(`${mod}: every unique unit and leader portrait is a different picture`, () => {
    const seen = new Map();
    const ids = [...theatre.civs.flatMap((c) => rs.factions[c].uniqueUnits.map((u) => rs.units[u].sprite)), ...theatre.civs.map((c) => `leader.${rs.factions[c].leaders[0]}`)];
    for (const id of ids) {
      const art = rs.skin.art[id];
      assert.ok(art, `${id} has art`);
      const hash = createHash('sha1').update(readFileSync(art.sheet.replace(/\.json$/, '.png'))).digest('hex');
      assert.ok(!seen.has(hash), `${id} looks exactly like ${seen.get(hash)}`);
      seen.set(hash, id);
    }
  });
}
