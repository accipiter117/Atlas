// PNG writing for Sprite Forge 3D, in Node and the browser (no outside libraries).
// Images with 256 colours or fewer (every sprite sheet) are written as indexed PNGs, one byte
// per pixel with a palette and transparency table, which makes them several times smaller.
// The squeezing (zlib deflate) is passed in: Node's zlib in the tools, CompressionStream in
// the browser.

const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (t) => [...t].map((c) => c.charCodeAt(0));
function chunk(type, data) {
  const td = new Uint8Array([...ascii(type), ...data]);
  const out = new Uint8Array(12 + data.length);
  out.set(u32(data.length), 0); out.set(td, 4); out.set(u32(crc(td)), 8 + data.length);
  return out;
}
const join = (parts) => { const out = new Uint8Array(parts.reduce((t, p) => t + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

/** Everything but the squeezing: { head: chunks before the image data, raw: the bytes to squeeze }. */
export function pngPlan({ w, h, data }) {
  const ihdr = new Uint8Array(13); ihdr.set(u32(w), 0); ihdr.set(u32(h), 4); ihdr[8] = 8;
  // Try a palette first (fully transparent pixels all share one entry).
  const index = new Map(); const px = new Uint32Array(w * h);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let few = true;
  for (let i = 0; i < w * h; i++) {
    let v = view.getUint32(i * 4);
    if ((v & 255) === 0) v = 0;
    px[i] = v;
    if (!index.has(v)) { if (index.size === 256) { few = false; break; } index.set(v, index.size); }
  }
  if (few) {
    const colours = [...index.keys()];
    const plte = new Uint8Array(colours.length * 3); const trns = new Uint8Array(colours.length);
    colours.forEach((v, i) => { plte[i * 3] = v >>> 24; plte[i * 3 + 1] = (v >>> 16) & 255; plte[i * 3 + 2] = (v >>> 8) & 255; trns[i] = v & 255; });
    const raw = new Uint8Array((w + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = index.get(px[y * w + x]);
    ihdr[9] = 3;
    return { head: [chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', trns)], raw };
  }
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) raw.set(new Uint8Array(data.buffer, data.byteOffset + y * w * 4, w * 4), y * (w * 4 + 1) + 1);
  ihdr[9] = 6;
  return { head: [chunk('IHDR', ihdr)], raw };
}

/** The finished file from a plan and its squeezed image data. */
export function pngFrom(plan, squeezed) {
  return join([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), ...plan.head, chunk('IDAT', squeezed), chunk('IEND', new Uint8Array(0))]);
}

/** In the browser: PNG bytes for an RGBA image. */
export async function pngInBrowser(img) {
  const plan = pngPlan(img);
  const stream = new Blob([plan.raw]).stream().pipeThrough(new CompressionStream('deflate'));
  return pngFrom(plan, new Uint8Array(await new Response(stream).arrayBuffer()));
}
