// Districts drawn in code (Districts D6, docs/DISTRICTS.md 7.2): a small prop for each kind of
// district, built in the owner's city style (the theatres' Mediterranean, northern and East
// Asian looks, the Witcher's timber, Killzone's bunkers), so a Roman Campus and a Han Campus look
// different. Each building finished inside makes the prop fuller (a Library, then a University
// tower). A wonder gets its own monument. A pillaged district is rubble until repaired.
// Lit from the top left like the terrain. Drawn once at pixel-art size and cached by the map.
//
// The kind of prop comes from the district's data ("prop"), else the district it replaces, else
// its own id, so skins and painted art can replace any of them through the registry by id.

import { fxRandom } from '../fxRandom.js';
import { shade } from './placeholders.js';
import { CITY_STYLES } from './cityArt.js';

export const DIST_W = 32; // art pixels
export const DIST_H = 30;
export const DIST_BASE = 25; // the row that sits a little below the hex centre

function px(g) {
  return { rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); } };
}

/** A box lit from the top left: wall, a roof (pitched, flat or upturned eaves), a door. */
function box(p, x, base, w, h, s, { roof = s.roof, flat = s.flat, door = true } = {}) {
  p.rect(x, base - h, w, h, s.wall);
  p.rect(x, base - h, 1, h, shade(s.wall, 0.1));
  p.rect(x + w - 1, base - h, 1, h, shade(s.wall, -0.16));
  if (door) p.rect(x + Math.floor(w / 2) - 1, base - 3, 2, 3, s.door);
  if (s.beams) { p.rect(x, base - h, w, 1, s.trim); p.rect(x + 1, base - h, 1, h, s.trim); }
  if (flat || s.bunker) { p.rect(x - 1, base - h - 1, w + 2, 1, shade(roof, 0.08)); return base - h - 1; }
  const rise = Math.max(2, Math.ceil(w / 2) - (s.lowRoof ? 2 : 0));
  for (let k = 0; k < rise; k += 1) {
    const inset = Math.round((k * w) / (2 * rise));
    p.rect(x - 1 + inset, base - h - 1 - k, Math.ceil((w + 2 - inset * 2) / 2), 1, shade(roof, 0.1));
    p.rect(x - 1 + inset + Math.ceil((w + 2 - inset * 2) / 2), base - h - 1 - k, Math.floor((w + 2 - inset * 2) / 2), 1, shade(roof, -0.1));
  }
  if (s.eaves) { p.rect(x - 2, base - h - 1, 1, 1, roof); p.rect(x + w + 1, base - h - 1, 1, 1, roof); }
  return base - h - rise;
}

const column = (p, x, base, h, s) => { p.rect(x, base - h, 1, h, shade(s.stone, 0.12)); p.rect(x + 1, base - h, 1, h, shade(s.stone, -0.1)); };
const tree = (p, x, base, c = '#4f7a3a') => { p.rect(x + 1, base - 3, 1, 3, '#5a3d22'); p.rect(x, base - 7, 3, 4, c); p.rect(x, base - 7, 1, 4, shade(c, 0.15)); p.rect(x + 1, base - 8, 1, 1, shade(c, 0.1)); };
const tower = (p, x, base, h, s) => { p.rect(x, base - h, 3, h, s.stone); p.rect(x, base - h, 1, h, shade(s.stone, 0.12)); p.rect(x + 2, base - h, 1, h, shade(s.stone, -0.14)); p.rect(x - 1, base - h - 1, 5, 1, shade(s.roof, 0.05)); p.rect(x, base - h - 2, 3, 1, s.roof); };
const flagpole = (p, x, top, colour) => { p.rect(x, top - 5, 1, 5, '#3a2a1a'); p.rect(x + 1, top - 5, 3, 2, colour); };

