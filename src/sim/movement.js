// Movement and pathfinding (section 3.5).
//
// Rules, all read from data:
//   - entering a tile costs its terrain's moveCost, +1 for hills (tuning),
//     plus the feature's extra cost (forest 2 means +1); a road on both ends
//     costs roadCost instead
//   - crossing a river edge uses all remaining movement, unless a road crosses it
//     (a bridge, December 2026: tuning roadsBridgeRivers)
//   - a unit with full movement may always move one tile, however costly
//   - entering a tile next to an enemy combat unit ends movement (zone of
//     control), unless the unit's class has ignoresZoc
//   - one combat unit and one civilian per tile; never into an enemy's tile
//   - land units stay on land, ships on water, nobody enters impassable tiles; with
//     tuning.embark (H6) land units may go to sea on shallow water, which ends their move
// Paths are planned with A* over the tiles the faction has explored, and come
// back as per-turn waypoints so the screen can show "2" where turn 2 ends.

import { knows } from './progression.js';
import { hexDistance } from '../core/hex.js';
import { neighbourCache, tileHex } from './map.js';
import { domainOf, slotOf, unitsAt, isEnemy, unitClass, maxMoves, canEmbark } from './units.js';
import { terrainAdmits } from './war.js';

function terrainAt(state, ruleset, t) {
  return ruleset.terrain[state.map.terrainIds[state.map.terrain[t]]];
}

/** Can this kind of unit ever be on this tile (terrain and domain only)? */
export function passable(state, ruleset, typeId, t, factionId = null) {
  const terrain = terrainAt(state, ruleset, t);
  if (!terrain || terrain.impassable) return false;
  const domain = domainOf(ruleset, typeId);
  // K11: sea ice keeps ships (and embarked armies) off; station decks keep vehicles off.
  if (!terrainAdmits(ruleset, terrain, typeId, domain === 'sea' || terrain.water === true)) return false;
  if (domain === 'sea') return terrain.water === true;
  // H6: land units may go to sea on shallow water once their faction can embark (tuning.embark).
  if (terrain.water !== true || canEmbark(state, ruleset, factionId, t)) return true;
  // D2: builders may take to the coast once their faction knows the tech (tuning.builderEmbark).
  return builderAtSea(state, ruleset, typeId, t, factionId);
}

/** D2: may this builder go onto this water tile (tuning.builderEmbark: { tech, waters })? */
function builderAtSea(state, ruleset, typeId, t, factionId) {
  const b = ruleset.tuning?.builderEmbark;
  if (!b || !factionId || !(ruleset.units[typeId]?.tags ?? []).includes('worker')) return false;
  if (!(b.waters ?? ['coast']).includes(state.map.terrainIds[state.map.terrain[t]])) return false;
  return knows(state, factionId, b.tech);
}

/** Movement points to enter tile `to` from neighbouring tile `from`, and whether it crosses a river. */
export function enterCost(state, ruleset, from, to) {
  const map = state.map;
  const tun = ruleset.tuning?.movement ?? {};
  const terrain = terrainAt(state, ruleset, to);
  const d = neighbourCache(map)[from].indexOf(to);
  const river = d >= 0 && (map.river[from] & (1 << d)) !== 0;
  if (map.road && map.road[from] && map.road[to] && (!river || (tun.roadsBridgeRivers ?? true))) return { cost: tun.roadCost ?? 0.5, river: false };
  let cost = terrain.moveCost ?? 1;
  if (map.hills[to]) cost += tun.hillsExtraCost ?? 1;
  const f = map.feature[to] >= 0 ? ruleset.features[map.featureIds[map.feature[to]]] : null;
  if (f?.moveCost > 1) cost += f.moveCost - 1;
  return { cost, river };
}

const NONE = Object.freeze([]);

/**
 * Who stands where, built once per path search (phase 10 speed work): looking
 * a tile up in this beats scanning every unit on the map for every tile the
 * search touches. Only valid while the state is not changed.
 */
export function occupancy(state) {
  const units = new Map();
  for (const u of Object.values(state.units ?? {})) {
    const list = units.get(u.tile);
    if (list) list.push(u); else units.set(u.tile, [u]);
  }
  const cities = new Map();
  for (const c of Object.values(state.cities ?? {})) cities.set(c.tile, c);
  return { units, cities };
}

const unitsOn = (state, t, occ) => (occ ? occ.units.get(t) ?? NONE : unitsAt(state, t));

/** Is tile `t` next to a combat unit hostile to `factionId`? `seen` limits it to units the faction can see. */
export function inEnemyZoc(state, ruleset, factionId, t, seen = null, occ = null) {
  for (const j of neighbourCache(state.map)[t]) {
    if (j < 0 || (seen && !seen(j))) continue;
    for (const u of unitsOn(state, j, occ)) {
      if (isEnemy(state, factionId, u.faction) && slotOf(ruleset, u.type) !== 'civilian') return true;
    }
  }
  return false;
}

/**
 * One step: from `from` with `moves` left (of `full`), into neighbour `to`.
 * Returns the moves left afterwards, or null if the step is not possible now
 * (not enough movement and not at full movement).
 */
export function stepMoves(state, ruleset, unit, from, to, moves, full, seen = null, occ = null) {
  // H6: going to sea, or coming ashore, takes the rest of the turn (finding and loading boats).
  if (domainOf(ruleset, unit.type) === 'land' && Boolean(terrainAt(state, ruleset, from)?.water) !== Boolean(terrainAt(state, ruleset, to)?.water)) {
    return moves > 0 ? 0 : null;
  }
  const { cost, river } = enterCost(state, ruleset, from, to);
  const endsByRiver = river && (ruleset.tuning?.movement?.riverCrossingEndsMove ?? true);
  if (moves <= 0) return null;
  if (!endsByRiver && moves < cost && moves < full) return null;
  let left = endsByRiver ? 0 : Math.max(0, moves - cost);
  if (!unitClass(ruleset, unit).ignoresZoc && inEnemyZoc(state, ruleset, unit.faction, to, seen, occ)) left = 0;
  return left;
}

