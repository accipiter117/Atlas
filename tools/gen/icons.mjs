#!/usr/bin/env node
// The icon set (graphics overhaul G1, docs/OVERHAUL.md section 2): about 60
// pixel icons, 16x16, drawn in code from simple shapes, so every one is
// original art and any can be redrawn by changing a few numbers. Light comes
// from the top left.
//
// Writes:
//   assets/icons.svg        one SVG sprite (a <symbol id="i-<name>"> each) for the interface
//   assets/icons.png        the same icons in a 16-wide grid at 2x (32px), for the map
//   assets/icons.json       where each icon sits in icons.png
//
// Run: node tools/gen/icons.mjs

import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeFile, mkdir } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const N = 16;

// Palette.
const C = {
  ink: '#2a1f14', dark: '#4a3a28', white: '#f6f1e4', cream: '#e9dcb8', grey: '#9a978f', steel: '#c2c7cc', steelD: '#6e767d',
  wood: '#8a5a2b', woodL: '#b07a3e', gold: '#e6b422', goldD: '#a77d12', goldL: '#f7d96a', red: '#c0392b', redD: '#7e2318', redL: '#e8735f',
  green: '#7cb342', greenD: '#4b7a22', greenL: '#a8d36b', blue: '#4fa3d9', blueD: '#2a6f9e', blueL: '#9fd0f0',
  purple: '#b46ad4', purpleD: '#7a3f97', orange: '#c97b2a', orangeL: '#eba25a', brown: '#6b4a2b', sand: '#d8bf86', faith: '#e8e2d0', faithD: '#a89f84',
};

/** A 16x16 pixel canvas with simple drawing tools. */
function canvas() {
  const px = Array.from({ length: N }, () => Array(N).fill(null));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) px[Math.round(y)][Math.round(x)] = c; };
  const api = {
    px,
    set(x, y, c) { set(x, y, c); return api; },
    rect(x, y, w, h, c) { for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) set(i, j, c); return api; },
    line(x0, y0, x1, y1, c) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
      for (let k = 0; k <= n; k += 1) set(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c);
      return api;
    },
    disc(cx, cy, r, c) { for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r + 0.3) set(i, j, c); return api; },
    ring(cx, cy, r, c) { for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { const d = Math.sqrt((i - cx) ** 2 + (j - cy) ** 2); if (d <= r + 0.5 && d > r - 0.6) set(i, j, c); } return api; },
    poly(pts, c) {
      for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
        let inside = false;
        for (let a = 0, b = pts.length - 1; a < pts.length; b = a, a += 1) {
          const [xa, ya] = pts[a]; const [xb, yb] = pts[b];
          if ((ya > j + 0.5) !== (yb > j + 0.5) && i + 0.5 < ((xb - xa) * (j + 0.5 - ya)) / (yb - ya) + xa) inside = !inside;
        }
        if (inside) set(i, j, c);
      }
      return api;
    },
    /** A dark outline round every filled pixel (drawn last). */
    outline(c = C.ink) {
      const copy = px.map((r) => r.slice());
      for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
        if (copy[j][i]) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => copy[j + dy]?.[i + dx] && copy[j + dy][i + dx] !== c);
        if (near) px[j][i] = c;
      }
      return api;
    },
  };
  return api;
}

const sword = (k, col = C.steel) => k.line(4, 11, 11, 4, col).line(5, 11, 12, 4, C.steelD).line(3, 9, 6, 12, C.wood).rect(2, 12, 2, 2, C.woodL);
const bow = (k) => { for (let j = 2; j <= 13; j += 1) k.set(5 + Math.round(4 * Math.sin(((j - 2) / 11) * Math.PI)), j, C.wood); k.line(5, 2, 5, 13, C.cream).line(5, 8, 12, 8, C.steelD).set(12, 7, C.steel).set(12, 9, C.steel); };
const person = (k, body, head = C.cream) => k.disc(8, 4, 2.2, head).rect(6, 7, 5, 5, body).rect(6, 12, 2, 3, C.dark).rect(9, 12, 2, 3, C.dark);
const coin = (k) => k.disc(8, 8, 5.5, C.gold).ring(8, 8, 5.5, C.goldD).rect(7, 5, 2, 6, C.goldD).set(6, 6, C.goldL).set(5, 7, C.goldL);
const heart = (k, c = C.red) => k.disc(5.5, 6, 2.6, c).disc(10.5, 6, 2.6, c).poly([[3, 7], [13, 7], [8, 13.5]], c).set(5, 5, C.redL);
const flame = (k, c = C.faith, d = C.faithD) => k.poly([[8, 1.5], [12.5, 9], [11, 13], [5, 13], [3.5, 9], [6, 6], [7, 8]], c).poly([[8, 7], [10, 11], [8, 13], [6, 11]], d);
const flask = (k) => k.rect(7, 2, 3, 5, C.blueL).poly([[6.5, 7], [10.5, 7], [13, 13.5], [4, 13.5]], C.blueL).poly([[5, 10], [12, 10], [13, 13.5], [4, 13.5]], C.blue).rect(6, 1, 5, 1, C.steelD);
const hexagon = (k, c, fill = null) => { const pts = [[8, 1.5], [14, 5], [14, 11], [8, 14.5], [2, 11], [2, 5]]; if (fill) k.poly(pts, fill); for (let a = 0; a < 6; a += 1) k.line(...pts[a], ...pts[(a + 1) % 6], c); };
const scroll = (k) => k.rect(3, 4, 10, 8, C.cream).rect(2, 3, 2, 10, C.sand).rect(12, 3, 2, 10, C.sand).line(5, 6, 10, 6, C.dark).line(5, 8, 10, 8, C.dark).line(5, 10, 8, 10, C.dark);
const book = (k, c = C.redD) => k.rect(3, 3, 10, 10, c).rect(5, 4, 7, 8, C.cream).line(7, 6, 10, 6, C.dark).line(7, 8, 10, 8, C.dark);
const ship = (k, sail = C.cream) => k.poly([[2, 10], [14, 10], [12, 13], [4, 13]], C.wood).line(8, 2, 8, 10, C.dark).poly([[8.5, 2.5], [13, 9], [8.5, 9]], sail).rect(1, 14, 14, 1, C.blue);
const horse = (k, c = C.brown) => k.poly([[4, 3], [9, 2], [12, 6], [12, 9], [9, 9], [8, 14], [5, 14], [5, 8], [3, 7]], c).set(6, 4, C.ink).line(9, 2, 12, 6, C.dark).rect(3, 6, 2, 1, C.dark);

