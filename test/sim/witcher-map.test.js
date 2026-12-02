// The Witcher's Continent (rules/witcher/mapPresets.json, tools/gen/witcher_map.py): a fixed
// world map where each kingdom starts at its capital, offered in Setup beside the generated types.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, cityYields, applyCommand, currentFactionId } from '../../src/sim/index.js';

const { ruleset: rs } = await loadReal(['base-ancient', 'witcher']);
const civs = ['temeria', 'redania', 'kaedwen', 'aedirn', 'nilfgaard', 'skellige', 'kovir', 'scoiatael'];

test('the Continent: 58 by 57, offered in Setup, a start marked for every kingdom', () => {
  const p = rs.mapPresets.witcher_continent;
  assert.equal(p.kind, 'world');
  assert.equal(p.offer, true);
  assert.equal(p.rows.length, 57);
  assert.ok(p.rows.every((r) => r.length === 58));
  assert.deepEqual(p.starts.map((s) => s.civ).sort(), [...civs].sort());
  assert.ok(rs.text['region.redania.name'] && rs.text['mapPreset.witcher_continent.name']);
});

test('each kingdom starts at its own capital, in any seat order, and every capital feeds itself', () => {
  const order = [...civs].reverse();
  let s = createGame(rs, { seed: 9, players: order.map((c) => ({ kind: 'ai', faction: c })), map: { preset: 'witcher_continent' } });
  const marker = (civ) => { const m = rs.mapPresets.witcher_continent.starts.find((x) => x.civ === civ); return m.row * s.map.width + m.col; };
  for (const f of s.factions) {
    const settler = Object.values(s.units).find((u) => u.faction === f.id && u.type === 'settler');
    assert.equal(settler.tile, marker(f.civ), f.civ);
  }
  // Found every capital where it stands: none starts out starving.
  for (const f of s.factions) {
    while (currentFactionId(s) !== f.id) s = applyCommand(s, { type: 'endTurn', faction: currentFactionId(s) }, rs).state;
    const settler = Object.values(s.units).find((u) => u.faction === f.id && u.type === 'settler');
    const r = applyCommand(s, { type: 'foundCity', faction: f.id, unit: settler.id }, rs);
    assert.equal(r.ok, true, `${f.civ}: ${r.error?.message}`);
    s = r.state;
    const city = Object.values(s.cities).find((c) => c.faction === f.id);
    assert.ok(cityYields(s, rs, city).surplus > 0, `${f.civ} grows`);
  }
});
