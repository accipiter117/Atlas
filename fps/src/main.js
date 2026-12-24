// Frontier Strike: the page. Loads the rules and soldiers, runs the menus,
// and drives the match: 60 rule ticks a second, drawn as fast as the screen
// allows, blending between ticks so movement looks smooth.

import { createMatch, step, spawnOptions, squadOf, weaponOf, weaponIdOf, eyeOf, heightOf, validLoadout, armed, attachOptions, active, roundJob, aimMs, aimSway } from './sim/match.js';
import { seedFrom } from './sim/rng.js';
import { buildMap, raycast, heightAt, groundAt, lineClear } from './sim/map.js';
import { createBots, botCommands } from './ai/bots.js';
import { setPainter } from './render/textures.js';
import { setWeatherEnabled } from './render/weathering.js';
import { buildWorld, buildPoints } from './render/world.js';
import { SoldierView, loadSheet } from './render/soldiers.js';
import { ViewModel, buildGun, gunEnvironment, setGunDetail } from './render/viewmodel.js';
import { gunSpace } from './render/gunWear.js';
import { Effects } from './render/fx.js';
import { Placed } from './render/placed.js';
import { Weather } from './render/weather.js';
import { OpticView } from './render/optic.js';
import { DroneView } from './render/drones.js';
import { BlightView } from './render/blight.js';
import { MatchStats } from './ui/stats.js';
import { TouchControls, isTouchScreen } from './ui/touch.js';
import { Sound } from './render/audio.js';
import { fxRandom } from './render/fxRandom.js';
import { Input } from './ui/input.js';
import { Hud, escapeHtml } from './ui/hud.js';
import { lookOf, patchShaders, decayTheme, DecayView, weakLook } from './render/decay.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SETTINGS_KEY = 'frontier-strike-settings';

async function json(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`could not load ${path}`);
  return r.json();
}

async function loadRules() {
  const [game, classes, modes, bots, factions, mapIndex, text, loadouts, terrain, conditions] = await Promise.all([
    json('rules/game.json'), json('rules/classes.json'), json('rules/modes.json'), json('rules/bots.json'),
    json('rules/factions.json'), json('rules/maps/index.json'), json('rules/text/en-GB.json'), json('rules/loadouts.json'),
    json('rules/terrain.json'), json('rules/conditions.json'),
  ]);
  const looks = { decay: await json('rules/looks/decay.json') };
  const maps = Object.fromEntries(await Promise.all(mapIndex.order.map(async (id) => [id, await json(`rules/maps/${id}.json`)])));
  return { game, classes, modes, bots, factions, maps, mapOrder: mapIndex.order, text, loadouts, terrain, conditions, looks };
}

const rules = await loadRules();
const t = (key, vars) => {
  let s = rules.text[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
};
const colours = rules.factions.order.map((side) => rules.factions.sides[side].colour);

// Settings kept between visits.
const settings = Object.assign({ side: 0, mode: 'conquest', map: 'colony', conditions: 'day', nightVision: false, fov: 75, volume: 0.5, headBob: 'normal', aimMode: 'hold', adsSens: 1, smoothing: false, aimSlow: false, quality: 'high', soldierLook: 'models', look: 'standard', crt: false, showFps: false, bots: 'veteran', classId: 'rifleman', sens: 1, teamSize: 10, loadouts: {} }, (() => {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {}; } catch { return {}; }
})());
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ } };

// Text in the page.
document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
$('title').textContent = t('title');
$('subtitle').textContent = t('subtitle');
document.title = t('title');

// Renderer and scene.
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('test') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
// The look (Standard or Decay, a presentation choice only). Decay changes three.js's shared
// shader pieces, so it has to happen here, before anything is drawn.
const look = lookOf(params, settings.look);
// Weak devices (Low graphics, or a touch screen with little memory) get the lighter Decay.
const weakDevice = settings.quality === 'low' || (matchMedia('(pointer: coarse)').matches && (navigator.deviceMemory ?? 8) <= (rules.looks.decay.weak?.memoryGb ?? 4));
if (look === 'decay' && (weakDevice || params.has('weak'))) rules.looks.decay = weakLook(rules.looks.decay);
const decay = look === 'decay' ? (patchShaders(rules.looks.decay), new DecayView(renderer, rules.looks.decay)) : null;
// Decay's guns are built at a 1997 polygon budget (before any gun is made).
if (decay && rules.looks.decay.guns?.detail) setGunDetail(rules.looks.decay.guns.detail);
// Decay's own art (textures, baked corner lighting, signs and dressing, a painted sky) loads
// only when Decay is chosen, and takes over the painting of every texture before the world is built.
if (decay) {
  decay.art = await import('./render/decayArt.js');
  setPainter((name, opts) => decay.art.paint(name, opts, rules.looks.decay));
  setWeatherEnabled(false);
}
document.documentElement.dataset.look = look;
// Decay's own HUD and menu skin (fps/decay.css, with its pixel font), fetched only in Decay.
if (decay) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'decay.css'; document.head.append(css); }
decay?.setCrt(settings.crt);
decay?.setStill(reduceMotion);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 1500);
camera.rotation.order = 'YXZ';
const viewModel = new ViewModel();
// Sights: reticles in the glass, and the eyepiece view for magnified optics.
const opticView = new OpticView($('optic'), rules.loadouts.optics);
// The zoom level on a sight that has several (X, the touch Zoom button, or the wheel while aiming).
let zoomStep = 0, zoomFor = '', zoomStepsNow = 1;
const fx = new Effects(scene);
const placed = new Placed(scene, colours);
const sound = new Sound();
const weather = new Weather(scene);
const stats = new MatchStats();
// Your weapon torch: one spotlight that follows the camera, in the scene only for dark conditions
// (dimmed when off) so the lighting never changes mid-match and costs nothing by day.
const torchLight = new THREE.SpotLight('#fff0d0', 0, 30, 0.42, 0.55, 1.2);
scene.add(torchLight.target);
const input = new Input(canvas);
// Touch screens get an on-screen stick and buttons during a match.
const touch = isTouchScreen() || params.has('touch') ? new TouchControls($('touch'), input, t) : null;
if (touch) {
  document.body.classList.add('touch');
  // No P key on a phone: a pause button at the top.
  const pb = document.createElement('button');
  pb.className = 'tc-pause'; pb.textContent = t('touch.pause');
  pb.addEventListener('click', () => { if (match && !match.state.over) setPaused(true); });
  $('touch').appendChild(pb);
}
input.sens = settings.sens;
// Touchpad comforts (Settings).
const applyControls = () => { input.aimToggleMode = settings.aimMode === 'toggle'; input.adsSens = settings.adsSens; input.smooth = settings.smoothing ? rules.game.controls.smoothMs : 0; };
applyControls();

if (!rules.maps[settings.map]) settings.map = rules.mapOrder[0];
let world = null, worldMapId = null;
let lastKitText = null;
const rangeHits = new Map();
let rangeSigns = [];
// Light for soldier pictures and torches, shared with the soldier view once it exists.
const lightEnv = { shade: 1, cond: null, torch: null, myTorch: false };
/** The map's look, changed by the weather and time of day (Random shows the plain day on the menu). */
function themeFor(id, condId) {
  const base = rules.maps[id].theme;
  const cond = rules.conditions.conditions[condId];
  const theme = !cond?.theme ? base : { ...base, ...cond.theme, dark: !!cond.dark, sun: { ...base.sun, ...cond.theme.sun }, hemi: { ...base.hemi, ...cond.theme.hemi } };
  return decay ? decayTheme(theme, id, condId, rules.looks.decay) : theme;
}
function showMap(id, condId = settings.conditions) {
  let cond = rules.conditions.conditions[condId] ? condId : 'day';
  // A map that allows only some weather (Lantern Row is always night) shows its own first.
  const allowed = rules.maps[id]?.conditions;
  if (allowed?.length && !allowed.includes(cond)) cond = allowed[0];
  const key = `${id}:${cond}`;
  if (key === worldMapId) return;
  world?.dispose();
  const theme = themeFor(id, cond);
  const gfx = rules.game.graphics[settings.quality] ?? rules.game.graphics.high;
  const look = { ...rules.game.look, clutter: { ...rules.game.look.clutter, scale: gfx.clutter ?? 1 } };
  const built = buildMap(rules.maps[id], rules.terrain);
  world = buildWorld(scene, built, colours, theme, look);
  // A big map needs the camera to see further (its sky and mountains sit further out).
  const m = rules.maps[id], half = Math.hypot((m.grid[0].length * m.tile) / 2, (m.grid.length * m.tile) / 2);
  camera.far = Math.max(1500, 900 + half * 2.2);
  camera.updateProjectionMatrix();
  decay?.afterWorld(world.root, scene, camera, built, theme, `${id}:${cond}`);
  viewModel.setLight(theme);
  weather.scale = rules.game.graphics[settings.quality]?.particles ?? 1;
  weather.set(rules.conditions.conditions[cond], world.lights, sound, reduceMotion);
  const dark = !!rules.conditions.conditions[cond].dark;
  if (dark) scene.add(torchLight); else scene.remove(torchLight);
  placed.useLights(dark);
  fx.setConditions(rules.conditions.conditions[cond]);
  Object.assign(lightEnv, { shade: rules.conditions.conditions[cond].shade ?? 1, cond: rules.conditions.conditions[cond], torch: rules.conditions.torch, myTorch: false });
  worldMapId = key;
  applyGraphics();
}
showMap(settings.map);
let pointViews = [];
let hud = null;

/** Graphics quality: shadows (and their sharpness), screen resolution and how much weather to draw. */
function applyGraphics() {
  const g = rules.game.graphics;
  if (!g[settings.quality]) settings.quality = 'high';
  const q = g[settings.quality];
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixelRatio));
  const shadows = q.shadow > 0;
  if (renderer.shadowMap.enabled !== shadows) {
    renderer.shadowMap.enabled = shadows;
    scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
  }
  const sun = world?.lights?.sun;
  if (sun) {
    sun.castShadow = shadows;
    if (shadows && sun.shadow.mapSize.x !== q.shadow) {
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
    }
  }
  weather.scale = q.particles;
  resize();
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  decay?.resize(w, h);
  opticView.resize(w, h, Math.min(devicePixelRatio, 2));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// Soldiers' sprite sheets, loaded in the background while the menu shows.
