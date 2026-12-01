// Killzone Extrasolar War K11: worlds with character. The war's own terrain set, its hazards
// (burster plants, vacuum, radiation, blizzards, thin air, sea ice, decks too narrow for
// vehicles), urban defence, the petrusite warhead, the new sites, named regions, and the
// planet recipe of the map generator.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, view, neighbourTiles } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { switchTo } from '../../src/sim/worlds.js';
import { warTurn, captureRound, blizzardNow, terrainAdmits, theatreSight } from '../../src/sim/war.js';
import { finishImprovement, healAmount } from '../../src/sim/unitCommands.js';
import { createUnit, maxMoves, canStand } from '../../src/sim/units.js';
import { warheadsOf } from '../../src/sim/space.js';
import { opinionOf } from '../../src/sim/diplomacy.js';
import { buildPlanetMap } from '../../tools/gen/earth/planet.mjs';

const rs = (await loadReal(['base-ancient', 'killzone-war'])).ruleset;
const setup = { seed: 3, players: [{ kind: 'human', faction: 'isa' }, { kind: 'human', faction: 'helghast' }], map: { preset: 'corinth_front' } };
const base = createGame(rs, setup);
const on = (world) => { const s = cloneState(base); switchTo(s, world); return s; };
const tid = (s, t) => s.map.terrainIds[s.map.terrain[t]];
const free = (s, t) => !Object.values(s.units).some((u) => u.tile === t) && !Object.values(s.cities).some((c) => c.tile === t);
const firstOf = (s, terrain) => s.map.terrain.findIndex((x, t) => s.map.terrainIds[x] === terrain && free(s, t));
const civ = (s, f) => s.factions.find((x) => x.id === f).civ;

const EXPECTED = {
  helghan: ['polar_ice', 'frozen_shore', 'sea_ice', 'iceberg_sea', 'ash_plains', 'rust_desert', 'alien_jungle', 'urban_sprawl', 'industrial_ground'],
  vekta: ['farmland', 'woodland', 'rainforest', 'swamp', 'highland', 'beach', 'city_sprawl', 'polar_ice'],
  halcyon: ['regolith', 'crater', 'ice_field', 'mine_terraces', 'canyon'],
  morrow: ['regolith', 'crater', 'mine_terraces', 'canyon'],
  kerberos: ['asteroid_rock', 'petrusite_seam', 'debris', 'void'],
  bastion: ['hangar_deck', 'corridor', 'reactor_core', 'quarters', 'cargo_hold', 'maintenance_shaft'],
};

test('every world is built from its own ground, each terrain with yields, movement and defence in data', () => {
  for (const [world, ids] of Object.entries(EXPECTED)) {
    const s = on(world);
    const used = new Set(s.map.terrain.map((t) => s.map.terrainIds[t]));
    for (const id of ids) {
      assert.ok(used.has(id), `${world} has ${id}`);
      const t = rs.terrain[id];
      assert.ok(t && t.yields && Number.isInteger(t.moveCost) && Number.isInteger(t.defence ?? 0), id);
      assert.ok(rs.text[t.nameKey] && rs.text[t.descriptionKey], `${id} is named and described`);
      assert.ok(rs.skin.placeholders.terrain[id], `${id} has a Killzone colour`);
    }
    // No ancient grassland or desert is left on a Killzone world.
    for (const old of ['grassland', 'plains', 'desert', 'tundra', 'snow']) assert.equal(used.has(old), false, `${world} has no ${old}`);
  }
  assert.ok(rs.terrain.hull_breach.hazard && rs.terrain.void.impassable && rs.terrain.urban_sprawl.defence === 3);
});

test('hazards: burster plants in the alien jungle, vacuum at a hull breach, radiation on wasteland', () => {
  // A hull breach: 15 every turn, for everyone.
  const st = on('bastion');
  const breach = firstOf(st, 'hull_breach');
  const u = createUnit(st, rs, 'rifle_squad', 'f0', breach);
  warTurn(st, rs, 'f0', [], finishImprovement);
  assert.equal(u.hp, 100 - rs.terrain.hull_breach.hazard.damage);
  // The Kaznan jungle: burster plants go off some turns, not every turn, and the Helghast are not spared.
  const hg = on('helghan');
  const jungle = firstOf(hg, 'alien_jungle');
  const h = createUnit(hg, rs, 'assault_trooper', 'f1', jungle);
  let hits = 0;
  for (let k = 0; k < 20; k += 1) {
    const before = h.hp;
    h.hp = 100;
    warTurn(hg, rs, 'f1', [], finishImprovement);
    if (h.hp < 100) hits += 1;
    if (before <= 0) break;
  }
  assert.ok(hits > 0 && hits < 20, `burster plants went off ${hits} times in 20`);
  // Irradiated wasteland burns everyone standing on it.
  assert.equal(rs.terrain.irradiated_wasteland.hazard.damage, 10);
});

