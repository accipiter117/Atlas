// December 2026: regions in place of Civ VI's continents, with luxuries tied to regions.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, view } from '../../src/sim/index.js';
import { strategicResources } from '../../src/sim/stockpiles.js';

const { ruleset } = await loadReal(['base-ancient', 'earth-maps']);
const game = (map, seed = 7) => createGame(ruleset, { seed, players: [{ kind: 'human' }, { kind: 'ai' }], map });
const WORLD = ['earth_mediterranean', 'earth_europe', 'earth_east_asia'];
const isLand = (m, i) => !ruleset.terrain[m.terrainIds[m.terrain[i]]]?.water;

test('every province of a real-world map is in exactly one named region', () => {
  for (const id of WORLD) {
    const p = ruleset.mapPresets[id];
    const used = p.areas.flatMap((a) => a.provinces);
    assert.deepEqual([...used].sort(), [...p.regions.ids].sort(), id);
    for (const a of p.areas) assert.ok(ruleset.text[`area.${a.id}.name`], `${id} ${a.id} has a name`);
  }
});

test('on a real-world map every hex has a region and each luxury stays in its regions', () => {
  for (const id of WORLD) for (const seed of [7, 8]) {
    const m = game({ preset: id }, seed).map;
    assert.ok(m.area.every((a, i) => a >= 0 || !isLand(m, i)), `${id}: land without a region`);
    const kinds = m.areaIds.map(() => new Set());
    for (let i = 0; i < m.resource.length; i += 1) {
      if (m.resource[i] < 0) continue;
      const r = m.resourceIds[m.resource[i]];
      if (ruleset.resources[r].class !== 'luxury') continue;
      assert.ok(m.areaResources[m.area[i]].includes(r), `${id}: ${r} outside its regions (${m.areaIds[m.area[i]]})`);
      kinds[m.area[i]].add(r);
    }
    kinds.forEach((k, a) => assert.ok(k.size >= 2, `${id} ${m.areaIds[a]}: only ${k.size} luxuries`));
  }
});

test('Rome no longer starts among silk and jade: Italia has wine, olives and marble', () => {
  const m = game({ preset: 'earth_mediterranean' }).map;
  const italia = m.areaIds.indexOf('italia');
  const lux = new Set();
  for (let i = 0; i < m.resource.length; i += 1) if (m.area[i] === italia && m.resource[i] >= 0 && ruleset.resources[m.resourceIds[m.resource[i]]].class === 'luxury') lux.add(m.resourceIds[m.resource[i]]);
  assert.deepEqual([...lux].sort(), ['marble', 'olives', 'wine']);
});

test('random maps get regions with their own luxuries', () => {
  for (const map of [{ size: 'standard', type: 'continents' }, { size: 'small', type: 'pangaea' }]) {
    const m = game(map).map;
    assert.ok(m.areaIds.length >= 2, JSON.stringify(map));
    assert.ok(m.area.every((a, i) => a >= 0 || !isLand(m, i)));
    for (const id of m.areaIds) assert.ok(ruleset.text[`area.${id}.name`], id);
    assert.equal(new Set(m.areaIds).size, m.areaIds.length, 'names differ');
    for (let i = 0; i < m.resource.length; i += 1) {
      const r = m.resource[i] >= 0 ? m.resourceIds[m.resource[i]] : null;
      if (r && ruleset.resources[r].class === 'luxury') assert.ok(m.areaResources[m.area[i]].includes(r), `${r} outside its region`);
    }
  }
  assert.deepEqual(game({ size: 'small', type: 'pangaea' }).map.area, game({ size: 'small', type: 'pangaea' }).map.area, 'same seed, same regions');
});

test('regions are public geography: shown where explored, hidden elsewhere', () => {
  const s = game({ preset: 'earth_europe' });
  const v = view(s, 'f0');
  assert.deepEqual(v.map.areaIds, s.map.areaIds);
  const fog = v.fog;
  for (let i = 0; i < v.map.area.length; i += 50) if (fog[i] !== 0) assert.equal(v.map.area[i], s.map.area[i]);
});

test('fuel resources are stockpiled like strategic ones', () => {
  const rs = { resources: { coal: { id: 'coal', class: 'fuel' }, iron: { id: 'iron', class: 'strategic' }, wine: { id: 'wine', class: 'luxury' } } };
  assert.deepEqual(strategicResources(rs).sort(), ['coal', 'iron']);
});

test('regional bonus resources stay in their regions on real-world maps: no bamboo in Spain', () => {
  const regional = Object.values(ruleset.resources).filter((r) => r.regional).map((r) => r.id);
  assert.deepEqual(regional.sort(), ['bamboo', 'bananas', 'camels', 'dates', 'rice']);
  for (const id of WORLD) for (const seed of [7, 8]) {
    const m = game({ preset: id }, seed).map;
    for (let i = 0; i < m.resource.length; i += 1) {
      const r = m.resource[i] >= 0 ? m.resourceIds[m.resource[i]] : null;
      if (r && regional.includes(r)) assert.ok(m.areaResources[m.area[i]].includes(r), `${id}: ${r} in ${m.areaIds[m.area[i]]}`);
    }
  }
  const med = game({ preset: 'earth_mediterranean' }).map;
  assert.equal(med.resource.filter((r) => r >= 0 && med.resourceIds[r] === 'bamboo').length, 0);
});
