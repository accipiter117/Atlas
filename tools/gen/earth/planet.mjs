// Killzone Extrasolar War K11: invented worlds for the map generator, beside the real-world
// maps of build.mjs. Pure, like buildEarthMap: buildPlanetMap(config, overrides) takes a
// world's recipe (tools/gen/earth/<id>.json, recipe "planet", "moon", "belt" or "station")
// and Matthew's editor overrides (maps/earth/<id>.overrides.json, the same shape the map
// editor exports) and returns { preset } with no files, network or clock, so the same input
// always gives the same map.
//
// planet   Latitude bands from the poles to the equator (each band its own mix of ground and
//          its own sea), land and sea from layered noise with an equatorial belt, island
//          chains strung across the oceans, mountains on noise ridges, hills, woods.
// moon     All land: a band mix by latitude (ice at the poles), round craters with rims,
//          canyons as long winding rifts, and open-cast mine terraces.
// belt     Rocks in the void, each joined to its nearest neighbours by debris bridges.
// station  Rooms on a grid (hangars, quarters, cargo holds, the reactor core in the middle)
//          joined by corridors, maintenance shafts as back ways, hull breaches on the outer
//          rooms, and bulkheads everywhere else.
//
// Every recipe then lays its regions (named seeds; each hex joins the nearest seed it can
// reach over the same kind of ground) and resources, and Matthew's overrides go on top.

import { noise, earthGrid, toPreset } from './build.mjs';

/** Smooth value noise in [0, 1) at a point, from the corner hashes of its grid cell. */
function smooth(seed, x, y, salt) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const v = (a, b) => noise(seed, a, b, salt);
  const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx;
  const bottom = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
  return top + (bottom - top) * sy;
}

