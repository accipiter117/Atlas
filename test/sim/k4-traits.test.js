// The K4 faction traits (docs/KILLZONE.md 4.1): the Helghast Navy's range from Ardent and extra
// strike, the Home Guard's faster works and partisans, the ISA Fleet's recon sweep and Shadow
// Marshal sabotage, and Stahl's arms paid in petrusite.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, armsPrice } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { switchTo } from '../../src/sim/worlds.js';
import { startSpaceTurn, canStrike } from '../../src/sim/space.js';
import { updateVisibility, VISIBLE } from '../../src/sim/visibility.js';
import { createUnit, canStand } from '../../src/sim/units.js';
import { neighbourCache } from '../../src/sim/map.js';
import { distance } from '../../src/sim/borders.js';
import { noteWarEvents } from '../../src/sim/sides.js';
import { improvementProblem } from '../../src/sim/improvements.js';

const rs = (await loadReal(['base-ancient', 'killzone-war'])).ruleset;
const CIVS = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
const game = (human = 'isa') => cloneState(createGame(rs, { seed: 4, players: CIVS.map((c) => ({ kind: c === human ? 'human' : 'ai', faction: c })), map: { preset: 'kw_vekta' } }));
const fid = (s, civ) => s.factions.find((f) => f.civ === civ).id;
const land = (s, t) => !rs.terrain[s.map.terrainIds[s.map.terrain[t]]]?.water && !rs.terrain[s.map.terrainIds[s.map.terrain[t]]]?.impassable;
const seat = (s, id) => { s.seatIndex = s.seatOrder.indexOf(id); };
const empty = (s, t) => land(s, t) && !Object.values(s.units).some((u) => u.tile === t) && !Object.values(s.cities).some((c) => c.tile === t);

test('a Navy fleet starting at Ardent Platform moves one lane further; other fleets do not', () => {
  const s = game();
  const navy = fid(s, 'helghast_navy');
  const isa = fid(s, 'isa');
  const mine = Object.values(s.space.fleets).find((f) => f.faction === navy);
  const theirs = Object.values(s.space.fleets).find((f) => f.faction === isa);
  mine.at = 'ardent'; delete mine.transit;
  theirs.at = 'ardent'; delete theirs.transit;
  startSpaceTurn(s, rs, navy);
  startSpaceTurn(s, rs, isa);
  assert.equal(mine.extraMoves, 1);
  assert.equal(theirs.extraMoves, undefined);
  seat(s, navy);
  const one = applyCommand(s, { type: 'moveFleet', faction: navy, fleet: mine.id, to: 'morrow' }, rs);
  assert.ok(one.ok, one.error?.message);
  const after = one.state.space.fleets[mine.id];
  if (!after.transit) {
    assert.equal(after.moved, false, 'the extra lane leaves the fleet free to move again');
    const two = applyCommand(one.state, { type: 'moveFleet', faction: navy, fleet: mine.id, to: 'helghan' }, rs);
    assert.ok(two.ok, two.error?.message);
    const three = applyCommand(two.state, { type: 'moveFleet', faction: navy, fleet: mine.id, to: 'ardent' }, rs);
    assert.equal(three.error?.code, 'alreadyMoved');
  }
});

test('Navy cruisers strike twice a turn; others once', () => {
  const s = game();
  const navy = fid(s, 'helghast_navy');
  const isa = fid(s, 'isa');
  const ship = (faction) => {
    const f = Object.values(s.space.fleets).find((x) => x.faction === faction);
    return { f, sh: f.ships[0] };
  };
  const n = ship(navy);
  const i = ship(isa);
  n.f.struck = [n.sh.id];
  i.f.struck = [i.sh.id];
  assert.equal(canStrike(s, rs, n.f, n.sh), true);
  assert.equal(canStrike(s, rs, i.f, i.sh), false);
  n.f.struck = [n.sh.id, n.sh.id];
  assert.equal(canStrike(s, rs, n.f, n.sh), false);
});

test('the Home Guard builds war works twice as fast on Vekta, at the normal pace elsewhere', () => {
  const s = game();
  const hg = fid(s, 'home_guard');
  const isa = fid(s, 'isa');
  switchTo(s, 'vekta');
  const turnsFor = (faction) => {
    for (const f of s.factions) if (!f.research.known.includes('prefab_fortifications')) f.research.known.push('prefab_fortifications');
    const t = [...s.map.terrain.keys()].find((x) => empty(s, x) && !improvementProblem(s, rs, faction, 'bunker', x) && canStand(s, rs, 'combat_engineers', faction, x));
    const u = createUnit(s, rs, 'combat_engineers', faction, t);
    seat(s, faction);
    const r = applyCommand(s, { type: 'buildImprovement', faction, unit: u.id, improvement: 'bunker', world: 'vekta' }, rs);
    assert.ok(r.ok, r.error?.message);
    return r.state.units[u.id].building.left + 1;
  };
  assert.equal(turnsFor(isa), 4);
  assert.equal(turnsFor(hg), 2);
});

