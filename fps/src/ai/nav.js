// How bots find their way over height: every tile has up to three places to
// stand (the ground or a block's top, and up to two decks above), and links
// join places a soldier can actually get between: walking (up a step, down a
// drop short of a hurtful fall), jumping onto something about chest high, or
// climbing a ladder. Walls and doors are respected. Rebuilt when the map
// changes (cover built or broken).

import { columnTop, deckTop, wallBetween, wallSolid } from '../sim/map.js';

export const WALK = 0, JUMP = 1, LADDER = 2;

export function buildNav(map) {
  const tm = map.terrain.move;
  const th = map.terrain.deckThick;
  const { w, h, tile: t } = map;
  const n = w * h * 3;
  const y = new Float32Array(n).fill(NaN);
  const crouch = new Uint8Array(n);
  const W = w + 1, g = map.ground;
  // Where a node's surface is at a point inside its tile.
  const levelY = (k, L, x, z) => (L === 0 ? columnTop(map, x, z) : deckTop(map, k, L - 1, x, z));
  const nodesOf = (r, c) => {
    {
      const k = r * w + c, cx = (c + 0.5) * t, cz = (r + 0.5) * t;
      for (let L = 0; L < 3; L++) { y[k * 3 + L] = NaN; crouch[k * 3 + L] = 0; }
      for (let L = 0; L <= map.deckN[k]; L++) {
        // Deep water is no place to stand (bridges over it are decks, so L > 0).
        if (L === 0 && map.water?.[k]) continue;
        const sy = levelY(k, L, cx, cz);
        if (L === 0 && map.heights[k] <= 0) {
          const cs = [g[r * W + c], g[r * W + c + 1], g[(r + 1) * W + c], g[(r + 1) * W + c + 1]];
          if (Math.max(...cs) - Math.min(...cs) > tm.maxSlope * t) continue;
        }
        let ceil = 99;
        for (let i = 0; i < map.deckN[k]; i++) {
          const bot = deckTop(map, k, i, cx, cz) - th;
          if (bot > sy + 0.05) ceil = Math.min(ceil, bot);
        }
        const room = ceil - sy;
        if (room < tm.crouchClear) continue;
        y[k * 3 + L] = sy;
        crouch[k * 3 + L] = room < tm.standClear ? 1 : 0;
      }
    }
  };
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) nodesOf(r, c);
  const out = Array.from({ length: n }, () => []);
  const jumpUp = 1.4, dropDown = tm.fall.safe - 0.6, bodyHalf = 0.4;
  const wallBlocks = (ax, az, bx, bz, feet, tall) => {
    const wl = wallBetween(map, ax, az, bx, bz);
    // A body's width either side of where the route crosses the wall must fit the opening.
    return !!wl && wallSolid(wl.type, feet + tm.stepUp - wl.base, feet + tall - wl.base, wl.u - bodyHalf, wl.u + bodyHalf);
  };
  const linksOf = (r, c) => {
    {
      const k = r * w + c, cx = (c + 0.5) * t, cz = (r + 0.5) * t;
      for (let L = 0; L < 3; L++) {
        const a = k * 3 + L;
        out[a] = [];
        if (Number.isNaN(y[a])) continue;
        for (let oz = -1; oz <= 1; oz++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (!ox && !oz) continue;
            const nc = c + ox, nr = r + oz;
            if (nc < 0 || nr < 0 || nc >= w || nr >= h) continue;
            const nk = nr * w + nc;
            const ex = cx + ox * t * 0.49, ez = cz + oz * t * 0.49;
            const fx = (nc + 0.5) * t - ox * t * 0.49, fz = (nr + 0.5) * t - oz * t * 0.49;
            const ha = levelY(k, L, ex, ez);
            for (let L2 = 0; L2 < 3; L2++) {
              const b = nk * 3 + L2;
              if (Number.isNaN(y[b])) continue;
              const hb = levelY(nk, L2, fx, fz);
              const up = hb - ha;
              let type;
              if (up <= tm.stepUp + 0.05 && -up <= dropDown) type = WALK;
              else if (up > 0 && up <= jumpUp && !ox !== !oz) type = JUMP;
              else continue;
              const tall = crouch[a] || crouch[b] ? 1.2 : 1.8;
              const top = Math.max(ha, hb);
              if (ox && oz) {
                // Diagonals only across open, level ground: both side tiles must be standable at this height and wall free.
                if (type !== WALK) continue;
                let ok = true;
                for (const [sc, sr] of [[nc, r], [c, nr]]) {
                  const sk = sr * w + sc;
                  let found = false;
                  for (let L3 = 0; L3 < 3; L3++) {
                    const sy = y[sk * 3 + L3];
                    if (!Number.isNaN(sy) && Math.abs(sy - top) <= tm.stepUp) found = true;
                  }
                  const sx = (sc + 0.5) * t, sz = (sr + 0.5) * t;
                  if (!found || wallBlocks(cx, cz, sx, sz, top, tall) || wallBlocks(sx, sz, (nc + 0.5) * t, (nr + 0.5) * t, top, tall)) ok = false;
                }
                if (!ok) continue;
              } else if (wallBlocks(cx, cz, (nc + 0.5) * t, (nr + 0.5) * t, top, tall)) continue;
              // Not into a slab of the other tile's deck at head height.
              let headHit = false;
              for (let i = 0; i < map.deckN[nk]; i++) {
                const bot = deckTop(map, nk, i, fx, fz) - th;
                if (bot > hb + 0.05 && bot < hb + (crouch[b] ? 1.2 : 1.7)) headHit = true;
              }
              if (headHit && !crouch[b]) continue;
              const cost = (ox && oz ? 1.414 : 1) + (type === JUMP ? 1.5 : 0) + (crouch[b] ? 0.8 : 0) + Math.max(0, -up) * 0.2;
              out[a].push(b, cost, type);
            }
          }
        }
      }
    }
  };
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) linksOf(r, c);
  // Ladders: from the foot of the ladder to the roof or deck at its top, and back down.
  for (const l of map.ladders) {
    const a = (l.r * w + l.c) * 3;
    const tk = (l.r + l.dz) * w + (l.c + l.dx);
    for (let L = 0; L < 3; L++) {
      const b = tk * 3 + L;
      if (Number.isNaN(y[b]) || Number.isNaN(y[a]) || Math.abs(y[b] - l.top) > 0.4) continue;
      const cost = 2 + (l.top - l.base) * 0.6;
      out[a].push(b, cost, LADDER);
      out[b].push(a, cost * 0.5, WALK);
    }
  }
  const inn = Array.from({ length: n }, () => []);
  for (let a = 0; a < n; a++) for (let i = 0; i < out[a].length; i += 3) inn[out[a][i]].push(a, out[a][i + 1]);
  return { y, crouch, out, inn, map, version: map.version, seen: map.changed?.length ?? 0, nodesOf, linksOf, built: map.version };
}

