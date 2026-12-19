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
    assert.ok(readFileSync(new URL(`${resourceSpriteId(resArt, r.id)}.json`, sheets)), r.id);
    assert.ok(readFileSync(new URL(`../../forge/voxel/markers/${r.id}.png`, import.meta.url)), r.id);
  }
  assert.equal(resourceSpriteId(resArt, 'wheat', true), null);
});

test('crispFrame needs a document and a real size, and stands aside otherwise', async () => {
  const { crispFrame } = await import('../../src/render/art/crispScale.js');
  assert.equal(crispFrame(null, {}, 0, 0, 10, 10, 5, 5, 'x'), null);
  assert.equal(crispFrame({ createElement: () => ({}) }, {}, 0, 0, 10, 10, 1, 1, 'x'), null);
});