// One drawer per kind of prop: (p, s, n, rand, colour) where n is how many buildings stand in it (0 to 3).
const PROPS = {
  campus(p, s, n) {
    const top = box(p, 8, 24, 12, 7, s);
    for (let i = 0; i < 3; i += 1) p.rect(10 + i * 3, 24 - 5, 1, 2, '#2a3440');
    if (n >= 1) box(p, 21, 25, 7, 5, s);
    if (n >= 2) tower(p, 13, top + 1, 6, s);
    if (n >= 3) { p.rect(4, 22, 3, 3, s.stone); p.rect(4, 20, 3, 2, '#8fa8b8'); }
  },
  holy_site(p, s, n) {
    if (s.landmark === 'pagoda' || s.eaves) { for (let k = 0; k < 3 + Math.min(n, 2); k += 1) box(p, 11 + k, 25 - k * 4, 10 - k * 2, 3, s, { door: k === 0 }); return; }
    p.rect(9, 24, 14, 1, shade(s.stone, -0.1));
    for (let i = 0; i < 4; i += 1) column(p, 10 + i * 4, 24, 6, s);
    p.rect(9, 17, 14, 1, s.trim);
    for (let k = 0; k < 4; k += 1) p.rect(10 + k, 16 - k, 12 - k * 2, 1, shade(s.roof, k ? -0.05 : 0.08));
    if (n >= 1) tree(p, 4, 26);
    if (n >= 2) tree(p, 25, 26, '#3f6a32');
  },
  encampment(p, s, n, rand, colour) {
    // A palisade with tents (or a bunker line in the war).
    for (let x = 4; x < 28; x += 2) p.rect(x, 20 + (x % 4 === 0 ? 0 : 1), 1, 6, s.bunker ? '#5f6264' : '#7a5636');
    const tent = (x, b, c) => { for (let k = 0; k < 4; k += 1) p.rect(x + k, b - 1 - k, 8 - k * 2, 1, k % 2 ? shade(c, -0.1) : c); };
    if (s.bunker) box(p, 9, 24, 12, 4, s); else tent(9, 25, '#d9cfb0');
    if (n >= 1) { if (s.bunker) box(p, 20, 25, 6, 3, s); else tent(18, 25, '#c9bc96'); }
    if (n >= 2) flagpole(p, 6, 20, colour);
    if (n >= 3) tower(p, 24, 20, 7, s);
  },
  commercial_hub(p, s, n) {
    const awning = ['#c0392b', '#2e7d8f', '#d8a630'];
    for (let i = 0; i <= Math.min(2, n); i += 1) {
      const x = 5 + i * 8;
      p.rect(x, 22, 6, 4, s.wall);
      p.rect(x - 1, 20, 8, 2, awning[i]);
      p.rect(x - 1, 20, 8, 1, shade(awning[i], 0.15));
    }
    p.rect(22, 24, 3, 2, '#8a6a3a');
    p.rect(26, 24, 2, 2, '#a07a40');
  },
  harbour(p, s, n) {
    p.rect(3, 23, 26, 2, '#6b4a2c');
    p.rect(3, 23, 26, 1, '#8a6440');
    for (let x = 5; x < 29; x += 5) p.rect(x, 25, 1, 3, '#4a3220');
    const boat = (x) => { p.rect(x, 20, 7, 2, '#5a3a22'); p.rect(x + 1, 22, 5, 1, '#3f2816'); p.rect(x + 3, 13, 1, 7, '#3a2a1a'); p.rect(x + 4, 14, 3, 4, '#ece4d2'); };
    boat(6);
    if (n >= 1) box(p, 19, 23, 7, 5, s);
    if (n >= 2) tower(p, 26, 22, 9, s);
  },
  theatre_square(p, s, n) {
    // A half-ring of seats round a stage.
    for (let k = 0; k < 4; k += 1) p.rect(6 + k, 18 + k * 2, 20 - k * 2, 2, k % 2 ? shade(s.stone, -0.08) : s.stone);
    p.rect(13, 25, 6, 1, s.door);
    if (n >= 1) { column(p, 6, 26, 6, s); column(p, 24, 26, 6, s); }
    if (n >= 2) box(p, 12, 17, 8, 3, s, { door: false });
  },
  entertainment_complex(p, s, n) {
    // An oval arena.
    for (let a = 0; a < Math.PI * 2; a += 0.06) {
      const x = 16 + Math.cos(a) * 11;
      const y = 21 + Math.sin(a) * 4;
      p.rect(x, y - 3, 1, 4, Math.cos(a) < 0 ? shade(s.stone, 0.1) : shade(s.stone, -0.12));
    }
    p.rect(9, 20, 14, 3, '#c9a66b');
    if (n >= 1) flagpole(p, 5, 18, '#c0392b');
    if (n >= 2) flagpole(p, 26, 18, '#2e7d8f');
  },
  industrial_zone(p, s, n) {
    box(p, 6, 25, 12, 6, s, { flat: true });
    p.rect(9, 11, 2, 8, '#6b5d52');
    p.rect(9, 11, 1, 8, '#857566');
    if (n >= 1) { box(p, 19, 25, 8, 5, s, { flat: true }); p.rect(23, 13, 2, 7, '#6b5d52'); }
    if (n >= 2) { p.rect(3, 22, 3, 3, '#8a6a3a'); p.rect(3, 21, 3, 1, '#a07a40'); }
  },
  government_plaza(p, s, n, rand, colour) {
    const top = box(p, 7, 24, 18, 7, s, { flat: true });
    for (let i = 0; i < 5; i += 1) column(p, 8 + i * 4, 24, 6, s);
    // A dome.
    for (let k = 0; k < 4; k += 1) p.rect(12 + k, top - k, 8 - k * 2, 1, k < 2 ? shade(s.roof, 0.08) : s.roof);
    flagpole(p, 16, top - 4, colour);
    if (n >= 1) tree(p, 2, 26);
    if (n >= 2) tree(p, 27, 26);
  },
  preserve(p, s, n) {
    tree(p, 6, 25); tree(p, 13, 23, '#3f6a32'); tree(p, 20, 25); tree(p, 25, 22, '#5a8a40');
    if (n >= 1) { p.rect(14, 25, 5, 1, s.stone); p.rect(15, 23, 3, 2, shade(s.stone, -0.08)); }
  },
  aqueduct(p, s) {
    p.rect(2, 14, 28, 2, s.stone);
    p.rect(2, 14, 28, 1, shade(s.stone, 0.12));
    for (let x = 3; x < 30; x += 6) { p.rect(x, 16, 2, 10, s.stone); p.rect(x, 16, 1, 10, shade(s.stone, 0.12)); }
    p.rect(2, 13, 28, 1, '#5b8fb0');
  },
  diplomatic_quarter(p, s, n, rand, colour) {
    box(p, 8, 24, 16, 7, s);
    flagpole(p, 9, 17, colour);
    flagpole(p, 21, 17, '#2e7d8f');
    if (n >= 1) flagpole(p, 15, 15, '#d8a630');
  },
  landing_pad(p, s, n) {
    p.rect(4, 21, 24, 5, '#5c5f62');
    p.rect(4, 21, 24, 1, '#74777a');
    p.rect(14, 22, 4, 3, '#d8a630');
    for (let x = 6; x < 28; x += 6) p.rect(x, 25, 2, 1, '#e8d24a');
    if (n >= 1) { p.rect(9, 14, 12, 3, '#4a4d50'); p.rect(7, 15, 2, 1, '#9da2a6'); p.rect(21, 15, 2, 1, '#9da2a6'); }
    if (n >= 2) tower(p, 26, 21, 8, s);
  },
  greenhouse(p, s, n) {
    for (let i = 0; i <= Math.min(1, n) + 1; i += 1) {
      const x = 4 + i * 9;
      p.rect(x, 20, 8, 5, '#9fd0c0');
      p.rect(x, 20, 8, 1, '#d8f0e8');
      p.rect(x + 1, 22, 6, 2, '#5aa469');
      p.rect(x, 25, 8, 1, '#5c5f62');
    }
  },
  power(p, s, n) {
    // Cooling towers and a pylon.
    const cool = (x) => { for (let k = 0; k < 9; k += 1) { const w = 7 - Math.abs(4 - k) * 0.6; p.rect(x + (7 - w) / 2, 25 - k, w, 1, k % 3 ? '#a9aaa8' : '#c4c5c2'); } };
    cool(6);
    if (n >= 1) cool(16);
    p.rect(26, 12, 1, 14, '#5c5f62'); p.rect(24, 14, 5, 1, '#5c5f62');
  },
  hall(p, s, n) {
    box(p, 9, 24, 14, 7, s);
    if (n >= 1) box(p, 22, 25, 6, 4, s);
  },
  wonder(p, s, n, rand, colour, built) {
    // A stepped monument with a gold crown; scaffolding while planned.
    for (let k = 0; k < 5; k += 1) p.rect(6 + k * 2, 25 - k * 3, 20 - k * 4, 3, k % 2 ? shade(s.stone, -0.06) : s.stone);
    p.rect(14, 6, 4, 4, '#e6b422');
    p.rect(14, 6, 2, 2, '#f7d86a');
    if (!built) for (let x = 5; x < 28; x += 5) p.rect(x, 9, 1, 17, '#7a5636');
  },
};

