// December 2026: city-centre minimum yields, settling on a resource counts as improving it,
// nitre revealed by its tech, and city-state quests that pay envoys.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyCommand, tileYields, resourceImproved, cityYields } from '../../src/sim/index.js';
import { loadReal } from '../data/helpers.js';
import { pairKey } from '../../src/sim/diplomacy.js';
import { questsTurn } from '../../src/sim/quests.js';

const { ruleset } = await loadReal(['base-ancient']);

function game() {
  return createGame(ruleset, { seed: 7, players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' }, cityStates: 'normal' });
}
const run = (s, cmd) => { const r = applyCommand({ ...s, seatIndex: s.seatOrder.indexOf(cmd.faction) }, cmd, ruleset); assert.ok(r.ok, JSON.stringify(r.error)); return r.state; };

test('a city centre yields at least 2 food and 1 production, and works its resource as if improved', () => {
  let s = game();
  const settler = Object.values(s.units).find((u) => u.faction === 'f0' && u.type === 'settler');
  // Put a luxury under the settler, on poor ground (desert).
  const map = s.map;
  map.terrain = map.terrain.slice();
  map.resource = map.resource.slice();
  map.terrain[settler.tile] = map.terrainIds.indexOf('desert');
  map.feature = map.feature.slice();
  map.feature[settler.tile] = -1;
  map.hills = map.hills.slice();
  map.hills[settler.tile] = 0;
  map.resource[settler.tile] = map.resourceIds.indexOf('wine');
  s = run(s, { type: 'foundCity', faction: 'f0', unit: settler.id });
  const city = Object.values(s.cities).find((c) => c.faction === 'f0');
  const y = tileYields(s, ruleset, city.tile);
  assert.ok(y.food >= 2 && y.production >= 1, JSON.stringify(y));
  assert.ok(resourceImproved(s, ruleset, city.tile), 'the wine counts as improved');
  assert.ok(Number.isFinite(cityYields(s, ruleset, city).total.food));
});

test('nitre exists, needs Military Engineering to see, and musketmen need it', () => {
  assert.equal(ruleset.resources.nitre.class, 'strategic');
  assert.equal(ruleset.resources.nitre.revealedBy, 'military_engineering');
  assert.equal(ruleset.units.musketman.requires.resource, 'nitre');
});

test('quests: one per city-state you know, done from your deeds since it was given, paid in envoys', () => {
  const s = game();
  const minor = s.factions.find((f) => f.minor);
  assert.ok(minor, 'the map has city-states');
  s.diplomacy.met.push(pairKey('f0', minor.id));
  const events = [];
  let paid = 0;
  questsTurn(s, ruleset, 'f0', events, (mid, n) => { paid += n; });
  const q = s.minors[minor.id].quests.f0;
  assert.ok(q?.id && ruleset.quests[q.id], 'a quest is given');
  assert.ok(events.some((e) => e.type === 'questGiven'));
  // Deterministic: the same game gives the same quest.
  const t = game();
  t.diplomacy.met.push(pairKey('f0', minor.id));
  questsTurn(t, ruleset, 'f0', [], () => {});
  assert.equal(t.minors[minor.id].quests.f0.id, q.id);
  // Complete it by hand for a counter quest; check the reward.
  const def = ruleset.quests[q.id];
  if (def.kind === 'counter') {
    const f = s.factions.find((x) => x.id === 'f0');
    const key = def.unitClass ? `unitBuilt:${Object.values(ruleset.units).find((u) => u.class === def.unitClass).id}` : def.counter;
    f.research.counters[key] = (f.research.counters[key] ?? 0) + (def.count ?? 1);
    const ev = [];
    questsTurn(s, ruleset, 'f0', ev, (mid, n) => { paid += n; });
    assert.ok(ev.some((e) => e.type === 'questCompleted'));
    assert.equal(paid, ruleset.tuning.envoys.quest.envoys);
    assert.ok(s.minors[minor.id].quests.f0.next > s.turn, 'a pause before the next');
  }
});
