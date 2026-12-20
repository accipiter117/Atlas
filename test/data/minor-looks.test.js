// December 2026: city-states wear their region's troops (a look, as civs do), so every unit they
// can field draws from the Sprite Forge sheets rather than the older flat sprites.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from './helpers.js';
import { unitArtKeys } from '../../src/render/art/registry.js';

const STACKS = [['base-ancient'], ['base-ancient', 'earth-maps', 'theatre-ancient-med'], ['base-ancient', 'earth-maps', 'theatre-east-asia'], ['base-ancient', 'earth-maps', 'theatre-medieval-europe']];
const ERAS = ['ancient', 'classical', 'medieval', 'renaissance'];

for (const stack of STACKS) {
  test(`${stack.at(-1)}: every city-state has a look and Sprite Forge troops`, async () => {
    const { ruleset: rs } = await loadReal(stack);
    for (const m of Object.values(rs.minors)) {
      if (m.retired) continue;
      assert.ok(m.look, `${m.id} has a look`);
      const types = new Set([...(m.units ?? []), ...(m.gift ? [m.gift.unit] : []), ...Object.values(rs.units).filter((u) => !u.requires?.faction && !u.retired && ERAS.includes(u.era)).map((u) => u.id)]);
      for (const t of types) {
        const k = unitArtKeys(rs, t, m.id).find((x) => rs.skin.art[x]);
        assert.ok(rs.skin.art[k]?.sheet?.startsWith('forge/'), `${m.id} ${t} draws ${k}`);
      }
    }
  });
}

test('a city-state takes its later look for medieval units, as a civ does', async () => {
  const { ruleset: rs } = await loadReal(['base-ancient']);
  assert.equal(unitArtKeys(rs, 'warrior', 'syracuse')[1], 'unit.warrior.mediterranean');
  assert.ok(unitArtKeys(rs, 'knight', 'syracuse').includes('unit.knight.orthodox'));
});
