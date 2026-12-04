// A small PNG writer for the generator tools (Node only, no outside libraries).
// Images with 256 colours or fewer (every sprite sheet) are written as indexed PNGs, one byte
// per pixel with a palette and transparency table, which makes them several times smaller.

import { deflateSync } from 'node:zlib';

const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };

/** A PNG from RGBA bytes. */
export function pngOf({ w, h, data }) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const end = chunk('IEND', Buffer.alloc(0));
  // Try a palette first (fully transparent pixels all share one entry).
  const index = new Map(); const px = new Uint32Array(w * h);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let i = 0; i < w * h; i++) {
    let v = view.getUint32(i * 4);
    if ((v & 255) === 0) v = 0;
    px[i] = v;
    if (!index.has(v)) { if (index.size === 256) break; index.set(v, index.size); }
  }
  if (index.size <= 256 && [...px].every((v) => index.has(v))) {
    const colours = [...index.keys()];
    const plte = Buffer.alloc(colours.length * 3); const trns = Buffer.alloc(colours.length);
    colours.forEach((v, i) => { plte[i * 3] = v >>> 24; plte[i * 3 + 1] = (v >>> 16) & 255; plte[i * 3 + 2] = (v >>> 8) & 255; trns[i] = v & 255; });
    const raw = Buffer.alloc((w + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = index.get(px[y * w + x]);
    ihdr[9] = 3;
    return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', trns), chunk('IDAT', deflateSync(raw, { level: 9 })), end]);
  }
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  ihdr[9] = 6;
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), end]);
}
