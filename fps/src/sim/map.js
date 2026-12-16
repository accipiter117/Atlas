// The shooter's ground. Rules only, no screen.
//
// A grid of 2 m tiles with real height:
// - ground: a height at every tile corner, blended across the tile, for hills,
//   craters, ravines and trenches;
// - blocks: a solid column standing on a tile (crate, hab, silo), its top a
//   floor you can stand on if you get up there;
// - decks: up to two thin slabs over a tile (roofs, upper floors, bridges,
//   stairs and ramps when sloped), with open space beneath;
// - edge walls: thin walls on the line between two tiles, with gaps for doors
//   and windows (types in rules/terrain.json);
// - ladders against a wall or block.
// Some blocks and walls can be broken; breaking one bumps map.version so bots
// rethink their routes.


export function buildMap(data, terrain, modeId = null, teamSize = null) {
  const tile = data.tile;
  // Large maps carry a layout per mode (points, bases, battle area, sectors); small maps one set.
  // A layout may have a smaller version for smaller teams (its small.upTo soldiers a side or fewer).
  let lay = data.layouts ? data.layouts[modeId] ?? data.layouts[data.modes?.[0]] ?? Object.values(data.layouts)[0] : null;
  if (lay?.small && teamSize && teamSize <= lay.small.upTo) lay = lay.small;
  const h = data.grid.length;
  const w = data.grid[0].length;
  const W = w + 1;
  const ground = new Float32Array(W * (h + 1));
  if (data.ground) for (let r = 0; r <= h; r++) for (let c = 0; c <= w; c++) ground[r * W + c] = data.ground[r][c];
  const n = w * h;
  const map = {
    tile, w, h, width: w * tile, depth: h * tile, terrain,
    ground, base: new Float32Array(n), heights: new Float32Array(n), kinds: new Array(n), hp: new Float32Array(n),
    deckN: new Uint8Array(n), deckA: new Float32Array(n * 2), deckB: new Float32Array(n * 2), deckAx: new Uint8Array(n * 2),
    wallW: new Int16Array(W * h), wallN: new Int16Array(w * (h + 1)),
    wallHpW: new Float32Array(W * h), wallHpN: new Float32Array(w * (h + 1)),
    wallYW: new Float32Array(W * h).fill(NaN), wallYN: new Float32Array(w * (h + 1)).fill(NaN),
    wallTypes: [null], wallIndex: {},
    tileMax: new Float32Array(n), ladders: [], spawns: [[], []],
    points: (lay?.points ?? data.points).map((p) => ({ ...p })),
    sectors: lay?.sectors ? lay.sectors.map((q) => q.points) : data.sectors ?? null,
    sectorAreas: lay?.sectors ? lay.sectors.map((q) => q.area) : null,
    // Where soldiers may be ([x0, z0, x1, z1]); outside it they have a few seconds to come back.
    bounds: lay?.bounds ?? null, fence: data.fence ?? null,
    // Things drawn only (signs, sensor pylons, the dam's faces): no part in the rules.
    decor: data.decor ?? [],
    // Deep water: walked onto only on a bridge deck; landing in it drowns you.
    water: new Uint8Array(n), waterLevel: data.water?.level ?? 0, waterClear: data.water?.clear ?? 6,
    grid: data.grid, version: 0,
    // Tiles whose cover was built or broken, in order, so bots can update routes just there.
    changed: [],
  };
  for (const [id, t] of Object.entries(terrain.walls)) {
    if (id.startsWith('_')) continue;
    map.wallIndex[id] = map.wallTypes.length;
    map.wallTypes.push({ id, ...t });
  }
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const k = r * w + c;
      const ch = data.grid[r][c];
      const leg = data.legend[ch];
      if (!leg) throw new Error(`map: unknown tile "${ch}" at ${c},${r}`);
      map.base[k] = (ground[r * W + c] + ground[r * W + c + 1] + ground[(r + 1) * W + c] + ground[(r + 1) * W + c + 1]) / 4;
      setBlock(map, k, leg.h, leg.kind);
      if (leg.kind === 'spawn') map.spawns[leg.team].push({ x: (c + 0.5) * tile, z: (r + 0.5) * tile });
      if (leg.kind === 'water') map.water[k] = 1;
    }
  }
  if (lay?.spawns) for (const team of [0, 1]) for (const [x, z] of lay.spawns[team]) map.spawns[team].push({ x, z });
  for (const d of data.decks ?? []) {
    const k = d.r * w + d.c;
    const i = map.deckN[k]++;
    if (i > 1) throw new Error(`map: more than two decks at ${d.c},${d.r}`);
    map.deckA[k * 2 + i] = d.y; map.deckB[k * 2 + i] = d.y2 ?? d.y; map.deckAx[k * 2 + i] = d.axis === 'x' ? 1 : d.axis === 'z' ? 2 : 0;
    if (i === 1 && Math.max(map.deckA[k * 2], map.deckB[k * 2]) > Math.max(d.y, d.y2 ?? d.y)) {
      // Keep the lower deck first.
      for (const arr of [map.deckA, map.deckB, map.deckAx]) [arr[k * 2], arr[k * 2 + 1]] = [arr[k * 2 + 1], arr[k * 2]];
    }
  }
  for (const e of data.walls ?? []) {
    const idx = map.wallIndex[e.type];
    if (!idx) throw new Error(`map: unknown wall type ${e.type}`);
    // A wall stands on the ground unless it gives its own base (a bridge's railing).
    if (e.side === 'w') { map.wallW[e.r * W + e.c] = idx; map.wallHpW[e.r * W + e.c] = map.wallTypes[idx].hp ?? 0; if (e.y !== undefined) map.wallYW[e.r * W + e.c] = e.y; }
    else { map.wallN[e.r * w + e.c] = idx; map.wallHpN[e.r * w + e.c] = map.wallTypes[idx].hp ?? 0; if (e.y !== undefined) map.wallYN[e.r * w + e.c] = e.y; }
  }
  for (let k = 0; k < n; k++) refreshTile(map, k);
  for (const l of data.ladders ?? []) map.ladders.push(makeLadder(map, l));
  for (const team of [0, 1]) for (const s of map.spawns[team]) s.y = columnTop(map, s.x, s.z);
  for (const p of map.points) p.y ??= columnTop(map, p.x, p.z);
  return map;
}

