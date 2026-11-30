// Historical theatres H1: the map editor's edits, without the screen (so tests can check them).
//
// An edit session starts from a real-world map preset (already built with the overrides committed
// so far) and those overrides. Every change is kept as an override in the same shape the
// generator reads (tools/gen/earth/build.mjs), so a regeneration applies it again:
//   tiles   { "c,r": { t, h, f, res, reg } }  terrain, hills, feature, resource, region
//   rivers  { add: [[c, r, dir]], remove: [[c, r, dir]] }
//   regions { id: { name, label: [c, r] } }
//   markers [{ kind: 'start' | 'city', col, row, civ?, name?, owner?, size? }]
// Exported as a file and as an ATLASMAP1 text code (gzip and base64, like save codes).

import { neighbourCache } from '../sim/index.js';

export const MAP_CODE_PREFIX = 'ATLASMAP1:';

const opp = (d) => (d + 3) % 6;

/** One tile's editable values, by id. */
export function tileValues(map, i) {
  return {
    t: map.terrainIds[map.terrain[i]],
    h: map.hills[i] ? 1 : 0,
    f: map.feature[i] >= 0 ? map.featureIds[map.feature[i]] : null,
    res: map.resource[i] >= 0 ? map.resourceIds[map.resource[i]] : null,
    reg: map.region?.[i] >= 0 ? map.regionIds[map.region[i]] : null,
  };
}

/** Set one tile's values (any of t, h, f, res, reg) on the map's arrays. */
export function setTileValues(map, i, v) {
  if (v.t !== undefined) map.terrain[i] = Math.max(0, map.terrainIds.indexOf(v.t));
  if (v.h !== undefined) map.hills[i] = v.h ? 1 : 0;
  if (v.f !== undefined) map.feature[i] = v.f ? map.featureIds.indexOf(v.f) : -1;
  if (v.res !== undefined) map.resource[i] = v.res ? map.resourceIds.indexOf(v.res) : -1;
  if (v.reg !== undefined) {
    map.regionIds ??= [];
    map.region ??= new Array(map.terrain.length).fill(-1);
    if (v.reg && !map.regionIds.includes(v.reg)) map.regionIds.push(v.reg);
    map.region[i] = v.reg ? map.regionIds.indexOf(v.reg) : -1;
  }
}

/** The same river edge seen from either side, as one key "c,r,dir" (from the lower tile index). */
export function edgeKey(map, t, d) {
  const j = neighbourCache(map)[t][d];
  const [tile, dir] = j >= 0 && j < t ? [j, opp(d)] : [t, d];
  return `${tile % map.width},${Math.floor(tile / map.width)},${dir}`;
}

/** Turn a river edge on or off on the map (both sides). Returns whether it is now on. */
export function toggleRiver(map, t, d) {
  const j = neighbourCache(map)[t][d];
  const on = (map.river[t] & (1 << d)) === 0;
  if (on) { map.river[t] |= 1 << d; if (j >= 0) map.river[j] |= 1 << opp(d); } else { map.river[t] &= ~(1 << d); if (j >= 0) map.river[j] &= ~(1 << opp(d)); }
  return on;
}

/** A fresh session from the committed overrides. */
export function startEdits(base = {}) {
  const set = (list) => new Set((list ?? []).map(([c, r, d]) => `${c},${r},${d}`));
  return {
    tiles: { ...(base.tiles ?? {}) },
    riverAdd: set(base.rivers?.add),
    riverRemove: set(base.rivers?.remove),
    regions: JSON.parse(JSON.stringify(base.regions ?? {})),
    markers: (base.markers ?? []).map((m) => ({ ...m })),
  };
}

/** Record a river edge turned on or off. */
export function noteRiver(edits, key, on) {
  if (on) { if (edits.riverRemove.has(key)) edits.riverRemove.delete(key); else edits.riverAdd.add(key); } else if (edits.riverAdd.has(key)) edits.riverAdd.delete(key); else edits.riverRemove.add(key);
}

/** The overrides file for a session (what the generator reads). */
export function overridesOf(edits) {
  const list = (set) => [...set].sort().map((k) => k.split(',').map(Number));
  return {
    version: 1,
    tiles: Object.fromEntries(Object.entries(edits.tiles).sort(([a], [b]) => (a < b ? -1 : 1))),
    rivers: { add: list(edits.riverAdd), remove: list(edits.riverRemove) },
    regions: edits.regions,
    markers: edits.markers,
  };
}

/**
 * The map as a preset again (for a test game on the edited map): the base preset with its
 * rows, legend, rivers, regions and starts rewritten from the map's arrays and the markers.
 */
export function presetFromMap(base, map, markers, regionNames = {}) {
  const legend = {};
  const byKey = new Map();
  const pool = [];
  for (let c = 33; c < 127; c += 1) if (c !== 34 && c !== 92) pool.push(String.fromCharCode(c));
  for (let c = 0xc0; c < 0x250; c += 1) pool.push(String.fromCharCode(c));
  const rows = [];
  for (let r = 0; r < map.height; r += 1) {
    let row = '';
    for (let c = 0; c < map.width; c += 1) {
      const v = tileValues(map, r * map.width + c);
      const cell = { terrain: v.t, ...(v.h ? { hills: true } : {}), ...(v.f ? { feature: v.f } : {}), ...(v.res ? { resource: v.res } : {}) };
      const k = JSON.stringify(cell);
      if (!byKey.has(k)) { byKey.set(k, pool[byKey.size]); legend[pool[byKey.size - 1]] = cell; }
      row += byKey.get(k);
    }
    rows.push(row);
  }
  // Rivers: every edge once.
  const seen = new Set();
  const edges = [];
  for (let t = 0; t < map.river.length; t += 1) {
    for (let d = 0; d < 6; d += 1) {
      if (!(map.river[t] & (1 << d))) continue;
      const k = edgeKey(map, t, d);
      if (seen.has(k)) continue;
      seen.add(k);
      edges.push([t, d]);
    }
  }
  const ids = [...new Set((map.region ?? []).filter((x) => x >= 0).map((x) => map.regionIds[x]))].sort();
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const of = Object.fromEntries(ids.map((id, k) => [id, letters[k]]));
  const rRows = [];
  for (let r = 0; r < map.height; r += 1) {
    let row = '';
    for (let c = 0; c < map.width; c += 1) { const x = map.region?.[r * map.width + c]; row += x >= 0 ? of[map.regionIds[x]] : '.'; }
    rRows.push(row);
  }
  return {
    ...base, legend, rows, rivers: edges.length ? [edges] : [],
    regions: { ids, legend: Object.fromEntries(ids.map((id) => [of[id], id])), rows: rRows, labels: Object.fromEntries(ids.filter((id) => map.regionLabels?.[id]).map((id) => [id, map.regionLabels[id]])) },
    starts: markers.filter((m) => m.kind === 'start').map((m) => ({ col: m.col, row: m.row, ...(m.civ ? { civ: m.civ } : {}) })),
    source: { ...(base.source ?? {}), regionNames: { ...(base.source?.regionNames ?? {}), ...regionNames } },
  };
}
