// The remaining K3 rules (docs/KILLZONE.md 3.2 and 3.3): command posts take bought units,
// comms relays see round themselves, arc towers need petrusite, Vekta's ISA bases defend harder.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, buildSpec } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { switchTo } from '../../src/sim/worlds.js';
import { improvementProblem } from '../../src/sim/improvements.js';
import { updateVisibility, VISIBLE } from '../../src/sim/visibility.js';
import { createUnit } from '../../src/sim/units.js';
import { neighbourCache } from '../../src/sim/map.js';
import { distance } from '../../src/sim/borders.js';
import { hasResource } from '../../src/sim/cities.js';

const rs = (await loadReal(['base-ancient', 'killzone', 'killzone-war'])).ruleset;
const CIVS = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
const game = (human = 'isa') => cloneState(createGame(rs, { seed: 4, players: CIVS.map((c) => ({ kind: c === human ? 'human' : 'ai', faction: c })), map: { preset: 'kw_vekta' } }));
const fid = (s, civ) => s.factions.find((f) => f.civ === civ).id;
const land = (s, t) => !rs.terrain[s.map.terrainIds[s.map.terrain[t]]]?.water && !rs.terrain[s.map.terrainIds[s.map.terrain[t]]]?.impassable;
const put = (s, t, id, faction) => { s.map.works = { ...(s.map.works ?? {}), [t]: { faction, fired: 0 } }; s.map.improvement[t] = s.map.improvementIds.indexOf(id); };

test('arc towers need petrusite', () => {
  const s = game();
  const hel = fid(s, 'helghast');
  for (const f of s.factions) f.research.known.push('arc_weaponry');
  switchTo(s, 'helghan');
  const t = [...s.map.terrain.keys()].find((i) => land(s, i) && !improvementProblem(s, rs, hel, 'trench', i));
  const why = improvementProblem(s, rs, hel, 'arc_tower', t);
  assert.equal(why, hasResource(s, rs, hel, 'petrusite') ? null : 'needsResource');
  assert.equal(rs.improvements.arc_tower.requires.resource, 'petrusite');
});

test('a base can buy a unit straight to one of its command posts', () => {
  const s = game();
  const isa = fid(s, 'isa');
  s.seatIndex = s.seatOrder.indexOf(isa);
  switchTo(s, 'vekta');
  const city = Object.values(s.cities).find((c) => c.faction === isa);
  const post = [...s.map.terrain.keys()].find((t) => land(s, t) && distance(s.map, t, city.tile) >= 4 && !Object.values(s.units).some((u) => u.tile === t) && !Object.values(s.cities).some((c) => c.tile === t));
  put(s, post, 'command_post', isa);
  city.queue = [{ kind: 'unit', id: 'rifle_squad' }];
  s.factions.find((f) => f.id === isa).stocks.gold = 2000;
  const r = applyCommand(s, { type: 'buyItem', faction: isa, city: city.id, deploy: post, world: 'vekta' }, rs);
  assert.ok(r.ok, r.error?.message);
  const ev = r.events.find((e) => e.type === 'unitBuilt');
  assert.equal(ev.tile, post);
  assert.ok(ev.deployed);
  const wrong = applyCommand(s, { type: 'buyItem', faction: isa, city: city.id, deploy: city.tile, world: 'vekta' }, rs);
  assert.equal(wrong.error.code, 'noCommandPost');
});

test('a comms relay lets its side see round it', () => {
  const s = game();
  const isa = fid(s, 'isa');
  // Halcyon: no fleet of ours in its orbit at the start, so the fog is real there.
  switchTo(s, 'halcyon');
  updateVisibility(s, rs, isa);
  const dark = [...s.map.terrain.keys()].find((t) => land(s, t) && s.fog[isa][t] !== VISIBLE);
  assert.ok(dark !== undefined);
  put(s, dark, 'comms_relay', isa);
  updateVisibility(s, rs, isa);
  const range = rs.improvements.comms_relay.war.sight;
  assert.ok(range > 0);
  assert.equal(s.fog[isa][dark], VISIBLE);
  const near = neighbourCache(s.map)[dark].filter((j) => j >= 0);
  assert.ok(near.every((j) => s.fog[isa][j] === VISIBLE));
});

test('on Vekta the ISA side\'s bases fight harder (home defence)', () => {
  const s = game();
  switchTo(s, 'vekta');
  const base = Object.values(s.cities).find((c) => rs.factions[s.factions.find((f) => f.id === c.faction).civ].frontSide === 0);
  const hel = fid(s, 'helghast');
  const spot = neighbourCache(s.map)[base.tile].find((t) => t >= 0 && land(s, t) && !Object.values(s.units).some((u) => u.tile === t));
  const attacker = createUnit(s, rs, 'assault_trooper', hel, spot);
  const spec = buildSpec(s, rs, attacker, base.tile);
  const mod = spec.modifiers.defender.find((m) => m.source === 'homeDefence');
  assert.equal(mod?.amount, 2);
  // Not on Helghan.
  const t = game();
  switchTo(t, 'helghan');
  const hb = Object.values(t.cities)[0];
  const isa = fid(t, 'isa');
  const sp = neighbourCache(t.map)[hb.tile].find((x) => x >= 0 && land(t, x) && !Object.values(t.units).some((u) => u.tile === x));
  const a2 = createUnit(t, rs, 'rifle_squad', isa, sp);
  assert.ok(!buildSpec(t, rs, a2, hb.tile).modifiers.defender.some((m) => m.source === 'homeDefence'));
});
