import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { districtSpriteId, resourceSpriteId } from '../../src/render/art/forgeArt.js';

const skin = JSON.parse(readFileSync(new URL('../../rules/base-ancient/skin/skin.json', import.meta.url), 'utf8'));
const find = (o) => (o && typeof o === 'object' ? (o.districtArt ? o : Object.values(o).map(find).find(Boolean)) : null);
const art = find(skin).districtArt;
const resArt = find(skin).resourceArt;

test('a Mediterranean civ gets its culture set, the stage capped at the district\'s last', () => {
  assert.equal(districtSpriteId(art, 'commercial_hub', { look: 'mediterranean', fullness: 0 }), 'world-district-mediterranean-commercial_hub-0');
  assert.equal(districtSpriteId(art, 'commercial_hub', { look: 'mediterranean', fullness: 9 }), 'world-district-mediterranean-commercial_hub-3');
  assert.equal(districtSpriteId(art, 'theatre_square', { look: 'orthodox', fullness: 1 }), 'world-district-mediterranean-theatre-1');
});

test('unique districts use their own set; planned, pillaged and undrawn cultures keep the code art', () => {
  assert.equal(districtSpriteId(art, 'bath', { look: 'mediterranean' }), 'world-district-bath-0');
  assert.equal(districtSpriteId(art, 'campus', { look: 'chinese' }), null);
  assert.equal(districtSpriteId(art, 'campus', { look: 'mediterranean', built: false }), null);
  assert.equal(districtSpriteId(art, 'campus', { look: 'mediterranean', pillaged: true }), null);
  assert.equal(districtSpriteId(art, 'city_centre', { look: 'mediterranean' }), null);
});

test('every sheet the skin can ask for exists, with a floor where the district has one', () => {
  const sheets = new URL('../../forge/voxel/sheets/', import.meta.url);
  const floors = JSON.parse(readFileSync(new URL('../../forge/voxel/floors/index.json', import.meta.url), 'utf8'));
  for (const [id, last] of Object.entries(art.stages)) {
    for (let s = 0; s <= last; s += 1) {
      const name = districtSpriteId(art, id, { look: 'mediterranean', fullness: s });
      assert.ok(readFileSync(new URL(`${name}.json`, sheets)), name);
      if (floors[name]) assert.ok(readFileSync(new URL(`../../forge/voxel/floors/${floors[name].image}`, import.meta.url)), name);
    }
  }
  const res = JSON.parse(readFileSync(new URL('../../rules/base-ancient/resources.json', import.meta.url), 'utf8')).entries;
  for (const r of res) {
    // (Objects are switched off in the skin for now; their sheets are kept, so check them as if on.)
    assert.ok(readFileSync(new URL(`${resourceSpriteId({ ...resArt, objects: true }, r.id)}.json`, sheets)), r.id);
    assert.ok(readFileSync(new URL(`../../forge/voxel/markers/${r.id}.png`, import.meta.url)), r.id);
  }
  assert.equal(resourceSpriteId({ ...resArt, objects: true }, 'wheat', true), null);
});

test('crispFrame needs a document and a real size, and stands aside otherwise', async () => {
  const { crispFrame } = await import('../../src/render/art/crispScale.js');
  assert.equal(crispFrame(null, {}, 0, 0, 10, 10, 5, 5, 'x'), null);
  assert.equal(crispFrame({ createElement: () => ({}) }, {}, 0, 0, 10, 10, 1, 1, 'x'), null);
});

test('resource objects: a few per hex, scattered round the edge, the same every time', async () => {
  const { resourceSpots } = await import('../../src/render/art/forgeArt.js');
  const { fxRandom } = await import('../../src/render/fxRandom.js');
  const { loadReal } = await import('../data/helpers.js');
  const { ruleset } = await loadReal(['base-ancient']);
  const art = ruleset.skin.resourceArt;
  const a = resourceSpots(art, 'wheat', 120, fxRandom);
  assert.equal(a.length, art.layout.copies);
  assert.deepEqual(a, resourceSpots(art, 'wheat', 120, fxRandom), 'same tile, same layout');
  assert.notDeepEqual(a, resourceSpots(art, 'wheat', 121, fxRandom), 'tiles differ');
  assert.equal(resourceSpots(art, 'whales', 120, fxRandom).length, art.layout.copiesOf.whales);
  for (let t = 0; t < 200; t += 1) {
    const spots = resourceSpots(art, 'cattle', t, fxRandom);
    for (const s of spots) {
      assert.ok(Math.hypot(s.dx, s.dy) > 0.25, 'clear of the centre');
      assert.ok(!(s.dx > 0.25 && s.dy > 0.2), 'clear of the marker');
      assert.ok(s.size > 0.8 && s.size <= 1);
    }
    for (let k = 1; k < spots.length; k += 1) assert.ok(spots[k].dy >= spots[k - 1].dy, 'back to front');
  }
  assert.equal(resourceSpots(null, 'wheat', 1, fxRandom).length, 1, 'no layout: one object');
});

test('resources can show their icon marker alone (objects: false)', () => {
  assert.equal(resourceSpriteId({ path: 'x/', objects: false }, 'whales'), null);
  assert.equal(resourceSpriteId({ path: 'x/' }, 'whales'), 'world-res-whales');
  assert.equal(skin.values.resourceArt.objects, false, 'Matthew chose markers only');
});
