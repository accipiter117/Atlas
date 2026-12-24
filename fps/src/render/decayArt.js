// The Decay look's own art, as a 1997 console game would have had it. Presentation only:
// nothing here is cover, and the rules never see it. Loaded only when Decay is chosen.
// - Textures: small (mostly 64 by 64, about 32 texels a metre or coarser), each painted
//   pixel by pixel from a few colour ramps, with several variants of the walls that matter
//   (picked per building), and an invented script for every sign and stencil.
// - Ground: a tiled detail texture per kind of ground (gravel, tarmac, plate, tiles, rubble)
//   laid over the map's own colours.
// - Light baked into the corners, the way games of that era lit their worlds: darker at the
//   foot of walls, in corners and under things, lighter on top edges, and coloured light
//   spilled onto walls and ground from lamps, lit windows and neon signs.
// - Dressing: neon signs and strip lights, cables strung between buildings, wall-mounted air
//   conditioners, pipes, rooftop billboards, posters and puddles that pick up the neon.
// - A painted low-resolution sky per map, with distant silhouettes, city glow, clouds and stars.
// All numbers and colours come from rules/looks/decay.json (art).

import { fxRandom } from './fxRandom.js';
import { groundAt } from '../sim/map.js';

// ---------------------------------------------------------------- the pixel painter

const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixRgb = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const hashN = (...n) => {
  let h = 2166136261;
  for (const x of n) { h = Math.imul(h ^ (x | 0), 16777619); h ^= h >>> 13; }
  h = Math.imul(h, 2246822519); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const textSeed = (s) => { let h = 7; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

/**
 * A small picture painted with a limited palette: every pixel is one of a few colour ramps'
 * steps (dark to light). Shading means stepping along a pixel's own ramp, so a texture never
 * gains colours it didn't start with.
 */
class Pix {
  constructor(w, h, seed) {
    this.w = w; this.h = h;
    this.r = fxRandom(seed >>> 0);
    this.seed = seed >>> 0;
    this.pal = []; // [r, g, b, rampId, step]
    this.ramps = [];
    this.px = new Int16Array(w * h);
  }

  /**
   * A ramp of n steps from a base colour: darker steps lean cool (purple-blue), lighter
   * steps lean warm, as hand-made palettes of the era did. Returns the palette indices.
   */
  ramp(hex, n = 6, lo = 0.32, hi = 1.32) {
    const base = rgbOf(hex), id = this.ramps.length, out = [];
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? lo + ((hi - lo) * i) / (n - 1) : (lo + hi) / 2;
      let c = base.map((v) => v * k);
      if (k < 1) c = mixRgb(c, [c[0] * 0.85, c[1] * 0.8, c[2] * 1.15 + 6], (1 - k) * 0.6);
      else c = mixRgb(c, [c[0] + 18, c[1] + 10, c[2]], (k - 1) * 0.8);
      out.push(this.pal.push([...c.map((v) => Math.max(0, Math.min(255, Math.round(v)))), id, i]) - 1);
    }
    this.ramps.push(out);
    return out;
  }

  /** One fixed colour (a ramp of one). */
  ink(hex) { return this.ramp(hex, 1, 1, 1)[0]; }

  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, i) { x = ((x % this.w) + this.w) % this.w; if (y >= 0 && y < this.h) this.px[y * this.w + x] = i; }
  get(x, y) { x = ((x % this.w) + this.w) % this.w; y = Math.max(0, Math.min(this.h - 1, y)); return this.px[y * this.w + x]; }
  rect(x, y, w, h, i) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (this.inside(xx, yy)) this.set(xx, yy, i); }

  /** Step a pixel along its own ramp (negative darker). */
  step(x, y, d) {
    if (!this.inside(((x % this.w) + this.w) % this.w, y)) return;
    const i = this.get(x, y), p = this.pal[i], ramp = this.ramps[p[3]];
    this.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, p[4] + d))]);
  }

  /** Tileable value noise in 0..1 with a lattice of `cell` pixels. */
  noise(x, y, cell, salt = 0) {
    const gx = Math.max(1, Math.round(this.w / cell)), gy = Math.max(1, Math.round(this.h / cell));
    const fx = (x / this.w) * gx, fy = (y / this.h) * gy;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0;
    const at = (a, b) => hashN(((a % gx) + gx) % gx, ((b % gy) + gy) % gy, this.seed, salt);
    const s = (t) => t * t * (3 - 2 * t);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * s(u);
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * s(u);
    return a + (b - a) * s(v);
  }

  /** Fill an area from a ramp: mid step plus noise, dithered between steps. */
  fill(ramp, mid, amount = 1, cell = 8, x0 = 0, y0 = 0, w = this.w, h = this.h) {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        // Mostly broad patches with a little finer variation and a soft dither between steps:
        // the shapes have to survive being a few screen pixels each at play distance.
        const n = this.noise(x, y, cell) * 0.85 + this.noise(x, y, Math.max(2, cell / 4), 1) * 0.15;
        const v = mid + (n - 0.5) * 2 * amount + BAYER[(y & 3) * 4 + (x & 3)] * 0.45;
        this.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(v)))]);
      }
    }
  }

  /** Darken (or lighten) an irregular blob. */
  blob(cx, cy, rad, d, ragged = 0.45) {
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) {
      for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        const q = Math.hypot(x - cx, y - cy) / rad;
        if (q < 1 - ragged * this.noise(x, y, 4, 7)) this.step(x, y, d);
      }
    }
  }

  /** Streaks running down from the top part (rain and rust stains). */
  drips(n, from = 0, to = 0.5, d = -1, ramp = null) {
    for (let i = 0; i < n; i++) {
      const x = Math.floor(this.r() * this.w), y0 = Math.floor(this.h * (from + this.r() * (to - from)));
      const len = Math.floor(this.h * (0.2 + this.r() * 0.5)), wide = 2 + (this.r() < 0.4 ? 2 : 0);
      for (let y = y0; y < Math.min(this.h, y0 + len); y++) {
        if (this.r() < 0.06) continue;
        for (let k = 0; k < wide; k++) {
          if (ramp) { if (this.r() < 0.6) this.set(x + k, y, ramp[Math.min(ramp.length - 1, 1 + Math.floor(this.r() * 2))]); } else this.step(x + k, y, d);
        }
      }
    }
  }

  /** Crooked cracks: one-pixel random walks, dark with a light edge. */
  cracks(n, len = 14) {
    for (let i = 0; i < n; i++) {
      let x = Math.floor(this.r() * this.w), y = Math.floor(this.r() * this.h);
      for (let k = 0; k < len; k++) {
        this.step(x, y, -2); this.step(x + 1, y, 1);
        x += Math.round((this.r() - 0.5) * 2.4); y += this.r() < 0.7 ? 1 : 0;
      }
    }
  }

  rivet(x, y, lit, dark) { this.set(x, y, lit); this.set(x + 1, y + 1, dark); }

  /** Diagonal warning stripes, a little worn. */
  hazard(x0, y0, w, h, yellow, black, step = 4) {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const on = Math.floor((x + y) / step) % 2 === 0;
        this.set(x, y, on ? yellow : black);
        if (this.r() < 0.12) this.step(x, y, -1);
      }
    }
  }

  /**
   * The invented script: each glyph is a 3 by 5 shape grown from a stem and a few bars,
   * so signs read as writing without being any real alphabet.
   */
  glyphs(x, y, count, ink, seed, scale = 1, gap = 1) {
    const r = fxRandom(seed >>> 0);
    let cx = x;
    for (let i = 0; i < count; i++) {
      const code = Math.floor(r() * 24), g = glyph(code);
      for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) {
        if (g[gy * 3 + gx]) this.rect(cx + gx * scale, y + gy * scale, scale, scale, ink);
      }
      cx += (3 + gap) * scale;
      if (r() < 0.15) cx += 2 * scale; // a space now and then
    }
    return cx;
  }

  /** The picture as a canvas (marked so the Decay look never shrinks it again). */
  canvas() {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const g = c.getContext('2d'), img = g.createImageData(this.w, this.h);
    for (let i = 0; i < this.px.length; i++) {
      const p = this.pal[this.px[i]] ?? [255, 0, 255];
      img.data[i * 4] = p[0]; img.data[i * 4 + 1] = p[1]; img.data[i * 4 + 2] = p[2]; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    c.decayArt = true;
    return c;
  }
}

const glyphCache = new Map();
function glyph(code) {
  if (glyphCache.has(code)) return glyphCache.get(code);
  const r = fxRandom(9001 + code * 31);
  const g = new Array(15).fill(0);
  const stem = Math.floor(r() * 3);
  for (let y = 0; y < 5; y++) g[y * 3 + stem] = 1;
  for (const y of [0, 2, 4]) if (r() < 0.6) { const a = Math.floor(r() * 3), b = Math.floor(r() * 3); for (let x = Math.min(a, b, stem); x <= Math.max(a, b, stem); x++) g[y * 3 + x] = 1; }
  if (r() < 0.4) g[(1 + Math.floor(r() * 3)) * 3 + (2 - stem)] = 1;
  if (r() < 0.3) g[Math.floor(r() * 15)] = 1;
  glyphCache.set(code, g);
  return g;
}