/** Every icon: name -> drawing. */
export const ICONS = {
  // Yields and city numbers.
  food: (k) => { k.line(5, 6, 7, 14, C.greenD).line(8, 5, 8, 14, C.greenD).line(11, 6, 9, 14, C.greenD); for (const [x, y] of [[4, 2], [4, 4], [7, 1], [7, 3], [10, 2], [10, 4]]) k.rect(x, y, 2, 2, C.gold); k.rect(6, 10, 5, 2, C.green); },
  production: (k) => k.rect(7, 6, 2, 8, C.wood).rect(3, 2, 10, 4, C.steelD).rect(3, 2, 10, 2, C.steel).set(13, 3, C.steelD),
  gold: coin,
  science: flask,
  culture: (k) => { k.poly([[3, 3], [13, 3], [13, 9], [8, 13], [3, 9]], C.purple).rect(5, 5, 2, 2, C.ink).rect(9, 5, 2, 2, C.ink).line(6, 9, 10, 9, C.purpleD).set(5, 8, C.purpleD).set(11, 8, C.purpleD); },
  faith: (k) => flame(k),
  amenity: (k) => k.disc(8, 8, 5.5, C.goldL).ring(8, 8, 5.5, C.goldD).rect(6, 6, 1, 2, C.ink).rect(10, 6, 1, 2, C.ink).line(5, 10, 6, 11, C.ink).line(6, 11, 10, 11, C.ink).line(10, 11, 11, 10, C.ink),
  housing: (k) => k.poly([[2, 8], [8, 2.5], [14, 8]], C.red).rect(4, 8, 8, 6, C.cream).rect(7, 10, 2, 4, C.wood),
  influence: (k) => k.poly([[8, 1.5], [10, 6], [14.5, 6.5], [11, 9.5], [12, 14], [8, 11.5], [4, 14], [5, 9.5], [1.5, 6.5], [6, 6]], C.purple).set(7, 6, C.white),
  population: (k) => person(k, C.green),
  turn: (k) => k.rect(4, 2, 8, 1, C.wood).rect(4, 13, 8, 1, C.wood).poly([[5, 3], [11, 3], [8, 8]], C.sand).poly([[8, 8], [11, 13], [5, 13]], C.sand).rect(7, 10, 2, 3, C.goldD),
  // Unit stats.
  strength: (k) => sword(k),
  ranged: (k) => bow(k),
  moves: (k) => k.rect(4, 3, 5, 8, C.brown).rect(4, 11, 9, 3, C.brown).rect(4, 13, 10, 1, C.dark).set(5, 4, C.woodL),
  hp: (k) => heart(k),
  xp: (k) => k.poly([[8, 1.5], [10, 6], [14.5, 6.5], [11, 9.5], [12, 14], [8, 11.5], [4, 14], [5, 9.5], [1.5, 6.5], [6, 6]], C.gold).set(7, 6, C.goldL),
  // Unit classes.
  'class-melee': (k) => sword(k),
  'class-ranged': (k) => bow(k),
  'class-anti_cavalry': (k) => k.line(3, 13, 12, 4, C.wood).poly([[11, 2], [14, 2], [14, 5], [12, 5]], C.steel).line(10, 3, 13, 6, C.steelD),
  'class-cavalry': (k) => horse(k),
  'class-recon': (k) => k.disc(8, 8, 5.5, C.cream).disc(8, 8, 3, C.blue).disc(8, 8, 1.5, C.ink).set(7, 6, C.white),
  'class-siege': (k) => k.rect(2, 11, 11, 2, C.wood).disc(4, 13, 1.5, C.dark).disc(11, 13, 1.5, C.dark).line(4, 11, 12, 3, C.woodL).disc(12.5, 3, 1.8, C.grey),
  'class-naval_melee': (k) => ship(k),
  'class-naval_ranged': (k) => ship(k, C.redL),
  'class-civilian': (k) => person(k, C.sand),
  founder: (k) => k.line(4, 2, 4, 14, C.dark).poly([[5, 2], [13, 4.5], [5, 7]], C.red).rect(2, 13, 6, 2, C.greenD),
  worker: (k) => k.line(4, 13, 11, 4, C.wood).poly([[7, 2], [14, 4], [13, 6], [9, 4]], C.steel),
  trader: (k) => k.rect(3, 6, 10, 5, C.woodL).rect(3, 4, 10, 2, C.cream).disc(5, 12, 1.8, C.dark).disc(11, 12, 1.8, C.dark),
  spy: (k) => k.poly([[2, 6], [14, 6], [13, 10], [9, 10], [8, 8], [7, 10], [3, 10]], C.ink).rect(4, 7, 2, 1, C.white).rect(10, 7, 2, 1, C.white),
  missionary: (k) => book(k, C.purpleD),
  monster: (k) => k.disc(8, 8, 5.5, C.greenD).rect(5, 6, 2, 2, C.goldL).rect(9, 6, 2, 2, C.goldL).poly([[5, 10], [11, 10], [10, 12], [8, 11], [6, 12]], C.white),
  // Lenses and map toggles.
  'lens-religion': (k) => flame(k, C.purple, C.purpleD),
  // D6: the Districts lens (three district buildings) and the Appeal lens (a flower).
  'lens-districts': (k) => k.rect(2, 6, 4, 8, C.blue).rect(2, 5, 4, 1, C.blueL).rect(6, 9, 4, 5, C.gold).rect(6, 8, 4, 1, C.goldL).rect(10, 4, 4, 10, C.red).rect(10, 3, 4, 1, C.redL).rect(1, 14, 14, 1, C.green),
  'lens-appeal': (k) => k.rect(7, 8, 2, 6, C.green).rect(4, 10, 3, 2, C.green).rect(9, 11, 3, 2, C.green).disc(8, 5, 3.5, C.redL).disc(8, 5, 1.4, C.gold),
  'lens-yields': (k) => k.rect(2, 9, 3, 5, C.green).rect(6, 5, 3, 9, C.orange).rect(10, 2, 3, 12, C.gold),
  grid: (k) => hexagon(k, C.cream),
  // Screen buttons.
  menu: (k) => k.rect(2, 3, 12, 2, C.cream).rect(2, 7, 12, 2, C.cream).rect(2, 11, 12, 2, C.cream),
  empire: (k) => k.poly([[2, 13], [2, 5], [5, 8], [8, 3], [11, 8], [14, 5], [14, 13]], C.gold).rect(2, 11, 12, 2, C.goldD).set(8, 6, C.red),
  diplomacy: (k) => scroll(k),
  // Killzone Extrasolar War K2: the star map (a ringed planet) and a fleet (a ship's arrowhead).
  starmap: (k) => k.disc(8, 8, 4.5, C.blue).disc(6.5, 6.5, 1.5, C.blueL).line(1, 11, 15, 5, C.goldL).line(1, 12, 15, 6, C.goldD).set(13, 2, C.white).set(2, 3, C.white),
  fleet: (k) => k.poly([[2, 13], [8, 2], [14, 13], [8, 10]], C.steel).line(8, 3, 8, 10, C.steelD).rect(7, 12, 3, 2, C.goldL),
  victory: (k) => k.poly([[4, 2], [12, 2], [11, 8], [5, 8]], C.gold).rect(7, 8, 2, 3, C.goldD).rect(4, 11, 8, 2, C.goldD).rect(2, 3, 2, 3, C.goldD).rect(12, 3, 2, 3, C.goldD),
  journal: (k) => book(k),
  help: (k) => k.disc(8, 8, 6, C.blueD).rect(6, 4, 4, 1, C.white).rect(9, 5, 1, 2, C.white).rect(7, 7, 2, 2, C.white).rect(7, 11, 2, 2, C.white),
  close: (k) => k.line(3, 3, 12, 12, C.red).line(4, 3, 13, 12, C.red).line(12, 3, 3, 12, C.red).line(13, 3, 4, 12, C.red),
  techs: (k) => flask(k),
  civics: (k) => k.rect(3, 4, 10, 2, C.cream).rect(4, 6, 2, 6, C.cream).rect(7, 6, 2, 6, C.cream).rect(10, 6, 2, 6, C.cream).rect(2, 12, 12, 2, C.cream).poly([[2, 4], [8, 1], [14, 4]], C.cream),
  settings: (k) => { k.disc(8, 8, 5, C.steel); for (const [x, y] of [[8, 1], [8, 14], [1, 8], [14, 8], [3, 3], [13, 3], [3, 13], [13, 13]]) k.rect(x - 1, y - 1, 2, 2, C.steel); k.disc(8, 8, 2, C.steelD); },
  sound: (k) => k.rect(2, 6, 3, 4, C.cream).poly([[5, 6], [9, 2.5], [9, 13.5], [5, 10]], C.cream).line(11, 5, 12, 8, C.cream).line(12, 8, 11, 11, C.cream),
  save: (k) => k.rect(2, 2, 12, 12, C.blueD).rect(4, 2, 7, 4, C.steel).rect(4, 9, 8, 5, C.white),
  // Statuses.
  fortified: (k) => k.poly([[3, 2], [13, 2], [13, 8], [8, 14], [3, 8]], C.steel).poly([[8, 2], [13, 2], [13, 8], [8, 14]], C.steelD),
  asleep: (k) => k.line(3, 3, 8, 3, C.blueL).line(8, 3, 3, 8, C.blueL).line(3, 8, 8, 8, C.blueL).line(9, 9, 13, 9, C.blueL).line(13, 9, 9, 13, C.blueL).line(9, 13, 13, 13, C.blueL),
  healing: (k) => k.rect(6, 2, 4, 12, C.green).rect(2, 6, 12, 4, C.green).rect(7, 3, 1, 4, C.greenL),
  embarked: (k) => ship(k),
  war: (k) => { sword(k); k.line(11, 11, 4, 4, C.steel).line(12, 11, 5, 4, C.steelD).line(13, 9, 10, 12, C.wood); },
  peace: (k) => k.poly([[2, 9], [7, 6], [13, 4], [11, 8], [6, 11]], C.white).set(12, 5, C.ink).line(3, 12, 9, 9, C.greenD).rect(4, 11, 2, 1, C.green).rect(7, 10, 2, 1, C.green),
  city: (k) => k.rect(2, 7, 4, 7, C.cream).rect(6, 4, 4, 10, C.sand).rect(10, 8, 4, 6, C.cream).poly([[6, 4], [8, 1.5], [10, 4]], C.red).rect(7, 10, 2, 4, C.wood),
  capital: (k) => k.poly([[8, 1.5], [10, 6], [14.5, 6.5], [11, 9.5], [12, 14], [8, 11.5], [4, 14], [5, 9.5], [1.5, 6.5], [6, 6]], C.goldL),
  // Resources.
  'res-wheat': (k) => { k.line(8, 5, 8, 14, C.goldD); for (const y of [2, 4, 6, 8]) { k.rect(6, y, 2, 2, C.gold); k.rect(9, y + 1, 2, 2, C.gold); } },
  'res-rice': (k) => { k.line(5, 6, 5, 14, C.greenD).line(8, 4, 8, 14, C.greenD).line(11, 6, 11, 14, C.greenD); for (const [x, y] of [[4, 4], [7, 2], [10, 4], [5, 3], [9, 3]]) k.rect(x, y, 2, 1, C.cream); k.rect(2, 13, 12, 2, C.blue); },
  'res-cattle': (k) => k.rect(3, 6, 10, 5, C.white).rect(4, 7, 3, 2, C.ink).rect(9, 8, 2, 2, C.ink).rect(12, 4, 3, 4, C.white).rect(3, 11, 2, 3, C.dark).rect(10, 11, 2, 3, C.dark).set(14, 3, C.sand),
  'res-deer': (k) => k.rect(4, 7, 8, 4, C.woodL).rect(11, 4, 3, 4, C.woodL).line(11, 3, 10, 1, C.wood).line(13, 3, 14, 1, C.wood).rect(4, 11, 2, 3, C.wood).rect(10, 11, 2, 3, C.wood),
  'res-fish': (k) => k.poly([[2, 8], [7, 5], [11, 6], [13, 8], [11, 10], [7, 11]], C.blueL).poly([[12, 8], [15, 5], [15, 11]], C.blue).set(5, 7, C.ink),
  // Sea resources: a crab, a whale breaching with its spout, a pearl in an open shell.
  'res-crabs': (k) => { k.disc(8, 9, 3.6, C.red).disc(7, 8, 1.6, C.redL).line(3, 8, 1, 5, C.redD).line(13, 8, 15, 5, C.redD).rect(1, 4, 2, 1, C.red).rect(14, 4, 2, 1, C.red); for (const x of [4, 6, 10, 12]) k.line(x, 12, x - (x < 8 ? 1 : -1), 14, C.redD); k.set(6, 7, C.ink).set(10, 7, C.ink); },
  'res-whales': (k) => k.poly([[1, 10], [5, 7], [11, 7], [14, 9], [12, 12], [4, 12]], C.blueD).poly([[3, 11], [11, 11], [12, 12], [4, 12]], C.blueL).poly([[13, 9], [15, 6], [15, 11]], C.blueD).line(6, 6, 6, 3, C.blueL).set(5, 2, C.blueL).set(7, 2, C.blueL).set(4, 9, C.ink),
  'res-pearls': (k) => k.poly([[3, 7], [8, 2], [13, 7]], C.orange).poly([[2, 9], [14, 9], [12, 14], [4, 14]], C.sand).line(2, 9, 14, 9, C.wood).disc(8, 9, 3, C.steel).disc(8, 9, 2.3, C.white).set(7, 8, C.blueL),
  'res-stone': (k) => k.poly([[2, 13], [4, 7], [8, 5], [12, 7], [14, 13]], C.grey).poly([[4, 7], [8, 5], [9, 8], [5, 10]], C.steel),
  'res-wine': (k) => { for (const [x, y] of [[6, 4], [9, 4], [5, 7], [8, 7], [11, 7], [6, 10], [9, 10], [8, 13]]) k.disc(x, y, 1.4, C.purple); k.line(8, 1, 8, 3, C.greenD).rect(9, 1, 2, 1, C.green); },
  'res-silk': (k) => k.poly([[2, 4], [14, 2], [13, 7], [3, 9]], C.redL).poly([[3, 9], [13, 7], [14, 13], [2, 14]], C.red).line(3, 9, 13, 7, C.redD),
  'res-incense': (k) => k.rect(5, 10, 6, 4, C.goldD).rect(4, 9, 8, 1, C.gold).line(8, 8, 7, 5, C.grey).line(7, 5, 9, 2, C.grey).set(8, 1, C.steel),
  'res-horses': (k) => horse(k, C.woodL),
  // December 2026: nitre, a heap of pale crystals.
  'res-nitre': (k) => k.poly([[2, 13], [5, 8], [8, 5], [11, 8], [14, 13]], C.cream).poly([[5, 8], [8, 5], [9, 8], [6, 10]], C.white).set(6, 11, C.faithD).set(10, 10, C.faithD).set(8, 12, C.faithD).set(11, 12, C.faithD),
  'res-iron': (k) => k.poly([[2, 11], [5, 7], [11, 7], [14, 11], [11, 13], [5, 13]], C.steelD).poly([[5, 7], [11, 7], [10, 9], [6, 9]], C.steel),
  // December 2026: more resources for variety.
  'res-sheep': (k) => k.disc(6, 8, 3, C.white).disc(10, 8, 3, C.white).disc(8, 6, 3, C.white).rect(12, 6, 3, 3, C.dark).rect(5, 11, 1, 3, C.dark).rect(10, 11, 1, 3, C.dark).set(13, 7, C.white),
  'res-copper': (k) => k.poly([[2, 13], [4, 8], [8, 6], [12, 8], [14, 13]], C.grey).disc(6, 10, 1.6, C.orange).disc(10, 9, 1.4, C.orangeL).disc(9, 12, 1.2, C.orange),
  'res-bananas': (k) => { k.line(8, 2, 8, 5, C.greenD); for (const [x, y] of [[5, 6], [8, 6], [11, 6], [6, 9], [10, 9]]) k.poly([[x - 1.5, y], [x + 1.5, y], [x + 1, y + 5], [x - 0.5, y + 4]], C.gold); k.set(5, 10, C.goldD).set(10, 13, C.goldD); },
  'res-turtles': (k) => k.disc(8, 8, 4.5, C.greenD).disc(8, 8, 3, C.green).set(7, 7, C.greenL).rect(12, 7, 3, 2, C.greenL).rect(3, 4, 2, 2, C.greenL).rect(3, 11, 2, 2, C.greenL).rect(11, 3, 2, 2, C.greenL).rect(11, 12, 2, 2, C.greenL),
  'res-olives': (k) => { k.line(2, 13, 13, 3, C.woodL); for (const [x, y] of [[5, 8], [9, 5], [11, 8], [7, 11]]) k.poly([[x - 2, y], [x, y - 1], [x + 2, y], [x, y + 1]], C.green); k.disc(6, 6, 1.4, C.greenD).disc(10, 10, 1.4, C.purpleD); },
  'res-marble': (k) => k.poly([[2, 13], [3, 5], [8, 3], [13, 5], [14, 13]], C.white).line(4, 6, 7, 10, C.steel).line(7, 10, 6, 13, C.steel).line(10, 5, 12, 9, C.grey),
  'res-salt': (k) => k.poly([[2, 13], [8, 4], [14, 13]], C.white).poly([[8, 4], [14, 13], [9, 13]], C.faith).rect(1, 13, 14, 2, C.sand),
  'res-silver': (k) => k.rect(3, 6, 10, 4, C.steel).rect(3, 6, 10, 1, C.white).rect(4, 10, 10, 4, C.steelD).rect(4, 10, 10, 1, C.steel),
  'res-dyes': (k) => k.disc(5, 6, 2.6, C.blue).disc(11, 6, 2.6, C.red).disc(8, 11, 2.6, C.gold).set(4, 5, C.blueL).set(10, 5, C.redL).set(7, 10, C.goldL),
  'res-furs': (k) => k.poly([[3, 3], [13, 3], [14, 8], [12, 14], [4, 14], [2, 8]], C.brown).poly([[5, 5], [11, 5], [12, 9], [10, 12], [6, 12], [4, 9]], C.woodL).rect(1, 2, 3, 2, C.brown).rect(12, 2, 3, 2, C.brown),
  'res-ivory': (k) => k.poly([[3, 13], [5, 8], [9, 4], [13, 3], [10, 6], [7, 10], [5, 14]], C.cream).line(5, 8, 9, 4, C.white),
  'res-spices': (k) => k.poly([[3, 9], [13, 9], [12, 14], [4, 14]], C.wood).poly([[4, 9], [8, 4], [12, 9]], C.orange).set(7, 7, C.red).set(9, 6, C.redD).set(10, 8, C.red).set(6, 8, C.goldD),
  'res-jade': (k) => k.ring(8, 8, 5, C.green).ring(8, 8, 4, C.greenD).ring(8, 8, 3, C.green).set(5, 5, C.greenL).set(6, 4, C.greenL),
  'res-tea': (k) => k.poly([[8, 2], [13, 6], [12, 11], [8, 14], [4, 11], [3, 6]], C.green).line(8, 3, 8, 13, C.greenD).line(8, 7, 11, 5, C.greenD).line(8, 10, 5, 8, C.greenD),
  'res-cotton': (k) => k.line(8, 9, 8, 14, C.greenD).disc(6, 6, 2.4, C.white).disc(10, 6, 2.4, C.white).disc(8, 4, 2.4, C.white).disc(8, 8, 2, C.white).set(5, 9, C.brown).set(11, 9, C.brown),
  'res-sugar': (k) => { for (const x of [4, 8, 12]) { k.line(x, 3, x, 14, C.greenL); k.set(x, 6, C.greenD).set(x, 10, C.greenD); } k.line(4, 3, 2, 1, C.green).line(8, 3, 10, 1, C.green).line(12, 3, 14, 1, C.green); },
  'res-truffles': (k) => k.disc(6, 10, 3, C.dark).disc(10, 9, 2.6, C.brown).set(5, 9, C.ink).set(7, 11, C.ink).set(10, 8, C.ink).rect(2, 13, 12, 2, C.greenD),
  'res-papyrus': (k) => { for (const x of [5, 8, 11]) k.line(x, 7, x, 14, C.green); for (const x of [5, 8, 11]) k.poly([[x - 2.5, 6], [x, 2], [x + 2.5, 6]], C.greenL); },
  'res-amber': (k) => k.poly([[8, 2], [13, 6], [12, 12], [8, 14], [4, 12], [3, 6]], C.orange).poly([[8, 2], [13, 6], [8, 8], [3, 6]], C.orangeL).set(7, 9, C.brown),
  'res-seals': (k) => k.poly([[2, 11], [5, 7], [9, 6], [12, 4], [14, 5], [12, 8], [10, 12], [3, 13]], C.grey).set(13, 5, C.ink).line(4, 12, 9, 11, C.steel).rect(1, 13, 14, 2, C.blueL),
  'res-squid': (k) => { k.poly([[5, 2], [11, 2], [12, 8], [4, 8]], C.redL).set(6, 6, C.ink).set(10, 6, C.ink); for (const x of [4, 6, 8, 10, 12]) k.line(x, 8, x + (x < 8 ? -1 : x > 8 ? 1 : 0), 14, C.red); },
  'res-salmon': (k) => k.poly([[1, 8], [6, 5], [11, 6], [13, 8], [11, 10], [6, 11]], C.redL).poly([[12, 8], [15, 5], [15, 11]], C.red).line(3, 9, 11, 9, C.orangeL).set(4, 7, C.ink),
  'res-mussels': (k) => k.poly([[2, 12], [6, 3], [9, 4], [7, 13]], C.purpleD).poly([[7, 13], [10, 4], [13, 5], [12, 14]], C.dark).line(6, 4, 4, 11, C.purple).line(10, 5, 9, 12, C.steelD),
  'res-coral': (k) => { k.line(8, 14, 8, 6, C.redL).line(8, 9, 4, 5, C.redL).line(8, 8, 12, 3, C.redL).line(4, 5, 3, 2, C.redL).line(12, 3, 13, 1, C.redL).line(10, 6, 13, 7, C.redL); k.rect(5, 14, 7, 1, C.sand); },
  'res-sponges': (k) => k.disc(8, 9, 5, C.gold).disc(6, 7, 1, C.goldD).disc(10, 8, 1, C.goldD).disc(7, 11, 1, C.goldD).disc(10, 12, 0.8, C.goldD).set(5, 5, C.goldL),
  'res-caviar': (k) => k.poly([[2, 9], [14, 9], [12, 14], [4, 14]], C.steel).rect(2, 8, 12, 1, C.steelD).disc(6, 7, 1.3, C.ink).disc(9, 6, 1.3, C.ink).disc(11, 8, 1.2, C.ink).disc(8, 8, 1.2, C.dark).set(6, 6, C.grey),
  'res-gold_ore': (k) => k.poly([[2, 13], [4, 8], [8, 6], [12, 8], [14, 13]], C.grey).disc(6, 10, 1.6, C.gold).disc(10, 9, 1.5, C.goldL).disc(9, 12, 1.2, C.gold).set(5, 9, C.goldL),
  'res-cheese': (k) => k.poly([[2, 11], [13, 5], [14, 12], [3, 14]], C.goldL).poly([[2, 11], [13, 5], [14, 6], [3, 12]], C.gold).disc(7, 11, 1, C.goldD).disc(11, 10, 0.9, C.goldD),
  'res-camels': (k) => k.rect(3, 8, 9, 3, C.sand).disc(6, 7, 2, C.sand).disc(9, 7, 2, C.sand).line(11, 8, 13, 4, C.sand).rect(12, 3, 3, 2, C.sand).rect(4, 11, 1, 3, C.woodL).rect(10, 11, 1, 3, C.woodL).set(14, 3, C.ink),
  'res-honey': (k) => k.poly([[4, 5], [12, 5], [13, 13], [3, 13]], C.orange).rect(5, 3, 6, 2, C.woodL).rect(4, 7, 8, 1, C.goldD).rect(4, 10, 8, 1, C.goldD).set(6, 8, C.goldL),
  'res-citrus': (k) => k.disc(6, 9, 3.4, C.orangeL).disc(11, 8, 2.8, C.goldL).set(5, 8, C.white).set(10, 7, C.white).poly([[7, 5], [10, 2], [11, 4]], C.green),
  'res-dates': (k) => { k.line(8, 2, 8, 6, C.woodL); for (const [x, y] of [[6, 7], [9, 7], [7, 9], [10, 10], [5, 11], [8, 12]]) k.disc(x, y, 1.3, C.brown); k.line(8, 2, 3, 4, C.green).line(8, 2, 13, 4, C.green); },
  'res-saffron': (k) => { k.poly([[8, 3], [12, 7], [8, 9], [4, 7]], C.purple).set(8, 5, C.purpleD); k.line(8, 6, 6, 2, C.red).line(8, 6, 10, 2, C.red).line(8, 9, 8, 14, C.greenD); },
  'res-bamboo': (k) => { for (const x of [4, 8, 12]) { k.rect(x - 1, 1, 2, 14, C.greenL); k.rect(x - 1, 5, 2, 1, C.greenD).rect(x - 1, 10, 2, 1, C.greenD); } k.line(9, 4, 11, 2, C.green); },
  'res-cherry': (k) => { k.line(8, 14, 8, 8, C.wood).line(8, 9, 5, 7, C.wood).line(8, 9, 11, 7, C.wood); for (const [x, y] of [[5, 5], [8, 4], [11, 5], [6, 3], [10, 3]]) k.disc(x, y, 1.7, C.redL); k.set(8, 3, C.white).set(5, 4, C.white); },
  'res-murex': (k) => k.poly([[3, 12], [6, 4], [9, 2], [12, 5], [13, 11], [8, 14]], C.purple).line(6, 5, 11, 11, C.purpleD).line(8, 3, 12, 8, C.purpleD).poly([[3, 12], [6, 11], [5, 14]], C.cream),
};


