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

// K11: the Extrasolar War's worlds were rebuilt. A war saved before carries its whole state (its
// old maps included, on the ancient terrain that is still in the rules), so it loads and plays on.
test('a war saved before K11 loads from its snapshot, every world still draws, and a running game plays on', async () => {
  const { applyCommand, view } = await import('../../src/sim/index.js');
  const { currentFactionId } = await import('../../src/sim/queries.js');
  const save = readSave(await importCode((await readFile(new URL('test/fixtures/saves/killzone-war-pre-k11-turn60.txt', REPO), 'utf8')).trim()));
  const { ruleset } = await loadReal(save.setup.mods.map((m) => m.split('@')[0]));
  let state = save.snapshot.state;
  const ids = new Set([...state.map.terrainIds, ...Object.values(state.worlds ?? {}).flatMap((w) => w?.map?.terrainIds ?? [])]);
  assert.ok(ids.has('grassland'), 'its old maps');
  for (const id of ids) assert.ok(ruleset.terrain[id], `${id} is still a terrain`);
  // Every faction's view of every world builds from it.
  for (const f of state.factions.filter((x) => x.id !== 'raiders')) for (const w of state.worldOrder) assert.ok(view(state, f.id, ruleset, { world: w }).map, `${f.id} on ${w}`);
  // If the war is still running, a full round of turns ends with nothing refused.
  if (!state.over && !state.winner) {
    for (let k = 0; k < state.seatOrder.length; k += 1) {
      const r = applyCommand(state, { type: 'endTurn', faction: currentFactionId(state) }, ruleset);
      assert.equal(r.ok, true, JSON.stringify(r.error));
      state = r.state;
    }
  }
});
