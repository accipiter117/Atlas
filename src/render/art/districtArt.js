// Districts drawn in code (Districts D6, redrawn in D8; docs/DISTRICTS.md 7.2): each kind of
// district is a scene that fills its hex the way a city centre does, on ground of its own (paving
// for a Campus or Commercial Hub, a drill yard for an Encampment, quays for a Harbour, cleared
// ground for an Industrial Zone), so even an empty district reads at a glance. Every scene has a
// strong silhouette with no buildings (a lecture hall, a shrine, a palisade with tents), and each
// building finished inside adds to it. Buildings carry a dark outline and the owner's colour on a
// banner, awning or roof; the city's style (the theatres' Mediterranean, northern, East Asian and
// steppe looks, the Witcher's timber, Killzone's bunkers) sets the walls and roofs. A wonder gets
// its own monument; a pillaged district is scorched rubble until repaired. Lit from the top left
// like the terrain. Drawn once at pixel-art size and cached by the map.
//
// The scene is DIST_W x DIST_H art pixels with the hex centre at (DIST_W / 2, DIST_CY), the same
// scale as the terrain (a hex is HEX_ART = 14 pixels from centre to corner).
//
// The kind of scene comes from the district's data ("prop"), else the district it replaces, else
// its own id, so skins and painted art can replace any of them through the registry by id.

import { fxRandom } from '../fxRandom.js';
import { shade } from './placeholders.js';
import { CITY_STYLES } from './cityArt.js';

export const DIST_W = 44; // art pixels
export const DIST_H = 48;
export const DIST_CY = 32; // the row of the hex centre
export const DIST_BASE = DIST_CY; // (older name)
const CX = DIST_W / 2;
const R = 13.5; // the ground: a hex a touch inside the tile's own

const OUTLINE = '#1a130c';

function px(g) {
  return { g, rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); } };
}

/** A box lit from the top left: wall, a roof (pitched, flat or upturned eaves), a door, windows. */
function box(p, x, base, w, h, s, { roof = s.roof, flat = s.flat, door = true, windows = 0 } = {}) {
  p.rect(x, base - h, w, h, s.wall);
  p.rect(x, base - h, 1, h, shade(s.wall, 0.12));
  p.rect(x + w - 1, base - h, 1, h, shade(s.wall, -0.2));
  if (door) p.rect(x + Math.floor(w / 2) - 1, base - 3, 2, 3, s.door);
  for (let i = 0; i < windows; i += 1) p.rect(x + 2 + i * 3, base - h + 2, 1, 2, '#2a3440');
  if (s.beams) { p.rect(x, base - h, w, 1, s.trim); p.rect(x + 1, base - h, 1, h, s.trim); }
  if (flat || s.bunker) { p.rect(x - 1, base - h - 1, w + 2, 1, shade(roof, 0.08)); p.rect(x - 1, base - h, w + 2, 1, shade(roof, -0.15)); return base - h - 1; }
  const rise = Math.max(2, Math.ceil(w / 2) - (s.lowRoof ? 2 : 0));
  for (let k = 0; k < rise; k += 1) {
    const inset = Math.round((k * w) / (2 * rise));
    const half = Math.ceil((w + 2 - inset * 2) / 2);
    p.rect(x - 1 + inset, base - h - 1 - k, half, 1, shade(roof, 0.12));
    p.rect(x - 1 + inset + half, base - h - 1 - k, Math.floor((w + 2 - inset * 2) / 2), 1, shade(roof, -0.14));
  }
  if (s.eaves) { p.rect(x - 2, base - h - 1, 1, 1, roof); p.rect(x + w + 1, base - h - 1, 1, 1, roof); }
  return base - h - rise;
}

