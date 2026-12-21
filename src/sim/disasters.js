// Natural disasters (December 2026 depth pass, docs/DEPTH.md section 7; Civilization VI: Gathering
// Storm). Only with the setup's Disasters option on, as the phase 16 disaster events are.
//
// Each round, each kind in tuning.disasters may strike (its chance, rolled on the game's dice):
//   flood:   a river valley floods (a floodplain hex and the floodplains next to it). Improvements
//            there may be washed away and the city that owns the land may lose a citizen, but the
//            silt leaves each hex a little more fertile (+1 food, up to maxFertility).
//   drought: a city away from fresh water has a hard season (less food for some turns).
//   volcano (December 2026): some mountains are volcanoes (map.volcanoes, chosen once from the
//            game's seed). One erupts: units next to it are hurt, improvements may be buried and
//            a city may lose a citizen, but the ash leaves the land around it more fertile.
//   storm (December 2026): a storm forms (a dust storm over desert, a blizzard over tundra and
//            snow, a hurricane at sea) and drifts a hex or two a round for a few rounds. Units in
//            and next to it are hurt (ships at sea worst) and improvements may be torn up.
// Nothing here is a choice: the dice decide, and the news reports it.

import { random, createRng, forkSeed } from '../core/rng.js';
import { neighbourCache } from './map.js';
import { hasFreshWater } from './housing.js';

const terrainOf = (state, ruleset, i) => state.map.terrainIds[state.map.terrain[i]];

/** The volcanoes on the map (some mountains), chosen once from the game's seed. */
export function volcanoesOf(state, ruleset) {
  const t = tun(ruleset)?.volcano;
  if (!t || !state.map) return [];
  if (!state.map.volcanoes) {
    const rng = createRng(forkSeed(state.setup?.seed ?? 0, 'volcanoes'));
    const mountains = [];
    for (let i = 0; i < state.map.terrain.length; i += 1) if ((t.terrains ?? ['mountain']).includes(terrainOf(state, ruleset, i))) mountains.push(i);
    state.map.volcanoes = mountains.filter(() => rng.next() < (t.share ?? 0.08));
    // December 2026: volcanic natural wonders (Vesuvius) are volcanoes too.
    for (const [tile, id] of Object.entries(state.map.natural ?? {})) if (ruleset.naturalWonders?.[id]?.volcano && !state.map.volcanoes.includes(Number(tile))) state.map.volcanoes.push(Number(tile));
  }
  return state.map.volcanoes;
}

function hurt(state, events, tile, amount, cause) {
  for (const u of Object.values(state.units ?? {})) {
    if (u.tile !== tile) continue;
    u.hp = Math.max(Math.min(u.hp, MIN_HP), u.hp - amount);
    events.push({ type: 'unitHurt', unit: u.id, faction: u.faction, tile, hp: u.hp, cause });
  }
}
const MIN_HP = 10; // a disaster leaves a unit hurt, never dead

function eruption(state, ruleset, events) {
  const t = tun(ruleset).volcano;
  const list = volcanoesOf(state, ruleset);
  if (!list.length) return;
  const map = state.map;
  const centre = list[Math.floor(random(state) * list.length)];
  const around = neighbourCache(map)[centre].filter((j) => j >= 0 && !ruleset.terrain[terrainOf(state, ruleset, j)]?.water);
  map.fertility ??= new Array(map.width * map.height).fill(0);
  const cities = new Set();
  let buried = 0;
  for (const i of around) {
    hurt(state, events, i, t.damage ?? 40, 'volcano');
    map.fertility[i] = Math.min(t.maxFertility ?? 2, map.fertility[i] + 1);
    if (map.improvement?.[i] >= 0 && random(state) < (t.bury ?? 0.4)) { map.improvement[i] = -1; buried += 1; }
    const owner = state.owner?.[i];
    if (owner !== null && owner !== undefined && state.cities[owner]) cities.add(owner);
  }
  for (const id of cities) {
    const c = state.cities[id];
    if (c.pop > 1 && random(state) < (t.popLoss ?? 0.3)) { c.pop -= 1; events.push({ type: 'popChanged', city: id, faction: c.faction, pop: c.pop }); }
  }
  events.push({ type: 'disaster', kind: 'volcano', tile: centre, tiles: around, buried, factions: [...new Set([...cities].map((id) => state.cities[id].faction))], global: true });
}

