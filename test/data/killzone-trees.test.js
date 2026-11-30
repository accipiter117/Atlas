// Killzone: Extrasolar War has its own research and doctrine trees. Every tech and civic has a
// name of its own, no two share one, and no base-ancient tech or civic name shows anywhere.
// (Once a check on Killzone: The Front's renamed tree; that mod was folded into the war.)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from './helpers.js';

test('Extrasolar War: every tech and civic has its own name, and no base name appears', async () => {
  const { ruleset: base } = await loadReal(['base-ancient']);
  const { ruleset: kz } = await loadReal(['base-ancient', 'killzone-war']);
  const baseNames = new Set([...Object.values(base.techs), ...Object.values(base.civics)].map((e) => base.text[e.nameKey]));
  const shown = [];
  for (const kind of ['techs', 'civics']) {
    assert.ok(Object.keys(kz[kind]).length >= 10, `${kind}: a tree of its own`);
    for (const e of Object.values(kz[kind])) {
      const name = kz.text[e.nameKey];
      assert.ok(name, `${kind}.${e.id} has a name`);
      assert.ok(!baseNames.has(name), `${kind}.${e.id} is still called ${name}`);
      assert.ok(!base[kind][e.id], `${kind}.${e.id} is not a base entry`);
      shown.push(name);
    }
  }
  assert.equal(new Set(shown).size, shown.length, 'no two techs or civics share a name');
});
