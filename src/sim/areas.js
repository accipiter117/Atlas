// December 2026 (Matthew): regions in place of Civ VI's continents. Our maps are too small
// for continents, so each map is split into larger named regions (Iberia, Britannia, Anatolia;
// invented names on random maps), and luxuries are tied to regions, so each civ starts with
// its own set of goods rather than the full variety.
//
// On a map: areaIds (region ids), area (per hex, -1 for none), areaResources (per region, the
// resources tied to it). Sea hexes take the region of the land they touch most.
//
// (The code says "area" because "region" already names the smaller provinces of the
// real-world maps, such as Latium; players see both as Region and Province.)

import { neighbourCache } from './map.js';

/** Give a map its regions: [{ id, provinces: [province index], resources: [resource id] }]. */
export function setAreas(map, areas) {
  map.areaIds = areas.map((a) => a.id);
  map.areaFixed = true; // regions from the map's own data, with a real-world resource list
  map.areaResources = areas.map((a) => (a.resources ?? []).slice());
  map.area = new Array(map.terrain.length).fill(-1);
  const byProvince = new Map();
  areas.forEach((a, k) => { for (const p of a.provinces ?? []) if (p >= 0) byProvince.set(p, k); });
  for (let i = 0; i < map.terrain.length; i += 1) {
    const p = map.region?.[i];
    if (p >= 0 && byProvince.has(p)) map.area[i] = byProvince.get(p);
  }
  fillFromNeighbours(map);
}

/** Hexes without a region (the sea, stray land) take the region most of their neighbours have, outwards. */
export function fillFromNeighbours(map) {
  const nbs = neighbourCache(map);
  for (let pass = 0; pass < 60; pass += 1) {
    const next = map.area.slice();
    let changed = false;
    for (let i = 0; i < map.area.length; i += 1) {
      if (map.area[i] >= 0 || map.terrain[i] < 0) continue;
      const count = new Map();
      for (const j of nbs[i]) if (j >= 0 && map.area[j] >= 0) count.set(map.area[j], (count.get(map.area[j]) ?? 0) + 1);
      let best = -1;
      let most = 0;
      for (const [k, n] of count) if (n > most || (n === most && k < best)) { best = k; most = n; }
      if (best >= 0) { next[i] = best; changed = true; }
    }
    map.area = next;
    if (!changed) break;
  }
}

/**
 * Regions for a generated map: each landmass split into regions of about mapgen.areaSize land
 * hexes (grown from seeds spread far apart), named from mapgen.areaNames, and each given
 * mapgen.areaLuxuries luxuries that can grow there, the least-used first so every luxury turns
 * up somewhere and no two neighbours need share. rng: { next(), shuffle() }. isLand(i).
 */