const column = (p, x, base, h, s) => { p.rect(x, base - h, 1, h, shade(s.stone, 0.14)); p.rect(x + 1, base - h, 1, h, shade(s.stone, -0.12)); };
const tree = (p, x, base, c = '#4f7a3a') => { p.rect(x + 1, base - 3, 1, 3, '#5a3d22'); p.rect(x - 1, base - 9, 5, 6, c); p.rect(x - 1, base - 9, 2, 6, shade(c, 0.16)); p.rect(x, base - 10, 3, 1, shade(c, 0.08)); p.rect(x + 3, base - 7, 1, 4, shade(c, -0.18)); };
const tower = (p, x, base, h, s, w = 4) => { p.rect(x, base - h, w, h, s.stone); p.rect(x, base - h, 1, h, shade(s.stone, 0.14)); p.rect(x + w - 1, base - h, 1, h, shade(s.stone, -0.18)); p.rect(x - 1, base - h - 1, w + 2, 1, shade(s.roof, 0.05)); p.rect(x, base - h - 2, w, 1, s.roof); p.rect(x + 1, base - h + 2, w - 2, 2, '#2a3440'); return base - h - 2; };
/** A banner on a pole in the owner's colour: every district flies one, so whose it is reads. */
const banner = (p, x, top, colour, tall = 8) => { p.rect(x, top - tall, 1, tall, '#2a1f14'); p.rect(x + 1, top - tall, 4, 3, colour); p.rect(x + 1, top - tall + 3, 3, 1, shade(colour, -0.2)); p.rect(x, top - tall - 1, 1, 1, '#d8b24a'); };