function setBlock(map, k, h, kind) {
  map.heights[k] = h;
  map.kinds[k] = kind;
  map.hp[k] = map.terrain.destructible[kind]?.hp ?? 0;
}

function refreshTile(map, k) {
  const W = map.w + 1, c = k % map.w, r = (k - c) / map.w, g = map.ground;
  let m = Math.max(g[r * W + c], g[r * W + c + 1], g[(r + 1) * W + c], g[(r + 1) * W + c + 1]);
  if (map.heights[k] > 0) m = Math.max(m, map.base[k] + map.heights[k]);
  for (let i = 0; i < map.deckN[k]; i++) m = Math.max(m, map.deckA[k * 2 + i], map.deckB[k * 2 + i]);
  map.tileMax[k] = m;
}

function makeLadder(map, l) {
  const t = map.tile;
  const d = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[l.dir];
  const x = (l.c + 0.5) * t, z = (l.r + 0.5) * t;
  // The surface on the far side of the wall the ladder leans on.
  const fx = x + d[0] * t, fz = z + d[1] * t;
  let top = columnTop(map, fx, fz);
  const fk = tileIndex(map, fx, fz);
  for (let i = 0; i < map.deckN[fk]; i++) top = Math.max(top, deckTop(map, fk, i, fx, fz));
  return { c: l.c, r: l.r, dir: l.dir, dx: d[0], dz: d[1], x: x + d[0] * (t / 2 - 0.15), z: z + d[1] * (t / 2 - 0.15), base: columnTop(map, x, z), top };
}