/** Side-by-side variants of one painter in a single canvas (the world picks one per building). */
function variants(n, size, paintOne) {
  const parts = [];
  for (let v = 0; v < n; v++) parts.push(paintOne(v));
  if (n === 1) return parts[0];
  const c = document.createElement('canvas');
  const pw = parts[0].width;
  c.width = pw * n; c.height = parts[0].height;
  const g = c.getContext('2d');
  parts.forEach((p, i) => g.drawImage(p, i * pw, 0));
  c.decayArt = true;
  c.decayVariants = n;
  return c;
}

/**
 * Merge every k by k block of a painted canvas into its most common colour (the darker one on a
 * tie), so single-pixel speckle drops out and only bold shapes and lines survive. This is what
 * lets the art read at play distance: big walls end up at about 16 texels a metre.
 */
function chunky(c, k, contrast = 1) {
  if (!c) return c;
  if (k <= 1 || c.width % k || c.height % k) return contrast === 1 ? c : stretch(c, contrast);
  const w = c.width / k, h = c.height / k, src = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const g = out.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) {
    const counts = new Map();
    for (let yy = 0; yy < k; yy++) for (let xx = 0; xx < k; xx++) {
      const i = ((by * k + yy) * c.width + bx * k + xx) * 4;
      const key = (src[i] << 16) | (src[i + 1] << 8) | src[i + 2];
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    let best = -1, bestN = 0, bestL = 1e9;
    for (const [key, n] of counts) {
      const l = ((key >> 16) & 255) * 0.3 + ((key >> 8) & 255) * 0.59 + (key & 255) * 0.11;
      if (n > bestN || (n === bestN && l < bestL)) { best = key; bestN = n; bestL = l; }
    }
    const o = (by * w + bx) * 4;
    d[o] = (best >> 16) & 255; d[o + 1] = (best >> 8) & 255; d[o + 2] = best & 255; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  out.decayArt = true;
  if (c.decayVariants) out.decayVariants = c.decayVariants;
  return contrast === 1 ? out : stretch(out, contrast);
}

/**
 * Push a texture's light and dark apart around its own average brightness, keeping each pixel's
 * colour: seams, stains and panels then still read after fog, dusk light and the palette.
 */
function stretch(c, k) {
  const g = c.getContext('2d'), img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  const mean = sum / (d.length / 4);
  for (let i = 0; i < d.length; i += 4) {
    const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, want = mean + (l - mean) * k, f = l > 1 ? want / l : 1;
    for (let j = 0; j < 3; j++) d[i + j] = Math.max(0, Math.min(255, Math.round(d[i + j] * f)));
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---------------------------------------------------------------- the textures

// A few shared touches.
function stains(P, n, d = -1) { for (let i = 0; i < n; i++) P.blob(P.r() * P.w, P.r() * P.h, 5 + P.r() * 10, i % 3 === 0 ? d - 1 : d, 0.35); }
function grimeFoot(P, rows, d = -1) {
  rows = Math.round(rows * 1.6);
  for (let x = 0; x < P.w; x++) {
    const top = P.h - rows + Math.round((P.noise(x, 0, 12, 3) - 0.5) * rows);
    for (let y = top; y < P.h; y++) P.step(x, y, y > P.h - rows / 2 ? d - 1 : d);
  }
}
function poster(P, x, y, w, h, neon, seed) {
  const r = fxRandom(seed);
  const paper = P.ramp(['#c9c2ad', '#b8c4c9', '#d1b8a8'][Math.floor(r() * 3)], 4, 0.55, 1.1);
  const ink = P.ramp(neon[Math.floor(r() * neon.length)], 3, 0.5, 1);
  P.fill(paper, 2.2, 0.8, 4, x, y, w, h);
  P.rect(x + 1, y + 1, w - 2, Math.floor(h * 0.45), ink[1]);
  P.blob(x + w / 2, y + h * 0.28, Math.min(w, h) * 0.18, 1);
  P.glyphs(x + 1, y + Math.floor(h * 0.55), Math.max(1, Math.floor((w - 2) / 4)), ink[0], seed + 5);
  // Torn corners and a peeling edge.
  P.set(x + w - 1, y, paper[0]); P.set(x, y + h - 1, paper[0]); P.set(x + w - 1, y + h - 1, paper[0]);
  for (let yy = y + h - 3; yy < y + h; yy++) if (r() < 0.6) P.step(x + Math.floor(r() * w), yy, -1);
}
function windowBox(P, x, y, w, h, lit, frame) {
  P.rect(x - 1, y - 1, w + 2, h + 2, frame[0]);
  P.rect(x, y, w, h, frame[3]);
  const glass = lit ? P.ramp('#f2b25a', 4, 0.6, 1.15) : P.ramp('#3a5468', 4, 0.35, 1.1);
  for (let yy = y + 1; yy < y + h - 1; yy++) {
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      const t = (yy - y) / h;
      let s = lit ? 2 + (t < 0.3 ? 1 : 0) : 1 + (((xx - x) + (yy - y)) % 9 === 0 ? 2 : 0);
      if (lit && (yy - y) % 3 === 0) s -= 1; // blinds
      P.set(xx, yy, glass[Math.max(0, Math.min(3, s))]);
    }
  }
  P.rect(x + Math.floor(w / 2), y, 1, h, frame[1]);
}

/**
 * Every standard texture, repainted for Decay. Returns a canvas, or null to keep the standard one.
 * Painted at full size, then merged into chunks (art.chunk, art.chunkKeep lists any to leave fine).
 */
export function paint(name, o = {}, cfg) {
  const A = cfg.art ?? {}, k = (A.chunkKeep ?? []).includes(name) ? 1 : (A.chunk ?? 1);
  return chunky(paintFine(name, o, cfg), k, A.textureContrast ?? 1);
}

function paintFine(name, o = {}, cfg) {
  const A = cfg.art ?? {}, neon = A.neon ?? ['#ff2e88', '#28e0ff', '#7dff4a', '#ffb020'];
  const nVar = (A.variants ?? {})[name] ?? 1;
  const seed = textSeed(`${name}:${JSON.stringify(o)}`);
  const S = 64;
  const P = (s = S, v = 0, h = s) => new Pix(s, h, seed + v * 7919);
  switch (name) {
    case 'panel': return variants(nVar, S, (v) => {
      const p = P(S, v), wall = p.ramp(['#8f877b', '#8a8a80', '#958a7a'][v % 3], 6), metal = p.ramp('#4a4f57', 4, 0.4, 1.2);
      const band = p.ramp('#b25a2a', 3, 0.55, 1.1), dark = metal[0];
      // Bold enough to survive being merged into 2 by 2 chunks: lines 2 to 4 pixels wide,
      // a pale cap, a recessed middle seam with a lit edge, a darker kick plate, big rivets.
      p.fill(wall, 3.0, 0.7, 32);
      for (let y = 0; y < S; y++) { p.set(30, y, wall[0]); p.set(31, y, wall[0]); p.set(32, y, wall[5]); p.set(33, y, wall[4]); }
      for (let y = 0; y < S; y++) { p.set(0, y, wall[1]); p.set(1, y, wall[1]); p.set(62, y, wall[4]); p.set(63, y, wall[4]); }
      for (let x = 0; x < S; x++) { p.set(x, 0, wall[5]); p.set(x, 1, wall[5]); p.set(x, 2, wall[1]); p.set(x, 3, wall[1]); }
      p.fill(metal, 1.8, 0.4, 16, 0, 50, S, 14);
      for (let x = 0; x < S; x++) { p.set(x, 50, metal[3]); p.set(x, 51, metal[3]); }
      for (let x = 0; x < S; x++) for (let y = 44; y < 50; y++) p.set(x, y, band[y < 46 ? 2 : 1]);
      for (const x of [4, 26, 36, 58]) for (const y of [6, 40]) { p.rect(x, y, 2, 2, wall[5]); p.rect(x + 2, y + 2, 2, 2, wall[0]); }
      if (o.kind === 'window') windowBox(p, 13, 14, 38, 20, o.lit, metal);
      if (o.kind === 'door') {
        p.hazard(13, 18, 38, 46, p.ink('#d9a520'), p.ink('#1c1a19'));
        p.fill(metal, 1.6, 0.6, 8, 16, 21, 32, 43);
        for (let y = 21; y < 64; y++) p.set(32, y, metal[0]);
        windowBox(p, 26, 25, 12, 7, o.lit, metal);
        p.rect(44, 15, 3, 2, p.ink('#ff3030'));
      }
      if (o.kind === 'vent') {
        p.rect(18, 14, 28, 16, dark);
        for (let y = 15; y < 29; y += 2) p.rect(19, y, 26, 1, metal[2]);
        p.glyphs(6, 34, 7, p.ink('#e0b030'), seed + 3, 2, 1);
      }
      p.drips(10 + v * 3, 0.02, 0.4);
      stains(p, 3 + v);
      grimeFoot(p, 10);
      if (o.kind === 'plain' && v === 1) poster(p, 38, 16, 18, 24, neon, seed + 11);
      if (v === 2) p.glyphs(4, 52, 5, p.ramp(neon[(seed >>> 3) % neon.length], 2, 0.8, 1.1)[1], seed + 17, 2, 0);
      return p.canvas();
    });
    case 'roof': { const p = P(), tar = p.ramp('#46423f', 6); p.fill(tar, 2.2, 1.4, 6); for (let i = 0; i < 5; i++) p.blob(p.r() * S, p.r() * S, 3 + p.r() * 6, -1); p.rect(28, 28, 6, 6, tar[0]); p.rect(29, 29, 4, 4, tar[1]); for (let x = 0; x < S; x++) { p.set(x, 0, tar[5]); p.set(0, x, tar[5]); } return p.canvas(); }
    case 'trim': { const p = P(32), m = p.ramp('#7d7a74', 5); p.fill(m, 2.4, 0.8, 8); for (let y = 0; y < 32; y += 8) for (let x = 0; x < 32; x++) p.step(x, y, -1); p.drips(5, 0, 0.3); return p.canvas(); }
    case 'hazard': { const p = P(32); p.hazard(0, 0, 32, 32, p.ink('#d9a520'), p.ink('#1d1b1a'), 4); stains(p, 2); return p.canvas(); }
    case 'corr': { const p = P(), c = p.ramp('#d6d4d0', 6, 0.35, 1.15), rust = p.ramp('#8a4a26', 4, 0.5, 1.15);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) p.set(x, y, c[[5, 5, 4, 2, 1, 1, 2, 4][x % 8] + (p.noise(x, y, 24) > 0.7 ? -1 : 0)]);
      for (let x = 0; x < S; x++) { p.set(x, 0, c[0]); p.set(x, 1, c[1]); p.set(x, S - 2, c[1]); p.set(x, S - 1, c[0]); }
      p.drips(8, 0, 0.2, -1, rust); stains(p, 3);
      p.glyphs(6, 6, 6, c[5], seed + 1, 2, 1);
      p.glyphs(6, 20, 3, c[5], seed + 2, 2, 1);
      grimeFoot(p, 6); return p.canvas(); }
    case 'containerEnd': { const p = P(), c = p.ramp('#d0ceca', 6, 0.35, 1.15), rust = p.ramp('#8a4a26', 4, 0.5, 1.15);
      p.fill(c, 3, 0.6, 16); p.rect(31, 2, 2, S - 4, c[0]);
      for (const x of [11, 20, 43, 52]) { p.rect(x, 3, 2, S - 6, c[1]); p.rect(x - 2, 30, 6, 4, c[0]); }
      for (let x = 0; x < S; x++) { p.set(x, 0, c[0]); p.set(x, S - 1, c[0]); }
      p.drips(8, 0.6, 0.9, -1, rust); grimeFoot(p, 8); return p.canvas(); }
    case 'crate': { const p = P(32), w = p.ramp(o.tone ?? '#6d7059', 5, 0.4, 1.25), m = p.ramp('#3b3e42', 3, 0.5, 1.1);
      p.fill(w, 2.2, 0.6, 8); for (let y = 0; y < 32; y += 8) for (let x = 0; x < 32; x++) p.set(x, y, w[0]);
      for (let i = 2; i < 30; i++) { p.set(i, i, w[4]); p.set(i + 1, i, w[3]); }
      p.rect(0, 0, 4, 4, m[1]); p.rect(28, 0, 4, 4, m[1]); p.rect(0, 28, 4, 4, m[1]); p.rect(28, 28, 4, 4, m[1]);
      p.glyphs(2, 20, 3, p.ink('#e2b32c'), seed + 4, 2, 1); return p.canvas(); }
    case 'concrete': { const p = P(), c = p.ramp('#8e8a82', 6);
      p.fill(c, 2.6, 0.8, 8);
      for (let y = 0; y < S; y += 16) { for (let x = 0; x < S; x++) { p.set(x, y, c[0]); p.set(x, y + 1, c[0]); } const off = (y / 16) % 2 ? 16 : 0; for (let x = off; x < S; x += 32) for (let yy = y; yy < y + 16; yy++) { p.set(x, yy, c[0]); p.set(x + 1, yy, c[0]); } }
      p.cracks(3); stains(p, 4); grimeFoot(p, 8); return p.canvas(); }
    case 'barrier': { const p = P(), c = p.ramp('#9a958a', 6); p.fill(c, 2.8, 0.8, 8); p.hazard(0, 18, S, 8, p.ink('#d9a520'), p.ink('#1d1b1a'), 4); p.cracks(2); grimeFoot(p, 10); return p.canvas(); }
    case 'tank': { const p = P(), c = p.ramp('#b8b2a6', 6), band = p.ramp('#b25a2a', 3, 0.55, 1.1);
      p.fill(c, 3, 0.7, 16);
      for (let y = 0; y < S; y += 16) for (let x = 0; x < S; x++) { p.set(x, y, c[1]); p.set(x, y + 1, c[4]); }
      for (let y = 0; y < S; y += 16) for (let yy = y; yy < y + 16; yy++) p.set(((y / 16) % 2) * 32 + 16, yy, c[1]);
      for (let x = 0; x < S; x++) for (let y = 6; y < 9; y++) p.set(x, y, band[1]);
      p.hazard(0, 52, S, 5, p.ink('#d9a520'), p.ink('#1d1b1a'), 3);
      p.glyphs(4, 24, 4, c[0], seed + 6, 2); p.glyphs(36, 24, 4, c[0], seed + 6, 2);
      p.drips(14, 0.1, 0.5); grimeFoot(p, 8); return p.canvas(); }
    case 'hallWall': case 'hallWallLit': return variants(nVar, S, (v) => {
      const p = P(S, v), c = p.ramp(['#6f777a', '#77716c', '#6b7270'][v % 3], 6), frame = p.ramp('#2c3034', 4, 0.5, 1.4), rust = p.ramp('#8a4a26', 4, 0.5, 1.15);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) p.set(x, y, c[[5, 5, 4, 3, 2, 1, 2, 4][x % 8] - (p.noise(x, y, 24) > 0.68 ? 1 : 0)]);
      for (let x = 0; x < S; x += 16) windowBox(p, x + 2, 5, 12, 9, name === 'hallWallLit' && hashN(x, v, seed) > 0.25, frame);
      for (let x = 0; x < S; x++) { p.set(x, 30, c[0]); p.set(x, 31, c[0]); p.set(x, 32, c[5]); p.set(x, 33, c[5]); }
      p.drips(10, 0.35, 0.6, -1, rust);
      if (v === 1) poster(p, 40, 38, 14, 18, neon, seed + 21);
      grimeFoot(p, 12); return p.canvas();
    });
    case 'rollerDoor': { const p = P(), c = p.ramp('#646a6e', 5); p.hazard(0, 0, S, S, p.ink('#d9a520'), p.ink('#1d1b1a'), 5); p.fill(c, 2.4, 0.5, 8, 5, 5, 54, 59); for (let y = 5; y < S; y += 3) for (let x = 5; x < 59; x++) p.set(x, y, c[0]); grimeFoot(p, 6); return p.canvas(); }
    case 'olive': { const p = P(), c = p.ramp('#56603e', 6); p.fill(c, 2.6, 0.8, 8); for (let x = 0; x < S; x += 16) for (let y = 0; y < S; y++) { p.set(x, y, c[0]); p.set(x + 1, y, c[4]); } for (let x = 4; x < S; x += 16) for (const y of [3, 60]) p.rivet(x, y, c[5], c[0]); p.glyphs(14, 26, 4, c[5], seed + 9, 2, 1); stains(p, 3); grimeFoot(p, 8); return p.canvas(); }
    case 'habWall': { const p = P(), c = p.ramp('#3e4246', 6), glass = p.ramp(o.lit ? '#ffb04a' : '#8a6a3a', 3, 0.6, 1.2);
      p.fill(c, 2.6, 0.7, 16); p.rect(0, 0, S, 5, c[0]); p.hazard(0, 58, S, 6, p.ink('#d9a520'), p.ink('#1d1b1a'), 3);
      for (const cx of [17, 46]) for (let y = 14; y < 34; y++) for (let x = cx - 10; x <= cx + 10; x++) {
        const q = Math.hypot((x - cx) / 10, (y - 24) / 10);
        if (q < 1) p.set(x, y, q > 0.82 ? c[0] : glass[q < 0.5 && x < cx ? 2 : 1]);
      }
      p.drips(8, 0.4, 0.6); return p.canvas(); }
    case 'ruin': { const p = P(), c = p.ramp('#857f73', 6), rust = p.ramp('#8a4a26', 3, 0.6, 1.1), brick = p.ramp('#7a4a3a', 4, 0.5, 1.1);
      p.fill(c, 2.4, 1, 8); p.cracks(8, 18);
      for (let i = 0; i < 3; i++) { const bx = Math.floor(p.r() * 48), by = Math.floor(p.r() * 48); for (let y = by; y < by + 12; y++) for (let x = bx; x < bx + 16; x++) p.set(x, y, brick[(y - by) % 4 === 0 || (x - bx + ((y - by) >> 2) * 4) % 8 === 0 ? 0 : 2]); }
      for (let i = 0; i < 4; i++) { const x = Math.floor(p.r() * S); for (let y = Math.floor(p.r() * 20); y < 40; y += 1) p.set(x, y, rust[1]); }
      p.blob(44, 18, 12, -2); return p.canvas(); }
    case 'sandbag': { const p = P(), c = p.ramp('#8f7f58', 6); p.fill(c, 1, 0.3, 8);
      for (let row = 0; row < 4; row++) for (let i = -1; i < 4; i++) {
        const cx = i * 21 + (row % 2) * 10 + 10, cy = row * 16 + 8;
        for (let y = cy - 7; y <= cy + 7; y++) for (let x = cx - 10; x <= cx + 10; x++) {
          const q = Math.hypot((x - cx) / 10, (y - cy) / 7);
          if (q < 1) p.set(x, y, c[Math.max(0, Math.min(5, Math.round(4 - (y - cy + 7) / 4 - q * 1.2 + BAYER[(y & 3) * 4 + (x & 3)])))]);
        }
      }
      return p.canvas(); }
    case 'armour': { const p = P(), c = p.ramp('#3f453a', 6); p.fill(c, 2.6, 0.6, 8); for (let x = 0; x < S; x += 16) for (let y = 0; y < S; y++) { p.set(x, y, c[0]); p.set(x + 1, y, c[4]); } for (let x = 4; x < S; x += 8) for (const y of [4, 59]) p.rivet(x, y, c[5], c[0]); for (let i = 0; i < 8; i++) { const x = Math.floor(p.r() * S), y = Math.floor(p.r() * S); for (let k = 0; k < 6; k++) p.step(x + k, y + (k >> 1), 2); } return p.canvas(); }
    case 'metal': { const p = P(32), c = p.ramp('#646a6e', 5); p.fill(c, 2.2, 0.8, 8); for (let i = 0; i < 6; i++) { const x = Math.floor(p.r() * 32), y = Math.floor(p.r() * 32); for (let k = 0; k < 5; k++) p.step(x + k, y, 2); } for (const [x, y] of [[2, 2], [28, 2], [2, 28], [28, 28]]) p.rivet(x, y, c[4], c[0]); return p.canvas(); }
    case 'rust': { const p = P(32), c = p.ramp('#7a4a2c', 6); p.fill(c, 2.4, 1.6, 4); return p.canvas(); }
    case 'solar': { const p = P(), c = p.ramp('#203a66', 5, 0.35, 1.2), f = p.ramp('#9aa2aa', 3, 0.6, 1.1); p.rect(0, 0, S, S, f[1]); for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) p.fill(c, 1.6 + (y === 0 ? 1 : 0), 0.6, 4, x * 10 + 3, y * 16 + 2, 9, 14); for (let i = 0; i < 6; i++) p.set(Math.floor(p.r() * S), Math.floor(p.r() * S), c[4]); return p.canvas(); }
    case 'ground': { const p = P(), g = p.ramp(o.base ?? '#8a6a4a', 6, 0.45, 1.25), sp = p.ramp(o.speck ?? '#4a3a2a', 3, 0.6, 1.1); p.fill(g, 2.6, 1.2, 8); for (let i = 0; i < 60; i++) { const x = Math.floor(p.r() * S), y = Math.floor(p.r() * S); p.set(x, y, sp[Math.floor(p.r() * 3)]); if (p.r() < 0.4) p.set(x + 1, y, g[5]); } return p.canvas(); }
    default: return null;
  }
}

