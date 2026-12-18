// December 2026: you see whose land an explored hex is before you find the city it belongs to,
// and no one founds a city on another civ's land (just outside it is fine, 3 hexes from any centre).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset } from './fixtures.js';
import { createGame, view, foundingProblem } from '../../src/sim/index.js';
import { foundCity as createCity } from '../../src/sim/cities.js';
import { neighbourTiles } from '../../src/sim/map.js';
import { UNEXPLORED } from '../../src/sim/visibility.js';

function game() {
  const s = createGame(ruleset, { seed: 3, players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'pangaea' } });
  return s;
}

test('borders of a city you have not found are shown with their owner, not the city', () => {
  const s = game();
  const settler = Object.values(s.units).find((u) => u.faction === 'f1' && u.type === 'settler');
  createCity(s, ruleset, 'f1', settler.tile);
  const city = Object.values(s.cities).find((c) => c.faction === 'f1');
  // f0 has explored one hex of that city's land but not the city centre.
  const edge = neighbourTiles(s.map, city.tile).find((t) => t >= 0 && s.owner[t] === city.id);
  s.fog.f0 = s.fog.f0.map(() => UNEXPLORED);
  s.fog.f0[edge] = 1;
  const v = view(s, 'f0', ruleset);
  assert.equal(v.map.owner[edge], city.id);
  assert.equal(v.map.cityFaction[city.id], 'f1');
  assert.ok(!v.cities.some((c) => c.id === city.id), 'the city itself stays unknown');
  assert.equal(Object.keys(v.map.cityFaction).length, 1, 'only land you have explored');
});

test('no city on another civ\'s land; just outside it, 3 hexes from any centre, is fine', () => {
  const s = game();
  const settler = Object.values(s.units).find((u) => u.faction === 'f1' && u.type === 'settler');
  createCity(s, ruleset, 'f1', settler.tile);
  const city = Object.values(s.cities).find((c) => c.faction === 'f1');
  const min = ruleset.tuning.cities.minCityDistance;
  const land = (t) => !ruleset.terrain[s.map.terrainIds[s.map.terrain[t]]].water && !ruleset.terrain[s.map.terrainIds[s.map.terrain[t]]].impassable;
  // Give the city a hex 3 away and check f0 cannot found there.
  const far = s.owner.findIndex((o, t) => o === null && land(t) && Math.abs(t - city.tile) % s.map.width === 3 && Math.floor(t / s.map.width) === Math.floor(city.tile / s.map.width));
  if (far >= 0) {
    s.owner[far] = city.id;
    assert.equal(foundingProblem(s, ruleset, 'f0', far), 'foreignLand');
    s.owner[far] = null;
    assert.equal(foundingProblem(s, ruleset, 'f0', far), null, 'just outside, 3 hexes away: allowed');
  }
  assert.equal(min, 3);
});
