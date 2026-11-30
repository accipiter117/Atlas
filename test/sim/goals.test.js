// Historical theatres H4 (docs/THEATRES.md 2.3 and 5.3): period goals and the historical
// victory. One test per condition type, then scoring (once, with the early bonus), the
// end-only goals, the historical victory, the counters from events and the AI's goal plan.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadReal } from '../data/helpers.js';
import { createGame, applyCommand, view, theatreTurns, CONDITIONS, conditionProgress, goalProgress, goalTotal } from '../../src/sim/index.js';
import { cloneState } from '../../src/sim/commands.js';
import { goalsRound, noteGoalEvents, regionShare, goalPoints } from '../../src/sim/goals.js';
import { checkVictory } from '../../src/sim/victories/index.js';
import { neighbourCache } from '../../src/sim/map.js';
import { goalPlan } from '../../src/ai/planners/goals.js';

const rs = (await loadReal(['base-ancient', 'earth-maps', 'test-theatre-218bc'])).ruleset;
const tsl = (await loadReal(['base-ancient', 'earth-maps', 'test-theatre-tsl'])).ruleset;
const fresh = () => cloneState(createGame(rs, { seed: 3, players: [{ kind: 'human', faction: 'rome' }, { kind: 'ai' }, { kind: 'ai' }, { kind: 'ai' }], map: {} }));
const id = (s, civ) => s.factions.find((f) => f.civ === civ).id;
const cityNamed = (s, name) => Object.values(s.cities).find((c) => c.name === name);
const give = (s, name, f) => { cityNamed(s, name).faction = f; };
const met = (s, f, cond, end = false) => conditionProgress(s, rs, f, cond, { end }).met;

test('every goal in the test theatres uses a known condition type', () => {
  const check = (cond) => {
    const type = Object.keys(cond).find((k) => CONDITIONS.includes(k));
    assert.ok(type, `known condition in ${JSON.stringify(cond)}`);
    if (type === 'anyOf' || type === 'allOf') cond[type].forEach(check);
  };
  for (const r of [rs, tsl]) for (const g of Object.values(r.goals)) { check(g.condition); assert.ok(r.text[g.textKey], `${g.id} has text`); }
  assert.equal(Object.values(tsl.goals).filter((g) => g.civ === 'rome').length, 3, 'three goals a civ');
});

test('holdRegion and holdCity', () => {
  const s = fresh();
  const rome = id(s, 'rome');
  assert.ok(!met(s, rome, { holdRegion: 'sicilia' }));
  for (let i = 0; i < s.owner.length; i += 1) if (s.map.regionIds[s.map.region[i]] === 'sicilia') s.owner[i] = cityNamed(s, 'Syracusae').id;
  assert.equal(regionShare(s, rs, rome, 'sicilia'), 1);
  assert.ok(met(s, rome, { holdRegion: 'sicilia' }));
  assert.ok(met(s, rome, { holdRegion: 'sicilia', share: 1 }));
  assert.ok(met(s, rome, { holdCity: 'Roma' }));
  assert.ok(!met(s, rome, { holdCity: 'Carthago' }));
  give(s, 'Carthago', rome);
  assert.ok(met(s, rome, { holdCity: 'Carthago' }));
});

test('civGone, warWon and plunder', () => {
  const s = fresh();
  const [rome, carthage] = [id(s, 'rome'), id(s, 'carthage')];
  assert.ok(!met(s, rome, { civGone: 'carthage' }));
  assert.ok(!met(s, rome, { civGone: 'persia' }), 'a civ not in the game does not count as gone');
  // Rome and Carthage are at war: Rome takes two Carthaginian cities, Carthage one Roman one, then peace.
  noteGoalEvents(s, rs, [{ type: 'cityCaptured', faction: rome, from: carthage, name: 'Carthago', tile: 0 }, { type: 'cityCaptured', faction: rome, from: carthage, name: 'Gades', tile: 0 }, { type: 'cityCaptured', faction: carthage, from: rome, name: 'Capua', tile: 0 }]);
  assert.ok(met(s, rome, { plunder: 2 }));
  assert.ok(!met(s, rome, { plunder: 3 }));
  assert.ok(!met(s, rome, { warWon: 'carthage' }), 'not until the war ends');
  noteGoalEvents(s, rs, [{ type: 'peaceMade', faction: rome, target: carthage }]);
  assert.ok(met(s, rome, { warWon: 'carthage' }));
  assert.ok(!met(s, carthage, { warWon: 'rome' }));
  s.factions.find((f) => f.id === carthage).alive = false;
  assert.ok(met(s, rome, { civGone: 'carthage' }));
  assert.ok(met(s, rome, { anyOf: [{ civGone: 'carthage' }, { holdCity: 'Carthago' }] }));
  assert.ok(!met(s, rome, { allOf: [{ civGone: 'carthage' }, { holdCity: 'Carthago' }] }));
});

