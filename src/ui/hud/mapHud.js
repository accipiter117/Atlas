// The parts of the HUD that work with the map (graphics overhaul G2,
// docs/OVERHAUL.md section 3): the minimap, the yield-icon and hex-grid
// toggles, the hex hover tooltip, the camera's clear area (so panels never
// hide the selected unit) and the Help sheet. Everything the game screen
// shares comes in through `g` (see src/ui/game.js).

import { tileYields, UNEXPLORED, VISIBLE, improvementProblem, districtAdjacency, districtProblem, bestDistrictTile, appealAt, appealBand, districtPoints } from '../../sim/index.js';
import { adjacencyLines } from './districtText.js';
import { createMinimap } from '../../render/minimap.js';
import { districtColour as districtColourOf } from '../../render/layers/overlays.js';
import { showTooltipAt, hideTooltip, tooltipDelay } from './tooltip.js';
import { unitIconName } from './icons.js';
import { el, knownWorld, fmt } from './shared.js';
import { helpBody } from '../helpContent.js';

const YIELDS = ['food', 'production', 'gold', 'science', 'culture', 'faith'];
const RESOURCE_ICONS = new Set(['wheat', 'rice', 'cattle', 'deer', 'fish', 'crabs', 'whales', 'pearls', 'stone', 'wine', 'silk', 'incense', 'horses', 'iron', 'nitre', 'sheep', 'copper', 'bananas', 'turtles', 'olives', 'marble', 'salt', 'silver', 'dyes', 'furs', 'ivory', 'spices', 'jade', 'tea', 'cotton', 'sugar', 'truffles', 'papyrus', 'amber', 'murex', 'seals', 'squid', 'salmon', 'mussels', 'coral', 'sponges', 'caviar', 'gold_ore', 'cheese', 'camels', 'honey', 'citrus', 'dates', 'saffron', 'bamboo', 'cherry']);
export function createMapHud(g) {
  let yieldIcons = false;
  let grid = false;
  let hoverTile = null;
  let hoverTimer = null;

  // ---- Minimap ----
  const minimap = createMinimap(g.$('[data-field="minimap"]'), {
    map: g.v.map, ruleset: g.ruleset, colours: g.colours,
    onJump: (wx, wy) => g.mapView.centreOnWorld(wx, wy),
  });
  g.mapView.onView = (cam, vp) => minimap.setView(cam, vp);

  function refreshMinimap() {
    minimap.setWorld({ map: g.v.map, fog: g.v.fog, cities: g.v.cities });
  }

  // ---- The clear area: what the floating panels leave of the map ----
  function updateInsets() {
    const host = g.$('#game-map').getBoundingClientRect();
    if (!host.width) return;
    const rect = (sel) => { const n = g.root.querySelector(sel); if (!n || n.hidden || n.offsetParent === null) return null; const r = n.getBoundingClientRect(); return r.width ? r : null; };
    const bar = rect('.game-bar');
    const progress = rect('.hud-progress');
    const notes = rect('.attention:not(.empty)');
    const panel = rect('.unit-panel');
    const endturn = rect('.hud-endturn');
    const mini = rect('.hud-minimap');
    const cityOpen = g.root.classList.contains('city-open');
    const tops = [bar, cityOpen ? null : progress].filter(Boolean).map((r) => r.bottom - host.top);
    const bottoms = [cityOpen ? null : panel, endturn, mini].filter(Boolean).map((r) => host.bottom - r.top);
    // G9: city name plates stay out from under the selection panel when the camera jumps.
    g.mapView.setPlateGuard?.(!cityOpen && panel ? { left: panel.left - host.left, right: panel.right - host.left, top: panel.top - host.top, bottom: panel.bottom - host.top } : null);
    g.mapView.setInsets({
      top: Math.max(0, ...tops),
      bottom: Math.max(0, ...bottoms),
      left: cityOpen && panel ? panel.right - host.left : 0,
      right: notes ? host.right - notes.left : 0,
    });
  }

  // D2: on your own unimproved water, what the tile would give once a water improvement is built
  // (the best one), marked so the overlay draws it as a preview.
  function improvedPreview(world, tile) {
    const map = world.map;
    const terrain = g.ruleset.terrain[map.terrainIds[map.terrain[tile]]];
    if (!terrain?.water || !map.improvement || map.improvement[tile] >= 0) return null;
    let best = null;
    for (const [id, imp] of Object.entries(g.ruleset.improvements ?? {})) {
      if (!imp.water || improvementProblem(world, g.ruleset, g.human, id, tile)) continue;
      map.improvement[tile] = map.improvementIds.indexOf(id);
      const y = tileYields(world, g.ruleset, tile);
      map.improvement[tile] = -1;
      const sum = Object.values(y).reduce((a, b) => a + b, 0);
      if (!best || sum > best.sum) best = { y, sum };
    }
    return best ? { ...best.y, improved: true } : null;
  }

  // ---- Toggles under the end-turn button ----
  function toggleYields(on = !yieldIcons) {
    yieldIcons = on;
    const world = () => knownWorld(g.v);
    g.mapView.setYieldOverlay(on ? (tile) => improvedPreview(world(), tile) ?? tileYields(world(), g.ruleset, tile) : null);
    g.$('[data-action="yield-icons"]').setAttribute('aria-pressed', String(on));
  }
  function toggleGrid(on = !grid) {
    grid = on;
    g.mapView.setGrid(on);
    g.$('[data-action="grid"]').setAttribute('aria-pressed', String(on));
  }
  // ---- D6 lenses: Districts (the best spot in each city for each district it can place now)
  // and Appeal (every tile of your land by how pleasant it is). One lens at a time.
  const APPEAL_COLOURS = { breathtaking: '#3f9a5a', charming: '#8cc06a', average: '#d8d2a0', uninviting: '#d08a4a', disgusting: '#b0402e' };
  let lens = null;
  function lensTiles(kind) {
    const world = knownWorld(g.v);
    const mine = g.v.cities.filter((c) => c.faction === g.human);
    const out = [];
    if (kind === 'districts') {
      for (const c of mine) {
        for (const [id, def] of Object.entries(g.ruleset.districts ?? {})) {
          if (districtProblem(world, g.ruleset, c, id)) continue;
          const t = bestDistrictTile(world, g.ruleset, c, id);
          if (t < 0) continue;
          const total = Object.values(districtAdjacency(world, g.ruleset, c, id, t).total).reduce((a, b) => a + b, 0);
          const short = name(def.nameKey, id).split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
          out.push({ tile: t, colour: districtColourOf(id, def), label: total ? `${short} +${total}` : short });
        }
      }
    } else if (kind === 'appeal' && g.ruleset.tuning?.appeal) {
      for (let t = 0; t < (world.owner?.length ?? 0); t += 1) {
        const owner = world.owner[t];
        if (owner === null || owner === undefined || !mine.some((c) => c.id === owner)) continue;
        out.push({ tile: t, colour: APPEAL_COLOURS[appealBand(g.ruleset, appealAt(world, g.ruleset, t))] ?? '#888' });
      }
    }
    return out;
  }
  function setLens(kind) {
    lens = lens === kind ? null : kind;
    g.mapView.setLensTiles(lens ? lensTiles(lens) : null);
    g.$('[data-action="lens-districts"]')?.setAttribute('aria-pressed', String(lens === 'districts'));
    g.$('[data-action="lens-appeal"]')?.setAttribute('aria-pressed', String(lens === 'appeal'));
  }
  /** Redraw the lens after a turn or a change (the game screen calls this on refresh). */
  function refreshLens() { if (lens) g.mapView.setLensTiles(lensTiles(lens)); }
  const lensButton = (kind) => g.$(`[data-action="lens-${kind}"]`);
  if (lensButton('districts')) lensButton('districts').onclick = () => setLens('districts');
  if (lensButton('appeal')) {
    lensButton('appeal').onclick = () => setLens('appeal');
    lensButton('appeal').hidden = !g.ruleset.tuning?.appeal;
  }
  if (lensButton('districts')) lensButton('districts').hidden = !Object.keys(g.ruleset.districts ?? {}).length;
  g.$('[data-action="yield-icons"]').onclick = () => toggleYields();
  g.$('[data-action="grid"]').onclick = () => toggleGrid();
  g.$('[data-action="lens"]').onclick = () => g.toggleLens();

  // ---- Hex tooltips ----
  const name = (key, fallback) => g.ruleset.text[key] ?? fallback;

  /** What the tooltip says about a hex, from what you know of it (null when unexplored). */
  function hexContent(tile) {
    const v = g.v;
    if (tile < 0 || v.fog[tile] === UNEXPLORED) return null;
    const map = v.map;
    const terrainId = map.terrainIds[map.terrain[tile]];
    const terrain = g.ruleset.terrain[terrainId];
    const lines = [];
    const featureId = map.feature[tile] >= 0 ? map.featureIds[map.feature[tile]] : null;
    const resourceId = map.resource[tile] >= 0 ? map.resourceIds[map.resource[tile]] : null;
    const improvementId = map.improvement && map.improvement[tile] >= 0 ? map.improvementIds[map.improvement[tile]] : null;
    // December 2026: the region (Civ VI's continent) and, on real-world maps, the province.
    const areaId = map.area?.[tile] >= 0 ? map.areaIds[map.area[tile]] : null;
    const provinceId = map.region?.[tile] >= 0 ? map.regionIds[map.region[tile]] : null;
    if (areaId) {
      const area = name(`area.${areaId}.name`, areaId);
      const province = provinceId ? name(`region.${provinceId}.name`, provinceId) : null;
      lines.push({ text: province && province !== area ? g.tt('hex.areaProvince', { area, province }) : g.tt('hex.area', { area }), muted: true });
    }
    if (featureId) lines.push({ text: name(g.ruleset.features[featureId]?.nameKey, featureId) });
    if (map.river?.[tile]) lines.push({ text: g.tt('hex.river') });
    if (resourceId) lines.push({ icon: RESOURCE_ICONS.has(resourceId) ? `res-${resourceId}` : null, text: g.tt('hex.resource', { name: name(g.ruleset.resources[resourceId]?.nameKey, resourceId) }) });
    if (improvementId) lines.push({ text: g.tt('hex.improvement', { name: name(g.ruleset.improvements?.[improvementId]?.nameKey, improvementId) }) });
    if (map.road?.[tile]) lines.push({ text: g.tt('hex.road') });
    // December 2026: volcanoes, storms and tribal villages.
    const nw = v.map.natural?.[tile] ? g.ruleset.naturalWonders?.[v.map.natural[tile]] : null;
    if (nw) lines.splice(0, 0, { text: g.tt('tooltip.naturalWonder', { name: g.ruleset.text[nw.nameKey] ?? nw.id, text: g.ruleset.text[nw.descriptionKey] ?? '' }) });
    if ((v.volcanoes ?? []).includes(tile)) lines.push({ text: g.tt('tooltip.volcano') });
    if ((v.villages ?? []).includes(tile)) lines.push({ text: g.tt('tooltip.village') });
    if ((v.antiquity ?? []).includes(tile)) lines.push({ text: g.tt('tooltip.antiquity') });
    if ((v.clans ?? []).some((c) => c.tile === tile) && g.ruleset.tuning?.raiders?.clans) lines.push({ text: g.tt('tooltip.clan') });
    if ((v.storms ?? []).some((s) => s.tile === tile)) lines.push({ text: g.tt('tooltip.storm') });
    const y = tileYields(knownWorld(v), g.ruleset, tile);
    const shown = YIELDS.filter((k) => (y[k] ?? 0) !== 0);
    for (const k of shown) lines.push({ icon: k, text: g.tt(`tooltip.yield.${k}`), value: fmt(y[k]) });
    if (!shown.length) lines.push({ text: g.tt('hex.noYields'), muted: true });
    const ownerCity = map.owner?.[tile];
    const city = ownerCity !== null && ownerCity !== undefined ? v.cities.find((c) => c.id === ownerCity) : null;
    const here = v.cities.find((c) => c.tile === tile);
    // D6: a district or wonder here: what it is, its adjacency, the buildings in it, pillage.
    for (const c of v.cities) {
      const d = (c.districts ?? []).find((x) => x.tile === tile);
      if (!d) continue;
      const def = g.ruleset.districts?.[d.id];
      const dn = name(def?.nameKey, d.id);
      lines.unshift({ text: g.tt(d.built ? 'district.tipDistrict' : 'district.tipPlanned', { district: dn, city: c.name }) });
      if (d.pillaged) lines.splice(1, 0, { text: g.tt('district.tipPillaged'), muted: false });
      let at = d.pillaged ? 2 : 1;
      if (d.built && !d.pillaged) {
        try {
          for (const l of adjacencyLines(g.ruleset, g.tt, districtAdjacency(knownWorld(v), g.ruleset, c, d.id, tile).parts)) lines.splice(at++, 0, { icon: l.yield, text: l.text });
        } catch { /* a foreign city you know too little about */ }
      }
      const base = def?.replaces ?? d.id;
      const inside = (c.buildings ?? []).filter((b) => { const h = g.ruleset.buildings?.[b]?.district; return h === d.id || h === base; });
      if (d.built && !d.pillaged && c.faction === g.human) for (const [k, n] of Object.entries(districtPoints(g.ruleset, c, d))) lines.splice(at++, 0, { text: g.tt('district.tipGreatPoints', { n, kind: g.ruleset.text[`gpkind.${k}`] ?? g.tt(`gpkind.${k}`) }) });
      if (inside.length) lines.splice(at, 0, { text: g.tt('district.tipBuildings', { list: inside.map((b) => name(g.ruleset.buildings[b]?.nameKey, b)).join(', ') }) });
    }
    const wt = v.wonderTiles?.[tile];
    if (wt) {
      const wc = v.cities.find((c) => c.id === wt.city);
      lines.unshift({ text: g.tt(wt.built ? 'district.tipDistrict' : 'district.tipPlanned', { district: name(g.ruleset.wonders?.[wt.id]?.nameKey, wt.id), city: wc?.name ?? '?' }) });
    }
    if (here) lines.push({ icon: here.capital ? 'capital' : 'city', text: g.tt('hex.city', { city: here.name, faction: g.civName(here.faction) }) });
    else if (city) lines.push({ icon: 'city', text: g.tt('hex.owner', { city: city.name, faction: g.civName(city.faction) }) });
    // Land of a city you have not found yet: whose it is, not which city.
    else if (ownerCity !== null && ownerCity !== undefined && map.cityFaction?.[ownerCity]) lines.push({ icon: 'city', text: g.tt('hex.ownerUnknownCity', { faction: g.civName(map.cityFaction[ownerCity]) }) });
    if (v.fog[tile] === VISIBLE) {
      for (const u of v.units.filter((x) => x.tile === tile)) {
        const def = g.ruleset.units[u.type];
        const who = u.faction === g.human ? g.tt('hex.yours') : u.faction === 'raiders' ? g.raidersName() : g.civName(u.faction);
        lines.push({ icon: unitIconName(g.ruleset, u.type), text: g.tt('hex.unit', { unit: g.nameOfUnit(u.type, u.faction), owner: who }), value: def?.strength ? g.tt('hex.unitStats', { s: def.strength, hp: u.hp }) : g.tt('hex.unitHp', { hp: u.hp }) });
      }
    } else lines.push({ text: g.tt('hex.lastSeen'), muted: true });
    const title = map.hills?.[tile] ? g.tt('hex.hills', { terrain: name(terrain?.nameKey, terrainId) }) : name(terrain?.nameKey, terrainId);
    if (lens === 'appeal' && g.ruleset.tuning?.appeal) {
      const a = appealAt(knownWorld(v), g.ruleset, tile);
      lines.unshift({ text: g.tt('hex.appeal', { band: g.tt(`appeal.${appealBand(g.ruleset, a)}`), n: a }) });
    }
    // D6: while placing a district or wonder, say first whether it can go here and why.
    const place = g.placingInfo?.get(tile);
    if (place) return { title: place.title, lines: [...place.lines.map((l) => ({ icon: l.yield ?? null, text: l.text, muted: !place.ok })), { text: title, muted: true }] };
    return { title, lines };
  }

  /** The pointer rests on a hex: after the tooltip delay, show what it is. */
  function hexHover(sx, sy, tile) {
    if (tile === hoverTile) return;
    hoverTile = tile;
    clearTimeout(hoverTimer);
    hideTooltip();
    const delay = tooltipDelay();
    if (delay === null || tile === null || tile < 0) return;
    const host = g.$('#game-map').getBoundingClientRect();
    hoverTimer = g.doc.defaultView.setTimeout(() => {
      if (hoverTile !== tile) return;
      showTooltipAt(g.doc, host.left + sx, host.top + sy, hexContent(tile));
    }, Math.max(delay, 250));
  }
  function hexLeave() {
    hoverTile = null;
    clearTimeout(hoverTimer);
    hideTooltip();
  }

  // ---- Help ----
  function openHelp() {
    const body = g.panel.querySelector('[data-field="panel-body"]');
    body.replaceChildren(
      el(g.doc, 'div', { class: 'tree-head' }, el(g.doc, 'h2', {}, g.tt('help.title')),
        el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'open-reference' }, onclick: () => g.openReference() }, g.tt('ref.open')),
        el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'close-help' }, onclick: () => { g.panel.hidden = true; } }, g.tt('help.close'))),
      helpBody(g.doc, g.tt));
    g.panel.hidden = false;
    g.panel.querySelector('[data-action="close-help"]').focus();
  }
  g.$('[data-action="help"]').onclick = openHelp;

  return { refreshMinimap, updateInsets, toggleYields, toggleGrid, hexHover, hexLeave, hexContent, openHelp, setLens, refreshLens };
}
