// December 2026: leader and city-state portraits come from Sprite Forge figures, not the old
// LPC faces (Matthew). Every leader and city-state in the historical rulesets has one.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadReal, REPO } from './helpers.js';

for (const stack of [['base-ancient'], ['base-ancient', 'earth-maps', 'theatre-ancient-med'], ['base-ancient', 'earth-maps', 'theatre-east-asia'], ['base-ancient', 'earth-maps', 'theatre-medieval-europe']]) {
  test(`${stack.at(-1)}: every leader and city-state has a Sprite Forge portrait`, async () => {
    const { ruleset } = await loadReal(stack);
    const art = ruleset.skin.art;
    const keys = [...Object.values(ruleset.factions).flatMap((f) => (f.leaders ?? []).map((l) => `leader.${l}`)), ...Object.keys(ruleset.minors ?? {}).map((m) => `minor.${m}`)];
    for (const k of keys) {
      assert.match(art[k]?.sheet ?? '', /^assets\/sprites\/portraits\//, k);
      assert.ok(existsSync(join(REPO, art[k].sheet)), `${k} file`);
    }
  });
}

test('raiders wear a region look from the skin', async () => {
  const { ruleset } = await loadReal(['base-ancient']);
  assert.ok(ruleset.skin.raiderLook && ruleset.skin.art[`unit.warrior.${ruleset.skin.raiderLook}`]);
});