// Yields (December 2026, Civ VI style): a bold pale symbol on a coloured disc with a dark rim,
// drawn as smooth shapes (vector in the SVG, antialiased in the map atlas) so they read at 16px.
// Shapes, in a 16x16 box: ['disc', cx, cy, r, fill], ['ell', cx, cy, rx, ry, fill, angleDeg],
// ['poly', [[x, y]...], fill]. Later shapes sit on top.
const Y = { cream: '#fff8e6', ink: '#2a1f14' };
/** Points turned by `deg` degrees round the middle of the box. */
const turn = (pts, deg) => { const a = (deg * Math.PI) / 180; return pts.map(([x, y]) => [8 + (x - 8) * Math.cos(a) - (y - 8.3) * Math.sin(a), 8.3 + (x - 8) * Math.sin(a) + (y - 8.3) * Math.cos(a)]); };
const badge = (fill, rim) => [['disc', 8, 8, 7.8, rim], ['disc', 8, 8, 6.7, fill], ['ell', 6.2, 5.2, 3.2, 1.6, 'rgba(255,255,255,0.18)', -35]];
export const VECTOR_ICONS = {
  food: [...badge('#5c9e2e', '#2c5a12'),
    ['poly', [[7.45, 4.2], [8.55, 4.2], [8.55, 13.2], [7.45, 13.2]], Y.cream],
    ['ell', 8, 3.9, 1.05, 1.7, Y.cream, 0],
    ...[5.6, 7.9, 10.2].flatMap((y) => [['ell', 6.3, y, 0.95, 1.6, Y.cream, -40], ['ell', 9.7, y, 0.95, 1.6, Y.cream, 40]])],
  production: [...badge('#d26f22', '#7a370c'),
    ['poly', turn([[7.25, 6.4], [8.75, 6.4], [9.05, 13.6], [6.95, 13.6]], 40), Y.cream],
    ['poly', turn([[3.6, 3], [11, 3], [12.6, 4.2], [12.6, 6.8], [3.6, 6.8]], 40), Y.cream]],
  gold: [...badge('#e3ad1c', '#8a650a'),
    ['disc', 8, 8, 4.6, '#fff1b8'], ['disc', 8, 8, 3.4, '#f1c73a'],
    ['poly', [[7.3, 5.6], [8.7, 5.6], [8.7, 10.4], [7.3, 10.4]], '#8a650a']],
  science: [...badge('#3487d1', '#173f6b'),
    ['poly', [[6.7, 3.2], [9.3, 3.2], [9.3, 7], [12.6, 12.4], [12, 13.1], [4, 13.1], [3.4, 12.4], [6.7, 7]], Y.cream],
    ['poly', [[5.1, 10.2], [10.9, 10.2], [12.1, 12.2], [11.7, 12.6], [4.3, 12.6], [3.9, 12.2]], '#7fc2f2'],
    ['poly', [[6.2, 2.6], [9.8, 2.6], [9.8, 3.4], [6.2, 3.4]], Y.cream]],
  culture: [...badge('#9a4cc6', '#4e1f6e'),
    ['poly', [[9.2, 3.2], [10.5, 3.2], [10.5, 10.8], [9.2, 10.8]], Y.cream],
    ['poly', [[10.5, 3.2], [13, 5.2], [13, 7.2], [10.5, 5.6]], Y.cream],
    ['ell', 7.9, 11, 2.5, 1.85, Y.cream, -20]],
  faith: [...badge('#7c86b8', '#363d6b'),
    ['ell', 8.4, 8.6, 3.6, 2.1, Y.cream, -15],
    ['disc', 11.4, 6.4, 1.6, Y.cream],
    ['poly', [[12.6, 6.1], [14.1, 6.6], [12.7, 7.2]], '#f2c14e'],
    ['poly', [[5.4, 8.4], [9.6, 3], [10.4, 7.4]], Y.cream],
    ['poly', [[5.4, 9], [2.4, 7.6], [3.2, 10.8]], Y.cream]],
};

