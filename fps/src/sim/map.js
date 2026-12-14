// The shooter's ground: a grid of tiles, each with a height. Rules only, no screen.
//
// Movement treats any tile at least half a metre high as solid. Bullets and
// sight lines use the real heights, so a crate (1 m) hides a crouching soldier
// but not a standing one, and a prefab wall (3.2 m) hides everyone.

const SOLID = 0.5;

export function buildMap(data) {
  const tile = data.tile;
  const h = data.grid.length;
  const w = data.grid[0].length;
  const heights = new Float32Array(w * h);
  const kinds = new Array(w * h);
  const spawns = [[], []];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ch = data.grid[r][c];
      const leg = data.legend[ch];
      if (!leg) throw new Error(`map: unknown tile "${ch}" at ${c},${r}`);
      heights[r * w + c] = leg.h;
      kinds[r * w + c] = leg.kind;
      if (leg.kind === 'spawn') spawns[leg.team].push({ x: (c + 0.5) * tile, z: (r + 0.5) * tile });
    }
  }
  return {
    tile, w, h, width: w * tile, depth: h * tile, heights, kinds, spawns,
    points: data.points.map((p) => ({ ...p })),
    grid: data.grid,
  };
}

/** Height of the tile under a world position (outside the map counts as a tall wall). */
export function heightAt(map, x, z) {
  const c = Math.floor(x / map.tile);
  const r = Math.floor(z / map.tile);
  if (c < 0 || r < 0 || c >= map.w || r >= map.h) return 99;
  return map.heights[r * map.w + c];
}

export function tileSolid(map, c, r) {
  if (c < 0 || r < 0 || c >= map.w || r >= map.h) return true;
  return map.heights[r * map.w + c] >= SOLID;
}

/** Does a circle at (x, z) overlap any solid tile? */
export function circleBlocked(map, x, z, rad) {
  const t = map.tile;
  const c0 = Math.floor((x - rad) / t), c1 = Math.floor((x + rad) / t);
  const r0 = Math.floor((z - rad) / t), r1 = Math.floor((z + rad) / t);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (!tileSolid(map, c, r)) continue;
      const nx = Math.max(c * t, Math.min(x, (c + 1) * t));
      const nz = Math.max(r * t, Math.min(z, (r + 1) * t));
      if ((x - nx) ** 2 + (z - nz) ** 2 < rad * rad) return true;
    }
  }
  return false;
}

/**
 * Distance along a ray until it hits the ground, a tile or the map's edge
 * (or maxDist). Direction must be normalised. Walks the grid cell by cell.
 */
export function raycast(map, ox, oy, oz, dx, dy, dz, maxDist) {
  let best = maxDist;
  if (dy < -1e-6) best = Math.min(best, -oy / dy);
  const t = map.tile;
  let c = Math.floor(ox / t), r = Math.floor(oz / t);
  const stepC = dx > 0 ? 1 : -1, stepR = dz > 0 ? 1 : -1;
  const tDeltaC = Math.abs(dx) < 1e-9 ? Infinity : Math.abs(t / dx);
  const tDeltaR = Math.abs(dz) < 1e-9 ? Infinity : Math.abs(t / dz);
  let tMaxC = Math.abs(dx) < 1e-9 ? Infinity : ((dx > 0 ? (c + 1) * t : c * t) - ox) / dx;
  let tMaxR = Math.abs(dz) < 1e-9 ? Infinity : ((dz > 0 ? (r + 1) * t : r * t) - oz) / dz;
  let tEnter = 0;
  for (let guard = 0; guard < 512 && tEnter < best; guard++) {
    const tExit = Math.min(tMaxC, tMaxR);
    const out = c < 0 || r < 0 || c >= map.w || r >= map.h;
    if (out) return Math.min(best, tEnter);
    const hgt = map.heights[r * map.w + c];
    if (hgt > 0) {
      const y0 = oy + dy * tEnter;
      if (y0 <= hgt) return Math.min(best, tEnter);
      if (dy < 0) {
        const tTop = (hgt - oy) / dy;
        if (tTop <= tExit) return Math.min(best, tTop);
      }
    }
    if (tMaxC < tMaxR) { c += stepC; tEnter = tMaxC; tMaxC += tDeltaC; }
    else { r += stepR; tEnter = tMaxR; tMaxR += tDeltaR; }
  }
  return best;
}

/** Is there a clear line between two points? */
export function lineClear(map, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  return raycast(map, ax, ay, az, dx / len, dy / len, dz / len, len) >= len - 0.05;
}
