// Historical theatres H1: the map editor on the developer page (laptop browser).
//
// Opens a real-world map preset (rules/earth-maps) drawn by the game's own renderer, with brushes
// for terrain, hills, features, rivers (on hex edges), resources and regions, markers for true
// start locations and historical cities, region labels, the source coastline as an overlay, and
// undo. Edits become overrides (src/ui/mapEdits.js), exported as a file and as a text code for
// Claude Code to commit; the generator applies them on top of every regeneration. A test game
// starts straight from the editor on the edited map. Work in progress is kept in this browser.

import { buildPresetMap } from '../sim/index.js';
import { createMapView } from '../render/canvas.js';
import { attachMapInput } from './input.js';
import { createCodec, bytesToBase64, base64ToBytes } from '../save/codec.js';
import { MAP_CODE_PREFIX, tileValues, setTileValues, edgeKey, toggleRiver, startEdits, noteRiver, overridesOf, presetFromMap } from './mapEdits.js';

const TOOLS = [
  ['terrain', 'Terrain'], ['hills', 'Hills'], ['feature', 'Feature'], ['resource', 'Resource'], ['river', 'River edge'],
  ['region', 'Region'], ['label', 'Region label'], ['start', 'Start marker'], ['city', 'City marker'], ['site', 'Site marker'], ['erase', 'Remove marker'],
];

/**
 * Open the editor in host (the map area) with its panel in panelHost.
 * deps: { ruleset, presetId, loadJson(path) (may return null), storage, win }.
 */
