// Sprite Forge 3D workshop: the state, undo, saving in this browser, and the prepared unit.
//
// The workshop edits unit models (sprite-forge-voxel/2): which part fills each slot, the army
// colours, the unit's own copies of edited parts (ownParts) and its own animations (timelines).
// Everything else (templates, the parts library, army packs) is read from the repo and never
// changed here.

import { prepare } from '../core/unit.js';
import { mergePack } from '../../core/presets.js';

const KEY = 'sprite-forge-3d';
const base = new URL('../', import.meta.url);
const getJSON = async (path) => { const r = await fetch(new URL(path, base)); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };

export const W = {
  templates: {}, libraries: {}, packs: {}, armies: [], builtIn: {},
  units: {}, unitId: null,
  tab: 'build', dir: 1, anim: 'idle', frame: 0, playing: true, key: 0, bone: 'arms', slot: 'headgear', shape: 0, highlight: true, onion: false, clip: null, newBone: null, side: false, teamHex: '',
  locks: new Set(), undo: [], redo: [], savedAt: null,
};

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
export const emit = (what = 'view') => { for (const fn of listeners) fn(what); };

export const model = () => W.units[W.unitId];
/** The template and parts library of a unit (the open one by default). */
export const tpl = (m = model()) => W.templates[m.template];
export const lib = (m = model()) => W.libraries[m.template];

/** Load the template, library, army packs and the units in the repo, then this browser's work. */
export async function loadAll() {
  const list = await getJSON('sheets/index.json');
  for (const id of new Set(list.units.map((u) => u.template))) {
    W.templates[id] = await getJSON(`templates/${id}.json`);
    W.libraries[id] = await getJSON(`parts/${id}.json`);
  }
  const index = await getJSON('../presets/index.json');
  const packIds = (index.packs || []).map((p) => p.id || p);
  const raw = {};
  const load = async (id) => { if (!raw[id]) raw[id] = await getJSON(`../presets/packs/${id}.json`); const p = raw[id]; return p.extends ? mergePack(await load(p.extends), p) : p; };
  for (const id of packIds) {
    const p = await load(id).catch(() => null);
    if (!p || !p.roles || !p.palette || !['skin', 'clothA', 'clothB', 'metal', 'leather', 'accent'].every((r) => p.roles[r])) continue;
    if (p.template && p.template !== 'human-infantry') continue;
    W.packs[id] = p; W.armies.push({ id, title: p.title || id });
  }
  for (const u of list.units) W.builtIn[u.id] = await getJSON(`models/${u.id}.json`);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
  W.units = { ...structuredClone(W.builtIn), ...(saved?.units || {}) };
  W.unitId = saved?.unitId && W.units[saved.unitId] ? saved.unitId : (W.units['ww1-france-poilu'] ? 'ww1-france-poilu' : list.units[0].id);
  if (saved?.tab) W.tab = saved.tab;
  return !!saved;
}

let saveTimer = null;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    // only what differs from the built-in models: a browser keeps about 5 MB, and all of them together no longer fit
    const units = Object.fromEntries(Object.entries(W.units).filter(([id, u]) => !W.builtIn[id] || JSON.stringify(u) !== JSON.stringify(W.builtIn[id])));
    try { localStorage.setItem(KEY, JSON.stringify({ units, unitId: W.unitId, tab: W.tab })); W.savedAt = new Date(); emit('saved'); } catch { emit('save-failed'); }
  }, 300);
}

/**
 * Change the open unit. fn gets a copy to change and may return a new one. Changes with the
 * same group close together (dragging a slider) make one undo step.
 */
let lastGroup = null; let lastAt = 0;
export function edit(fn, group = null) {
  const before = JSON.stringify(model());
  const draft = JSON.parse(before);
  const after = fn(draft) || draft;
  if (JSON.stringify(after) === before) return;
  const t = Date.now();
  if (!(group && group === lastGroup && t - lastAt < 1500)) { W.undo.push({ id: W.unitId, json: before }); if (W.undo.length > 100) W.undo.shift(); W.redo = []; }
  lastGroup = group; lastAt = t;
  W.units[W.unitId] = after;
  save(); emit('unit');
}
export function undo() { step(W.undo, W.redo); }
export function redo() { step(W.redo, W.undo); }
function step(from, to) {
  const s = from.pop(); if (!s) return;
  to.push({ id: s.id, json: JSON.stringify(W.units[s.id]) });
  W.units[s.id] = JSON.parse(s.json); W.unitId = s.id; lastGroup = null;
  save(); emit('unit');
}

