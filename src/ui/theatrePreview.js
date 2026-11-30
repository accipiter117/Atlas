// Historical theatres H8: the map preview on the setup screen. The theatre's map drawn small,
// one block per hex in a fixed parchment-map palette (sea, land by terrain, hills darker,
// mountains grey), with each starting city as a dot in its civ's colour (capitals larger)
// and the minor powers' cities in their own colours. Presentation only.

import { buildPresetMap } from '../sim/index.js';

const PALETTE = { ocean: '#5b7f98', coast: '#86a9bb', lake: '#86a9bb', grassland: '#93a25c', plains: '#c2b276', desert: '#dccb98', tundra: '#a9ab94', snow: '#e8e6dc', mountain: '#8c8172' };

const cache = new Map();

/** A canvas showing the theatre's map and its starting cities, about `width` CSS pixels wide. */
export function theatrePreview(doc, ruleset, theatre, width = 360) {
  const key = `${theatre.id}|${width}`;
  let map = cache.get(theatre.map);
  if (!map) { try { map = buildPresetMap(ruleset, theatre.map); } catch { map = null; } cache.set(theatre.map, map); }
  const c = doc.createElement('canvas');
  c.className = 'theatre-preview';
  c.dataset.field = 'theatre-preview';
  c.setAttribute('role', 'img');
  if (!map) return c;
  const cell = Math.max(2, Math.floor(width / (map.width + 0.5)));
  const rowH = Math.max(2, Math.round(cell * 0.866));
  c.width = Math.round((map.width + 0.5) * cell);
  c.height = map.height * rowH + cell;
  c.dataset.key = key;
  const g = c.getContext('2d');
  g.fillStyle = PALETTE.ocean;
  g.fillRect(0, 0, c.width, c.height);
  const at = (col, row) => [(col + (row & 1 ? 0.5 : 0)) * cell, row * rowH];
  for (let t = 0; t < map.terrain.length; t += 1) {
    const id = map.terrainIds[map.terrain[t]];
    let colour = PALETTE[id] ?? PALETTE.plains;
    if (map.hills?.[t]) colour = shade(colour, -0.12);
    const [x, y] = at(t % map.width, Math.floor(t / map.width));
    g.fillStyle = colour;
    g.fillRect(Math.floor(x), Math.floor(y), cell + 1, rowH + 1);
  }
  const dot = (col, row, colour, big) => {
    const [x, y] = at(col, row);
    const r = big ? Math.max(3, cell * 1.1) : Math.max(2, cell * 0.75);
    g.beginPath();
    g.arc(x + cell / 2, y + rowH / 2, r, 0, Math.PI * 2);
    g.fillStyle = colour;
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(30, 20, 10, 0.85)';
    g.stroke();
  };
  for (const m of theatre.minors ?? []) for (const city of ruleset.minors?.[m]?.cities ?? []) dot(city.col, city.row, ruleset.minors[m].colour ?? '#9a917c', false);
  for (const city of theatre.setup?.cities ?? []) dot(city.col, city.row, ruleset.factions?.[city.civ]?.colours?.primary ?? '#888888', Boolean(city.capital));
  for (const [civ, s] of Object.entries(theatre.starts ?? {})) dot(s.col, s.row, ruleset.factions?.[civ]?.colours?.primary ?? '#888888', true);
  return c;
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amount)));
  return `#${[f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