const sheets = new Map();
const units = [...new Set(Object.values(rules.factions.sides).flatMap((s) => Object.values(s.classes).flat()))];
let loaded = 0;
const sheetsReady = Promise.all(units.map((u) => loadSheet('assets/sprites', u).then((s) => { sheets.set(u, s); loaded++; showLoading(); })));
function showLoading() {
  const el = $('loading');
  el.hidden = loaded >= units.length;
  el.textContent = `${t('menu.loading')} ${loaded} / ${units.length}`;
  if (loaded >= units.length) drawClassCards();
}
showLoading();
// Soldiers' 3D models (Sprite Forge 3D, the preview look), loaded in the background in three
// distance versions: every soldier's far version first (smallest, so the whole roster shows
// quickly), then the middle ones, then the close-up ones. A unit with no model, or whose files
// fail to load, is drawn from its sprite sheet, as is everyone when Settings asks.
// The Decay look swaps in its own low-poly soldiers (one version, made by
// tools/fps-decay-soldiers.mjs) from the folder named in decay.json.
const decaySoldiers = decay ? rules.looks.decay.soldiers : null;
const MODELS = decaySoldiers?.models ?? 'assets/models/preview';
const models = new Map();
const LOD_FILES = decaySoldiers ? [['near', '.json']] : [['far', '.far.json'], ['mid', '.mid.json'], ['near', '.json']];
fetch(`${MODELS}/index.json`).then((r) => r.json()).then(async (ix) => {
  const have = new Set((ix.units ?? []).map((u) => (typeof u === 'string' ? u : u.id)));
  const wanted = units.filter((u) => have.has(u));
  for (const [level, ext] of LOD_FILES) {
    await Promise.all(wanted.map((u) => fetch(`${MODELS}/${u}${ext}`).then((r) => r.json()).then((m) => {
      models.set(u, { ...(models.get(u) ?? {}), [level]: m });
    }).catch(() => {})));
  }
}).catch(() => {});
const soldierView = new SoldierView(scene, sheets, colours, {
  models,
  squadColour: rules.game.squads?.colour,
  brighten: rules.factions.order.map((side) => rules.factions.sides[side].modelBrighten ?? 1),
  use3d: () => settings.soldierLook !== 'sprites',
  lod: () => (rules.game.graphics[settings.quality] ?? rules.game.graphics.high).soldierLod ?? rules.game.look.soldierLod,
  baseFov: () => settings.fov,
  markGlow: decaySoldiers?.markGlow ?? 0,
  night: decaySoldiers?.night ?? null,
});
const droneView = new DroneView(scene, soldierView.teamColours);
const blightView = new BlightView(scene);
// What a thermal sight sees as hot: soldiers and the blighted.
const warmBodies = { thermal: (on) => [...soldierView.thermal(on), ...blightView.thermal(on)] };
soldierView.env = lightEnv;

// Menu.
function choices(el, items, current, onPick) {
  el.innerHTML = '';
  for (const it of items) {
    const b = document.createElement('button');
    b.textContent = it.label;
    b.classList.toggle('on', it.value === current);
    b.addEventListener('click', () => { onPick(it.value); });
    el.appendChild(b);
  }
}

function portrait(unit) {
  const s = sheets.get(unit);
  if (!s) return '';
  const f = s.meta.frames[s.meta.anims.idle.dirs[2][0]];
  const c = document.createElement('canvas');
  c.width = f[2]; c.height = f[3];
  c.getContext('2d').drawImage(s.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
  return c.toDataURL();
}

function classCards(el, team, current, onPick) {
  el.innerHTML = '';
  const side = rules.factions.sides[rules.factions.order[team]];
  for (const id of rules.classes.order) {
    const c = rules.classes.classes[id];
    const b = document.createElement('button');
    b.classList.toggle('on', id === current);
    const img = portrait(side.classes[id][0]);
    b.innerHTML = `${img ? `<img alt="" src="${img}">` : ''}<strong>${escapeHtml(t(c.nameKey))}</strong><small>${escapeHtml(t(c.blurbKey))}</small>`;
    b.addEventListener('click', () => onPick(id));
    el.appendChild(b);
  }
}

/** Standard or Decay (main menu and Settings). The page reloads, as Decay changes how everything is drawn. */
function switchLook(v) {
  if (v === look) return;
  settings.look = v; saveSettings();
  const q = new URLSearchParams(location.search); q.delete('look');
  location.href = `${location.pathname.replace(/decay\.html$/, '')}${q.toString() ? `?${q}` : ''}`;
}

function drawMenu() {
  choices($('pick-side'), rules.factions.order.map((s, i) => ({ value: i, label: t(rules.factions.sides[s].nameKey) })), settings.side, (v) => { settings.side = v; saveSettings(); drawMenu(); });
  if (rules.maps[settings.map]?.practice) settings.map = rules.mapOrder[0];
  // The look: Standard or Decay. Switching reloads the page (Decay changes how everything is drawn).
  choices($('pick-look'), ['standard', 'decay'].map((v) => ({ value: v, label: t(`look.${v}`) })), look, switchLook);
  choices($('pick-map'), rules.mapOrder.filter((m) => !rules.maps[m].practice).map((m) => ({ value: m, label: t(rules.maps[m].nameKey) })), settings.map, (v) => { settings.map = v; saveSettings(); showMap(v); drawMenu(); });
  if (!['random', ...rules.conditions.order].includes(settings.conditions)) settings.conditions = 'day';
  // A map that allows only some weather (Lantern Row: rainy night) offers only those; the saved
  // choice is kept for the other maps and shown again when you switch back.
  const allowedCond = rules.maps[settings.map]?.conditions?.filter((c) => rules.conditions.conditions[c]);
  const condList = allowedCond?.length ? (allowedCond.length > 1 ? ['random', ...allowedCond] : allowedCond) : ['random', ...rules.conditions.order];
  const condShown = condList.includes(settings.conditions) ? settings.conditions : condList[0];
  choices($('pick-cond'), condList.map((c) => ({ value: c, label: t(c === 'random' ? 'cond.random' : rules.conditions.conditions[c].nameKey) })), condShown, (v) => { settings.conditions = v; saveSettings(); showMap(settings.map); drawMenu(); });
  // A map built for some modes only (Halvard Valley: Conquest and Breakthrough) offers just those.
  const modes = modesFor(settings.map);
  if (!modes.includes(settings.mode)) settings.mode = modes[0];
  choices($('pick-mode'), modes.map((m) => ({ value: m, label: t(rules.modes.modes[m].nameKey) })), settings.mode, (v) => { settings.mode = v; saveSettings(); drawMenu(); });
  $('mode-blurb').textContent = t(rules.modes.modes[settings.mode].blurbKey);
  // Only the sizes the chosen map is built for (its maxTeamSize, 15 when not given).
  const sizes = teamSizesFor(settings.map);
  choices($('pick-size'), sizes.map((n) => ({ value: n, label: t('menu.perSide', { n }) })), sizes.includes(settings.teamSize) ? settings.teamSize : rules.game.teamSize, (v) => { settings.teamSize = v; saveSettings(); drawMenu(); });
  choices($('pick-bots'), rules.bots.order.map((d) => ({ value: d, label: t(rules.bots.difficulty[d].nameKey) })), settings.bots, (v) => { settings.bots = v; saveSettings(); drawMenu(); });
  drawClassCards();
  $('sens').value = settings.sens;
}
function drawClassCards() {
  classCards($('pick-class'), settings.side, settings.classId, (id) => { settings.classId = id; saveSettings(); drawClassCards(); });
  $('open-loadout').textContent = `${t('loadout.edit')}: ${t(rules.classes.classes[settings.classId].nameKey)}`;
}

// Loadouts: chosen per class, kept between visits. Everything is free to pick.
function loadoutFor(classId) { return validLoadout(rules, classId, settings.loadouts?.[classId]); }

/** Five bars that compare weapons (damage, rate of fire, range, handling, magazine), each 0 to 1. */
function weaponStats(w) {
  return [
    ['stat.damage', Math.min(1, (w.damage * w.pellets) / 110)],
    ['stat.rate', Math.min(1, (w.burstRpm ? w.burstRpm * 0.6 : w.rpm) / 1000)],
    ['stat.range', Math.min(1, (w.falloffStart + (w.range - w.falloffStart) * w.falloffMin * 0.5) / 160)],
    ['stat.handling', Math.max(0.05, Math.min(1, 1 - (w.spread.hip - 1.2) / 4.8 - (w.reloadMs - 1500) / 9000 - ((1 - (w.carryMul ?? 1)) * 2)))],
    ['stat.mag', Math.min(1, w.mag / 120)],
  ];
}

let loadoutClass = null, loadoutBack = null;
function openLoadout(classId, back) {
  loadoutClass = classId; loadoutBack = back;
  drawLoadout();
  $('loadout').hidden = false;
}
function drawLoadout() {
  const classId = loadoutClass;
  const opt = rules.loadouts.classes[classId];
  const lo = loadoutFor(classId);
  const save = (change) => { settings.loadouts = { ...settings.loadouts, [classId]: { ...lo, ...change } }; saveSettings(); drawLoadout(); };
  $('lo-title').textContent = `${t('loadout.title')}: ${t(rules.classes.classes[classId].nameKey)}`;
  const cards = (el, list, current, key) => {
    el.innerHTML = '';
    for (const id of list) {
      const w = armed(rules, id, lo.attach?.[id]);
      const b = document.createElement('button');
      b.classList.toggle('on', id === current);
      b.innerHTML = `<strong>${escapeHtml(t(w.nameKey))}</strong><span class="stats">${weaponStats(w).map(([k, v]) => `<span>${escapeHtml(t(k))}</span><b><i style="width:${Math.round(v * 100)}%"></i></b>`).join('')}</span>`;
      b.addEventListener('click', () => save({ [key]: id }));
      el.appendChild(b);
    }
  };
  cards($('lo-weapon'), opt.weapons, lo.weapon, 'weapon');
  cards($('lo-sidearm'), opt.sidearms, lo.sidearm, 'sidearm');
  const cls = rules.classes.classes[classId];
  $('lo-ability').textContent = cls.ability ? t(rules.classes.abilities[cls.ability].nameKey) : t('hud.noAbility');
  choices($('lo-gadget'), opt.gadgets.map((g) => ({ value: g, label: t(rules.loadouts.gadgets[g].nameKey) })), lo.gadget, (v) => save({ gadget: v }));
  const perks = (el, list, slot) => {
    el.innerHTML = '';
    for (const id of list) {
      const p = rules.loadouts.perks[id];
      const b = document.createElement('button');
      b.classList.toggle('on', lo.perks[slot] === id);
      b.innerHTML = `<strong>${escapeHtml(t(p.nameKey))}</strong><small>${escapeHtml(t(p.blurbKey))}</small>`;
      b.addEventListener('click', () => { const ps = [...lo.perks]; ps[slot] = id; save({ perks: ps }); });
      el.appendChild(b);
    }
  };
  perks($('lo-perk0'), rules.loadouts.generalPerks, 0);
  perks($('lo-perk1'), opt.perks, 1);
  drawAttachments(lo, save);
}

// Attachments: pick which gun to work on, then one option (or none) per slot. The gun is drawn beside them.
let attachWhich = 'weapon';
function drawAttachments(lo, save) {
  const at = rules.loadouts.attachments;
  const wid = attachWhich === 'sidearm' ? lo.sidearm : lo.weapon;
  choices($('lo-attach-which'), [
    { value: 'weapon', label: t(rules.classes.weapons[lo.weapon].nameKey) },
    { value: 'sidearm', label: t(rules.classes.weapons[lo.sidearm].nameKey) },
  ], attachWhich, (v) => { attachWhich = v; drawLoadout(); });
  const opts = attachOptions(rules, wid);
  const cur = lo.attach?.[wid] ?? {};
  const el = $('lo-attach-slots');
  el.innerHTML = '';
  for (const slot of at.slots) {
    if (!opts[slot]?.length) continue;
    const row = document.createElement('div');
    row.className = 'lo-slot';
    row.innerHTML = `<h4>${escapeHtml(t(at.slotNames[slot]))}</h4>`;
    const list = document.createElement('div');
    list.className = 'lo-slot-list';
    for (const id of [null, ...opts[slot]]) {
      const b = document.createElement('button');
      b.classList.toggle('on', (cur[slot] ?? null) === id);
      b.innerHTML = id ? `<strong>${escapeHtml(t(`attach.${id}`))}</strong><small>${escapeHtml(t(`attach.${id}.blurb`))}</small>` : `<strong>${escapeHtml(t('attach.none'))}</strong>`;
      b.addEventListener('click', () => save({ attach: { ...lo.attach, [wid]: { ...cur, [slot]: id } } }));
      list.appendChild(b);
    }
    row.appendChild(list);
    el.appendChild(row);
  }
  drawPreview(wid, armed(rules, wid, lo.attach?.[wid]));
}

/** The chosen gun drawn side on, without hands, so each attachment can be seen. */
let preview = null;
function drawPreview(weaponId, w) {
  const canvas = $('lo-preview');
  if (!preview) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: params.has('test') });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height, false);
    const sc = new THREE.Scene();
    sc.environment = gunEnvironment(r);
    sc.add(new THREE.HemisphereLight('#ffe8cc', '#4a3a2c', 0.8));
    const key = new THREE.DirectionalLight('#ffffff', 1.3);
    key.position.set(-1, 2, 2);
    sc.add(key);
    preview = { r, sc, cam: new THREE.PerspectiveCamera(28, canvas.width / canvas.height, 0.01, 20), gun: null };
  }
  const { r, sc, cam } = preview;
  if (preview.gun) sc.remove(preview.gun.group);
  const side = rules.factions.sides[rules.factions.order[settings.side]];
  preview.gun = buildGun(weaponId, w.model, side.viewmodel, { arms: false });
  const g = preview.gun.group;
  g.remove(preview.gun.flash);
  g.rotation.y = -Math.PI / 2;
  sc.add(g);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const half = Math.tan((cam.fov * Math.PI) / 360);
  const dist = Math.max(size.x / (2 * half * cam.aspect), size.y / (2 * half)) * 1.12 + size.z / 2;
  cam.position.set(c.x, c.y + size.y * 0.25, c.z + dist);
  cam.lookAt(c);
  g.updateMatrixWorld(true);
  gunSpace.value.copy(g.matrixWorld).invert();
  r.render(sc, cam);
}
$('lo-done').addEventListener('click', () => { $('loadout').hidden = true; loadoutBack?.(); });
$('open-loadout').addEventListener('click', () => openLoadout(settings.classId, () => drawClassCards()));
for (const id of ['sens', 'sens-pause', 'set-sens']) {
  $(id).addEventListener('input', (e) => {
    settings.sens = Number(e.target.value); input.sens = settings.sens; saveSettings();
    $('sens').value = settings.sens; $('sens-pause').value = settings.sens; $('set-sens').value = settings.sens;
  });
}