/** May the unit end a turn (or its move) on tile t? Own units of the other slot are fine. */
function foreignCity(state, unit, t, occ = null) {
  if (occ) { const c = occ.cities.get(t); return Boolean(c && c.faction !== unit.faction); }
  for (const c of Object.values(state.cities ?? {})) if (c.tile === t && c.faction !== unit.faction) return true;
  return false;
}

export function canStop(state, ruleset, unit, t, seen = null, occ = null) {
  if (foreignCity(state, unit, t, occ)) return false;
  const slot = slotOf(ruleset, unit.type);
  for (const u of unitsOn(state, t, occ)) {
    if (u.id === unit.id) continue;
    if (seen && !seen(t)) continue;
    if (u.faction !== unit.faction || slotOf(ruleset, u.type) === slot) return false;
  }
  return true;
}

/** May the unit pass through tile t (no enemy unit it knows about)? */
function canPass(state, unit, t, seen, occ = null) {
  // Another faction's city cannot be walked into or through (attacking takes it).
  if (foreignCity(state, unit, t, occ)) return false;
  if (seen && !seen(t)) return true;
  for (const u of unitsOn(state, t, occ)) if (u.faction !== unit.faction) return false;
  return true;
}

class Heap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(item) {
    const a = this.items;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (Heap.less(a[p], a[i])) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && Heap.less(a[l], a[m])) m = l;
        if (r < a.length && Heap.less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
  static less(x, y) {
    return x.f < y.f || (x.f === y.f && x.tile < y.tile);
  }
}

/**
 * Plan a path for a unit to `target`.
 * `known(t)` says whether the faction has explored tile t; `seen(t)` whether it can see it now.
 * `fogOpen` (playtest refinement, Nov 2026): the path may cross unexplored tiles and end on one.
 * An unexplored tile is planned as open ground for the unit (land for armies, water for ships)
 * costing 1 move, and nothing about it is read from the map, so the plan gives nothing away;
 * the walk finds out what is really there (advanceUnit).
 * Returns null if there is no way, else { tiles, turns, ends } where turns[k] is the turn
 * (0 = this one) on which tiles[k] is reached and ends lists the tiles where a turn ends.
 */
export function findPath(state, ruleset, unit, target, { known = null, seen = null, fogOpen = false } = {}) {
  const map = state.map;
  const nbs = neighbourCache(map);
  const full = maxMoves(ruleset, unit, state);
  const start = unit.tile;
  if (target === start || target < 0 || target >= map.width * map.height) return null;
  const hidden = (t) => Boolean(known && !known(t));
  if (hidden(target) && !fogOpen) return null;
  const occ = occupancy(state);
  if (!hidden(target) && (!passable(state, ruleset, unit.type, target, unit.faction) || !canStop(state, ruleset, unit, target, seen, occ) || !canPass(state, unit, target, seen, occ))) return null;
  // A step into or out of unexplored ground: a flat 1 move, as on open ground.
  const fogStep = (moves) => (moves >= 1 || moves >= full ? Math.max(0, moves - 1) : null);
  const step = (from, to, moves) => (hidden(from) || hidden(to) ? (moves > 0 ? fogStep(moves) : null) : stepMoves(state, ruleset, unit, from, to, moves, full, seen, occ));
  const goal = tileHex(map, target);
  const h = (t) => hexDistance(tileHex(map, t), goal) * 0.5 / full;
  const best = new Map();
  const heap = new Heap();
  const first = { tile: start, turn: 0, moves: unit.moves, parent: null };
  first.f = h(start);
  best.set(start, first);
  heap.push(first);
  const better = (a, b) => a.turn < b.turn || (a.turn === b.turn && a.moves > b.moves);
  let found = null;
  let expanded = 0;
  while (heap.size && expanded < 20000) {
    const cur = heap.pop();
    if (best.get(cur.tile) !== cur) continue;
    if (cur.tile === target) { found = cur; break; }
    expanded += 1;
    for (const j of nbs[cur.tile]) {
      if (j < 0) continue;
      if (hidden(j)) { if (!fogOpen) continue; } else if (!passable(state, ruleset, unit.type, j, unit.faction) || !canPass(state, unit, j, seen, occ)) continue;
      let turn = cur.turn;
      let moves = cur.moves;
      let left = moves > 0 ? step(cur.tile, j, moves) : null;
      if (left === null) {
        // Wait here for next turn, which needs a tile the unit may stop on.
        if (cur.tile !== start && !hidden(cur.tile) && !canStop(state, ruleset, unit, cur.tile, seen, occ)) continue;
        turn += 1;
        moves = full;
        left = step(cur.tile, j, moves);
        if (left === null) continue;
      }
      const label = { tile: j, turn, moves: left, parent: cur };
      const old = best.get(j);
      if (old && !better(label, old)) continue;
      label.f = turn + (1 - left / full) + h(j);
      best.set(j, label);
      heap.push(label);
    }
  }
  if (!found) return null;
  const chain = [];
  for (let n = found; n; n = n.parent) chain.push(n);
  chain.reverse();
  const tiles = chain.slice(1).map((n) => n.tile);
  const turns = chain.slice(1).map((n) => n.turn);
  const ends = [];
  for (let k = 0; k < chain.length - 1; k += 1) {
    if (chain[k + 1].turn > chain[k].turn && k > 0) ends.push(chain[k].tile);
  }
  ends.push(target);
  return { tiles, turns, ends, arrivesOnTurn: found.turn };
}
