// Build mode: put a soldier together from a parts pack. Pick a part for each slot from
// pictures of your soldier wearing it, pick the army's colours, and the preview animates
// straight away. Drawing by hand stays in Draw mode for fine-tuning.

import { S, emit, change, loadProject } from './state.js';
import { h, toast, confirmBox } from './dom.js';
import { renderFrame } from './render.js';
import { loadIndex, loadPack, loadTemplate, loadPalettes } from './presets.js';
import { unitFromParts, projectFromPack, applyFaction, setRoles } from '../core/presets.js';
import { framesOf } from '../core/engine.js';
import { freeId } from '../core/project.js';

const loaded = { pack: null, template: null, palettes: null, packId: null, error: null };
let activeSlot = null;

async function ensure(packId) {
  if (loaded.packId === packId && loaded.pack) return;
  loaded.packId = packId; loaded.pack = null;
  try {
    const [pack, palettes] = await Promise.all([loadPack(packId), loadPalettes()]);
    loaded.template = await loadTemplate(pack.template);
    loaded.pack = pack; loaded.palettes = palettes; loaded.error = null;
  } catch (err) { loaded.error = err.message; }
  emit('view');
}

/** Can this set be built from parts? (It came from a pack that has a build section.) */
const buildable = (p) => !!p.pack && loaded.packId === p.pack && loaded.pack?.build;

/** Slots you can choose for, in the template's order, with the parts each one has. */
function slotList() {
  const { pack, template } = loaded;
  const order = pack.build.order || template.slots.map((s) => s.id);
  const names = pack.build.names || {};
  return order.map((id) => template.slots.find((s) => s.id === id)).filter((s) => s && s.id !== 'shadow')
    .map((s) => ({ ...s, name: names[s.id] || s.name, parts: Object.entries(pack.parts).filter(([, part]) => part.slot === s.id) })).filter((s) => s.parts.length);
}

/** Rebuild one unit from its parts (keeps its name). */
function rebuild(p, uid, parts) {
  const { pack, template } = loaded;
  const ids = Object.values(parts);
  const shadow = Object.entries(pack.parts).find(([, part]) => part.slot === 'shadow');
  if (shadow && !ids.includes(shadow[0])) ids.unshift(shadow[0]);
  p.units[uid] = unitFromParts(pack, ids, template, { name: p.units[uid]?.name || 'Soldier', settings: pack.build.settings });
}

/** A picture of the current soldier wearing a part (or with the slot empty): the first idle frame. */
function thumb(p, uid, slot, partId) {
  const parts = { ...p.units[uid].parts };
  if (partId) parts[slot] = partId; else delete parts[slot];
  const tp = { ...p, units: { ...p.units } };
  rebuild(tp, '_thumb', parts);
  const pose = framesOf(tp, '_thumb', 'idle')[0] || { legs: 'stand' };
  const { canvas } = renderFrame(tp, '_thumb', pose);
  const g = p.grid; const sx = g.ox - 6; const sy = g.oy - 8; const w = g.w + 12; const hh = g.h + 9;
  const scale = 2;
  const out = h('canvas', { width: w * scale, height: hh * scale, 'aria-hidden': 'true' });
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, sx, sy, w, hh, 0, 0, w * scale, hh * scale);
  return out;
}

function pickPart(slot, partId) {
  change((p) => { const parts = { ...p.units[S.unitId].parts }; if (partId) parts[slot] = partId; else delete parts[slot]; rebuild(p, S.unitId, parts); });
}

function surprise() {
  const req = loaded.pack.build.required || [];
  change((p) => {
    const parts = {};
    for (const s of slotList()) {
      const empty = req.includes(s.id) ? 0 : 0.3;
      if (Math.random() < empty) continue;
      parts[s.id] = s.parts[Math.floor(Math.random() * s.parts.length)][0];
    }
    rebuild(p, S.unitId, parts);
  });
  toast('A new soldier rolled. Keep what you like and change the rest.');
}

function newSoldier() {
  const u = S.project.units[S.unitId];
  const name = `Soldier ${Object.keys(S.project.units).length + 1}`;
  const id = freeId(S.project, name);
  change((p) => { rebuild(p, id, { ...(u.parts || {}) }); p.units[id].name = name; });
  S.unitId = id; emit('view');
  toast(`${name} added, a copy of the last one. Change its parts to make a variant.`);
}

async function startPack(entry) {
  const hasWork = S.project && !S.project.pack;
  if (hasWork && !(await confirmBox(`Start a ${entry.title.toLowerCase()} army`, `This replaces the open set (${S.project.title}). Save it first with Save if you want to keep it, or undo afterwards.`, 'Start'))) return;
  try {
    const pack = await loadPack(entry.id);
    const tpl = await loadTemplate(pack.template);
    loadProject(projectFromPack(pack, tpl), { keepUndo: true });
    S.mode = 'build'; activeSlot = null;
    await ensure(pack.id);
    toast(`${pack.title} army ready: ${Object.keys(pack.units).length} soldiers to start from.`);
  } catch (err) { toast(err.message, 'bad'); }
}

// ---------- The panel ----------

