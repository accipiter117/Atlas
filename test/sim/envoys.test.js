// City-states and envoys (docs/DEPTH.md section 5).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset } from './fixtures.js';
import { createGame, applyCommand, effectsFor, envoyProblem } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { minorsRound, startEnvoysTurn, envoyCost } from '../../src/sim/minors.js';
import { spawnUnit } from '../../src/sim/buildings.js';
import { sumHook } from '../../src/sim/effects/index.js';
import { pairKey } from '../../src/sim/diplomacy.js';

const game = (cityStates = 'normal', size = 'standard') => cloneState(createGame(ruleset, { seed: 9, players: [{ kind: 'human' }, { kind: 'ai' }, { kind: 'ai' }], map: { size, type: 'continents' }, cityStates }));
const minorsIn = (s) => s.factions.filter((f) => f.minor && f.alive);
const as = (s, f, cmd) => { s.seatIndex = s.seatOrder.indexOf(f); return applyCommand(s, { ...cmd, faction: f }, ruleset); };

test('a generated map gets city-states by size, each settled with one city, none when asked for none', () => {
  const s = game();
  const placed = minorsIn(s);
  assert.ok(placed.length >= 3 && placed.length <= ruleset.tuning.cityStates.bySize.standard, `${placed.length} city-states`);
  for (const f of placed) assert.equal(Object.values(s.cities).filter((c) => c.faction === f.id).length, 1);
  assert.equal(minorsIn(game('none')).length, 0);
  // An old setup that never asked has none either (so old games replay unchanged).
  assert.equal(createGame(ruleset, { seed: 9, players: [{ kind: 'ai' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } }).factions.length, 2);
});

test('influence earns envoys; the first to meet a city-state gets one there', () => {
  const s = game();
  const mid = minorsIn(s)[0].id;
  for (let i = 0; i < 30; i += 1) startEnvoysTurn(s, ruleset, 'f0', [], sumHook);
  assert.ok(s.envoys.f0.tokens >= 1);
  assert.ok(s.envoys.f0.points < envoyCost(ruleset, s.envoys.f0));
  assert.equal(envoyProblem(s, ruleset, 'f0', mid)?.code, 'notMet');
  s.diplomacy.met.push(pairKey('f0', mid));
  minorsRound(s, ruleset, [], { spawnUnit });
  assert.equal(s.minors[mid].influence.f0, 1);
  assert.equal(s.minors[mid].welcomed, 'f0');
});

test('three envoys make you suzerain; tiers bring the type\'s yield; a rival needs more to take over', () => {
  let s = game();
  const mid = minorsIn(s)[0].id;
  const type = ruleset.minorTypes[ruleset.minors[s.minors[mid].id].type];
  s.diplomacy.met.push(pairKey('f0', mid), pairKey('f1', mid));
  s.minors[mid].welcomed = 'f2';
  s.envoys = { f0: { tokens: 3, points: 0, earned: 3 }, f1: { tokens: 4, points: 0, earned: 4 } };
  for (let i = 0; i < 3; i += 1) s = as(s, 'f0', { type: 'sendEnvoy', minor: mid }).state;
  assert.equal(as(s, 'f0', { type: 'sendEnvoy', minor: mid }).ok, false, 'no envoys left');
  minorsRound(s, ruleset, [], { spawnUnit });
  assert.equal(s.minors[mid].patron, 'f0');
  const tier = effectsFor(s, ruleset, 'f0').filter((e) => e.source.kind === 'envoys');
  assert.equal(tier.length, 2, 'the 1 and 3 envoy tiers');
  assert.ok(tier.every((e) => e.yield === type.envoyYield));
  for (let i = 0; i < 3; i += 1) s = as(s, 'f1', { type: 'sendEnvoy', minor: mid }).state;
  minorsRound(s, ruleset, [], { spawnUnit });
  assert.equal(s.minors[mid].patron, 'f0', 'a tie keeps the suzerain');
  s = as(s, 'f1', { type: 'sendEnvoy', minor: mid }).state;
  minorsRound(s, ruleset, [], { spawnUnit });
  assert.equal(s.minors[mid].patron, 'f1');
});