function insideShape(sh, x, y) {
  if (sh[0] === 'disc') return (x - sh[1]) ** 2 + (y - sh[2]) ** 2 <= sh[3] ** 2;
  if (sh[0] === 'ell') {
    const a = (-(sh[6] ?? 0) * Math.PI) / 180;
    const dx = x - sh[1]; const dy = y - sh[2];
    const u = dx * Math.cos(a) - dy * Math.sin(a); const v = dx * Math.sin(a) + dy * Math.cos(a);
    return (u / sh[3]) ** 2 + (v / sh[4]) ** 2 <= 1;
  }
  const pts = sh[1];
  let inside = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a, a += 1) {
    const [xa, ya] = pts[a]; const [xb, yb] = pts[b];
    if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside;
  }
  return inside;
}

const rgba = (c) => {
  const m = /rgba\((\d+),(\d+),(\d+),([\d.]+)\)/.exec(c.replace(/\s/g, ''));
  if (m) return [+m[1], +m[2], +m[3], +m[4]];
  return [Number.parseInt(c.slice(1, 3), 16), Number.parseInt(c.slice(3, 5), 16), Number.parseInt(c.slice(5, 7), 16), 1];
};

/** One pixel of a vector icon at `size` px, 4x4 supersampled: [r, g, b, a]. */
function vectorPixel(shapes, px, py, size) {
  let r = 0; let g = 0; let b = 0; let a = 0;
  const S = 4;
  for (let j = 0; j < S; j += 1) for (let i = 0; i < S; i += 1) {
    const x = ((px + (i + 0.5) / S) * 16) / size; const y = ((py + (j + 0.5) / S) * 16) / size;
    let c = [0, 0, 0, 0];
    for (const sh of shapes) if (insideShape(sh, x, y)) {
      const col = rgba(sh[sh[0] === 'poly' ? 2 : sh[0] === 'disc' ? 4 : 5]);
      const t = col[3];
      c = [c[0] * (1 - t) + col[0] * t, c[1] * (1 - t) + col[1] * t, c[2] * (1 - t) + col[2] * t, Math.min(1, c[3] + t * (1 - c[3]))];
    }
    r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; a += c[3];
  }
  if (!a) return [0, 0, 0, 0];
  return [Math.round(r / a), Math.round(g / a), Math.round(b / a), Math.round((a / (S * S)) * 255)];
}

