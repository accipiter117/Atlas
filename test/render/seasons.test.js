// Seasons on the map (src/render/art/seasons.js): presentation only, from the turn number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { seasonOf, snowCover, seasonalId, SEASONS } from '../../src/render/art/seasons.js';

const skin = JSON.parse(await readFile(new URL('../../rules/base-ancient/skin/skin.json', import.meta.url), 'utf8')).values;

test('seasons follow the turn number, two turns each, starting in spring', () => {
  const cfg = { turns: 2, start: 'spring' };
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => seasonOf(cfg, t)),
    ['spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter', 'spring']);
  assert.equal(seasonOf(null, 5), null);
  assert.equal(seasonOf({ turns: 0 }, Number.NaN), 'spring');
  for (let t = 1; t < 400; t += 1) assert.ok(SEASONS.includes(seasonOf(skin.seasons, t)));
});

test('snow lies towards the poles, more in winter than in spring, and none in summer', () => {
  const W = 60; const H = 40;
  const share = (s) => { const c = snowCover(skin.seasons, s, W, H); return c ? c.reduce((a, b) => a + b, 0) / c.length : 0; };
  assert.equal(snowCover(skin.seasons, 'summer', W, H), null);
  assert.ok(share('winter') > share('spring'));
  assert.ok(share('winter') > 0.2 && share('winter') < 0.8);
  const winter = snowCover(skin.seasons, 'winter', W, H);
  const row = (r) => winter.slice(r * W, (r + 1) * W).reduce((a, b) => a + b, 0);
  assert.ok(row(0) > row(H / 2) && row(H - 1) > row(H / 2), 'both poles snowier than the equator');
  assert.deepEqual(snowCover(skin.seasons, 'winter', W, H), winter, 'the same every time');
});

test('seasonal ids fill in the season and the snow, then the swap tables', () => {
  const cfg = skin.seasons;
  assert.equal(seasonalId('pixel-broad-0-{season}', cfg, 'autumn', false), 'pixel-broad-0-autumn');
  assert.equal(seasonalId('pixel-pine-0-{snow}', cfg, 'winter', true), 'pixel-pine-0-snow');
  assert.equal(seasonalId('pixel-pine-0-{snow}', cfg, 'winter', false), 'pixel-pine-0-green');
  assert.equal(seasonalId('world-hill-0-{season}', cfg, 'winter', false), 'world-hill-0-autumn', 'winter hills only under snow');
  assert.equal(seasonalId('world-hill-0-{season}', cfg, 'winter', true), 'world-hill-0-winter');
  assert.equal(seasonalId('world-paddock', cfg, 'summer', true), 'world-paddock-snow');
  assert.equal(seasonalId('world-meadow-{season}', cfg, 'winter', false), null, 'no meadow flowers in winter');
  assert.equal(seasonalId('pixel-broad-0-{season}', null, null, false), 'pixel-broad-0-summer');
});

test('every scenery sprite the skin can ask for, in any season, has a sheet', () => {
  const folder = (id) => Object.entries(skin.scenery.paths ?? {}).find(([pre]) => id.startsWith(pre))?.[1] ?? skin.scenery.path;
  for (const rule of skin.scenery.rules) {
    for (const id of rule.sprites) {
      for (const season of SEASONS) {
        for (const snowy of [false, true]) {
          const got = seasonalId(id, skin.seasons, season, snowy);
          if (got) assert.ok(existsSync(new URL(`../../${folder(got)}${got}.json`, import.meta.url)), `${got} (${id}, ${season}${snowy ? ', snow' : ''})`);
        }
      }
    }
  }
});

test('the pixel tree sheets carry credits and a sway', async () => {
  const index = JSON.parse(await readFile(new URL('../../assets/trees/index.json', import.meta.url), 'utf8'));
  assert.ok(index.sheets.length >= 30);
  for (const id of index.sheets) {
    const s = JSON.parse(await readFile(new URL(`../../assets/trees/${id}.json`, import.meta.url), 'utf8'));
    assert.ok(s.credits && s.licence, id);
    assert.ok(s.anims.idle.length > 1 && s.anims.idle.cols.length === s.anims.idle.length, id);
    assert.ok(existsSync(new URL(`../../assets/trees/${s.image}`, import.meta.url)), id);
  }
});