const tileIndex = (map, x, z) => Math.floor(z / map.tile) * map.w + Math.floor(x / map.tile);
const inside = (map, x, z) => x >= 0 && z >= 0 && x < map.width && z < map.depth;

/** Ground height at a point, blended from the tile's corners. */
export function groundAt(map, x, z) {
  const fx = Math.max(0, Math.min(map.w - 1e-6, x / map.tile));
  const fz = Math.max(0, Math.min(map.h - 1e-6, z / map.tile));
  const c = Math.floor(fx), r = Math.floor(fz), u = fx - c, v = fz - r, W = map.w + 1, g = map.ground;
  const i = r * W + c;
  return (g[i] * (1 - u) + g[i + 1] * u) * (1 - v) + (g[i + W] * (1 - u) + g[i + W + 1] * u) * v;
}

/** Top of whatever fills the tile from below: a block's top, or the ground. */
export function columnTop(map, x, z) {
  if (!inside(map, x, z)) return 99;
  const k = tileIndex(map, x, z);
  return map.heights[k] > 0 ? map.base[k] + map.heights[k] : groundAt(map, x, z);
}

/** Old name kept for callers that want "how high is the stuff here". */
export const heightAt = columnTop;

/** Height of deck i of tile k at a point (sloped decks are stairs and ramps). */
export function deckTop(map, k, i, x, z) {
  const a = map.deckA[k * 2 + i], b = map.deckB[k * 2 + i], ax = map.deckAx[k * 2 + i];
  if (!ax || a === b) return a;
  const t = map.tile;
  const f = ax === 1 ? x / t - (k % map.w) : z / t - Math.floor(k / map.w);
  return a + (b - a) * Math.max(0, Math.min(1, f));
}

const SURF = { floor: 0, ceil: 99, level: 0 };

/**
 * The floor under a point: the highest surface at or below `below` (ground,
 * block top or deck), and the ceiling over it. Returns a shared object; copy what you need.
 */
export function surfaceAt(map, x, z, below) {
  if (!inside(map, x, z)) { SURF.floor = 99; SURF.ceil = 99; SURF.level = 0; return SURF; }
  const k = tileIndex(map, x, z);
  const th = map.terrain.deckThick;
  let floor = columnTop(map, x, z), level = 0;
  let ceil = 99;
  for (let i = 0; i < map.deckN[k]; i++) {
    const top = deckTop(map, k, i, x, z);
    if (top <= below && top > floor) { floor = top; level = i + 1; }
  }
  for (let i = 0; i < map.deckN[k]; i++) {
    const bot = deckTop(map, k, i, x, z) - th;
    if (bot > floor + 0.05 && bot < ceil) ceil = bot;
  }
  SURF.floor = floor; SURF.ceil = ceil; SURF.level = level;
  return SURF;
}

/**
 * The highest floor under a soldier's whole footprint (a circle) that is no
 * higher than `below`: block tops and decks the circle overlaps, and the
 * ground at the centre. Standing half on a crate keeps you on the crate.
 */
export function floorUnder(map, x, z, rad, below) {
  const t = map.tile;
  let floor = inside(map, x, z) ? groundAt(map, x, z) : 99;
  const c0 = Math.max(0, Math.floor((x - rad) / t)), c1 = Math.min(map.w - 1, Math.floor((x + rad) / t));
  const r0 = Math.max(0, Math.floor((z - rad) / t)), r1 = Math.min(map.h - 1, Math.floor((z + rad) / t));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const k = r * map.w + c;
      const nx = Math.max(c * t, Math.min(x, (c + 1) * t));
      const nz = Math.max(r * t, Math.min(z, (r + 1) * t));
      if ((x - nx) ** 2 + (z - nz) ** 2 >= rad * rad) continue;
      if (map.heights[k] > 0) {
        const top = map.base[k] + map.heights[k];
        if (top <= below && top > floor) floor = top;
      }
      for (let i = 0; i < map.deckN[k]; i++) {
        const top = deckTop(map, k, i, nx, nz);
        if (top <= below && top > floor) floor = top;
      }
    }
  }
  return floor;
}

