// Pixel art drawn smaller than its own size stays clear (Dec 2026, Matthew: resource sprites
// bigger and clearer). Shrinking with nearest-neighbour drops whole rows and columns, outline
// included, so small sprites turn to mush. Instead a frame is shrunk once with averaging, its edge
// made hard again (each pixel fully there or not), and a one-pixel ink outline drawn round it, then
// kept for that size. Sizes are rounded so zooming reuses a handful of copies.

const INK = [28, 20, 12];
const MAX = 600; // copies kept before the cache starts over

const cache = new Map();

/**
 * A copy of one frame of `image` (sx, sy, sw, sh) at w x h, clear at that size, or null where there
 * is no document (headless tests). Draw it with smoothing off.
 */
export function crispFrame(doc, image, sx, sy, sw, sh, w, h, key) {
  if (!doc?.createElement || w < 2 || h < 2) return null;
  const id = `${key}|${sx},${sy},${sw},${sh}|${w}x${h}`;
  const hit = cache.get(id);
  if (hit) return hit;
  // Two halvings at most, then the last step, each averaged: closer to a true area average than one big step.
  let src = image; let x = sx; let y = sy; let cw = sw; let ch = sh;
  while (cw / 2 >= w && ch / 2 >= h) {
    const half = doc.createElement('canvas');
    half.width = Math.ceil(cw / 2); half.height = Math.ceil(ch / 2);
    const g = half.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(src, x, y, cw, ch, 0, 0, half.width, half.height);
    src = half; x = 0; y = 0; cw = half.width; ch = half.height;
  }
  // One pixel of room on every side for the outline.
  const out = doc.createElement('canvas');
  out.width = w + 2; out.height = h + 2;
  const g = out.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, x, y, cw, ch, 1, 1, w, h);
  const img = g.getImageData(0, 0, out.width, out.height);
  const d = img.data; const W = out.width; const H = out.height;
  const solid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i += 1) {
    const a = d[i * 4 + 3];
    if (a >= 96) { d[i * 4 + 3] = 255; solid[i] = 1; } else d[i * 4 + 3] = 0;
  }
  for (let yy = 0; yy < H; yy += 1) {
    for (let xx = 0; xx < W; xx += 1) {
      const i = yy * W + xx;
      if (solid[i]) continue;
      const near = (xx > 0 && solid[i - 1]) || (xx < W - 1 && solid[i + 1]) || (yy > 0 && solid[i - W]) || (yy < H - 1 && solid[i + W]);
      if (near) { d[i * 4] = INK[0]; d[i * 4 + 1] = INK[1]; d[i * 4 + 2] = INK[2]; d[i * 4 + 3] = 230; }
    }
  }
  g.putImageData(img, 0, 0);
  if (cache.size >= MAX) cache.clear();
  cache.set(id, out);
  return out;
}