test('partisans rise near a Vektan base the Home Guard loses', () => {
  const s = game();
  const hg = fid(s, 'home_guard');
  const hel = fid(s, 'helghast');
  switchTo(s, 'vekta');
  const city = Object.values(s.cities).find((c) => c.faction === hg);
  assert.ok(city, 'the Home Guard holds a base on Vekta');
  city.faction = hel;
  const events = [{ type: 'cityCaptured', city: city.id, name: city.name, faction: hel, from: hg, tile: city.tile }];
  noteWarEvents(s, rs, events);
  const risen = events.filter((e) => e.type === 'partisansRise');
  assert.equal(risen.length, 2);
  for (const e of risen) {
    assert.equal(s.units[e.unit].type, 'home_guard_militia');
    assert.equal(s.units[e.unit].faction, hg);
    assert.ok(distance(s.map, e.tile, city.tile) <= 2);
  }
  // Losing an ISA base raises nobody.
  const isa = fid(s, 'isa');
  const other = Object.values(s.cities).find((c) => c.faction === isa);
  if (other) {
    const ev2 = [{ type: 'cityCaptured', city: other.id, faction: hel, from: isa, tile: other.tile }];
    noteWarEvents(s, rs, ev2);
    assert.equal(ev2.filter((e) => e.type === 'partisansRise').length, 0);
  }
});

test('the ISA Fleet sweeps a 5 hex circle once a turn; others cannot sweep', () => {
  const s = game();
  const fleet = fid(s, 'isa_fleet');
  const isa = fid(s, 'isa');
  switchTo(s, 'halcyon');
  updateVisibility(s, rs, fleet);
  const dark = [...s.map.terrain.keys()].find((t) => land(s, t) && s.fog[fleet][t] !== VISIBLE);
  assert.ok(dark !== undefined);
  seat(s, fleet);
  const r = applyCommand(s, { type: 'reconSweep', faction: fleet, tile: dark, world: 'halcyon' }, rs);
  assert.ok(r.ok, r.error?.message);
  assert.equal(r.state.fog[fleet][dark], VISIBLE);
  assert.equal(r.events.find((e) => e.type === 'reconSweep').radius, 5);
  const again = applyCommand(r.state, { type: 'reconSweep', faction: fleet, tile: dark, world: 'halcyon' }, rs);
  assert.equal(again.error.code, 'sweptAlready');
  seat(s, isa);
  assert.equal(applyCommand(s, { type: 'reconSweep', faction: isa, tile: dark, world: 'halcyon' }, rs).error.code, 'noSweep');
});

test('a Shadow Marshal team wrecks an enemy work next to it; ordinary troops cannot', () => {
  const s = game();
  const fleet = fid(s, 'isa_fleet');
  const hel = fid(s, 'helghast');
  switchTo(s, 'vekta');
  const nbs = neighbourCache(s.map);
  const t = [...s.map.terrain.keys()].find((x) => empty(s, x) && s.owner[x] === null && nbs[x].some((j) => j >= 0 && empty(s, j) && s.owner[j] === null));
  const w = nbs[t].find((j) => j >= 0 && empty(s, j) && s.owner[j] === null);
  s.map.works = { ...(s.map.works ?? {}), [w]: { faction: hel, fired: 0 } };
  s.map.improvement[w] = s.map.improvementIds.indexOf('trench');
  const team = createUnit(s, rs, 'shadow_marshals', fleet, t);
  team.moves = 2;
  seat(s, fleet);
  const r = applyCommand(s, { type: 'sabotage', faction: fleet, unit: team.id, tile: w, world: 'vekta' }, rs);
  assert.ok(r.ok, r.error?.message);
  assert.equal(r.state.map.improvement[w], -1);
  assert.equal(r.state.map.works?.[w], undefined);
  assert.equal(r.state.units[team.id].moves, 0);
  const rifle = createUnit(s, rs, 'rifle_squad', fleet, t);
  rifle.moves = 1;
  assert.equal(applyCommand(s, { type: 'sabotage', faction: fleet, unit: rifle.id, tile: w, world: 'vekta' }, rs).error.code, 'notSaboteur');
});

test('arms paid in petrusite cost half the credits, and need petrusite', () => {
  const s = game();
  const unit = Object.keys(rs.units).find((u) => (rs.units[u].tags ?? []).some((x) => (rs.factions.stahl.sellsArms ?? []).includes(x)) && !rs.units[u].unique && (rs.units[u].requires?.side ?? 1) === 1);
  assert.ok(unit);
  for (const f of s.factions) if (rs.units[unit].requires?.tech) f.research.known.push(rs.units[unit].requires.tech);
  const full = armsPrice(s, rs, unit);
  assert.equal(armsPrice(s, rs, unit, 'petrusite'), Math.round(full / 2));
  const hel = fid(s, 'helghast');
  const stahl = fid(s, 'stahl');
  seat(s, hel);
  switchTo(s, 'helghan');
  const city = Object.values(s.cities).find((c) => c.faction === hel);
  s.factions.find((f) => f.id === hel).stocks.gold = 5000;
  // No petrusite works anywhere: the petrusite payment is refused.
  s.map.improvement.fill(-1);
  // (and none under a city centre, which counts as improved since December 2026).
  s.map.resource = s.map.resource.slice();
  for (const c of Object.values(s.cities)) s.map.resource[c.tile] = -1;
  const r = applyCommand(s, { type: 'buyArms', faction: hel, seller: stahl, unit, city: city.id, pay: 'petrusite', world: 'helghan' }, rs);
  assert.equal(r.error?.code, 'needsResource');
});
