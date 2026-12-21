// The map view: a canvas that fills its host element, a camera, and a
// redraw only when something changed (so an idle map costs nothing).
// It draws what it is given: the full map in the developer viewer, a
// faction's view (fog and all) in the game.

import { createCamera, clampToWorld, screenToWorld, worldToScreen } from './camera.js';
import { worldSize, tileCentre, HEX_SCREEN, SQRT3, ART_SCALE } from './hexDraw.js';
import { loadIconAtlas, drawIcon } from './art/icons.js';
import { pixelToHex } from '../core/hex.js';
import { createTerrainLayer } from './layers/terrain.js';
import { createUnitsLayer } from './layers/units.js';
import { drawGrid, drawMarkers, drawPath, drawTileOutline, drawFront, drawResources, drawZones, drawDistricts, drawDistrictSites, drawLensTiles, districtColour } from './layers/overlays.js';
import { createRegistry } from './art/registry.js';
import { placeholderColour, shade } from './art/placeholders.js';
import { fxRandom } from './fxRandom.js';
import { drawCityArt, cityTier, styleFor } from './art/cityArt.js';
import { drawDistrictArt, propOf } from './art/districtArt.js';
import { createEffects } from './layers/effects.js';
import { drawBorders, drawCities, drawCityWork, drawCamps, drawMarks } from './layers/cities.js';
import { neighbourCache } from '../sim/index.js';
import { createSpriteSheet, recolourTeam } from './art/spriteSheet.js';
import { districtSpriteId, resourceSpriteId, resourceSpots } from './art/forgeArt.js';
import { createScenery } from './layers/scenery.js';
import { seasonOf, snowCover, rgbOfHex } from './art/seasons.js';