function vectorSymbol(name, shapes) {
  const f = (n) => Math.round(n * 100) / 100;
  const parts = shapes.map((sh) => {
    if (sh[0] === 'disc') return `<circle cx="${f(sh[1])}" cy="${f(sh[2])}" r="${f(sh[3])}" fill="${sh[4]}"/>`;
    if (sh[0] === 'ell') return `<ellipse cx="${f(sh[1])}" cy="${f(sh[2])}" rx="${f(sh[3])}" ry="${f(sh[4])}" fill="${sh[5]}"${sh[6] ? ` transform="rotate(${sh[6]} ${f(sh[1])} ${f(sh[2])})"` : ''}/>`;
    return `<polygon points="${sh[1].map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}" fill="${sh[2]}"/>`;
  });
  return `<symbol id="i-${name}" viewBox="0 0 16 16"><g shape-rendering="geometricPrecision">${parts.join('')}</g></symbol>`;
}

/** Draw every icon; returns { name: 16x16 colour grid }. */
export function drawIcons() {
  const out = {};
  for (const [name, draw] of Object.entries(ICONS)) {
    const k = canvas();
    draw(k);
    k.outline();
    out[name] = k.px;
  }
  return out;
}

function svgSymbol(name, px) {
  const rects = [];
  for (let y = 0; y < N; y += 1) {
    let x = 0;
    while (x < N) {
      const c = px[y][x];
      if (!c) { x += 1; continue; }
      let w = 1;
      while (x + w < N && px[y][x + w] === c) w += 1;
      rects.push(`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${c}"/>`);
      x += w;
    }
  }
  return `<symbol id="i-${name}" viewBox="0 0 16 16">${rects.join('')}</symbol>`;
}

