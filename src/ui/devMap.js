// The developer map viewer: pick a seed, map type and size, regenerate, and
// see the start positions. Shows the map's fingerprint so "same seed, same
// map" can be checked by eye, and how long generation and drawing took.

import { loadRuleset } from '../data/loader.js';
import { generateMap, ENGINE_VERSION } from '../sim/index.js';
import { hashValue } from '../core/hash.js';
import { createMapView } from '../render/canvas.js';
import { attachMapInput } from './input.js';
import { startDevTools } from './devTools.js';
import { openMapEditor } from './mapEditor.js';

export async function startMapViewer(doc, { loadModSources, loadJson = async () => null }) {
  const $ = (sel) => doc.querySelector(sel);
  const { available } = await loadModSources();
  const { ruleset, ok } = loadRuleset({ available, selection: ['base-ancient'], engineVersion: ENGINE_VERSION });
  if (!ok) { $('[data-field="info"]').textContent = 'base-ancient did not load.'; return; }
  // H1: real-world maps (rules/earth-maps) open in the map editor.
  const earth = available['earth-maps'] ? loadRuleset({ available, selection: ['base-ancient', 'earth-maps'], engineVersion: ENGINE_VERSION }) : null;
  const earthMaps = Object.values(earth?.ruleset?.mapPresets ?? {}).filter((p) => p.kind === 'world');
  for (const p of earthMaps) $('#map-source').append(new Option(`${earth.ruleset.text[p.nameKey] ?? p.id} (editor)`, p.id));
  // K11: the Extrasolar War's invented worlds (built by the planet recipes) open in the editor too;
  // their edits are the same overrides files (maps/earth/kw_*.overrides.json).
  const war = available['killzone-war'] ? loadRuleset({ available, selection: ['base-ancient', 'killzone-war'], engineVersion: ENGINE_VERSION }) : null;
  const warMaps = Object.values(war?.ruleset?.worlds ?? {}).map((w) => w.map?.preset).filter(Boolean);
  for (const id of warMaps) $('#map-source').append(new Option(`${war.ruleset.text[war.ruleset.mapPresets[id]?.nameKey] ?? id} (Killzone, editor)`, id));
  let editor = null;
  function openEditor(id) {
    const rs = warMaps.includes(id) ? war.ruleset : earth.ruleset;
    view?.destroy();
    view = null;
    editor?.destroy();
    $('#editor-panel').hidden = false;
    doc.body.classList.add('editing');
    editor = openMapEditor(doc, $('#map-host'), $('#editor-panel'), { ruleset: rs, presetId: id, loadJson, storage: doc.defaultView.localStorage, win: doc.defaultView });
    const m = editor.map;
    $('[data-field="hash"]').textContent = hashValue({ terrain: m.terrain, hills: m.hills, river: m.river });
    $('[data-field="info"]').textContent = `${m.width}x${m.height}, ${m.rivers.length} rivers, ${(m.regionIds ?? []).length} regions (${warMaps.includes(id) ? 'Killzone world' : 'real-world map'}: ${id})`;
    doc.defaultView.__atlasDev = { map: m, view: editor.view, ruleset: rs, editor };
  }
  $('#map-source').addEventListener('change', (e) => {
    if (e.target.value) { openEditor(e.target.value); return; }
    editor?.destroy();
    editor = null;
    $('#editor-panel').hidden = true;
    doc.body.classList.remove('editing');
    regenerate();
  });
  startDevTools(doc, ruleset);

  const typeSel = $('#map-type');
  const sizeSel = $('#map-size');
  typeSel.replaceChildren(...Object.values(ruleset.mapTypes).map((t) => new Option(ruleset.text[t.nameKey] ?? t.id, t.id, t.default, t.default)));
  sizeSel.replaceChildren(...Object.values(ruleset.mapSizes).map((s) => new Option(`${ruleset.text[s.nameKey] ?? s.id} (${s.width}x${s.height})`, s.id, s.default, s.default)));

  const params = new URLSearchParams(doc.defaultView.location.search);
  if (params.get('seed')) $('#map-seed').value = params.get('seed');
  if (params.get('type')) typeSel.value = params.get('type');
  if (params.get('size')) sizeSel.value = params.get('size');

  let view = null;
  function regenerate() {
    if (editor) return;
    const seed = Number.parseInt($('#map-seed').value, 10) || 0;
    const t0 = doc.defaultView.performance.now();
    const map = generateMap(ruleset, { seed, type: typeSel.value, size: sizeSel.value });
    const genMs = doc.defaultView.performance.now() - t0;
    view?.destroy();
    view = createMapView($('#map-host'), { map, ruleset });
    attachMapInput(view);
    view.setGrid($('#show-grid').checked);
    view.setMarkers($('#show-starts').checked ? map.starts : []);
    const n = map.width * map.height;
    const land = map.terrain.filter((t) => !ruleset.terrain[map.terrainIds[t]].water).length;
    $('[data-field="hash"]').textContent = hashValue(map);
    $('[data-field="info"]').textContent = `${map.width}x${map.height}, land ${Math.round((land / n) * 100)}%, ${map.rivers.length} rivers, ${map.starts.length} starts, generated in ${Math.round(genMs)} ms`;
    doc.defaultView.__atlasDev = { map, view, ruleset };
  }

  $('#regenerate').addEventListener('click', regenerate);
  $('#random-seed').addEventListener('click', () => {
    const buf = new Uint32Array(1);
    doc.defaultView.crypto.getRandomValues(buf);
    $('#map-seed').value = String(buf[0] % 1_000_000_000);
    regenerate();
  });
  typeSel.addEventListener('change', regenerate);
  sizeSel.addEventListener('change', regenerate);
  $('#map-seed').addEventListener('keydown', (e) => { if (e.key === 'Enter') regenerate(); });
  $('#show-grid').addEventListener('change', (e) => view?.setGrid(e.target.checked));
  $('#show-starts').addEventListener('change', (e) => view?.setMarkers(e.target.checked ? doc.defaultView.__atlasDev.map.starts : []));
  if (params.get('map') && (earthMaps.some((p) => p.id === params.get('map')) || warMaps.includes(params.get('map')))) { $('#map-source').value = params.get('map'); openEditor(params.get('map')); } else regenerate();
}