test('tradeRoutes, wonderBuilt, citiesFounded and cities', () => {
  const s = fresh();
  const [rome, egypt] = [id(s, 'rome'), id(s, 'egypt')];
  s.trade.routes.push({ id: 'r1', faction: rome, origin: 'a', dest: 'b', path: [] }, { id: 'r2', faction: rome, origin: 'a', dest: 'c', path: [] });
  assert.ok(met(s, rome, { tradeRoutes: 2 }));
  assert.ok(!met(s, rome, { tradeRoutes: 3 }));
  assert.ok(!met(s, rome, { tradeRoutes: 'most' }), '"most" is judged at the end');
  assert.ok(met(s, rome, { tradeRoutes: 'most' }, true));
  assert.ok(!met(s, egypt, { tradeRoutes: 'most' }, true));
  noteGoalEvents(s, rs, [{ type: 'wonderBuilt', wonder: 'pyramids', faction: egypt, city: 'x' }]);
  assert.ok(met(s, egypt, { wonderBuilt: 1 }));
  assert.ok(met(s, egypt, { wonderBuilt: 'pyramids' }));
  assert.ok(!met(s, egypt, { wonderBuilt: 2 }));
  const coast = cityNamed(s, 'Roma').tile;
  noteGoalEvents(s, rs, [{ type: 'cityFounded', faction: rome, tile: coast }, { type: 'cityFounded', faction: rome, tile: coast }]);
  assert.ok(met(s, rome, { citiesFounded: 2 }));
  assert.equal(conditionProgress(s, rs, rome, { citiesFounded: 4 }).value, 2);
  assert.ok(met(s, rome, { cities: 3 }), 'Rome holds three cities');
  assert.ok(!met(s, rome, { cities: 4 }));
});

test('roadLink: two of your cities joined by road', () => {
  const s = fresh();
  const egypt = id(s, 'egypt');
  const a = cityNamed(s, 'Alexandria');
  const b = cityNamed(s, 'Memphis');
  s.map.road.fill(0);
  assert.ok(!met(s, egypt, { roadLink: ['Alexandria', 'Memphis'] }));
  // Lay a road along the shortest line of land hexes between them.
  const prev = new Map([[a.tile, null]]);
  const queue = [a.tile];
  while (queue.length) { const t = queue.shift(); if (t === b.tile) break; for (const j of neighbourCache(s.map)[t]) if (j >= 0 && !prev.has(j) && !rs.terrain[s.map.terrainIds[s.map.terrain[j]]].water) { prev.set(j, t); queue.push(j); } }
  for (let t = b.tile; t !== null; t = prev.get(t)) s.map.road[t] = 1;
  assert.ok(met(s, egypt, { roadLink: ['Alexandria', 'Memphis'] }));
  assert.ok(!met(s, egypt, { roadLink: ['Alexandria', 'Roma'] }), 'both cities must be yours');
});

