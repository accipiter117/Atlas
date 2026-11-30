// Killzone: The Front was folded into Killzone: Extrasolar War. A war save from before still lists
// it, so it is dropped on loading and the game carries on; a save of The Front itself is refused
// with a clear message.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readSave, retiredMods, importCode, replay } from '../../src/save/save.js';
import { loadReal } from '../data/helpers.js';

const REPO = new URL('../../', import.meta.url);

test('an old war save drops Killzone: The Front from its mods and replays exactly', async () => {
  const save = await importCode((await readFile(new URL('test/fixtures/saves/killzone-war-turn60.txt', REPO), 'utf8')).trim());
  const [baseMod, warMod] = save.setup.mods;
  const old = { ...save, setup: { ...save.setup, mods: [baseMod, 'killzone@1.0.0', warMod] } };
  const now = retiredMods(old);
  assert.deepEqual(now.setup.mods, [baseMod, warMod]);
  const { ruleset } = await loadReal(now.setup.mods.map((m) => m.split('@')[0]));
  assert.equal(replay(now, ruleset).ok, true);
});

test('a save of Killzone: The Front itself is refused with a clear message', () => {
  const front = { format: 'atlas-save', saveVersion: 2, setup: { mods: ['base-ancient', 'killzone'] } };
  assert.throws(() => retiredMods(front), /The Front, which has been retired/);
  assert.equal(retiredMods({ setup: { mods: ['base-ancient', 'witcher'] } }).setup.mods.length, 2, 'other saves untouched');
  assert.equal(typeof readSave, 'function');
});
