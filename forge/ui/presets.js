// The presets screens: start a new set from a body template, open a parts pack, and the
// palette roles window (faction palettes, each role's ramp, and a Lospec palette import).
// The data (forge/presets/) loads only when one of these is first used.

import { S, emit, change, loadProject } from './state.js';
import { h, dialog, toast, confirmBox } from './dom.js';
import { projectFromTemplate, projectFromPack, checkPack, mergePack, setRoles, applyFaction, roleRamps, lospecUrl, parsePalette, mapPaletteToRoles, setRamps, packCredits } from '../core/presets.js';

const base = new URL('../presets/', import.meta.url);
const cache = new Map();
async function getJson(path) {
  if (!cache.has(path)) cache.set(path, fetch(new URL(path, base)).then((r) => { if (!r.ok) throw new Error(`Could not load ${path}`); return r.json(); }));
  return cache.get(path);
}
export const loadIndex = () => getJson('index.json');
export const loadPalettes = async () => getJson((await loadIndex()).palettes);
export async function loadTemplate(id) {
  const t = (await loadIndex()).templates.find((x) => x.id === id);
  if (!t) throw new Error(`No template ${id}`);
  return getJson(t.file);
}
export async function loadPack(id) {
  const entry = (await loadIndex()).packs.find((x) => x.id === id);
  if (!entry) throw new Error(`No pack ${id}`);
  const pack = await getJson(entry.file);
  // A pack can build on another one's parts (a faction pack on the medieval library).
  return pack.extends ? mergePack(await loadPack(pack.extends), pack) : pack;
}

/** The Woodland set, built from its parts pack. */
export async function woodlandProject() {
  const pack = await loadPack('woodland');
  return projectFromPack(pack, await loadTemplate(pack.template));
}

// The open project's template, for the anchors overlay (null until it has loaded).
const loadedTemplates = {};
export function templateOf(p) {
  const id = p?.template;
  if (!id) return null;
  if (!(id in loadedTemplates)) {
    loadedTemplates[id] = null;
    loadTemplate(id).then((t) => { loadedTemplates[id] = t; emit('view'); }).catch(() => {});
  }
  return loadedTemplates[id];
}

// A small picture of a faction palette: its five role base colours.
const chips = (roles) => h('span.chips', {}, ...Object.values(roles).map((c) => h('i', { style: { '--c': c } })));

// ---------- New set ----------

export async function openNewSet() {
  let index; let palettes;
  try { [index, palettes] = await Promise.all([loadIndex(), loadPalettes()]); } catch (err) { toast(err.message, 'bad'); return; }
  const d = dialog('New set', { wide: true });
  let pick = index.templates[1]?.id || index.templates[0].id;
  let faction = palettes.factions[0].id;
  const cards = h('div.cards', { role: 'radiogroup', 'aria-label': 'Body template' });
  const facs = h('div.factions', { role: 'radiogroup', 'aria-label': 'Faction palette' });
  const draw = () => {
    cards.textContent = '';
    for (const t of index.templates) {
      cards.append(h(`button.card${t.id === pick ? '.on' : ''}`, { role: 'radio', 'aria-checked': t.id === pick ? 'true' : 'false', 'data-template': t.id, onclick: () => { pick = t.id; draw(); } },
        h('b', {}, t.name), h('span.small', {}, `${t.size.w} x ${t.size.h}`)));
    }
    facs.textContent = '';
    for (const f of palettes.factions) {
      facs.append(h(`button.faction${f.id === faction ? '.on' : ''}`, { role: 'radio', 'aria-checked': f.id === faction ? 'true' : 'false', 'data-faction': f.id, onclick: () => { faction = f.id; draw(); } }, chips(f.roles), h('span', {}, f.name)));
    }
  };
  draw();
  d.body.append(
    h('p', {}, 'Pick a body template: its size, its anchor points (head, hand, hip, feet) and its animations come ready made. Then a faction palette for the palette roles (skin, cloth, metal, leather, accent); you can change it later in Palette roles.'),
    h('h3', {}, 'Body template'), cards,
    h('h3', {}, 'Faction palette'), facs,
    h('div.row.end', {},
      h('button', { onclick: d.close }, 'Cancel'),
      h('button.primary', { 'data-action': 'start-template', onclick: async () => {
        try {
          const t = await loadTemplate(pick);
          const p = projectFromTemplate(t, { name: `new-${t.id}`, title: `${t.name} set`, roles: palettes.roles, faction: palettes.factions.find((f) => f.id === faction) });
          d.close();
          loadProject(p, { keepUndo: true });
          S.mode = 'draw'; S.slot = 'body'; S.letter = p.roles?.clothA?.letters[2] || 'K'; S.tool = 'pencil';
          emit('view');
          toast(`New ${t.name.toLowerCase()} set. The palette roles are in the palette: draw with them and a faction palette recolours everything.`);
        } catch (err) { toast(err.message, 'bad'); }
      } }, 'Start')));
}