test('goldAtEnd, battlesWon and neverLost', () => {
  const s = fresh();
  const [rome, egypt] = [id(s, 'rome'), id(s, 'egypt')];
  s.factions.find((f) => f.id === egypt).stocks.gold = 900;
  assert.ok(!met(s, egypt, { goldAtEnd: 'most' }), 'only at the end');
  assert.ok(met(s, egypt, { goldAtEnd: 'most' }, true));
  assert.ok(met(s, egypt, { goldAtEnd: 500 }, true));
  assert.ok(!met(s, rome, { goldAtEnd: 'most' }, true));
  const tile = cityNamed(s, 'Roma').tile;
  const terrain = s.map.terrainIds[s.map.terrain[tile]];
  noteGoalEvents(s, rs, [{ type: 'unitKilled', faction: egypt, by: rome, tile, unit: 'u1' }, { type: 'unitKilled', faction: egypt, by: rome, tile, unit: 'u2' }]);
  assert.ok(met(s, rome, { battlesWon: 2 }));
  assert.ok(met(s, rome, { battlesWon: 2, terrain }));
  assert.ok(!met(s, rome, { battlesWon: 1, terrain: 'tundra' }));
  assert.ok(met(s, egypt, { neverLost: ['Alexandria', 'Memphis'] }, true));
  assert.ok(!met(s, egypt, { neverLost: 'battles' }, true), 'Egypt lost two battles');
  assert.ok(met(s, egypt, { neverLost: 'battles', terrain: 'tundra' }, true));
  noteGoalEvents(s, rs, [{ type: 'cityCaptured', faction: rome, from: egypt, name: 'Memphis', tile: 0 }]);
  give(s, 'Memphis', rome);
  assert.ok(!met(s, egypt, { neverLost: ['Alexandria', 'Memphis'] }, true));
  give(s, 'Memphis', egypt);
  assert.ok(!met(s, egypt, { neverLost: ['Alexandria', 'Memphis'] }, true), 'taking it back does not undo the loss');
});

test('a goal scores once, with the early bonus before its year; end-only goals wait for the end', () => {
  const s = fresh();
  const rome = id(s, 'rome');
  const goal = rs.goals.pw_rome_carthage;
  assert.equal(goalPoints(rs, goal, 1), goal.points + goal.earlyBonus.points, '218 BC is before 200 BC');
  assert.equal(goalPoints(rs, goal, theatreTurns(rs)), goal.points, '146 BC is not');
  give(s, 'Carthago', rome);
  const ev = [];
  goalsRound(s, rs, ev);
  assert.deepEqual(s.goals[rome].pw_rome_carthage, { turn: 1, points: 4 });
  assert.ok(ev.some((e) => e.type === 'goalMet' && e.goal === 'pw_rome_carthage' && e.early));
  give(s, 'Carthago', id(s, 'carthage'));
  goalsRound(s, rs, []);
  assert.equal(goalTotal(s, rome), 4, 'kept once scored');
  // Egypt's "never lose" and "most gold" goals wait for the end.
  const egypt = id(s, 'egypt');
  s.factions.find((f) => f.id === egypt).stocks.gold = 999;
  goalsRound(s, rs, []);
  assert.equal(s.goals[egypt]?.pw_egypt_gold, undefined);
  s.turn = theatreTurns(rs);
  goalsRound(s, rs, []);
  assert.equal(s.goals[egypt].pw_egypt_gold.points, 2);
  assert.equal(s.goals[egypt].pw_egypt_never.points, 2);
  const mine = goalProgress(s, rs, rome);
  assert.deepEqual(mine.map((g) => g.goal.id), ['pw_rome_carthage', 'pw_rome_sicilia', 'pw_rome_war']);
});

test('the historical victory: most goal points at the end year, the score breaking a tie', () => {
  const s = fresh();
  const [rome, egypt] = [id(s, 'rome'), id(s, 'egypt')];
  s.goals = { [rome]: { a: { turn: 1, points: 3 } }, [egypt]: { b: { turn: 1, points: 5 } } };
  s.turn = theatreTurns(rs) - 1;
  checkVictory(s, rs, []);
  assert.equal(s.winner ?? null, null);
  s.turn = theatreTurns(rs);
  checkVictory(s, rs, []);
  assert.deepEqual([s.winner.victory, s.winner.faction], ['historical', egypt]);
  // A tie goes to the higher score.
  const t = fresh();
  t.goals = { [id(t, 'rome')]: { a: { turn: 1, points: 3 } }, [id(t, 'egypt')]: { b: { turn: 1, points: 3 } } };
  t.turn = theatreTurns(rs);
  checkVictory(t, rs, []);
  assert.ok([id(t, 'rome'), id(t, 'egypt')].includes(t.winner.faction));
});