export function openMapEditor(doc, host, panelHost, { ruleset, presetId, loadJson, storage, win }) {
  const basePreset = JSON.parse(JSON.stringify(ruleset.mapPresets[presetId]));
  const map = buildPresetMap(ruleset, presetId);
  const view = createMapView(host, { map, ruleset });
  const regionNames = { ...(basePreset.source?.regionNames ?? {}) };
  for (const id of map.regionIds ?? []) regionNames[id] ??= ruleset.text[`region.${id}.name`] ?? id;
  let edits = startEdits({});
  let coast = null;
  const undo = [];
  let tool = 'terrain';
  let painting = false;
  const draftKey = `atlas:mapEdits:${presetId}`;

  // ---- The overlay: coastline, regions, labels and markers over the map ----
  const overlay = doc.createElement('canvas');
  overlay.className = 'editor-overlay';
  host.append(overlay);
  const show = { coast: true, regions: true, markers: true };
  let lastCam = '';
  const palette = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsla(${h}, 70%, 50%, 0.16)`; };
  function frame() {
    if (view.destroyed) return;
    const cam = JSON.stringify(view.camera) + host.clientWidth + host.clientHeight;
    if (cam !== lastCam || overlay.dataset.dirty) { lastCam = cam; delete overlay.dataset.dirty; drawOverlay(); }
    win.requestAnimationFrame(frame);
  }
  function drawOverlay() {
    const dpr = win.devicePixelRatio || 1;
    const w = host.clientWidth;
    const h = host.clientHeight;
    overlay.width = Math.round(w * dpr);
    overlay.height = Math.round(h * dpr);
    overlay.style.width = `${w}px`;
    overlay.style.height = `${h}px`;
    const ctx = overlay.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const A = view.tileToScreen(0);
    const B = view.tileToScreen(1);
    const C = view.tileToScreen(2 * map.width);
    const unit = B.x - A.x;
    const toScreen = (x, y) => [A.x + x * unit, A.y + (y / 1.732) * (C.y - A.y)];
    const R = unit / Math.sqrt(3);
    if (show.regions && map.region) {
      for (let i = 0; i < map.region.length; i += 1) {
        if (map.region[i] < 0) continue;
        const p = view.tileToScreen(i);
        if (p.x < -unit || p.y < -unit || p.x > w + unit || p.y > h + unit) continue;
        ctx.fillStyle = palette(map.regionIds[map.region[i]]);
        ctx.beginPath();
        for (let k = 0; k < 6; k += 1) { const a = (Math.PI / 180) * (60 * k - 30); ctx[k ? 'lineTo' : 'moveTo'](p.x + R * Math.cos(a), p.y + R * Math.sin(a)); }
        ctx.closePath();
        ctx.fill();
      }
      ctx.font = `600 ${Math.max(11, Math.min(18, unit * 0.32))}px sans-serif`;
      ctx.textAlign = 'center';
      for (const id of map.regionIds ?? []) {
        const l = map.regionLabels?.[id];
        if (!l) continue;
        const p = view.tileToScreen(l.row * map.width + l.col);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
        ctx.strokeText(regionNames[id] ?? id, p.x, p.y);
        ctx.fillStyle = '#fff';
        ctx.fillText(regionNames[id] ?? id, p.x, p.y);
      }
    }
    if (show.coast && coast) {
      ctx.strokeStyle = 'rgba(255, 230, 80, 0.9)';
      ctx.lineWidth = 1.5;
      for (const line of coast.lines) {
        ctx.beginPath();
        line.forEach(([x, y], k) => { const [sx, sy] = toScreen(x, y); ctx[k ? 'lineTo' : 'moveTo'](sx, sy); });
        ctx.stroke();
      }
    }
    if (show.markers) {
      ctx.font = '600 12px sans-serif';
      ctx.textAlign = 'left';
      for (const m of edits.markers) {
        const p = view.tileToScreen(m.row * map.width + m.col);
        ctx.fillStyle = { start: '#e8c44a', site: '#5fc8e8', landing: '#b8321f' }[m.kind] ?? '#e05a3a';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (m.kind === 'start') ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); else ctx.rect(p.x - 6, p.y - 6, 12, 12);
        ctx.fill();
        ctx.stroke();
        // K11: sites (an oil rig, a reactor) and the landing marker of an invasion scenario.
        const label = m.kind === 'start' ? `Start: ${m.civ || 'any'}` : m.kind === 'site' ? `${m.name || name('sites', m.site)} (site)` : m.kind === 'landing' ? 'Landing' : `${m.name || 'City'}${m.owner ? ` (${m.owner})` : ''}`;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.lineWidth = 3;
        ctx.strokeText(label, p.x + 10, p.y + 4);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, p.x + 10, p.y + 4);
      }
    }
  }
  const redrawOverlay = () => { overlay.dataset.dirty = '1'; };

  // ---- The panel ----
  const options = (list, none = false) => [...(none ? [['', '(none)']] : []), ...list].map(([v, label]) => `<option value="${v}">${label}</option>`).join('');
  const name = (kind, id) => ruleset.text[ruleset[kind]?.[id]?.nameKey] ?? id;
  const regionOptions = () => options([...Object.keys(regionNames)].sort().map((id) => [id, regionNames[id]]), true);
  panelHost.innerHTML = `
    <h2>Map editor</h2>
    <p class="hint" data-field="ed-where">Hover a hex to see where it is.</p>
    <fieldset class="ed-tools"><legend>Tool</legend>${TOOLS.map(([id, label]) => `<label><input type="radio" name="ed-tool" value="${id}" ${id === 'terrain' ? 'checked' : ''}> ${label}</label>`).join('')}</fieldset>
    <label class="field">Terrain <select data-ed="terrain">${options(Object.keys(ruleset.terrain).map((id) => [id, name('terrain', id)]))}</select></label>
    <label class="field">Hills <select data-ed="hills"><option value="1">Hills</option><option value="0">Flat</option></select></label>
    <label class="field">Feature <select data-ed="feature">${options(Object.keys(ruleset.features).map((id) => [id, name('features', id)]), true)}</select></label>
    <label class="field">Resource <select data-ed="resource">${options(Object.keys(ruleset.resources).map((id) => [id, name('resources', id)]), true)}</select></label>
    <label class="field">Region <select data-ed="region">${regionOptions()}</select></label>
    <div class="dev-row"><input data-ed="new-region" type="text" placeholder="New region name" size="14"><button class="btn small" type="button" data-ed-action="add-region">Add region</button></div>
    <label class="field">Civ (start) <input data-ed="civ" type="text" size="12" placeholder="rome"></label>
    <label class="field">City name <input data-ed="city-name" type="text" size="12" placeholder="Carthago"></label>
    <label class="field">City owner <input data-ed="city-owner" type="text" size="10" placeholder="carthage"></label>
    <label class="field">City size <input data-ed="city-size" type="number" min="1" max="20" value="3"></label>
    ${Object.keys(ruleset.sites ?? {}).length ? `<label class="field">Site <select data-ed="site">${options(Object.keys(ruleset.sites).map((id) => [id, name('sites', id)]))}</select></label>` : ''}
    <label class="field">Brush <select data-ed="brush"><option value="0">1 hex</option><option value="1">7 hexes</option><option value="2">19 hexes</option></select></label>
    <label class="toggle"><input type="checkbox" data-ed="drag" checked> Drag paints (hold Space to pan)</label>
    <fieldset class="ed-show"><legend>Show</legend>
      <label><input type="checkbox" data-show="coast" checked> Real coastline</label>
      <label><input type="checkbox" data-show="regions" checked> Regions</label>
      <label><input type="checkbox" data-show="markers" checked> Markers</label>
    </fieldset>
    <div class="dev-row">
      <button class="btn small" type="button" data-ed-action="undo">Undo (Ctrl+Z)</button>
      <button class="btn small" type="button" data-ed-action="download">Download overrides</button>
      <button class="btn small" type="button" data-ed-action="code">Make text code</button>
    </div>
    <textarea data-ed="code" rows="4" placeholder="Your edits as a text code appear here; paste a code here and press Load to carry on from it."></textarea>
    <div class="dev-row">
      <button class="btn small" type="button" data-ed-action="copy">Copy code</button>
      <button class="btn small" type="button" data-ed-action="load">Load code</button>
      <button class="btn small primary" type="button" data-ed-action="play">Play a test game here</button>
    </div>
    <p class="hint" data-field="ed-status" aria-live="polite">Edits are kept in this browser until you export them. Send the text code to Claude Code to commit it.</p>`;
  const $ = (sel) => panelHost.querySelector(sel);
  const status = (msg) => { $('[data-field="ed-status"]').textContent = msg; };
  for (const r of panelHost.querySelectorAll('[name="ed-tool"]')) r.addEventListener('change', () => { tool = r.value; });
  for (const c of panelHost.querySelectorAll('[data-show]')) c.addEventListener('change', () => { show[c.dataset.show] = c.checked; redrawOverlay(); });

  // ---- Editing ----
  const keyOf = (i) => `${i % map.width},${Math.floor(i / map.width)}`;
  const within = (centre, radius) => {
    const out = [centre];
    let ring = [centre];
    const seen = new Set(out);
    for (let k = 0; k < radius; k += 1) {
      const next = [];
      for (const t of ring) for (const j of neighbours(t)) if (j >= 0 && !seen.has(j)) { seen.add(j); next.push(j); }
      out.push(...next);
      ring = next;
    }
    return out;
  };
  const nbsCache = new Map();
  function neighbours(t) {
    if (!nbsCache.has(t)) {
      const r = Math.floor(t / map.width);
      const c = t - r * map.width;
      const q = c - Math.floor(r / 2);
      nbsCache.set(t, [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([dq, dr]) => { const rr = r + dr; const cc = q + dq + Math.floor(rr / 2); return rr < 0 || rr >= map.height || cc < 0 || cc >= map.width ? -1 : rr * map.width + cc; }));
    }
    return nbsCache.get(t);
  }
  let stroke = null; // the changes of one click or drag, undone together
  function paintTile(i) {
    const before = tileValues(map, i);
    const v = {};
    if (tool === 'terrain') v.t = $('[data-ed="terrain"]').value;
    if (tool === 'hills') v.h = Number($('[data-ed="hills"]').value);
    if (tool === 'feature') v.f = $('[data-ed="feature"]').value || null;
    if (tool === 'resource') v.res = $('[data-ed="resource"]').value || null;
    if (tool === 'region') v.reg = $('[data-ed="region"]').value || null;
    if (Object.entries(v).every(([k, x]) => before[k] === x)) return;
    const prevOverride = edits.tiles[keyOf(i)];
    setTileValues(map, i, v);
    edits.tiles[keyOf(i)] = { ...(prevOverride ?? {}), ...v };
    stroke.push({ kind: 'tile', i, before, prevOverride });
    view.updateTiles([i, ...neighbours(i).filter((j) => j >= 0)]);
    if (tool === 'region') redrawOverlay();
  }
  function edgeAt(sx, sy) {
    const t = view.tileAt(sx, sy);
    if (t < 0) return null;
    const p = view.tileToScreen(t);
    const angle = (Math.atan2(sy - p.y, sx - p.x) * 180) / Math.PI;
    return { t, d: (((Math.round(-angle / 60)) % 6) + 6) % 6 };
  }
  function applyAt(sx, sy, first) {
    if (!loaded) { status('Still loading the map\'s overrides...'); return; }
    if (tool === 'river') {
      if (!first) return;
      const e = edgeAt(sx, sy);
      if (!e) return;
      const on = toggleRiver(map, e.t, e.d);
      const key = edgeKey(map, e.t, e.d);
      noteRiver(edits, key, on);
      stroke.push({ kind: 'river', t: e.t, d: e.d, key, on });
      view.updateTiles([e.t, ...neighbours(e.t).filter((j) => j >= 0)]);
      return;
    }
    const t = view.tileAt(sx, sy);
    if (t < 0) return;
    const col = t % map.width;
    const row = Math.floor(t / map.width);
    if (['start', 'city', 'site', 'erase', 'label'].includes(tool)) {
      if (!first) return;
      if ((tool === 'start' || tool === 'city' || tool === 'site') && ruleset.terrain[tileValues(map, t).t]?.water) { status('Start, city and site markers go on land (an offshore rig needs a hex of land painted first).'); return; }
      const before = { markers: edits.markers.map((m) => ({ ...m })), labels: { ...(map.regionLabels ?? {}) }, regions: JSON.parse(JSON.stringify(edits.regions)) };
      if (tool === 'start') edits.markers.push({ kind: 'start', col, row, ...($('[data-ed="civ"]').value.trim() ? { civ: $('[data-ed="civ"]').value.trim() } : {}) });
      if (tool === 'city') edits.markers.push({ kind: 'city', col, row, name: $('[data-ed="city-name"]').value.trim() || 'City', ...($('[data-ed="city-owner"]').value.trim() ? { owner: $('[data-ed="city-owner"]').value.trim() } : {}), size: Number($('[data-ed="city-size"]').value) || 3 });
      if (tool === 'site') edits.markers.push({ kind: 'site', col, row, site: $('[data-ed="site"]')?.value ?? '', name: $('[data-ed="city-name"]').value.trim() || undefined });
      if (tool === 'erase') edits.markers = edits.markers.filter((m) => m.col !== col || m.row !== row);
      if (tool === 'label') {
        const id = $('[data-ed="region"]').value;
        if (!id) { status('Choose a region first, then click where its name goes.'); return; }
        map.regionLabels = { ...(map.regionLabels ?? {}), [id]: { col, row } };
        edits.regions[id] = { ...(edits.regions[id] ?? {}), label: [col, row] };
      }
      stroke.push({ kind: 'markers', before });
      redrawOverlay();
      return;
    }
    for (const i of within(t, Number($('[data-ed="brush"]').value))) paintTile(i);
  }
  function endStroke() {
    if (stroke?.length) { undo.push(stroke); saveDraft(); }
    stroke = null;
    painting = false;
  }
  function undoLast() {
    const last = undo.pop();
    if (!last) { status('Nothing to undo.'); return; }
    for (const ch of last.slice().reverse()) {
      if (ch.kind === 'tile') {
        setTileValues(map, ch.i, ch.before);
        if (ch.prevOverride) edits.tiles[keyOf(ch.i)] = ch.prevOverride; else delete edits.tiles[keyOf(ch.i)];
        view.updateTiles([ch.i, ...neighbours(ch.i).filter((j) => j >= 0)]);
      } else if (ch.kind === 'river') {
        toggleRiver(map, ch.t, ch.d);
        noteRiver(edits, ch.key, !ch.on);
        view.updateTiles([ch.t, ...neighbours(ch.t).filter((j) => j >= 0)]);
      } else if (ch.kind === 'markers') {
        edits.markers = ch.before.markers;
        map.regionLabels = ch.before.labels;
        edits.regions = ch.before.regions;
      }
    }
    redrawOverlay();
    saveDraft();
    status('Undone.');
  }

  // Painting takes the press before the map's own panning sees it (Space held: pan instead).
  let spaceHeld = false;
  const local = (e) => { const r = view.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  view.canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || spaceHeld || !$('[data-ed="drag"]').checked) return;
    e.stopImmediatePropagation();
    painting = true;
    stroke = [];
    applyAt(...local(e), true);
  }, { capture: true });
  view.canvas.addEventListener('pointermove', (e) => {
    const t = view.tileAt(...local(e));
    if (t >= 0) where(t);
    if (!painting) return;
    e.stopImmediatePropagation();
    applyAt(...local(e), false);
  }, { capture: true });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) view.canvas.addEventListener(ev, (e) => { if (painting) { e.stopImmediatePropagation(); endStroke(); } }, { capture: true });
  attachMapInput(view, { keyTarget: doc, onTap: (sx, sy) => { stroke = []; applyAt(sx, sy, true); endStroke(); } });
  const onKey = (e) => {
    if (e.code === 'Space' && e.target === doc.body) { spaceHeld = e.type === 'keydown'; e.preventDefault(); }
    if (e.type === 'keydown' && (e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undoLast(); }
  };
  doc.addEventListener('keydown', onKey);
  doc.addEventListener('keyup', onKey);

  // Where the pointer is: column and row, latitude and longitude, terrain and region.
  const src = basePreset.source ?? {};
  function where(t) {
    const col = t % map.width;
    const row = Math.floor(t / map.width);
    let place = '';
    if (src.kmPerHex && src.box) {
      const dLon = src.kmPerHex / (111.32 * Math.cos(((src.lat0 ?? 40) * Math.PI) / 180));
      const dLat = (0.866 * src.kmPerHex) / 110.57;
      const lon = src.box.west + (col + (row & 1 ? 0.5 : 0) + 0.5) * dLon;
      const lat = src.box.north - (row + 0.5) * dLat;
      place = `, ${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
    }
    const v = tileValues(map, t);
    $('[data-field="ed-where"]').textContent = `Column ${col}, row ${row}${place}: ${name('terrain', v.t)}${v.h ? ', hills' : ''}${v.f ? `, ${name('features', v.f)}` : ''}${v.res ? `, ${name('resources', v.res)}` : ''}${v.reg ? ` (${regionNames[v.reg] ?? v.reg})` : ''}`;
  }

  // ---- Saving, exporting, loading, playing ----
  function saveDraft() {
    try { storage.setItem(draftKey, JSON.stringify(overridesOf(edits))); } catch { /* a nicety */ }
  }
  function applyOverrides(o) {
    for (const [k, v] of Object.entries(o.tiles ?? {})) {
      const [c, r] = k.split(',').map(Number);
      const i = r * map.width + c;
      if (i >= 0 && i < map.terrain.length) { setTileValues(map, i, v); edits.tiles[k] = { ...v }; }
    }
    for (const [c, r, d] of o.rivers?.add ?? []) {
      const t = r * map.width + c;
      if (!(map.river[t] & (1 << d))) toggleRiver(map, t, d);
      noteRiver(edits, edgeKey(map, t, d), true);
    }
    for (const [c, r, d] of o.rivers?.remove ?? []) {
      const t = r * map.width + c;
      if (map.river[t] & (1 << d)) toggleRiver(map, t, d);
      noteRiver(edits, edgeKey(map, t, d), false);
    }
    for (const [id, def] of Object.entries(o.regions ?? {})) {
      if (def.name) regionNames[id] = def.name;
      if (def.label) map.regionLabels = { ...(map.regionLabels ?? {}), [id]: { col: def.label[0], row: def.label[1] } };
    }
    edits.regions = { ...edits.regions, ...JSON.parse(JSON.stringify(o.regions ?? {})) };
    if (o.markers) edits.markers = o.markers.map((m) => ({ ...m }));
    view.updateTiles(map.terrain.map((_, i) => i));
    $('[data-ed="region"]').innerHTML = regionOptions();
    redrawOverlay();
  }
  async function makeCode() {
    const codec = createCodec();
    return MAP_CODE_PREFIX + bytesToBase64(await codec.pack({ map: presetId, overrides: overridesOf(edits) }));
  }
  const actions = {
    undo: undoLast,
    download() {
      const blob = new win.Blob([`${JSON.stringify(overridesOf(edits), null, 1)}\n`], { type: 'application/json' });
      const a = doc.createElement('a');
      a.href = win.URL.createObjectURL(blob);
      a.download = `${presetId}.overrides.json`;
      a.click();
      status(`Downloaded ${presetId}.overrides.json. It replaces maps/earth/${presetId}.overrides.json.`);
    },
    async code() { $('[data-ed="code"]').value = await makeCode(); status('Text code made: copy it and send it to Claude Code to commit.'); },
    async copy() {
      if (!$('[data-ed="code"]').value) $('[data-ed="code"]').value = await makeCode();
      try { await win.navigator.clipboard.writeText($('[data-ed="code"]').value); status('Copied.'); } catch { $('[data-ed="code"]').select(); status('Select all and copy the code by hand.'); }
    },
    async load() {
      const text = $('[data-ed="code"]').value.trim();
      if (!text.startsWith(MAP_CODE_PREFIX)) { status('That is not a map code (it should start with ATLASMAP1:).'); return; }
      try {
        const value = await createCodec().unpack(base64ToBytes(text.slice(MAP_CODE_PREFIX.length)));
        if (value.map !== presetId) { status(`That code is for ${value.map}, not this map.`); return; }
        applyOverrides(value.overrides);
        undo.length = 0;
        saveDraft();
        status('Loaded.');
      } catch { status('That code could not be read.'); }
    },
    'add-region'() {
      const label = $('[data-ed="new-region"]').value.trim();
      if (!label) return;
      const id = label.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `region_${Object.keys(regionNames).length}`;
      regionNames[id] = label;
      edits.regions[id] = { ...(edits.regions[id] ?? {}), name: label };
      $('[data-ed="region"]').innerHTML = regionOptions();
      $('[data-ed="region"]').value = id;
      $('[data-ed="new-region"]').value = '';
      saveDraft();
      status(`Region ${label} added: paint it with the Region tool, then place its label.`);
    },
    play() {
      const names = Object.fromEntries(Object.entries(edits.regions).filter(([, d]) => d.name).map(([id, d]) => [id, d.name]));
      const preset = presetFromMap(basePreset, map, edits.markers, names);
      try { storage.setItem('atlas:testmap', JSON.stringify({ preset })); } catch { status('This browser would not store the map for the test game.'); return; }
      win.open('./?testmap=1', '_blank');
      status('A test game opened in a new tab.');
    },
  };
  for (const b of panelHost.querySelectorAll('[data-ed-action]')) b.addEventListener('click', () => actions[b.dataset.edAction]());

  // Start: the committed overrides first (so an export keeps them), then this browser's draft.
  let loaded = false;
  const ready = (async () => {
    const committed = await loadJson(`maps/earth/${presetId}.overrides.json`);
    edits = startEdits(committed ?? {});
    coast = await loadJson(`maps/earth/${presetId}.coast.json`);
    let draft = null;
    try { draft = JSON.parse(storage.getItem(draftKey) ?? 'null'); } catch { draft = null; }
    if (draft) { applyOverrides(draft); status('Your unexported edits from last time are back. Edits are kept in this browser until you export them.'); }
    loaded = true;
    redrawOverlay();
  })();
  view.centreOnTile(Math.floor(map.height / 2) * map.width + Math.floor(map.width / 2));
  win.requestAnimationFrame(frame);
  return {
    view,
    map,
    ready,
    get edits() { return edits; },
    overrides: () => overridesOf(edits),
    destroy() { view.destroy(); overlay.remove(); doc.removeEventListener('keydown', onKey); doc.removeEventListener('keyup', onKey); panelHost.innerHTML = ''; },
  };
}