// Settings: field of view, volume, graphics quality and a frame counter.
let settingsBack = null;
function openSettings(from) {
  settingsBack = from;
  $(from).hidden = true;
  drawSettings();
  $('settings').hidden = false;
}
function drawSettings() {
  $('set-sens').value = settings.sens;
  $('set-fov').value = settings.fov; $('set-fov-out').textContent = `${settings.fov}`;
  $('set-volume').value = settings.volume;
  $('set-fps').checked = !!settings.showFps;
  choices($('set-render-look'), ['standard', 'decay'].map((v) => ({ value: v, label: t(`look.${v}`) })), look, switchLook);
  $('set-crt').checked = !!settings.crt;
  $('set-crt-row').hidden = !decay;
  const g = rules.game.graphics;
  choices($('set-aim-mode'), ['hold', 'toggle'].map((v) => ({ value: v, label: t(`settings.aimMode.${v}`) })), settings.aimMode, (v) => { settings.aimMode = v; saveSettings(); applyControls(); drawSettings(); });
  const as = rules.game.controls.adsSens;
  Object.assign($('set-ads-sens'), { min: as.min, max: as.max, step: as.step, value: settings.adsSens });
  $('set-smooth').checked = settings.smoothing;
  $('set-aim-slow').checked = settings.aimSlow;
  choices($('set-bob'), Object.keys(rules.game.headBob.levels).map((v) => ({ value: v, label: t(`settings.bob.${v}`) })), settings.headBob, (v) => { settings.headBob = v; saveSettings(); drawSettings(); });
  choices($('set-quality'), g.order.map((q) => ({ value: q, label: t(`quality.${q}`) })), settings.quality, (v) => { settings.quality = v; saveSettings(); applyGraphics(); drawSettings(); });
  $('set-quality-blurb').textContent = t(`quality.${settings.quality}.blurb`);
  choices($('set-look'), ['models', 'sprites'].map((v) => ({ value: v, label: t(`settings.look.${v}`) })), settings.soldierLook, (v) => { settings.soldierLook = v; saveSettings(); drawSettings(); });
}
$('set-ads-sens').addEventListener('input', (e) => { settings.adsSens = Number(e.target.value); saveSettings(); applyControls(); });
$('set-smooth').addEventListener('change', (e) => { settings.smoothing = e.target.checked; saveSettings(); applyControls(); });
$('set-aim-slow').addEventListener('change', (e) => { settings.aimSlow = e.target.checked; saveSettings(); });
$('set-fov').addEventListener('input', (e) => { settings.fov = Number(e.target.value); $('set-fov-out').textContent = `${settings.fov}`; saveSettings(); });
$('set-volume').addEventListener('input', (e) => { settings.volume = Number(e.target.value); sound.setVolume(settings.volume); saveSettings(); });
$('set-crt').addEventListener('change', (e) => { settings.crt = e.target.checked; saveSettings(); decay?.setCrt(settings.crt); });
$('set-fps').addEventListener('change', (e) => { settings.showFps = e.target.checked; saveSettings(); $('fps-counter').hidden = !settings.showFps; });
$('open-settings').addEventListener('click', () => openSettings('menu'));
$('pause-settings').addEventListener('click', () => openSettings('pause'));
$('settings-done').addEventListener('click', () => { $('settings').hidden = true; if (settingsBack) $(settingsBack).hidden = false; });
sound.setVolume(settings.volume);
$('fps-counter').hidden = !settings.showFps;
drawMenu();

// The match.
let match = null; // { state, map, bots, playerId }
let paused = false;
let frozen = false; // tests only: stop the clock so a staged scene can be photographed
let deathClass = null, deathSpawn = 'base', wantDeploy = false, deathShown = false;
let acc = 0, last = performance.now();
let eyeY = 1.6;
// Head bob: the phase counts footsteps (a whole number on each footfall), amp eases in and out.
let landDip = 0, bobPhase = 0, bobAmp = 0, myStepCount = 0, sprintK = 0, bobLean = 0;

async function startMatch() {
  sound.start();
  $('deploy').disabled = true;
  await sheetsReady;
  $('deploy').disabled = false;
  const seed = params.has('seed') ? seedFrom(params.get('seed')) : (Date.now() >>> 0);
  const { state, map } = createMatch(rules, { seed, mode: settings.mode, map: settings.map, conditions: settings.conditions, playerTeam: rules.modes.modes[settings.mode]?.blight ? 0 : settings.side, playerClass: settings.classId, playerLoadout: loadoutFor(settings.classId), playerName: t('you'), teamSize: teamSizesFor(settings.map).includes(settings.teamSize) ? settings.teamSize : rules.game.teamSize, botDamageMul: rules.bots.difficulty[settings.bots]?.damageMul ?? 1 });
  showMap(state.mapId, state.conditionId);
  hud = new Hud(t, rules, map, colours);
  document.body.classList.toggle('blight-mode', !!state.blight);
  $('shop').hidden = true; lastShopHtml = ''; lastBlightHtml = '';
  const bots = createBots(state, rules, map, settings.bots);
  placed.reset();
  stats.reset();
  rangeHits.clear();
  if (hud) hud.rangeNote = null;
  for (const sg of rangeSigns) scene.remove(sg);
  rangeSigns = [];
  const mode = rules.modes.modes[state.modeId];
  if (mode.practice) {
    // Distance boards behind each pair of targets.
    for (const d of mode.targets) {
      const tg = state.soldiers.find((x) => x.dummy && x.name === `${d} m`);
      if (!tg) continue;
      const c = document.createElement('canvas'); c.width = 128; c.height = 64;
      const g = c.getContext('2d');
      g.fillStyle = 'rgba(20,20,20,0.85)'; g.fillRect(0, 0, 128, 64);
      g.fillStyle = '#ffd24a'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t('range.sign', { m: d }), 64, 34);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
      sp.position.set(tg.anchor.x + 1.5, tg.y + 3, tg.anchor.z - 3);
      sp.scale.set(2.4, 1.2, 1);
      scene.add(sp);
      rangeSigns.push(sp);
    }
  }
  lastCallout = -1e9; calledFor.clear();
  $('end-summary').innerHTML = '';
  world.refresh(map);
  decay?.afterWorld(world.root, scene, camera, map);
  for (const pv of pointViews) scene.remove(pv.group);
  pointViews = buildPoints(scene, state.points, '#bdb7ab');
  decay?.afterPoints(pointViews.map((pv) => pv.group));
  match = { state, map, bots, playerId: state.playerId };
  const me = player();
  input.reset(me.yaw);
  input.enabled = true;
  hud.drawFeed();
  $('menu').hidden = true;
  $('board').hidden = true;
  $('death').hidden = true;
  $('pause').hidden = true;
  $('hud').hidden = false;
  applyNightVision();
  paused = false; deathShown = false; wantDeploy = false;
  deathClass = settings.classId; deathSpawn = 'base';
  acc = 0; last = performance.now();
  input.lock();
  window.__fps = { get state() { return match?.state; }, rules, input, forceStep: (n) => { for (let i = 0; i < n; i++) tick(); }, drawNow: () => { decay?.begin(); draw(16, performance.now()); decay?.present(); }, look, renderer, lineClear, groundAt, hud: () => hud, match: () => match, fx: () => fx, world: () => world, freeze: (on) => { frozen = on; }, soldiers: () => soldierView, camera: () => camera, scene: () => scene, viewModel: () => viewModel, decay };
}
$('deploy').addEventListener('click', startMatch);