/**
 * Bring the links up to date after cover was built or broken on a few tiles: only the
 * places on those tiles and the links within two tiles of them are worked out again (a big
 * map's full rebuild takes a fifth of a second). Returns false when a full rebuild is
 * needed instead (too many changes, or a ladder nearby).
 */
export function patchNav(nav, maxTiles = 48) {
  const { map } = nav;
  const changed = map.changed ? map.changed.slice(nav.seen) : null;
  if (!changed || !changed.length || changed.length > maxTiles) return false;
  const { w, h } = map;
  const tiles = new Set(changed);
  for (const l of map.ladders) {
    for (const k of tiles) {
      const c = k % w, r = (k - c) / w;
      if (Math.abs(l.c - c) <= 3 && Math.abs(l.r - r) <= 3) return false;
    }
  }
  for (const k of tiles) { const c = k % w; nav.nodesOf((k - c) / w, c); }
  const near = new Set();
  for (const k of tiles) {
    const c = k % w, r = (k - c) / w;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const nc = c + dc, nr = r + dr;
      if (nc >= 0 && nr >= 0 && nc < w && nr < h) near.add(nr * w + nc);
    }
  }
  // Take the old links of those places out of the reverse lists, work them out again, put them back.
  for (const k of near) {
    for (let L = 0; L < 3; L++) {
      const a = k * 3 + L;
      for (let i = 0; i < nav.out[a].length; i += 3) {
        const inn = nav.inn[nav.out[a][i]];
        for (let j = 0; j < inn.length; j += 2) if (inn[j] === a) { inn.splice(j, 2); break; }
      }
    }
  }
  for (const k of near) { const c = k % w; nav.linksOf((k - c) / w, c); }
  for (const k of near) {
    for (let L = 0; L < 3; L++) {
      const a = k * 3 + L;
      for (let i = 0; i < nav.out[a].length; i += 3) nav.inn[nav.out[a][i]].push(a, nav.out[a][i + 1]);
    }
  }
  nav.version = map.version;
  nav.seen = map.changed.length;
  nav.packed = null;
  return true;
}

/** The node a soldier stands on: their tile, at the level nearest their feet. -1 if none. */
export function nodeAt(nav, x, feet, z) {
  const { map } = nav;
  const c = Math.floor(x / map.tile), r = Math.floor(z / map.tile);
  if (c < 0 || r < 0 || c >= map.w || r >= map.h) return -1;
  const k = r * map.w + c;
  let best = -1, bd = Infinity;
  for (let L = 0; L < 3; L++) {
    const v = nav.y[k * 3 + L];
    if (Number.isNaN(v)) continue;
    const d = Math.abs(v - feet) + (v > feet + 0.7 ? 10 : 0);
    if (d < bd) { bd = d; best = k * 3 + L; }
  }
  return best;
}

