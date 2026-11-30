// Historical theatres H1: real-world maps. The generator is pure, so these tests build small
// maps from hand-made geography (no Natural Earth download): the same input gives the same
// map; Matthew's overrides survive regeneration; straits stay open; rivers run along hex
// edges; regions follow landmasses; and a world map preset plays as an ordinary game.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEarthMap } from '../../tools/gen/earth/build.mjs';
import { loadReal } from '../data/helpers.js';
import { createGame } from '../../src/sim/index.js';
import { createSeatRunner } from '../../src/ai/index.js';

const rs = (await loadReal(['base-ancient', 'earth-maps'])).ruleset;
const rect = (w, s, e, n) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] } });
// Two landmasses split by a channel 0.2 degrees wide (narrower than a hex), sea north and south.
const geo = {
  land: { features: [rect(0, 0, 5, 10), rect(5.2, 0, 12, 10)] },
  lakes: { features: [] },
  rivers: { features: [{ type: 'Feature', properties: { scalerank: 1, name: 'Test river' }, geometry: { type: 'LineString', coordinates: [[2.5, 9], [2.5, 6], [2, 3], [2.2, 0.2]] } }] },
  regions: { features: [{ ...rect(8, 2, 11, 6), properties: { FEATURECLA: 'Range/mtn', NAME: 'Test range' } }] },
};
const config = (extra = {}) => ({
  id: 'earth_test', name: 'Test', text: 'Test', seed: 7, kmPerHex: 100, lat0: 5, box: { west: -0.5, north: 11.5 }, size: { width: 14, height: 16 },
  climate: { bands: [{ minLat: -90, terrain: 'plains', coast: 'grassland', forest: 0.1 }] },
  geography: { byClass: { 'Range/mtn': { mountain: 0.5, hills: 0.4 } } },
  rivers: { maxRank: 6, minEdges: 2 },
  straits: [{ name: 'Channel', lat: 5, lon: 5.1, seas: [[11, 5.1], [-0.5, 5.1]] }],
  resources: { share: 0.1 },
  regions: [{ id: 'west', name: 'West', lat: 5, lon: 2 }, { id: 'east', name: 'East', lat: 5, lon: 9 }],
  ...extra,
});
const cellAt = (preset, c, r) => preset.legend[preset.rows[r][c]];
const waterConnected = (out, a, b) => {
  const { grid } = out;
  const water = (i) => ['ocean', 'coast', 'lake'].includes(cellAt(out.preset, i % grid.width, Math.floor(i / grid.width)).terrain);
  const seen = new Set([a]);
  const queue = [a];
  for (let h = 0; h < queue.length; h += 1) {
    if (queue[h] === b) return true;
    for (const j of grid.neighbours(queue[h])) if (j >= 0 && !seen.has(j) && water(j)) { seen.add(j); queue.push(j); }
  }
  return false;
};

test('the same input gives the same map', () => {
  const a = buildEarthMap(geo, config(), {}, rs);
  const b = buildEarthMap(geo, config(), {}, rs);
  assert.equal(JSON.stringify(a.preset), JSON.stringify(b.preset));
  assert.equal(a.preset.rows.length, 16);
  assert.ok(a.preset.rows.every((r) => r.length === 14));
  // A different seed changes the scattering (forest, resources, which range hexes are peaks).
  const c = buildEarthMap(geo, config({ seed: 8 }), {}, rs);
  assert.notEqual(JSON.stringify(a.preset.rows), JSON.stringify(c.preset.rows));
});

test('straits stay open, and without the strait the seas would be cut off', () => {
  const open = buildEarthMap(geo, config(), {}, rs);
  const [s] = open.straits;
  assert.ok(waterConnected(open, s.seas[0], s.seas[1]), 'the two seas meet through the strait');
  const closed = buildEarthMap(geo, config({ straits: [] }), {}, rs);
  assert.ok(!waterConnected(closed, s.seas[0], s.seas[1]), 'the channel is narrower than a hex, so it needs the strait');
});

test('Matthew\'s overrides survive regeneration', () => {
  const overrides = {
    tiles: { '2,5': { t: 'desert', h: 1, f: null, res: null, reg: 'east' }, '10,8': { t: 'grassland', h: 0, f: 'forest' } },
    regions: { west: { name: 'Westmark', label: [3, 4] } },
    rivers: { add: [[9, 9, 0]], remove: [] },
    markers: [{ kind: 'start', col: 3, row: 6, civ: 'rome' }, { kind: 'city', col: 9, row: 9, name: 'Testopolis', owner: 'rome', size: 3 }],
  };
  for (const seed of [7, 8]) {
    const { preset } = buildEarthMap(geo, config({ seed }), overrides, rs);
    assert.deepEqual(cellAt(preset, 2, 5), { terrain: 'desert', hills: true });
    assert.deepEqual(cellAt(preset, 10, 8), { terrain: 'grassland', feature: 'forest' });
    assert.equal(preset.regions.legend[preset.regions.rows[5][2]], 'east');
    assert.equal(preset.source.regionNames.west, 'Westmark');
    assert.deepEqual(preset.regions.labels.west, { col: 3, row: 4 });
    assert.ok(preset.rivers.some((edges) => edges.some(([t, d]) => t === 9 * 14 + 9 && d === 0)));
    assert.deepEqual(preset.starts, [{ col: 3, row: 6, civ: 'rome' }]);
    assert.equal(preset.source.cities[0].name, 'Testopolis');
  }
});