/**
 * The cover a wall gives a soldier with feet at `feet`: how high (above the feet) the solid part
 * in front of them reaches before the next window opens, so a window sill counts on any floor of
 * a building. A wall with no opening above the feet counts by its top. Null if nothing useful.
 */
export function wallCover(type, base, feet, u = 0) {
  const rel = feet - base;
  // Only the openings at this spot along the wall (a narrow window has solid wall either side).
  const open = type.open.filter((o) => spans(o, u, u));
  const above = open.filter(([a]) => a > rel + 0.3).sort((p, q) => p[0] - q[0]);
  if (above.length) {
    // The wall must be solid from the feet up to the sill (not an open doorway).
    const sill = above[0][0];
    if (open.some(([a, b]) => a <= rel + 0.3 && b > rel + 0.3)) return null;
    return sill - rel;
  }
  if (open.some(([a, b]) => a <= rel + 0.3 && b > rel + 0.3)) return null;
  return type.h - rel;
}

/**
 * Does an opening ([bottom, top] or [bottom, top, width]) cover the stretch u0 to u1 along the
 * wall, measured from the middle of the edge? Without a width it spans the whole edge.
 */
function spans(o, u0, u1) {
  return o.length < 3 || (u0 >= -o[2] / 2 && u1 <= o[2] / 2);
}

/**
 * Does a wall type have solid parts anywhere between y0 and y1 above its base, over the stretch
 * u0 to u1 along the wall (from the edge's middle; the whole edge when not given)?
 */
export function wallSolid(type, y0, y1, u0 = 0, u1 = 0) {
  if (!type || y1 <= 0 || y0 >= type.h) return false;
  const lo = Math.max(0, y0), hi = Math.min(type.h, y1);
  for (const o of type.open) if (lo >= o[0] && hi <= o[1] && spans(o, u0, u1)) return false;
  return true;
}

export function wallBaseW(map, c, r) {
  const y = map.wallYW[r * (map.w + 1) + c];
  return Number.isNaN(y) ? groundAt(map, c * map.tile, (r + 0.5) * map.tile) : y;
}
export function wallBaseN(map, c, r) {
  const y = map.wallYN[r * map.w + c];
  return Number.isNaN(y) ? groundAt(map, (c + 0.5) * map.tile, r * map.tile) : y;
}

/**
 * Would a soldier standing with feet at `feet` and `stature` tall overlap
 * anything at (x, z)? Things no higher than feet + stepUp are stepped onto.
 */