// ---------- Packs ----------

export async function openPacks() {
  let index;
  try { index = await loadIndex(); } catch (err) { toast(err.message, 'bad'); return; }
  const d = dialog('Parts packs', { wide: true });
  const list = h('div.pack-list');
  for (const entry of index.packs) {
    const t = index.templates.find((x) => x.id === entry.template);
    list.append(h('article.pack', { 'data-pack': entry.id },
      h('h3', {}, entry.title), h('p', {}, entry.text),
      h('p.small', {}, `Template: ${t ? t.name : entry.template}. Licence: ${entry.licence}.`),
      h('div.row', {}, h('button.primary', { onclick: async () => {
        try {
          const pack = await loadPack(entry.id);
          const tpl = await loadTemplate(pack.template);
          const errs = checkPack(pack, { [tpl.id]: tpl });
          if (errs.length) throw new Error(errs[0]);
          if (!(await confirmBox(`Open ${pack.title}`, `Replace the open set with ${pack.title}: ${Object.keys(pack.units).length} units built from ${Object.keys(pack.parts).length} parts? You can undo this.`, 'Open'))) return;
          d.close();
          loadProject(projectFromPack(pack, tpl), { keepUndo: true });
          S.mode = entry.build ? 'build' : (S.mode === 'build' ? 'draw' : S.mode); emit('view');
          toast(`Opened ${pack.title}. ${packCredits(pack)[0] || ''}`);
        } catch (err) { toast(err.message, 'bad'); }
      } }, `Open ${entry.title}`))));
  }
  d.body.append(h('p', {}, 'A pack is a library of parts (heads, bodies, legs, tails, packs, shields, weapons) for one body template, with units built from them. Packs load only when you open one.'), list);
}

// ---------- Palette roles ----------

