// Tribal villages (December 2026, Civilization VI's goody huts). With the setup's Tribal villages
// option on, villages are scattered over open land at the start (state.villages, keyed by tile),
// away from the starts and from each other. The first unit of a major civ to walk in pops it and
// gets one reward, drawn by weight from tuning.villages.rewards:
//   gold, faith: a gift; tech, civic: a boost to the cheapest open one; unit: a free unit there;
//   pop: a citizen for your nearest city; map: the land around revealed; relic: a great work.
// The dice are the game's own, so a replay pops the same rewards.

import { random, createRng, forkSeed } from '../core/rng.js';
import { distance } from './borders.js';
import { boostResearch } from './greatPeople.js';
import { createUnit, canStand } from './units.js';
import { EXPLORED, UNEXPLORED } from './visibility.js';
import { createWork } from './greatWorks.js';

const tun = (ruleset) => ruleset.tuning?.villages ?? null;

export const villagesOn = (state, ruleset) => state.setup?.villages === 'on' && Boolean(tun(ruleset));

/** Scatter the villages at the start (working copy), from the game's seed. */
export function placeVillages(state, ruleset) {
  if (!villagesOn(state, ruleset) || !state.map) return;
  const t = tun(ruleset);
  const map = state.map;
  const rng = createRng(forkSeed(state.setup?.seed ?? 0, 'villages'));
  const land = [];
  for (let i = 0; i < map.terrain.length; i += 1) {
    const tr = ruleset.terrain[map.terrainIds[map.terrain[i]]];
    if (tr && !tr.water && !tr.impassable && state.owner[i] === null) land.push(i);
  }
  const want = Math.min(t.max ?? 40, Math.floor(land.length / (t.landPer ?? 70)));
  const avoid = [...Object.values(state.units ?? {}).map((u) => u.tile), ...Object.values(state.cities ?? {}).map((c) => c.tile)];
  const placed = [];
  const order = rng.shuffle(land.slice());
  for (const i of order) {
    if (placed.length >= want) break;
    if (avoid.some((a) => distance(map, a, i) < (t.fromStarts ?? 4))) continue;
    if (placed.some((p) => distance(map, p, i) < (t.apart ?? 4))) continue;
    placed.push(i);
  }
  state.villages = Object.fromEntries(placed.sort((a, b) => a - b).map((i) => [i, true]));
}

function pick(state, rewards) {
  const total = rewards.reduce((n, r) => n + (r.weight ?? 1), 0);
  let x = random(state) * total;
  for (const r of rewards) { x -= r.weight ?? 1; if (x < 0) return r; }
  return rewards[rewards.length - 1];
}

/** A unit walks onto a tile (working copy): if a village is there, it pops. */
export function popVillageAt(state, ruleset, unit, tile, events) {
  if (!state.villages?.[tile]) return;
  const f = state.factions.find((x) => x.id === unit.faction);
  if (!f || f.minor || !f.stocks) return;
  delete state.villages[tile];
  const t = tun(ruleset) ?? {};
  const r = pick(state, t.rewards ?? [{ kind: 'gold', amount: 50 }]);
  const out = { type: 'villagePopped', faction: unit.faction, tile, kind: r.kind, amount: r.amount ?? null };
  if (r.kind === 'gold') f.stocks.gold += r.amount ?? 50;
  else if (r.kind === 'faith') f.stocks.faith = (f.stocks.faith ?? 0) + (r.amount ?? 30);
  else if (r.kind === 'tech' || r.kind === 'civic') boostResearch(state, ruleset, unit.faction, r.kind === 'tech' ? 'techs' : 'civics', r.amount ?? 1);
  else if (r.kind === 'unit') {
    const type = ruleset.units[r.unit] ? r.unit : 'scout';
    const spot = canStand(state, ruleset, type, unit.faction, tile) ? tile : null;
    if (spot !== null) { const u = createUnit(state, ruleset, type, unit.faction, spot); out.unit = u.id; out.unitType = type; } else f.stocks.gold += 40;
  } else if (r.kind === 'pop') {
    const mine = Object.values(state.cities ?? {}).filter((c) => c.faction === unit.faction).sort((a, b) => distance(state.map, a.tile, tile) - distance(state.map, b.tile, tile) || (a.id < b.id ? -1 : 1));
    if (mine[0]) { mine[0].pop += r.amount ?? 1; out.city = mine[0].id; events.push({ type: 'popChanged', city: mine[0].id, faction: unit.faction, pop: mine[0].pop }); } else f.stocks.gold += 40;
  } else if (r.kind === 'relic') {
    if (ruleset.tuning?.greatWorks) createWork(state, ruleset, unit.faction, 'relic', 'village', null, events); else f.stocks.faith = (f.stocks.faith ?? 0) + 40;
  } else if (r.kind === 'map') {
    const fog = state.fog?.[unit.faction];
    if (fog) for (let i = 0; i < fog.length; i += 1) if (fog[i] === UNEXPLORED && distance(state.map, tile, i) <= (r.radius ?? 6)) fog[i] = EXPLORED;
  }
  events.push(out);
}
