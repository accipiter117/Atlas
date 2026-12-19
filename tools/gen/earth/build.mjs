// Historical theatres H1: build a real-world map preset from Natural Earth geography.
//
// Pure: buildEarthMap(geo, config, overrides, ruleset) takes parsed GeoJSON (land, lakes,
// rivers, geography regions), a theatre map config (tools/gen/earth/<id>.json), Matthew's
// editor overrides and the ruleset (for terrain, feature and resource rules), and returns
// { preset, overlay } with no files, network or clock, so the same input always gives the
// same map (tests build small maps from hand-made geography).
//
// The grid matches Atlas: pointy-top hexes in rows, odd rows shifted half a hex east, row r
// column c at x = c + (r odd ? 0.5 : 0), y = r * 0.866 (in hex widths). A hex covers about
// config.kmPerHex: longitude per hex width is kmPerHex / (111.32 * cos(lat0)), latitude per
// row is 0.866 * kmPerHex / 110.57 (an equirectangular projection, true at lat0).
//
// Steps: land and sea (9 samples a hex), lakes, base terrain by latitude band and distance
// from the sea, Natural Earth's named regions (mountain ranges, deserts, plateaus, steppe,
// deltas), features, rivers snapped to hex edges, straits kept open, resources, named regions
// (nearest seed on the same landmass), then the overrides on top, and coasts last.

const SQ3 = Math.sqrt(3);
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

/** A small deterministic hash of numbers to [0, 1). */
export function noise(seed, a, b, salt = 0) {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const v of [a, b, salt]) {
    h = Math.imul(h ^ ((v * 2654435761) >>> 0), 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
  }
  return h / 4294967296;
}

/** The grid for a config: size, projection and neighbour helpers. */
export function earthGrid(config) {
  const { width, height } = config.size;
  const lat0 = config.lat0;
  const dLon = config.kmPerHex / (111.32 * Math.cos((lat0 * Math.PI) / 180));
  const dLat = (0.866 * config.kmPerHex) / 110.57;
  const west = config.box.west;
  const north = config.box.north;
  const N = width * height;
  const xy = (i) => { const r = Math.floor(i / width); const c = i - r * width; return { x: c + (r & 1 ? 0.5 : 0), y: r * 0.866, c, r }; };
  const lonOf = (x) => west + (x + 0.5) * dLon;
  const latOf = (y) => north - (y / 0.866 + 0.5) * dLat;
  const toX = (lon) => (lon - west) / dLon - 0.5;
  const toY = (lat) => ((north - lat) / dLat - 0.5) * 0.866;
  const index = (c, r) => (c >= 0 && c < width && r >= 0 && r < height ? r * width + c : -1);
  const neighbours = (i) => {
    const r = Math.floor(i / width);
    const c = i - r * width;
    const q = c - Math.floor(r / 2);
    return DIRS.map(([dq, dr]) => { const rr = r + dr; return index(q + dq + Math.floor(rr / 2), rr); });
  };
  // The hex nearest a point in grid units (x, y).
  const hexAt = (x, y) => {
    const r0 = Math.round(y / 0.866);
    let best = -1;
    let bd = Infinity;
    for (let r = r0 - 1; r <= r0 + 1; r += 1) {
      for (const c of [Math.floor(x - (r & 1 ? 0.5 : 0)), Math.ceil(x - (r & 1 ? 0.5 : 0))]) {
        const i = index(c, r);
        if (i < 0) continue;
        const p = xy(i);
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  };
  return { width, height, N, dLon, dLat, xy, lonOf, latOf, toX, toY, index, neighbours, hexAt, south: latOf(height * 0.866 - 0.433), east: lonOf(width) };
}

/** Every polygon ring of a GeoJSON feature collection (holes included: even-odd filling). */
function ringsOf(fc) {
  const out = [];
  for (const f of fc?.features ?? []) {
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const p of polys) for (const ring of p) out.push(ring);
  }
  return out;
}

/** Longitudes where the rings cross a latitude, sorted (inside = odd count to the west). */
function crossings(rings, lat) {
  const xs = [];
  for (const ring of rings) {
    for (let k = 0, n = ring.length; k < n - 1; k += 1) {
      const [x1, y1] = ring[k];
      const [x2, y2] = ring[k + 1];
      if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + ((lat - y1) * (x2 - x1)) / (y2 - y1));
    }
  }
  return xs.sort((a, b) => a - b);
}
const insideAt = (xs, lon) => { let n = 0; for (const x of xs) { if (x > lon) break; n += 1; } return (n & 1) === 1; };