export function blocked(map, x, z, rad, feet, stature, stepUp) {
  const t = map.tile;
  if (x - rad < 0 || z - rad < 0 || x + rad > map.width || z + rad > map.depth) return true;
  const lo = feet + stepUp, hi = feet + stature;
  const th = map.terrain.deckThick;
  const c0 = Math.floor((x - rad) / t), c1 = Math.floor((x + rad) / t);
  const r0 = Math.floor((z - rad) / t), r1 = Math.floor((z + rad) / t);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const k = r * map.w + c;
      if (map.tileMax[k] <= lo && !map.deckN[k] && !map.water[k]) continue;
      const nx = Math.max(c * t, Math.min(x, (c + 1) * t));
      const nz = Math.max(r * t, Math.min(z, (r + 1) * t));
      if ((x - nx) ** 2 + (z - nz) ** 2 >= rad * rad) continue;
      // Deep water: only crossed on a bridge deck over it; otherwise closed to anyone less than
      // waterClear metres above the water (so you cannot step or jump in from a bank or a quay).
      if (map.water[k] && !(map.deckN[k] && feet >= deckTop(map, k, 0, nx, nz) - 0.3) && feet < map.waterLevel + map.waterClear) return true;
      if (map.heights[k] > 0 && map.base[k] + map.heights[k] > lo) return true;
      for (let i = 0; i < map.deckN[k]; i++) {
        const top = deckTop(map, k, i, nx, nz);
        if (top > lo && top - th < hi) return true;
      }
    }
  }
  if (groundAt(map, x, z) > lo) return true;
  // Edge walls near the circle.
  const reach = rad + map.terrain.wallThick / 2;
  for (let c = Math.ceil((x - reach) / t); c <= Math.floor((x + reach) / t); c++) {
    for (let r = Math.floor((z - reach) / t); r <= Math.floor((z + reach) / t); r++) {
      if (r < 0 || r >= map.h || c < 0 || c > map.w) continue;
      const wi = map.wallW[r * (map.w + 1) + c];
      if (!wi) continue;
      const dz = Math.max(r * t - z, 0, z - (r + 1) * t);
      if ((c * t - x) ** 2 + dz * dz >= reach * reach) continue;
      const b = wallBaseW(map, c, r), mid = (r + 0.5) * t;
      if (wallSolid(map.wallTypes[wi], lo - b, hi - b, Math.max(-t / 2, z - rad - mid), Math.min(t / 2, z + rad - mid))) return true;
    }
  }
  for (let r = Math.ceil((z - reach) / t); r <= Math.floor((z + reach) / t); r++) {
    for (let c = Math.floor((x - reach) / t); c <= Math.floor((x + reach) / t); c++) {
      if (c < 0 || c >= map.w || r < 0 || r > map.h) continue;
      const wi = map.wallN[r * map.w + c];
      if (!wi) continue;
      const dx = Math.max(c * t - x, 0, x - (c + 1) * t);
      if ((r * t - z) ** 2 + dx * dx >= reach * reach) continue;
      const b = wallBaseN(map, c, r), mid = (c + 0.5) * t;
      if (wallSolid(map.wallTypes[wi], lo - b, hi - b, Math.max(-t / 2, x - rad - mid), Math.min(t / 2, x + rad - mid))) return true;
    }
  }
  return false;
}

/** Blocked for a standing soldier on the floor at (x, z)? (Spawning and placing things.) */
export function circleBlocked(map, x, z, rad, feet = null) {
  const f = feet ?? columnTop(map, x, z);
  return blocked(map, x, z, rad, f, 1.8, map.terrain.move.stepUp);
}

/** The first edge wall crossed going from a to b on the ground plane, or null. */
export function wallBetween(map, ax, az, bx, bz) {
  const t = map.tile;
  const ca = Math.floor(ax / t), cb = Math.floor(bx / t), ra = Math.floor(az / t), rb = Math.floor(bz / t);
  if (ca !== cb) {
    const c = Math.max(ca, cb), x = c * t;
    const z = az + (bz - az) * (x - ax) / (bx - ax);
    const r = Math.floor(z / t);
    const wi = r >= 0 && r < map.h ? map.wallW[r * (map.w + 1) + c] : 0;
    if (wi) return { type: map.wallTypes[wi], base: wallBaseW(map, c, r), u: z - (r + 0.5) * t };
  }
  if (ra !== rb) {
    const r = Math.max(ra, rb), z = r * t;
    const x = ax + (bx - ax) * (z - az) / (bz - az);
    const c = Math.floor(x / t);
    const wi = c >= 0 && c < map.w ? map.wallN[r * map.w + c] : 0;
    if (wi) return { type: map.wallTypes[wi], base: wallBaseN(map, c, r), u: x - (c + 0.5) * t };
  }
  return null;
}

/**
 * The first wall edge a soldier at (x, z) facing yaw meets within reach metres:
 * { vertical, idx, type } (vertical: an edge between east and west neighbours), or null.
 */
