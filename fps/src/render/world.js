// Builds the 3D battlefield from a map grid: the painted ground, every building
// and prop drawn in code from simple shapes, a sky dome with a sun, and a
// mountain range round the horizon. The look of the habs, bunkers, fuel tanks,
// sandbags, tank traps and uplink mast follows the Siege Line fortifications.
// Everything is merged into a few large meshes per material so the scene stays
// quick to draw. Presentation only.

import { fxRandom } from './fxRandom.js';
import { texture, hexA } from './textures.js';
import { weather, setWeathering } from './weathering.js';

import { groundAt, wallBaseW, wallBaseN } from '../sim/map.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** Collects shapes by material, then merges each material's shapes into one mesh. */
class Batch {
  constructor() { this.parts = new Map(); this.lift = 0; }

  add(mat, geo, m) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    // Everything drawn for a tile sits on that tile's ground (set lift before drawing it).
    if (this.lift) g.translate(0, this.lift, 0);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return g;
  }

  /** Add a shape at a position, turned (rx, ry, rz) and scaled. */
  put(mat, geo, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
    return this.add(mat, geo, m);
  }

  /** A thin bar from a to b. */
  bar(mat, a, b, r, geo) {
    const d = b.clone().sub(a);
    const len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(r, len, r));
    this.add(mat, geo, m);
  }

  build(parent, shadows = true) {
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(merge(list), mat);
      mesh.castShadow = shadows && !mat.userData.noShadow;
      mesh.receiveShadow = true;
      parent.add(mesh);
      for (const g of list) g.dispose();
    }
  }
}