test('rivers run along hex edges on land; ranges make mountains and hills; regions follow landmasses', () => {
  const { preset, grid } = buildEarthMap(geo, config(), {}, rs);
  assert.ok(preset.rivers.length >= 1);
  const water = (i) => ['ocean', 'coast', 'lake'].includes(cellAt(preset, i % grid.width, Math.floor(i / grid.width)).terrain);
  for (const edges of preset.rivers) {
    for (const [t, d] of edges) {
      assert.ok(d >= 0 && d < 6);
      const j = grid.neighbours(t)[d];
      assert.ok(!(water(t) && (j < 0 || water(j))), 'a river edge has land on at least one bank');
    }
  }
  const cells = preset.rows.flatMap((row) => [...row].map((ch) => preset.legend[ch]));
  assert.ok(cells.some((c) => c.terrain === 'mountain'), 'the test range has peaks');
  // Every land hex west of the channel is West, every one east of it East.
  for (let r = 0; r < grid.height; r += 1) {
    for (let c = 0; c < grid.width; c += 1) {
      const id = preset.regions.legend[preset.regions.rows[r][c]];
      const i = r * grid.width + c;
      if (water(i)) { assert.equal(id, undefined); continue; }
      const lon = grid.lonOf(grid.xy(i).x);
      if (lon < 4.6) assert.equal(id, 'west');
      if (lon > 5.6) assert.equal(id, 'east');
    }
  }
});

test('a world map plays as an ordinary game: fair starts, starting units, the computer plays', () => {
  let s = createGame(rs, { seed: 5, players: [{ kind: 'ai' }, { kind: 'ai' }, { kind: 'ai' }, { kind: 'ai' }], map: { preset: 'earth_mediterranean' }, speed: 'quick' });
  assert.equal(s.map.width, 88);
  assert.equal(s.map.starts.length, 4);
  assert.ok(s.map.rivers.length > 20, 'the Nile, Danube, Rhone and the rest');
  assert.ok(s.map.regionIds.includes('italia') && s.map.region.some((x) => x === s.map.regionIds.indexOf('italia')));
  assert.ok(!s.frontline, 'not a front-line war');
  const runner = createSeatRunner(rs, s.factions.map((f) => f.id), { recordOff: true });
  const refusals = [];
  while (s.turn <= 8) { const r = runner.play(s, { maxSeats: 4 }); s = r.state; refusals.push(...r.refusals); }
  assert.deepEqual(refusals, []);
  assert.ok(Object.keys(s.cities).length >= 4, 'everyone founded a city');
});

test('the editor\'s edits: overrides keep the committed ones, rivers toggle back, the map round-trips as a preset', async () => {
  const { buildPresetMap } = await import('../../src/sim/index.js');
  const { tileValues, setTileValues, toggleRiver, edgeKey, startEdits, noteRiver, overridesOf, presetFromMap } = await import('../../src/ui/mapEdits.js');
  const base = { tiles: { '1,1': { t: 'desert' } }, rivers: { add: [[2, 2, 0]], remove: [] }, regions: {}, markers: [] };
  const edits = startEdits(base);
  const map = buildPresetMap(rs, 'earth_mediterranean');
  // A painted hex joins the committed one.
  const i = 20 * map.width + 30;
  setTileValues(map, i, { t: 'plains', h: 1 });
  edits.tiles['30,20'] = { t: 'plains', h: 1 };
  assert.deepEqual({ t: tileValues(map, i).t, h: tileValues(map, i).h }, { t: 'plains', h: 1 });
  // Removing the committed river edge drops it from add; adding a new one records it.
  noteRiver(edits, '2,2,0', false);
  const on = toggleRiver(map, i, 0);
  noteRiver(edits, edgeKey(map, i, 0), on);
  const o = overridesOf(edits);
  assert.deepEqual(o.tiles['1,1'], { t: 'desert' });
  assert.deepEqual(o.tiles['30,20'], { t: 'plains', h: 1 });
  assert.equal(o.rivers.add.length, on ? 1 : 0);
  assert.ok(!o.rivers.add.some(([c, r, d]) => c === 2 && r === 2 && d === 0));
  // The edited map as a preset builds the same map again.
  const preset = presetFromMap(rs.mapPresets.earth_mediterranean, map, [{ kind: 'start', col: 30, row: 20, civ: 'rome' }]);
  const again = buildPresetMap({ ...rs, mapPresets: { ...rs.mapPresets, earth_mediterranean: preset } }, 'earth_mediterranean');
  assert.deepEqual(again.terrain, map.terrain);
  assert.deepEqual(again.hills, map.hills);
  assert.deepEqual(again.river, map.river);
  assert.deepEqual(again.region, map.region);
  assert.deepEqual(again.starts, [20 * map.width + 30]);
});

test('a world map keeps its start markers and finds fair starts for the other players', () => {
  const preset = { ...rs.mapPresets.earth_mediterranean, starts: [{ col: 44, row: 28 }] };
  const rules = { ...rs, mapPresets: { ...rs.mapPresets, earth_mediterranean: preset } };
  const land = !rs.terrain[rs.mapPresets.earth_mediterranean.legend[preset.rows[28][44]].terrain].water;
  const s = createGame(rules, { seed: 3, players: [{ kind: 'human' }, { kind: 'ai' }, { kind: 'ai' }], map: { preset: 'earth_mediterranean' } });
  assert.equal(s.map.starts.length, 3);
  if (land) assert.equal(s.map.starts[0], 28 * 88 + 44);
  assert.equal(new Set(s.map.starts).size, 3);
});
