// A small animated GIF writer (GIF89a with LZW compression), so the Forge can
// export a looping preview with no outside library.
//
// frames: [{ width, height, pixels: [colour or null, ...] }] in rows, colours as
// '#rrggbb' or 'rgba(r,g,b,a)'. Soft colours (the shadow, swooshes) are blended
// onto the background; with no background, half see-through or less becomes clear.

export function parseColour(c) {
  if (!c) return null;
  if (c[0] === '#') {
    const n = parseInt(c.length === 4 ? c.slice(1).split('').map((d) => d + d).join('') : c.slice(1, 7), 16);
    return [n >> 16, (n >> 8) & 255, n & 255, 1];
  }
  const m = /rgba?\(([^)]+)\)/.exec(c);
  if (!m) return [255, 0, 255, 1];
  const v = m[1].split(',').map((s) => parseFloat(s));
  return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1];
}

function flatten(c, bg) {
  const rgba = parseColour(c);
  if (!rgba) return bg;
  const [r, g, b, a] = rgba;
  if (a >= 1) return [r, g, b];
  if (!bg) return a > 0.5 ? [r, g, b] : null;
  return [Math.round(r * a + bg[0] * (1 - a)), Math.round(g * a + bg[1] * (1 - a)), Math.round(b * a + bg[2] * (1 - a))];
}

export function encodeGif(frames, { delayMs = 100, scale = 1, background = null } = {}) {
  const bg = background ? parseColour(background).slice(0, 3) : null;
  const W = frames[0].width * scale; const H = frames[0].height * scale;
  // Colour table: index 0 is the background (or clear).
  const table = [bg || [0, 0, 0]]; const index = new Map();
  const look = (rgb) => {
    if (!rgb) return 0;
    const key = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
    if (index.has(key)) return index.get(key);
    if (table.length < 256) { table.push(rgb); index.set(key, table.length - 1); return table.length - 1; }
    let best = 1; let bestD = Infinity;
    for (let i = 1; i < table.length; i++) { const t = table[i]; const d = (t[0] - rgb[0]) ** 2 + (t[1] - rgb[1]) ** 2 + (t[2] - rgb[2]) ** 2; if (d < bestD) { bestD = d; best = i; } }
    return best;
  };
  const indexed = frames.map((f) => {
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = look(flatten(f.pixels[Math.floor(y / scale) * f.width + Math.floor(x / scale)], bg));
    return out;
  });
  let bits = 1; while ((1 << bits) < table.length) bits++;
  const size = 1 << bits;
  const out = [];
  const byte = (b) => out.push(b & 255);
  const word = (w) => { byte(w); byte(w >> 8); };
  for (const ch of 'GIF89a') byte(ch.charCodeAt(0));
  word(W); word(H); byte(0x80 | 0x70 | (bits - 1)); byte(0); byte(0);
  for (let i = 0; i < size; i++) { const c = table[i] || [0, 0, 0]; byte(c[0]); byte(c[1]); byte(c[2]); }
  // Loop forever (NETSCAPE2.0 extension).
  byte(0x21); byte(0xff); byte(11); for (const ch of 'NETSCAPE2.0') byte(ch.charCodeAt(0)); byte(3); byte(1); word(0); byte(0);
  const delay = Math.max(2, Math.round(delayMs / 10));
  for (const px of indexed) {
    byte(0x21); byte(0xf9); byte(4); byte((2 << 2) | (bg ? 0 : 1)); word(delay); byte(0); byte(0);
    byte(0x2c); word(0); word(0); word(W); word(H); byte(0);
    const minCode = Math.max(2, bits);
    byte(minCode);
    const data = lzw(px, minCode);
    for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); byte(n); for (let k = 0; k < n; k++) byte(data[i + k]); }
    byte(0);
  }
  byte(0x3b);
  return Uint8Array.from(out);
}

function lzw(px, minCode) {
  const clear = 1 << minCode; const eoi = clear + 1;
  let codeSize = minCode + 1; let next = eoi + 1; let table = new Map();
  const out = []; let cur = 0; let curBits = 0;
  const emit = (code) => {
    cur |= code << curBits; curBits += codeSize;
    while (curBits >= 8) { out.push(cur & 255); cur >>= 8; curBits -= 8; }
  };
  emit(clear);
  let prefix = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = px[i]; const key = (prefix << 8) | k;
    const hit = table.get(key);
    if (hit !== undefined) { prefix = hit; continue; }
    emit(prefix);
    if (next === 4096) { emit(clear); next = eoi + 1; codeSize = minCode + 1; table = new Map(); }
    else { if (next >= (1 << codeSize)) codeSize++; table.set(key, next++); }
    prefix = k;
  }
  emit(prefix); emit(eoi);
  if (curBits > 0) out.push(cur & 255);
  return out;
}