/** A PNG (RGBA) from a pixel callback; no libraries, just zlib. */
function png(width, height, pixel) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = pixel(x, y);
      const o = y * (width * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

export async function writeIcons(root = ROOT) {
  const icons = drawIcons();
  const names = Object.keys(icons);
  await mkdir(join(root, 'assets'), { recursive: true });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n<!-- Atlas icons: original pixel art drawn by tools/gen/icons.mjs. Do not edit by hand. -->\n${names.map((n) => (VECTOR_ICONS[n] ? vectorSymbol(n, VECTOR_ICONS[n]) : svgSymbol(n, icons[n]))).join('\n')}\n</svg>\n`;
  await writeFile(join(root, 'assets', 'icons.svg'), svg);
  // The atlas for the map: 16 icons a row, each at 2x.
  const cols = 16;
  const S = 32;
  const rows = Math.ceil(names.length / cols);
  const hex = (c) => [Number.parseInt(c.slice(1, 3), 16), Number.parseInt(c.slice(3, 5), 16), Number.parseInt(c.slice(5, 7), 16), 255];
  const at = {};
  names.forEach((n, i) => { at[n] = { x: (i % cols) * S, y: Math.floor(i / cols) * S, w: S, h: S }; });
  const image = png(cols * S, rows * S, (x, y) => {
    const i = Math.floor(y / S) * cols + Math.floor(x / S);
    const name = names[i];
    if (!name) return [0, 0, 0, 0];
    if (VECTOR_ICONS[name]) return vectorPixel(VECTOR_ICONS[name], x % S, y % S, S);
    const c = icons[name][Math.floor((y % S) / 2)][Math.floor((x % S) / 2)];
    return c ? hex(c) : [0, 0, 0, 0];
  });
  await writeFile(join(root, 'assets', 'icons.png'), image);
  await writeFile(join(root, 'assets', 'icons.json'), `${JSON.stringify({ credits: 'Original Atlas pixel icons (yields as smooth badges) drawn in code by tools/gen/icons.mjs, MIT licence.', size: S, icons: at }, null, 1)}\n`);
  return names;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = await writeIcons();
  console.log(`icons: ${names.length} icons written to assets/icons.svg, assets/icons.png and assets/icons.json`);
}