export function wallEdgeAhead(map, x, z, yaw, reach) {
  const t = map.tile, dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  let c = Math.floor(x / t), r = Math.floor(z / t);
  for (let d = 0.05; d <= reach; d += 0.05) {
    const px = x + dx * d, pz = z + dz * d;
    const c2 = Math.floor(px / t), r2 = Math.floor(pz / t);
    if (c2 !== c && r >= 0 && r < map.h) {
      const idx = r * (map.w + 1) + Math.max(c, c2);
      if (map.wallW[idx]) return { vertical: true, idx, type: map.wallTypes[map.wallW[idx]] };
    }
    if (r2 !== r && c2 >= 0 && c2 < map.w) {
      const idx = Math.max(r, r2) * map.w + c2;
      if (map.wallN[idx]) return { vertical: false, idx, type: map.wallTypes[map.wallN[idx]] };
    }
    c = c2; r = r2;
  }
  return null;
}

/** Turn a wall edge into another type (barricading a door), with that type's strength. */
export function setWall(map, vertical, idx, typeId) {
  const types = vertical ? map.wallW : map.wallN, hps = vertical ? map.wallHpW : map.wallHpN;
  types[idx] = map.wallIndex[typeId];
  hps[idx] = map.wallTypes[types[idx]].hp ?? 0;
  map.version++;
}

/** The ladder whose climbing spot contains (x, z), or null. */
export function ladderAt(map, x, z) {
  const reach = map.terrain.move.ladderReach;
  for (const l of map.ladders) {
    const along = l.dx ? Math.abs(z - l.z) : Math.abs(x - l.x);
    const off = l.dx ? (l.x - x) * l.dx : (l.z - z) * l.dz;
    if (along < 0.8 && off >= -0.1 && off < reach) return l;
  }
  return null;
}

/**
 * Distance along a ray until it hits the ground, a block, a deck, a wall or
 * the map's edge (or maxDist). Direction must be normalised. Walks the grid
 * cell by cell. If `out` is given it receives what was hit and the surface normal.
 */