/** The nearest node to a goal point, searching outward if the goal sits inside something. */
export function goalNode(nav, x, gy, z) {
  const { map } = nav;
  const c0 = Math.floor(x / map.tile), r0 = Math.floor(z / map.tile);
  for (let rad = 0; rad < 6; rad++) {
    let best = -1, bd = Infinity;
    for (let r = r0 - rad; r <= r0 + rad; r++) {
      for (let c = c0 - rad; c <= c0 + rad; c++) {
        if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== rad || c < 0 || r < 0 || c >= map.w || r >= map.h) continue;
        for (let L = 0; L < 3; L++) {
          const v = nav.y[(r * map.w + c) * 3 + L];
          if (Number.isNaN(v)) continue;
          const d = Math.abs(v - gy) + rad;
          if (d < bd) { bd = d; best = (r * map.w + c) * 3 + L; }
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/**
 * Cost to reach the goal node from every node (Dijkstra over the links, run backwards),
 * searching no further than maxCost (nodes beyond keep 1e9). Arr picks the number type
 * (Float32Array halves the memory on large maps).
 */
export function fieldTo(nav, goal, maxCost = Infinity, Arr = Float64Array) {
  const n = nav.y.length;
  // Worked out in full precision, then stored in the type asked for.
  const f = (nav.work && nav.work.length === n ? nav.work : (nav.work = new Float64Array(n))).fill(1e9);
  if (goal < 0) return Arr === Float64Array ? f.slice() : Arr.from(f);
  const { start, to, cost } = packed(nav);
  f[goal] = 0;
  const heap = HEAP.reset();
  heap.push(0, goal);
  while (heap.size) {
    const d = heap.topKey(), a = heap.pop();
    if (d > f[a]) continue;
    for (let i = start[a], e = start[a + 1]; i < e; i++) {
      const b = to[i], nd = d + cost[i];
      if (nd < f[b] && nd <= maxCost) { f[b] = nd; heap.push(nd, b); }
    }
  }
  return Arr === Float64Array ? f.slice() : Arr.from(f);
}

/**
 * Cost to reach every node from the start node (Dijkstra over the links, forwards), searching
 * no further than maxCost. Nodes not reached keep 1e9.
 */
export function fieldFrom(nav, start, maxCost = Infinity) {
  const n = nav.y.length;
  const f = new Float64Array(n).fill(1e9);
  if (start < 0) return f;
  f[start] = 0;
  const heap = HEAP.reset();
  heap.push(0, start);
  while (heap.size) {
    const d = heap.topKey(), a = heap.pop();
    if (d > f[a]) continue;
    const list = nav.out[a];
    for (let i = 0; i < list.length; i += 3) {
      const b = list[i], nd = d + list[i + 1];
      if (nd < f[b] && nd <= maxCost) { f[b] = nd; heap.push(nd, b); }
    }
  }
  return f;
}

/**
 * The reverse links packed into flat typed arrays (much quicker to search than lists of
 * lists), made when first needed and again after the links are patched.
 */
export function packed(nav) {
  if (nav.packed) return nav.packed;
  const n = nav.inn.length;
  const start = new Int32Array(n + 1);
  for (let a = 0; a < n; a++) start[a + 1] = start[a] + nav.inn[a].length / 2;
  const to = new Int32Array(start[n]), cost = new Float64Array(start[n]);
  for (let a = 0; a < n; a++) {
    const list = nav.inn[a];
    for (let i = 0, j = start[a]; i < list.length; i += 2, j++) { to[j] = list[i]; cost[j] = list[i + 1]; }
  }
  nav.packed = { start, to, cost };
  return nav.packed;
}

/** A binary heap of (cost, node) pairs in typed arrays, shared and reused (no garbage per search). */
class Heap {
  constructor() { this.keys = new Float64Array(1024); this.vals = new Int32Array(1024); this.size = 0; }
  reset() { this.size = 0; return this; }
  push(k, v) {
    if (this.size === this.keys.length) {
      const k2 = new Float64Array(this.size * 2); k2.set(this.keys); this.keys = k2;
      const v2 = new Int32Array(this.size * 2); v2.set(this.vals); this.vals = v2;
    }
    const K = this.keys, V = this.vals;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      // Ties go to the earlier entry's place, as the old heap did, so routes stay the same.
      if (K[p] <= k) break;
      K[i] = K[p]; V[i] = V[p]; i = p;
    }
    K[i] = k; V[i] = v;
  }
  topKey() { return this.keys[0]; }
  pop() {
    const K = this.keys, V = this.vals;
    const top = V[0];
    const n = --this.size;
    if (n > 0) {
      const k = K[n], v = V[n];
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = -1, mk = k;
        if (l < n && K[l] < mk) { m = l; mk = K[l]; }
        if (r < n && K[r] < mk) { m = r; mk = K[r]; }
        if (m < 0) break;
        K[i] = K[m]; V[i] = V[m]; i = m;
      }
      K[i] = k; V[i] = v;
    }
    return top;
  }
}
const HEAP = new Heap();
