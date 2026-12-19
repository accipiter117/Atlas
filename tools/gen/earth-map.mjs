#!/usr/bin/env node
// Historical theatres H1: real-world maps from Natural Earth.
//
//   node tools/gen/earth-map.mjs [--map mediterranean]
//   node tools/gen/earth-map.mjs --map kw_helghan   (K11: an invented world from its recipe)
//
// 1. Fetches Natural Earth's physical GeoJSON layers (land, lakes, rivers, geography regions;
//    10m and 50m) from its GitHub repository with a sparse checkout into .cache/ne (git-ignored,
//    never committed), once.
// 2. Builds the map with tools/gen/earth/build.mjs from tools/gen/earth/<map>.json, applying
//    Matthew's editor overrides from maps/earth/<id>.overrides.json on top.
// 3. Writes the preset to rules/earth-maps/mapPresets.json (with its names in
//    rules/earth-maps/text/en-GB.json) and the source coastline for the editor's overlay to
//    maps/earth/<id>.coast.json.
//
// Natural Earth is public domain (https://www.naturalearthdata.com); credited in CREDITS.md.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEarthMap } from './earth/build.mjs';
import { buildPlanetMap } from './earth/planet.mjs';
import { readRules } from '../lib-mods.mjs';
import { loadRuleset } from '../../src/data/loader.js';
import { ENGINE_VERSION } from '../../src/sim/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = join(ROOT, '.cache', 'ne');
const REPO = 'https://github.com/nvkelso/natural-earth-vector.git';
export const LAYERS = ['10m_land', '50m_land', '10m_lakes', '50m_lakes', '10m_rivers_lake_centerlines', '50m_rivers_lake_centerlines', '10m_geography_regions_polys'];

/** Fetch the layers into the cache (a sparse, blob-filtered clone: only these files download). */
export function fetchNaturalEarth() {
  if (LAYERS.every((l) => existsSync(join(CACHE, 'geojson', `ne_${l}.geojson`)))) return;
  mkdirSync(dirname(CACHE), { recursive: true });
  if (!existsSync(join(CACHE, '.git'))) execFileSync('git', ['clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', REPO, CACHE], { stdio: 'inherit' });
  execFileSync('git', ['-C', CACHE, 'sparse-checkout', 'set', '--no-cone', ...LAYERS.map((l) => `/geojson/ne_${l}.geojson`)], { stdio: 'inherit' });
}

const layer = (name) => JSON.parse(readFileSync(join(CACHE, 'geojson', `ne_${name}.geojson`), 'utf8'));

async function main() {
  const args = process.argv.slice(2);
  const which = args[args.indexOf('--map') + 1] && args.includes('--map') ? args[args.indexOf('--map') + 1] : 'mediterranean';
  const config = JSON.parse(readFileSync(join(ROOT, 'tools', 'gen', 'earth', `${which}.json`), 'utf8'));
  // K11: an invented world (a planet, moon, asteroid belt or station) needs no Natural Earth.
  if (config.recipe) { planetMain(config); return; }
  fetchNaturalEarth();
  const geo = { land: layer('10m_land'), lakes: layer('50m_lakes'), rivers: layer('10m_rivers_lake_centerlines'), regions: layer('10m_geography_regions_polys') };
  const overridesFile = join(ROOT, 'maps', 'earth', `${config.id}.overrides.json`);
  const overrides = existsSync(overridesFile) ? JSON.parse(readFileSync(overridesFile, 'utf8')) : {};
  const { available } = await readRules(ROOT);
  const { ruleset } = loadRuleset({ available, selection: ['base-ancient'], engineVersion: ENGINE_VERSION });
  const t0 = Date.now();
  const { preset, overlay, straits } = buildEarthMap(geo, config, overrides, ruleset);

  // The mod: every earth map's preset, kept in one file (other maps' entries stay).
  const dir = join(ROOT, 'rules', 'earth-maps');
  mkdirSync(join(dir, 'text'), { recursive: true });
  const presetsFile = join(dir, 'mapPresets.json');
  const old = existsSync(presetsFile) ? JSON.parse(readFileSync(presetsFile, 'utf8')).entries.filter((e) => e.id !== preset.id) : [];
  const entries = [...old, preset].sort((a, b) => (a.id < b.id ? -1 : 1));
  writeFileSync(presetsFile, `{\n  "contentType": "mapPresets",\n  "entries": [\n${entries.map((e) => `    ${JSON.stringify(e)}`).join(',\n')}\n  ]\n}\n`);
  const textFile = join(dir, 'text', 'en-GB.json');
  const text = existsSync(textFile) ? JSON.parse(readFileSync(textFile, 'utf8')) : { contentType: 'text', strings: {} };
  text.strings[preset.nameKey] = config.name;
  text.strings[preset.descriptionKey] = config.text;
  for (const [id, name] of Object.entries(preset.source.regionNames)) text.strings[`region.${id}.name`] = name;
  for (const a of config.areas ?? []) text.strings[`area.${a.id}.name`] = a.name;
  text.strings = Object.fromEntries(Object.entries(text.strings).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(textFile, `${JSON.stringify(text, null, 2)}\n`);
  writeFileSync(join(ROOT, 'maps', 'earth', `${config.id}.coast.json`), `${JSON.stringify(overlay)}\n`);
  const land = preset.rows.join('').split('').filter((ch) => !['ocean', 'coast', 'lake'].includes(preset.legend[ch].terrain)).length;
  console.log(`${config.id}: ${config.size.width}x${config.size.height}, land ${Math.round((100 * land) / (config.size.width * config.size.height))}%, ${preset.rivers.length} rivers, ${preset.regions.ids.length} regions, straits ${straits.map((s) => s.name).join(', ')}, ${Date.now() - t0} ms`);
}

/**
 * K11: build an invented world from its recipe with Matthew's overrides on top, and write the map
 * to maps/planets/<id>.json, where the mod's own generator (tools/gen/killzone-war.py) picks it
 * up and adds the bases, armies, sites and front. `--map all-planets` builds every recipe config.
 */
function planetMain(config) {
  const overridesFile = join(ROOT, 'maps', 'earth', `${config.id}.overrides.json`);
  const overrides = existsSync(overridesFile) ? JSON.parse(readFileSync(overridesFile, 'utf8')) : {};
  const { preset } = buildPlanetMap(config, overrides);
  mkdirSync(join(ROOT, 'maps', 'planets'), { recursive: true });
  writeFileSync(join(ROOT, 'maps', 'planets', `${config.id}.json`), `${JSON.stringify({ name: config.name, text: config.text, preset })}\n`);
  const counts = {};
  for (const row of preset.rows) for (const ch of row) { const t = preset.legend[ch].terrain; counts[t] = (counts[t] ?? 0) + 1; }
  console.log(`${config.id}: ${config.size.width}x${config.size.height} ${config.recipe}, ${preset.regions.ids.length} regions, ${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(', ')}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(e); process.exit(1); });