/** Rings cut down to those that touch the box (a margin of a few degrees), for speed. */
function ringsInBox(rings, west, east, south, north) {
  return rings.filter((ring) => {
    let a = Infinity; let b = -Infinity; let c = Infinity; let d = -Infinity;
    for (const [x, y] of ring) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; }
    return !(b < west - 2 || a > east + 2 || d < south - 2 || c > north + 2);
  });
}

/** Share of a hex's 9 sample points inside the rings, by row (scanline crossings per sample latitude). */
function coverage(grid, rings) {
  const out = new Float32Array(grid.N);
  const offs = [-0.3, 0, 0.3];
  for (let r = 0; r < grid.height; r += 1) {
    const rows = offs.map((oy) => crossings(rings, grid.latOf(r * 0.866) - oy * grid.dLat));
    for (let c = 0; c < grid.width; c += 1) {
      const i = r * grid.width + c;
      const { x } = grid.xy(i);
      let n = 0;
      for (let a = 0; a < 3; a += 1) for (const ox of offs) if (insideAt(rows[a], grid.lonOf(x + ox))) n += 1;
      out[i] = n / 9;
    }
  }
  return out;
}

/** Distance in hexes from each tile to the nearest tile where isSource holds (capped). */
function distanceField(grid, isSource, cap = 99) {
  const dist = new Array(grid.N).fill(cap);
  const queue = [];
  for (let i = 0; i < grid.N; i += 1) if (isSource(i)) { dist[i] = 0; queue.push(i); }
  for (let h = 0; h < queue.length; h += 1) {
    const i = queue[h];
    if (dist[i] >= cap) continue;
    for (const j of grid.neighbours(i)) if (j >= 0 && dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; queue.push(j); }
  }
  return dist;
}

/** Natural Earth river lines in grid units ([[x, y], ...] per line), clipped loosely to the map. */
function riverLines(grid, fc, maxRank, exclude = []) {
  const lines = [];
  for (const f of fc?.features ?? []) {
    const rank = f.properties?.scalerank ?? f.properties?.SCALERANK ?? 99;
    if (rank > maxRank || !f.geometry || exclude.some((x) => (f.properties?.name ?? '').includes(x))) continue;
    const parts = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
    for (const p of parts) {
      const pts = p.map(([lon, lat]) => [grid.toX(lon), grid.toY(lat)]).filter(([x, y]) => x > -2 && y > -2 && x < grid.width + 2 && y < grid.height * 0.866 + 2);
      if (pts.length >= 2) lines.push({ pts, name: f.properties?.name ?? '' });
    }
  }
  return lines;
}

/**
 * Hex corners as shared vertices: each vertex knows the edges (tile, direction) leading from
 * it to the next vertex, so a river can run corner to corner along hex edges.
 */