// ---------- Grounds: what each kind of district stands on ----------
function hexPath(g, cx, cy, r) {
  g.beginPath();
  for (let i = 0; i < 6; i += 1) { const a = Math.PI / 6 + (i * Math.PI) / 3 - Math.PI / 2; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  g.closePath();
}

const GROUNDS = {
  // Flagstones in the city's stone, set in a grid.
  paved(p, s, rand) {
    const base = shade(s.stone, -0.06);
    fillHex(p, base);
    for (let y = 18; y < 47; y += 3) p.rect(0, y, DIST_W, 1, shade(base, -0.12));
    for (let y = 18; y < 47; y += 3) for (let x = (y % 6 ? 1 : 3); x < DIST_W; x += 4) p.rect(x, y, 1, 3, shade(base, -0.12));
    for (let i = 0; i < 10; i += 1) p.rect(10 + Math.floor(rand() * 24), 20 + Math.floor(rand() * 24), 1, 1, shade(base, 0.12));
  },
  // A beaten-earth drill yard with ruts.
  yard(p, s, rand) {
    fillHex(p, '#9c7b52');
    for (let i = 0; i < 26; i += 1) p.rect(10 + Math.floor(rand() * 24), 19 + Math.floor(rand() * 26), 2, 1, i % 2 ? '#86673f' : '#b08e62');
    p.rect(12, 41, 20, 1, '#7a5b36');
  },
  // Quays: plank decks along the back of the water, piles in front (the water itself shows through).
  quay(p) {
    const plank = '#7a5636';
    for (let y = 19; y < 32; y += 1) {
      const half = Math.max(0, Math.min(11.7, (y - 18) * 0.9 + 4));
      p.rect(CX - half, y, half * 2, 1, y % 2 ? plank : shade(plank, 0.08));
    }
    p.rect(9, 31, 26, 2, shade(plank, -0.25));
    for (let x = 11; x < 34; x += 4) p.rect(x, 33, 1, 4, '#3f2816');
  },
  // Cleared ground: gravel, cinders and a pair of rails.
  works(p, s, rand) {
    fillHex(p, '#8a7a66');
    for (let i = 0; i < 30; i += 1) p.rect(10 + Math.floor(rand() * 24), 19 + Math.floor(rand() * 26), 1, 1, i % 3 ? '#6e604e' : '#a39380');
    p.rect(9, 40, 26, 1, '#5a5048');
    p.rect(9, 43, 26, 1, '#5a5048');
    for (let x = 10; x < 34; x += 3) p.rect(x, 40, 1, 4, '#6b5a44');
  },
  // Grass kept short, with a gravel path.
  garden(p, s, rand) {
    fillHex(p, '#6f9a4a');
    for (let i = 0; i < 20; i += 1) p.rect(10 + Math.floor(rand() * 24), 19 + Math.floor(rand() * 26), 1, 1, i % 2 ? '#86b05c' : '#5c843c');
    for (let y = 33; y < 46; y += 1) p.rect(CX - 2 + Math.round((y - 33) / 4), y, 3, 1, '#c8b88e');
  },
  // Concrete: slabs and a painted line (Killzone's pads and plants).
  concrete(p) {
    fillHex(p, '#7c7f82');
    for (let y = 21; y < 47; y += 5) p.rect(0, y, DIST_W, 1, '#6a6d70');
    for (let x = 12; x < 34; x += 6) p.rect(x, 18, 1, 29, '#6a6d70');
  },
  // Sand for the desert, laid round a monument.
  plinth(p, s) {
    fillHex(p, shade(s.stone, 0.04));
    for (let y = 20; y < 46; y += 4) p.rect(0, y, DIST_W, 1, shade(s.stone, -0.08));
  },
};

function fillHex(p, colour) {
  const g = p.g;
  g.save();
  hexPath(g, CX, DIST_CY, R);
  g.fillStyle = colour;
  g.fill();
  g.restore();
}

/** Clip later ground details to the hex, then draw a dark rim so the district's edge reads. */
function groundRim(g) {
  g.save();
  hexPath(g, CX, DIST_CY, R);
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(26,19,12,0.55)';
  g.stroke();
  g.restore();
}

// ---------- Scenes: (p, s, n, rand, fc, built) with n buildings inside (0 to 3), fc the owner's colour ----------
// Back row stands on row 30, front row on row 38; the hex runs from row 18 to row 46.
const SCENES = {
  campus: { ground: 'paved', draw(p, s, n, rand, fc) {
    // A lecture hall with a portico and a banner; a library wing; a tower; an observatory dome.
    const top = box(p, 12, 32, 18, 10, s, { windows: 5 });
    for (let i = 0; i < 4; i += 1) column(p, 14 + i * 4, 32, 6, s);
    banner(p, 21, top, fc);
    if (n >= 1) box(p, 28, 39, 8, 7, s, { windows: 2 });
    if (n >= 2) tower(p, 9, 38, 16, s);
    if (n >= 3) { p.rect(31, 24, 6, 3, '#8fa8b8'); p.rect(32, 23, 4, 1, '#b4c8d4'); p.rect(31, 27, 6, 4, s.stone); }
  } },
  holy_site: { ground: 'paved', draw(p, s, n, rand, fc) {
    if (s.landmark === 'pagoda' || s.eaves) {
      let top = 33;
      for (let k = 0; k < 3 + Math.min(n, 2); k += 1) top = box(p, 15 + k, top + (k ? 2 : 0), 14 - k * 2, 4, s, { door: k === 0, roof: k === 0 ? fc : s.roof });
      banner(p, 22, top, fc, 5);
    } else {
      // A shrine: steps, four columns and a pediment, an altar fire in front.
      p.rect(12, 33, 20, 2, shade(s.stone, -0.12));
      p.rect(13, 31, 18, 2, shade(s.stone, -0.04));
      for (let i = 0; i < 4; i += 1) column(p, 14 + i * 5, 31, 9, s);
      p.rect(12, 21, 20, 1, s.trim);
      for (let k = 0; k < 5; k += 1) p.rect(13 + k * 2, 20 - k, 18 - k * 4, 1, k ? shade(s.roof, -0.04) : fc);
      p.rect(21, 37, 3, 2, '#5a4a3a');
      p.rect(22, 35, 1, 2, '#e8a03a');
    }
    if (n >= 1) { tree(p, 11, 40); tree(p, 31, 40, '#3f6a32'); }
    if (n >= 2) p.rect(19, 42, 6, 2, shade(s.stone, -0.1));
  } },
  encampment: { ground: 'yard', draw(p, s, n, rand, fc) {
    // A palisade ring with a gate, tents and a standard (a bunker line in the war).
    // The palisade: a low fence of pale stakes along the back and sides, with corner posts.
    const post = s.bunker ? '#8a8d90' : '#a07a4a';
    for (let x = 11; x < 34; x += 3) { p.rect(x, 23, 2, 4, post); p.rect(x, 22, 1, 1, shade(post, 0.2)); }
    p.rect(10, 25, 24, 1, shade(post, -0.25));
    for (let y = 26; y < 40; y += 3) { p.rect(9, y, 1, 3, post); p.rect(34, y, 1, 3, post); }
    p.rect(9, 21, 2, 6, shade(post, -0.15)); p.rect(33, 21, 2, 6, shade(post, -0.15));
    const tent = (x, b, c) => { for (let k = 0; k < 5; k += 1) p.rect(x + k, b - 1 - k, 10 - k * 2, 1, k % 2 ? shade(c, -0.12) : c); p.rect(x + 4, b - 3, 2, 3, '#3a2a1a'); };
    if (s.bunker) { box(p, 13, 36, 14, 6, s); p.rect(15, 32, 10, 1, '#2a2c2e'); } else { tent(12, 37, '#e2d6b4'); tent(23, 35, shade(fc, 0.35)); }
    banner(p, 21, 28, fc, 12);
    if (n >= 1) { if (s.bunker) box(p, 27, 41, 7, 4, s); else tent(23, 43, '#d0c39e'); }
    if (n >= 2) tower(p, 30, 33, 12, s, 3);
    if (n >= 3) { p.rect(11, 41, 5, 3, '#7a5636'); p.rect(11, 40, 5, 1, '#a07a40'); }
  } },
  commercial_hub: { ground: 'paved', draw(p, s, n, rand, fc) {
    // A market hall with an awning in the owner's colour, stalls and crates.
    const top = box(p, 13, 31, 18, 9, s, { windows: 5 });
    banner(p, 22, top, fc, 6);
    const awning = [fc, '#d8a630', '#2e7d8f'];
    for (let i = 0; i <= Math.min(2, n); i += 1) {
      const x = 10 + i * 9;
      p.rect(x, 36, 7, 4, s.wall);
      p.rect(x - 1, 33, 9, 3, awning[i]);
      p.rect(x - 1, 33, 9, 1, shade(awning[i], 0.18));
      p.rect(x, 36, 1, 4, shade(s.wall, 0.12));
    }
    p.rect(28, 41, 3, 2, '#8a6a3a');
    p.rect(31, 40, 2, 3, '#a07a40');
  } },
  harbour: { ground: 'quay', draw(p, s, n, rand, fc) {
    // A harbour master's house on the quay, a moored ship with a sail in the owner's colour.
    const top = box(p, 12, 30, 10, 8, s, { windows: 2 });
    banner(p, 13, top, fc, 6);
    const ship = (x, y) => { p.rect(x, y, 10, 2, '#5a3a22'); p.rect(x + 1, y + 2, 8, 1, '#3f2816'); p.rect(x + 5, y - 11, 1, 11, '#3a2a1a'); p.rect(x + 6, y - 10, 4, 7, '#ece4d2'); p.rect(x + 6, y - 10, 4, 2, fc); };
    ship(23, 38);
    if (n >= 1) box(p, 24, 29, 7, 6, s);
    if (n >= 2) tower(p, 31, 34, 15, s, 3);
  } },
  theatre_square: { ground: 'paved', draw(p, s, n, rand, fc) {
    // Rising tiers of seats round a stage, a banner over the stage.
    for (let k = 0; k < 5; k += 1) p.rect(10 + k, 22 + k * 3, 24 - k * 2, 3, k % 2 ? shade(s.stone, -0.1) : s.stone);
    p.rect(10, 22, 24, 1, shade(s.stone, 0.15));
    p.rect(17, 38, 10, 2, s.door);
    p.rect(18, 36, 8, 2, fc);
    banner(p, 22, 22, fc, 6);
    if (n >= 1) { column(p, 10, 40, 9, s); column(p, 33, 40, 9, s); }
    if (n >= 2) box(p, 16, 21, 12, 4, s, { door: false });
  } },
  entertainment_complex: { ground: 'paved', draw(p, s, n, rand, fc) {
    // An oval arena with a sanded floor and pennants.
    for (let a = 0; a < Math.PI * 2; a += 0.04) {
      const x = CX + Math.cos(a) * 12;
      const y = 31 + Math.sin(a) * 6;
      p.rect(x, y - 8, 1, 9, Math.cos(a) < 0 ? shade(s.stone, 0.12) : shade(s.stone, -0.16));
    }
    for (let a = 0; a < Math.PI * 2; a += 0.08) p.rect(CX + Math.cos(a) * 12, 31 + Math.sin(a) * 6 - 9, 1, 1, shade(s.stone, 0.25));
    for (let a = 0.3; a < Math.PI; a += 0.5) p.rect(CX + Math.cos(a) * 12, 31 + Math.sin(a) * 6 - 5, 1, 2, '#2a1f14');
    p.rect(14, 29, 16, 5, '#c9a66b');
    banner(p, 11, 24, fc, 10);
    banner(p, 32, 24, fc, 10);
    if (n >= 1) box(p, 19, 41, 8, 3, s, { door: false });
    if (n >= 2) banner(p, 21, 23, '#d8a630', 6);
  } },
  industrial_zone: { ground: 'works', draw(p, s, n, rand, fc) {
    // A workshop with a tall chimney, a crane, a stack of timber.
    const top = box(p, 11, 35, 14, 9, s, { flat: true, windows: 3 });
    p.rect(14, 14, 3, top - 13, '#6b5d52');
    p.rect(14, 14, 1, top - 13, '#857566');
    p.rect(13, 13, 5, 1, '#4a3f36');
    banner(p, 22, top, fc, 6);
    p.rect(29, 22, 1, 16, '#5a4a3a'); p.rect(26, 22, 8, 1, '#5a4a3a'); p.rect(26, 23, 1, 4, '#3a2a1a');
    if (n >= 1) { box(p, 25, 41, 8, 6, s, { flat: true }); p.rect(30, 26, 2, 9, '#6b5d52'); }
    if (n >= 2) { p.rect(10, 40, 6, 3, '#8a6a3a'); p.rect(10, 39, 6, 1, '#a07a40'); }
  } },
  government_plaza: { ground: 'paved', draw(p, s, n, rand, fc) {
    // A domed hall behind a colonnade, the owner's banners either side.
    const top = box(p, 11, 34, 22, 9, s, { flat: true });
    for (let i = 0; i < 6; i += 1) column(p, 12 + i * 4, 34, 8, s);
    for (let k = 0; k < 5; k += 1) p.rect(16 + k, top - k, 12 - k * 2, 1, k < 2 ? shade(fc, 0.1) : fc);
    banner(p, 22, top - 5, fc, 6);
    banner(p, 10, 34, fc, 9);
    banner(p, 33, 34, fc, 9);
    if (n >= 1) tree(p, 12, 42);
    if (n >= 2) tree(p, 30, 42);
  } },
  preserve: { ground: 'garden', draw(p, s, n, rand, fc) {
    // A sacred grove: a ring of old trees round a standing stone.
    tree(p, 12, 30); tree(p, 19, 27, '#3f6a32'); tree(p, 26, 28); tree(p, 31, 32, '#5a8a40');
    tree(p, 11, 38, '#3f6a32'); tree(p, 30, 40);
    p.rect(20, 33, 4, 6, '#8a8478'); p.rect(20, 33, 1, 6, '#a8a294');
    banner(p, 23, 33, fc, 9);
    if (n >= 1) { p.rect(17, 41, 10, 1, s.stone); p.rect(18, 39, 8, 2, shade(s.stone, -0.08)); }
  } },
  aqueduct: { ground: 'paved', draw(p, s, n, rand, fc) {
    // Tall arches across the hex carrying a water channel, the owner's banner on the end pier.
    p.rect(8, 16, 28, 3, s.stone);
    p.rect(8, 16, 28, 1, shade(s.stone, 0.15));
    p.rect(8, 15, 28, 1, '#5b8fb0');
    for (let x = 9; x < 36; x += 6) { p.rect(x, 19, 2, 20, s.stone); p.rect(x, 19, 1, 20, shade(s.stone, 0.14)); }
    for (let x = 11; x < 35; x += 6) p.rect(x, 19, 4, 1, shade(s.stone, -0.2));
    banner(p, 34, 15, fc, 7);
  } },
  diplomatic_quarter: { ground: 'paved', draw(p, s, n, rand, fc) {
    const top = box(p, 12, 34, 20, 10, s, { windows: 6 });
    banner(p, 13, top + 4, fc, 8);
    banner(p, 22, top, '#2e7d8f', 8);
    banner(p, 30, top + 4, '#d8a630', 8);
    if (n >= 1) box(p, 26, 41, 7, 5, s);
  } },
  landing_pad: { ground: 'concrete', draw(p, s, n, rand, fc) {
    // A landing ring with lights, a control tower, a dropship once the pad is built up.
    for (let a = 0; a < Math.PI * 2; a += 0.12) p.rect(CX + Math.cos(a) * 8, 34 + Math.sin(a) * 4, 1, 1, '#e8d24a');
    p.rect(19, 33, 6, 2, '#d8a630');
    const top = tower(p, 10, 34, 14, s, 4);
    banner(p, 11, top, fc, 6);
    if (n >= 1) { p.rect(16, 24, 14, 4, '#4a4d50'); p.rect(14, 25, 2, 1, '#9da2a6'); p.rect(30, 25, 2, 1, '#9da2a6'); p.rect(18, 23, 8, 1, fc); }
    if (n >= 2) box(p, 28, 41, 6, 4, s, { flat: true });
  } },
  greenhouse: { ground: 'concrete', draw(p, s, n, rand, fc) {
    const house = (x, y) => { p.rect(x, y - 7, 10, 7, '#9fd0c0'); p.rect(x, y - 8, 10, 1, '#d8f0e8'); p.rect(x + 1, y - 4, 8, 3, '#5aa469'); p.rect(x, y - 7, 1, 7, '#c8e8dc'); };
    house(11, 31); house(23, 31); house(17, 40);
    // A water tower over the tanks, flying the owner's banner.
    const top = tower(p, 32, 34, 16, s, 3);
    banner(p, 33, top, fc, 5);
    if (n >= 1) house(26, 41);
  } },
  power: { ground: 'concrete', draw(p, s, n, rand, fc) {
    const cool = (x, base) => { for (let k = 0; k < 14; k += 1) { const w = 9 - Math.abs(7 - k) * 0.5; p.rect(x + (9 - w) / 2, base - k, w, 1, k % 4 ? '#a9aaa8' : '#c4c5c2'); } };
    cool(11, 36);
    cool(21, 33);
    p.rect(32, 18, 1, 22, '#5c5f62'); p.rect(30, 20, 5, 1, '#5c5f62'); p.rect(30, 24, 5, 1, '#5c5f62');
    banner(p, 15, 22, fc, 5);
    if (n >= 1) box(p, 22, 42, 8, 4, s, { flat: true });
  } },
  hall: { ground: 'paved', draw(p, s, n, rand, fc) {
    const top = box(p, 12, 34, 18, 10, s, { windows: 5 });
    banner(p, 21, top, fc);
    if (n >= 1) box(p, 28, 41, 7, 5, s);
  } },
  wonder: { ground: 'plinth', draw(p, s, n, rand, fc, built) {
    // A stepped monument crowned in gold. While only planned: its first courses inside a light
    // timber scaffold, so a building site never reads as a dark tower.
    const steps = built ? 6 : 2;
    for (let k = 0; k < steps; k += 1) p.rect(9 + k * 2, 40 - k * 4, 26 - k * 4, 4, k % 2 ? shade(s.stone, -0.08) : s.stone);
    for (let k = 0; k < steps; k += 1) p.rect(9 + k * 2, 40 - k * 4, 1, 4, shade(s.stone, 0.16));
    if (built) {
      p.rect(19, 12, 6, 5, '#e6b422');
      p.rect(19, 12, 3, 2, '#f7d86a');
      banner(p, 24, 16, fc, 6);
    } else {
      const wood = '#c49a62';
      for (const x of [10, 21, 33]) p.rect(x, 24, 1, 17, wood);
      for (let y = 25; y < 40; y += 5) p.rect(10, y, 24, 1, shade(wood, -0.1));
      banner(p, 21, 24, fc, 6);
    }
  } },
};

/** The kind of scene a district draws: data's prop, else what it replaces, else its own id. */
export function propOf(def, id) {
  const k = def?.prop ?? def?.replaces ?? id;
  return SCENES[k] ? k : 'hall';
}

/**
 * Draw a district (or wonder) into a new canvas (DIST_W x DIST_H art pixels, the hex centre at
 * DIST_CY). opts: { prop, style, colour (the owner's), fullness (0 to 3), pillaged, built, seed }
 */
export function drawDistrictArt(doc, { prop, style, colour = '#888', fullness = 0, pillaged = false, built = true, seed = 1 }) {
  const scene = SCENES[prop] ?? SCENES.hall;
  const s = CITY_STYLES[style] ?? CITY_STYLES.ancient;
  const rand = fxRandom(seed, 5101);
  const out = doc.createElement('canvas');
  out.width = DIST_W;
  out.height = DIST_H;
  const g = out.getContext('2d');
  // Ground, clipped to the hex, then its rim.
  const ground = doc.createElement('canvas');
  ground.width = DIST_W;
  ground.height = DIST_H;
  const gg = ground.getContext('2d');
  gg.save();
  hexPath(gg, CX, DIST_CY, R);
  gg.clip();
  (GROUNDS[scene.ground] ?? GROUNDS.paved)(px(gg), s, rand);
  gg.restore();
  groundRim(gg);
  g.globalAlpha = built ? 1 : 0.45;
  g.drawImage(ground, 0, 0);
  // Buildings on a layer of their own, outlined in dark so they stand off the ground.
  const layer = doc.createElement('canvas');
  layer.width = DIST_W;
  layer.height = DIST_H;
  const lg = layer.getContext('2d');
  scene.draw(px(lg), s, Math.max(0, Math.min(3, fullness)), rand, colour, built);
  const outline = doc.createElement('canvas');
  outline.width = DIST_W;
  outline.height = DIST_H;
  const og = outline.getContext('2d');
  og.drawImage(layer, 0, 0);
  og.globalCompositeOperation = 'source-in';
  og.fillStyle = OUTLINE;
  og.fillRect(0, 0, DIST_W, DIST_H);
  g.globalAlpha = built ? 1 : 0.5;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(outline, dx, dy);
  g.drawImage(layer, 0, 0);
  g.globalAlpha = 1;
  if (pillaged) {
    // Scorch what still stands, then rubble across the front of the hex.
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.5;
    g.fillStyle = '#241c18';
    g.fillRect(0, 0, DIST_W, DIST_H);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const p = px(g);
    for (let i = 0; i < 18; i += 1) {
      const x = 11 + Math.floor(rand() * 22);
      const y = 26 + Math.floor(rand() * 16);
      p.rect(x, y, 2 + Math.floor(rand() * 3), 2, i % 3 ? '#3b3430' : '#6b625a');
    }
  }
  return { canvas: out, smoke: pillaged ? [{ x: 17, y: 22 }, { x: 27, y: 20 }] : [] };
}

// ---------- The badge: a small district icon for the hex corner ----------
// 7 x 7 glyphs ('#' light, '+' dark), drawn by the map at screen size.
export const BADGES = {
  campus: ['...#...', '..###..', '.#####.', '..#.#..', '..#.#..', '.#####.', '.......'],
  holy_site: ['...#...', '..###..', '...#...', '.#####.', '.#...#.', '.#...#.', '.#####.'],
  encampment: ['#.....#', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#.....#'],
  commercial_hub: ['..###..', '.#...#.', '.#.....', '..###..', '.....#.', '.#...#.', '..###..'],
  harbour: ['...#...', '..###..', '...#...', '...#...', '#..#..#', '.#.#.#.', '..###..'],
  theatre_square: ['.#####.', '#.....#', '#.#.#.#', '#.....#', '#.###.#', '.#...#.', '..###..'],
  entertainment_complex: ['.#####.', '#.....#', '#.###.#', '#.#.#.#', '#.###.#', '#.....#', '.#####.'],
  industrial_zone: ['.#.....', '.#.....', '.#.#...', '.#.##..', '.####.#', '.######', '.######'],
  government_plaza: ['...#...', '..###..', '.#####.', '.......', '.#.#.#.', '.#.#.#.', '#######'],
  preserve: ['...#...', '..###..', '.#####.', '..###..', '.#####.', '...#...', '...#...'],
  aqueduct: ['#######', '#.#.#.#', '#.#.#.#', '#.#.#.#', '.......', '.......', '.......'],
  diplomatic_quarter: ['#......', '###....', '#.##...', '#......', '#..###.', '#...###', '#......'],
  landing_pad: ['..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..'],
  greenhouse: ['...#...', '..#.#..', '.#...#.', '.#.#.#.', '.#.#.#.', '.#####.', '.......'],
  power: ['...##..', '..##...', '.####..', '...##..', '..##...', '.##....', '.......'],
  hall: ['...#...', '..###..', '.#####.', '.#...#.', '.#.#.#.', '.#.#.#.', '.#####.'],
  wonder: ['...#...', '...#...', '..###..', '..###..', '.#####.', '.#####.', '#######'],
};

/** The badge: the glyph in white on a disc of the district's colour, with a dark rim. */
export function drawDistrictBadge(ctx, prop, x, y, size, colour) {
  const glyph = BADGES[prop] ?? BADGES.hall;
  const r = size / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#1a130c';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r - 1.5, 0, Math.PI * 2);
  // Darkened so the white glyph reads on every district colour, light ones included.
  ctx.fillStyle = shade(colour, -0.35);
  ctx.fill();
  const cell = size >= 17 ? 2 : 1;
  const ox = Math.round(x - (cell * 7) / 2);
  const oy = Math.round(y - (cell * 7) / 2);
  ctx.fillStyle = '#fffaf0';
  glyph.forEach((row, j) => { for (let i = 0; i < 7; i += 1) if (row[i] === '#') ctx.fillRect(ox + i * cell, oy + j * cell, cell, cell); });
  ctx.restore();
}