// ---------------------------------------------------------------- the ground's detail

/**
 * One tile of detail per pattern, side by side (64 by 64 each, a 2 m tile at 32 texels a
 * metre), painted mid grey so it can be multiplied over the map's own colours.
 */
function floorAtlas(patterns, k = 1, contrast = 1) {
  const S = 64, c = document.createElement('canvas'), T = S / k;
  c.width = T * patterns.length; c.height = T;
  const g = c.getContext('2d');
  patterns.forEach((name, i) => {
    const p = new Pix(S, S, textSeed(`floor:${name}`)), m = p.ramp('#808080', 6, 0.5, 1.45);
    // Gravel: broad patches of light and dark with stones 2 to 4 pixels across (a pixel is lost
    // to the 2 by 2 merge), so open ground reads as ground at 20 m and not as a smooth wash.
    if (name === 'gravel') {
      p.fill(m, 2.6, 1.4, 16);
      for (let k = 0; k < 18; k++) { const x = Math.floor(p.r() * S / 2) * 2, y = Math.floor(p.r() * S / 2) * 2, w = 2 + 2 * Math.floor(p.r() * 2); p.rect(x, y, w, 2, m[4]); p.rect(x, y + 2, w, 2, m[1]); }
      for (let k = 0; k < 3; k++) p.blob(p.r() * S, p.r() * S, 8 + p.r() * 8, -1, 0.3);
    }
    else if (name === 'tarmac') { p.fill(m, 2.2, 0.8, 4); p.cracks(3, 20); for (let k = 0; k < 2; k++) p.blob(p.r() * S, p.r() * S, 6 + p.r() * 6, -1, 0.2); }
    else if (name === 'plate') { p.fill(m, 2.8, 0.6, 16); for (let x = 0; x < S; x++) { p.set(x, 0, m[0]); p.set(0, x, m[0]); p.set(x, 32, m[0]); p.set(32, x, m[0]); } for (const x of [3, 28, 35, 60]) for (const y of [3, 28, 35, 60]) p.rivet(x, y, m[5], m[0]); for (let y = 40; y < 56; y += 3) for (let x = 40; x < 56; x++) p.set(x, y, m[0]); }
    else if (name === 'tiles') { p.fill(m, 2.8, 0.5, 8); for (let x = 0; x < S; x++) for (const y of [0, 16, 32, 48]) { p.set(x, y, m[0]); p.set(y, x, m[0]); p.set(x, y + 1, m[4]); } p.cracks(2, 10); }
    else if (name === 'rubble') { p.fill(m, 2.2, 1.6, 6); for (let k = 0; k < 10; k++) p.blob(p.r() * S, p.r() * S, 2 + p.r() * 4, 1, 0.5); p.cracks(3, 10); }
    else { p.fill(m, 2.6, 0.3, 16); }
    g.drawImage(chunky(p.canvas(), k, contrast), i * T, 0);
  });
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

/** Which detail each tile gets, as a small data texture (one texel a tile). */
function kindTexture(map, art, patterns) {
  const data = new Uint8Array(map.w * map.h * 4), pick = art.floor ?? {};
  for (let k = 0; k < map.w * map.h; k++) {
    const pat = pick[map.kinds[k]] ?? pick['*'] ?? patterns[0];
    data[k * 4] = Math.max(0, patterns.indexOf(pat));
  }
  const t = new THREE.DataTexture(data, map.w, map.h, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- baked corner light

const BAKE_VERT = 'attribute vec4 decayBake;\nvarying vec4 vDecayBake;';
/** A world material that reads the baked corner light (a copy, so nothing else is touched). */
function baked(m, floor) {
  // clone() copies userData through JSON, and Decay's materials refer to each other there.
  const keep = m.userData;
  m.userData = {};
  const c = m.clone();
  m.userData = keep;
  c.userData = { decayBaked: true, noShadow: keep.noShadow };
  // Rocks (flat-shaded, no texture of their own) get a cracked, speckled rock texture.
  // Anything else plain (posts, dark metal, kerbs) gets a faint grit, as nothing was untextured then.
  if (!c.map && keep.flat) c.map = cached('rockTex', () => smallTex((p) => { const r = p.ramp('#b0aaa0', 6, 0.5, 1.2); p.fill(r, 3, 1.3, 4); p.cracks(4, 10); for (let i = 0; i < 20; i++) p.set(Math.floor(p.r() * 32), Math.floor(p.r() * 32), r[5]); }, 32, 55));
  else if (!c.map && !floor) c.map = cached('gritTex', () => smallTex((p) => { const r = p.ramp('#c8c8c8', 5, 0.72, 1.12); p.fill(r, 2.4, 1.1, 4); }, 32, 56));
  c.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BAKE_VERT}${floor ? '\nvarying vec3 vDecayW;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDecayBake = decayBake;${floor ? '\nvDecayW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;' : ''}`);
    let frag = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vDecayBake;${floor ? '\nvarying vec3 vDecayW;\nuniform sampler2D decayKinds; uniform sampler2D decayAtlas; uniform vec4 decayGrid;' : ''}`);
    let after = '\ndiffuseColor.rgb *= vDecayBake.a;';
    if (floor) {
      Object.assign(shader.uniforms, floor);
      after = `
{
  vec2 dtc = vDecayW.xz / decayGrid.z;
  vec2 dcell = floor( dtc );
  float dslot = floor( texture2D( decayKinds, ( dcell + 0.5 ) / decayGrid.xy ).r * 255.0 + 0.5 );
  vec2 df = fract( dtc );
  diffuseColor.rgb *= texture2D( decayAtlas, vec2( ( dslot + df.x ) / decayGrid.w, df.y ) ).rgb * 2.0;
}` + after;
    }
    frag = frag.replace('#include <map_fragment>', `#include <map_fragment>${after}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vDecayBake.rgb * diffuseColor.rgb;');
    shader.fragmentShader = frag;
  };
  // Each patched copy needs its own program (the floor's differs from the walls').
  c.customProgramCacheKey = () => (floor ? 'decayFloor' : 'decayBake');
  return c;
}

/** Lamps, lit rooms and signs as light sources for baking: from the world's glows and Decay's own. */
function gatherLights(root, cfg) {
  const B = cfg.art?.bake ?? {}, out = [];
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (o.isSprite && o.material.blending === THREE.AdditiveBlending && !o.userData.backdrop) {
      o.getWorldPosition(v);
      const col = o.material.color;
      out.push({ x: v.x, y: v.y, z: v.z, c: [col.r, col.g, col.b], r: B.lampRadius ?? 7, k: (B.lampStrength ?? 0.6) * Math.min(1, o.material.opacity + 0.3) });
    }
    if (o.userData.decayLights) out.push(...o.userData.decayLights);
  });
  return out;
}