test('sea ice keeps ships off; station decks keep vehicles off, the hangar takes them', () => {
  assert.equal(terrainAdmits(rs, rs.terrain.sea_ice, 'rifle_squad', true), false);
  assert.equal(terrainAdmits(rs, rs.terrain.iceberg_sea, 'rifle_squad', true), true);
  const vehicle = Object.keys(rs.units).find((id) => (rs.units[id].tags ?? []).includes('vehicle') && rs.units[id].domain !== 'space');
  assert.ok(vehicle, 'the war has vehicles');
  const st = on('bastion');
  assert.equal(canStand(st, rs, vehicle, 'f0', firstOf(st, 'corridor')), false);
  assert.equal(canStand(st, rs, vehicle, 'f0', firstOf(st, 'hangar_deck')), true);
  assert.equal(canStand(st, rs, 'rifle_squad', 'f0', firstOf(st, 'corridor')), true);
  assert.equal(rs.worlds.bastion.theatre.noVehicles, undefined, 'the station itself no longer bars them');
});

test('blizzards: on the polar ice some turns only, shorter sight, fewer moves, frostbite', () => {
  const s = on('helghan');
  let turn = 1;
  while (!blizzardNow({ ...s, turn }, rs, 'helghan')) turn += 1;
  s.turn = turn;
  const ice = firstOf(s, 'polar_ice');
  const ash = firstOf(s, 'ash_plains');
  const a = createUnit(s, rs, 'assault_trooper', 'f1', ice);
  const b = createUnit(s, rs, 'assault_trooper', 'f1', ash);
  const bz = rs.worlds.helghan.theatre.blizzard;
  const storm = rs.worlds.helghan.theatre.storm;
  const stormy = (turn + (storm.offset ?? 0)) % storm.every === 0 ? storm.sight : 0;
  assert.equal(theatreSight(s, rs, a), stormy + bz.sight);
  assert.equal(theatreSight(s, rs, b), stormy);
  assert.equal(maxMoves(rs, a, s), Math.max(1, maxMoves(rs, b, s) + bz.moves));
  warTurn(s, rs, 'f1', [], finishImprovement);
  assert.equal(a.hp, 100 - bz.damage);
  assert.equal(b.hp, 100);
  const calm = cloneState(s);
  calm.turn = turn + 1;
  assert.equal(theatreSight(calm, rs, calm.units[a.id]) - (((turn + 1 + (storm.offset ?? 0)) % storm.every === 0) ? storm.sight : 0), 0);
});

test('thin air on Morrow: the ISA fight weaker and heal slower; the Helghast are used to it', () => {
  const s = on('morrow');
  const spot = firstOf(s, 'regolith');
  const isa = createUnit(s, rs, 'rifle_squad', 'f0', spot);
  const hel = createUnit(s, rs, 'assault_trooper', 'f1', firstOf(s, 'crater'));
  const air = rs.worlds.morrow.theatre.thinAir;
  const v = on('vekta');
  const ref = createUnit(v, rs, 'rifle_squad', 'f0', firstOf(v, 'farmland'));
  assert.equal(healAmount(s, rs, isa), Math.max(0, healAmount(v, rs, ref) - air.heal));
  assert.ok(air.immune.includes(civ(s, 'f1')));
  const vh = createUnit(v, rs, 'assault_trooper', 'f1', firstOf(v, 'beach'));
  assert.equal(healAmount(s, rs, hel), healAmount(v, rs, vh));
});

test('the petrusite warhead lays a whole region waste, once, never on its own home world, at a price', () => {
  const s = on('vekta');
  const hel = 'f1';
  s.projects = { [hel]: ['petrusite_warhead'] };
  assert.equal(warheadsOf(s, rs, hel).length, 1);
  // A Helghast cruiser alone in Vekta's orbit.
  for (const [id, f] of Object.entries(s.space.fleets)) if (f.at === 'vekta') delete s.space.fleets[id];
  const fleet = Object.values(s.space.fleets).find((f) => f.faction === hel && f.ships.some((sh) => rs.units[sh.type]?.space?.bombard));
  fleet.at = 'vekta';
  fleet.transit = null;
  s.seatIndex = s.seatOrder.indexOf(hel);
  // Aim at Vekta's capital region.
  const capital = Object.values(s.cities).find((c) => c.capital || c.originalCapital) ?? Object.values(s.cities)[0];
  const region = s.map.region[capital.tile];
  assert.ok(region >= 0, 'the capital is in a named region');
  const popBefore = capital.pop;
  const supportBefore = s.warSupport[1];
  const r = applyCommand(s, { type: 'launchWarhead', faction: hel, fleet: fleet.id, tile: capital.tile }, rs);
  assert.equal(r.ok, true, JSON.stringify(r.error));
  const t = r.state;
  const area = t.map.terrain.map((_, i) => i).filter((i) => t.map.region[i] === region && !rs.terrain[tid(s, i)]?.water && !rs.terrain[tid(s, i)]?.impassable);
  assert.ok(area.length > 5 && area.every((i) => tid(t, i) === 'irradiated_wasteland'), 'the region is wasteland');
  assert.ok(Object.values(t.cities).find((c) => c.id === capital.id).pop < popBefore, 'the base lost people');
  assert.equal(t.warSupport[1], Math.max(0, supportBefore - rs.wonders.petrusite_warhead.warhead.support));
  assert.ok(opinionOf(t, rs, 'f0', hel).reasons.some((x) => x.id === 'usedWarhead'));
  assert.equal(warheadsOf(t, rs, hel).length, 0);
  assert.equal(applyCommand(t, { type: 'launchWarhead', faction: hel, fleet: fleet.id, tile: capital.tile }, rs).error.code, 'noWarhead');
  // Never on the Helghast's own home world.
  const h = on('helghan');
  h.projects = { [hel]: ['petrusite_warhead'] };
  for (const [id, f] of Object.entries(h.space.fleets)) if (f.at === 'helghan' && f.faction !== hel) delete h.space.fleets[id];
  const hf = Object.values(h.space.fleets).find((f) => f.faction === hel && f.ships.some((sh) => rs.units[sh.type]?.space?.bombard));
  hf.at = 'helghan';
  h.seatIndex = h.seatOrder.indexOf(hel);
  assert.equal(applyCommand(h, { type: 'launchWarhead', faction: hel, fleet: hf.id, tile: Object.values(h.cities)[0].tile }, rs).error.code, 'ownHome');
});