/** Open, add or remove whole units. */
export function openUnit(id) { W.unitId = id; W.frame = 0; W.key = 0; W.shape = 0; lastGroup = null; save(); emit('unit'); }
export function slug(text) { return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unit'; }
export function addUnit(m) {
  let id = slug(m.id); let n = 2;
  while (W.units[id]) id = `${slug(m.id)}-${n++}`;
  W.units[id] = { ...m, id };
  openUnit(id);
  return id;
}
/** The body types the workshop can start a unit from, with a plain name for each. */
export const bodyTypes = () => Object.entries(W.templates).map(([id, t]) => ({ id, title: t.title || id }));
/**
 * A new unit on a body type: each slot takes its 'none' part where it has one (a creature
 * starts without wings or a rider), else the first part; the first army's colours.
 */
export function newModel(templateId, name) {
  const l = W.libraries[templateId];
  const parts = {};
  for (const s of l.slots) { const ids = Object.keys(l.parts[s] || {}); if (ids.length) parts[s] = ids.includes('none') ? 'none' : ids[0]; }
  return { format: 'sprite-forge-voxel/2', id: slug(name), name, template: templateId, pack: W.armies[0].id, parts };
}
/** The mirror image of a pose: left and right bones swapped, sideways tips, turns and shifts reversed. */
export function mirrorPose(p) {
  const swap = (id) => (/L(\d?)$/.test(id) ? id.replace(/L(\d?)$/, 'R$1') : /R(\d?)$/.test(id) ? id.replace(/R(\d?)$/, 'L$1') : id);
  const out = structuredClone(p);
  if (p.bones) {
    out.bones = {};
    for (const [id, v] of Object.entries(p.bones)) { const m = v.slice(); m[0] = 0 - (m[0] || 0); if (m.length > 2) m[2] = 0 - m[2]; if (m.length > 4) m[4] = 0 - m[4]; out.bones[swap(id)] = m.map((q) => (q === 0 ? 0 : q)); }
  }
  if (p.root) { out.root = p.root.slice(); out.root[1] = 0 - out.root[1]; out.root = out.root.map((q) => (q === 0 ? 0 : q)); }
  return out;
}
export function removeUnit(id) {
  delete W.units[id];
  if (W.builtIn[id]) W.units[id] = structuredClone(W.builtIn[id]);
  if (!W.units[W.unitId]) W.unitId = Object.keys(W.units)[0];
  W.undo = W.undo.filter((s) => s.id !== id); W.redo = W.redo.filter((s) => s.id !== id);
  save(); emit('unit');
}

// ---- The prepared unit, cached by its contents ----
const cache = new Map();
/** A model ready to render. over: changes for a one-off (a thumbnail, the highlighted shape). */
export function prepared(m = model()) {
  const key = JSON.stringify(m);
  if (!cache.has(key)) {
    if (cache.size > 60) cache.delete(cache.keys().next().value);
    cache.set(key, prepare(m, tpl(m), W.packs[m.pack] || W.packs[Object.keys(W.packs)[0]], lib(m)));
  }
  return cache.get(key);
}

/** The animation the open unit uses: its own if it has one, else the template's. */
export const timeline = (anim = W.anim) => (model().timelines || {})[anim] || tpl().timelines[anim];
export const ownTimeline = (anim = W.anim) => !!(model().timelines || {})[anim];
/** The frame each key lands on. */
export function keyFrames(t) {
  const n = t.frames || t.keys.length; const loop = t.loop !== false;
  if (t.at && t.at.length === t.keys.length) return t.at.slice();
  return t.keys.map((_, i) => Math.round(loop ? (i * n) / t.keys.length : (i * (n - 1)) / Math.max(1, t.keys.length - 1)));
}