export async function openRoles() {
  let palettes;
  try { palettes = await loadPalettes(); } catch (err) { toast(err.message, 'bad'); return; }
  const d = dialog('Palette roles', { wide: true });
  const body = h('div');
  d.body.append(body);
  const draw = () => {
    body.textContent = '';
    const p = S.project;
    if (!p.roles || !Object.keys(p.roles).length) {
      body.append(
        h('p', {}, 'Palette roles give this set five-step colour ramps for skin, two cloths, metal, leather and an accent. Draw with them, and one faction palette recolours the whole set. They use free palette letters; nothing you have drawn changes.'),
        h('div.row.end', {}, h('button.primary', { 'data-action': 'add-roles', onclick: () => { try { change((pp) => setRoles(pp, palettes.roles, {})); draw(); } catch (err) { toast(err.message, 'bad'); } } }, 'Add palette roles')));
      return;
    }
    const facs = h('div.factions', { 'aria-label': 'Faction palettes' });
    for (const f of palettes.factions) {
      facs.append(h('button.faction', { 'data-faction': f.id, onclick: () => { change((pp) => applyFaction(pp, palettes.roles, f)); draw(); toast(`${f.name} palette applied.`); } }, chips(f.roles), h('span', {}, f.name)));
    }
    const ramps = roleRamps(p);
    const roleRows = h('div.roles');
    for (const [id, r] of Object.entries(p.roles)) {
      const baseInput = h('input', { type: 'color', value: r.base, 'aria-label': `${r.name} base colour`, onchange: (e) => { change((pp) => setRoles(pp, palettes.roles.filter((x) => x.id === id), { [id]: e.target.value })); draw(); } });
      const steps = h('div.ramp');
      [...r.letters].forEach((ch, i) => {
        const col = ramps[id][i];
        steps.append(h('label.step', { title: `${ch}: step ${i + 1} of 5` },
          h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(col) ? col : '#000000', 'aria-label': `${r.name} step ${i + 1}`, onchange: (e) => { change((pp) => { pp.palette[ch] = e.target.value; }); } }),
          h('button.small', { onclick: () => { S.letter = ch; S.tool = 'pencil'; emit('view'); toast(`Drawing with ${r.name}, step ${i + 1} (${ch}).`); } }, ch)));
      });
      roleRows.append(h('div.role', { 'data-role': id }, h('b', {}, r.name), baseInput, steps,
        h('button.small', { title: 'Make the five steps again from the base colour', onclick: () => { change((pp) => setRoles(pp, palettes.roles.filter((x) => x.id === id), { [id]: r.base })); draw(); } }, 'Reset ramp')));
    }
    // Lospec import: fetch by slug or link; if the browser cannot reach it, paste hex codes.
    const slug = h('input', { type: 'text', placeholder: 'A Lospec palette name or link, e.g. endesga-32', 'aria-label': 'Lospec palette' });
    const paste = h('textarea', { rows: 3, placeholder: 'Or paste hex colours here (any text with codes like #1a1c2c in it)', 'aria-label': 'Pasted colours' });
    const got = h('div.imported');
    let colours = [];
    const show = () => { got.textContent = ''; for (const c of colours) got.append(h('i', { style: { '--c': c }, title: c })); };
    const fetchIt = async () => {
      const url = lospecUrl(slug.value);
      if (!url) { toast('Type a Lospec palette name (like endesga-32) or paste its link.', 'bad'); return; }
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status === 404 ? 'Lospec has no palette by that name.' : `Lospec answered ${res.status}.`);
        colours = parsePalette(await res.json());
        show();
        toast(`Loaded ${colours.length} colours.`);
      } catch (err) {
        toast(`${err.message.startsWith('Lospec') ? err.message : 'The browser could not reach Lospec.'} Open the palette's page, copy its hex codes and paste them below instead.`, 'bad');
      }
    };
    const applyIt = () => {
      if (paste.value.trim()) { colours = parsePalette(paste.value); show(); }
      if (!colours.length) { toast('No colours yet: fetch a Lospec palette or paste hex codes.', 'bad'); return; }
      try { change((pp) => setRamps(pp, mapPaletteToRoles(colours, pp))); draw(); toast(`Every role now uses only those ${colours.length} colours.`); } catch (err) { toast(err.message, 'bad'); }
    };
    body.append(
      h('h3', {}, 'Faction palettes'), h('p.small', {}, 'One click recolours every role (skin keeps its colour).'), facs,
      h('h3', {}, 'Roles'), h('p.small', {}, 'Each role is five steps, dark to light, made from its base colour with shadows a little cooler and highlights a little warmer. Change the base to remake the ramp, or set any step by hand. Press a letter to draw with it.'), roleRows,
      h('h3', {}, 'Lospec palette'), h('p.small', {}, 'Use a palette from lospec.com/palette-list: each role keeps its ramp, snapped to the nearest colours in that palette.'),
      h('div.row', {}, slug, h('button', { 'data-action': 'lospec-fetch', onclick: fetchIt }, 'Fetch')), paste, got,
      h('div.row.end', {}, h('button.primary', { 'data-action': 'lospec-apply', onclick: applyIt }, 'Use these colours')));
  };
  draw();
}