/** Layered noise: octaves at `scale` hexes and finer, in [0, 1). */
function fractal(seed, x, y, scale, salt, octaves = 4) {
  let total = 0;
  let amp = 1;
  let norm = 0;
  let f = 1 / scale;
  for (let o = 0; o < octaves; o += 1) {
    total += smooth(seed, x * f, y * f, salt + o * 101) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return total / norm;
}

/** A plain grid for invented worlds (the earth grid's helpers, no projection). */
function planetGrid(config) {
  return earthGrid({ ...config, lat0: 0, kmPerHex: 100, box: { west: 0, north: 0 } });
}

/** Latitude of a row: 0 at the equator (the middle row), 1 at either pole. */
const latOf = (grid, r) => Math.abs(((r + 0.5) / grid.height) * 2 - 1);

/** The band for a latitude: the first whose minLat it reaches (bands run pole to equator). */
const bandAt = (bands, lat) => bands.find((b) => lat >= (b.minLat ?? 0)) ?? bands[bands.length - 1];

/** Pick from [[id, weight], ...] with a value in [0, 1). */
function pick(mix, v) {
  const total = mix.reduce((n, [, w]) => n + w, 0);
  let acc = 0;
  for (const [id, w] of mix) {
    acc += w / total;
    if (v < acc) return id;
  }
  return mix[mix.length - 1][0];
}

/** The k hexes with the highest scores among candidates (ties by index): deterministic placement. */
const best = (cands, score, k) => cands.map((i) => [i, score(i)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, k).map(([i]) => i);

// ---------- planet ----------

function planet(config, grid, seed) {
  const { width, height, N } = grid;
  const T = new Array(N);
  const hills = new Array(N).fill(0);
  const feature = new Array(N).fill(null);
  const bands = config.bands;
  const elev = new Array(N);
  for (let i = 0; i < N; i += 1) {
    const { x, y, r } = grid.xy(i);
    const lat = latOf(grid, r);
    // Continents from broad noise, finer coastlines on top; a belt of land round the equator
    // when the recipe asks for one, and the very edges pushed to sea so the map has margins.
    let e = fractal(seed, x, y, config.continentScale ?? 14, 1, 5);
    e += (config.belt ?? 0) * Math.max(0, 1 - lat / (config.beltWidth ?? 0.3));
    // Ice caps: land at the poles when the recipe asks for them.
    e += (config.caps ?? 0) * Math.max(0, (lat - (config.capFrom ?? 0.84)) / (1 - (config.capFrom ?? 0.84)));
    // One main landmass: land pulled towards the middle of the map, falling off to the sides.
    e += (config.centre ?? 0) * (1 - Math.min(1, Math.abs(x / width - 0.5) * 2));
    const edge = Math.min(x, width - 1 - x) / 3;
    if (edge < 1) e -= (1 - edge) * 0.25;
    elev[i] = e;
  }
  // Land share: the highest share of hexes is land.
  const sorted = [...elev].sort((a, b) => b - a);
  const level = sorted[Math.floor(N * (config.landShare ?? 0.5))] ?? 0.5;
  const land = elev.map((e) => e > level);
  // Island chains: strings of small islands along a gently curving line across the sea.
  for (let k = 0; k < (config.chains ?? 0); k += 1) {
    let x = noise(seed, k, 1, 7) * width;
    let y = (0.2 + noise(seed, k, 2, 7) * 0.6) * height * 0.866;
    let dir = noise(seed, k, 3, 7) * Math.PI * 2;
    const steps = 8 + Math.floor(noise(seed, k, 4, 7) * 8);
    for (let s = 0; s < steps; s += 1) {
      dir += (noise(seed, k, s, 11) - 0.5) * 0.7;
      x += Math.cos(dir) * 2.2;
      y += Math.sin(dir) * 2.2;
      const i = grid.hexAt(x, y);
      if (i < 0) break;
      if (!land[i] && noise(seed, k, s, 13) < 0.7) {
        land[i] = true;
        if (noise(seed, k, s, 17) < 0.4) for (const j of grid.neighbours(i)) if (j >= 0 && !land[j] && noise(seed, j, s, 19) < 0.35) land[j] = true;
      }
    }
  }
  for (let i = 0; i < N; i += 1) {
    const { x, y, r } = grid.xy(i);
    const band = bandAt(bands, latOf(grid, r));
    if (!land[i]) { T[i] = band.sea ?? 'ocean'; continue; }
    const coastal = grid.neighbours(i).some((j) => j >= 0 && !land[j]);
    // Ground in patches: a slow noise picks from the band's mix, so like ground clumps together.
    const v = fractal(seed, x, y, band.patch ?? 5, 31, 3);
    T[i] = coastal && band.coast ? band.coast : pick(band.mix, v);
    // Mountains on ridges (two noise fields crossing), hills on rough ground.
    const ridge = 1 - Math.abs(fractal(seed, x, y, 9, 41, 3) - 0.5) * 2;
    if (!coastal && ridge > (band.ridges ?? config.ridges ?? 0.93)) T[i] = config.mountain ?? 'mountain';
    else if (fractal(seed, x, y, 4, 43, 2) > 1 - (band.hills ?? 0.15)) hills[i] = 1;
    if (T[i] !== (config.mountain ?? 'mountain') && band.woods && band.woods[T[i]] && fractal(seed, x, y, 3, 47, 2) < band.woods[T[i]][1]) feature[i] = band.woods[T[i]][0];
  }
  // Seas by depth: water next to land is the band's coast water (or coast), open sea its sea.
  for (let i = 0; i < N; i += 1) {
    if (land[i]) continue;
    const band = bandAt(bands, latOf(grid, grid.xy(i).r));
    const shore = grid.neighbours(i).some((j) => j >= 0 && land[j]);
    T[i] = shore ? band.shoreSea ?? 'coast' : band.sea ?? 'ocean';
  }
  return { T, hills, feature, land };
}

// ---------- moon ----------

function moon(config, grid, seed) {
  const { N } = grid;
  const T = new Array(N);
  const hills = new Array(N).fill(0);
  const feature = new Array(N).fill(null);
  const land = new Array(N).fill(true);
  for (let i = 0; i < N; i += 1) {
    const { x, y, r } = grid.xy(i);
    const band = bandAt(config.bands, latOf(grid, r));
    T[i] = pick(band.mix, fractal(seed, x, y, band.patch ?? 4, 31, 3));
    if (fractal(seed, x, y, 3, 43, 2) > 1 - (band.hills ?? 0.2)) hills[i] = 1;
  }
  // Craters: a floor of regolith ringed by crater rims.
  const dist = (a, b) => { const p = grid.xy(a); const q = grid.xy(b); return Math.hypot(p.x - q.x, p.y - q.y); };
  for (let k = 0; k < (config.craters ?? 0); k += 1) {
    const c = Math.floor(noise(seed, k, 1, 53) * N);
    const rad = 1.2 + noise(seed, k, 2, 53) * 1.6;
    for (let i = 0; i < N; i += 1) {
      const d = dist(i, c);
      if (d <= rad - 0.8) { T[i] = config.floor ?? 'regolith'; hills[i] = 0; } else if (d <= rad + 0.2) { T[i] = 'crater'; hills[i] = 0; }
    }
  }
  // Canyons: winding rifts across the moon.
  for (let k = 0; k < (config.canyons ?? 0); k += 1) {
    let x = noise(seed, k, 1, 59) * grid.width;
    let y = noise(seed, k, 2, 59) * grid.height * 0.866;
    let dir = noise(seed, k, 3, 59) * Math.PI * 2;
    for (let s = 0; s < (config.canyonLength ?? 10); s += 1) {
      const i = grid.hexAt(x, y);
      if (i < 0) break;
      T[i] = 'canyon';
      hills[i] = 0;
      dir += (noise(seed, k, s, 61) - 0.5) * 0.9;
      x += Math.cos(dir);
      y += Math.sin(dir) * 0.866;
    }
  }
  // Open-cast mines: small terraced patches.
  for (let k = 0; k < (config.mines ?? 0); k += 1) {
    const c = Math.floor(noise(seed, k, 1, 67) * N);
    for (const i of [c, ...grid.neighbours(c).filter((j) => j >= 0 && noise(seed, k, j, 71) < 0.5)]) { if (T[i] !== 'canyon') { T[i] = 'mine_terraces'; hills[i] = 0; } }
  }
  return { T, hills, feature, land };
}

// ---------- belt ----------

function belt(config, grid, seed) {
  const { N, width, height } = grid;
  const T = new Array(N).fill('void');
  const hills = new Array(N).fill(0);
  const feature = new Array(N).fill(null);
  const land = new Array(N).fill(false);
  const centres = [];
  // Rocks spread over the field, kept apart.
  for (let k = 0; centres.length < (config.rocks ?? 7) && k < 400; k += 1) {
    const c = 2 + Math.floor(noise(seed, k, 1, 73) * (width - 4));
    const r = 2 + Math.floor(noise(seed, k, 2, 73) * (height - 4));
    const i = grid.index(c, r);
    if (centres.some((j) => { const p = grid.xy(j); const q = grid.xy(i); return Math.hypot(p.x - q.x, p.y - q.y) < (config.spacing ?? 5); })) continue;
    centres.push(i);
  }
  const at = (i) => grid.xy(i);
  for (const [k, c] of centres.entries()) {
    const rad = 1.3 + noise(seed, k, 3, 79) * 1.4;
    for (let i = 0; i < N; i += 1) {
      const p = at(i);
      const q = at(c);
      const d = Math.hypot(p.x - q.x, p.y - q.y) + (noise(seed, i, k, 83) - 0.5) * 0.9;
      if (d <= rad) {
        land[i] = true;
        T[i] = noise(seed, i, k, 89) < (config.seams ?? 0.12) ? 'petrusite_seam' : 'asteroid_rock';
        if (noise(seed, i, k, 97) < 0.25) hills[i] = 1;
      }
    }
  }
  // Debris bridges: each rock to its nearest neighbour (and the second nearest for some), so the
  // whole field joins up and the front can be cut by losing a bridge.
  const line = (a, b) => {
    const p = at(a);
    const q = at(b);
    const n = Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) * 2);
    for (let s = 0; s <= n; s += 1) {
      const i = grid.hexAt(p.x + ((q.x - p.x) * s) / n, p.y + ((q.y - p.y) * s) / n);
      if (i >= 0 && !land[i]) { land[i] = true; T[i] = 'debris'; }
    }
  };
  const dist = (a, b) => Math.hypot(at(a).x - at(b).x, at(a).y - at(b).y);
  const joined = new Set([centres[0]]);
  while (joined.size < centres.length) {
    let pair = null;
    for (const a of joined) for (const b of centres) if (!joined.has(b) && (!pair || dist(a, b) < dist(pair[0], pair[1]))) pair = [a, b];
    line(pair[0], pair[1]);
    joined.add(pair[1]);
  }
  for (const [k, a] of centres.entries()) {
    if (noise(seed, k, 5, 101) > (config.extraBridges ?? 0.4)) continue;
    const others = centres.filter((b) => b !== a).sort((x, y) => dist(a, x) - dist(a, y));
    if (others[1]) line(a, others[1]);
  }
  return { T, hills, feature, land };
}