/** The kind of prop a district draws: data's prop, else what it replaces, else its own id. */
export function propOf(def, id) {
  const k = def?.prop ?? def?.replaces ?? id;
  return PROPS[k] ? k : 'hall';
}

/**
 * Draw a district (or wonder) into a new canvas (DIST_W x DIST_H art pixels).
 * opts: { prop, style, colour, fullness (0 to 3), pillaged, built, seed }
 */
export function drawDistrictArt(doc, { prop, style, colour = '#888', fullness = 0, pillaged = false, built = true, seed = 1 }) {
  const c = doc.createElement('canvas');
  c.width = DIST_W;
  c.height = DIST_H;
  const g = c.getContext('2d');
  const p = px(g);
  const s = CITY_STYLES[style] ?? CITY_STYLES.ancient;
  const rand = fxRandom(seed, 5101);
  // A paved or trodden ground patch under every prop.
  g.globalAlpha = built ? 0.55 : 0.3;
  p.rect(3, DIST_BASE, DIST_W - 6, 2, shade(s.stone, -0.25));
  g.globalAlpha = built ? 1 : 0.45;
  (PROPS[prop] ?? PROPS.hall)(p, s, Math.max(0, Math.min(3, fullness)), rand, colour, built);
  g.globalAlpha = 1;
  if (pillaged) {
    // Rubble and scorch: dark heaps across the front and a few broken stones.
    for (let i = 0; i < 14; i += 1) {
      const x = 3 + Math.floor(rand() * (DIST_W - 8));
      const y = 18 + Math.floor(rand() * 8);
      p.rect(x, y, 2 + Math.floor(rand() * 3), 2, i % 3 ? '#3b3430' : '#6b625a');
    }
    // Scorch the standing walls (only where something is drawn), then the rubble stays on top.
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.45;
    p.rect(0, 0, DIST_W, DIST_H, '#241c18');
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  return { canvas: c, smoke: pillaged ? [{ x: 10, y: 14 }, { x: 20, y: 12 }] : [] };
}