export function buildPanel() {
  const el = h('section.build', { 'aria-label': 'Build a soldier' });
  const update = async () => {
    const p = S.project;
    el.textContent = '';
    if (p.pack && loaded.packId !== p.pack) { ensure(p.pack); el.append(h('p', {}, 'Opening the parts...')); return; }
    if (!buildable(p)) { await startCard(el); return; }
    const u = p.units[S.unitId];
    if (!u.parts) {
      el.append(h('h2', {}, 'Build a soldier'),
        h('p', {}, `${u.name} was drawn by hand, so it has no parts to swap. Start a new soldier from parts, or pick one of the others on the right.`),
        h('div.row', {}, h('button.primary', { onclick: newSoldier }, 'New soldier from parts')));
      return;
    }
    const slots = slotList();
    if (!slots.some((s) => s.id === activeSlot)) activeSlot = slots[0].id;
    const slot = slots.find((s) => s.id === activeSlot);
    const required = (loaded.pack.build.required || []).includes(slot.id);

    // Step 1: the slots, each showing the part it has.
    const tabs = h('div.slots', { role: 'tablist', 'aria-label': 'Parts of the soldier' });
    for (const s of slots) {
      const pid = u.parts[s.id];
      tabs.append(h(`button.slot-tab${s.id === activeSlot ? '.on' : ''}`, { role: 'tab', 'aria-selected': s.id === activeSlot ? 'true' : 'false', 'data-slot': s.id, onclick: () => { activeSlot = s.id; update(); } },
        h('b', {}, s.name), h('span', {}, pid ? loaded.pack.parts[pid].name : 'None')));
    }
    // Step 2: the choices for the open slot, as pictures of this soldier wearing each one.
    const grid = h('div.part-grid', { role: 'radiogroup', 'aria-label': slot.name });
    const card = (pid, label) => {
      const on = (u.parts[slot.id] || null) === pid;
      return h(`button.part${on ? '.on' : ''}`, { role: 'radio', 'aria-checked': on ? 'true' : 'false', 'data-part': pid || 'none', onclick: () => pickPart(slot.id, pid) }, thumb(p, S.unitId, slot.id, pid), h('span', {}, label));
    };
    if (!required) grid.append(card(null, 'None'));
    for (const [pid, part] of slot.parts) grid.append(card(pid, part.name));

    // Step 3: the army's colours (for every soldier in the set).
    const { palettes } = loaded;
    const facs = h('div.chip-row', { 'aria-label': 'Army colours' });
    for (const f of palettes.factions) {
      facs.append(h('button.chip-swatch', { 'data-faction': f.id, title: f.name, 'aria-label': `${f.name} army`, onclick: () => { change((pp) => applyFaction(pp, palettes.roles, f)); toast(`${f.name} army colours.`); } },
        h('i', { style: { '--c': f.roles.clothA } }), h('i', { style: { '--c': f.roles.clothB } }), h('i', { style: { '--c': f.roles.accent } })));
    }
    const skins = h('div.chip-row', { 'aria-label': 'Skin tone' });
    const skinRole = palettes.roles.filter((r) => r.id === 'skin');
    for (const s of palettes.skins || []) {
      skins.append(h('button.chip-swatch.skin', { 'data-skin': s.id, title: s.name, 'aria-label': `${s.name} skin`, onclick: () => change((pp) => setRoles(pp, skinRole, { skin: s.base })) }, h('i', { style: { '--c': s.base } })));
    }

    el.append(
      h('div.build-head', {},
        h('div', {}, h('h2', {}, `Build: ${u.name}`), h('p.small', {}, 'Pick a part for each piece of kit, then the colours. The preview on the right moves as you go. Export when you are happy.')),
        h('div.row', {},
          h('button', { onclick: surprise, 'data-action': 'surprise' }, 'Surprise me'),
          h('button', { onclick: newSoldier, 'data-action': 'new-soldier' }, 'Add a soldier'))),
      h('h3', {}, '1. Kit'), tabs,
      h('h3', {}, `2. ${slot.name}`), grid,
      h('h3', {}, '3. Colours'),
      h('div.colour-rows', {}, h('div', {}, h('span.small', {}, 'Army colours'), facs), h('div', {}, h('span.small', {}, 'Skin'), skins)),
      h('p.small.hint', {}, 'Want to change a pixel or two? Switch to Draw. Changing a part later redraws that soldier from its parts.'));
  };

  async function startCard(box) {
    let index;
    try { index = await loadIndex(); } catch (err) { box.append(h('p', {}, err.message)); return; }
    const packs = [];
    for (const entry of index.packs) if (entry.build) packs.push(entry);
    box.append(h('h2', {}, 'Build a soldier from parts'),
      h('p', {}, 'Pick a set of parts to start an army. You get a few ready-made soldiers; change their helmets, armour, shields and weapons with a click, and pick the army colours.'));
    for (const entry of packs) {
      box.append(h('article.pack', { 'data-pack': entry.id }, h('h3', {}, entry.title), h('p', {}, entry.text),
        h('button.primary', { onclick: () => startPack(entry) }, `Start a ${entry.title.toLowerCase()} army`)));
    }
  }

  return { el, update };
}

/** Make sure the parts are loading for a set made from a pack (called at start). */
export function preloadBuild(p) { if (p?.pack) ensure(p.pack); }

/** The first set for someone new: the medieval army, ready to build. */
export async function firstSet() {
  const pack = await loadPack('medieval');
  return projectFromPack(pack, await loadTemplate(pack.template));
}