function player() { return match?.state.soldiers.find((s) => s.id === match.playerId); }

/**
 * Footsteps from everyone close enough to hear: a step every stride, louder
 * sprinting, softer crouched, silent crawling or with the Light step perk at
 * half. On decks and ladders a hollow clank.
 */
const strides = new Map();
/** How far a soldier goes in one step (a footstep sound, and one dip of your head bob). */
const strideOf = (s) => (s.climbing ? 0.45 : s.sprinting ? 1.9 : s.stance === 'crouch' ? 1.1 : 1.5);

/**
 * Head bob: your eye rises and falls with each step (lowest as the foot lands, in time with
 * the footstep sound), sways side to side, tilts towards the stepping foot and nods on each
 * footfall; sprinting makes it bigger and widens the view a little, and strafing leans you
 * into the turn. Numbers in game.json headBob; scaled by the Head bob setting, small while
 * aiming, off with reduced motion. Presentation only.
 */
function headBob(me, dtMs) {
  const hb = rules.game.headBob, level = hb.levels[settings.headBob] ?? hb.levels.normal;
  const ease = Math.min(1, dtMs / 1000 * hb.ease);
  const on = !reduceMotion && level > 0 && me.alive && !me.downed;
  const walking = on && me.grounded && !me.climbing && me.moving > 0.5;
  bobAmp += ((walking ? Math.min(1, me.moving / 4) : 0) - bobAmp) * ease;
  sprintK += ((walking && me.sprinting ? 1 : 0) - sprintK) * ease;
  // Sideways speed against where you face, for the lean into a strafe.
  const sec = match.state.dt / 1000, c = Math.cos(input.yaw), sn = Math.sin(input.yaw);
  const lat = on ? ((me.x - me.px) * c - (me.z - me.pz) * sn) / sec : 0;
  bobLean += (-Math.max(-1, Math.min(1, lat / 6)) * hb.lean - bobLean) * ease;
  bobPhase = (myStepCount + (strides.get(me.id) ?? 0) / strideOf(me)) * Math.PI;
  const lerp = (k) => hb.walk[k] + (hb.sprint[k] - hb.walk[k]) * sprintK;
  const m = bobAmp * level * (me.stance === 'crouch' ? hb.crouchMul : 1) * (1 - viewModel.adsT * (1 - hb.aimMul));
  const lift = Math.abs(Math.sin(bobPhase)), sway = Math.sin(bobPhase) * lerp('side') * m;
  const deg = Math.PI / 180;
  return {
    x: sway * c, z: -sway * sn,
    y: (lift - 0.5) * lerp('up') * m,
    roll: (Math.sin(bobPhase) * lerp('roll') * m + bobLean * level * (1 - viewModel.adsT)) * deg,
    nod: (0.5 - lift) * lerp('nod') * m * deg,
    fovAdd: hb.sprint.fovAdd * sprintK * bobAmp * Math.min(1, level) * (1 - viewModel.adsT),
  };
}

function footsteps(state, map, me) {
  sound.listen(me.x, me.z, input.yaw);
  for (const s of state.soldiers) {
    if (!s.alive || s.downed) continue;
    const moved = Math.hypot(s.x - s.px, s.z - s.pz) + (s.climbing ? Math.abs(s.y - s.py) : 0);
    if (!s.grounded && !s.climbing) continue;
    const acc = (strides.get(s.id) ?? 0) + moved;
    const stride = strideOf(s);
    if (acc < stride) { strides.set(s.id, acc); continue; }
    strides.set(s.id, 0);
    if (s.id === me.id) myStepCount++;
    if (s.stance === 'prone') continue;
    const d = Math.hypot(s.x - me.x, s.z - me.z);
    if (d > 28) continue;
    const loud = (s.sprinting ? 1.3 : s.stance === 'crouch' ? 0.45 : 0.85) * (s.mods?.hearMul ?? 1) * (s.id === me.id ? 0.6 : 1);
    const metal = s.climbing || s.y - groundAt(map, s.x, s.z) > 0.25;
    sound.step(s.x, s.z, loud, metal);
  }
}

function tick() {
  const { state, map, bots } = match;
  const cmds = new Map();
  botCommands(bots, state, cmds);
  const me = player();
  if (me.alive) {
    const c = input.command();
    if (pendingRedeploy) { c.redeploy = pendingRedeploy; pendingRedeploy = null; }
    if (pendingBuy) { c.buy = pendingBuy; pendingBuy = null; }
    if (pendingOrder) { c.squadOrder = pendingOrder; pendingOrder = null; }
    cmds.set(me.id, c);
  }
  else if (wantDeploy) { cmds.set(me.id, { deploy: { classId: deathClass, spawn: deathSpawn, loadout: loadoutFor(deathClass) } }); }
  const wasAlive = me.alive;
  const wasReloading = me.reloadMs > 0;
  step(state, rules, map, cmds);
  if (me.alive && !wasReloading && me.reloadMs > 0) sound.reload(me.reloadMs);
  footsteps(state, map, me);
  if (!wasAlive && me.alive) {
    wantDeploy = false; deathShown = false;
    $('death').hidden = true;
    settings.classId = me.classId; saveSettings();
    input.reset(me.yaw);
    input.lock();
  }
  stats.record(state, rules, me);
  handleEvents(state, me);
  callouts(state, bots, me);
}

/** Your team's bots call out new contacts in the feed (one every few seconds at most). */
let lastCallout = -1e9;
const calledFor = new Map();
function callouts(state, bots, me) {
  if (state.timeMs - lastCallout < rules.bots.brain.calloutEveryMs) return;
  for (const s of state.soldiers) {
    if (!s.isBot || s.team !== me.team || !s.alive || s.downed) continue;
    const b = bots.brains.get(s.id);
    if (!b || b.enemy < 0 || calledFor.get(s.id) === b.contactAt) continue;
    calledFor.set(s.id, b.contactAt);
    const foe = state.soldiers.find((o) => o.id === b.enemy);
    if (!foe || !foe.alive) continue;
    const p = state.points.map((q) => ({ q, d: Math.hypot(q.x - foe.x, q.z - foe.z) })).sort((a, c) => a.d - c.d)[0];
    let where;
    if (p && p.d < 18) where = t('callout.near', { id: p.q.id });
    else {
      const dx = foe.x - s.x, dz = foe.z - s.z;
      where = t(Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'callout.east' : 'callout.west') : (dz > 0 ? 'callout.south' : 'callout.north'));
    }
    hud.addFeed(t('callout.contact', { name: hud.name(s, me), cls: escapeHtml(t(rules.classes.classes[foe.classId].nameKey)), where: escapeHtml(where) }));
    lastCallout = state.timeMs;
    return;
  }
}

// A brief shake of the view when you are hit or a bullet cracks past. It only moves the camera
// a centimetre or two, never turns it, so the crosshair and sight stay on the true aim.
const punch = { shake: 0 };
const jolt = fxRandom(77);
let heartbeatMs = 0;

/** Angle of a point from where you look, clockwise in radians (0 is straight ahead). */
function angleFrom(me, x, z) {
  const dx = x - me.x, dz = z - me.z;
  const yaw = input.yaw;
  return Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), -dx * Math.sin(yaw) - dz * Math.cos(yaw));
}

/** How close a shot's line came to your head. */
function missDistance(e, me, eye) {
  const ax = e.x, ay = e.y, az = e.z, bx = e.ex - ax, by = e.ey - ay, bz = e.ez - az;
  const len2 = bx * bx + by * by + bz * bz || 1;
  const k = Math.max(0, Math.min(1, ((me.x - ax) * bx + (eye - ay) * by + (me.z - az) * bz) / len2));
  return Math.hypot(ax + bx * k - me.x, ay + by * k - eye, az + bz * k - me.z);
}

/** Blood on the ground under a soldier who was hit, and on whatever is just behind them. */
function bloodStains(target, e) {
  const { at } = e;
  const map = match.map;
  const size = Math.min(1.3, 0.45 + e.amount / 60);
  const gx = target.x + at.dx * 0.5, gz = target.z + at.dz * 0.5;
  fx.blood(gx, target.y + 0.01, gz, 0, 1, 0, size);
  const t = raycast(map, at.x, at.y, at.z, at.dx, at.dy, at.dz, 2.6);
  if (t >= 2.6) return;
  const px = at.x + at.dx * t, py = at.y + at.dy * t, pz = at.z + at.dz * t;
  const g = groundAt(map, px, pz);
  if (py < g + 0.08) { fx.blood(px, g + 0.01, pz, 0, 1, 0, size * 0.8); return; }
  // Which face of the tile was struck: its top, or the side nearest the hit.
  const T = map.tile, ix = px + at.dx * 0.02, iz = pz + at.dz * 0.02;
  const c = Math.floor(ix / T), r = Math.floor(iz / T);
  const top = heightAt(map, ix, iz);
  let n;
  if (py >= top - 0.04) n = [0, 1, 0];
  else {
    const faces = [[px - c * T, [-1, 0, 0]], [(c + 1) * T - px, [1, 0, 0]], [pz - r * T, [0, 0, -1]], [(r + 1) * T - pz, [0, 0, 1]]];
    faces.sort((a, b) => a[0] - b[0]);
    n = faces[0][1];
  }
  fx.blood(px, py, pz, n[0], n[1], n[2], size * (0.8 + Math.abs(at.dy)));
}

