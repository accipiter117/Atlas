// December 2026: barbarian clans. Bribe a camp and its raiders leave you alone; hire a warrior;
// incite it against a rival; left alone long enough, it settles into a free city.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset } from './fixtures.js';
import { createGame, applyCommand, clanPrices } from '../../src/sim/index.js';
import { runRaiders } from '../../src/sim/raiders.js';
import { foundCity } from '../../src/sim/cities.js';
import { pairKey } from '../../src/sim/diplomacy.js';

function game() {
  const s = createGame(ruleset, { seed: 3, raiders: 'on', players: [{ kind: 'ai' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } });
  s.diplomacy.met = [pairKey('f0', 'f1')];
  const land = s.map.terrain.findIndex((t, i) => !ruleset.terrain[s.map.terrainIds[t]].water && !ruleset.terrain[s.map.terrainIds[t]].impassable && s.owner[i] === null && !Object.values(s.units).some((u) => Math.abs(u.tile - i) < 40));
  s.raiders = { camps: { [land]: { founded: 1, age: 0, progress: 0, name: 2 } }, lastCamp: 1 };
  s.fog.f0[land] = 1;
  s.factions[0].stocks.gold = 1000;
  return { s, tile: land };
}
const as = (s, f, cmd) => applyCommand({ ...s, seatIndex: s.seatOrder.indexOf(f) }, { ...cmd, faction: f }, ruleset);

test('bribe, hire and incite a clan you have found', () => {
  const { s, tile } = game();
  const p = clanPrices(s, ruleset);
  let r = as(s, 'f0', { type: 'bribeClan', tile });
  assert.ok(r.ok, r.error?.message);
  assert.ok(r.state.raiders.camps[tile].bribed.f0 > s.turn);
  assert.equal(r.state.factions[0].stocks.gold, 1000 - p.bribe);
  r = as(r.state, 'f0', { type: 'hireFromClan', tile });
  assert.ok(r.ok, r.error?.message);
  assert.ok(r.events.some((e) => e.type === 'clanHired' && r.state.units[e.unit].faction === 'f0'));
  r = as(r.state, 'f0', { type: 'inciteClan', tile, target: 'f1' });
  assert.ok(r.ok, r.error?.message);
  assert.equal(r.state.raiders.camps[tile].incited.target, 'f1');
  assert.equal(as(r.state, 'f1', { type: 'bribeClan', tile }).ok, false, 'f1 has not found it');
});

test('a clan left alone settles into a free city', () => {
  const { s, tile } = game();
  s.raiders.camps[tile].progress = ruleset.tuning.raiders.clans.convertAt;
  const events = [];
  runRaiders(s, ruleset, events, () => {}, foundCity);
  assert.ok(events.some((e) => e.type === 'campSettled'));
  const city = Object.values(s.cities).find((c) => c.tile === tile);
  assert.equal(city?.faction, 'free');
  assert.equal(s.raiders.camps[tile], undefined);
});