export function generateAreas(map, ruleset, rng, isLand, allowedAt) {
  const g = ruleset.tuning?.mapgen ?? {};
  const target = g.areaSize ?? 150;
  const minSize = g.areaMinSize ?? 12;
  const nbs = neighbourCache(map);
  const N = map.terrain.length;
  const area = new Array(N).fill(-1);
  const mass = new Array(N).fill(-1);
  const masses = [];
  for (let i = 0; i < N; i += 1) {
    if (!isLand(i) || mass[i] >= 0) continue;
    const tiles = [i];
    mass[i] = masses.length;
    for (let q = 0; q < tiles.length; q += 1) for (const j of nbs[tiles[q]]) if (j >= 0 && isLand(j) && mass[j] < 0) { mass[j] = masses.length; tiles.push(j); }
    masses.push(tiles);
  }
  let count = 0;
  for (const tiles of masses) {
    if (tiles.length < minSize) continue;
    const k = Math.max(1, Math.round(tiles.length / target));
    // Seeds spread out: a random first one, then each next the land hex farthest from all so far.
    const seeds = [tiles[Math.floor(rng.next() * tiles.length)]];
    const dist = new Map(tiles.map((t) => [t, Infinity]));
    const grow = (s) => {
      const q = [s];
      dist.set(s, 0);
      for (let h = 0; h < q.length; h += 1) for (const j of nbs[q[h]]) if (j >= 0 && dist.has(j) && dist.get(j) > dist.get(q[h]) + 1) { dist.set(j, dist.get(q[h]) + 1); q.push(j); }
    };
    grow(seeds[0]);
    while (seeds.length < k) {
      let far = tiles[0];
      for (const t of tiles) if (dist.get(t) > dist.get(far)) far = t;
      seeds.push(far);
      grow(far);
    }
    // Grow all seeds together across the landmass.
    const q = [];
    seeds.forEach((s, n) => { area[s] = count + n; q.push(s); });
    for (let h = 0; h < q.length; h += 1) for (const j of nbs[q[h]]) if (j >= 0 && mass[j] === mass[q[h]] && area[j] < 0) { area[j] = area[q[h]]; q.push(j); }
    count += k;
  }
  map.area = area;
  // Islets too small for their own region, and the sea, join their neighbours' region.
  fillFromNeighbours(map);
  const names = rng.shuffle((g.areaNames ?? []).slice());
  map.areaIds = Array.from({ length: count }, (_, k) => names[k % Math.max(1, names.length)] ?? `area_${k}`);
  // Deal luxuries: each region in turn takes the least-dealt luxury that can grow there.
  const luxuries = Object.values(ruleset.resources ?? {}).filter((r) => r.class === 'luxury' && (r.frequency ?? 1) > 0).map((r) => r.id).sort();
  const room = Array.from({ length: count }, () => new Map());
  for (let i = 0; i < N; i += 1) {
    if (map.area[i] < 0) continue;
    for (const id of luxuries) if (allowedAt(id, i)) room[map.area[i]].set(id, (room[map.area[i]].get(id) ?? 0) + 1);
  }
  const dealt = new Map(luxuries.map((id) => [id, 0]));
  map.areaResources = Array.from({ length: count }, () => []);
  const per = g.areaLuxuries ?? 3;
  for (let round = 0; round < per; round += 1) {
    for (const k of rng.shuffle(Array.from({ length: count }, (_, n) => n))) {
      const options = luxuries.filter((id) => (room[k].get(id) ?? 0) >= 3 && !map.areaResources[k].includes(id));
      if (!options.length) continue;
      const least = Math.min(...options.map((id) => dealt.get(id)));
      const pool = options.filter((id) => dealt.get(id) === least);
      const pick = pool[Math.floor(rng.next() * pool.length)];
      map.areaResources[k].push(pick);
      dealt.set(pick, least + 1);
    }
  }
}

/**
 * Which regions a resource may appear in on this map: a Set of region indexes, or null for
 * anywhere. A resource tied to any region stays in its regions; once a map has regions, a
 * luxury tied to none does not appear at all.
 */
export function homesOf(map, ruleset) {
  if (!map.areaResources) return () => null;
  const tied = new Map();
  map.areaResources.forEach((list, k) => { for (const id of list) { if (!tied.has(id)) tied.set(id, new Set()); tied.get(id).add(k); } });
  const none = new Set();
  // December 2026: a regional bonus resource (bamboo, rice, dates) is also kept off a real-world map
  // where no region lists it (no bamboo in Spain); on random maps it goes anywhere its terrain allows.
  return (id) => {
    if (tied.has(id)) return tied.get(id);
    const r = ruleset.resources?.[id];
    return r?.class === 'luxury' || (r?.regional && map.areaFixed) ? none : null;
  };
}

/**
 * December 2026: when a saved game is loaded, regional resources standing outside their regions
 * (bamboo in Spain, from before regional bonus resources were kept home) are taken off the map,
 * unless someone has already improved the tile.
 */
export function reconcileResources(state, ruleset) {
  const map = state.map;
  if (!map?.areaResources || !map.areaFixed || !map.area) return 0;
  const homes = homesOf(map, ruleset);
  let n = 0;
  map.resource = map.resource.map((r, i) => {
    if (r < 0) return r;
    const id = map.resourceIds[r];
    const home = homes(id);
    if (!home || home.has(map.area[i])) return r;
    if (!ruleset.resources?.[id]?.regional) return r;
    if (map.improvement?.[i] >= 0) return r;
    n += 1;
    return -1;
  });
  return n;
}