function handleEvents(state, me) {
  let coverChanged = false;
  for (const e of state.events) {
    const s = e.id !== undefined ? state.soldiers.find((x) => x.id === e.id) : null;
    if (e.type === 'shot') {
      const w = weaponOf(rules, s);
      if (e.pellet === 0) {
        if (s.id === me.id) {
          viewModel.fired(w.kick, e.flash ?? 1);
          decay?.muzzleFlash(e.flash ?? 1);
          // Your own flash lights the world round you (the flash itself is drawn on your gun).
          const ahead = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
          fx.muzzle(camera.position.x + ahead.x * 0.9, camera.position.y - 0.15, camera.position.z + ahead.z * 0.9, e.flash ?? 1, false);
        } else {
          // Everyone else's flash at the mouth of their gun: in front of the eye, a little low.
          const len = Math.hypot(e.ex - e.x, e.ez - e.z) || 1;
          fx.muzzle(e.x + (e.ex - e.x) / len * 0.6, e.y - 0.18, e.z + (e.ez - e.z) / len * 0.6, e.flash ?? 1);
        }
        if (s.id === me.id) sound.shot(w.model.kind, 0, e.silent, 0, false, w.calibre);
        else sound.shotAt(w.model.kind, s.x, s.z, e.silent, w.calibre);
      }
      if (s.id === me.id) {
        // Your own tracer starts at the gun, a little right of and below your eye.
        const fwd = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
        const right = new THREE.Vector3(1, 0, 0).applyEuler(camera.rotation);
        const o = camera.position.clone().addScaledVector(fwd, 0.6).addScaledVector(right, me.ads ? 0 : 0.18).add(new THREE.Vector3(0, -0.12, 0));
        if (e.pellet === 0 || e.pellet % 3 === 0) fx.tracer(o.x, o.y, o.z, e.ex, e.ey, e.ez);
      } else if (e.pellet === 0) fx.tracer(e.x, e.y - 0.15, e.z, e.ex, e.ey, e.ez);
      if (!e.hit && (e.pellet === 0 || e.pellet % 3 === 0)) fx.puff(e.ex, e.ey, e.ez, '#9c7254', 3, 0.6);
      // Enemy fire that just missed you: a crack and a faint streak from the shooter's side.
      if (e.pellet === 0 && me.alive && s.team !== me.team) {
        const eye = eyeOf(rules, me);
        const endNear = Math.hypot(e.ex - me.x, e.ez - me.z) < 0.8;
        if (!(e.hit && endNear) && missDistance(e, me, eye) < 1.4) {
          sound.whizz(sound.place(s.x, s.z).pan);
          hud.marker(angleFrom(me, s.x, s.z), 'near');
          punch.shake = Math.max(punch.shake, 0.25);
        }
      }
    }
    if (e.type === 'hit') {
      soldierView.flash(e.id);
      if (e.by === me.id && e.id !== me.id) { hud.showHit(false); sound.hitMarker(e.head); }
      // Firing range: how far, how much, and how many hits it took.
      if (e.by === me.id && s?.dummy) {
        rangeHits.set(s.id, (rangeHits.get(s.id) ?? 0) + 1);
        const m = Math.round(Math.hypot(s.x - me.x, s.z - me.z));
        hud.rangeNote = t(e.head ? 'range.hitHead' : 'range.hit', { dmg: Math.round(e.amount), m });
        if (!s.alive || s.hp <= 0) { hud.rangeNote = t('range.down', { n: rangeHits.get(s.id), m }); rangeHits.delete(s.id); }
      }
      if (e.id === me.id) {
        const from = state.soldiers.find((x) => x.id === e.by);
        hud.hurtFlash(e.amount);
        if (from) hud.marker(angleFrom(me, from.x, from.z), 'hit', e.amount);
        sound.hurt(e.amount);
        // Flinch: being hit nudges your real aim a little (so what you see is always where you shoot).
        if (!reduceMotion) {
          input.pitch = Math.min(rules.game.lookPitchMax, input.pitch + 0.006 + e.amount * 0.0003);
          input.yaw += (jolt() - 0.5) * 0.012;
          punch.shake = 1;
        }
      }
      if (s) fx.puff(s.x, s.y + heightOf(rules, s) * 0.85, s.z, '#ffcf7a', 2, 0.5);
      if (s && e.at) bloodStains(s, e);
    }
    if (e.type === 'kill' || e.type === 'down') {
      // A soldier put down wounded counts as the kill; finishing or bleeding out later is not shown again.
      const killer = state.soldiers.find((x) => x.id === e.by);
      if (!e.wasDown) {
        if (killer) hud.addFeed(t(e.type === 'down' ? 'feed.downed' : 'feed.killed', { a: hud.name(killer, me), b: hud.name(s, me) }));
        if (e.by === me.id && e.id !== me.id) { hud.showHit(true); sound.kill(e.head); }
      }
    }
    if (e.type === 'revive') {
      const by = state.soldiers.find((x) => x.id === e.by);
      if (by) hud.addFeed(t('feed.revived', { a: hud.name(by, me), b: hud.name(s, me) }));
      fx.ring(s.x, s.z, 1.5, '#7cc152');
    }
    // Your squad's new orders, in the feed.
    if (e.type === 'squadOrder' && e.squad === me.squad) {
      const by = state.soldiers.find((x) => x.id === e.by);
      if (by) hud.addFeed(t('feed.squadOrder', { name: hud.name(by, me), order: escapeHtml(e.order === 'follow' ? t('squad.order.regroup') : t(`squad.order.${e.order}`, { id: e.point })) }));
    }
    if (e.type === 'medicComing' && e.id === me.id && me.downed) {
      const by = state.soldiers.find((x) => x.id === e.by);
      if (by) hud.addFeed(t('feed.medicComing', { a: hud.name(by, me) }));
      sound.tone?.('sine', 660, 990, 0, 0.18, 0.2);
    }
    if ((e.type === 'drown' || e.type === 'oobDeath') && s) hud.addFeed(t(e.type === 'drown' ? 'feed.drowned' : 'feed.leftArea', { a: hud.name(s, me) }));
    if (e.type === 'oob' && e.id === me.id) sound.tone?.('square', 520, 380, 0, 0.25, 0.2);
    if (e.type === 'smoke') fx.smoke(e.x, e.z, e.r);
    if (e.type === 'place' || e.type === 'rally') sound.click();
    if (e.type === 'build' || e.type === 'break') coverChanged = true;
    if (e.type === 'break') { fx.puff(e.x, e.y, e.z, '#b9a58a', 10, 1.4); sound.boomAt(e.x, e.z, 25); }
    if (e.type === 'land' && e.id === me.id && e.drop > 1.2) punch.shake = Math.max(punch.shake, Math.min(1, e.drop * 0.2));
    if (e.type === 'land' && e.id === me.id && e.drop > 0.3) { sound.land(e.drop); landDip = Math.min(0.12, 0.03 + e.drop * 0.02); }
    if (e.type === 'jump' && e.id === me.id) sound.jump();
    if (e.type === 'plant') { hud.addFeed(escapeHtml(t('round.planted', { site: e.site }))); sound.click(); }
    if (e.type === 'defuse') hud.addFeed(escapeHtml(t('round.defused')));
    if (e.type === 'roundEnd') {
      const side = t(rules.factions.sides[state.teams[e.winner].side].nameKey);
      hud.addFeed(`<strong>${escapeHtml(t(`round.end.${e.why}`, { side }))}</strong>`);
      hud.banner(t(`round.end.${e.why}`, { side }), 4000);
    }
    if (e.type === 'roundStart') {
      const vipMode = rules.modes.modes[state.modeId].vip;
      hud.banner(t(state.round.attackers === me.team ? (vipMode ? 'vip.youEscort' : 'round.youAttack') : (vipMode ? 'vip.youHunt' : 'round.youDefend'), { n: e.n }), 3500);
      if (deathShown) { $('death').hidden = true; deathShown = false; input.reset(me.yaw); input.lock(); }
    }
    // Recon drone: up into the air looking down; home again to the soldier's own view.
    if (e.type === 'droneUp' && e.owner === me.id) { input.pitch = rules.loadouts.gadgets.drone.startPitch; sound.tone?.('sawtooth', 180, 420, 0, 0.5, 0.12); }
    if (e.type === 'droneEnd') {
      if (e.owner === me.id) { input.yaw = me.yaw; input.pitch = me.pitch ?? 0; }
      if (e.why === 'shot') { fx.explosion(e.x, e.y, e.z, 1); sound.boomAt(e.x, e.z, 10); const o = state.soldiers.find((x) => x.id === e.owner); if (o) hud.addFeed(t('feed.droneDown', { who: hud.name(o, me) })); }
    }
    // Blight: waves, bursts and sentry guns.
    if (e.type === 'waveStart') { hud.banner(t('blight.waveStart', { n: e.wave, count: e.count }), 3000); sound.tone?.('sawtooth', 110, 70, 0, 1.2, 0.25); }
    if (e.type === 'waveEnd') { hud.banner(t('blight.waveEnd', { n: e.wave }), 3500); sound.tone?.('sine', 520, 780, 0, 0.5, 0.2); }
    if (e.type === 'burst') { fx.explosion(e.x, e.y, e.z, e.r); fx.puff?.(e.x, e.y, e.z, '#9fdc5a', 10, 2); sound.boomAt(e.x, e.z); }
    if (e.type === 'sentryShot') { fx.tracer(e.x, e.y, e.z, e.ex, e.ey, e.ez); sound.shotAt('lmg', e.x, e.z, false, 'medium'); }
    if (e.type === 'ping' && s && s.team === me.team) { fx.ring(e.x, e.z, 8, '#4fd0ff'); sound.tone?.('sine', 1400, 900, 0, 0.25, 0.25); }
    if (e.type === 'mineClick') sound.tone?.('square', 2200, 2200, 0, 0.06, 0.2);
    if (e.type === 'sectorFall') hud.addFeed(e.last ? escapeHtml(t('feed.sectorLast')) : escapeHtml(t('feed.sectorFall', { n: e.sector, ids: e.next.join(', ') })));
    if (e.type === 'capture') hud.addFeed(t('feed.captured', { side: `<span class="t${e.team}">${escapeHtml(t(rules.factions.sides[state.teams[e.team].side].nameKey))}</span>`, id: e.point }));
    if (e.type === 'explode') { fx.explosion(e.x, e.y, e.z, e.r); sound.boomAt(e.x, e.z); }
    if (e.type === 'heal') fx.ring(e.x, e.z, e.r, '#7cc152');
    if (e.type === 'resupply') fx.ring(e.x, e.z, e.r, '#e0a13a');
    if (e.type === 'end') endMatch();
  }
  if (coverChanged) { world.refresh(match.map); decay?.afterWorld(world.root, scene, camera, match.map); hud.miniBg = hud.paintMinimap(); }
}

function endMatch() {
  input.enabled = false;
  input.unlock();
  const s = match.state;
  let title = s.winner >= 0 ? t('end.won', { side: t(rules.factions.sides[s.teams[s.winner].side].nameKey) }) : t('end.draw');
  // Blight: how far you got, and your best on this map.
  if (s.blight) {
    settings.blightBest ??= {};
    const was = settings.blightBest[s.mapId] ?? 0, wave = s.blight.wave;
    if (wave > was) { settings.blightBest[s.mapId] = wave; saveSettings(); }
    title = `${t('blight.over', { n: wave })}. ${wave > was ? t('blight.newBest') : t('blight.best', { n: Math.max(was, wave) })}`;
  }
  shopOpen(false);
  hud.board(s, player(), title, true);
  $('end-summary').innerHTML = stats.summaryHtml(s, rules, t, (x, me) => hud.name(x, me), player());
  $('board').hidden = false;
  $('death').hidden = true;
}

