// City plans (Districts D7, docs/DISTRICTS.md 7.3): each computer city keeps a plan of which tile
// it wants for each district it may ever build, so districts are placed to help each other
// rather than each on whatever tile looks best on the day.
//
// A district's score on a tile is its own adjacency (counting the districts already planned
// round it as if built), plus what it adds to the planned and built districts next to it, minus
// a little for the yields the tile gives up, each yield weighted by the AI's current path. The
// districts with the fewest possible tiles are planned first (a Harbour needs coast, an Aqueduct a
// water source next to the centre), so the flexible ones fit round them. Tiles are reserved once
// planned. The plan is worked out from the state each time (it costs little), so it always
// follows the city's current borders and never needs saving.

import { districtTiles, districtsOf, districtDef, districtVersionOf, placementProblem, districtAdjacency, tileYields, neighbourCache } from '../sim/index.js';

const sum = (total, weight) => Object.entries(total).reduce((a, [y, n]) => a + n * weight(y), 0);

/**
 * The plan for one city: Map(district id -> { tile, own, gain, parts }) for every district it has
 * not placed yet and has room for. weight(yield) is the AI's weight for a yield.
 * opts.lostYield: how much a point of the tile's own yield counts against it (default 0.15);
 * opts.speculative: how much bonuses from planned, unbuilt neighbours count (default 0.5).
 */
export function planCity(world, ruleset, city, weight = () => 1, { lostYield = 0.15, speculative = 0.5 } = {}) {
  const real = districtTiles(world);
  const dmap = new Map(real);
  const placed = new Set(districtsOf(city).map((d) => districtDef(ruleset, d.id)?.replaces ?? d.id));
  const civ = world.factions?.find((f) => f.id === city.faction)?.civ;
  const ids = [];
  for (const [id, def] of Object.entries(ruleset.districts ?? {})) {
    if (def.kind === 'centre' || def.inactive || def.replaces || placed.has(id)) continue;
    const v = districtVersionOf(world, ruleset, city.faction, id);
    const vdef = districtDef(ruleset, v);
    if (vdef?.requires?.faction && vdef.requires.faction !== civ) continue;
    if (vdef?.onePerEmpire && Object.values(world.cities ?? {}).some((c) => c.faction === city.faction && districtsOf(c).some((d) => d.id === v))) continue;
    const tiles = [];
    for (let t = 0; t < (world.owner?.length ?? 0); t += 1) if (world.owner[t] === city.id && !placementProblem(world, ruleset, city, v, t)) tiles.push(t);
    if (tiles.length) ids.push({ id, v, tiles });
  }
  // Most constrained first; then the district whose main yield the AI wants most.
  const mainWeight = (v) => weight(districtDef(ruleset, v)?.adjacency?.[0]?.yield ?? 'production');
  ids.sort((a, b) => a.tiles.length - b.tiles.length || mainWeight(b.v) - mainWeight(a.v) || a.id.localeCompare(b.id));
  const plan = new Map();
  for (const { id, v, tiles } of ids) {
    let best = null;
    for (const t of tiles) {
      if (dmap.has(t)) continue;
      // What it earns from what is already there is certain; what planned neighbours would add
      // (to it and from it) may never come, so it counts at a discount (speculative).
      const adj = districtAdjacency(world, ruleset, city, v, t, real);
      const own = sum(adj.total, weight);
      const withPlans = sum(districtAdjacency(world, ruleset, city, v, t, dmap).total, weight);
      // What it adds to its neighbours (planned or built, this city's).
      dmap.set(t, { city, entry: { id: v, tile: t, built: true } });
      let gain = 0;
      for (const j of neighbourCache(world.map)[t]) {
        const d = j >= 0 ? dmap.get(j) : null;
        if (!d || d.city.id !== city.id) continue;
        const before = new Map(dmap);
        before.delete(t);
        gain += sum(districtAdjacency(world, ruleset, city, d.entry.id, j, dmap).total, weight) - sum(districtAdjacency(world, ruleset, city, d.entry.id, j, before).total, weight);
      }
      dmap.delete(t);
      const lost = Object.entries(tileYields(world, ruleset, t)).reduce((a, [y, n]) => a + n * weight(y), 0) * lostYield;
      const score = own + speculative * (withPlans - own + gain) - lost;
      if (!best || score > best.score) best = { tile: t, own, gain, score, parts: adj.parts };
    }
    if (!best) continue;
    dmap.set(best.tile, { city, entry: { id: v, tile: best.tile, built: true } });
    plan.set(v, best);
    if (v !== id) plan.set(id, best);
  }
  return plan;
}

