// December 2026: more resources and more kinds. Land and shore reach their share
// (tuning mapgen.resourceShare) on generated and real-world maps, a kind never sits
// next to itself where it was scattered, and the placement rules hold.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, resourceAllowed } from '../../src/sim/index.js';
import { neighbourCache } from '../../src/sim/map.js';

const { ruleset } = await loadReal(['base-ancient', 'earth-maps']);
const game = (map, seed = 7) => createGame(ruleset, { seed, players: [{ kind: 'human' }, { kind: 'ai' }], map });

function shares(m) {
  let land = 0; let water = 0; let rl = 0; let rw = 0;
  for (let i = 0; i < m.terrain.length; i += 1) {
    const role = ruleset.terrain[m.terrainIds[m.terrain[i]]]?.mapgen?.role;
    if (role === 'land') { land += 1; if (m.resource[i] >= 0) rl += 1; }
    if (role === 'coast' || role === 'lake') { water += 1; if (m.resource[i] >= 0) rw += 1; }
  }
  return { land: rl / land, water: rw / water, kinds: new Set(m.resource.filter((r) => r >= 0)).size };
}

test('generated and real-world maps reach the resource shares, with many kinds', () => {
  const want = ruleset.tuning.mapgen.resourceShare;
  for (const map of [{ size: 'small', type: 'continents' }, { preset: 'earth_europe' }, { preset: 'earth_mediterranean' }, { preset: 'earth_east_asia' }]) {
    const s = shares(game(map).map);
    assert.ok(Math.abs(s.land - want.land) < 0.01, `${JSON.stringify(map)} land ${s.land}`);
    assert.ok(Math.abs(s.water - want.water) < 0.02, `${JSON.stringify(map)} shore ${s.water}`);
    assert.ok(s.kinds >= 25, `${JSON.stringify(map)} only ${s.kinds} kinds`);
  }
});

test('the same seed gives the same resources; another seed differs', () => {
  assert.deepEqual(game({ preset: 'earth_europe' }).map.resource, game({ preset: 'earth_europe' }).map.resource);
  assert.notDeepEqual(game({ preset: 'earth_europe' }).map.resource, game({ preset: 'earth_europe' }, 8).map.resource);
});

test('on a generated map every resource obeys its rules and never touches its own kind', () => {
  const m = game({ size: 'standard', type: 'pangaea' }).map;
  const nbs = neighbourCache(m);
  for (let i = 0; i < m.resource.length; i += 1) {
    if (m.resource[i] < 0) continue;
    const r = ruleset.resources[m.resourceIds[m.resource[i]]];
    const role = ruleset.terrain[m.terrainIds[m.terrain[i]]]?.mapgen?.role;
    assert.ok(resourceAllowed(r, m.terrainIds[m.terrain[i]], m.feature[i] >= 0 ? m.featureIds[m.feature[i]] : null, Boolean(m.hills[i]), role), `${r.id} at ${i}`);
    assert.ok(!nbs[i].some((j) => j >= 0 && m.resource[j] === m.resource[i]), `${r.id} next to itself at ${i}`);
  }
});

test('flat only, hills only and feature only kinds stay where they belong', () => {
  const r = (id) => ruleset.resources[id];
  assert.equal(resourceAllowed(r('sheep'), 'grassland', null, false, 'land'), false);
  assert.equal(resourceAllowed(r('sheep'), 'grassland', null, true, 'land'), true);
  assert.equal(resourceAllowed(r('salt'), 'desert', null, true, 'land'), false);
  assert.equal(resourceAllowed(r('bananas'), 'grassland', null, false, 'land'), false);
  assert.equal(resourceAllowed(r('bananas'), 'grassland', 'jungle', false, 'land'), true);
  assert.equal(resourceAllowed(r('turtles'), 'coast', 'reef', false, 'coast'), true);
  assert.equal(resourceAllowed(r('amber'), 'coast', null, false, 'coast'), true);
});

test('every resource has a name and a map icon', async () => {
  const { readFileSync } = await import('node:fs');
  const icons = JSON.parse(readFileSync(new URL('../../assets/icons.json', import.meta.url), 'utf8'));
  const names = JSON.stringify(icons);
  for (const r of Object.values(ruleset.resources)) {
    assert.ok(ruleset.text[r.nameKey], r.id);
    assert.ok(names.includes(`res-${r.id}`), `no icon res-${r.id}`);
  }
});

test('kelp grows on real-world coasts beside cooler land, and seals only by tundra or snow', () => {
  const m = game({ preset: 'earth_europe' }).map;
  const nbs = neighbourCache(m);
  const kelp = m.featureIds.indexOf('kelp');
  const tiles = m.feature.map((f, i) => (f === kelp ? i : -1)).filter((i) => i >= 0);
  assert.ok(tiles.length > 10, `only ${tiles.length} kelp`);
  const near = ruleset.features.kelp.mapgen.nearLandTerrain;
  for (const i of tiles) {
    assert.equal(m.terrainIds[m.terrain[i]], 'coast');
    assert.ok(nbs[i].some((j) => j >= 0 && near.includes(m.terrainIds[m.terrain[j]])), `kelp at ${i}`);
  }
  for (const s of [7, 8, 9]) {
    const g = game({ size: 'standard', type: 'continents' }, s).map;
    const seals = g.resourceIds.indexOf('seals');
    for (let i = 0; i < g.resource.length; i += 1) if (g.resource[i] === seals) assert.ok(neighbourCache(g)[i].some((j) => j >= 0 && ['tundra', 'snow'].includes(g.terrainIds[g.terrain[j]])), `seals at ${i}`);
  }
});