function vertexGraph(grid) {
  const key = (x, y) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
  const pos = new Map();
  const adj = new Map();
  const R = 1 / SQ3;
  // Corner k at angle 60k - 30 degrees (y down); the edge from corner k to k+1 faces direction EDGE_DIR[k].
  const EDGE_DIR = [0, 5, 4, 3, 2, 1];
  const corners = (i) => {
    const { x, y } = grid.xy(i);
    return Array.from({ length: 6 }, (_, k) => { const a = (Math.PI / 180) * (60 * k - 30); return [x + R * Math.cos(a), y + R * Math.sin(a)]; });
  };
  for (let i = 0; i < grid.N; i += 1) {
    const cs = corners(i);
    for (let k = 0; k < 6; k += 1) {
      const a = key(...cs[k]);
      const b = key(...cs[(k + 1) % 6]);
      pos.set(a, cs[k]);
      const edge = { tile: i, dir: EDGE_DIR[k] };
      if (!adj.has(a)) adj.set(a, new Map());
      if (!adj.has(b)) adj.set(b, new Map());
      if (!adj.get(a).has(b)) adj.get(a).set(b, edge);
      if (!adj.get(b).has(a)) adj.get(b).set(a, edge);
    }
  }
  const nearest = (x, y) => {
    const i = grid.hexAt(x, y);
    if (i < 0) return null;
    let best = null;
    let bd = Infinity;
    for (const c of corners(i)) { const d = (c[0] - x) ** 2 + (c[1] - y) ** 2; if (d < bd) { bd = d; best = key(...c); } }
    return best;
  };
  // Shortest vertex path between two vertices (breadth first; they are usually a step or two apart).
  const path = (a, b, limit = 12) => {
    if (a === b) return [];
    const prev = new Map([[a, null]]);
    const queue = [a];
    for (let h = 0; h < queue.length && h < 4000; h += 1) {
      const v = queue[h];
      for (const [w, edge] of adj.get(v) ?? []) {
        if (prev.has(w)) continue;
        prev.set(w, { v, edge });
        if (w === b) {
          const edges = [];
          for (let cur = b; prev.get(cur); cur = prev.get(cur).v) edges.push(prev.get(cur).edge);
          return edges.length <= limit ? edges.reverse() : null;
        }
        queue.push(w);
      }
    }
    return null;
  };
  return { nearest, path, pos };
}