test('Helghan: Pyrrhus, the Kaznan Jungle, Providence Bay and the rigs offshore; sites that need not be held', () => {
  const s = on('helghan');
  const names = s.map.regionIds.map((id) => rs.text[`region.${id}.name`]);
  for (const n of ['Pyrrhus', 'Kaznan Jungle', 'Providence Bay', 'Stahl Arms Grounds', 'Tharsis', 'Akmir Rig', 'Nilfrost Rig']) assert.ok(names.includes(n), n);
  const sites = Object.values(s.frontline.sites);
  const rigs = sites.filter((x) => x.site === 'oil_rig');
  assert.equal(rigs.length, 2);
  // Offshore: a platform of solid ground with sea all round it.
  for (const rig of rigs) {
    assert.equal(rs.terrain[tid(s, rig.tile)].water ?? false, false);
    assert.ok(neighbourTiles(s.map, rig.tile).filter((j) => j >= 0).every((j) => rs.terrain[tid(s, j)].water), 'sea all round');
  }
  assert.ok(sites.some((x) => x.site === 'arms_works') && sites.some((x) => x.site === 'industrial_refinery'));
  for (const id of ['oil_rig', 'arms_works', 'industrial_refinery']) assert.equal(rs.sites[id].key, false);
  // With only Helghast armies and bases on Helghan, it is theirs even though no rig is held.
  for (const x of sites) x.owner = null;
  for (const [id, u] of Object.entries(s.units)) if (u.faction === 'f0') delete s.units[id];
  captureRound(s, rs, []);
  assert.equal(s.holders.helghan, 1);
  assert.ok(view(s, 'f1', rs).space.worlds.find((w) => w.id === 'helghan'));
  // The world texts say what each world's ground is like (the briefing and the Reference).
  for (const w of Object.keys(rs.worlds)) assert.ok(rs.text[`world.${w}.terrain`], w);
});

test('the planet recipe: poles to equator, deterministic, with the editor overrides on top', () => {
  const config = JSON.parse(readFileSync(new URL('../../tools/gen/earth/kw_helghan.json', import.meta.url), 'utf8'));
  const overrides = JSON.parse(readFileSync(new URL('../../maps/earth/kw_helghan.overrides.json', import.meta.url), 'utf8'));
  const a = buildPlanetMap(config, overrides).preset;
  const b = buildPlanetMap(config, overrides).preset;
  assert.deepEqual(a.rows, b.rows, 'same input, same map');
  const at = (p, c, r) => p.legend[p.rows[r][c]].terrain;
  // The top and bottom rows are polar (ice or sea ice), the middle rows hold the jungle belt.
  const polar = new Set(['polar_ice', 'frozen_shore', 'sea_ice', 'iceberg_sea', 'mountain']);
  for (const r of [0, a.rows.length - 1]) assert.ok([...a.rows[r]].every((_, c) => polar.has(at(a, c, r))), `row ${r} is polar`);
  const mid = Math.floor(a.rows.length / 2);
  assert.ok([...a.rows[mid]].some((_, c) => at(a, c, mid) === 'alien_jungle'), 'a jungle belt on the equator');
  // The overrides win: Pyrrhus is urban sprawl.
  assert.equal(at(a, 30, 12), 'urban_sprawl');
  // Without them, a different seed, a different world.
  const c = buildPlanetMap({ ...config, seed: config.seed + 1 }, {}).preset;
  assert.notDeepEqual(c.rows, a.rows);
});