// ---------- station ----------

function station(config, grid, seed) {
  const { N, width, height } = grid;
  const T = new Array(N).fill('bulkhead');
  const hills = new Array(N).fill(0);
  const feature = new Array(N).fill(null);
  const cols = config.roomCols ?? 3;
  const rows = config.roomRows ?? 3;
  const cw = Math.floor((width - 2) / cols);
  const rh = Math.floor((height - 2) / rows);
  const rooms = [];
  for (let ry = 0; ry < rows; ry += 1) {
    for (let rx = 0; rx < cols; rx += 1) {
      const k = ry * cols + rx;
      // Rooms vary in size inside their cell, leaving at least a wall round each.
      const w = Math.max(2, cw - 1 - Math.floor(noise(seed, k, 1, 103) * 2));
      const h = Math.max(2, rh - 1 - Math.floor(noise(seed, k, 2, 103) * 2));
      const c0 = 1 + rx * cw + Math.floor((cw - w) / 2);
      const r0 = 1 + ry * rh + Math.floor((rh - h) / 2);
      const centre = rx === Math.floor(cols / 2) && ry === Math.floor(rows / 2);
      const outer = rx === 0 || ry === 0 || rx === cols - 1 || ry === rows - 1;
      const kinds = config.rooms ?? ['hangar_deck', 'quarters', 'cargo_hold'];
      const kind = centre ? 'reactor_core' : kinds[Math.floor(noise(seed, k, 3, 107) * kinds.length)];
      rooms.push({ c0, r0, w, h, kind, outer, cx: c0 + Math.floor(w / 2), cy: r0 + Math.floor(h / 2), k });
      for (let r = r0; r < r0 + h; r += 1) for (let c = c0; c < c0 + w; c += 1) T[grid.index(c, r)] = kind;
    }
  }
  // The reactor core is a single hex in the middle room, ringed by corridor (a defended heart).
  const core = rooms.find((x) => x.kind === 'reactor_core');
  if (core) {
    for (let r = core.r0; r < core.r0 + core.h; r += 1) for (let c = core.c0; c < core.c0 + core.w; c += 1) T[grid.index(c, r)] = 'corridor';
    T[grid.index(core.cx, core.cy)] = 'reactor_core';
  }
  // Every station has at least one hangar (vehicles and landings), on an outer room.
  if (!rooms.some((x) => x.kind === 'hangar_deck')) {
    const h = rooms.find((x) => x.outer);
    for (let r = h.r0; r < h.r0 + h.h; r += 1) for (let c = h.c0; c < h.c0 + h.w; c += 1) T[grid.index(c, r)] = 'hangar_deck';
    h.kind = 'hangar_deck';
  }
  // Corridors from each room's centre to the next one right and below: straight runs.
  const dig = (a, b, kind) => {
    let c = a.cx;
    let r = a.cy;
    while (c !== b.cx) { c += Math.sign(b.cx - c); const i = grid.index(c, r); if (T[i] === 'bulkhead') T[i] = kind; }
    while (r !== b.cy) { r += Math.sign(b.cy - r); const i = grid.index(c, r); if (T[i] === 'bulkhead') T[i] = kind; }
  };
  for (const a of rooms) {
    const right = rooms.find((x) => x.k === a.k + 1 && Math.floor(x.k / cols) === Math.floor(a.k / cols));
    const below = rooms.find((x) => x.k === a.k + cols);
    if (right) dig(a, right, noise(seed, a.k, 5, 109) < (config.shafts ?? 0.25) ? 'maintenance_shaft' : 'corridor');
    if (below) dig(a, below, noise(seed, a.k, 6, 109) < (config.shafts ?? 0.25) ? 'maintenance_shaft' : 'corridor');
  }
  // Hull breaches: a hex or two torn open on some outer rooms.
  for (const a of rooms.filter((x) => x.outer && x.kind !== 'hangar_deck')) {
    if (noise(seed, a.k, 7, 113) > (config.breaches ?? 0.35)) continue;
    const c = noise(seed, a.k, 8, 113) < 0.5 ? a.c0 : a.c0 + a.w - 1;
    const r = noise(seed, a.k, 9, 113) < 0.5 ? a.r0 : a.r0 + a.h - 1;
    T[grid.index(c, r)] = 'hull_breach';
  }
  const land = T.map((t) => t !== 'bulkhead');
  return { T, hills, feature, land };
}