function merge(list) {
  let count = 0;
  for (const g of list) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  let o = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

const BREAKABLE = new Set(['crate', 'solar', 'barrier', 'pipe', 'sandbag', 'debris']);

/** Cover that can be shot or blown apart: crates, solar panels, barriers, pipes, sandbags, and what is left of them. */
function drawBreakables(B, map, at, mt) {
  const { crateTones, solarMat, metalMat, barrierMat, jersey, pipeRust, pipeYellow, darkMetal, concreteMat, bagMat, bagGeo, ruinMat, along } = mt;
  const t = map.tile;
  for (let r = 0; r < map.h; r++) {
    for (let c = 0; c < map.w; c++) {
      const kind = map.kinds[r * map.w + c];
      if (!BREAKABLE.has(kind)) continue;
      const [x, z] = at(c, r);
      B.lift = map.base[r * map.w + c];
      if (kind === 'crate') {
        const tone = crateTones[Math.floor(hash(c, r, 2) * crateTones.length)];
        const m = lambert(`crate:${tone}`, { map: texture('crate', { tone }) });
        const ry = (hash(c, r, 3) - 0.5) * 0.4;
        B.put(m, G.box, x, 0.53, z, ry, 1.75, 0.9, 1.75);
        B.put(lambert('pallet', { color: '#6b5236' }), G.box, x, 0.04, z, ry, 1.85, 0.08, 1.85);
      } else if (kind === 'solar') {
        B.put(solarMat, G.box, x, 0.75, z, 0, 1.9, 0.06, 1.5, -0.45);
        B.put(metalMat, G.box, x, 0.71, z + 0.03, 0, 1.94, 0.04, 1.56, -0.45);
        for (const s of [-0.7, 0.7]) B.put(metalMat, G.box, x + s, 0.35, z + 0.1, 0, 0.08, 0.7, 0.08);
      } else if (kind === 'barrier') {
        B.put(barrierMat, jersey, x, 0, z, along(c, r, kind) ? Math.PI / 2 : 0, 1, 1, t - 0.04);
      } else if (kind === 'pipe') {
        const ax = along(c, r, kind);
        for (const [y, rad, m] of [[0.36, 0.24, pipeRust], [0.88, 0.16, pipeYellow]]) {
          B.bar(m, V(x - (ax ? t / 2 : 0), y, z - (ax ? 0 : t / 2)), V(x + (ax ? t / 2 : 0), y, z + (ax ? 0 : t / 2)), rad, G.cyl);
        }
        const fx = ax ? t * 0.48 : 0, fz = ax ? 0 : t * 0.48;
        B.bar(darkMetal, V(x + fx - (ax ? 0.04 : 0), 0.36, z + fz - (ax ? 0 : 0.04)), V(x + fx + (ax ? 0.04 : 0), 0.36, z + fz + (ax ? 0 : 0.04)), 0.3, G.cyl);
        B.put(concreteMat, G.box, x, 0.3, z, ax ? 0 : Math.PI / 2, 0.3, 0.6, 0.9);
      } else if (kind === 'sandbag') {
        const ax = along(c, r, kind);
        for (let row = 0; row < 4; row++) {
          const y = 0.12 + row * 0.24;
          for (let i = 0; i < 5; i++) {
            const u = ((i + (row % 2 ? 0 : 0.5)) / 4.5 - 0.5) * t;
            if (Math.abs(u) > t / 2) continue;
            const j = hash(c, r, row * 10 + i);
            B.put(bagMat, bagGeo, x + (ax ? u : 0), y, z + (ax ? 0 : u), (ax ? 0 : Math.PI / 2) + (j - 0.5) * 0.2, 0.26, 0.14, 0.4 - row * 0.03);
          }
        }
      } else if (kind === 'debris') {
        for (let i = 0; i < 7; i++) {
          const a = hash(c, r, i + 60), b = hash(c, r, i + 80), sz = 0.18 + hash(c, r, i + 99) * 0.25;
          B.put(i % 2 ? concreteMat : ruinMat, i % 3 ? G.rock : G.box, x + (a - 0.5) * 1.6, sz * 0.35, z + (b - 0.5) * 1.6, a * 6, sz * 1.5, sz * 0.7, sz * 1.2, b, a);
        }
      }
    }
  }
  B.lift = 0;
}

/** The ground as one mesh following the height at every tile corner. */
function groundGeometry(map) {
  const W = map.w + 1, H = map.h + 1, t = map.tile;
  const pos = new Float32Array(W * H * 3), uv = new Float32Array(W * H * 2), idx = [];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const v = j * W + i;
      pos.set([i * t, map.ground[v], j * t], v * 3);
      uv.set([i / map.w, 1 - j / map.h], v * 2);
      if (i < map.w && j < map.h) idx.push(v, v + W, v + 1, v + 1, v + W, v + W + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Rock faces along the map's edge wherever the ground drops below the plain outside. */
function edgeSkirt(map) {
  const t = map.tile, W = map.w + 1, pos = [];
  const g = (i, j) => map.ground[j * W + i];
  const quad = (ax, az, ay, bx, bz, by) => {
    if (ay >= -0.02 && by >= -0.02) return;
    pos.push(ax, ay, az, bx, by, bz, bx, 0, bz, ax, ay, az, bx, 0, bz, ax, 0, az);
  };
  for (let i = 0; i < map.w; i++) {
    quad(i * t, 0, g(i, 0), (i + 1) * t, 0, g(i + 1, 0));
    quad(i * t, map.depth, g(i, map.h), (i + 1) * t, map.depth, g(i + 1, map.h));
  }
  for (let j = 0; j < map.h; j++) {
    quad(0, j * t, g(0, j), 0, (j + 1) * t, g(0, j + 1));
    quad(map.width, j * t, g(map.w, j), map.width, (j + 1) * t, g(map.w, j + 1));
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Floors, roofs, bridges and stairs. */
function drawDecks(B, map, m) {
  const t = map.tile, th = map.terrain.deckThick;
  B.lift = 0;
  for (let r = 0; r < map.h; r++) {
    for (let c = 0; c < map.w; c++) {
      const k = r * map.w + c;
      const x = (c + 0.5) * t, z = (r + 0.5) * t;
      for (let i = 0; i < map.deckN[k]; i++) {
        const a = map.deckA[k * 2 + i], b = map.deckB[k * 2 + i], ax = map.deckAx[k * 2 + i];
        if (ax && a !== b) {
          // Stairs: six steps across the tile.
          for (let s = 0; s < 6; s++) {
            const top = a + (b - a) * (s + 1) / 6, u = ((s + 0.5) / 6 - 0.5) * t;
            B.put(m.trimMat, G.box, x + (ax === 1 ? u : 0), top - th / 2, z + (ax === 2 ? u : 0), 0, ax === 1 ? t / 6 : t - 0.1, th, ax === 2 ? t / 6 : t - 0.1);
          }
          continue;
        }
        const bridge = map.kinds[k] !== 'floor' && a - groundAt(map, x, z) > 1.5;
        const roof = map.kinds[k] === 'floor' && i === map.deckN[k] - 1;
        B.put(bridge ? m.metalMat : m.concreteMat, G.box, x, a - th / 2, z, 0, t + 0.02, th, t + 0.02);
        if (roof) B.put(m.roofMat, G.box, x, a + 0.01, z, 0, t + 0.02, 0.02, t + 0.02);
        if (bridge) B.put(m.darkMetal, G.box, x, a - th - 0.25, z, 0, 0.3, 0.5, t + 0.02);
        // Raised platforms, catwalks and bridges stand on legs at their corners.
        if (map.kinds[k] !== 'floor' && a - groundAt(map, x, z) > 1.5) {
          for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const px = x + ox * (t / 2 - 0.12), pz = z + oz * (t / 2 - 0.12), g0 = groundAt(map, px, pz);
            if (a - th - g0 > 0.3) B.put(m.darkMetal, G.box, px, (g0 + a - th) / 2, pz, 0, 0.14, a - th - g0, 0.14);
          }
        }
      }
    }
  }
}

/** Ladders: two rails and rungs against the wall. */
function drawLadders(B, map, rail, rung) {
  B.lift = 0;
  for (const l of map.ladders) {
    const sx = l.dz ? 1 : 0, sz = l.dx ? 1 : 0;
    const top = l.top + 0.9;
    for (const s of [-0.24, 0.24]) {
      B.put(rail, G.box, l.x + sx * s + l.dx * 0.05, (l.base + top) / 2, l.z + sz * s + l.dz * 0.05, 0, 0.05, top - l.base, 0.05);
    }
    for (let y = l.base + 0.3; y < l.top + 0.1; y += 0.3) {
      B.put(rung, G.box, l.x + l.dx * 0.05, y, l.z + l.dz * 0.05, 0, sx ? 0.5 : 0.04, 0.04, sz ? 0.5 : 0.04);
    }
  }
}

/** Edge walls: the solid parts between doors and windows, with frames; railings, fences and boarded walls. */
function drawWalls(B, map, m) {
  const t = map.tile;
  const wallMat = lambert(`bwall:${m.lit}`, { map: texture('panel', { kind: 'plain', lit: m.lit, n: 3 }) });
  const boards = lambert('boards', { color: '#6e5638' });
  const fenceMat = lambert('fence', { map: texture('corr'), color: '#8a8f92' });
  B.lift = 0;
  const one = (typeIdx, base, x, z, alongX) => {
    const ty = map.wallTypes[typeIdx];
    if (!ty) return;
    let off = 0;
    const put = (mt, y0, y1, thick, len = t) => B.put(mt, G.box, x + (alongX ? off : 0), base + (y0 + y1) / 2, z + (alongX ? 0 : off), 0, alongX ? len : thick, y1 - y0, alongX ? thick : len);
    if (ty.id === 'rail') {
      for (const y of [0.5, 0.98]) put(m.darkMetal, y - 0.03, y + 0.03, 0.06);
      for (const u of [-0.95, 0, 0.95]) B.put(m.darkMetal, G.box, x + (alongX ? u : 0), base + 0.5, z + (alongX ? 0 : u), 0, 0.06, 1, 0.06);
      return;
    }
    const mt = ty.id.includes('ence') ? fenceMat : ty.id === 'plank' || ty.id === 'breach' || ty.boards ? boards : wallMat;
    const thick = mt === fenceMat ? 0.08 : map.terrain.wallThick;
    // Openings with a width (a door or window narrower than the edge) leave solid wall either
    // side: the edge is drawn in strips, each with only the openings that cover it.
    const cuts = [-t / 2, t / 2];
    for (const o of ty.open) if (o.length > 2) cuts.push(-o[2] / 2, o[2] / 2);
    cuts.sort((p, q) => p - q);
    for (let i = 0; i < cuts.length - 1; i++) {
      const u0 = cuts[i], u1 = cuts[i + 1], len = u1 - u0;
      if (len < 0.01) continue;
      off = (u0 + u1) / 2;
      let y = 0;
      const opens = ty.open.filter((o) => o.length < 3 || (u0 >= -o[2] / 2 - 1e-6 && u1 <= o[2] / 2 + 1e-6)).sort((p, q) => p[0] - q[0]);
      for (const [a, b] of opens) {
        if (a > y) put(mt, y, a, thick, len);
        // Lit maps: most house windows glow warm from the rooms behind them.
        if (m.lit && ty.id.startsWith('house') && a > 0.5 && len < t - 0.1 && hash(Math.round(x * 3), Math.round(z * 3), Math.round(a)) < 0.7) put(windowLight(), a + 0.05, b - 0.05, 0.02, len - 0.1);
        // Frames round doors and windows.
        if (mt === wallMat) {
          if (a > 0) put(m.trimMat, a - 0.05, a + 0.02, thick + 0.08, len);
          put(m.trimMat, b - 0.02, b + 0.06, thick + 0.06, len);
        }
        y = Math.max(y, b);
      }
      if (y < ty.h) put(mt, y, ty.h, thick, len);
    }
    off = 0;
    if (mt === wallMat) {
      // Corner posts so walls meet cleanly, and a coping along the top.
      for (const e of [-t / 2, t / 2]) B.put(m.concreteMat, G.box, x + (alongX ? e : 0), base + ty.h / 2, z + (alongX ? 0 : e), 0, 0.26, ty.h, 0.26);
      put(m.concreteMat, ty.h - 0.05, ty.h + 0.08, thick + 0.1);
    }
  };
  const W = map.w + 1;
  for (let r = 0; r < map.h; r++) for (let c = 0; c <= map.w; c++) if (map.wallW[r * W + c]) one(map.wallW[r * W + c], wallBaseW(map, c, r), c * t, (r + 0.5) * t, false);
  for (let r = 0; r <= map.h; r++) for (let c = 0; c < map.w; c++) if (map.wallN[r * map.w + c]) one(map.wallN[r * map.w + c], wallBaseN(map, c, r), (c + 0.5) * t, r * t, true);
}

/**
 * Lit windows glow in the dark: the warm window pixels of a lit texture become
 * an emissive map, so they shine however dim the light (walls stay dark).
 */
function windowGlow(material, lit) {
  if (!lit || material.userData.glow || !material.map?.image) return material;
  const src = material.map.image;
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const warm = d[i] > 190 && d[i + 1] > 130 && d[i + 2] < 150 && d[i] - d[i + 2] > 70;
    if (!warm) { d[i] = d[i + 1] = d[i + 2] = 0; }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  material.emissiveMap = t;
  material.emissive = new THREE.Color('#ffffff');
  material.emissiveIntensity = 0.9;
  material.userData.glow = true;
  material.needsUpdate = true;
  return material;
}

// Shared unit shapes.
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cyl20: new THREE.CylinderGeometry(1, 1, 1, 20),
  sphere: new THREE.SphereGeometry(1, 10, 7),
  dome: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  rock: new THREE.DodecahedronGeometry(1, 0),
  pebble: new THREE.OctahedronGeometry(1, 0),
  // A fan of grass blades (a flat triangle strip), its base at y = 0, for tufts.
  blade: (() => {
    const g = new THREE.BufferGeometry(), p = [];
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.22, lean = (i - 2) * 0.18;
      p.push(x - 0.05, 0, 0, x + 0.05, 0, 0, x + lean, 1 - Math.abs(i - 2) * 0.15, 0);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  })(),
  torus: new THREE.TorusGeometry(1, 0.03, 4, 28),
};

const mats = new Map();
function mat(key, make) {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key);
}
// The rules' look settings for the map being built (weathering strengths, clutter).
let look = {};
const weathered = [];
/** Which weathering preset a material gets, by the start of its key (look.weathering.byMaterial). */
function presetFor(key) {
  const by = look.weathering?.byMaterial ?? {};
  const hit = Object.keys(by).find((p) => key === p || key.startsWith(`${p}:`));
  return hit ? by[hit] : 'surface';
}
function weathers(m, preset) { weather(m, preset, look); if (!weathered.includes(m)) weathered.push(m); return m; }
const lambert = (key, opts) => mat(key, () => weathers(new THREE.MeshLambertMaterial(opts), presetFor(key)));
const glow = (colour) => mat(`glow:${colour}`, () => { const m = new THREE.MeshBasicMaterial({ color: colour }); m.userData.noShadow = true; return m; });

function hash(a, b, c = 0) {
  let h = Math.imul(a + 1, 73856093) ^ Math.imul(b + 1, 19349663) ^ Math.imul(c + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Groups of touching tiles of one kind, with their bounding boxes. */
function components(map, kind) {
  const seen = new Set(), out = [];
  for (let k = 0; k < map.kinds.length; k++) {
    if (map.kinds[k] !== kind || seen.has(k)) continue;
    const stack = [k], cells = [];
    seen.add(k);
    while (stack.length) {
      const q = stack.pop(); cells.push(q);
      const c = q % map.w, r = (q - c) / map.w;
      for (const [dc, dr] of DIRS) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= map.w || nr >= map.h) continue;
        const nk = nr * map.w + nc;
        if (map.kinds[nk] === kind && !seen.has(nk)) { seen.add(nk); stack.push(nk); }
      }
    }
    let c0 = 1e9, c1 = -1, r0 = 1e9, r1 = -1;
    for (const q of cells) { const c = q % map.w, r = (q - c) / map.w; c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
    out.push({ cells, c0, c1, r0, r1, w: c1 - c0 + 1, d: r1 - r0 + 1 });
  }
  return out;
}

/**
 * Small things on open ground: pebbles everywhere, tufts of grass or scrub where the map has
 * them (theme.tufts and theme.tuft). Too small to hide behind, so they never mislead about
 * cover. Kept off roads, floors, pads and spawn areas. Amounts from look.clutter, scaled by
 * the graphics setting.
 */
function scatterClutter(B, map, theme, rockMats, at) {
  const cl = look.clutter ?? {};
  // A big map gets fewer pebbles and tufts a tile, so the total stays near a small map's.
  const scale = (cl.scale ?? 1) * Math.min(1, 6000 / (map.w * map.h));
  const pebbles = (cl.pebbles ?? 0) * scale, tufts = (theme.tufts ?? 0) * scale;
  if (pebbles <= 0 && tufts <= 0) return;
  const r = fxRandom(77);
  const pebbleGeo = G.pebble, tuftMat = tufts > 0 ? lambert(`tuft:${theme.tuft}`, { color: theme.tuft, side: THREE.DoubleSide }) : null;
  if (tuftMat) tuftMat.userData.noShadow = true;
  const t = map.tile;
  for (let row = 0; row < map.h; row++) {
    for (let col = 0; col < map.w; col++) {
      if (map.kinds[row * map.w + col] !== 'ground') continue;
      const [cx0, cz0] = at(col, row);
      // Fewer near the middle of a tile's neighbours that are buildings: clutter gathers in the open.
      const n = Math.floor(pebbles + r());
      for (let i = 0; i < n; i++) {
        const x = cx0 + (r() - 0.5) * t, z = cz0 + (r() - 0.5) * t;
        const q = (cl.pebbleSize ?? 0.12) * (0.5 + r() * r() * 1.6);
        B.lift = groundAt(map, x, z);
        // Flattened and half sunk, so they read as stones bedded in the dirt, not pyramids.
        B.put(rockMats[Math.floor(r() * 2)], pebbleGeo, x, 0, z, r() * 6, q, q * (0.3 + r() * 0.25), q * (0.7 + r() * 0.6), (r() - 0.5) * 0.5, (r() - 0.5) * 0.5);
      }
      const m = Math.floor(tufts + r());
      for (let i = 0; i < m; i++) {
        const x = cx0 + (r() - 0.5) * t, z = cz0 + (r() - 0.5) * t;
        const h = (cl.tuftHeight ?? 0.35) * (0.6 + r() * 0.8);
        B.lift = groundAt(map, x, z);
        for (let k = 0; k < 3; k++) B.put(tuftMat, G.blade, x, 0, z, r() * Math.PI + k * 1.05, h * 0.7, h, 1, (r() - 0.5) * 0.4);
      }
    }
  }
  B.lift = 0;
}

export function buildWorld(scene, map, colours, theme, lookRules = {}) {
  look = lookRules;
  setWeathering(theme.ground, look, weathered);
  const t = map.tile;
  const root = new THREE.Group();
  scene.add(root);
  const lit = !!theme.lamps;
  const kindAt = (c, r) => (c < 0 || r < 0 || c >= map.w || r >= map.h ? 'edge' : map.kinds[r * map.w + c]);
  const open = (c, r) => kindAt(c, r) !== 'edge' && map.heights[r * map.w + c] < 0.5;
  const cx = map.width / 2, cz = map.depth / 2;

  // Light.
  scene.fog = new THREE.Fog(theme.haze, theme.fog[0], theme.fog[1]);
  scene.background = new THREE.Color(theme.sky);
  const hemi = new THREE.HemisphereLight(theme.hemi.sky, theme.hemi.ground, theme.hemi.intensity);
  root.add(hemi);
  const sun = new THREE.DirectionalLight(theme.sun.colour, theme.sun.intensity);
  const sd = V(...theme.sun.dir).normalize();
  sun.target.position.set(cx, 0, cz);
  sun.position.copy(sun.target.position).addScaledVector(sd, 90);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 5, far: 220 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  root.add(sun, sun.target);

  // On a big map the sky, the mountains and the plain round it move out with the map's edge.
  const extra = Math.max(0, Math.hypot(map.width / 2, map.depth / 2) - 68);
  buildSky(root, theme, sd, V(cx, 0, cz), 900 + extra);
  buildMountains(root, theme, cx, cz, extra);

  // Ground.
  // The plain round the battlefield has a hole the size of the map, so it never lies over a ditch or
  // ravine inside it (from above it hid them as flat ground; from below it could not be seen at all).
  const plainTex = texture('ground', { base: theme.ground, speck: theme.groundSpeck, plain: true }, 256);
  plainTex.repeat.set(0.1, 0.1);
  const outer = new THREE.Shape();
  const pr = 350 + extra;
  outer.moveTo(cx - pr, -(cz - pr)); outer.lineTo(cx + pr, -(cz - pr)); outer.lineTo(cx + pr, -(cz + pr)); outer.lineTo(cx - pr, -(cz + pr)); outer.closePath();
  const hole = new THREE.Path();
  const inset = 0.02;
  hole.moveTo(inset, -inset); hole.lineTo(inset, -(map.depth - inset)); hole.lineTo(map.width - inset, -(map.depth - inset)); hole.lineTo(map.width - inset, -inset); hole.closePath();
  outer.holes.push(hole);
  const plain = new THREE.Mesh(new THREE.ShapeGeometry(outer), weather(new THREE.MeshLambertMaterial({ map: plainTex }), 'ground', look));
  plain.rotation.x = -Math.PI / 2;
  plain.position.y = -0.03;
  plain.receiveShadow = true;
  plain.userData.plain = true;
  root.add(plain);
  const floor = new THREE.Mesh(groundGeometry(map), weather(new THREE.MeshLambertMaterial({ map: floorTexture(map, colours, theme) }), 'ground', look));
  floor.receiveShadow = true;
  floor.userData.floor = true; // another look may lay its own ground detail on it
  root.add(floor);
  const water = waterGeometry(map);
  if (water) {
    const wm = new THREE.MeshPhongMaterial({ color: theme.water ?? '#3f6f86', transparent: true, opacity: 0.78, shininess: 60, specular: '#cfe3ea', depthWrite: false });
    const wmesh = new THREE.Mesh(water, wm);
    wmesh.receiveShadow = true;
    wmesh.renderOrder = 2;
    root.add(wmesh);
  }
  // Where the ground dips below the plain at the map's edge (a ravine), close the gap with rock.
  const skirt = edgeSkirt(map);
  if (skirt) root.add(new THREE.Mesh(skirt, mat(`skirt:${theme.rockDark}`, () => weathers(new THREE.MeshLambertMaterial({ color: theme.rockDark, side: THREE.DoubleSide }), 'rock'))));

  const B = new Batch();
  const at = (c, r) => [(c + 0.5) * t, (r + 0.5) * t];
  const trimMat = lambert('trim', { map: texture('trim') });
  const metalMat = lambert('metal', { map: texture('metal') });
  const darkMetal = lambert('darkMetal', { color: '#2e3135' });
  const hazardMat = lambert('hazard', { map: texture('hazard') });
  const concreteMat = lambert('concrete', { map: texture('concrete') });
  const roofMat = lambert('roof', { map: texture('roof') });
  const pipeRust = lambert('pipeRust', { map: texture('rust') });
  const pipeYellow = lambert('pipeYellow', { color: '#b89a3a' });

  // Walls made of tile faces: a face wherever the neighbour is not the same kind.
  const faceWalls = (kind, height, pickMat, extras) => {
    for (let r = 0; r < map.h; r++) {
      for (let c = 0; c < map.w; c++) {
        if (kindAt(c, r) !== kind) continue;
        const [x, z] = at(c, r);
        B.lift = map.base[r * map.w + c];
        DIRS.forEach(([dc, dr], i) => {
          if (kindAt(c + dc, r + dr) === kind) return;
          const ry = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][i];
          B.put(pickMat(c, r, i, open(c + dc, r + dr)), G.plane, x + dc * t / 2, height / 2, z + dr * t / 2, ry, t, height, 1);
          extras?.(x, z, dc, dr, ry, c, r, i);
        });
      }
    }
  };

  // Prefab blocks: panels, windows, vents and doors; a parapet, a base band and roof clutter.
  const panelMats = {};
  const panel = (kind) => (panelMats[kind] ??= windowGlow(lambert(`panel:${kind}:${lit}`, { map: texture('panel', { kind, lit, n: 3 }) }), lit));
  faceWalls('prefab', 3.2, (c, r, i, outside) => {
    const v = hash(c, r, i);
    if (outside && v < 0.07) return panel('door');
    if (v < 0.6) return panel('window');
    if (v < 0.75) return panel('vent');
    return panel('plain');
  }, (x, z, dc, dr, ry, c, r, i) => {
    B.put(trimMat, G.box, x + dc * (t / 2 - 0.08), 3.36, z + dr * (t / 2 - 0.08), ry, t + 0.02, 0.32, 0.16);
    B.put(darkMetal, G.box, x + dc * (t / 2 + 0.02), 0.12, z + dr * (t / 2 + 0.02), ry, t, 0.24, 0.05);
    // Real depth on the flat panels: posts at the seams, sills and heads on windows, a canopy
    // over doors, and now and then a drainpipe or a junction box (same choice as the panel).
    const v = hash(c, r, i), out = (d) => [x + dc * (t / 2 + d), z + dr * (t / 2 + d)];
    const ax = -dr, az = dc;
    for (const sgn of [-1, 1]) {
      const [px, pz] = out(0.03);
      B.put(trimMat, G.box, px + ax * sgn * (t / 2 - 0.05), 1.6, pz + az * sgn * (t / 2 - 0.05), ry, 0.1, 3.2, 0.08);
    }
    if (v >= 0.07 && v < 0.6) {
      const [sx, sz] = out(0.06);
      B.put(trimMat, G.box, sx, 1.5, sz, ry, 1.36, 0.07, 0.14);
      const [hx, hz] = out(0.03);
      B.put(trimMat, G.box, hx, 2.56, hz, ry, 1.3, 0.06, 0.07);
    }
    const outside = open(c + dc, r + dr);
    if (outside && v < 0.07) {
      const [cx1, cz1] = out(0.32);
      B.put(metalMat, G.box, cx1, 2.48, cz1, ry, 1.6, 0.06, 0.64, 0.12);
      for (const sgn of [-1, 1]) {
        const [bx, bz] = out(0.18);
        B.put(darkMetal, G.box, bx + ax * sgn * 0.72, 2.36, bz + az * sgn * 0.72, ry, 0.04, 0.2, 0.36);
      }
      if (lit) { const [lx, lz] = out(0.08); B.put(glow('#ffd88a'), G.box, lx, 2.38, lz, ry, 0.22, 0.08, 0.06); }
    }
    const extra = hash(c, r, i + 20);
    if (outside && v >= 0.07 && extra < 0.12) {
      const [dx, dz] = out(0.09);
      B.put(darkMetal, G.cyl6, dx + ax * 0.82, 1.62, dz + az * 0.82, 0, 0.055, 3.24, 0.055);
      B.put(darkMetal, G.box, dx + ax * 0.82, 0.1, dz + az * 0.82, ry, 0.14, 0.12, 0.26);
    } else if (outside && v >= 0.6 && extra < 0.35) {
      const [jx, jz] = out(0.08);
      B.put(metalMat, G.box, jx - ax * 0.4, 1.35, jz - az * 0.4, ry, 0.42, 0.55, 0.16);
      B.put(darkMetal, G.cyl6, jx - ax * 0.4, 0.55, jz - az * 0.4, 0, 0.03, 1.1, 0.03);
    }
  });
  for (let r = 0; r < map.h; r++) {
    for (let c = 0; c < map.w; c++) {
      if (kindAt(c, r) !== 'prefab') continue;
      const [x, z] = at(c, r);
      B.put(roofMat, G.plane, x, 3.2, z, 0, t, t, 1, -Math.PI / 2);
      const v = hash(c, r, 9);
      if (v < 0.22) {
        B.put(metalMat, G.box, x - 0.2, 3.45, z, v * 9, 0.9, 0.5, 0.7);
        B.put(darkMetal, G.cyl, x - 0.2, 3.71, z, 0, 0.25, 0.03, 0.25);
      } else if (v < 0.38) {
        B.put(metalMat, G.cyl, x + 0.3, 3.5, z - 0.3, 0, 0.12, 0.6, 0.12);
        B.put(darkMetal, G.cyl, x + 0.3, 3.82, z - 0.3, 0, 0.2, 0.06, 0.2);
      } else if (v < 0.43) {
        B.put(metalMat, G.cyl, x, 4.1, z, 0, 0.03, 1.8, 0.03);
        B.put(glow('#ff3b2a'), G.sphere, x, 5.0, z, 0, 0.07, 0.07, 0.07);
      }
    }
  }

  // Habs (Siege Line style): dark walls with warm windows under a curved olive roof.
  const habWall = windowGlow(lambert(`habWall:${lit}`, { map: texture('habWall', { lit }) }), lit);
  const olive = lambert('olive', { map: texture('olive') });
  for (const k of components(map, 'hab')) {
    B.lift = map.base[k.cells[0]];
    const w = k.w * t, d = k.d * t;
    const x = (k.c0 + k.c1 + 1) / 2 * t, z = (k.r0 + k.r1 + 1) / 2 * t;
    const alongX = w >= d;
    B.put(habWall, G.box, x, 1.2, z, 0, w - 0.1, 2.4, d - 0.1);
    const span = alongX ? d : w, len = alongX ? w : d;
    const roof = new THREE.CylinderGeometry(span / 2, span / 2, len, 16, 1, false, 0, Math.PI);
    roof.rotateZ(Math.PI / 2);
    roof.scale(1, 1 / (span / 2), 1);
    if (!alongX) roof.rotateY(Math.PI / 2);
    B.put(olive, roof, x, 2.4, z);
    const ex = alongX ? w / 2 + 0.05 : 0, ez = alongX ? 0 : d / 2 + 0.05;
    const s = (alongX ? x : z) < (alongX ? cx : cz) ? 1 : -1;
    const ry = alongX ? Math.PI / 2 : 0;
    B.put(darkMetal, G.box, x + ex * s, 1.0, z + ez * s, ry, 1.0, 2.0, 0.12);
    B.put(hazardMat, G.box, x + ex * s * 1.05, 0.08, z + ez * s * 1.05, ry, 1.4, 0.16, 0.5);
    B.put(glow('#ffcf6a'), G.box, x + ex * s * 1.01, 2.15, z + ez * s * 1.01, ry, 0.5, 0.12, 0.05);
    for (const a of [-1, 1]) B.put(metalMat, G.box, x + (alongX ? a * w * 0.3 : 0), 3.3, z + (alongX ? 0 : a * d * 0.3), ry, 0.5, 0.25, 0.4);
  }

  // Factory halls: corrugated walls with a strip of windows, roller doors, sawtooth roof, a chimney.
  const hallWall = windowGlow(lambert(`hall:${lit}`, { map: texture(lit ? 'hallWallLit' : 'hallWall') }), lit);
  const roller = lambert('roller', { map: texture('rollerDoor') });
  faceWalls('hall', 6.5, () => hallWall);
  for (const k of components(map, 'hall')) {
    B.lift = map.base[k.cells[0]];
    const w = k.w * t, d = k.d * t;
    const x = (k.c0 + k.c1 + 1) / 2 * t, z = (k.r0 + k.r1 + 1) / 2 * t;
    B.put(roofMat, G.box, x, 6.55, z, 0, w + 0.2, 0.1, d + 0.2);
    const alongX = w >= d;
    const teeth = Math.max(1, Math.floor((alongX ? w : d) / 3));
    for (let i = 0; i < teeth; i++) {
      const f = (i + 0.5) / teeth - 0.5;
      const tooth = new THREE.CylinderGeometry(0.9, 0.9, alongX ? d : w, 3);
      tooth.rotateX(Math.PI / 2);
      if (!alongX) tooth.rotateY(Math.PI / 2);
      B.put(metalMat, tooth, x + (alongX ? f * w : 0), 7.0, z + (alongX ? 0 : f * d));
    }
    for (const s of [-1, 1]) {
      const dx = alongX ? 0 : s * (w / 2 + 0.03), dz = alongX ? s * (d / 2 + 0.03) : 0;
      const ry = alongX ? (s > 0 ? 0 : Math.PI) : (s > 0 ? Math.PI / 2 : -Math.PI / 2);
      B.put(roller, G.plane, x + dx, 2.1, z + dz, ry, Math.min(4, (alongX ? w : d) * 0.4), 4.2, 1);
    }
    if (k.w * k.d >= 9) {
      const chX = x + (w / 2 - 1) * (x < cx ? -1 : 1), chZ = z + (d / 2 - 1) * (z < cz ? -1 : 1);
      B.put(lambert('stack', { color: '#a19a90' }), G.cyl, chX, 9.5, chZ, 0, 0.55, 6, 0.55);
      for (const y of [10.4, 11.6]) B.put(lambert('stackRed', { color: '#a5362a' }), G.cyl, chX, y, chZ, 0, 0.57, 0.5, 0.57);
      B.put(darkMetal, G.cyl, chX, 12.55, chZ, 0, 0.6, 0.2, 0.6);
    }
    const pipe = new THREE.CylinderGeometry(0.18, 0.18, alongX ? w : d, 10);
    pipe.rotateZ(Math.PI / 2);
    if (!alongX) pipe.rotateY(Math.PI / 2);
    B.put(pipeYellow, pipe, alongX ? x : x + (w / 2 + 0.3) * (x < cx ? 1 : -1), 4.6, alongX ? z + (d / 2 + 0.3) * (z < cz ? 1 : -1) : z);
  }

  // Fuel tanks: one per block of tank tiles, with hazard bands, a ladder and a top dome.
  const tankMat = lambert('tank', { map: texture('tank') });
  for (const k of components(map, 'silo')) {
    B.lift = map.base[k.cells[0]];
    const x = (k.c0 + k.c1 + 1) / 2 * t, z = (k.r0 + k.r1 + 1) / 2 * t;
    const rad = Math.min(k.w, k.d) * t * 0.47, h = map.heights[k.cells[0]];
    B.put(tankMat, G.cyl20, x, h / 2, z, 0, rad, h, rad);
    B.put(lambert('tankTop', { color: '#9c978e' }), G.dome, x, h, z, 0, rad, rad * 0.35, rad);
    B.put(concreteMat, G.cyl20, x, 0.15, z, 0, rad + 0.18, 0.3, rad + 0.18);
    B.put(darkMetal, G.torus, x, h + 0.05, z, 0, rad + 0.1, rad + 0.1, 1, Math.PI / 2);
    const a = Math.atan2(cz - z, cx - x);
    const lx = x + Math.cos(a) * (rad + 0.12), lz = z + Math.sin(a) * (rad + 0.12);
    const side = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.22);
    for (const s of [-1, 1]) B.bar(metalMat, V(lx + side.x * s, 0, lz + side.z * s), V(lx + side.x * s, h + 0.4, lz + side.z * s), 0.03, G.cyl6);
    for (let y = 0.4; y < h; y += 0.45) B.bar(metalMat, V(lx - side.x, y, lz - side.z), V(lx + side.x, y, lz + side.z), 0.02, G.cyl6);
    const bx = x - Math.cos(a) * rad, bz = z - Math.sin(a) * rad;
    B.bar(pipeRust, V(bx, 0.6, bz), V(bx - Math.cos(a) * 1.2, 0.6, bz - Math.sin(a) * 1.2), 0.15, G.cyl);
  }

  // Domes: white habitats with ribs, an airlock and an aerial.
  const domeMat = lambert('dome', { color: '#e6e2d8' });
  const ringMat = lambert('domeRing', { color: '#c8642c' });
  for (const k of components(map, 'dome')) {
    B.lift = map.base[k.cells[0]];
    const x = (k.c0 + k.c1 + 1) / 2 * t, z = (k.r0 + k.r1 + 1) / 2 * t;
    const rad = Math.min(k.w, k.d) * t * 0.6;
    B.put(domeMat, G.cyl20, x, 0.65, z, 0, rad, 1.3, rad);
    B.put(ringMat, G.cyl20, x, 1.2, z, 0, rad * 1.01, 0.18, rad * 1.01);
    B.put(domeMat, G.dome, x, 1.3, z, 0, rad, rad * 0.85, rad);
    for (const lat of [0.35, 0.7]) {
      const rr = rad * Math.cos(Math.asin(lat)), yy = 1.3 + rad * 0.85 * lat;
      B.put(trimMat, G.torus, x, yy, z, 0, rr, rr, 1, Math.PI / 2);
    }
    const a = Math.atan2(cz - z, cx - x);
    B.put(lambert('airlock', { color: '#bcb8ae' }), G.box, x + Math.cos(a) * rad, 1.0, z + Math.sin(a) * rad, -a, 1.2, 2.0, 1.3);
    B.put(panel('door'), G.plane, x + Math.cos(a) * (rad + 0.61), 1.0, z + Math.sin(a) * (rad + 0.61), Math.PI / 2 - a, 1.2, 2.0, 1);
    B.put(metalMat, G.cyl, x, 1.3 + rad * 0.85 + 0.9, z, 0, 0.03, 1.8, 0.03);
    B.put(glow('#ff3b2a'), G.sphere, x, 1.3 + rad * 0.85 + 1.85, z, 0, 0.06, 0.06, 0.06);
  }

  // Containers: paired tiles make one long container.
  const containerColours = ['#a4462c', '#2f6e8a', '#c98a2a', '#4f6b3a', '#7a7f86', '#7d2f3a'];
  const claimed = new Set();
  for (let r = 0; r < map.h; r++) {
    for (let c = 0; c < map.w; c++) {
      const k = r * map.w + c;
      if (kindAt(c, r) !== 'container' || claimed.has(k)) continue;
      claimed.add(k);
      B.lift = map.base[k];
      let len = t, alongX = true;
      let [x, z] = at(c, r);
      if (kindAt(c + 1, r) === 'container' && !claimed.has(k + 1)) { claimed.add(k + 1); len = t * 2; x += t / 2; }
      else if (kindAt(c, r + 1) === 'container' && !claimed.has(k + map.w)) { claimed.add(k + map.w); len = t * 2; z += t / 2; alongX = false; }
      const colour = containerColours[Math.floor(hash(c, r) * containerColours.length)];
      const side = lambert(`cSide:${colour}`, { map: texture('corr'), color: colour });
      const end = lambert(`cEnd:${colour}`, { map: texture('containerEnd'), color: colour });
      const hgt = 2.55, wid = 1.94, L = len - 0.06;
      const fwd = alongX ? V(1, 0, 0) : V(0, 0, 1), sideV = alongX ? V(0, 0, 1) : V(1, 0, 0);
      const facing = (v, s) => Math.atan2(v.x * s, v.z * s);
      for (const s of [-1, 1]) {
        B.put(side, G.plane, x + sideV.x * s * wid / 2, hgt / 2, z + sideV.z * s * wid / 2, facing(sideV, s), L, hgt, 1);
        B.put(end, G.plane, x + fwd.x * s * L / 2, hgt / 2, z + fwd.z * s * L / 2, facing(fwd, s), wid, hgt, 1);
      }
      B.put(side, G.plane, x, hgt, z, alongX ? 0 : Math.PI / 2, L, wid, 1, -Math.PI / 2);
      // Door end: four locking bars with their handles.
      for (const f of [-0.36, -0.12, 0.12, 0.36]) {
        const bx = x + fwd.x * (L / 2 + 0.04) + sideV.x * f * wid, bz = z + fwd.z * (L / 2 + 0.04) + sideV.z * f * wid;
        B.put(darkMetal, G.cyl6, bx, hgt / 2, bz, 0, 0.025, hgt - 0.2, 0.025);
        B.put(darkMetal, G.box, bx + fwd.x * 0.05, hgt * 0.45, bz + fwd.z * 0.05, facing(fwd, 1), 0.05, 0.04, 0.12);
      }
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [0.08, hgt - 0.08]) {
        B.put(darkMetal, G.box, x + fwd.x * a * (L / 2 - 0.08) + sideV.x * b * (wid / 2 - 0.08), y, z + fwd.z * a * (L / 2 - 0.08) + sideV.z * b * (wid / 2 - 0.08), 0, 0.18, 0.18, 0.18);
      }
    }
  }

  // Crates: a big stencilled crate on a pallet.
  const crateTones = ['#6d7059', '#5a6670', '#7a6448'];
  const solarMat = lambert('solar', { map: texture('solar') });
  const barrierMat = lambert('barrier', { map: texture('barrier') });
  const jersey = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.35, 0); s.lineTo(0.35, 0); s.lineTo(0.32, 0.12); s.lineTo(0.14, 0.32); s.lineTo(0.12, 1.0); s.lineTo(-0.12, 1.0); s.lineTo(-0.14, 0.32); s.lineTo(-0.32, 0.12); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
    g.translate(0, 0, -0.5);
    return g;
  })();
  const bagMat = lambert('sandbag', { map: texture('sandbag') });
  const bagGeo = new THREE.SphereGeometry(1, 8, 5);
  const ruinMat = lambert('ruin', { map: texture('ruin') });
  const rebar = lambert('rebar', { color: '#3b2a22' });
  const trapMat = lambert('trap', { color: '#4a3f37' });
  const armour = lambert('armour', { map: texture('armour') });
  const along = (c, r, kind) => kindAt(c - 1, r) === kind || kindAt(c + 1, r) === kind || !(kindAt(c, r - 1) === kind || kindAt(c, r + 1) === kind);
  const lights = [];

  for (let r = 0; r < map.h; r++) {
    for (let c = 0; c < map.w; c++) {
      const kind = kindAt(c, r);
      const [x, z] = at(c, r);
      B.lift = map.base[r * map.w + c];
      if (BREAKABLE.has(kind)) continue;
      if (kind === 'tanktrap') {
        for (const s of [-0.45, 0.45]) {
          const ox = x + s, oz = z - s * 0.5;
          for (let b = 0; b < 3; b++) {
            const e = [new THREE.Euler(0.95, 0, 0), new THREE.Euler(0, 0, 0.95), new THREE.Euler(0.6, Math.PI / 4, -0.7)][b];
            B.add(trapMat, G.box, new THREE.Matrix4().compose(V(ox, 0.34, oz), new THREE.Quaternion().setFromEuler(e), V(0.09, 1.0, 0.09)));
          }
        }
      } else if (kind === 'rubble') {
        const n = 5 + Math.floor(hash(c, r) * 4);
        for (let i = 0; i < n; i++) {
          const a = hash(c, r, i), b = hash(c, r, i + 20), s = 0.25 + hash(c, r, i + 40) * 0.35;
          B.put(i % 3 ? ruinMat : concreteMat, i % 2 ? G.rock : G.box, x + (a - 0.5) * 1.5, s * 0.5, z + (b - 0.5) * 1.5, a * 6, s * 1.4, s, s * 1.1, b * 2, a);
        }
        B.bar(rebar, V(x - 0.4, 0.2, z), V(x + 0.3, 0.9, z + 0.4), 0.02, G.cyl6);
      } else if (kind === 'ruin') {
        const ax = along(c, r, kind);
        const rot = ax ? 0 : Math.PI / 2;
        const h0 = 1.8 + hash(c, r) * 0.4;
        B.put(ruinMat, G.box, x, h0 / 2, z, rot, t, h0, 0.55);
        for (let i = 0; i < 3; i++) {
          const u = (hash(c, r, i) - 0.5) * t * 0.7, hh = 0.15 + hash(c, r, i + 5) * (2.4 - h0);
          B.put(ruinMat, G.box, x + (ax ? u : 0), h0 + hh / 2, z + (ax ? 0 : u), rot + (hash(c, r, i + 9) - 0.5) * 0.25, 0.5 + hash(c, r, i + 7) * 0.5, hh, 0.55);
        }
        for (let i = 0; i < 2; i++) {
          const u = (hash(c, r, i + 30) - 0.5) * t * 0.7;
          const bx = x + (ax ? u : 0), bz = z + (ax ? 0 : u);
          B.bar(rebar, V(bx, h0 - 0.1, bz), V(bx + 0.15, h0 + 0.5, bz + 0.1), 0.018, G.cyl6);
        }
        B.put(ruinMat, G.rock, x + (ax ? 0 : 0.6), 0.2, z + (ax ? 0.6 : 0), hash(c, r) * 5, 0.4, 0.25, 0.35);
      } else if (kind === 'bunker') {
        // Concrete ring, armoured dome, twin guns and an optic (Legion red on the west half, Coalition blue on the east).
        const a = Math.atan2(cz - z, cx - x);
        B.put(concreteMat, G.cyl, x, 0.45, z, 0, 0.98, 0.9, 0.98);
        B.put(hazardMat, G.cyl20, x, 0.92, z, 0, 0.92, 0.06, 0.92);
        B.put(armour, G.dome, x, 0.95, z, -a, 0.85, 1.05, 0.85);
        for (const s of [-0.14, 0.14]) {
          const ox = x + Math.cos(a) * 0.7 - Math.sin(a) * s, oz = z + Math.sin(a) * 0.7 + Math.cos(a) * s;
          B.bar(darkMetal, V(ox, 1.35, oz), V(ox + Math.cos(a) * 1.0, 1.42, oz + Math.sin(a) * 1.0), 0.06, G.cyl);
        }
        B.put(glow(x < cx ? '#ff3b2a' : '#4fd0ff'), G.box, x + Math.cos(a) * 0.62, 1.68, z + Math.sin(a) * 0.62, -a, 0.12, 0.1, 0.34);
      } else if (kind === 'mast') {
        // A tapering lattice tower with a platform, a dish and a blinking red light.
        const H = map.heights[r * map.w + c];
        const leg = (s, y) => (0.8 - (0.6 * y) / H) * s;
        const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
        for (const [a, b] of corners) B.bar(darkMetal, V(x + leg(a, 0), 0, z + leg(b, 0)), V(x + leg(a, H), H, z + leg(b, H)), 0.05, G.cyl6);
        for (let y = 0; y < H - 1; y += 1.6) {
          for (let i = 0; i < 4; i++) {
            const [a1, b1] = corners[i], [a2, b2] = corners[(i + 1) % 4];
            B.bar(metalMat, V(x + leg(a1, y), y, z + leg(b1, y)), V(x + leg(a2, y + 1.6), y + 1.6, z + leg(b2, y + 1.6)), 0.025, G.cyl6);
            B.bar(metalMat, V(x + leg(a2, y), y, z + leg(b2, y)), V(x + leg(a1, y + 1.6), y + 1.6, z + leg(b1, y + 1.6)), 0.025, G.cyl6);
          }
        }
        B.put(darkMetal, G.box, x, H * 0.62, z, 0, 1.6, 0.1, 1.6);
        B.put(lambert('dish', { color: '#d9d6cf' }), G.dome, x + 0.5, H * 0.7, z, 0, 0.7, 0.25, 0.7, 0, Math.PI / 2);
        B.put(metalMat, G.cyl, x, H + 1, z, 0, 0.03, 2, 0.03);
        const bulb = new THREE.Mesh(G.sphere, new THREE.MeshBasicMaterial({ color: '#ff3b2a' }));
        bulb.position.set(x, B.lift + H + 2.05, z); bulb.scale.setScalar(0.12);
        root.add(bulb);
        lights.push(bulb);
      }
    }
  }

  B.lift = 0;
  // Street lamps on lit maps (a map that places its own lamps in its decor list draws those instead).
  if (lit && !map.decor?.some((d) => d.kind === 'lamp')) {
    const glowTex = glowTexture();
    for (let r = 1; r < map.h - 1; r++) {
      for (let c = 0; c < map.w; c++) {
        if (kindAt(c, r) !== 'road' || kindAt(c, r - 1) === 'road' || (c * 7 + r * 3) % 5) continue;
        const [x, z0] = at(c, r);
        const z = z0 - t / 2 + 0.15;
        B.lift = groundAt(map, x, z);
        B.put(darkMetal, G.cyl, x, 2.6, z, 0, 0.06, 5.2, 0.06);
        B.put(darkMetal, G.box, x, 5.2, z + 0.45, 0, 0.12, 0.1, 0.9);
        B.put(glow('#ffe2a0'), G.box, x, 5.12, z + 0.8, 0, 0.3, 0.06, 0.18);
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffc36a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
        s.position.set(x, B.lift + 5.0, z + 0.8); s.scale.set(2.4, 2.4, 1);
        root.add(s);
      }
    }
  }

  B.lift = 0;
  // Rocks along the map's edge.
  // Three tones of rock (from the dark to the light end of the map's rock colour) so the
  // boulders don't all match, each with a few smaller stones bedded in at its foot.
  const rockTone = (k) => {
    const c = new THREE.Color(theme.rockDark).lerp(new THREE.Color(theme.rock), 0.45 + k * 0.4).lerp(new THREE.Color(theme.peak), k > 1 ? 0.12 : 0);
    return mat(`rock:${c.getHexString()}`, () => weathers(new THREE.MeshPhongMaterial({ color: c, flatShading: true, shininess: 0 }), 'rock'));
  };
  const rockMats = [rockTone(0), rockTone(0.7), rockTone(1.2)];
  const rnd = fxRandom(42);
  const edge = [];
  for (let i = 0; i <= Math.ceil(map.width / 4); i++) edge.push([i * 4, -3.2], [i * 4, map.depth + 3.2]);
  for (let i = 0; i <= Math.ceil(map.depth / 4); i++) edge.push([-3.2, i * 4], [map.width + 3.2, i * 4]);
  for (const [x, z] of edge) {
    const s = 3 + rnd() * 2.5;
    B.put(rockMats[Math.floor(rnd() * 3)], G.rock, x, s * 0.45, z, rnd() * 3, s, s * (0.9 + rnd()), s, rnd() * 3, rnd() * 3);
    for (let k = 0; k < 3; k++) {
      const a = rnd() * Math.PI * 2, d = s * (0.8 + rnd() * 0.5), q = 0.4 + rnd() * 0.9;
      B.put(rockMats[Math.floor(rnd() * 3)], G.rock, x + Math.cos(a) * d, q * 0.3, z + Math.sin(a) * d, rnd() * 3, q, q * (0.6 + rnd() * 0.5), q, rnd() * 3, rnd() * 3);
    }
  }
  // Boulders (1.3 m cover tiles): a big rock filling most of the tile with smaller ones round it.
  for (let r = 0; r < map.h; r++) {
    for (let c = 0; c < map.w; c++) {
      const k = r * map.w + c;
      if (map.kinds[k] !== 'boulder') continue;
      const [x, z] = at(c, r);
      B.lift = map.base[k];
      const hk = map.heights[k], j = hash(c, r, 5);
      B.put(rockMats[Math.floor(j * 3)], G.rock, x, hk * 0.45, z, j * 6, t * 0.38, hk * 0.75, t * 0.33, hash(c, r, 6), hash(c, r, 7));
      for (let i = 0; i < 2; i++) {
        const a = hash(c, r, 8 + i) * Math.PI * 2, q = 0.4 + hash(c, r, 10 + i) * 0.5;
        B.put(rockMats[i + 1 > 2 ? 2 : i + 1], G.rock, x + Math.cos(a) * t * 0.3, q * 0.3, z + Math.sin(a) * t * 0.3, a, q, q * 0.7, q);
      }
    }
  }
  scatterClutter(B, map, theme, rockMats, at);
  if (map.fence) drawFence(B, map, theme, darkMetal);
  if (map.decor?.length) drawDecor(B, map, { concreteMat, darkMetal, metalMat, hazardMat, lit, scrub: theme.scrub }, root, lights);

  // Decks (floors, roofs, bridges, stairs) and ladders never change.
  drawDecks(B, map, { concreteMat, roofMat, metalMat, darkMetal, trimMat });
  drawLadders(B, map, darkMetal, metalMat);
  B.lift = 0;
  B.build(root);

  // Breakable cover and edge walls are drawn in their own groups, rebuilt when something breaks.
  let breakGroup = null;
  const refresh = (live) => {
    if (breakGroup) { root.remove(breakGroup); breakGroup.traverse((o) => { if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); }); }
    breakGroup = new THREE.Group();
    const BB = new Batch();
    drawBreakables(BB, live, at, { crateTones, solarMat, metalMat, barrierMat, jersey, pipeRust, pipeYellow, darkMetal, concreteMat, bagMat, bagGeo, ruinMat, along: (c, r, kind) => {
      const k2 = (cc, rr) => (cc < 0 || rr < 0 || cc >= live.w || rr >= live.h ? 'edge' : live.kinds[rr * live.w + cc]);
      return k2(c - 1, r) === kind || k2(c + 1, r) === kind || !(k2(c, r - 1) === kind || k2(c, r + 1) === kind);
    } });
    drawWalls(BB, live, { concreteMat, trimMat, metalMat, darkMetal, roofMat, lit });
    BB.build(breakGroup);
    root.add(breakGroup);
  };
  refresh(map);

  // On a big map the sun's shadows cover only the area round the camera, and move with it
  // (snapped to whole tiles so shadow edges do not shimmer as you walk).
  const followShadow = map.width > 160 || map.depth > 160;
  return {
    root,
    lights: { hemi, sun },
    follow(x, z) {
      if (!followShadow) return;
      const sx = Math.round(x / 8) * 8, sz = Math.round(z / 8) * 8;
      if (sun.target.position.x === sx && sun.target.position.z === sz) return;
      sun.target.position.set(sx, 0, sz);
      sun.position.copy(sun.target.position).addScaledVector(sd, 90);
    },
    /** Redraw breakable cover and walls from the match's map (after a 'break' or 'build'). */
    refresh,
    animate(nowMs) { const on = Math.floor(nowMs / 700) % 2 === 0; for (const l of lights) l.visible = on; },
    dispose() {
      scene.remove(root);
      root.traverse((o) => { if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); });
    },
  };
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.3, 'rgba(255,255,255,0.35)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** The water surface: one flat sheet at the map's water level over every deep-water tile. */
function waterGeometry(map) {
  if (!map.water || !map.water.some((v) => v)) return null;
  const t = map.tile, y = map.waterLevel, pos = [];
  for (let r = 0; r < map.h; r++) {
    for (let c = 0; c < map.w; c++) {
      if (!map.water[r * map.w + c]) continue;
      // Reach a little past the tile towards dry neighbours, so the sheet meets the banks without
      // a gap (never over another water tile, where the doubled sheet would show as a grid).
      const wet = (cc, rr) => cc >= 0 && rr >= 0 && cc < map.w && rr < map.h && map.water[rr * map.w + cc];
      const x0 = c * t - (wet(c - 1, r) ? 0 : 0.6), x1 = (c + 1) * t + (wet(c + 1, r) ? 0 : 0.6);
      const z0 = r * t - (wet(c, r - 1) ? 0 : 0.6), z1 = (r + 1) * t + (wet(c, r + 1) ? 0 : 0.6);
      pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Things drawn only, from the map's decor list: warning and minefield signs, sensor pylons, the dam. */
function drawDecor(B, map, m, root, lights) {
  map.scrub = (m.scrub ?? ['#5d6a3c']).map((c) => mat(`scrub:${c}`, () => { const q = new THREE.MeshLambertMaterial({ color: c, flatShading: true }); q.userData.noShadow = true; return q; }));
  const signMat = lambert('sign', { color: '#d8d2c4' }), redMat = lambert('signRed', { color: '#a5362a' });
  const pylonGlow = glow('#ff5a3c');
  for (const d of map.decor) {
    if (d.kind === 'sign' || d.kind === 'mineSign') {
      // A post with a panel: a pale board with a red band (keep out), or a red triangle (mines).
      B.lift = groundAt(map, d.x, d.z);
      B.put(m.darkMetal, G.box, d.x, 0.7, d.z, d.ry, 0.08, 1.4, 0.08);
      if (d.kind === 'sign') {
        B.put(signMat, G.box, d.x, 1.45, d.z, d.ry, 1.1, 0.7, 0.04);
        B.put(redMat, G.box, d.x, 1.66, d.z, d.ry, 1.12, 0.16, 0.05);
      } else {
        const tri = new THREE.CylinderGeometry(0.5, 0.5, 0.04, 3);
        tri.rotateX(Math.PI / 2);
        B.put(redMat, tri, d.x, 1.5, d.z, d.ry);
      }
    } else if (d.kind === 'pylon') {
      // A sensor pylon: a slim mast, a sensor head and a slowly blinking light.
      B.lift = groundAt(map, d.x, d.z);
      B.put(m.metalMat, G.cyl, d.x, 2, d.z, 0, 0.09, 4, 0.09);
      B.put(m.darkMetal, G.box, d.x, 4.1, d.z, d.ry, 0.5, 0.35, 0.3);
      B.put(m.hazardMat, G.box, d.x, 0.3, d.z, 0, 0.4, 0.6, 0.4);
      const bulb = new THREE.Mesh(G.sphere, pylonGlow);
      bulb.position.set(d.x, B.lift + 4.4, d.z); bulb.scale.setScalar(0.09);
      root.add(bulb);
      lights.push(bulb);
    } else if (d.kind === 'lamp') {
      // A street lamp: a post with an arm over the road, glowing when the map is lit (dusk, night, storms).
      B.lift = groundAt(map, d.x, d.z);
      const fx = -Math.sin(d.ry), fz = -Math.cos(d.ry);
      B.put(m.darkMetal, G.cyl, d.x, 2.6, d.z, 0, 0.07, 5.2, 0.07);
      B.put(m.darkMetal, G.box, d.x + fx * 0.5, 5.2, d.z + fz * 0.5, d.ry, 0.12, 0.1, 1.0);
      B.put(m.lit ? glow('#ffe2a0') : lambert('lampOff', { color: '#c9c3b2' }), G.box, d.x + fx * 0.9, 5.12, d.z + fz * 0.9, d.ry, 0.3, 0.06, 0.2);
      if (m.lit) {
        glowSprite(root, d.x + fx * 0.9, B.lift + 5.0, d.z + fz * 0.9, '#ffc36a', 3.2);
        // A pool of light on the ground under it.
        B.put(pool(), G.plane, d.x + fx * 0.9, 0.06, d.z + fz * 0.9, 0, 10, 10, 1, -Math.PI / 2);
      }
    } else if (d.kind === 'roomLight') {
      // Lights on inside buildings at night, seen through the doors and windows.
      if (m.lit) glowSprite(root, d.x, d.y, d.z, '#ffcf87', 6, 0.7);
    } else if (d.kind === 'roofUnit') {
      // A rooftop box (air handling) with a fan: out of reach, so never cover.
      B.lift = d.y;
      B.put(m.metalMat, G.box, d.x, 0.45, d.z, d.ry, 1.4, 0.9, 1.0);
      B.put(m.darkMetal, G.cyl, d.x, 0.92, d.z, 0, 0.35, 0.05, 0.35);
    } else if (d.kind === 'aerial') {
      B.lift = d.y;
      B.put(m.darkMetal, G.cyl6, d.x, 1.5, d.z, 0, 0.04, 3, 0.04);
      for (const y of [2.2, 2.7]) B.put(m.darkMetal, G.box, d.x, y, d.z, 0.6, 1.0, 0.03, 0.03);
    } else if (d.kind === 'flood') {
      // A floodlight tower: a lattice mast with a lamp head aimed into the yard.
      B.lift = groundAt(map, d.x, d.z);
      for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) B.bar(m.darkMetal, V(d.x + a * 0.5, B.lift, d.z + b * 0.5), V(d.x + a * 0.2, B.lift + 9, d.z + b * 0.2), 0.05, G.cyl6);
      B.put(m.darkMetal, G.box, d.x, 9.1, d.z, d.ry, 1.8, 0.15, 0.6);
      const fx = -Math.sin(d.ry), fz = -Math.cos(d.ry);
      B.put(m.lit ? glow('#fff4d6') : lambert('floodOff', { color: '#d9d6cf' }), G.box, d.x + fx * 0.35, 9.5, d.z + fz * 0.35, d.ry, 1.6, 0.6, 0.12);
      if (m.lit) {
        glowSprite(root, d.x + fx * 0.6, B.lift + 9.5, d.z + fz * 0.6, '#fff0c8', 8, 0.9);
        B.put(pool('#fff0c8', 0.35), G.plane, d.x + fx * 12, 0.07, d.z + fz * 12, 0, 26, 26, 1, -Math.PI / 2);
      }
    } else if (d.kind === 'pole') {
      // Power poles along the open roads, wired to the next pole on the same line.
      B.lift = groundAt(map, d.x, d.z);
      B.put(lambert('pole', { color: '#5b4a39' }), G.cyl6, d.x, 3.5, d.z, 0, 0.12, 7, 0.12);
      B.put(lambert('pole', { color: '#5b4a39' }), G.box, d.x, 6.6, d.z, d.ry, 1.8, 0.12, 0.12);
      const next = map.decor[map.decor.indexOf(d) + 1];
      if (next?.kind === 'pole' && next.line === d.line) {
        B.lift = 0;
        const ny = groundAt(map, next.x, next.z), y = groundAt(map, d.x, d.z);
        for (const s of [-0.8, 0.8]) {
          const ox = Math.cos(d.ry) * s, oz = -Math.sin(d.ry) * s, nox = Math.cos(next.ry) * s, noz = -Math.sin(next.ry) * s;
          B.bar(m.darkMetal, V(d.x + ox, y + 6.7, d.z + oz), V(next.x + nox, ny + 6.7, next.z + noz), 0.02, G.cyl6);
        }
      }
    } else if (d.kind === 'scrub') {
      // A low bush (under 40 cm): a few squashed blobs in the map's scrub colours.
      B.lift = groundAt(map, d.x, d.z);
      const cols = map.scrub;
      for (let i = 0; i < 3; i++) {
        const a = hash(Math.round(d.x * 7), Math.round(d.z * 7), i), q = (0.35 + a * 0.3) * d.s;
        B.put(cols[(i + Math.round(d.x)) % cols.length], G.rock, d.x + (a - 0.5) * 0.9 * d.s, q * 0.35, d.z + (hash(Math.round(d.z * 5), i, 3) - 0.5) * 0.9 * d.s, a * 6, q, Math.min(0.38, q * 0.7), q);
      }
    } else if (d.kind === 'dam') {
      // The dam: a concrete wall from the reservoir bed up to the crest, with buttresses and
      // spillway gates on its downstream (south) face.
      B.lift = 0;
      const w = d.x1 - d.x0, depth = d.z1 - d.z0, h = d.top - d.base;
      B.put(m.concreteMat, G.box, (d.x0 + d.x1) / 2, d.base + h / 2 - 0.06, (d.z0 + d.z1) / 2, 0, w, h, depth);
      for (let x = d.x0 + 6; x < d.x1 - 4; x += 12) B.put(m.concreteMat, G.box, x, d.base + h / 2, d.z1 + 0.8, 0, 1.6, h, 1.6);
      for (let x = d.x0 + 12; x < d.x1 - 8; x += 12) B.put(m.darkMetal, G.box, x, d.base + h * 0.45, d.z1 + 0.05, 0, 4, h * 0.35, 0.1);
    }
  }
  B.lift = 0;
}

/** The warm glow in a lit window (see-through: additive and faint, so it never hides anyone). */
function windowLight() {
  return mat('windowLight', () => {
    const m = new THREE.MeshBasicMaterial({ color: '#ffb25a', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    m.userData.noShadow = true;
    return m;
  });
}

/** A soft round pool of light laid on the ground (additive, no shadow). */
function pool(colour = '#ffc36a', opacity = 0.45) {
  return mat(`pool:${colour}:${opacity}`, () => {
    glowTexCache ??= glowTexture();
    const m = new THREE.MeshBasicMaterial({ map: glowTexCache, color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    m.userData.noShadow = true;
    m.polygonOffset = true; m.polygonOffsetFactor = -2;
    return m;
  });
}

/** A soft glow (a sprite, not a real light) for lamps and lit rooms. */
let glowTexCache = null;
function glowSprite(root, x, y, z, colour, size, opacity = 0.8) {
  glowTexCache ??= glowTexture();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexCache, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
  s.position.set(x, y, z); s.scale.set(size, size, 1);
  root.add(s);
}

/** The battle area's fence (large maps): posts every 8 m with two wires, on the ground's height. */
function drawFence(B, map, theme, postMat) {
  const f = map.fence;
  const wire = lambert(`fence:${theme.fence}`, { color: theme.fence ?? '#d9e2e6' });
  const sides = [[f[0], f[1], f[2], f[1]], [f[2], f[1], f[2], f[3]], [f[2], f[3], f[0], f[3]], [f[0], f[3], f[0], f[1]]];
  for (const [ax, az, bx, bz] of sides) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 8);
    let px = ax, pz = az, py = groundAt(map, ax, az), prev = false;
    for (let i = 0; i <= n; i++) {
      const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, y = groundAt(map, x, z);
      // Out over deep water (the river and reservoir) the fence stops.
      const k = Math.min(map.h - 1, Math.floor(z / map.tile)) * map.w + Math.min(map.w - 1, Math.floor(x / map.tile));
      // A gap where a road goes through (a gateway), and none over deep water.
      const wet = map.water[k] || map.kinds[k] === 'road';
      if (!wet) {
        B.lift = y;
        B.put(postMat, G.box, x, 0.9, z, 0, 0.1, 1.8, 0.1);
        B.lift = 0;
        if (i > 0 && prev) for (const h of [0.8, 1.6]) B.bar(wire, V(px, py + h, pz), V(x, y + h, z), 0.025, G.cyl);
      }
      px = x; pz = z; py = y; prev = !wet;
    }
  }
  B.lift = 0;
}

/** The floor: one canvas painted tile by tile (roads, the landing pad, spawns, scorch marks). */
function floorTexture(map, colours, theme) {
  // 24 pixels a tile on the small maps; fewer on a big one, so the picture stays within what
  // every graphics card can hold (4096 pixels a side).
  const px = Math.max(4, Math.min(24, Math.floor(4096 / Math.max(map.w, map.h))));
  const c = document.createElement('canvas');
  c.width = map.w * px; c.height = map.h * px;
  const g = c.getContext('2d');
  const r = fxRandom(7);
  g.fillStyle = theme.ground; g.fillRect(0, 0, c.width, c.height);
  const sp = px / 24;
  // Big soft patches of other ground colours (greener grass, drier dirt) so open land is not one tone.
  if (theme.patches) {
    const pr = fxRandom(31);
    const n = Math.round(map.w * map.h / 60);
    for (let i = 0; i < n; i++) {
      const x = pr() * c.width, y = pr() * c.height, rad = (6 + pr() * 16) * px;
      const col = theme.patches[Math.floor(pr() * theme.patches.length)];
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, hexA(col, 0.32)); grad.addColorStop(1, hexA(col, 0));
      g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  for (let i = 0; i < map.w * map.h * 10; i++) {
    g.fillStyle = r() < 0.6 ? hexA(theme.groundSpeck, 0.16 * r()) : `rgba(255,235,210,${(0.07 * r()).toFixed(3)})`;
    g.fillRect(r() * c.width, r() * c.height, (1 + r() * 5) * sp, (1 + r() * 4) * sp);
  }
  for (let row = 0; row < map.h; row++) {
    for (let col = 0; col < map.w; col++) {
      const kind = map.kinds[row * map.w + col];
      const x = col * px, y = row * px;
      if (kind === 'road') {
        g.fillStyle = theme.road; g.fillRect(x, y, px, px);
        if (r() < 0.5) { g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x + r() * px, y + r() * px, 4, 2); }
      }
      if (kind === 'floor') { g.fillStyle = '#6f6b64'; g.fillRect(x, y, px, px); g.strokeStyle = 'rgba(0,0,0,0.18)'; g.strokeRect(x + 0.5, y + 0.5, px / 2, px / 2); g.strokeRect(x + px / 2, y + px / 2, px / 2 - 0.5, px / 2 - 0.5); }
      if (kind === 'water' || kind === 'ford') {
        // A river bed under the water surface; the ford's stones show through shallow water.
        g.fillStyle = kind === 'water' ? '#2f3a34' : '#5f6a5c'; g.fillRect(x, y, px, px);
        if (kind === 'ford') { g.fillStyle = hexA(theme.water ?? '#3f6f86', 0.45); g.fillRect(x, y, px, px); }
      }
      if (kind === 'pad') { g.fillStyle = '#8c8880'; g.fillRect(x, y, px, px); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeRect(x + 0.5, y + 0.5, px - 1, px - 1); }
      if (kind === 'spawn') {
        g.fillStyle = colours[map.grid[row][col] === 'L' ? 0 : 1]; g.globalAlpha = 0.25; g.fillRect(x, y, px, px); g.globalAlpha = 1;
      }
      if (kind === 'ruin' || kind === 'rubble' || kind === 'bunker') {
        const grad = g.createRadialGradient(x + px / 2, y + px / 2, 2, x + px / 2, y + px / 2, px);
        grad.addColorStop(0, 'rgba(25,22,18,0.45)'); grad.addColorStop(1, 'rgba(25,22,18,0)');
        g.fillStyle = grad; g.fillRect(x - px / 2, y - px / 2, px * 2, px * 2);
      }
      if (kind === 'ground' && r() < 0.03) {
        g.fillStyle = 'rgba(20,16,12,0.3)'; g.beginPath(); g.arc(x + px / 2, y + px / 2, px * (0.3 + r() * 0.5), 0, Math.PI * 2); g.fill();
      }
    }
  }
  // The battle area's edge (large maps): a pale line on the ground along the fence.
  if (map.fence) {
    const f = map.fence, k = px / map.tile;
    g.strokeStyle = hexA(theme.fence ?? '#e6e6e6', 0.5); g.lineWidth = Math.max(2, px / 4);
    g.strokeRect(f[0] * k, f[1] * k, (f[2] - f[0]) * k, (f[3] - f[1]) * k);
  }
  // Wheel ruts along the roads: two worn lines a vehicle's width apart.
  const kindAt = (c, r) => (c < 0 || r < 0 || c >= map.w || r >= map.h ? 'edge' : map.kinds[r * map.w + c]);
  g.lineCap = 'round';
  for (let row = 0; row < map.h; row++) {
    for (let col = 0; col < map.w; col++) {
      if (kindAt(col, row) !== 'road') continue;
      const alongX = kindAt(col - 1, row) === 'road' || kindAt(col + 1, row) === 'road';
      const x = col * px, y = row * px;
      for (const off of [0.22, 0.78]) {
        g.strokeStyle = `rgba(20,14,10,${(0.1 + r() * 0.08).toFixed(3)})`;
        g.lineWidth = 1.5 + r() * 1.5;
        g.beginPath();
        if (alongX) { g.moveTo(x, y + px * off + (r() - 0.5) * 2); g.lineTo(x + px, y + px * off + (r() - 0.5) * 2); }
        else { g.moveTo(x + px * off + (r() - 0.5) * 2, y); g.lineTo(x + px * off + (r() - 0.5) * 2, y + px); }
        g.stroke();
      }
    }
  }
  // Contact shadow: the ground darkens where it meets a wall or a block, as it does under
  // the eaves of a real building (the sun's shadow alone leaves buildings looking pasted on).
  // About 1.5 m wide whatever the tile size; on big tiles only buildings get it (round a crate
  // a tile-sized dark square would show).
  const minTall = map.tile > 2 ? 1.5 : 0.5;
  for (let row = 0; row < map.h; row++) {
    for (let col = 0; col < map.w; col++) {
      const k = row * map.w + col;
      if (map.heights[k] < minTall) continue;
      for (const [dc, dr] of DIRS) {
        const nc = col + dc, nr = row + dr;
        if (kindAt(nc, nr) === 'edge' || map.heights[nr * map.w + nc] >= 0.5) continue;
        const ex = (dc > 0 ? col + 1 : dc < 0 ? col : nc) * px, ey = (dr > 0 ? row + 1 : dr < 0 ? row : nr) * px;
        const w = px * Math.min(0.75, 1.5 / map.tile);
        const grad = dc ? g.createLinearGradient(ex, 0, ex + dc * w, 0) : g.createLinearGradient(0, ey, 0, ey + dr * w);
        grad.addColorStop(0, 'rgba(18,12,8,0.42)'); grad.addColorStop(0.35, 'rgba(18,12,8,0.16)'); grad.addColorStop(1, 'rgba(18,12,8,0)');
        g.fillStyle = grad;
        if (dc) g.fillRect(dc > 0 ? ex : ex - w, nr * px, w, px); else g.fillRect(nc * px, dr > 0 ? ey : ey - w, px, w);
      }
    }
  }
  const pads = [];
  map.kinds.forEach((k, i) => { if (k === 'pad') pads.push(i); });
  if (pads.length) {
    let minC = 1e9, maxC = -1, minR = 1e9, maxR = -1;
    for (const i of pads) { const cc = i % map.w, rr = (i - cc) / map.w; minC = Math.min(minC, cc); maxC = Math.max(maxC, cc); minR = Math.min(minR, rr); maxR = Math.max(maxR, rr); }
    const x0 = (minC + maxC + 1) / 2 * px, y0 = (minR + maxR + 1) / 2 * px;
    const rad = Math.min(maxC - minC + 1, maxR - minR + 1) * px * 0.42;
    g.strokeStyle = '#e8c33a'; g.lineWidth = px * 0.4;
    g.beginPath(); g.arc(x0, y0, rad, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#e8c33a'; g.font = `bold ${rad}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('H', x0, y0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

/** A dome with the sky's colours from the horizon up, and the sun. */
function buildSky(root, theme, sunDir, centre, radius = 900) {
  const m = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(theme.skyTop) }, mid: { value: new THREE.Color(theme.sky) }, haze: { value: new THREE.Color(theme.haze) }, sun: { value: sunDir.clone() }, sunCol: { value: new THREE.Color(theme.sun.colour) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 haze; uniform vec3 sun; uniform vec3 sunCol; varying vec3 vDir;
      void main(){ float h = vDir.y; vec3 c = h < 0.0 ? haze : mix(mix(haze, mid, smoothstep(0.0, 0.12, h)), top, smoothstep(0.12, 0.75, h));
      float s = max(dot(vDir, normalize(sun)), 0.0); c += sunCol * (pow(s, 900.0) * 1.5 + pow(s, 14.0) * 0.22); gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), m);
  sky.position.copy(centre);
  sky.renderOrder = -10;
  sky.userData.backdrop = true; // another look may paint its own sky
  root.add(sky);
  if (theme.stars) {
    // A scatter of stars over the upper sky (fixed pattern, presentation only).
    const r = fxRandom(99), pos = [];
    for (let i = 0; i < 1400; i++) {
      const a = r() * Math.PI * 2, y = 0.08 + r() * 0.92, h = Math.sqrt(1 - y * y);
      pos.push(Math.cos(a) * h * radius * 0.89, y * radius * 0.89, Math.sin(a) * h * radius * 0.89);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
    stars.position.copy(centre);
    stars.renderOrder = -9;
    stars.userData.backdrop = true;
    root.add(stars);
  }
}

/** Value noise for the mountains (seeded, cosmetic). */
function noise2(seed) {
  const r = fxRandom(seed);
  const table = new Float32Array(256 * 256);
  for (let i = 0; i < table.length; i++) table[i] = r();
  const at = (x, y) => table[(((y % 256) + 256) % 256) * 256 + (((x % 256) + 256) % 256)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

/** Two rings of ridged mountains round the map: a near range in colour, a far one in haze. */
function buildMountains(root, theme, cx, cz, extra = 0) {
  const n = noise2(1234);
  // Half ridged (sharp crests) and half rolling noise: crests without the paper-shard spikes.
  const ridge = (x, y) => {
    let v = 0, s = 0, amp = 1, f = 1;
    for (let o = 0; o < 6; o++) { v += (1 - Math.abs(n(x * f, y * f) * 2 - 1)) ** 1.6 * amp; s += n(x * f + 31, y * f + 17) * amp; amp *= 0.5; f *= 2.03; }
    return (v * 0.6 + s * 0.55) / 1.97;
  };
  const tint = noise2(4321);
  const rock = new THREE.Color(theme.rock), dark = new THREE.Color(theme.rockDark), peak = new THREE.Color(theme.peak), haze = new THREE.Color(theme.haze), ground = new THREE.Color(theme.ground);
  const ring = (r0, r1, segA, segR, height, hazeMix, seed) => {
    const pos = [], col = [];
    const vert = (i, j) => {
      const a = (i / segA) * Math.PI * 2;
      const f = j / segR;
      const rad = r0 + (r1 - r0) * f;
      const rise = Math.sin(Math.min(1, f * 1.8) * Math.PI / 2) * Math.max(0, 1 - Math.max(0, f - 0.8) * 3);
      const hv = ridge(Math.cos(a) * 4 + seed, Math.sin(a) * 4 + f * 3 + seed);
      const y = rise * height * (0.25 + hv * 1.1) - 1.5;
      const k = Math.min(1, Math.max(0, y / height));
      const cc = k < 0.12 ? ground.clone().lerp(dark, k / 0.12) : k < 0.65 ? dark.clone().lerp(rock, (k - 0.12) / 0.53) : rock.clone().lerp(peak, Math.min(1, (k - 0.65) / 0.25));
      // Bands and patches of lighter and darker rock, so slopes are not one flat colour.
      cc.multiplyScalar(0.88 + tint(Math.cos(a) * 30 + seed, y * 0.08 + f * 6) * 0.24);
      cc.lerp(haze, hazeMix);
      return [cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad, cc];
    };
    for (let i = 0; i < segA; i++) {
      for (let j = 0; j < segR; j++) {
        const q = [vert(i, j), vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)];
        for (const idx of [0, 2, 1, 0, 3, 2]) {
          pos.push(q[idx][0], q[idx][1], q[idx][2]);
          col.push(q[idx][3].r, q[idx][3].g, q[idx][3].b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const near = new THREE.Mesh(ring(85 + extra, 270 + extra, 320, 40, 60, 0, 3), weather(new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0 }), 'rock', look));
  near.receiveShadow = true;
  near.userData.backdrop = true;
  root.add(near);
  const far = new THREE.Mesh(ring(320 + extra, 760 + extra * 0.6, 100, 12, 170, 0.55, 17), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  far.userData.backdrop = true;
  root.add(far);
}

/** Capture point markers: a ring on the ground, a pole with a flag and a letter. */
export function buildPoints(scene, points, neutral) {
  return points.map((p) => {
    const g = new THREE.Group();
    g.position.set(p.x, p.y ?? 0, p.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(p.r - 0.25, p.r, 48), new THREE.MeshBasicMaterial({ color: neutral, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 6), new THREE.MeshLambertMaterial({ color: '#d0d0d0' }));
    pole.position.y = 2.1;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshLambertMaterial({ color: neutral, side: THREE.DoubleSide }));
    flag.position.set(0.62, 3.7, 0);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const cg = c.getContext('2d');
    cg.fillStyle = 'rgba(0,0,0,0.55)'; cg.beginPath(); cg.arc(32, 32, 30, 0, Math.PI * 2); cg.fill();
    cg.fillStyle = '#fff'; cg.font = 'bold 40px sans-serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText(p.id, 32, 34);
    const letter = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
    letter.position.y = 5.2; letter.scale.set(1.4, 1.4, 1);
    letter.renderOrder = 5;
    g.add(ring, pole, flag, letter);
    scene.add(g);
    return { group: g, ring, flag, letter, id: p.id };
  });
}