function showDeath(me) {
  const s = match.state;
  deathShown = true;
  input.unlock();
  // Blight: no choosing where to come back; the fallen return when the wave is held.
  if (s.blight) {
    $('death-title').textContent = t('blight.down');
    $('death-recap').innerHTML = stats.recapHtml(s, rules, t, (x, m) => hud.name(x, m), me);
    return;
  }
  const killer = s.soldiers.find((x) => x.id === me.killedBy);
  $('death-title').innerHTML = killer ? t('death.killedBy', { name: hud.name(killer, me) }) : escapeHtml(t('death.died'));
  $('death-recap').innerHTML = stats.recapHtml(s, rules, t, (x, m) => hud.name(x, m), me);
  classCards($('death-class'), me.team, deathClass, (id) => { deathClass = id; showDeath(me); });
  $('death-loadout').textContent = `${t('loadout.edit')}: ${t(rules.classes.classes[deathClass].nameKey)}`;
  $('death-loadout').onclick = () => openLoadout(deathClass, () => showDeath(me));
  const opts = spawnOptions(s, rules, me.team, me);
  if (!opts.includes(deathSpawn)) deathSpawn = 'base';
  const label = (o) => {
    if (o === 'base') return t('spawn.base');
    if (o.startsWith('rally:')) return t('spawn.rally');
    if (o.startsWith('squad:')) {
      const m = s.soldiers.find((x) => `squad:${x.id}` === o);
      return t('spawn.squad', { name: m?.name ?? '', squad: t(squadOf(s, me)?.nameKey ?? '') });
    }
    return t('spawn.point', { id: o });
  };
  choices($('death-spawn'), opts.map((o) => ({ value: o, label: label(o) })), deathSpawn, (v) => { deathSpawn = v; showDeath(me); });
  drawDeployMap(s, me, opts);
  // Round modes: you come back at your base next round, so there is nowhere to choose.
  $('death-map').hidden = !!s.round; $('death-spawn').hidden = !!s.round;
  $('death').hidden = false;
}
$('respawn').addEventListener('click', () => { wantDeploy = true; sound.start(); });

/** Where each spawn choice is on the map: your base, held points and rally beacons. */
function spawnSpot(s, team, o) {
  if (o === 'base') {
    const list = match.map.spawns[team];
    return { x: list.reduce((a, p) => a + p.x, 0) / list.length, z: list.reduce((a, p) => a + p.z, 0) / list.length };
  }
  if (o.startsWith('rally:')) return s.beacons.find((b) => `rally:${b.id}` === o);
  if (o.startsWith('squad:')) return s.soldiers.find((x) => `squad:${x.id}` === o);
  return s.points.find((p) => p.id === o);
}

