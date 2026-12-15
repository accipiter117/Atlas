// Sprite Forge 3D workshop, Build: pick a part for each slot from pictures, an army's colours,
// the size and directions, or roll a random soldier with some choices locked.

import { W, model, edit, emit, lib } from './state.js';
import { put } from './draw.js';
import { partsFor } from '../core/parts.js';
import { h } from '../../ui/dom.js';

const SLOT_NAMES = { legs: 'Legs', boots: 'Boots', kit: 'Kit', body: 'Body', head: 'Head', headgear: 'Headgear', arms: 'Arms', weapon: 'Weapon', shield: 'Off hand', extra: 'Extra', wings: 'Wings', tail: 'Tail', rider: 'Rider', hull: 'Hull', rig: 'Mast and sail', oars: 'Oars', turret: 'Turret', walls: 'Walls', roof: 'Roof', rubble: 'Rubble', 'horse-legs': 'Horse legs', 'horse-body': 'Horse', 'horse-head': 'Horse head', 'horse-tail': 'Horse tail', tack: 'Saddle and tack' };
const OPTIONAL = new Set(['kit', 'headgear', 'shield']); // the creature slots offer a 'none' part of their own // slots a soldier can go without
// Thumbnails zoom in on the part they show: [scale, where the feet go in a 112-pixel square].
const ZOOM = { shield: [3, 150], headgear: [4, 198], head: [4, 190], arms: [3, 165], weapon: [3, 165], kit: [3, 160], body: [3, 150], legs: [3, 112], boots: [4, 104] };
export const slotName = (s) => SLOT_NAMES[s] || s;