/**
 * Bake light into the corners of every world mesh not yet baked: darker at the foot of walls,
 * in corners and underneath, lighter on top edges, a little noise, and coloured spill from
 * lights within reach. Stored per corner (vertex) as decayBake: spill rgb, shade in a.
 */
function bakeAll(root, map, cfg, lights) {
  const B = cfg.art?.bake ?? {};
  const cell = 8, grid = new Map();
  for (const L of lights) {
    const key = `${Math.floor(L.x / cell)},${Math.floor(L.z / cell)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(L);
  }
  const users = new Map();
  root.traverse((o) => { if (o.isMesh && o.geometry) users.set(o.geometry, (users.get(o.geometry) ?? 0) + 1); });
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  const t = map.tile, blocked = (x, z) => {
    const c = Math.floor(x / t), r = Math.floor(z / t);
    if (c < 0 || r < 0 || c >= map.w || r >= map.h) return false;
    return map.heights[r * map.w + c] >= 0.5;
  };
  const swaps = new Map();
  let count = 0;
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.userData.backdrop || o.userData.plain || o.userData.decaySky) return;
    const m = o.material;
    if (!m || Array.isArray(m) || !m.isMeshLambertMaterial || m.transparent) return;
    const geo = o.geometry;
    if (!geo?.attributes?.position || users.get(geo) > 1) return;
    if (!geo.attributes.decayBake) {
      const pos = geo.attributes.position, nor = geo.attributes.normal, N = pos.count;
      const out = new Float32Array(N * 4);
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < N; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if (nor) n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); else n.set(0, 1, 0);
        const h = v.y - groundAt(map, v.x, v.z);
        const side = 1 - Math.abs(n.y);
        let a = 1;
        a *= 1 - side * (1 - (B.foot ?? 0.55)) * (1 - Math.min(1, Math.max(0, h / (B.footHeight ?? 1.6))));
        if (n.y > 0.6 && h > 0.3) a *= B.top ?? 1.15;
        if (n.y < -0.6) a *= B.under ?? 0.6;
        if (n.y > 0.6 && h < 0.2) {
          const d = B.contactReach ?? 0.8;
          let k = 0;
          for (const [dx, dz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (blocked(v.x + dx, v.z + dz)) k++;
          if (k) a *= 1 - (1 - (B.contact ?? 0.6)) * Math.min(1, k / 2);
        }
        a *= 1 + (hashN(Math.round(v.x * 4), Math.round(v.y * 4), Math.round(v.z * 4)) - 0.5) * 2 * (B.jitter ?? 0.06);
        let sr = 0, sg = 0, sb = 0;
        const cx = Math.floor(v.x / cell), cz = Math.floor(v.z / cell);
        for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
          const list = grid.get(`${gx},${gz}`);
          if (!list) continue;
          for (const L of list) {
            const dx = L.x - v.x, dy = L.y - v.y, dz = L.z - v.z, d = Math.hypot(dx, dy, dz);
            if (d >= L.r) continue;
            const f = (1 - d / L.r) ** 2 * L.k * (0.35 + 0.65 * Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / Math.max(0.01, d)));
            sr += L.c[0] * f; sg += L.c[1] * f; sb += L.c[2] * f;
          }
        }
        const s = B.spill ?? 1;
        out[i * 4] = Math.min(2, sr * s); out[i * 4 + 1] = Math.min(2, sg * s); out[i * 4 + 2] = Math.min(2, sb * s); out[i * 4 + 3] = a;
      }
      geo.setAttribute('decayBake', new THREE.BufferAttribute(out, 4));
      count += N;
    }
    if (!m.userData.decayBaked) {
      if (!swaps.has(m)) swaps.set(m, baked(m, o.userData.floor ? o.userData.decayFloorUniforms : null));
      o.material = swaps.get(m);
    }
  });
  return count;
}

/**
 * Walls that use a texture with several variants: each building (tile) picks one, so a street
 * of the same prefab doesn't repeat. Rewrites the face's texture coordinates once.
 */
function pickVariants(root) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.decayVariants) return;
    const m = o.material, img = m?.map?.image, n = img?.decayVariants;
    if (!n || !o.geometry?.attributes?.uv) return;
    o.userData.decayVariants = true;
    const geo = o.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, nor = geo.attributes.normal;
    const idx = geo.index ? geo.index.array : null, tris = (idx ? idx.length : pos.count) / 3;
    const done = new Uint8Array(pos.count), v = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let f = 0; f < tris; f++) {
      const ids = [0, 1, 2].map((k) => (idx ? idx[f * 3 + k] : f * 3 + k));
      c.set(0, 0, 0);
      for (const i of ids) c.add(v.fromBufferAttribute(pos, i));
      c.multiplyScalar(1 / 3).applyMatrix4(o.matrixWorld);
      if (nor) nn.fromBufferAttribute(nor, ids[0]); else nn.set(0, 0, 1);
      // Step a little into the wall, so the face belongs to the building behind it.
      const k = Math.floor(hashN(Math.floor((c.x - nn.x * 0.3) / 2), Math.floor((c.z - nn.z * 0.3) / 2), 77) * n);
      for (const i of ids) {
        if (done[i]) continue;
        done[i] = 1;
        const u = Math.min(1, Math.max(0, uv.getX(i)));
        uv.setX(i, (u + k) / n);
      }
    }
    uv.needsUpdate = true;
  });
}

// ---------------------------------------------------------------- dressing

/** Many small pieces merged into one mesh per material (few draw calls). */
class Merge {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  add(geo, m, uvRect = null, colour = null) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      let a = uv ? uv.getX(i) : 0, b = uv ? uv.getY(i) : 0;
      if (uvRect) { a = uvRect[0] + a * (uvRect[2] - uvRect[0]); b = uvRect[1] + b * (uvRect[3] - uvRect[1]); }
      this.u.push(a, b);
      if (colour) this.c.push(...colour);
    }
  }
  mesh(material) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return new THREE.Mesh(g, material);
  }
}

const GEO = {
  plane: new THREE.PlaneGeometry(1, 1),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 6),
};
const mat4 = (x, y, z, ry, sx, sy, sz, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(sx, sy, sz));

/** A sheet of neon signs: dark backing, a tube border and glyphs, in each neon colour. */
function signSheet(neon, seed) {
  const cols = 4, rows = 4, W = 32, H = 16, c = document.createElement('canvas');
  c.width = W * cols; c.height = H * rows * 2;
  const g = c.getContext('2d');
  const cells = [];
  for (let i = 0; i < cols * rows * 2; i++) {
    const tall = i >= cols * rows, w = tall ? 16 : 32, h = tall ? 32 : 16;
    const x = tall ? ((i - cols * rows) % (cols * 2)) * 16 : (i % cols) * W, y = tall ? H * rows + Math.floor((i - cols * rows) / (cols * 2)) * 32 : Math.floor(i / cols) * H;
    if (tall && y + h > c.height) break;
    const p = new Pix(w, h, seed + i * 131), back = p.ramp('#160c1c', 2, 0.6, 1.2);
    const tube = p.ramp(neon[i % neon.length], 3, 0.55, 1.0);
    p.rect(0, 0, w, h, back[0]);
    for (let xx = 1; xx < w - 1; xx++) { p.set(xx, 1, tube[2]); p.set(xx, h - 2, tube[2]); }
    for (let yy = 1; yy < h - 1; yy++) { p.set(1, yy, tube[2]); p.set(w - 2, yy, tube[2]); }
    if (tall) { let yy = 4; for (let k = 0; k < 4; k++) { p.glyphs(4, yy, 1, tube[2], seed + i * 7 + k, 2, 0); yy += 7; } }
    else p.glyphs(4, 5, 6, tube[2], seed + i * 7, 1, 1);
    g.drawImage(p.canvas(), x, y);
    cells.push({ rect: [x / c.width, 1 - (y + h) / c.height, (x + w) / c.width, 1 - y / c.height], tall, colour: neon[i % neon.length] });
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return { tex: t, cells };
}

/** Invented adverts for rooftop billboards and posters. */
function adSheet(neon, seed) {
  const n = 4, W = 64, H = 32, c = document.createElement('canvas');
  c.width = W; c.height = H * n;
  const g = c.getContext('2d'), cells = [];
  for (let i = 0; i < n; i++) {
    const p = new Pix(W, H, seed + i * 977), r = p.r;
    const skyR = p.ramp(neon[(i + 1) % neon.length], 4, 0.25, 0.9), ink = p.ramp('#f4efe0', 2, 0.8, 1.05), acc = p.ramp(neon[i % neon.length], 3, 0.6, 1.05);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, skyR[Math.max(0, Math.min(3, Math.round(3 - (y / H) * 3 + BAYER[(y & 3) * 4 + (x & 3)])))]);
    // A product: a can, a bottle or a face in profile, all made up.
    const kind = i % 3, px0 = 40 + Math.floor(r() * 8);
    if (kind === 0) { p.rect(px0, 8, 12, 20, acc[1]); p.rect(px0, 8, 12, 2, ink[1]); p.rect(px0 + 2, 14, 8, 6, ink[0]); }
    else if (kind === 1) { p.rect(px0 + 3, 4, 6, 6, acc[2]); p.rect(px0, 10, 12, 18, acc[1]); p.rect(px0 + 2, 16, 8, 4, ink[1]); }
    else { p.blob(px0 + 6, 16, 9, 0); for (let y = 8; y < 26; y++) for (let x = px0; x < px0 + 12; x++) if (Math.hypot(x - px0 - 6, y - 16) < 8) p.set(x, y, acc[1]); p.set(px0 + 8, 14, ink[1]); }
    p.glyphs(3, 6, 6, ink[1], seed + i * 3, 2, 0);
    p.glyphs(3, 22, 7, acc[2], seed + i * 5, 1, 1);
    for (let x = 0; x < W; x++) { p.set(x, 0, ink[0]); p.set(x, H - 1, ink[0]); }
    g.drawImage(p.canvas(), 0, i * H);
    cells.push([0, 1 - ((i + 1) * H) / c.height, 1, 1 - (i * H) / c.height]);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return { tex: t, cells };
}

function smallTex(fn, size, seed) {
  const p = new Pix(size, size, seed);
  fn(p);
  const t = new THREE.CanvasTexture(p.canvas());
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

const texCache = new Map();
function cached(key, make) { if (!texCache.has(key)) texCache.set(key, make()); return texCache.get(key); }

/**
 * Dress the map: signs, strip lights, cables, air conditioners, pipes, billboards, posters and
 * puddles, placed on the walls of tall buildings that face open ground. All small, flush or
 * overhead, so none of it reads as cover. Returns the group (with its light sources).
 */
function dress(root, map, theme, cfg, mapId = '') {
  // dress.maps.<map> overrides any amount for one map (the neon district is dressed far denser).
  const A = cfg.art ?? {}, D = { ...(A.dress ?? {}), ...(A.dress?.maps?.[mapId] ?? {}) }, neon = D.neon ?? A.neon ?? ['#ff2e88', '#28e0ff'];
  const g = new THREE.Group();
  g.userData.decayDress = true;
  const lights = [];
  const t = map.tile, W = map.w, H = map.h;
  const tall = new Set(D.wallKinds ?? ['prefab', 'hall', 'hab', 'bunker']);
  const open = (c, r) => c >= 0 && r >= 0 && c < W && r < H && map.heights[r * W + c] < 0.5 && !map.water[r * W + c];
  const isTall = (c, r) => c >= 0 && r >= 0 && c < W && r < H && tall.has(map.kinds[r * W + c]) && map.heights[r * W + c] >= (D.minWall ?? 2.4);
  const signs = cached(`signs:${neon.join()}`, () => signSheet(neon, 4242));
  const ads = cached(`ads:${neon.join()}`, () => adSheet(neon, 777));
  const acTex = cached('ac', () => smallTex((p) => { const m = p.ramp('#8a8e90', 5); p.fill(m, 2.4, 0.6, 8); for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) if (Math.hypot(x - 8, y - 8) < 5) p.set(x, y, (x + y) % 2 ? m[0] : m[1]); p.drips(3, 0.7, 0.9); }, 16, 31));
  const pipeTex = cached('pipe', () => smallTex((p) => { const m = p.ramp('#7a4a2c', 4); p.fill(m, 1.8, 1.2, 4); }, 16, 32));
  const signM = new Merge(), stripM = new Map(), cableM = new Merge(), acM = new Merge(), pipeM = new Merge(), boardM = new Merge(), frameM = new Merge(), posterM = new Merge(), puddleM = new Merge();
  const caps = { signs: 0, cables: 0, boards: 0 };
  const capOf = (k) => (D.caps ?? {})[k] ?? 1e9;
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      if (!isTall(c, r)) continue;
      const k = r * W + c, top = map.base[k] + map.heights[k];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!open(c + dc, r + dr)) continue;
        const fx = (c + 0.5) * t + dc * (t / 2), fz = (r + 0.5) * t + dr * (t / 2);
        const ry = Math.atan2(dc, dr), ax = -dr, az = dc;
        const gy = groundAt(map, fx + dc * 0.3, fz + dr * 0.3);
        const h = hashN(c, r, dc * 3 + dr, 11), h2 = hashN(c, r, dc * 3 + dr, 23), h3 = hashN(c, r, dc * 3 + dr, 37);
        const wallH = top - gy;
        if (h < (D.signs ?? 0.1) && caps.signs < capOf('signs') && wallH > 2.6) {
          caps.signs++;
          const cell = signs.cells[Math.floor(h2 * signs.cells.length)];
          const sw = cell.tall ? 0.6 : 1.3, sh = cell.tall ? 1.3 : 0.65;
          const y = Math.min(top - sh / 2 - 0.15, gy + 2.6 + sh / 2);
          const along = (h3 - 0.5) * (t - sw - 0.2);
          const x = fx + dc * 0.09 + ax * along, z = fz + dr * 0.09 + az * along;
          signM.add(GEO.plane, mat4(x, y, z, ry, sw, sh, 1), cell.rect);
          signM.add(GEO.box, mat4(x - dc * 0.04, y, z - dr * 0.04, ry, sw + 0.06, sh + 0.06, 0.06), [0, 0.99, 0.01, 1]);
          lights.push({ x: x + dc * 0.5, y, z: z + dr * 0.5, c: rgbOf(cell.colour).map((q) => q / 255), r: D.signRadius ?? 6, k: D.signStrength ?? 0.9 });
        } else if (h < (D.signs ?? 0.1) + (D.strips ?? 0.08)) {
          const col = neon[Math.floor(h2 * neon.length)];
          if (!stripM.has(col)) stripM.set(col, new Merge());
          const y = top - 0.25;
          stripM.get(col).add(GEO.box, mat4(fx + dc * 0.06, y, fz + dr * 0.06, ry, t * 0.9, 0.07, 0.07));
          lights.push({ x: fx + dc * 0.6, y: y - 0.4, z: fz + dr * 0.6, c: rgbOf(col).map((q) => q / 255), r: D.stripRadius ?? 5, k: D.stripStrength ?? 0.6 });
        }
        if (h2 < (D.ac ?? 0.12) && wallH > 3) {
          const along = (h - 0.5) * (t - 1);
          acM.add(GEO.box, mat4(fx + dc * 0.24 + ax * along, gy + 2.55, fz + dr * 0.24 + az * along, ry, 0.8, 0.55, 0.45));
        }
        if (h3 < (D.pipes ?? 0.1)) {
          const side = h < 0.5 ? -1 : 1;
          pipeM.add(GEO.cyl, mat4(fx + dc * 0.1 + ax * side * (t / 2 - 0.15), gy + wallH / 2, fz + dr * 0.1 + az * side * (t / 2 - 0.15), 0, 0.07, wallH, 0.07));
        }
        if (hashN(c, r, dc * 3 + dr, 51) < (D.posters ?? 0.12)) {
          const along = (hashN(c, r, 5) - 0.5) * (t - 0.8);
          posterM.add(GEO.plane, mat4(fx + dc * 0.03 + ax * along, gy + 1.15, fz + dr * 0.03 + az * along, ry, 0.55, 0.75, 1), ads.cells[Math.floor(h * 4)]);
        }
        // Cables across the street to the next tall building, overhead.
        if (hashN(c, r, dc * 3 + dr, 63) < (D.cables ?? 0.18) && caps.cables < capOf('cables') && (dc > 0 || dr > 0)) {
          for (let j = 2; j <= (D.cableReach ?? 6); j++) {
            const cc = c + dc * j, rr = r + dr * j;
            if (isTall(cc, rr)) {
              const k2 = rr * W + cc, top2 = map.base[k2] + map.heights[k2];
              const off = (hashN(c, r, j) - 0.5) * (t - 0.4);
              const a = new THREE.Vector3(fx + ax * off, top - 0.3, fz + az * off);
              const b = new THREE.Vector3((cc + 0.5) * t - dc * (t / 2) + ax * off, top2 - 0.3, (rr + 0.5) * t - dr * (t / 2) + az * off);
              if (Math.min(a.y, b.y) - 0.3 - a.distanceTo(b) * 0.05 < (D.cableMinHeight ?? 3.4)) break;
              caps.cables++;
              const sag = 0.3 + a.distanceTo(b) * 0.05, seg = 8;
              let prev = a.clone();
              for (let s = 1; s <= seg; s++) {
                const q = s / seg, p = a.clone().lerp(b, q);
                p.y -= Math.sin(q * Math.PI) * sag;
                const mid = prev.clone().add(p).multiplyScalar(0.5), len = prev.distanceTo(p);
                const dir = p.clone().sub(prev).normalize();
                const m = new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), new THREE.Vector3(0.025, len, 0.025));
                cableM.add(GEO.cyl, m);
                prev = p;
              }
              break;
            }
            if (!open(cc, rr)) break;
          }
        }
        // A billboard on the roof's edge over open ground.
        if (hashN(c, r, dc * 3 + dr, 71) < (D.boards ?? 0.04) && caps.boards < capOf('boards') && wallH > 2.8) {
          caps.boards++;
          const bx = (c + 0.5) * t + dc * (t / 2 - 0.5), bz = (r + 0.5) * t + dr * (t / 2 - 0.5);
          boardM.add(GEO.plane, mat4(bx + dc * 0.06, top + 1.7, bz + dr * 0.06, ry, 3.2, 1.6, 1), ads.cells[Math.floor(h3 * 4)]);
          frameM.add(GEO.box, mat4(bx, top + 1.7, bz, ry, 3.35, 1.75, 0.08));
          for (const s of [-1.2, 1.2]) frameM.add(GEO.box, mat4(bx + ax * s - dc * 0.2, top + 0.45, bz + az * s - dr * 0.2, ry, 0.1, 0.9, 0.1));
          lights.push({ x: bx + dc * 1.5, y: top + 1.2, z: bz + dr * 1.5, c: [0.8, 0.75, 0.9], r: 6, k: 0.35 });
        }
      }
    }
  }
  // Puddles near lights on open ground, holding the light's colour.
  const allLights = [...lights, ...gatherLights(root, cfg)];
  const puddleTex = cached('puddle', () => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const gg = c.getContext('2d'), img = gg.createImageData(32, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const q = Math.hypot((x - 15.5) / 15, (y - 15.5) / 10) + (hashN(x >> 2, y >> 2, 9) - 0.5) * 0.35;
      const i = (y * 32 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = q < 0.85 ? 255 : 0;
    }
    gg.putImageData(img, 0, 0);
    const tt = new THREE.CanvasTexture(c); tt.magFilter = tt.minFilter = THREE.NearestFilter; tt.generateMipmaps = false;
    return tt;
  });
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const kind = map.kinds[r * W + c];
    if (!(D.puddleKinds ?? ['road', 'ground', 'pad']).includes(kind) || map.heights[r * W + c] > 0) continue;
    if (hashN(c, r, 91) > (D.puddles ?? 0.08)) continue;
    const x = (c + 0.3 + hashN(c, r, 92) * 0.4) * t, z = (r + 0.3 + hashN(c, r, 93) * 0.4) * t;
    let best = null, bd = 1e9;
    for (const L of allLights) { const d = Math.hypot(L.x - x, L.z - z); if (d < bd) { bd = d; best = L; } }
    if (!best || bd > (D.puddleReach ?? 9)) continue;
    const s = 1 + hashN(c, r, 94) * 1.4, col = best.c.map((q) => (D.puddleBase ?? 0.08) + q * (D.puddleTint ?? 0.55));
    puddleM.add(GEO.plane, mat4(x, groundAt(map, x, z) + 0.025, z, hashN(c, r, 95) * 3, s, s * 0.8, 1, -Math.PI / 2), null, col);
  }
  const add = (merge, material, opts = {}) => {
    const m = merge.mesh(material);
    if (!m) return;
    m.castShadow = !!opts.shadow; m.receiveShadow = false;
    Object.assign(m.userData, opts.userData ?? {});
    g.add(m);
  };
  const glowMat = (opts) => { const m = new THREE.MeshBasicMaterial(opts); m.userData.noShadow = true; return m; };
  add(signM, glowMat({ map: signs.tex }));
  for (const [col, m] of stripM) add(m, glowMat({ color: col }));
  add(cableM, new THREE.MeshLambertMaterial({ color: '#16161c' }));
  add(acM, new THREE.MeshLambertMaterial({ map: acTex }), { shadow: true });
  add(pipeM, new THREE.MeshLambertMaterial({ map: pipeTex }), { shadow: true });
  add(boardM, glowMat({ map: ads.tex, color: '#c8c2d8' }));
  add(frameM, new THREE.MeshLambertMaterial({ color: '#2a2a30' }), { shadow: true });
  add(posterM, new THREE.MeshLambertMaterial({ map: ads.tex, polygonOffset: true, polygonOffsetFactor: -2 }));
  const pm = new THREE.MeshBasicMaterial({ map: puddleTex, vertexColors: true, transparent: true, opacity: D.puddleOpacity ?? 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  add(puddleM, pm);
  g.userData.decayLights = lights;
  root.add(g);
  return g;
}

// ---------------------------------------------------------------- the sky

/**
 * The map's sky as one small painted picture on a ball round the camera: the time of day's
 * colours in dithered bands, stars, cloud bands lit from below by the city, neon glows on the
 * horizon and the map's distant silhouette (mesas, hills, a city, refinery stacks or masts).
 * Below the horizon it is the fog colour, so the ground meets it without a seam.
 */
function paintSky(theme, s, neon, seed) {
  const W = 512, H = 256, hz = 128, P = new Pix(W, H, seed);
  const top = rgbOf(theme.skyTop ?? '#0a0814'), mid = rgbOf(theme.sky ?? '#2a1a2e'), haze = rgbOf(theme.haze ?? '#4a2f3c');
  const bands = s.bands ?? 10, band = [];
  for (let i = 0; i < bands; i++) {
    const tt = i / (bands - 1);
    // The darkest colour only near the top: in play you see about 40 degrees above the horizon.
    const c = tt < 0.4 ? mixRgb(top, mid, tt / 0.4) : mixRgb(mid, haze, (tt - 0.4) / 0.6);
    band.push(P.ink(`#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`));
  }
  for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) {
    const v = (y / hz) * (bands - 1) + BAYER[(y & 3) * 4 + (x & 3)] * 1.1;
    P.set(x, y, band[Math.max(0, Math.min(bands - 1, Math.round(v)))]);
  }
  // A brighter band of haze along the horizon (the city's light in the fog). It also keeps a
  // soldier on the skyline dark against light, as the 40 m spotting rule needs.
  const lift = s.horizonLift ?? 1.4, liftRows = s.horizonRows ?? 14;
  const lifted = [];
  for (let i = 0; i < 4; i++) {
    const k = 1 + ((lift - 1) * (i + 1)) / 4;
    lifted.push(P.ink(`#${haze.map((q) => Math.round(Math.min(255, q * k + 4 * i)).toString(16).padStart(2, '0')).join('')}`));
  }
  for (let y = hz - liftRows; y < hz; y++) for (let x = 0; x < W; x++) {
    const v = ((y - (hz - liftRows)) / liftRows) * 4 + BAYER[(y & 3) * 4 + (x & 3)] * 1.2 - 0.5;
    const i = Math.max(-1, Math.min(3, Math.floor(v)));
    if (i >= 0) P.set(x, y, lifted[i]);
  }
  const hazeI = P.ink(theme.haze ?? '#4a2f3c');
  for (let y = hz; y < H; y++) for (let x = 0; x < W; x++) P.set(x, y, hazeI);
  const lum = (top[0] * 0.3 + top[1] * 0.59 + top[2] * 0.11) / 255;
  // Stars, more the darker the sky.
  const stars = Math.round((s.stars ?? 120) * Math.max(0, 1 - lum * 5));
  const starInk = [P.ink('#e8ecff'), P.ink('#9fb4ff'), P.ink('#ffe6b0')];
  for (let i = 0; i < stars; i++) {
    const x = Math.floor(P.r() * W), y = Math.floor(P.r() * hz * 0.75);
    P.set(x, y, starInk[i % 3]);
    if (P.r() < 0.06) { P.set(x + 1, y, starInk[0]); P.set(x - 1, y, starInk[0]); P.set(x, y - 1, starInk[0]); P.set(x, y + 1, starInk[0]); }
  }
  // Neon glows on the horizon (the city beyond the hills).
  const glows = s.glows ?? neon.slice(0, 2);
  const glowSpots = [];
  for (let i = 0; i < (s.glowCount ?? 4); i++) {
    const cx = P.r() * W, rx = 60 + P.r() * 100, ry = 22 + P.r() * 26, col = rgbOf(glows[i % glows.length]);
    glowSpots.push({ cx, rx, ry, col });
  }
  const glowRamp = new Map();
  for (let y = Math.floor(hz - 50); y < hz; y++) for (let x = 0; x < W; x++) {
    let best = 0, bc = null;
    for (const g of glowSpots) {
      let dx = Math.abs(x - g.cx); dx = Math.min(dx, W - dx);
      const q = 1 - Math.hypot(dx / g.rx, (hz - y) / g.ry);
      if (q > best) { best = q; bc = g.col; }
    }
    if (best <= 0) continue;
    const v = best * (s.glowStrength ?? 0.55) + BAYER[(y & 3) * 4 + (x & 3)] * 0.22;
    const lvl = Math.max(0, Math.min(3, Math.floor(v * 4)));
    if (!lvl) continue;
    const base = P.pal[P.get(x, y)];
    const key = `${bc}:${lvl}:${base.slice(0, 3)}`;
    if (!glowRamp.has(key)) {
      const c = mixRgb(base.slice(0, 3), bc, lvl * 0.16);
      glowRamp.set(key, P.ink(`#${c.map((q) => Math.round(Math.min(255, q)).toString(16).padStart(2, '0')).join('')}`));
    }
    P.set(x, y, glowRamp.get(key));
  }
  // Cloud bands, lit a little from below.
  const cloudInk = [];
  for (let i = 0; i < 3; i++) { const c = mixRgb(mid, mixRgb(haze, rgbOf(glows[0]), 0.12), 0.3 + i * 0.2); cloudInk.push(P.ink(`#${c.map((q) => Math.round(Math.min(255, q)).toString(16).padStart(2, '0')).join('')}`)); }
  for (let i = 0; i < (s.clouds ?? 10); i++) {
    const cx = Math.floor(P.r() * W), cy = Math.floor(hz * (0.5 + P.r() * 0.38)), len = 50 + Math.floor(P.r() * 160), th = 4 + Math.floor(P.r() * 6);
    for (let x = 0; x < len; x++) {
      const e = Math.sin((x / len) * Math.PI), rows = Math.max(1, Math.round(th * e + (P.r() - 0.5)));
      for (let y = 0; y < rows; y++) P.set(cx + x, cy + y - (rows >> 1), cloudInk[y === rows - 1 ? 2 : y === 0 ? 0 : 1]);
    }
  }
  // The distant silhouette: two layers, the nearer darker.
  const shape = s.silhouette ?? 'hills';
  // Both layers stay close to the fog colour (they are far off in it): a dark skyline right on
  // the horizon would hide a dark soldier standing in front of it (the 40 m spotting rule).
  const shade = s.shade ?? [0.9, 0.8];
  for (const [layer, dark, hmax] of [[0, shade[0], s.height ?? 22], [1, shade[1], (s.height ?? 22) * 0.7]]) {
    const c = haze.map((v) => v * dark), ink = P.ink(`#${c.map((q) => Math.round(q).toString(16).padStart(2, '0')).join('')}`);
    const edge = P.ink(`#${haze.map((q) => Math.round(Math.min(255, q * (dark + 0.12))).toString(16).padStart(2, '0')).join('')}`);
    const lit = [P.ink('#ffcf7a'), P.ink(neon[0]), P.ink(neon[1 % neon.length])];
    const heights = new Float32Array(W);
    const rr = fxRandom(seed + layer * 101);
    if (shape === 'city' || shape === 'stacks') {
      let x = 0;
      while (x < W) {
        const w = 5 + Math.floor(rr() * (shape === 'city' ? 18 : 10));
        let hh = (0.25 + rr() * 0.75) * hmax;
        if (shape === 'stacks' && rr() < 0.25) hh = hmax * (1.2 + rr() * 0.8);
        for (let k = 0; k < w && x + k < W; k++) heights[x + k] = shape === 'stacks' && hh > hmax && (k < 1 || k > 3) ? hmax * 0.3 : hh;
        x += w + (rr() < 0.3 ? 2 : 0);
      }
    } else {
      const flat = shape === 'mesas';
      for (let x = 0; x < W; x++) {
        let v = 0;
        for (let o = 0; o < 4; o++) { const f = 2 ** o; v += Math.sin(((x / W) * Math.PI * 2 * (2 + o * 3) * f) / f + rr() * 0 + o * 1.7 + layer * 2.1) / f; }
        v = (v * 0.5 + 0.5) * hmax;
        heights[x] = flat ? Math.round(v / (hmax * 0.3)) * hmax * 0.3 : v;
      }
    }
    for (let x = 0; x < W; x++) {
      const hh = Math.round(heights[x]);
      for (let y = hz - hh; y < hz; y++) P.set(x, y, y === hz - hh ? edge : ink);
      if ((shape === 'city' || shape === 'stacks') && layer === 1) for (let y = hz - hh + 2; y < hz - 1; y += 3) if (rr() < 0.12) P.set(x, y, lit[Math.floor(rr() * 3)]);
      if (shape === 'masts' && hashN(x, 3) < 0.015) { for (let y = hz - hh - 18; y < hz - hh; y++) P.set(x, y, ink); P.set(x, hz - hh - 19, P.ink('#ff3030')); }
      if (shape === 'stacks' && heights[x] > hmax && hashN(x, 9) < 0.3) P.set(x, hz - hh - 1, P.ink('#ffb040'));
    }
  }
  const t = new THREE.CanvasTexture(P.canvas());
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