export function raycast(map, ox, oy, oz, dx, dy, dz, maxDist, out = null) {
  const t = map.tile, w = map.w, W = w + 1;
  let c = Math.floor(ox / t), r = Math.floor(oz / t);
  const stepC = dx > 0 ? 1 : -1, stepR = dz > 0 ? 1 : -1;
  const tDeltaC = Math.abs(dx) < 1e-9 ? Infinity : Math.abs(t / dx);
  const tDeltaR = Math.abs(dz) < 1e-9 ? Infinity : Math.abs(t / dz);
  let tMaxC = Math.abs(dx) < 1e-9 ? Infinity : ((dx > 0 ? (c + 1) * t : c * t) - ox) / dx;
  let tMaxR = Math.abs(dz) < 1e-9 ? Infinity : ((dz > 0 ? (r + 1) * t : r * t) - oz) / dz;
  let tEnter = 0, axis = -1;
  const hit = (tt, kind, nx, ny, nz, extra) => {
    if (out) { out.kind = kind; out.nx = nx; out.ny = ny; out.nz = nz; out.k = extra?.k ?? -1; out.edge = extra?.edge ?? -1; out.vertical = !!extra?.vertical; }
    return tt;
  };
  for (let guard = 0; guard < 1024 && tEnter < maxDist; guard++) {
    if (c < 0 || r < 0 || c >= w || r >= map.h) {
      return hit(tEnter, 'edge', axis === 0 ? -stepC : 0, 0, axis === 1 ? -stepR : 0);
    }
    const tExit = Math.min(tMaxC, tMaxR, maxDist);
    const k = r * w + c;
    const yA = oy + dy * tEnter, yB = oy + dy * tExit;
    if (Math.min(yA, yB) <= map.tileMax[k] + 0.01) {
      const th = map.terrain.deckThick;
      let best = Infinity, kind = '', nx = 0, ny = 0, nz = 0;
      if (map.heights[k] > 0) {
        const top = map.base[k] + map.heights[k];
        if (yA <= top) { best = tEnter; kind = 'block'; nx = axis === 0 ? -stepC : 0; nz = axis === 1 ? -stepR : 0; ny = axis < 0 ? 1 : 0; }
        else if (dy < 0) { const tt = (top - oy) / dy; if (tt <= tExit) { best = tt; kind = 'block'; ny = 1; } }
      } else {
        // Ground: sample along the cell, then narrow down on the first dip below it (flat tiles exactly).
        let prev = tEnter;
        const gc = map.ground, Wd = map.w + 1, g0 = gc[r * Wd + c];
        const flat = g0 === gc[r * Wd + c + 1] && g0 === gc[(r + 1) * Wd + c] && g0 === gc[(r + 1) * Wd + c + 1];
        if (flat) {
          if (yA <= g0) { best = tEnter; kind = 'ground'; ny = 1; }
          else if (dy < 0) { const tt = (g0 - oy) / dy; if (tt <= tExit) { best = tt; kind = 'ground'; ny = 1; } }
        } else if (yA <= groundAt(map, ox + dx * tEnter, oz + dz * tEnter)) { best = tEnter; kind = 'ground'; ny = 1; }
        else {
          for (let s = 1; s <= 4; s++) {
            const tt = tEnter + (tExit - tEnter) * s / 4;
            if (oy + dy * tt <= groundAt(map, ox + dx * tt, oz + dz * tt)) {
              let a = prev, b = tt;
              for (let i = 0; i < 16; i++) {
                const m = (a + b) / 2;
                if (oy + dy * m <= groundAt(map, ox + dx * m, oz + dz * m)) b = m; else a = m;
              }
              best = b; kind = 'ground'; ny = 1;
              break;
            }
            prev = tt;
          }
        }
      }
      for (let i = 0; i < map.deckN[k]; i++) {
        const sA = deckTop(map, k, i, ox + dx * tEnter, oz + dz * tEnter);
        const sB = deckTop(map, k, i, ox + dx * tExit, oz + dz * tExit);
        const uA = yA - sA, uB = yB - sB;
        let tt = Infinity, up = 1;
        if (uA <= 0 && uA >= -th) tt = tEnter;
        else if (uA > 0 && uB <= 0) tt = tEnter + (tExit - tEnter) * uA / (uA - uB);
        else if (uA < -th && uB >= -th) { tt = tEnter + (tExit - tEnter) * (-th - uA) / (uB - uA); up = -1; }
        if (tt < best) { best = tt; kind = 'deck'; nx = 0; ny = up; nz = 0; }
      }
      if (best < Infinity) return hit(best, kind, nx, ny, nz, { k });
    }
    if (tExit >= maxDist) break;
    if (tMaxC < tMaxR) {
      const ec = stepC > 0 ? c + 1 : c;
      const idx = r * W + ec;
      const wi = ec >= 0 && ec <= w ? map.wallW[idx] : 0;
      if (wi) {
        const y = oy + dy * tMaxC, u = oz + dz * tMaxC - (r + 0.5) * t;
        const b = wallBaseW(map, ec, r);
        if (wallSolid(map.wallTypes[wi], y - b - 1e-4, y - b + 1e-4, u, u)) return hit(tMaxC, 'wall', -stepC, 0, 0, { edge: idx, vertical: true });
      }
      c += stepC; tEnter = tMaxC; tMaxC += tDeltaC; axis = 0;
    } else {
      const er = stepR > 0 ? r + 1 : r;
      const idx = er * w + c;
      const wi = er >= 0 && er <= map.h ? map.wallN[idx] : 0;
      if (wi) {
        const y = oy + dy * tMaxR, u = ox + dx * tMaxR - (c + 0.5) * t;
        const b = wallBaseN(map, c, er);
        if (wallSolid(map.wallTypes[wi], y - b - 1e-4, y - b + 1e-4, u, u)) return hit(tMaxR, 'wall', 0, 0, -stepR, { edge: idx, vertical: false });
      }
      r += stepR; tEnter = tMaxR; tMaxR += tDeltaR; axis = 1;
    }
  }
  return maxDist;
}