const RECIPES = { planet, moon, belt, station };

/** Regions: each hex joins the nearest seed it can reach over the same kind of ground (land or water). */
function regionsOf(grid, config, T, land) {
  const region = new Array(grid.N).fill(null);
  const names = {};
  const labels = {};
  const only = {};
  // Seeds that keep to their own ground (a jungle region spreads only through jungle) go
  // first; then every seed spreads over whatever is left of its kind (land or water).
  const spread = (seeds, keep) => {
    const queue = [];
    for (const s of seeds) {
      const i = grid.index(s.at[0], s.at[1]);
      if (i >= 0 && region[i] === null) { region[i] = s.id; queue.push(i); }
    }
    for (let q = 0; q < queue.length; q += 1) {
      const i = queue[q];
      for (const j of grid.neighbours(i)) {
        if (j < 0 || region[j] !== null || Boolean(land[j]) !== Boolean(land[i]) || T[j] === 'void' || T[j] === 'bulkhead') continue;
        if (keep && !keep(region[i], j)) continue;
        region[j] = region[i];
        queue.push(j);
      }
    }
  };
  const seeds = config.regions ?? [];
  for (const s of seeds) {
    names[s.id] = s.name;
    labels[s.id] = { col: s.label?.[0] ?? s.at[0], row: s.label?.[1] ?? s.at[1] };
    if (s.only) only[s.id] = new Set(s.only);
  }
  spread(seeds.filter((s) => s.only), (id, j) => only[id].has(T[j]));
  spread(seeds.filter((s) => !s.only));
  // Seeds of restricted regions spread no further; anything still unclaimed joins its nearest neighbour region.
  for (let pass = 0; pass < 6; pass += 1) {
    for (let i = 0; i < grid.N; i += 1) {
      if (region[i] !== null || T[i] === 'void' || T[i] === 'bulkhead') continue;
      const n = grid.neighbours(i).find((j) => j >= 0 && region[j] !== null && Boolean(land[j]) === Boolean(land[i]) && !only[region[j]]);
      if (n !== undefined) region[i] = region[n];
    }
  }
  // Labels sit at the middle of each region (the hex of it nearest its centre), unless given.
  for (const s of seeds) {
    if (s.label) continue;
    const tiles = [];
    for (let i = 0; i < grid.N; i += 1) if (region[i] === s.id) tiles.push(i);
    if (!tiles.length) continue;
    const mx = tiles.reduce((n, i) => n + grid.xy(i).x, 0) / tiles.length;
    const my = tiles.reduce((n, i) => n + grid.xy(i).y, 0) / tiles.length;
    const mid = tiles.reduce((b, i) => (Math.hypot(grid.xy(i).x - mx, grid.xy(i).y - my) < Math.hypot(grid.xy(b).x - mx, grid.xy(b).y - my) ? i : b), tiles[0]);
    labels[s.id] = { col: grid.xy(mid).c, row: grid.xy(mid).r };
  }
  return { region, names, labels };
}

