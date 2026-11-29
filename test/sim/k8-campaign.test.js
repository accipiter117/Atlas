// K8, a campaign you can follow: new ships join your biggest fleet in that orbit, and the star
// map's view names every base and counts your own troops on each world.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { switchTo } from '../../src/sim/worlds.js';
import { spawnShip, spaceView } from '../../src/sim/space.js';
import { sideOf } from '../../src/sim/frontline.js';
import { homeWorldOf } from '../../src/ui/hud/warInfo.js';

const rs = (await loadReal(['base-ancient', 'killzone', 'killzone-war'])).ruleset;
const CIVS = ['isa', 'home_guard', 'isa_fleet', 'helghast', 'stahl', 'helghast_navy'];
const game = () => cloneState(createGame(rs, { seed: 4, players: CIVS.map((c) => ({ kind: c === 'helghast' ? 'human' : 'ai', faction: c })), map: { preset: 'kw_vekta' } }));
const fid = (s, civ) => s.factions.find((f) => f.civ === civ).id;

test('a new ship joins the biggest of your fleets in that orbit', () => {
  const s = game();
  const navy = fid(s, 'helghast_navy');
  switchTo(s, 'helghan');
  const big = Object.values(s.space.fleets).find((f) => f.faction === navy && f.at === 'helghan');
  // A second, smaller fleet of the Navy's in the same orbit.
  const small = { id: 'fl_small', faction: navy, at: 'helghan', ships: [{ id: 's_x', type: 'helghast_destroyer', hp: 100 }], cargo: [], transit: null, moved: false, struck: [], blockade: false };
  s.space.fleets[small.id] = small;
  const yards = Object.values(s.cities).find((c) => c.faction === navy);
  const before = big.ships.length;
  const ev = spawnShip(s, rs, yards, 'helghast_destroyer');
  assert.equal(ev.fleet, big.id);
  assert.equal(big.ships.length, before + 1);
  assert.equal(small.ships.length, 1);
  assert.equal(ev.world, 'helghan');
});

test('the star map view names every base and counts your troops', () => {
  const s = game();
  const hel = fid(s, 'helghast');
  const sp = spaceView(s, rs, hel, sideOf);
  const helghan = sp.worlds.find((w) => w.id === 'helghan');
  assert.deepEqual(helghan.baseList.map((b) => b.name).sort(), ['Orlock Yards', 'Pyrrhus', 'Stahl Foundry']);
  assert.ok(helghan.baseList.find((b) => b.name === 'Pyrrhus').faction === hel);
  assert.ok(helghan.myArmies >= 1, 'the Army starts with troops on Helghan');
  assert.equal(sp.worlds.find((w) => w.id === 'vekta').myArmies, 0);
  assert.equal(sp.worlds.reduce((n, w) => n + w.baseList.length, 0), 10);
  // The game opens on the world with your capital.
  assert.equal(homeWorldOf(s, hel), 'helghan');
  assert.equal(homeWorldOf(s, fid(s, 'isa')), 'vekta');
});