/** Is there a clear line between two points? */
export function lineClear(map, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  return raycast(map, ax, ay, az, dx / len, dy / len, dz / len, len) >= len - 0.05;
}

/** Put a block on a tile (or clear it with h 0), keeping hit points and heights in step. */
export function setTile(map, k, h, kind) {
  setBlock(map, k, h, kind);
  refreshTile(map, k);
  map.version++;
  map.changed.push(k);
}

/** Damage breakable cover on a tile. Returns true if it broke. */
export function damageTile(map, k, amount) {
  if (!(map.hp[k] > 0)) return false;
  map.hp[k] -= amount;
  if (map.hp[k] > 0) return false;
  const d = map.terrain.debris;
  setTile(map, k, d.h, d.kind);
  return true;
}

/** Damage a breakable edge wall. Returns true if it broke. */
export function damageWall(map, vertical, idx, amount) {
  const types = vertical ? map.wallW : map.wallN;
  const hps = vertical ? map.wallHpW : map.wallHpN;
  if (!(hps[idx] > 0)) return false;
  hps[idx] -= amount;
  if (hps[idx] > 0) return false;
  const into = map.wallTypes[types[idx]].into;
  types[idx] = into ? map.wallIndex[into] : 0;
  hps[idx] = into ? map.wallTypes[types[idx]].hp ?? 0 : 0;
  map.version++;
  // The two tiles either side of the wall.
  if (vertical) { const r = Math.floor(idx / (map.w + 1)), c = idx % (map.w + 1); if (c > 0) map.changed.push(r * map.w + c - 1); if (c < map.w) map.changed.push(r * map.w + c); }
  else { const r = Math.floor(idx / map.w), c = idx % map.w; if (r > 0) map.changed.push((r - 1) * map.w + c); if (r < map.h) map.changed.push(r * map.w + c); }
  return true;
}

/** Tiles with breakable cover and breakable walls within a radius (for explosions). */
export function breakablesNear(map, x, z, radius) {
  const t = map.tile, out = [];
  const c0 = Math.max(0, Math.floor((x - radius) / t)), c1 = Math.min(map.w - 1, Math.floor((x + radius) / t));
  const r0 = Math.max(0, Math.floor((z - radius) / t)), r1 = Math.min(map.h - 1, Math.floor((z + radius) / t));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const k = r * map.w + c;
      if (map.hp[k] > 0) out.push({ tile: k, d: Math.hypot((c + 0.5) * t - x, (r + 0.5) * t - z) });
      const iw = r * (map.w + 1) + c;
      if (map.wallHpW[iw] > 0) out.push({ edge: iw, vertical: true, d: Math.hypot(c * t - x, (r + 0.5) * t - z) });
      const iN = r * map.w + c;
      if (map.wallHpN[iN] > 0) out.push({ edge: iN, vertical: false, d: Math.hypot((c + 0.5) * t - x, r * t - z) });
    }
  }
  return out.filter((b) => b.d <= radius);
}


/** Is this spot deep water at the soldier's feet (in the river, not on a bridge over it)? */
export function inDeepWater(map, x, z, feet) {
  if (!inside(map, x, z)) return false;
  const k = tileIndex(map, x, z);
  return map.water[k] === 1 && feet < map.waterLevel + 0.2;
}

/** Is a point inside a rectangle [x0, z0, x1, z1]? */
export function inRect(rect, x, z) {
  return x >= rect[0] && x <= rect[2] && z >= rect[1] && z <= rect[3];
}