/** The map, as a preset: { preset, overlay }. */
export function buildEarthMap(geo, config, overrides = {}, ruleset = null) {
  const grid = earthGrid(config);
  const { N } = grid;
  const seed = config.seed ?? 1;
  const box = [grid.lonOf(-1) - 1, grid.east + 1, grid.south - 1, config.box.north + 1];

  // 1. Land and sea, lakes.
  const land = coverage(grid, ringsInBox(ringsOf(geo.land), ...box));
  const lakes = geo.lakes ? coverage(grid, ringsInBox(ringsOf(geo.lakes), ...box)) : new Float32Array(N);
  const T = new Array(N).fill('ocean');
  const hills = new Array(N).fill(0);
  const feature = new Array(N).fill(null);
  const isLand = (i) => !['ocean', 'coast', 'lake'].includes(T[i]);
  for (let i = 0; i < N; i += 1) {
    if (land[i] >= (config.landShare ?? 0.5)) T[i] = lakes[i] >= 0.6 ? 'lake' : 'plains';
  }
  const seaDist = distanceField(grid, (i) => T[i] === 'ocean', 30);

  // 2. Base terrain by latitude band and distance from the sea (config.climate.bands, north first).
  const bands = config.climate.bands;
  for (let i = 0; i < N; i += 1) {
    if (!isLand(i)) continue;
    const lat = grid.latOf(grid.xy(i).y);
    const band = bands.find((b) => lat >= b.minLat) ?? bands.at(-1);
    const d = seaDist[i];
    T[i] = d <= (band.coastWithin ?? 1) && band.coast ? band.coast : d >= (band.farFrom ?? 99) && band.far ? band.far : band.terrain;
    if (band.forest && noise(seed, i, 1) < band.forest && ['grassland', 'plains', 'tundra'].includes(T[i])) feature[i] = 'forest';
  }

  // 3. Natural Earth's named geography: ranges, deserts, plateaus, steppe, deltas (config.geography).
  const geoRules = config.geography ?? {};
  for (const f of geo.regions?.features ?? []) {
    const cls = f.properties?.FEATURECLA ?? f.properties?.featurecla;
    const name = f.properties?.NAME ?? f.properties?.name ?? '';
    const rule = geoRules.byName?.[name] ?? geoRules.byClass?.[cls];
    if (!rule) continue;
    const cover = coverage(grid, ringsInBox(ringsOf({ features: [f] }), ...box));
    for (let i = 0; i < N; i += 1) {
      if (cover[i] < 0.34 || !isLand(i)) continue;
      const roll = noise(seed, i, 2, name.length);
      if (rule.mountain && roll < rule.mountain) { T[i] = 'mountain'; feature[i] = null; continue; }
      if (rule.terrain) T[i] = rule.terrain;
      if (rule.hills && roll < (rule.mountain ?? 0) + rule.hills) hills[i] = 1;
      if (rule.feature !== undefined) feature[i] = rule.feature;
      if (rule.noForest && feature[i] === 'forest') feature[i] = null;
    }
  }

  // 4. Rivers along hex edges, from Natural Earth's centre lines (config.rivers.maxRank).
  const river = new Array(N).fill(0);
  const rivers = [];
  const vg = vertexGraph(grid);
  const opp = (d) => (d + 3) % 6;
  for (const line of riverLines(grid, geo.rivers, config.rivers?.maxRank ?? 6, config.rivers?.exclude ?? [])) {
    const edges = [];
    let last = null;
    for (const [x, y] of line.pts) {
      const v = vg.nearest(x, y);
      if (!v) { last = null; continue; }
      if (last && v !== last) {
        for (const e of vg.path(last, v) ?? []) {
          const j = grid.neighbours(e.tile)[e.dir];
          if (!isLand(e.tile) && (j < 0 || !isLand(j))) continue; // both banks water: the river has reached the sea
          if (edges.some(([t, d]) => (t === e.tile && d === e.dir) || (t === j && d === opp(e.dir)))) continue;
          edges.push([e.tile, e.dir]);
        }
      }
      last = v;
    }
    if (edges.length >= (config.rivers?.minEdges ?? 2)) rivers.push(edges);
  }
  const markRivers = () => {
    river.fill(0);
    for (const edges of rivers) for (const [t, d] of edges) {
      river[t] |= 1 << d;
      const j = grid.neighbours(t)[d];
      if (j >= 0) river[j] |= 1 << opp(d);
    }
  };
  markRivers();
  // Dry-country rivers water their banks (the Nile's and Mesopotamia's floodplains).
  const fp = config.rivers?.floodplain ?? { terrain: ['desert'] };
  for (let i = 0; i < N; i += 1) {
    if (!river[i] || hills[i] || !fp.terrain.includes(T[i])) continue;
    if (fp.belowLat !== undefined && grid.latOf(grid.xy(i).y) >= fp.belowLat) continue;
    feature[i] = 'floodplain';
  }

  // 5. Straits stay open: the strait's hex is water and the two seas it joins are connected by water.
  const isWater = (i) => !isLand(i);
  const connected = (a, b) => {
    const seen = new Uint8Array(N);
    const queue = [a];
    seen[a] = 1;
    for (let h = 0; h < queue.length; h += 1) {
      if (queue[h] === b) return true;
      for (const j of grid.neighbours(queue[h])) if (j >= 0 && !seen[j] && isWater(j)) { seen[j] = 1; queue.push(j); }
    }
    return false;
  };
  const at = (lat, lon) => grid.hexAt(grid.toX(lon), grid.toY(lat));
  const straitsOpened = [];
  for (const s of config.straits ?? []) {
    const mid = at(s.lat, s.lon);
    const [a, b] = s.seas.map(([lat, lon]) => at(lat, lon));
    if (mid < 0 || a < 0 || b < 0) continue;
    if (isLand(mid)) { T[mid] = 'coast'; hills[mid] = 0; feature[mid] = null; }
    if (!connected(a, b)) {
      // Carve along the line sea, strait, sea.
      for (const [p, q] of [[a, mid], [mid, b]]) {
        const P = grid.xy(p);
        const Q = grid.xy(q);
        const steps = Math.ceil(Math.hypot(Q.x - P.x, Q.y - P.y) * 3) + 1;
        for (let k = 0; k <= steps; k += 1) {
          const i = grid.hexAt(P.x + ((Q.x - P.x) * k) / steps, P.y + ((Q.y - P.y) * k) / steps);
          if (i >= 0 && isLand(i)) { T[i] = 'coast'; hills[i] = 0; feature[i] = null; }
        }
      }
    }
    straitsOpened.push({ name: s.name, tile: mid, seas: [a, b] });
  }

  // 6. Resources: a scattering of the ruleset's resources where they are allowed.
  const resource = new Array(N).fill(null);
  if (ruleset?.resources && config.resources?.share) {
    const list = Object.values(ruleset.resources).sort((a, b) => (a.id < b.id ? -1 : 1));
    for (let i = 0; i < N; i += 1) {
      if (noise(seed, i, 6) >= config.resources.share || T[i] === 'ocean' || T[i] === 'mountain') continue;
      const ok = list.filter((res) => (!res.validTerrain || res.validTerrain.includes(T[i])) && (!feature[i] ? true : (res.validFeatures ?? []).includes(feature[i])) && (!res.needsHills || hills[i]));
      if (ok.length) resource[i] = ok[Math.floor(noise(seed, i, 7) * ok.length)].id;
    }
  }

  // 7. Named regions: each land hex goes to the nearest seed on its own landmass (a landmass
  // with no seed goes to the nearest seed anywhere).
  const comp = new Int32Array(N).fill(-1);
  let comps = 0;
  for (let i = 0; i < N; i += 1) {
    if (!isLand(i) || comp[i] >= 0) continue;
    const queue = [i];
    comp[i] = comps;
    for (let h = 0; h < queue.length; h += 1) for (const j of grid.neighbours(queue[h])) if (j >= 0 && comp[j] < 0 && isLand(j)) { comp[j] = comps; queue.push(j); }
    comps += 1;
  }
  const seeds = (config.regions ?? []).map((r) => {
    let t = at(r.lat, r.lon);
    if (t >= 0 && !isLand(t)) {
      // The nearest land hex.
      const d = distanceField(grid, (i) => i === t, 6);
      let best = -1;
      for (let i = 0; i < N; i += 1) if (isLand(i) && d[i] < 6 && (best < 0 || d[i] < d[best])) best = i;
      t = best;
    }
    return { ...r, tile: t };
  }).filter((r) => r.tile >= 0);
  const region = new Array(N).fill(null);
  const dist2 = (a, b) => { const A = grid.xy(a); const B = grid.xy(b); return (A.x - B.x) ** 2 + (A.y - B.y) ** 2; };
  for (let i = 0; i < N; i += 1) {
    if (!isLand(i)) continue;
    const local = seeds.filter((s) => comp[s.tile] === comp[i]);
    const pool = local.length ? local : seeds;
    let best = null;
    for (const s of pool) if (!best || dist2(s.tile, i) < dist2(best.tile, i)) best = s;
    region[i] = best?.id ?? null;
  }
  const regionNames = Object.fromEntries((config.regions ?? []).map((r) => [r.id, r.name]));
  const labels = Object.fromEntries(seeds.map((s) => [s.id, { col: s.tile % grid.width, row: Math.floor(s.tile / grid.width) }]));

  // 8. Matthew's overrides, on top of every regeneration.
  const o = overrides ?? {};
  const fixedRes = new Set();
  for (const [k, v] of Object.entries(o.tiles ?? {})) {
    const [c, r] = k.split(',').map(Number);
    const i = grid.index(c, r);
    if (i < 0) continue;
    if (v.res !== undefined) fixedRes.add(i);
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
  const edgeKey = (t, d) => { const j = grid.neighbours(t)[d]; return j >= 0 && j < t ? `${j}:${opp(d)}` : `${t}:${d}`; };
  if (o.rivers?.remove?.length) {
    const gone = new Set(o.rivers.remove.map(([c, r, d]) => edgeKey(grid.index(c, r), d)));
    for (let k = 0; k < rivers.length; k += 1) rivers[k] = rivers[k].filter(([t, d]) => !gone.has(edgeKey(t, d)));
  }
  if (o.rivers?.add?.length) rivers.push(o.rivers.add.map(([c, r, d]) => [grid.index(c, r), d]).filter(([t]) => t >= 0));
  for (let k = rivers.length - 1; k >= 0; k -= 1) if (!rivers[k].length) rivers.splice(k, 1);
  markRivers();

  // 9. Coasts: water next to land is coast, open sea is ocean (lakes stay lakes); overrides win.
  const fixed = new Set(Object.entries(o.tiles ?? {}).filter(([, v]) => v.t !== undefined).map(([k]) => { const [c, r] = k.split(',').map(Number); return grid.index(c, r); }));
  for (let i = 0; i < N; i += 1) {
    if (isLand(i) || T[i] === 'lake' || fixed.has(i)) continue;
    T[i] = grid.neighbours(i).some((j) => j >= 0 && isLand(j)) ? 'coast' : 'ocean';
  }
  for (let i = 0; i < N; i += 1) {
    if (!isLand(i)) { hills[i] = 0; if (feature[i] !== 'reef') feature[i] = null; }
    if (T[i] === 'mountain') { hills[i] = 0; feature[i] = null; resource[i] = null; }
  }
  // 10. Sea resources, once the coasts are known (step 6 ran while every sea hex was still open
  // ocean, so only lakes ever got fish). Shallow water near land gets fish, crabs, pearls and the
  // odd whale at config.resources.seaShare (default 0.13); open ocean a few whales (a fifteenth of that). Separate noise,
  // so the land's resources stay exactly where they were.
  if (ruleset?.resources && config.resources?.share) {
    const sea = Object.values(ruleset.resources).filter((r) => (r.validTerrain ?? []).some((t) => ruleset.terrain?.[t]?.water)).sort((a, b) => (a.id < b.id ? -1 : 1));
    const seaShare = config.resources.seaShare ?? 0.13;
    for (let i = 0; i < N; i += 1) {
      if (resource[i] || fixedRes.has(i) || !(T[i] === 'coast' || T[i] === 'ocean' || T[i] === 'lake')) continue;
      if (noise(seed, i, 61) >= (T[i] === 'ocean' ? seaShare / 15 : seaShare)) continue;
      const ok = sea.filter((r) => r.validTerrain.includes(T[i]));
      const total = ok.reduce((n, r) => n + (r.frequency ?? 1), 0);
      let pick = noise(seed, i, 67) * total;
      const res = ok.find((r) => (pick -= r.frequency ?? 1) < 0) ?? ok[ok.length - 1];
      if (res) resource[i] = res.id;
    }
  }

  return { preset: toPreset(grid, config, { T, hills, feature, resource, region, rivers, regionNames, labels, markers: o.markers ?? [] }), overlay: overlayOf(grid, geo, box), grid, straits: straitsOpened };
}

/** Pack the arrays as a map preset: one letter per hex with a legend, regions the same way. */
export function toPreset(grid, config, m) {
  const pool = [];
  for (let c = 33; c < 127; c += 1) if (c !== 34 && c !== 92) pool.push(String.fromCharCode(c));
  for (let c = 0xc0; c < 0x250; c += 1) pool.push(String.fromCharCode(c));
  const legend = {};
  const byKey = new Map();
  const rows = [];
  for (let r = 0; r < grid.height; r += 1) {
    let row = '';
    for (let c = 0; c < grid.width; c += 1) {
      const i = r * grid.width + c;
      const cell = { terrain: m.T[i], ...(m.hills[i] ? { hills: true } : {}), ...(m.feature[i] ? { feature: m.feature[i] } : {}), ...(m.resource[i] ? { resource: m.resource[i] } : {}) };
      const k = JSON.stringify(cell);
      if (!byKey.has(k)) {
        const ch = pool[byKey.size];
        if (!ch) throw new Error('Too many kinds of hex for one map legend');
        byKey.set(k, ch);
        legend[ch] = cell;
      }
      row += byKey.get(k);
    }
    rows.push(row);
  }
  const ids = [...new Set(m.region.filter(Boolean))].sort();
  const rPool = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  // Each region is one character in the rows: no more regions than characters (H6).
  if (ids.length > rPool.length) throw new Error(`${ids.length} regions, but a map can label at most ${rPool.length}`);
  const rLegend = Object.fromEntries(ids.map((id, k) => [rPool[k], id]));
  const rOf = Object.fromEntries(ids.map((id, k) => [id, rPool[k]]));
  const rRows = [];
  for (let r = 0; r < grid.height; r += 1) {
    let row = '';
    for (let c = 0; c < grid.width; c += 1) row += m.region[r * grid.width + c] ? rOf[m.region[r * grid.width + c]] : '.';
    rRows.push(row);
  }
  return {
    id: config.id, nameKey: `mapPreset.${config.id}.name`, descriptionKey: `mapPreset.${config.id}.text`, kind: 'world',
    legend, rows, front: 0, cities: [], units: [],
    rivers: m.rivers,
    regions: { ids, legend: rLegend, rows: rRows, labels: Object.fromEntries(ids.filter((id) => m.labels[id]).map((id) => [id, m.labels[id]])) },
    starts: m.markers.filter((x) => x.kind === 'start').map((x) => ({ col: x.col, row: x.row, ...(x.civ ? { civ: x.civ } : {}) })),
    source: { generator: 'tools/gen/earth-map.mjs', data: 'Natural Earth', kmPerHex: config.kmPerHex, lat0: config.lat0, box: config.box, size: config.size, regionNames: m.regionNames, cities: m.markers.filter((x) => x.kind === 'city') },
    // December 2026: the larger regions and their resources, straight from the config (names go to the text).
    ...(config.areas ? { areas: config.areas.map(({ name, ...a }) => a) } : {}),
  };
}

/** The source coastline in grid units, simplified, for the editor's overlay. */
function overlayOf(grid, geo, box) {
  const lines = [];
  const inside = ([x, y]) => x > -2 && y > -2 && x < grid.width + 2 && y < grid.height * 0.866 + 2;
  for (const ring of ringsInBox(ringsOf(geo.land), ...box)) {
    // Split each ring where it leaves the map, so only the coast on the map is kept.
    let part = [];
    const flush = () => {
      const simple = simplify(part, 0.12).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
      if (simple.length >= 2) lines.push(simple);
      part = [];
    };
    for (const [lon, lat] of ring) {
      const p = [grid.toX(lon), grid.toY(lat)];
      if (inside(p)) part.push(p); else if (part.length) flush();
    }
    if (part.length) flush();
  }
  return { lines };
}

/** Douglas-Peucker simplification. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1;
    let bd = tol;
    const [x1, y1] = pts[a];
    const [x2, y2] = pts[b];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
    for (let k = a + 1; k < b; k += 1) {
      const d = Math.abs((x2 - x1) * (y1 - pts[k][1]) - (x1 - pts[k][0]) * (y2 - y1)) / len;
      if (d > bd) { bd = d; best = k; }
    }
    if (best >= 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return pts.filter((_, k) => keep[k]);
}