export function buildPanel() {
  const name = h('input', { type: 'text', 'aria-label': 'Unit name', onchange: (e) => edit((m) => { m.name = e.target.value.trim() || m.name; }) });
  const slots = h('div.slots', { role: 'tablist', 'aria-label': 'Slots' });
  const grid = h('div.part-grid.ws-parts');
  const lock = h('label.check', {}, h('input', { type: 'checkbox', onchange: (e) => { if (e.target.checked) W.locks.add(W.slot); else W.locks.delete(W.slot); emit('view'); } }), ' Keep this slot when rolling');
  const armies = h('div.factions.ws-armies');
  const armyLock = h('label.check', {}, h('input', { type: 'checkbox', onchange: (e) => { if (e.target.checked) W.locks.add('army'); else W.locks.delete('army'); } }), ' Keep the army when rolling');
  // A unit's own colours: one base colour per role, each made into a five-step ramp (monsters, boats, or a one-off army).
  const ROLE_NAMES = { skin: 'Skin or hide', clothA: 'Main colour', clothB: 'Second colour', metal: 'Metal, teeth, claws', leather: 'Leather, wood, hair', accent: 'Accent', coat: 'Horse coat', snow: 'Snow' };
  const colours = h('div.ws-colours');
  const plain = h('button.small', { onclick: () => edit((m) => { delete m.colours; }) }, 'Use the army\'s colours');
  for (const [role, label] of Object.entries(ROLE_NAMES)) {
    const input = h('input', { type: 'color', 'data-role': role, 'aria-label': label,
      oninput: (e) => edit((m) => { m.colours = { ...(m.colours || {}), [role]: e.target.value }; }, `colour:${W.unitId}:${role}`) });
    colours.append(h('label', {}, h('span', {}, label), input));
  }
  const size = h('div.seg', {}, [['small', 'Small (0.75x)'], ['standard', 'Standard'], ['large', 'Large (1.5x)']].map(([v, label]) => h('button', { 'data-size': v, onclick: () => edit((m) => { if (v === 'standard') delete m.size; else m.size = v; }) }, label)));
  const look = h('div.seg', { role: 'group', 'aria-label': 'Look' }, [['classic', 'Classic'], ['rendered', 'Rendered']].map(([v, label]) => h('button', { 'data-look': v, onclick: () => edit((m) => { if (v === 'classic') delete m.style; else m.style = v; }) }, label)));
  const team = h('select', { 'aria-label': 'Player colour', onchange: (e) => edit((m) => { if (e.target.value) m.team = e.target.value; else delete m.team; }) },
    [['', 'None'], ['clothA', 'Main colour'], ['clothB', 'Second colour'], ['accent', 'Accent']].map(([v, label]) => h('option', { value: v }, label)));
  const tryTeam = h('input', { type: 'color', value: '#2a6ad0', 'aria-label': 'Try a player colour', oninput: (e) => { W.teamHex = e.target.value; emit('view'); } });
  const tryOff = h('button.small', { onclick: () => { W.teamHex = ''; emit('view'); } }, 'Show its own colour');
  const mirror = h('input', { type: 'checkbox', onchange: (e) => edit((m) => { if (e.target.checked) m.mirror = true; else delete m.mirror; }) });
  const snow = h('input', { type: 'checkbox', onchange: (e) => edit((m) => { if (e.target.checked) m.snow = true; else delete m.snow; }) });
  const dirs = h('div.seg', {}, [8, 16].map((n) => h('button', { 'data-dirs': n, onclick: () => edit((m) => { if (n === 8) delete m.directions; else m.directions = n; }) }, `${n} directions`)));
  const el = h('section.panel.ws-build', {},
    h('h3', {}, 'Build'),
    h('label.field', {}, h('span', {}, 'Name'), name),
    h('div.row.wrap', {}, h('button.primary', { onclick: roll }, 'Roll a random soldier')),
    h('p.hint', {}, 'Rolling picks new parts and colours for everything you have not kept.'),
    h('h4', {}, 'Parts'), slots, grid, lock,
    h('h4', {}, 'Army colours'), armies, armyLock,
    h('h4', {}, 'Own colours'), h('p.hint', {}, 'Change any colour for this unit alone. Each one is shaded into five steps.'), colours, plain,
    h('h4', {}, 'Player colour'), h('label.field.inline', {}, h('span', {}, 'Repainted per player'), team),
    h('p.hint', {}, 'Games can paint this colour in each player\'s own, as Age of Empires does, so one sheet serves every side.'),
    h('div.row.wrap', {}, h('label.field.inline', {}, h('span', {}, 'Try a player colour'), tryTeam), tryOff),
    h('h4', {}, 'Look'), look,
    h('p.hint', {}, 'Classic: crisp voxels with a dark outline. Rendered: finer voxels, smooth shading, darker creases and edges in each colour\'s own shade, like the pre-rendered sprites of Age of Empires.'),
    h('h4', {}, 'Size'), size,
    h('p.hint', {}, 'Small is the height of the side-view Forge soldiers; large draws him half as big again, for games that show units at game size.'),
    h('h4', {}, 'Directions'), dirs,
    h('label.check', {}, mirror, ' Mirror the west half in the sheet'),
    h('label.check', {}, snow, ' Snow on every top (a winter version)'),
    h('p.hint', {}, 'Stores five facings and lets the game flip them for the other three: sheets about 40 percent smaller. The flipped ones hold weapons in the other hand and are lit from the other side, so it suits creatures, boats and vehicles best.'));

  function update() {
    const m = model();
    if (!lib().slots.includes(W.slot)) W.slot = lib().slots[0];
    if (document.activeElement !== name) name.value = m.name;
    // slot tabs, with the part each slot has now
    slots.textContent = '';
    for (const s of lib().slots) {
      const part = partsFor(m, lib(), s)[m.parts[s]];
      slots.append(h(`button.slot-tab${s === W.slot ? '.on' : ''}`, { role: 'tab', 'aria-selected': s === W.slot ? 'true' : 'false', onclick: () => { W.slot = s; emit('view'); } },
        h('b', {}, slotName(s), W.locks.has(s) ? ' (kept)' : ''), h('span', {}, part ? part.name : 'None')));
    }
    // the parts for this slot, each drawn on this soldier
    grid.textContent = '';
    const options = Object.entries(partsFor(m, lib(), W.slot));
    if (OPTIONAL.has(W.slot)) options.push([null, { name: 'None' }]);
    for (const [id, p] of options) {
      const c = h('canvas', { width: 112, height: 112 });
      // Pictures to pick from are drawn in the quick classic look, without snow: the unit itself shows the real look.
      const trial = { ...m, parts: { ...m.parts, [W.slot]: id }, style: 'classic' }; delete trial.snow;
      const [k, footY] = ZOOM[W.slot] || [2, 104];
      put(c.getContext('2d'), trial, 'idle', 1, 0, k, { footY });
      const on = (m.parts[W.slot] || null) === id;
      grid.append(h(`button.part${on ? '.on' : ''}`, { title: p.text || p.name, 'aria-pressed': on ? 'true' : 'false', onclick: () => edit((x) => { if (id) x.parts[W.slot] = id; else delete x.parts[W.slot]; }) },
        c, h('span', {}, p.name, (m.ownParts || {})[W.slot]?.[id] ? ' (edited)' : '')));
    }
    lock.querySelector('input').checked = W.locks.has(W.slot);
    armyLock.querySelector('input').checked = W.locks.has('army');
    // armies, with their main colours
    if (armies.childElementCount !== W.armies.length) {
      armies.textContent = '';
      for (const a of W.armies) {
        const p = W.packs[a.id];
        armies.append(h('button.faction', { 'data-army': a.id, onclick: () => edit((x) => { x.pack = a.id; delete x.colours; }) },
          h('span.chips', {}, ['clothA', 'clothB', 'metal', 'leather', 'accent'].map((r) => h('i', { style: { background: p.roles[r].base } }))), h('span', {}, a.title)));
      }
    }
    for (const b of armies.children) b.classList.toggle('on', b.dataset.army === m.pack);
    for (const b of size.children) b.classList.toggle('on', b.dataset.size === (m.size || 'standard'));
    const pack = W.packs[m.pack] || {};
    for (const input of colours.querySelectorAll('input')) { const r = input.dataset.role; const c = (m.colours || {})[r] || pack.roles?.[r]?.base || '#808080'; if (document.activeElement !== input) input.value = Array.isArray(c) ? c[2] : c; }
    plain.hidden = !m.colours;
    for (const b of dirs.children) b.classList.toggle('on', Number(b.dataset.dirs) === (m.directions || 8));
    mirror.checked = !!m.mirror;
    snow.checked = !!m.snow;
    if (document.activeElement !== team) team.value = m.team || '';
    tryTeam.disabled = !m.team; tryOff.hidden = !W.teamHex;
    for (const b of look.children) { const on = b.dataset.look === (m.style || 'classic'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  }

  function roll() {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    edit((m) => {
      for (const s of lib().slots) {
        if (W.locks.has(s)) continue;
        // Only parts that fit this unit's bones (free arms and pistols need bones a plain soldier lacks).
        const bones = new Set([...W.templates[m.template].skeleton.bones.map((b) => b.id), ...(m.bones || []).map((b) => b.id)]);
        const all = partsFor(m, lib(), s);
        const ids = Object.keys(all).filter((id) => all[id].pieces.every((pc) => bones.has(pc.bone)));
        // optional slots are left empty now and then
        if (OPTIONAL.has(s) && Math.random() < 0.15) delete m.parts[s]; else m.parts[s] = pick(ids);
      }
      if (!W.locks.has('army')) { m.pack = pick(W.armies).id; delete m.colours; }
    });
  }
  return { el, update };
}