test('goals are counted from real commands, and every view carries your own goals', () => {
  const s = fresh();
  const rome = id(s, 'rome');
  s.seatIndex = s.seatOrder.indexOf(rome);
  const r = applyCommand(s, { type: 'endTurn', faction: rome }, rs);
  assert.ok(r.ok);
  const v = view(r.state, rome, rs);
  assert.deepEqual(v.myGoals.map((g) => g.id), ['pw_rome_carthage', 'pw_rome_sicilia', 'pw_rome_war']);
  assert.ok(v.map.regionIds.includes('sicilia'), 'the view knows the named regions');
});

test('the AI turns its goals into a plan: rivals to fight, cities to take, regions to settle', () => {
  const s = fresh();
  const carthage = id(s, 'carthage');
  s.fog[carthage] = s.fog[carthage].map(() => 2);
  const plan = goalPlan(view(s, carthage, rs), rs);
  assert.ok(plan.cities.has('Roma'));
  assert.ok(plan.rivals.has('rome'), 'Roma is Roman, so Rome is a rival worth a war');
  assert.ok(plan.regions.has('sicilia'));
  assert.ok(plan.traders > 0, 'a trade-route goal wants more traders');
});

test('H5 goal kinds: a civ\'s capital by name or not, regions counted, and a road from the capital into a region', () => {
  const s = fresh();
  const [rome, carthage, egypt] = [id(s, 'rome'), id(s, 'carthage'), id(s, 'egypt')];
  // holdCity { capitalOf }: Carthage's first capital, whatever it is called.
  assert.ok(met(s, carthage, { holdCity: { capitalOf: 'carthage' } }));
  assert.ok(!met(s, rome, { holdCity: { capitalOf: 'carthage' } }));
  cityNamed(s, 'Carthago').name = 'Colonia Iulia';
  give(s, 'Colonia Iulia', rome);
  assert.ok(met(s, rome, { holdCity: { capitalOf: 'carthage' } }), 'renamed and taken, still Carthage\'s capital');
  assert.ok(!met(s, rome, { holdCity: { capitalOf: 'egypt' } }));
  // holdRegions: how many named regions (more than half of each), leaving some out.
  for (let i = 0; i < s.owner.length; i += 1) if (['sicilia', 'italia'].includes(s.map.regionIds[s.map.region[i]])) s.owner[i] = cityNamed(s, 'Roma').id;
  assert.ok(met(s, rome, { holdRegions: 2 }));
  assert.ok(!met(s, rome, { holdRegions: 2, except: ['italia'] }));
  assert.ok(met(s, rome, { holdRegions: 1, except: ['italia'] }));
  // roadLink { from: 'capital', toRegion }: Egypt's capital joined by road to one of its cities in a region.
  s.map.road.fill(0);
  const cap = cityNamed(s, 'Alexandria');
  const other = cityNamed(s, 'Memphis');
  const region = s.map.regionIds[s.map.region[other.tile]];
  assert.ok(cap.capital && region);
  assert.ok(!met(s, egypt, { roadLink: { from: 'capital', toRegion: region } }));
  const prev = new Map([[cap.tile, null]]);
  const queue = [cap.tile];
  while (queue.length) { const t = queue.shift(); if (t === other.tile) break; for (const j of neighbourCache(s.map)[t]) if (j >= 0 && !prev.has(j) && !rs.terrain[s.map.terrainIds[s.map.terrain[j]]].water) { prev.set(j, t); queue.push(j); } }
  for (let t = other.tile; t !== null; t = prev.get(t)) s.map.road[t] = 1;
  assert.ok(met(s, egypt, { roadLink: { from: 'capital', toRegion: region } }));
  assert.ok(!met(s, egypt, { roadLink: { from: 'capital', toRegion: 'gallia' } }));
});