export function createMapView(host, { map, ruleset, fog = null, units = [], colours = {}, civs = {}, sheets: descriptors = {}, world: firstWorld = null }) {
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const canvas = doc.createElement('canvas');
  canvas.className = 'map-canvas';
  host.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  const registry = createRegistry(ruleset.skin);
  let world = worldSize(map);
  // The Settings choice wins over the device's own preference.
  const reducedMotion = () => {
    const setting = doc.documentElement?.dataset?.motion;
    if (setting === 'reduce') return true;
    if (setting === 'full') return false;
    return win.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  };
  const sheets = {};
  let dirty = true;
  for (const [id, desc] of Object.entries(descriptors)) {
    sheets[id] = createSpriteSheet(doc, desc);
    sheets[id].onReady = () => { dirty = true; };
  }
  // Sprite Forge scenery (docs/DEPTH.md 3): forge sheets loaded the first time a tile needs them.
  // A sheet's folder: the first of the skin's "paths" whose id prefix fits (Woodland's pixel trees
  // live in assets/trees/), else the scenery path.
  const sceneryPaths = ruleset.skin?.scenery?.paths ?? {};
  const folderOf = (id) => Object.entries(sceneryPaths).find(([pre]) => id.startsWith(pre))?.[1] ?? ruleset.skin?.scenery?.path ?? 'forge/voxel/sheets/';
  const loadForge = async (id) => {
    const sceneryPath = folderOf(id);
    const index = await (await win.fetch(`${sceneryPath}${id}.json`)).json();
    const image = new (win.Image)();
    image.src = `${sceneryPath}${index.image}`;
    await image.decode();
    return { index, image };
  };
  // Sprite Forge districts and resources (skin districtArt, resourceArt): sheets, floors and markers load the first
  // time they are wanted; until then (or if one is missing) the code-drawn art stands in.
  const forgeArt = new Map(); // url -> { image, index? } | null while loading | false if missing
  const fetchArt = (url, sheet) => {
    if (!forgeArt.has(url)) {
      forgeArt.set(url, null);
      (async () => {
        let index = null;
        let src = url;
        if (sheet) { index = await (await win.fetch(url)).json(); src = url.replace(/[^/]+$/, '') + index.image; }
        const image = new (win.Image)();
        image.src = src;
        await image.decode();
        let mask = null;
        if (index?.team?.image) {
          mask = new (win.Image)();
          mask.src = url.replace(/[^/]+$/, '') + index.team.image;
          await mask.decode();
        }
        return { image, index, mask };
      })().then((v) => { forgeArt.set(url, v); dirty = true; }).catch(() => { forgeArt.set(url, false); });
    }
    return forgeArt.get(url) || null;
  };
  const tinted = new Map(); // sheet url | colour -> canvas with the team mask painted in the owner's colour
  const teamImage = (url, art, colour) => {
    if (!art.mask || !colour || !doc.createElement) return art.image;
    const key = `${url}|${colour}`;
    if (!tinted.has(key)) {
      const w = art.image.naturalWidth || art.image.width;
      const h = art.image.naturalHeight || art.image.height;
      const c = doc.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.drawImage(art.image, 0, 0);
      const m = doc.createElement('canvas'); m.width = w; m.height = h;
      const mg = m.getContext('2d');
      mg.drawImage(art.mask, 0, 0);
      const px = g.getImageData(0, 0, w, h);
      recolourTeam(px.data, mg.getImageData(0, 0, w, h).data, colour);
      g.putImageData(px, 0, 0);
      if (tinted.size > 200) tinted.clear();
      tinted.set(key, c);
    }
    return tinted.get(key);
  };
  // Which art a folder holds (the keys of its index.json): districts without a floor (water, the preserve) and
  // resources without art (a theatre's own goods) ask for nothing.
  const indexLists = new Map(); // folder -> Set once loaded, null while loading
  const listed = (folder) => {
    if (!indexLists.has(folder)) {
      indexLists.set(folder, null);
      win.fetch(`${folder}index.json`).then((r) => r.json()).then((ix) => { indexLists.set(folder, new Set(Object.keys(ix))); dirty = true; })
        .catch(() => indexLists.set(folder, new Set()));
    }
    return indexLists.get(folder);
  };
  const districtForge = (d, c, fullness) => {
    const art = ruleset.skin?.districtArt;
    const civ = civs[c?.faction] ?? c?.faction;
    const look = (ruleset.factions?.[civ] ?? ruleset.minors?.[civ])?.look;
    const id = districtSpriteId(art, d.id, { look, fullness, built: d.built, pillaged: Boolean(d.pillaged) });
    if (!id || !win.fetch) return null;
    const url = `${art.path}${id}.json`;
    const sheet = fetchArt(url, true);
    if (!sheet) return null;
    const floor = listed(art.floors)?.has(id) ? fetchArt(`${art.floors}${id}.png`, false) : null;
    return { image: teamImage(url, sheet, colours[c?.faction]), index: sheet.index, floor: floor?.image ?? null, scale: art.scale };
  };
  const resourceForge = {
    sprite(id, improved) {
      const art = ruleset.skin?.resourceArt;
      const name = resourceSpriteId(art, id, improved);
      if (!name || !win.fetch || !listed(art.markers)?.has(id)) return null;
      const sheet = fetchArt(`${art.path}${name}.json`, true);
      return sheet ? { image: sheet.image, index: sheet.index, scale: art.scale, key: name } : null;
    },
    spots(id, tile) {
      return resourceSpots(ruleset.skin?.resourceArt, id, tile, fxRandom);
    },
    marker(id) {
      const art = ruleset.skin?.resourceArt;
      if (!art || !win.fetch || !listed(art.markers)?.has(id)) return null;
      return fetchArt(`${art.markers}${id}.png`, false)?.image ?? null;
    },
  };
  const seasonCfg = ruleset.skin?.seasons ?? null;
  const newScenery = () => (ruleset.skin?.scenery && win.fetch ? createScenery(ruleset.skin.scenery, ruleset, { load: loadForge, onReady: () => { dirty = true; }, seasons: seasonCfg }) : null);
  const scenery = newScenery();
  // Seasons (art/seasons.js): presentation only, from the turn number.
  let season = null;
  const applySeason = (terrain) => {
    if (!seasonCfg || !season) return;
    const cover = snowCover(seasonCfg, season, view.map.width, view.map.height);
    const land = seasonCfg.land?.[season];
    terrain.setSeason({
      tint: land?.tint ? { rgb: rgbOfHex(land.tint), k: land.k ?? 0.15 } : null,
      snowy: cover, noSnow: seasonCfg.noSnow ?? [],
      snow: cover ? { rgb: rgbOfHex(seasonCfg.snow?.colour ?? '#e4e9ec'), k: seasonCfg.snow?.k ?? 0.82 } : null,
    });
    if (terrain === firstTerrain) scenery?.setSeason(season, cover);
  };
  const view = {
    cam: createCamera(),
    showGrid: false,
    markers: [],
    map,
    fog,
    units,
    selected: null,
    cities: [],
    owner: null,
    cityOverlay: null,
    selectedCity: null,
    camps: [],
    marks: null,
    target: null,
    hover: null,
    path: null,
    pathFrom: null,
    terrain: createTerrainLayer(doc, map, ruleset, registry, ruleset.worlds?.[firstWorld]?.art ?? null, scenery),
    atWar: new Set(),
    cityExtras: {},
    ambient: true,
    strategic: false,
    frames: 0,
    lastFrameMs: 0,
  };
  const firstTerrain = view.terrain;

  const effects = createEffects();
  let unitsLayer = createUnitsLayer({ map, ruleset, sheets, colours, civs, reducedMotion });
  // Several worlds (K1b): each world's terrain chunks are kept, so switching back is instant.
  const terrainByWorld = new Map();
  let size = { w: 0, h: 0 };
  // The parts of the canvas covered by floating panels (graphics overhaul G2): centring
  // aims at the middle of what is left, and ensureVisible keeps a hex out from under them.
  let insets = { top: 0, right: 0, bottom: 0, left: 0 };
  // The yield overlay: a function tile -> { food, production, ... } or null when off.
  let yieldsAt = null;
  let atlas = null;
  let lastView = null;
  let lastAmbient = 0;
  let idleQueued = false;
  let parchment = null;
  // Below this zoom the map switches to the strategic view (section 4.1).
  const STRATEGIC = 0.6;
  // How much parchment may show past the edge of the world: two hexes (G9).
  const EDGE = HEX_SCREEN * 3;
  // However little you have explored, you can always zoom out this far (into the strategic view).
  const REACH = 0.55;
  let home = null;
  // The part of the world the camera keeps in view: what you have explored (G9), else all of it.
  let known = null;
  const bounds = () => known ?? world;
  function measureKnown() {
    const f = view.fog;
    if (!f) { known = null; return; }
    let r0 = Infinity; let r1 = -1; let c0 = Infinity; let c1 = -1;
    const W = view.map.width;
    for (let i = 0; i < f.length; i += 1) {
      if (f[i] === 0) continue;
      const r = Math.floor(i / W);
      const c = i - r * W;
      if (r < r0) r0 = r;
      if (r > r1) r1 = r;
      if (c < c0) c0 = c;
      if (c > c1) c1 = c;
    }
    if (r1 < 0) { known = null; return; }
    const colW = SQRT3 * HEX_SCREEN;
    const x = c0 * colW;
    const y = r0 * HEX_SCREEN * 1.5;
    known = { x, y, width: Math.min(world.width - x, (c1 - c0 + 1.5) * colW), height: Math.min(world.height - y, (r1 - r0) * HEX_SCREEN * 1.5 + HEX_SCREEN * 2) };
  }
  measureKnown();
  let guard = null;
  const screenOf = (cam, t) => { const p = tileCentre(view.map, t); return worldToScreen(cam, p.x, p.y); };
  const YIELD_ORDER = ['food', 'production', 'gold', 'science', 'culture', 'faith'];

  function resize() {
    const dpr = win.devicePixelRatio || 1;
    const w = host.clientWidth;
    const h = host.clientHeight;
    // A hidden host measures nothing: keep the last size (and the camera) until it shows again.
    if (!w || !h) return;
    if (w === size.w && h === size.h && canvas.width === Math.round(w * dpr)) return;
    // Keep the same spot in the middle when the map area changes size (a phone's
    // bottom sheet opening or closing, or the phone turning on its side).
    if (size.w && size.h && view.cam) {
      view.cam = clampToWorld({ ...view.cam, x: view.cam.x + (size.w - w) / 2 / view.cam.zoom, y: view.cam.y + (size.h - h) / 2 / view.cam.zoom }, bounds(), w, h, EDGE, REACH);
    }
    size = { w, h };
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    dirty = true;
  }

  function draw() {
    const t0 = win.performance.now();
    const dpr = win.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const cam = view.cam;
    // Unexplored land and the world beyond its edge: parchment with ink clouds (the game);
    // the developer viewer, which sees everything, keeps its plain sea blue.
    if (view.fog) drawParchment(cam, t0);
    else { ctx.fillStyle = '#1d3f5e'; ctx.fillRect(0, 0, size.w, size.h); }
    const visible = { x: cam.x, y: cam.y, w: size.w / cam.zoom, h: size.h / cam.zoom };
    const strategic = cam.zoom < STRATEGIC;
    view.strategic = strategic;
    view.terrain.draw(ctx, cam, visible, strategic);
    // Woods are drawn live so gusts can sway them (always still with reduced motion).
    if (!strategic) view.terrain.drawWoods(ctx, cam, visible, t0, !ambient(), view.fog);
    if (ambient()) view.terrain.drawSparkle(ctx, cam, visible, view.fog, t0);
    // The fog of war, dithered at its edges like the terrain (G9; it was hex polygons).
    view.terrain.drawFog(ctx, cam, visible, view.fog);
    if (view.front) drawFront(ctx, view.map, cam, visible, view.front, neighbourCache(view.map));
    const cityById = new Map(view.cities.map((c) => [c.id, c]));
    drawBorders(ctx, view.map, cam, view.owner, (cityId) => cityById.get(cityId)?.faction ?? view.map.cityFaction?.[cityId] ?? null, (f) => colours[f] ?? '#888', neighbourCache(view.map), view.atWar, visible);
    if (!strategic) drawResources(ctx, view.map, cam, visible, atlas, (id) => placeholderColour(registry, 'resource', ruleset.resources[id]?.class ?? id), resourceForge);
    drawCityWork(ctx, view.map, cam, view.cityOverlay);
    if (view.zones) drawZones(ctx, view.map, cam, visible, view.zones);
    // D1: districts on the map, and the valid tiles while placing one.
    if (!strategic) {
      // D6: each district is a code-drawn prop in its city's style, fuller with each building
      // inside, rubble while pillaged; a planned one is a faint outline with a progress ring.
      const ds = [];
      for (const c of view.cities) for (const d of c.districts ?? []) {
        const def = ruleset.districts?.[d.id];
        const base = def?.replaces ?? d.id;
        const fullness = (c.buildings ?? []).filter((b) => { const h = ruleset.buildings?.[b]?.district; return h && (h === d.id || h === base); }).length;
        const head = c.queue?.[0];
        const progress = !d.built && head?.kind === 'district' && head.id === d.id && d.cost ? Math.min(1, (c.progress ?? 0) / d.cost) : null;
        ds.push({ tile: d.tile, id: d.id, built: d.built, pillaged: Boolean(d.pillaged), progress, colour: districtColour(d.id, def),
          forge: districtForge(d, c, fullness),
          look: districtArt.get({ prop: propOf(def, d.id), city: c, fullness, pillaged: Boolean(d.pillaged), built: d.built, seed: d.tile }) });
      }
      for (const [t, w] of Object.entries(view.wonderTiles ?? {})) {
        const c = cityById.get(w.city);
        ds.push({ tile: Number(t), id: w.id, built: w.built, progress: null, colour: '#f0c040', wonder: true,
          look: districtArt.get({ prop: 'wonder', city: c, fullness: 0, pillaged: false, built: w.built, seed: Number(t) }) });
      }
      if (ds.length) drawDistricts(ctx, view.map, cam, visible, ds, { now: t0, smoke: ambient() });
    }
    if (view.lensTiles) drawLensTiles(ctx, view.map, cam, visible, view.lensTiles);
    if (view.districtSites) drawDistrictSites(ctx, view.map, cam, view.districtSites);
    if (view.showGrid) drawGrid(ctx, view.map, cam, visible);
    if (view.hover !== null) drawTileOutline(ctx, view.map, cam, view.hover, 'rgba(255,255,255,0.5)');
    if (view.path) drawPath(ctx, view.map, cam, view.pathFrom, view.path);
    // H8: region names (Italia, Guanzhong) at strategic zoom, like an old campaign map.
    // December 2026: zoomed out, the larger regions (Civ VI's continents) are named; maps without them name their provinces.
    if (strategic && (view.map.areaIds?.length || view.map.regionIds?.length)) drawRegionNames(cam, visible);
    drawCamps(ctx, view.map, cam, view.camps);
    drawMarks(ctx, view.map, cam, view.marks, t0);
    const cities = (pass) => drawCities(ctx, view.map, cam, view.cities, (f) => colours[f] ?? '#888', view.selectedCity, view.religionLens, strategic,
      { art: cityArt, extras: view.cityExtras, atlas, now: t0, smoke: ambient(), pass });
    // The towns go under the units; their name plates go on top so they always read.
    // A town with two or more units in it is drawn over them instead (G9), so its buildings
    // still show; the stack count and the plate say who is there.
    loadAtlas();
    const cityTiles = new Set(view.cities.map((c) => c.tile));
    const crowded = new Set();
    if (!strategic) {
      const n = new Map();
      for (const u of view.units) if (cityTiles.has(u.tile)) n.set(u.tile, (n.get(u.tile) ?? 0) + 1);
      for (const [t, k] of n) if (k > 1) crowded.add(t);
    }
    const unitOpts = { selected: view.selected, now: t0, strategic, atlas, cityTiles, hover: view.hover, under: crowded };
    let walking = crowded.size ? unitsLayer.draw(ctx, cam, view.units, { ...unitOpts, pass: true }) : false;
    cities('art');
    if (view.target !== null) drawTileOutline(ctx, view.map, cam, view.target, '#ff5a4a', 3);
    walking = unitsLayer.draw(ctx, cam, view.units, { ...unitOpts, pass: crowded.size ? false : null }) || walking;
    cities('plate');
    if (view.markers.length) drawMarkers(ctx, view.map, cam, view.markers);
    if (yieldsAt) drawYieldOverlay(cam, visible);
    // K7: a storm on this world (Helghan's): the light goes ash-red and ash streaks across the map.
    if (view.storm) {
      drawStorm(t0);
      if (ambient()) dirty = true;
    }
    if (effects.draw(ctx, view.map, cam, t0)) dirty = true;
    if (walking) dirty = true;
    view.frames += 1;
    view.lastFrameMs = win.performance.now() - t0;
  }

  /**
   * H8: where each region's name may sit: the map's own label if it has one, then the region's
   * hexes nearest its middle (worked out once per map); at draw time the first one clear of cities.
   */
  let regionSpots = null;
  function regionLabelSpots() {
    if (regionSpots?.map === view.map) return regionSpots.spots;
    const m = view.map;
    const areas = Boolean(m.areaIds?.length);
    const ids = areas ? m.areaIds : m.regionIds;
    const of = areas ? m.area : m.region;
    const land = (t) => !ruleset.terrain?.[m.terrainIds[m.terrain[t]]]?.water;
    const tiles = ids.map(() => []);
    for (let t = 0; t < of.length; t += 1) if (of[t] >= 0 && (!areas || land(t))) tiles[of[t]].push(t);
    const spots = [];
    ids.forEach((id, k) => {
      if (!tiles[k].length) return;
      // Candidates: the map's own label first, then the region's hexes nearest its middle.
      const lab = areas ? null : m.regionLabels?.[id];
      let x = 0; let y = 0;
      for (const t of tiles[k]) { const c = tileCentre(m, t); x += c.x; y += c.y; }
      x /= tiles[k].length; y /= tiles[k].length;
      const near = tiles[k].map((t) => { const c = tileCentre(m, t); return { t, d: (c.x - x) ** 2 + (c.y - y) ** 2 }; }).sort((a, b) => a.d - b.d).slice(0, 16).map((e) => e.t);
      const own = lab && lab.col >= 0 && lab.col < m.width && lab.row >= 0 && lab.row < m.height ? [lab.row * m.width + lab.col] : [];
      const name = areas ? ruleset.text?.[`area.${id}.name`] ?? id : ruleset.text?.[`region.${id}.name`] ?? m.regionNames?.[id] ?? id;
      spots.push({ candidates: [...own, ...near], name, size: tiles[k].length * (areas ? 1.6 : 1) });
    });
    regionSpots = { map: m, spots };
    return spots;
  }

  /** H8: draw the region names in screen space, in small capitals with a parchment halo; only over explored land. */
  function drawRegionNames(cam, visible) {
    const spots = regionLabelSpots();
    // Keep names off the cities and their name plates: a spot more than a hex and a half from every city.
    const cityAt = view.cities.map((c) => tileCentre(view.map, c.tile));
    const clear = (t) => { const p = tileCentre(view.map, t); return cityAt.every((c) => Math.abs(c.x - p.x) > HEX_SCREEN * 2.6 || Math.abs(c.y - p.y) > HEX_SCREEN * 1.6); };
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const spot of spots) {
      const tile = spot.candidates.find(clear) ?? spot.candidates[0];
      const sp = { ...spot, tile, ...tileCentre(view.map, tile) };
      if (view.fog && view.fog[sp.tile] === 0) continue;
      if (sp.x < visible.x - 200 || sp.y < visible.y - 60 || sp.x > visible.x + visible.w + 200 || sp.y > visible.y + visible.h + 60) continue;
      const p = worldToScreen(cam, sp.x, sp.y);
      const fs = Math.round(Math.max(10, Math.min(16, 9 + Math.sqrt(sp.size) * 0.9)));
      ctx.font = `600 ${fs}px Cinzel, "Palatino Linotype", Palatino, Georgia, serif`;
      const text = sp.name.toUpperCase().split('').join(String.fromCharCode(8202));
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(244, 233, 205, 0.7)';
      ctx.strokeText(text, p.x, p.y);
      ctx.fillStyle = 'rgba(58, 38, 22, 0.82)';
      ctx.fillText(text, p.x, p.y);
    }
    ctx.restore();
  }

  /**
   * K7: a storm over the map, in screen space: a dark ash-red wash and slanting streaks of ash.
   * The streaks blow only with ambient motion on (and never with reduced motion); otherwise
   * they are drawn still. Presentation only.
   */
  function drawStorm(now) {
    ctx.save();
    ctx.fillStyle = 'rgba(58, 24, 14, 0.38)';
    ctx.fillRect(0, 0, size.w, size.h);
    const t = ambient() ? now / 1000 : 0;
    const rand = fxRandom(73);
    const n = Math.round((size.w * size.h) / 5000);
    ctx.lineWidth = 1.5;
    for (let k = 0; k < n; k += 1) {
      const sx = rand() * size.w;
      const sy = rand() * size.h;
      const speed = 160 + rand() * 120;
      const len = 10 + rand() * 14;
      const x = (sx + t * speed) % (size.w + 40) - 20;
      const y = (sy + t * speed * 0.45) % (size.h + 40) - 20;
      ctx.strokeStyle = rand() < 0.3 ? 'rgba(255, 150, 80, 0.5)' : 'rgba(220, 200, 180, 0.42)';
      ctx.beginPath();
      ctx.moveTo(Math.round(x), Math.round(y));
      ctx.lineTo(Math.round(x - len), Math.round(y - len * 0.45));
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Yield icons on every hex you know of in view, repeated once per point (up to four), on a dark plate. */
  function drawYieldOverlay(cam, visible) {
    const style = win.getComputedStyle(host);
    const size = Math.max(8, Math.round(11 * cam.zoom));
    const gap = size + 1;
    const rowH = HEX_SCREEN * 1.5;
    const colW = HEX_SCREEN * SQRT3;
    const r0 = Math.max(0, Math.floor(visible.y / rowH) - 1);
    const r1 = Math.min(view.map.height - 1, Math.ceil((visible.y + visible.h) / rowH) + 1);
    const c0 = Math.max(0, Math.floor(visible.x / colW) - 1);
    const c1 = Math.min(view.map.width - 1, Math.ceil((visible.x + visible.w) / colW) + 1);
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const i = r * view.map.width + c;
        if (view.fog && view.fog[i] === 0) continue;
        const y = yieldsAt(i);
        if (!y) continue;
        const icons = [];
        for (const k of YIELD_ORDER) for (let n = 0; n < Math.min(4, Math.floor(y[k] ?? 0)); n += 1) icons.push(k);
        if (!icons.length) continue;
        const perRow = Math.min(icons.length, icons.length > 4 ? Math.ceil(icons.length / 2) : 4);
        const rows = Math.ceil(icons.length / perRow);
        const p = screenOf(cam, i);
        const top = p.y + 6 * cam.zoom;
        // D2: a preview of an improvement not built yet has a gold box (what it would give).
        ctx.fillStyle = y.improved ? 'rgba(150, 110, 20, 0.7)' : 'rgba(20, 14, 8, 0.55)';
        ctx.fillRect(Math.round(p.x - (perRow * gap) / 2 - 2), Math.round(top - 2), perRow * gap + 3, rows * gap + 3);
        icons.forEach((k, n) => {
          const row = Math.floor(n / perRow);
          const inRow = Math.min(perRow, icons.length - row * perRow);
          const x = p.x - (inRow * gap) / 2 + (n % perRow) * gap + gap / 2;
          const yy = top + row * gap + gap / 2;
          if (!drawIcon(ctx, atlas, k, x, yy, size)) {
            ctx.fillStyle = style.getPropertyValue(`--y-${k}`).trim() || '#ccc';
            ctx.beginPath();
            ctx.arc(x, yy, size / 3, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }
    }
  }

  // City looks (graphics overhaul G5), drawn once per size, style, walls and colour.
  const cityLooks = new Map();
  const cityArt = {
    get(c) {
      const extra = view.cityExtras[c.id] ?? {};
      const tier = cityTier(c.pop);
      const style = extra.style ?? styleFor(ruleset.skin?.cityArt, extra.era);
      const colour = colours[c.faction] ?? '#888888';
      const key = `${c.id}|${tier}|${style}|${extra.walls ? 1 : 0}|${colour}`;
      if (!cityLooks.has(key)) {
        if (cityLooks.size > 600) cityLooks.clear();
        cityLooks.set(key, drawCityArt(doc, { tier, style, walls: Boolean(extra.walls), colour, seed: c.tile }));
      }
      return cityLooks.get(key);
    },
  };

  // D6: district and wonder props, cached by look.
  const districtLooks = new Map();
  const districtArt = {
    get({ prop, city, fullness, pillaged, built, seed }) {
      const extra = (city && view.cityExtras[city.id]) ?? {};
      const style = extra.style ?? styleFor(ruleset.skin?.cityArt, extra.era);
      const colour = (city && colours[city.faction]) ?? '#888888';
      const key = `${prop}|${style}|${fullness}|${pillaged ? 1 : 0}|${built ? 1 : 0}|${colour}`;
      if (!districtLooks.has(key)) {
        if (districtLooks.size > 600) districtLooks.clear();
        districtLooks.set(key, drawDistrictArt(doc, { prop, style, colour, fullness, pillaged, built, seed }));
      }
      return districtLooks.get(key);
    },
  };

  /** Water sparkle and drifting clouds: cosmetic, only in the game, never with reduced motion. */
  const ambient = () => Boolean(view.fog) && view.ambient && !reducedMotion();

  /** The parchment tile: 160 art pixels square, speckled, with curling ink clouds; tiles seamlessly. */
  function parchmentTile() {
    const n = 160;
    const c = doc.createElement('canvas');
    c.width = n;
    c.height = n;
    const p = c.getContext('2d');
    const base = placeholderColour(registry, 'map', 'parchment');
    const ink = placeholderColour(registry, 'map', 'parchmentInk');
    p.fillStyle = base;
    p.fillRect(0, 0, n, n);
    const rand = fxRandom(64, 7);
    const dot = (x, y) => p.fillRect(((Math.round(x) % n) + n) % n, ((Math.round(y) % n) + n) % n, 1, 1);
    p.fillStyle = shade(base, -0.05);
    for (let k = 0; k < 800; k += 1) dot(rand() * n, rand() * n);
    p.fillStyle = shade(base, 0.05);
    for (let k = 0; k < 500; k += 1) dot(rand() * n, rand() * n);
    // Two clouds: a row of puffs (half circles) with a curl at one end, in faded ink.
    p.fillStyle = ink;
    p.globalAlpha = 0.32;
    for (const [ox, oy] of [[14, 30], [92, 96], [40, 140]]) {
      for (let k = 0; k < 3; k += 1) {
        const cx = ox + k * 7;
        const r = 4 + (k % 2);
        for (let a = Math.PI; a <= Math.PI * 2; a += 0.12) dot(cx + Math.cos(a) * r, oy + Math.sin(a) * r);
      }
      for (let x = ox - 4; x <= ox + 18; x += 1) dot(x, oy);
      for (let a = 0; a < Math.PI * 3; a += 0.15) { const r = 1 + a * 0.7; dot(ox + 24 + Math.cos(a) * r, oy - 2 + Math.sin(a) * r); }
    }
    p.globalAlpha = 1;
    return c;
  }

  function drawParchment(cam, now) {
    if (!parchment) parchment = ctx.createPattern(parchmentTile(), 'repeat');
    const k = ART_SCALE * cam.zoom;
    const drift = ambient() ? (now / 1000) * 3 : 0;
    parchment.setTransform?.(new win.DOMMatrix([k, 0, 0, k, -(cam.x - drift) * cam.zoom, -cam.y * cam.zoom]));
    ctx.fillStyle = parchment;
    ctx.fillRect(0, 0, size.w, size.h);
  }

  function loadAtlas() {
    if (atlas || !win.fetch) return;
    atlas = { ready: false };
    win.fetch('assets/icons.json').then((r) => (r.ok ? r.json() : null)).then((layout) => {
      if (!layout) return;
      atlas = loadIconAtlas(win, layout);
      atlas.image?.addEventListener('load', () => { dirty = true; });
    }).catch(() => {});
  }

  function loop() {
    resize();
    const now = win.performance.now();
    if (ambient() && now - lastAmbient > 150) { lastAmbient = now; dirty = true; }
    if (dirty) { dirty = false; draw(); }
    // When nothing else is happening, build the terrain chunks just outside the view, one at a time,
    // so panning into them later does not have to.
    if (!dirty && win.requestIdleCallback && !idleQueued) {
      idleQueued = true;
      win.requestIdleCallback(() => {
        idleQueued = false;
        const cam = view.cam;
        view.terrain.prebuild({ x: cam.x, y: cam.y, w: size.w / cam.zoom, h: size.h / cam.zoom }, view.strategic);
      }, { timeout: 500 });
    }
    const cam = view.cam;
    if (api.onView && (!lastView || lastView.x !== cam.x || lastView.y !== cam.y || lastView.zoom !== cam.zoom || lastView.w !== size.w || lastView.h !== size.h)) {
      lastView = { ...cam, w: size.w, h: size.h };
      api.onView(cam, { ...size });
    }
    if (!api.destroyed) win.requestAnimationFrame(loop);
  }

  const api = {
    canvas,
    get world() { return world; },
    stats: view,
    destroyed: false,
    get camera() { return view.cam; },
    setCamera(cam) {
      const was = view.cam?.zoom ?? 1;
      let next = clampToWorld(cam, bounds(), size.w, size.h, EDGE, REACH);
      // Zooming out into the strategic view centres on your empire (G9), so the overview
      // starts from home rather than wherever the pointer happened to be.
      if (home && was >= STRATEGIC && next.zoom < STRATEGIC) {
        next = clampToWorld({ ...next, x: home.x - size.w / 2 / next.zoom, y: home.y - size.h / 2 / next.zoom }, bounds(), size.w, size.h, EDGE, REACH);
      }
      view.cam = next;
      dirty = true;
    },
    /** The middle of your empire (world pixels), or null: where the strategic view centres. */
    setHome(tiles) {
      if (!tiles?.length) { home = null; return; }
      let x = 0;
      let y = 0;
      for (const t of tiles) { const p = tileCentre(view.map, t); x += p.x; y += p.y; }
      home = { x: x / tiles.length, y: y / tiles.length };
    },
    /** Centre on a world point: the middle of the area the panels leave clear. */
    centreOnWorld(wx, wy) {
      const cx = insets.left + Math.max(0, size.w - insets.left - insets.right) / 2;
      const cy = insets.top + Math.max(0, size.h - insets.top - insets.bottom) / 2;
      api.setCamera({ ...view.cam, x: wx - cx / view.cam.zoom, y: wy - cy / view.cam.zoom });
      api.keepPlatesClear();
    },
    /** The panel (canvas CSS pixels) that city name plates must stay out from under after a jump, or null. */
    setPlateGuard(rect) { guard = rect; },
    /** Which parts of the canvas floating panels cover: { top, right, bottom, left } in CSS pixels. */
    setInsets(next) { insets = { top: 0, right: 0, bottom: 0, left: 0, ...next }; },
    get insets() { return { ...insets }; },
    /** Is a hex's centre in the clear area (with a margin), not under a panel? */
    isClear(t, margin = 48) {
      const p = screenOf(view.cam, t);
      return p.x >= insets.left + margin && p.x <= size.w - insets.right - margin && p.y >= insets.top + margin && p.y <= size.h - insets.bottom - margin;
    },
    /**
     * Graphics overhaul G9: if a city's name plate would sit under a panel (rect in canvas CSS
     * pixels), pan the map up just enough to clear it, as long as the hex `keep` stays clear.
     * The plate's size here is an estimate (the widest plate a city name makes).
     */
    keepPlatesClear(rect = guard, keep = undefined) {
      if (!rect) return false;
      if (keep === undefined) keep = view.units.find((u) => u.id === view.selected)?.tile ?? null;
      if (view.cam.zoom < STRATEGIC) return false;
      // Plates (estimated: the widest a city name makes) that a camera leaves under the panel.
      const covered = (cam) => {
        const z = cam.zoom;
        const out = [];
        for (const c of view.cities) {
          if (view.fog && view.fog[c.tile] === 0) continue;
          const p = screenOf(cam, c.tile);
          const top = p.y - HEX_SCREEN * z * 0.98 - 12;
          if (p.x + 90 < rect.left || p.x - 90 > rect.right || top + 24 < rect.top || top > rect.bottom || top > size.h) continue;
          out.push(top);
        }
        return out;
      };
      const tops = covered(view.cam);
      if (!tops.length) return false;
      const before = view.cam;
      const z = before.zoom;
      // Either pan up until every covered plate sits above the panel, or down until it slides
      // off the bottom of the map; the smaller move that leaves no plate covered wins.
      const up = Math.max(...tops.map((t) => t + 24 - rect.top + 8));
      const down = Math.max(...tops.map((t) => size.h - t + 4));
      for (const dy of (up <= down ? [up, -down] : [-down, up])) {
        api.setCamera({ ...before, y: before.y + dy / z });
        if (!covered(view.cam).length && (keep === null || api.isClear(keep, 24))) return true;
      }
      view.cam = before;
      dirty = true;
      return false;
    },
    /** Bring a hex into the clear area if a panel (or the edge) hides it. */
    ensureVisible(t) { if (!api.isClear(t)) api.centreOnTile(t); },
    /** Hex to screen (CSS pixels on the canvas), for placing things over the map. */
    tileToScreen(t) { return screenOf(view.cam, t); },
    /** The yield overlay: fn(tile) -> yields, or null to turn it off. */
    setYieldOverlay(fn) { yieldsAt = fn; if (fn) loadAtlas(); dirty = true; },
    /** Per city: { era, walls, maxHp, producing, build: { icon, turns } } (graphics overhaul G5). */
    setCityExtras(extras) { view.cityExtras = extras ?? {}; dirty = true; },
    /** Factions you are at war with: their borders are drawn dashed. */
    setWar(factions) { view.atWar = new Set(factions); dirty = true; },
    /** Water sparkle and cloud drift on or off (they also stop with reduced motion). */
    setAmbient(on) { view.ambient = on; dirty = true; },
    /** The sprite sheet a unit type uses for a faction (for portraits), or null. */
    sheetFor: (type, faction) => unitsLayer.sheetFor(type, faction),
    /** Called with (camera, viewport) whenever either changes (the minimap's frame). */
    onView: null,
    centreOnTile(t) {
      const r = Math.floor(t / view.map.width);
      const c = t - r * view.map.width;
      api.centreOnWorld(SQRT3 * HEX_SCREEN * (c + (r % 2) / 2 + 0.5), HEX_SCREEN * (1.5 * r + 1));
    },
    /** The tile under a point on the canvas, or -1. */
    tileAt(sx, sy) {
      const w = screenToWorld(view.cam, sx, sy);
      const h = pixelToHex(w.x - (SQRT3 * HEX_SCREEN) / 2, w.y - HEX_SCREEN, HEX_SCREEN);
      const c = h.q + Math.floor(h.r / 2);
      if (h.r < 0 || h.r >= view.map.height || c < 0 || c >= view.map.width) return -1;
      return h.r * view.map.width + c;
    },
    /** Update what the player knows: map arrays (for newly explored tiles), fog and units. */
    setWorld({ map: newMap, fog: newFog, units: newUnits, cities: newCities, camps: newCamps, wonderTiles, marks }) {
      if (marks !== undefined) { view.marks = marks; dirty = true; }
      if (wonderTiles !== undefined) view.wonderTiles = wonderTiles;
      if (newMap && view.fog && newFog) {
        // Redraw the chunks where something on the ground changed: newly explored hexes, improvements, roads.
        const old = view.map;
        const changed = [];
        for (let i = 0; i < newFog.length; i += 1) {
          if ((view.fog[i] === 0) !== (newFog[i] === 0) || old.improvement?.[i] !== newMap.improvement?.[i] || old.road?.[i] !== newMap.road?.[i]) changed.push(i);
        }
        if (changed.length) view.terrain.update(newMap, changed);
      }
      if (newMap) view.map = newMap;
      if (newFog) { view.fog = newFog; measureKnown(); }
      if (newUnits) view.units = newUnits;
      if (newCities) view.cities = newCities;
      if (newCamps) view.camps = newCamps;
      view.owner = view.map.owner ?? null;
      dirty = true;
    },
    /**
     * Show another world (K1b): its map, with what the player knows of it. key names the
     * world, so its terrain chunks are kept for when you come back; leaving: the one being
     * left. The camera keeps its zoom and centres on `centre` (a tile) or the middle.
     */
    changeMap({ key, leaving, map: newMap, fog: newFog = null, units: newUnits = [], cities: newCities = [], camps: newCamps = [], centre = null }) {
      if (leaving !== undefined) terrainByWorld.set(leaving, { terrain: view.terrain, map: view.map, fog: view.fog });
      const kept = terrainByWorld.get(key);
      view.map = newMap;
      world = worldSize(newMap);
      view.terrain = kept?.terrain ?? createTerrainLayer(doc, newMap, ruleset, registry, ruleset.worlds?.[key]?.art ?? null);
      if (!kept) applySeason(view.terrain);
      if (kept) {
        // Redraw what was explored, built or paved there while you were away.
        const changed = [];
        for (let i = 0; i < newMap.terrain.length; i += 1) {
          if ((kept.fog?.[i] === 0) !== (newFog?.[i] === 0) || kept.map.improvement?.[i] !== newMap.improvement?.[i] || kept.map.road?.[i] !== newMap.road?.[i]) changed.push(i);
        }
        view.terrain.update(newMap, changed);
      }
      unitsLayer = createUnitsLayer({ map: newMap, ruleset, sheets, colours, civs, reducedMotion });
      effects.clear();
      Object.assign(view, { fog: newFog, units: newUnits, cities: newCities, camps: newCamps, owner: newMap.owner ?? null,
        selected: null, selectedCity: null, cityOverlay: null, target: null, hover: null, path: null, pathFrom: null, markers: [], front: null, religionLens: null });
      home = null;
      measureKnown();
      if (centre !== null && centre >= 0) api.centreOnTile(centre);
      else api.centreOnWorld(world.width / 2, world.height / 2);
      dirty = true;
    },
    /** The open city's worked tiles, locks and tile prices (or null to clear). */
    setCityOverlay(cityId, overlay) { view.selectedCity = cityId; view.cityOverlay = overlay; dirty = true; },
    /** Walk a unit along a path; opts { start (ms, performance.now time), msPerTile }. */
    animateMove(unitId, path, opts = {}) { unitsLayer.animate(unitId, path, win.performance.now(), opts); dirty = true; },
    /** A melee lunge towards a hex; opts { start, dur }. */
    lunge(unitId, to, opts = {}) { unitsLayer.lunge(unitId, to, { start: win.performance.now(), ...opts }); dirty = true; },
    /** A cosmetic effect (layers/effects.js): { kind, start, dur, ... }; skipped with reduced motion except banners. */
    effect(e) { if (reducedMotion() && e.kind !== 'banner' && e.kind !== 'number') return; effects.add({ start: win.performance.now(), ...e }); dirty = true; },
    reducedMotion,
    isAnimating: () => unitsLayer.isAnimating() || effects.count > 0,
    setSelection(unitId) { view.selected = unitId; dirty = true; },
    setHover(tile) { if (view.hover !== tile) { view.hover = tile; dirty = true; } },
    setPath(from, plan) { view.pathFrom = from; view.path = plan; dirty = true; },
    /** Ring a hex in red (an enemy you are aiming at), or clear it with null. */
    setTarget(tile) { if (view.target !== tile) { view.target = tile; dirty = true; } },
    setGrid(on) { view.showGrid = on; dirty = true; },
    setMarkers(tiles) { view.markers = tiles; dirty = true; },
    /** The religion lens: { cityId: [{ colour, n }] } or null to hide it. */
    setReligionLens(lens) { view.religionLens = lens; dirty = true; },
    /** K7: the landing planner's zones ({ ok, antiAir } tile lists), or null to clear. */
    setZones(zones) { view.zones = zones; dirty = true; },
    /** D1: placement mode, [{ tile, label, best }] or null. */
    setDistrictSites(sites) { view.districtSites = sites; dirty = true; },
    /** D6: a lens (Districts, Appeal): [{ tile, colour, label? }] tinted on the map, or null. */
    setLensTiles(tiles) { view.lensTiles = tiles; dirty = true; },
    /** K7: a storm on the world shown (true or false). */
    /** Show the season of turn `turn` (the skin's "seasons"; presentation only). Returns its name, or null. */
    setSeason(turn) {
      const next = seasonOf(seasonCfg, turn);
      if (next !== season) { season = next; applySeason(view.terrain); dirty = true; }
      return season;
    },
    setStorm(on) { if (view.storm !== Boolean(on)) { view.storm = Boolean(on); dirty = true; } },
    stormForTest() { return Boolean(view.storm); },
    zonesForTest() { return view.zones ?? null; },
    /** The front line (phase 19): { control, sites, colours, letters }, or null. */
    setFront(front) { view.front = front; dirty = true; },
    redraw() { dirty = true; },
    /** H1 map editor: redraw these tiles' terrain after the map's arrays were changed in place. */
    updateTiles(tiles) { if (tiles.length) view.terrain.update(view.map, tiles); dirty = true; },
    /** Draw immediately (for timing tests). */
    drawNow() { resize(); draw(); return view.lastFrameMs; },
    viewport() { return { ...size }; },
    destroy() { api.destroyed = true; },
  };
  resize();
  api.centreOnWorld(world.width / 2, world.height / 2);
  win.requestAnimationFrame(loop);
  return api;
}