/** The deploy map on the death screen: click a marker to choose where to come back in. */
function drawDeployMap(s, me, opts) {
  const c = $('death-map'), g = c.getContext('2d');
  const map = match.map, sx = c.width / map.width, sz = c.height / map.depth;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(16,18,22,0.85)'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(hud.miniBg, 0, 0, c.width, c.height);
  for (const p of s.points) {
    g.strokeStyle = p.owner >= 0 ? colours[p.owner] : '#bbb'; g.lineWidth = 2;
    g.beginPath(); g.arc(p.x * sx, p.z * sz, p.r * sx, 0, Math.PI * 2); g.stroke();
  }
  c.spots = opts.map((o) => ({ o, at: spawnSpot(s, me.team, o) })).filter((q) => q.at);
  for (const { o, at } of c.spots) {
    const x = at.x * sx, y = at.z * sz, on = o === deathSpawn;
    g.fillStyle = on ? '#ffd24a' : colours[me.team];
    g.strokeStyle = '#fff'; g.lineWidth = on ? 3 : 1.5;
    g.beginPath(); g.arc(x, y, on ? 11 : 8, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(o === 'base' ? 'H' : o.startsWith('rally:') ? 'R' : o.startsWith('squad:') ? t('spawn.squadShort') : o, x, y);
  }
  // Where you fell.
  g.strokeStyle = '#ff5a4a'; g.lineWidth = 2;
  const fx0 = me.x * sx, fz0 = me.z * sz;
  g.beginPath(); g.moveTo(fx0 - 5, fz0 - 5); g.lineTo(fx0 + 5, fz0 + 5); g.moveTo(fx0 + 5, fz0 - 5); g.lineTo(fx0 - 5, fz0 + 5); g.stroke();
}
$('death-map').addEventListener('click', (e) => {
  const c = $('death-map'), r = c.getBoundingClientRect();
  const x = (e.clientX - r.left) * c.width / r.width, y = (e.clientY - r.top) * c.height / r.height;
  const map = match?.map;
  if (!map || !c.spots) return;
  let best = null, bd = 30;
  for (const q of c.spots) {
    const d = Math.hypot(q.at.x * c.width / map.width - x, q.at.z * c.height / map.depth - y);
    if (d < bd) { bd = d; best = q; }
  }
  if (best) { deathSpawn = best.o; showDeath(player()); }
});

function setPaused(on) {
  paused = on;
  $('pause').hidden = !on;
  $('sens-pause').value = settings.sens;
  $('pause-loadout').hidden = !rules.modes.modes[match?.state.modeId]?.practice;
  if (on) { input.fire = false; input.sprintLatched = false; }
}
input.onLock = (locked) => {
  if (!match || match.state.over) return;
  const me = player();
  $('click-to-play').hidden = locked || !me.alive || paused;
  if (!locked && me.alive && !params.has('test')) setPaused(true);
};
$('click-to-play').textContent = t('hud.clickToPlay');
$('resume').addEventListener('click', () => { setPaused(false); input.lock(); last = performance.now(); });
$('quit').addEventListener('click', () => { setPaused(false); toMenu(); });
// Firing range: change your kit from the pause menu and get it on the spot.
let pendingRedeploy = null;
$('pause-loadout').addEventListener('click', () => {
  $('pause').hidden = true;
  openLoadout(player().classId, () => { pendingRedeploy = { classId: loadoutClass, loadout: loadoutFor(loadoutClass) }; $('pause').hidden = false; });
});
$('again').addEventListener('click', startMatch);
$('to-menu').addEventListener('click', toMenu);
input.onLook = (dx, dy) => viewModel.look(dx, dy);
input.onWheelAim = (dir) => {
  if (zoomStepsNow < 2) return false;
  zoomStep = Math.max(0, Math.min(zoomStepsNow - 1, zoomStep + (dir < 0 ? 1 : -1)));
  return true;
};
input.onKey = (code, down) => {
  if (!match) return;
  if (code === 'Tab') {
    if (down) { hud.board(match.state, player(), t(rules.modes.modes[match.state.modeId].nameKey), false); $('board').hidden = false; }
    else if (!match.state.over) $('board').hidden = true;
  }
  if (down && (code === 'Space' || code === 'Enter') && !player().alive && player().respawnMs <= 0) wantDeploy = true;
  // N: night vision on or off (how you see only; it changes nothing in the match).
  if (down && code === 'KeyU' && match.state.blight && player().alive) { shopOpen($('shop').hidden); return; }
  // V: as squad leader, order your squad to attack (or defend, if your side holds it) the point you are looking towards.
  if (down && code === 'KeyV' && player().alive) pendingOrder = orderFor(match.state, player());
  if (down && code === 'KeyN') { settings.nightVision = !settings.nightVision; saveSettings(); applyNightVision(); }
  if (down && code === 'KeyP' && !match.state.over && player().alive) {
    if (paused) { setPaused(false); input.lock(); last = performance.now(); } else { setPaused(true); input.unlock(); }
  }
};

/** Modes offered on a map: those it lists (any when it lists none), and the firing range always. */
function modesFor(mapId) {
  const only = rules.maps[mapId]?.modes;
  return rules.modes.order.filter((m) => !only || only.includes(m) || rules.modes.modes[m].practice);
}

/** Team sizes offered on a map: up to its maxTeamSize (15 when not given). */
function teamSizesFor(mapId) {
  const most = rules.maps[mapId]?.maxTeamSize ?? 15;
  return rules.game.teamSizes.filter((n) => n <= most);
}

let pendingOrder = null;
/** The open point nearest to where you are looking, as an order: defend it if your side holds it, else attack it. */
function orderFor(state, me) {
  const squad = squadOf(state, me);
  if (!squad || squad.leader !== me.id) return null;
  // With the squad on a point order, V calls them back to follow you.
  if (squad.order) return { type: 'follow' };
  let best = null, bestOff = Infinity;
  for (const p of state.points) {
    if (p.locked) continue;
    const want = Math.atan2(-(p.x - me.x), -(p.z - me.z));
    const off = Math.abs(((want - input.yaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    if (off < bestOff) { bestOff = off; best = p; }
  }
  // Only a point you are roughly looking towards (within orderAngle) is ordered.
  return best && bestOff < rules.game.squads.orderAngle ? { point: best.id, type: best.owner === me.team && !best.contested ? 'defend' : 'attack' } : null;
}

/** Your squad in the corner: its name, its order and each member (yours in bold, wounded and dead marked). */
let squadHtml = '';
function drawSquad(state, me) {
  const squad = squadOf(state, me);
  const el = $('squad-panel');
  if (!squad) { el.hidden = true; return; }
  // No order means the squad follows its leader (you, or the bot leading it).
  const lead = state.soldiers.find((o) => o.id === squad.leader);
  const order = squad.order ? t(`squad.order.${squad.order.type}`, { id: squad.order.point }) : squad.leader === me.id ? t('squad.order.followYou') : t('squad.order.follow', { name: lead?.name ?? '' });
  const rows = squad.members.map((id) => {
    const m = state.soldiers.find((o) => o.id === id);
    if (!m) return '';
    const st = !m.alive ? 'dead' : m.downed ? 'down' : 'up';
    return `<li class="${st}${m.id === me.id ? ' me' : ''}">${escapeHtml(m.name)}${m.id === squad.leader ? ` <em>${escapeHtml(t('squad.leader'))}</em>` : ''}</li>`;
  }).join('');
  const html = `<b>${escapeHtml(t('squad.panel', { squad: t(squad.nameKey) }))}</b><span>${escapeHtml(order)}</span><ul>${rows}</ul>`;
  if (html !== squadHtml) { el.innerHTML = html; squadHtml = html; }
  el.hidden = false;
}

function applyNightVision() {
  document.body.classList.toggle('nv', !!settings.nightVision && !!match);
}

// Full screen: a button that shows only when you are not in full screen (F is the revive key).
function toggleFullscreen() {
  if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
  const p = document.documentElement.requestFullscreen?.();
  if (p && p.then) p.then(() => { if (match && !paused && player()?.alive) input.lock(); }).catch(() => {});
}
function showFullscreenButton() {
  const can = !!document.documentElement.requestFullscreen;
  const windowed = can && !document.fullscreenElement;
  $('fullscreen').hidden = !windowed;
  document.body.classList.toggle('windowed', windowed);
}
$('fullscreen').addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', showFullscreenButton);
showFullscreenButton();

function toMenu() {
  match = null;
  input.enabled = false;
  input.unlock();
  $('hud').hidden = true;
  $('board').hidden = true;
  $('death').hidden = true;
  $('menu').hidden = false;
  applyNightVision();
  torchLight.intensity = 0;
  showMap(settings.map);
  drawMenu();
}

// The frame loop.
let fpsAvg = 60, fpsShownAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last;
  if (settings.showFps && raw > 0) {
    fpsAvg += (1000 / raw - fpsAvg) * 0.05;
    if (now - fpsShownAt > 250) { $('fps-counter').textContent = `${Math.round(fpsAvg)} fps`; fpsShownAt = now; }
  }
  // Never below zero: after a long load (a big map, the Decay look's baking) the first frame's
  // time can be earlier than when the match started, and a negative step once pushed the camera
  // metres underground (the landing dip grew instead of easing) and stalled the match while the
  // simulation's clock caught up.
  const dtMs = Math.max(0, Math.min(100, now - last));
  last = now;
  if (match && !paused && !frozen && !match.state.over) {
    acc += dtMs;
    let n = 0;
    while (acc >= match.state.dt && n < 6) { tick(); acc -= match.state.dt; n++; }
    if (n === 6) acc = 0;
  }
  decay?.begin();
  draw(dtMs, now);
  decay?.present();
}

/**
 * The light aim slowdown: turning slows while your aim is just off an enemy you can see
 * (it never moves your aim for you). 1 when off or nobody is there.
 */
function aimSlowdown(state, map, me) {
  const a = rules.game.controls.aimSlowdown;
  if (!settings.aimSlow || !me.alive || me.downed) return 1;
  const eye = eyeOf(rules, me), cp = Math.cos(input.pitch);
  const fx = -Math.sin(input.yaw) * cp, fy = Math.sin(input.pitch), fz = -Math.cos(input.yaw) * cp;
  const lim = Math.cos(a.angleDeg * Math.PI / 180);
  for (const o of state.soldiers) {
    if (o.team === me.team || !o.alive || o.downed) continue;
    const cy = o.y + heightOf(rules, o) * 0.7;
    const dx = o.x - me.x, dy = cy - eye, dz = o.z - me.z, d = Math.hypot(dx, dy, dz);
    if (d > a.range || d < 0.5) continue;
    if ((dx * fx + dy * fy + dz * fz) / d < lim) continue;
    if (lineClear(map, me.x, eye, me.z, o.x, cy, o.z)) return a.mul;
  }
  return 1;
}

function draw(dtMs, now) {
  renderer.clear();
  touch?.show(!!match && !paused && !match.state.over && !$('hud').hidden && $('death').hidden && !!player()?.alive);
  if (!match) {
    weather.update(dtMs, camera);
    // Menu backdrop: a slow pan over the colony.
    const a = now / 30000;
    // Round the middle of the map shown (wider and higher over a big one).
    const m = rules.maps[worldMapId?.split(':')[0]] ?? rules.maps[settings.map];
    const mx = (m.grid[0].length * m.tile) / 2, mz = (m.grid.length * m.tile) / 2, big = Math.max(1, mx / 48);
    camera.position.set(mx + Math.cos(a) * 58 * big, 20 * Math.sqrt(big) * (big > 1 ? 2 : 1), mz + Math.sin(a) * 50 * big);
    camera.lookAt(mx, 2, mz);
    camera.fov = 60; camera.updateProjectionMatrix();
    world.animate(now);
    world.follow?.(mx, mz);
    fx.update(dtMs);
    renderer.render(scene, camera);
    return;
  }
  const { state } = match;
  const me = player();
  const alpha = match.state.over || paused ? 1 : Math.min(1, acc / state.dt);
  const cls = rules.classes.classes[me.classId];
  const w = weaponOf(rules, me);
  // Touchpad comforts: smoothed turning, a quick turn under way, and the light aim slowdown.
  input.slow = aimSlowdown(state, match.map, me);
  if (!paused && me.alive) input.frame(dtMs, rules.game.controls.quickTurnMs);

  // Camera.
  // The eye follows the feet exactly (jumps, stairs, ladders) and eases between stances.
  const feet = me.py + (me.y - me.py) * alpha;
  const targetEye = me.alive ? eyeOf(rules, me) - me.y : 0.4;
  $('downed').hidden = !me.downed;
  if (me.downed) {
    $('downed-wait').textContent = t('downed.wait', { s: Math.ceil(me.bleedMs / 1000) });
    showMedic(state, me);
  }
  eyeY += (targetEye - eyeY) * Math.min(1, dtMs / 90);
  const px = me.px + (me.x - me.px) * alpha, pz = me.pz + (me.z - me.pz) * alpha;
  // A dip when you land, and head bob as you walk and run (both off with reduced motion).
  landDip = Math.max(0, landDip - dtMs * 0.0006);
  const hb = headBob(me, dtMs);
  viewModel.bob = bobPhase;
  camera.position.set(px + hb.x, feet + eyeY - (reduceMotion ? 0 : landDip) + hb.y, pz + hb.z);
  punch.shake = Math.max(0, punch.shake - dtMs / 250);
  if (punch.shake > 0) camera.position.add(new THREE.Vector3((jolt() - 0.5) * 0.04 * punch.shake, (jolt() - 0.5) * 0.04 * punch.shake, 0));
  if (me.alive) {
    // While aiming the sight drifts (the rules use the same drift for your shots); holding breath steadies it.
    const sw = aimSway(rules, state, me);
    // Recoil climbs the view as you fire (pull down to hold it); it settles back when you stop.
    camera.rotation.set(input.pitch - hb.nod + sw.pitch + (me.recoilP ?? 0), input.yaw + sw.yaw + (me.recoilY ?? 0), me.downed ? 0.35 : hb.roll);
    // Flying a drone: see from its camera.
    const myDrone = me.droneId ? state.drones.find((d) => d.id === me.droneId) : null;
    if (myDrone) {
      const at = droneView.at(myDrone.id);
      camera.position.set(at ? at.x : myDrone.x, (at ? at.y : myDrone.y) - 0.2, at ? at.z : myDrone.z);
      camera.rotation.set(input.pitch, input.yaw, 0);
    }
    droneHud(myDrone);
    if (me.hp < 35) {
      heartbeatMs -= dtMs;
      if (heartbeatMs <= 0) { sound.heartbeat(); heartbeatMs = 900; }
    }
  } else {
    const killer = state.soldiers.find((x) => x.id === me.killedBy && x.alive);
    if (killer) { camera.lookAt(killer.x, killer.y + heightOf(rules, killer) * 0.7, killer.z); }
    if (!deathShown && state.timeMs - me.deathMs > 1200) showDeath(me);
    if (deathShown) {
      const wait = Math.ceil(me.respawnMs / 1000);
      $('respawn').textContent = state.round ? t('death.waitRound') : wait > 0 ? t('death.respawnIn', { s: wait }) : t('death.ready');
      $('respawn').disabled = !!state.round || wait > 0;
    }
  }
  // Sight and zoom: a sight with zoom levels starts on its first when you pick the weapon; X steps through them.
  const sightKey = `${weaponIdOf(rules, me)}:${w.attachKey ?? ''}`;
  if (sightKey !== zoomFor) { zoomFor = sightKey; zoomStep = 0; }
  const steps = opticView.steps(w.model, w.adsZoom);
  zoomStepsNow = steps.length;
  if (input.shopPress) { input.shopPress = false; if (state.blight) shopOpen($('shop').hidden); }
  if (input.zoomPress) { input.zoomPress = false; if (steps.length > 1) zoomStep = (zoomStep + 1) % steps.length; }
  zoomStep = Math.min(zoomStep, steps.length - 1);
  const sightNow = opticView.sightOf(w.model, zoomStep);
  const aiming = me.alive && !me.downed && me.ads;
  const zoomNow = steps[zoomStep];
  // Through an eyepiece only the picture inside is magnified; the world around it stays near normal size.
  const eyepiece = !!sightNow?.porthole;
  input.zoom = aiming ? zoomNow : 1;
  const fov = (settings.fov + hb.fovAdd) / (aiming ? (eyepiece ? rules.loadouts.optics.blur.wideZoom : zoomNow) : 1);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * Math.min(1, dtMs / 60); camera.updateProjectionMatrix(); }

  for (const pv of pointViews) {
    const p = state.points.find((x) => x.id === pv.id);
    const col = p.owner >= 0 ? colours[p.owner] : '#bdb7ab';
    pv.ring.material.color.set(p.contested ? '#e0a13a' : col);
    pv.flag.material.color.set(col);
    pv.flag.position.y = 1.0 + 2.7 * Math.abs(p.progress);
  }
  world.animate(now);
  world.follow?.(camera.position.x, camera.position.z);
  weather.update(dtMs, camera);
  // Your torch: follows your view; it only matters (and only shows) in the dark.
  const cond = rules.conditions.conditions[state.conditionId];
  const torchOn = !!(cond?.dark && me.alive && !me.downed && me.torch);
  torchLight.intensity = torchOn ? 2.6 : 0;
  if (torchOn) {
    const fwd = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    torchLight.position.copy(camera.position).addScaledVector(fwd, 0.3).add(new THREE.Vector3(0, -0.15, 0));
    torchLight.target.position.copy(camera.position).addScaledVector(fwd, 10);
  }
  soldierView.env.myTorch = torchOn;
  // The night kit reminder: torch and night vision keys, shown in the dark or while night vision is on.
  const showKit = !!cond?.dark || settings.nightVision;
  const kitText = showKit ? `<span class="key">T</span> ${t(me.torch ? 'hud.torchOn' : 'hud.torchOff')} <span class="key">N</span> ${t(settings.nightVision ? 'hud.nvOn' : 'hud.nvOff')}` : '';
  if (kitText !== lastKitText) { $('night-kit').hidden = !showKit; $('night-kit').innerHTML = kitText; lastKitText = kitText; }
  soldierView.update(state, rules, camera, me.id, alpha, now, dtMs);
  droneView.update(state, alpha, now);
  blightView.update(state, rules, alpha, now);
  if (state.blight) blightHud(state, me);
  fx.syncGrenades(state.grenades);
  placed.sync(state, me.team, now);
  fx.update(dtMs);
  // Through a magnified optic, once it is raised: the eyepiece view. Otherwise the world as normal.
  const scoped = aiming && eyepiece && viewModel.adsT > 0.85;
  if (scoped) {
    // Decay draws the eyepiece at full size into a picture of its own and finishes it itself.
    const size = decay ? renderer.getDrawingBufferSize(new THREE.Vector2()) : null;
    const target = decay ? decay.scopeTarget(size.x, size.y, camera) : undefined;
    opticView.renderScoped(renderer, scene, camera, { sight: sightNow, zoom: zoomNow, baseFov: settings.fov, sway: scopeSway(me), timeS: now / 1000, soldiers: warmBodies, target });
  }
  else renderer.render(scene, camera);

  // Your gun (hidden behind a scope's eyepiece when aiming, and when dead).
  const side = rules.factions.sides[state.teams[me.team].side];
  const weaponId = weaponIdOf(rules, me);
  viewModel.setWeapon(`${weaponId}:${me.team}:${w.attachKey ?? ''}`, weaponId, w.model, side.viewmodel);
  viewModel.update(me, w, dtMs, reduceMotion, aimMs(rules, w));
  viewModel.render(renderer, camera.aspect, !me.alive || me.downed || scoped || !!me.droneId);
  drawSight(me, sightNow, aiming, scoped, steps, zoomNow);
  if (state.round) showRoundJob(state, me);
  else if (cls.revive) showRevive(state, me);
  hud.reviveMarks(cls.revive && me.alive && !me.downed ? reviveMarks(state, me) : []);
  drawSquad(state, me);
  showBounds(me);
  hud.update(state, me, dtMs);
}

/** Blight: the wave, how many are left, your cash, the break's countdown and the shop key. */
let pendingBuy = null, lastBlightHtml = '';
function blightHud(state, me) {
  const b = state.blight;
  const left = b.toSpawn + state.soldiers.filter((s) => s.team === 1 && s.alive).length;
  const parts = [`<b>${escapeHtml(t('blight.wave', { n: Math.max(1, b.wave) }))}</b>`];
  if (b.phase === 'wave') parts.push(escapeHtml(t('blight.left', { n: left })));
  else if (b.phase === 'build') parts.push(escapeHtml(t('blight.break', { s: Math.ceil(b.timerMs / 1000) })), `<span class="key">U</span> ${escapeHtml(t('blight.shopKey'))}`);
  parts.push(`<span class="cash">${escapeHtml(t('blight.cash', { n: me.cash ?? 0 }))}</span>`);
  const html = parts.join(' · ');
  if (html !== lastBlightHtml) { $('blight-hud').innerHTML = html; lastBlightHtml = html; }
  if (!$('shop').hidden) drawShop(state, me);
  if (b.phase !== 'build' && !$('shop').hidden) shopOpen(false);
}

/** The shop: open between waves (U, or the Shop button on touch screens). */
function shopOpen(on) {
  const st = match?.state;
  if (on && st?.blight?.phase !== 'build') { hud.banner(t('shop.closed'), 1500); return; }
  $('shop').hidden = !on;
  if (on) { input.unlock(); drawShop(st, player()); } else if (match && !match.state.over && player()?.alive && !paused) input.lock();
}

let lastShopHtml = '';
function drawShop(state, me) {
  const shop = rules.modes.modes[state.modeId].shop;
  const tier = me.dmgTier ?? 0;
  const rows = shop.order.map((id) => {
    const it = shop.items[id];
    const cost = id === 'upgrade' ? it.cost * (tier + 1) : it.cost;
    const maxed = id === 'upgrade' && tier >= it.maxTier;
    const owned = it.weapon && me.loadout?.weapon === it.weapon;
    const full = id === 'health' && me.hp >= rules.game.soldier.health;
    const label = t(`shop.${id}`, { n: tier + 1 });
    const off = maxed || owned || full || (me.cash ?? 0) < cost;
    return `<button class="shop-item" data-buy="${id}" ${off ? 'disabled' : ''}><span>${escapeHtml(label)}</span><b>${maxed ? '-' : cost}</b></button>`;
  }).join('');
  const html = `<p class="shop-cash">${escapeHtml(t('shop.cash', { n: me.cash ?? 0 }))}</p><div class="shop-list">${rows}</div>`;
  if (html !== lastShopHtml) { $('shop-body').innerHTML = html; lastShopHtml = html; }
}
$('shop-body').addEventListener('click', (e) => {
  const b = e.target.closest('[data-buy]');
  if (b && !b.disabled) { pendingBuy = b.dataset.buy; sound.click(); }
});
$('shop-done').addEventListener('click', () => shopOpen(false));

/** The drone's screen: its frame, how much battery is left and how to bring it home. */
function droneHud(d) {
  $('drone-hud').hidden = !d;
  document.body.classList.toggle('flying', !!d);
  if (!d) return;
  const gd = rules.loadouts.gadgets.drone;
  $('drone-bar').style.width = `${Math.max(0, Math.round(d.leftMs / gd.batteryMs * 100))}%`;
  $('drone-hud').classList.toggle('low', d.leftMs < 5000);
}

/** How far the eyepiece has drifted from your eye (screen heights): mouse movement, walking and breathing. */
function scopeSway(me) {
  if (reduceMotion) return { x: 0, y: 0 };
  const t = performance.now() / 1000, walk = Math.min(1, me.moving / 4);
  return {
    x: viewModel.swayX * 1.6 + Math.sin(bobPhase) * 0.012 * walk + Math.sin(t * 0.7) * 0.002,
    y: viewModel.swayY * 1.6 + Math.abs(Math.cos(bobPhase)) * 0.012 * walk + Math.sin(t * 1.6) * 0.004,
  };
}

/** The reticle for your sight (in its glass, or over the eyepiece), the crosshair and the zoom readout. */
let lastZoomText = '';
function drawSight(me, sightNow, aiming, scoped, steps, zoomNow) {
  opticView.clear();
  const W = innerWidth, H = innerHeight;
  if (scoped) {
    const sw = scopeSway(me);
    opticView.reticle(sightNow.reticle, { x: W / 2, y: H / 2 }, { x: W / 2 + sw.x * H, y: H / 2 + sw.y * H, r: sightNow.porthole / 100 * H }, sightNow.reticleScale ?? 1);
  } else if (sightNow?.window && me.alive && !me.downed && viewModel.adsT > 0.3) {
    const lens = viewModel.lensOnScreen(W, H);
    if (lens) opticView.reticle(sightNow.reticle, lens.aim, lens.clip, 1, Math.min(1, (viewModel.adsT - 0.3) / 0.4));
  }
  $('crosshair').classList.toggle('sighted', aiming && !!sightNow);
  // Breath: shown on magnified sights, where the drift matters.
  const showBreath = aiming && (scoped || zoomNow >= 3);
  if (!aiming || me.tiredMs > 0) input.touchBreath = false;
  $('breath').hidden = !showBreath;
  if (showBreath) {
    const sw = rules.game.soldier.sway;
    $('breath-text').textContent = t(me.holding ? 'hud.breath.holding' : me.tiredMs > 0 ? 'hud.breath.tired' : 'hud.breath.hold');
    $('breath-bar').style.width = `${Math.round(me.breathMs / sw.holdMs * 100)}%`;
    $('breath').classList.toggle('tired', me.tiredMs > 0);
  }
  const zt = aiming && steps.length > 1 ? `${escapeHtml(t('hud.zoom', { z: zoomNow }))}<span class="key">X</span>${escapeHtml(t('hud.zoomKey'))}` : '';
  if (zt !== lastZoomText) { $('zoom-read').hidden = !zt; $('zoom-read').innerHTML = zt; lastZoomText = zt; }
}

/** Outside the battle area: a countdown to get back. */
let lastOob = '';
function showBounds(me) {
  const out = me.alive && !me.downed && me.oobMs > 0;
  const text = out ? t('hud.oob', { n: Math.max(0, Math.ceil(((me.oobLimitMs || rules.game.outOfBounds.graceMs) - me.oobMs) / 1000)) }) : '';
  if (text === lastOob) return;
  lastOob = text;
  $('oob').hidden = !out;
  $('oob').textContent = text;
}

/** Downed: how far the nearest medic is, and whether one is on the way to you. */
function showMedic(state, me) {
  const medics = state.soldiers.filter((o) => active(o) && o.team === me.team && o.id !== me.id && rules.classes.classes[o.classId].revive);
  const dist = (o) => Math.round(Math.hypot(o.x - me.x, o.z - me.z));
  const coming = medics.filter((o) => o.reviveFor === me.id).sort((a, b) => dist(a) - dist(b))[0];
  const el = $('downed-medic');
  el.classList.toggle('coming', !!coming);
  if (coming) { el.textContent = t('downed.medicComing', { name: coming.name, m: dist(coming) }); return; }
  const near = medics.sort((a, b) => dist(a) - dist(b))[0];
  el.textContent = near ? t('downed.medicNear', { name: near.name, m: dist(near) }) : t('downed.noMedic');
}

/** Medics: where each wounded ally is on screen (clamped to the edges when off screen), with distance. */
const markAt = new THREE.Vector3();
function reviveMarks(state, me) {
  const out = [];
  for (const o of state.soldiers) {
    if (!o.alive || !o.downed || o.team !== me.team) continue;
    markAt.set(o.x, (o.y ?? 0) + 0.9, o.z).project(camera);
    const behind = markAt.z > 1;
    let x = behind ? -markAt.x : markAt.x, y = behind ? -1 : markAt.y;
    const off = behind || Math.abs(x) > 0.94 || Math.abs(y) > 0.9;
    x = Math.max(-0.94, Math.min(0.94, x)); y = Math.max(-0.9, Math.min(0.9, y));
    out.push({ id: o.id, x: (x + 1) / 2, y: (1 - y) / 2, m: Math.round(Math.hypot(o.x - me.x, o.z - me.z)), urgent: o.bleedMs < 4000, off });
  }
  return out;
}

/** Medics: a prompt and a progress bar when a wounded ally is close enough to revive. */
/** Search and Destroy: the plant or defuse prompt and its progress (or a medic's revive prompt). */
function showRoundJob(state, me) {
  const mode = rules.modes.modes[state.modeId];
  const job = roundJob(state, rules, me);
  if (!job) { if (rules.classes.classes[me.classId].revive) showRevive(state, me); else $('revive').hidden = true; return; }
  $('revive').hidden = false;
  const going = me.using === job && me.useMs > 0;
  $('revive-label').textContent = t(going ? `round.${job}ing` : `round.${job}Prompt`);
  $('revive-bar').style.width = `${going ? Math.min(100, me.useMs / (job === 'plant' ? mode.plantMs : mode.defuseMs) * 100) : 0}%`;
}

function showRevive(state, me) {
  const d = rules.loadouts.downed;
  const near = me.alive && !me.downed ? state.soldiers.find((o) => o.alive && o.downed && o.team === me.team && Math.hypot(o.x - me.x, o.z - me.z) <= d.reviveRange) : null;
  $('revive').hidden = !near;
  if (!near) return;
  const going = me.reviving === near.id && me.reviveMs > 0;
  $('revive-label').textContent = t(going ? 'revive.progress' : 'revive.prompt', { name: near.name });
  $('revive-bar').style.width = `${going ? Math.min(100, (me.reviveMs / d.reviveMs) * 100) : 0}%`;
}

requestAnimationFrame(frame);

if (params.has('autostart')) {
  if (params.has('side')) settings.side = Number(params.get('side'));
  if (params.has('mode')) settings.mode = params.get('mode');
  if (params.has('map') && rules.maps[params.get('map')]) settings.map = params.get('map');
  if (params.has('cond')) settings.conditions = params.get('cond');
  if (params.has('class')) settings.classId = params.get('class');
  startMatch();
}