/** Resources: [{ id, on: [terrain], count }] on the best-scoring hexes of those terrains. */
function resourcesOf(grid, config, T, seed) {
  const resource = new Array(grid.N).fill(null);
  for (const [k, r] of (config.resources ?? []).entries()) {
    const cands = [];
    for (let i = 0; i < grid.N; i += 1) if (r.on.includes(T[i]) && resource[i] === null) cands.push(i);
    for (const i of best(cands, (i) => noise(seed, i, k, 127), r.count)) resource[i] = r.id;
  }
  return resource;
}

/**
 * Build an invented world's preset. config: { id, recipe, seed, size: { width, height }, ... }
 * (see the recipes above); overrides: the map editor's shape (tiles, regions, markers).
 */
export function buildPlanetMap(config, overrides = {}) {
  const grid = planetGrid(config);
  const seed = config.seed ?? 1;
  const recipe = RECIPES[config.recipe];
  if (!recipe) throw new Error(`Unknown recipe "${config.recipe}"`);
  const { T, hills, feature, land } = recipe(config, grid, seed);
  const resource = resourcesOf(grid, config, T, seed);
  const { region, names: regionNames, labels } = regionsOf(grid, config, T, land);
  // Matthew's overrides, on top of every regeneration (as build.mjs applies them).
  const o = overrides ?? {};
  for (const [k, v] of Object.entries(o.tiles ?? {})) {
    const [c, r] = k.split(',').map(Number);
    const i = grid.index(c, r);
    if (i < 0) continue;
    if (v.t !== undefined) T[i] = v.t;
    if (v.h !== undefined) hills[i] = v.h ? 1 : 0;
    if (v.f !== undefined) feature[i] = v.f;
    if (v.res !== undefined) resource[i] = v.res;
    if (v.reg !== undefined) region[i] = v.reg;
  }
  for (const [id, def] of Object.entries(o.regions ?? {})) {
    if (def.name) regionNames[id] = def.name;
    if (def.label) labels[id] = { col: def.label[0], row: def.label[1] };
  }
  const water = new Set(config.waterTerrain ?? ['coast', 'ocean', 'lake', 'sea_ice', 'iceberg_sea']);
  const solid = new Set(config.noResource ?? ['void', 'bulkhead', 'mountain']);
  for (let i = 0; i < grid.N; i += 1) {
    if (water.has(T[i]) || solid.has(T[i])) { hills[i] = 0; feature[i] = null; }
    if (solid.has(T[i])) resource[i] = null;
  }
  const preset = toPreset(grid, { ...config, kmPerHex: undefined }, { T, hills, feature, resource, region, rivers: [], regionNames, labels, markers: o.markers ?? [] });
  preset.kind = 'front';
  preset.source = { generator: 'tools/gen/earth-map.mjs', recipe: config.recipe, seed, size: config.size, regionNames, markers: o.markers ?? [] };
  delete preset.starts;
  return { preset, grid };
}