// ---------------------------------------------------------------- putting it together

/**
 * After the standard world is built (and again after cover changes): the first time, hide the
 * standard sky and mountains, dress the map and paint the sky; every time, lay the ground
 * detail, pick wall variants and bake light into the corners of anything new.
 * Returns the sky (the Decay view keeps it round the camera).
 */
export function decorate(root, map, theme, cfg, mapId, camera) {
  const A = cfg.art ?? {};
  let sky = null;
  if (!root.userData.decayArt) {
    root.userData.decayArt = true;
    root.traverse((o) => { if (o.userData.backdrop) o.visible = false; });
    dress(root, map, theme, cfg, mapId);
    const s = { ...(A.sky?.['*'] ?? {}), ...(A.sky?.[mapId] ?? {}) };
    const tex = paintSky(theme, s, A.neon ?? ['#ff2e88', '#28e0ff'], textSeed(mapId));
    const R = Math.max(20, camera.far * 0.8);
    sky = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false }));
    sky.renderOrder = -100;
    sky.frustumCulled = false;
    sky.userData.decaySky = true;
    root.add(sky);
    // The ground's detail texture, per kind of ground.
    root.traverse((o) => {
      if (!o.userData.floor) return;
      const patterns = A.floorPatterns ?? ['gravel', 'tarmac', 'plate', 'tiles', 'rubble', 'flat'];
      o.userData.decayFloorUniforms = {
        decayKinds: { value: kindTexture(map, A, patterns) },
        decayAtlas: { value: cached(`floor:${patterns.join()}:${A.floorChunk ?? 1}:${A.floorContrast ?? 1}`, () => floorAtlas(patterns, A.floorChunk ?? 1, A.floorContrast ?? 1)) },
        decayGrid: { value: new THREE.Vector4(map.w, map.h, map.tile, patterns.length) },
      };
    });
  }
  pickVariants(root);
  bakeAll(root, map, cfg, gatherLights(root, cfg));
  return sky;
}