function stormsRound(state, ruleset, events) {
  const t = tun(ruleset).storm;
  const map = state.map;
  state.storms ??= [];
  // Old storms drift on, strike, and blow out.
  for (const s of state.storms) {
    const nbs = neighbourCache(map)[s.tile].filter((j) => j >= 0);
    if (nbs.length) s.tile = nbs[s.dir % nbs.length];
    const hit = [s.tile, ...neighbourCache(map)[s.tile].filter((j) => j >= 0)];
    const factions = new Set();
    let torn = 0;
    for (const i of hit) {
      const water = ruleset.terrain[terrainOf(state, ruleset, i)]?.water;
      for (const u of Object.values(state.units ?? {})) if (u.tile === i) factions.add(u.faction);
      hurt(state, events, i, water ? t.seaDamage ?? 30 : t.damage ?? 15, s.kind);
      if (!water && map.improvement?.[i] >= 0 && random(state) < (t.tearUp ?? 0.15)) { map.improvement[i] = -1; torn += 1; }
      const owner = state.owner?.[i];
      if (owner !== null && owner !== undefined && state.cities?.[owner]) factions.add(state.cities[owner].faction);
    }
    s.turns -= 1;
    if (factions.size || torn) events.push({ type: 'disaster', kind: s.kind, tile: s.tile, tiles: hit, torn, factions: [...factions], storm: s.id, global: true });
  }
  state.storms = state.storms.filter((s) => s.turns > 0);
  // A new storm forms over open sea, desert, or tundra and snow.
  if (random(state) >= (t.chance ?? 0.05)) return;
  const kinds = t.kinds ?? { hurricane: ['ocean'], dustStorm: ['desert'], blizzard: ['tundra', 'snow'] };
  const spots = [];
  for (let i = 0; i < map.terrain.length; i += 1) {
    const id = terrainOf(state, ruleset, i);
    for (const [kind, terrains] of Object.entries(kinds)) if (terrains.includes(id)) spots.push([i, kind]);
  }
  if (!spots.length) return;
  const [tile, kind] = spots[Math.floor(random(state) * spots.length)];
  state.nextStorm = (state.nextStorm ?? 0) + 1;
  state.storms.push({ id: state.nextStorm, kind, tile, dir: Math.floor(random(state) * 6), turns: t.turns ?? 4 });
  events.push({ type: 'stormFormed', kind, tile, storm: state.nextStorm, global: true });
}

const tun = (ruleset) => ruleset.tuning?.disasters ?? null;

export function disastersRound(state, ruleset, events) {
  if (state.setup?.disasters !== 'on' || !tun(ruleset) || !state.map || !state.cities) return;
  const t = tun(ruleset);
  const map = state.map;
  if (t.flood && random(state) < t.flood.chance) {
    const fp = map.featureIds.indexOf('floodplain');
    const valley = [];
    for (let i = 0; i < map.feature.length && fp >= 0; i += 1) if (map.feature[i] === fp) valley.push(i);
    if (valley.length) {
      const centre = valley[Math.floor(random(state) * valley.length)];
      const hit = [centre, ...neighbourCache(map)[centre].filter((j) => j >= 0 && map.feature[j] === fp)].slice(0, t.flood.hexes ?? 4);
      map.fertility ??= new Array(map.width * map.height).fill(0);
      const cities = new Set();
      let washed = 0;
      for (const i of hit) {
        map.fertility[i] = Math.min(t.flood.maxFertility ?? 2, map.fertility[i] + 1);
        if (map.improvement?.[i] >= 0 && random(state) < (t.flood.washAway ?? 0.5)) { map.improvement[i] = -1; washed += 1; }
        const owner = state.owner?.[i];
        if (owner !== null && owner !== undefined && state.cities[owner]) cities.add(owner);
      }
      for (const id of cities) {
        const c = state.cities[id];
        if (c.pop > 1 && random(state) < (t.flood.popLoss ?? 0.3)) { c.pop -= 1; events.push({ type: 'popChanged', city: id, faction: c.faction, pop: c.pop }); }
      }
      events.push({ type: 'disaster', kind: 'flood', tile: centre, tiles: hit, washed, factions: [...new Set([...cities].map((id) => state.cities[id].faction))], global: true });
    }
  }
  if (t.volcano && random(state) < (t.volcano.chance ?? 0.03)) eruption(state, ruleset, events);
  else if (t.volcano) volcanoesOf(state, ruleset);
  if (t.storm) stormsRound(state, ruleset, events);
  if (t.drought && random(state) < t.drought.chance) {
    const dry = Object.values(state.cities).filter((c) => !hasFreshWater(state, c));
    if (dry.length) {
      const c = dry[Math.floor(random(state) * dry.length)];
      c.timed = [...(c.timed ?? []), { effect: 'yieldBonus', yield: 'food', amount: -(t.drought.food ?? 2), turns: t.drought.turns ?? 8 }];
      events.push({ type: 'disaster', kind: 'drought', city: c.id, name: c.name, factions: [c.faction], global: true });
    }
  }
}
