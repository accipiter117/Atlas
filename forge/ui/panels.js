// Side panels: tools, palette, layers and units.

import { S, unit, emit, change, checkpoint } from './state.js';
import { h, icon, dialog, confirmBox, askText, toast } from './dom.js';
import { parseColour } from '../core/gif.js';
import { ENGINE_ORDER } from '../core/engine.js';
import { openRoles } from './presets.js';
import { LAYER_SLOTS, LEG_KEYS, ANIMS, EXTRA_ANIMS, unitGridOf, getLayer, setLayer, slotName, mirrorLayer, clone, freeLetter, letterInUse, lettersUsed, makeVariant, freeId, blankUnit, allLayers } from '../core/project.js';

// ---- Tools ----

const TOOLS = [
  ['pencil', 'Pencil', 'B'], ['eraser', 'Eraser', 'E'], ['fill', 'Fill', 'G'],
  ['picker', 'Eyedropper', 'I'], ['line', 'Line', 'L'], ['move', 'Move', 'V'],
];

export function toolsPanel() {
  const box = h('section.panel.tools', {}, h('h3', {}, 'Tools'));
  const row = h('div.tool-grid');
  for (const [id, label, key] of TOOLS) {
    row.append(h('button.tool', { 'data-tool': id, title: `${label} (${key})`, 'aria-label': label, onclick: () => { S.tool = id; emit('view'); } }, icon(id === 'picker' ? 'picker' : id, label)));
  }
  const toggles = h('div.toggles',
    {},
    toggle('Automatic shading (top-left light)', () => S.project.shading, (v) => change((p) => { p.shading = v; }), 'shading'),
    toggle('Dim other layers while drawing', () => S.dim, (v) => { S.dim = v; emit('view'); }, 'dim'),
    toggle('Pixel grid', () => S.grid, (v) => { S.grid = v; emit('view'); }, 'grid'),
    toggle('Template anchors (head, hand, hip, feet)', () => S.anchors, (v) => { S.anchors = v; emit('view'); }, 'anchors'));
  const zoom = h('div.row.zoom', {},
    h('span', {}, 'Zoom'),
    h('button.small', { onclick: () => setZoom(-2), 'aria-label': 'Zoom out' }, '-'),
    h('button.small', { onclick: () => { S.zoom = 0; emit('view'); } }, 'Fit'),
    h('button.small', { onclick: () => setZoom(2), 'aria-label': 'Zoom in' }, '+'));
  box.append(row, zoom, toggles);
  return { el: box, update() {
    for (const b of row.children) b.classList.toggle('on', b.dataset.tool === S.tool);
    for (const t of toggles.querySelectorAll('input')) t.checked = t._get();
  } };
}
function setZoom(d) {
  const ug = unitGridOf(S.project, unit());
  const cur = S.zoom || Number(document.querySelector('canvas.editor').width / (ug.w + ug.ox + ug.right)) || 12;
  S.zoom = Math.max(4, Math.min(40, cur + d)); emit('view');
}
function toggle(label, get, set, id) {
  const input = h('input', { type: 'checkbox', id: `t-${id}`, onchange: (e) => set(e.target.checked) });
  input._get = get;
  return h('label.check', { for: `t-${id}` }, input, h('span', {}, label));
}

// ---- Palette ----

// Spoken names tell O from o (a screen reader says both the same).
const say = (ch) => (/[A-Z]/.test(ch) ? `${ch} capital` : /[a-z]/.test(ch) ? `${ch} small` : ch);

export function palettePanel() {
  const box = h('section.panel.palette', {}, h('h3', {}, 'Palette'));
  const sw = h('div.swatches', { role: 'listbox', 'aria-label': 'Palette colours' });
  const edit = h('div.swatch-edit');
  box.append(sw, edit,
    h('div.row.wrap', {},
      h('button.small', { onclick: addColour }, icon('plus', 'Add colour')),
      h('button.small', { onclick: removeColour }, icon('trash', 'Remove')),
      h('button.small', { onclick: paletteSwap }, 'Palette swap'),
      h('button.small', { onclick: openRoles, 'data-action': 'roles' }, 'Palette roles')));
  return { el: box, update() {
    const p = S.project; sw.textContent = '';
    sw.append(h('button.swatch.erase', { title: 'Empty (eraser)', 'aria-label': 'Empty', 'aria-selected': S.letter === '.' && S.tool === 'eraser' ? 'true' : 'false', onclick: () => { S.tool = 'eraser'; emit('view'); } }, h('span', {}, '.')));
    const used = new Set(lettersUsed(unit()));
    for (const [ch, col] of Object.entries(p.palette)) {
      const on = S.letter === ch && S.tool !== 'eraser';
      sw.append(h(`button.swatch${on ? '.on' : ''}${used.has(ch) ? '.used' : ''}`, {
        title: `${ch}: ${col}${p.flat.includes(ch) ? ' (flat, no shading)' : ''}`, 'aria-label': `Colour ${say(ch)}`, 'aria-selected': on ? 'true' : 'false',
        style: { '--c': col }, onclick: () => { S.letter = ch; if (S.tool === 'eraser' || S.tool === 'picker' || S.tool === 'move') S.tool = 'pencil'; emit('view'); },
      }, h('span', {}, ch)));
    }
    edit.textContent = '';
    const ch = S.letter; const col = p.palette[ch];
    if (!col) { edit.append(h('p.hint', {}, 'Pick a colour to edit it.')); return; }
    const rgba = parseColour(col);
    const hex = `#${rgba.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
    const write = (hx, a) => {
      const n = parseInt(hx.slice(1), 16);
      const val = a >= 1 ? hx : `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.round(a * 100) / 100})`;
      change((pp) => { pp.palette[ch] = val; });
    };
    const picker = h('input', { type: 'color', value: hex, 'aria-label': `Colour for ${say(ch)}`, oninput: (e) => write(e.target.value, rgba[3]) });
    const alpha = h('input', { type: 'range', min: 0, max: 100, value: Math.round(rgba[3] * 100), 'aria-label': 'See-through', onchange: (e) => write(picker.value, Number(e.target.value) / 100) });
    edit.append(
      h('div.row', {}, h('b.big-letter', {}, ch), picker, h('code', {}, col)),
      h('label.field.inline', {}, h('span', {}, 'Solid'), alpha),
      flag(ch, 'flat', 'Flat: no shading (ink, shine, effects)'),
      flag(ch, 'keep', 'Keeps its colour in the hurt flash'));
  } };
}
function flag(ch, key, label) {
  const input = h('input', { type: 'checkbox', checked: S.project[key].includes(ch), onchange: (e) => change((p) => { p[key] = e.target.checked ? p[key] + ch : p[key].split(ch).join(''); }) });
  return h('label.check', {}, input, h('span', {}, label));
}
async function addColour() {
  const ch = freeLetter(S.project);
  if (!ch) { toast('The palette is full.'); return; }
  const letter = await askText('Add a colour', 'Letter for the new colour (one character)', ch);
  if (!letter) return;
  if (letter.length !== 1 || letter === '.' || letter === 'E' || S.project.palette[letter]) { toast('Use one character that the palette does not already use (not . or E).'); return; }
  change((p) => { p.palette[letter] = '#888888'; });
  S.letter = letter; S.tool = 'pencil'; emit('view');
}
async function removeColour() {
  const ch = S.letter; const p = S.project;
  if (!p.palette[ch]) return;
  if (ch === p.outline) { toast('The outline colour cannot be removed.'); return; }
  if (letterInUse(p, ch) && !(await confirmBox('Remove colour', `Some units use ${ch}. Removing it turns those pixels empty. Remove it?`, 'Remove'))) return;
  change((pp) => {
    delete pp.palette[ch];
    for (const k of ['flat', 'keep', 'open']) pp[k] = pp[k].split(ch).join('');
    for (const u of Object.values(pp.units)) for (const L of allLayers(u)) L.rows = L.rows.map((r) => r.split(ch).join('.'));
  });
}

/** Palette swap: copy the unit with new colours, as a faction variant. */
function paletteSwap() {
  const p = S.project; const u = unit();
  const d = dialog(`Palette swap: ${u.name}`, { wide: true });
  const picks = {};
  const list = h('div.swap-list');
  for (const ch of lettersUsed(u)) {
    if (!p.palette[ch] || p.flat.includes(ch)) continue;
    const rgba = parseColour(p.palette[ch]);
    if (rgba[3] < 1) continue;
    const hex = `#${rgba.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
    const inp = h('input', { type: 'color', value: hex, 'aria-label': `New colour for ${say(ch)}`, oninput: (e) => { picks[ch] = e.target.value; } });
    list.append(h('div.swap-row', {}, h('span.swatch.static', { style: { '--c': p.palette[ch] } }, h('span', {}, ch)), h('span', {}, 'becomes'), inp));
  }
  const name = h('input', { type: 'text', value: `${u.name} (variant)` });
  d.body.append(
    h('p', {}, 'Choose new colours for the ones you want to change. The Forge copies this unit and gives each changed colour its own new palette letter, so the original keeps its look. Ink, steel shine and effects stay as they are.'),
    h('label.field', {}, h('span', {}, 'Name of the new unit'), name), list,
    h('div.row.end', {}, h('button', { onclick: d.close }, 'Cancel'), h('button.primary', { onclick: () => {
      const id = freeId(p, name.value || 'variant');
      try { change((pp) => makeVariant(pp, S.unitId, id, name.value || id, picks)); } catch (err) { toast(err.message, 'bad'); return; }
      S.unitId = id; d.close(); emit('view'); toast(`Made ${name.value}`);
    } }, 'Make variant')));
}

// ---- Layers ----

const LABEL = { shadow: 'Shadow', back: 'Back (pack)', tail: 'Tail', 'legs.stand': 'Legs: standing', 'legs.a': 'Legs: stride', 'legs.b': 'Legs: passing', body: 'Body', shield: 'Shield', weapon: 'Weapon' };

export function layersPanel() {
  const box = h('section.panel.layers', {}, h('h3', {}, 'Layers ', h('small', {}, 'top of the list is drawn last, on top')));
  const list = h('ol.layer-list');
  const actions = h('div.row.wrap');
  box.append(list, actions);
  return { el: box, update() {
    const u = unit(); list.textContent = '';
    const order = u.order || ENGINE_ORDER;
    const slots = [];
    for (const n of order) { if (n === 'legs') for (const k of LEG_KEYS) slots.push(`legs.${k}`); else slots.push(n); }
    for (const slot of slots.reverse()) {
      const name = slotName(slot); const L = getLayer(u, slot);
      const hidden = S.hidden.has(name);
      const first = slot === 'legs.b' || !slot.startsWith('legs.');
      list.append(h(`li${S.slot === slot ? '.on' : ''}`, {},
        h('button.icon-btn', { title: hidden ? 'Show' : 'Hide', 'aria-label': `${hidden ? 'Show' : 'Hide'} ${LABEL[slot]}`, onclick: () => { if (hidden) S.hidden.delete(name); else S.hidden.add(name); emit('view'); } }, icon(hidden ? 'eyeOff' : 'eye')),
        h('button.layer-name', { onclick: () => { S.slot = slot; emit('view'); }, 'aria-pressed': S.slot === slot ? 'true' : 'false' },
          LABEL[slot], h('small', {}, L ? `${L.rows.length} rows` : 'empty')),
        first ? h('button.icon-btn', { title: 'Draw later (on top)', 'aria-label': `Move ${name} up`, onclick: () => reorder(name, 1) }, icon('up')) : h('span.icon-space'),
        first ? h('button.icon-btn', { title: 'Draw earlier (underneath)', 'aria-label': `Move ${name} down`, onclick: () => reorder(name, -1) }, icon('down')) : h('span.icon-space')));
    }
    actions.textContent = '';
    actions.append(
      h('button.small', { onclick: () => change(() => mirrorLayer({ grid: unitGridOf(S.project, unit()) }, getLayer(unit(), S.slot))), title: 'Flip the selected layer left to right' }, icon('mirror', 'Mirror')),
      h('button.small', { onclick: copyLayerTo, title: 'Copy the selected layer to another unit' }, icon('copy', 'Copy to unit')),
      h('button.small', { onclick: async () => { if (await confirmBox('Clear layer', `Clear ${LABEL[S.slot]} on ${unit().name}?`, 'Clear')) change(() => setLayer(unit(), S.slot, null)); } }, icon('trash', 'Clear')));
  } };
}
function reorder(name, dir) {
  change(() => {
    const u = unit(); const order = [...(u.order || ENGINE_ORDER)];
    const i = order.indexOf(name); const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    u.order = order;
  });
}
function copyLayerTo() {
  const p = S.project; const L = getLayer(unit(), S.slot);
  if (!L) { toast('This layer is empty.'); return; }
  const d = dialog(`Copy ${LABEL[S.slot]}`);
  const others = Object.entries(p.units).filter(([id]) => id !== S.unitId);
  if (!others.length) { d.body.append(h('p', {}, 'There is no other unit yet. Add one first.')); return; }
  d.body.append(h('p', {}, 'Copy this layer to (it replaces theirs):'),
    h('div.stack', {}, others.map(([id, u]) => h('button', { onclick: () => { change((pp) => setLayer(pp.units[id], S.slot, clone(L))); d.close(); toast(`Copied to ${u.name}`); } }, u.name))));
}

// ---- Units ----

export function unitsPanel() {
  const box = h('section.panel.units', {}, h('h3', {}, 'Units'));
  const list = h('div.unit-list');
  box.append(list, h('div.row.wrap', {},
    h('button.small', { onclick: newUnit }, icon('plus', 'New')),
    h('button.small', { onclick: dupUnit }, icon('copy', 'Duplicate')),
    h('button.small', { onclick: unitSettings }, 'Unit settings'),
    h('button.small', { onclick: delUnit }, icon('trash', 'Delete'))));
  return { el: box, update() {
    list.textContent = '';
    for (const [id, u] of Object.entries(S.project.units)) {
      list.append(h(`button.unit${id === S.unitId ? '.on' : ''}`, { onclick: () => { S.unitId = id; S.frame = 0; emit('view'); }, 'aria-pressed': id === S.unitId ? 'true' : 'false' }, u.name, h('small', {}, id)));
    }
  } };
}
async function newUnit() {
  const name = await askText('New unit', 'Name', 'New unit'); if (!name) return;
  const id = freeId(S.project, name);
  change((p) => { p.units[id] = blankUnit(name); p.units[id].strike.skin = p.outline; });
  S.unitId = id; S.slot = 'body'; S.mode = 'draw'; emit('view');
}
async function dupUnit() {
  const u = unit(); const name = await askText('Duplicate unit', 'Name of the copy', `${u.name} copy`); if (!name) return;
  const id = freeId(S.project, name);
  change((p) => { p.units[id] = clone(u); p.units[id].name = name; });
  S.unitId = id; emit('view');
}
async function delUnit() {
  if (Object.keys(S.project.units).length < 2) { toast('A set needs at least one unit.'); return; }
  if (!(await confirmBox('Delete unit', `Delete ${unit().name}? You can undo this.`, 'Delete'))) return;
  change((p) => { delete p.units[S.unitId]; });
  S.unitId = Object.keys(S.project.units)[0]; emit('view');
}

/** Unit settings: name, eye and blink letters, weapon, hand, ear twitch and which timelines it uses. */
export function unitSettings() {
  const p = S.project; const u = unit(); const d = dialog(`Unit settings: ${u.name}`, { wide: true });
  const draft = clone(u); const id = { value: S.unitId };
  const num = (get, set, label, min = -40, max = 80) => h('label.field.inline', {}, h('span', {}, label), h('input', { type: 'number', value: get(), min, max, onchange: (e) => set(Number(e.target.value)) }));
  const letter = (get, set, label) => h('label.field.inline', {}, h('span', {}, label), h('select', { onchange: (e) => set(e.target.value || undefined) }, h('option', { value: '' }, '(none)'), Object.keys(p.palette).map((k) => h('option', { value: k, selected: get() === k }, k))));
  const tlSelect = (anim) => h('label.field.inline', {}, h('span', {}, anim[0].toUpperCase() + anim.slice(1)), h('select', { onchange: (e) => { draft.anims[anim] = e.target.value; } },
    Object.entries(p.timelines).filter(([, t]) => t.kind === anim).map(([k, t]) => h('option', { value: k, selected: draft.anims[anim] === k }, t.name))));
  d.body.append(
    h('div.cols', {},
      h('div', {},
        h('h4', {}, 'Name'),
        h('label.field', {}, h('span', {}, 'Name'), h('input', { type: 'text', value: draft.name, oninput: (e) => { draft.name = e.target.value; } })),
        h('label.field', {}, h('span', {}, 'Id used by the game (hasSprite, idleHref)'), h('input', { type: 'text', value: id.value, oninput: (e) => { id.value = e.target.value.trim(); } })),
        h('h4', {}, 'Eyes'),
        letter(() => draft.eye, (v) => { draft.eye = v; }, 'Eye colour (E pixels)'),
        letter(() => draft.lid, (v) => { draft.lid = v || p.outline; }, 'Lid colour when blinking'),
        h('h4', {}, 'Ear twitch'),
        h('p.hint', {}, 'Body pixels at or above this row and at or right of this column lift a pixel when the pose says ear up.'),
        num(() => draft.ear.maxRow, (v) => { draft.ear.maxRow = v; }, 'Top rows up to'),
        num(() => draft.ear.minX, (v) => { draft.ear.minX = v; }, 'From column')),
      h('div', {},
        h('h4', {}, 'Attack weapon'),
        h('label.field.inline', {}, h('span', {}, 'Kind'), h('select', { onchange: (e) => { draft.strike.kind = e.target.value; } }, ['sword', 'spear'].map((k) => h('option', { value: k, selected: draft.strike.kind === k }, k === 'sword' ? 'Sword' : 'Spear')))),
        h('label.check', {}, h('input', { type: 'checkbox', checked: !!draft.strike.pennant, onchange: (e) => { draft.strike.pennant = e.target.checked; } }), h('span', {}, 'Pennant on the spear')),
        num(() => draft.strike.hand[0], (v) => { draft.strike.hand[0] = v; }, 'Hand column'),
        num(() => draft.strike.hand[1], (v) => { draft.strike.hand[1] = v; }, 'Hand row'),
        letter(() => draft.strike.skin, (v) => { draft.strike.skin = v || p.outline; }, 'Hand colour'),
        h('h4', {}, 'Animations this unit plays'),
        ...ANIMS.concat(EXTRA_ANIMS.filter((a) => draft.anims[a])).map(tlSelect))),
    h('div.row.end', {}, h('button', { onclick: d.close }, 'Cancel'), h('button.primary', { onclick: () => {
      const newId = id.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      if (newId !== S.unitId && (S.project.units[newId] || !/^[a-z]/.test(newId))) { toast('That id is taken or does not start with a letter.', 'bad'); return; }
      checkpoint();
      const units = {};
      for (const [k, v] of Object.entries(S.project.units)) units[k === S.unitId ? newId : k] = k === S.unitId ? draft : v;
      S.project.units = units; S.unitId = newId;
      emit('project'); d.close();
    } }, 'Save')));
}

/** Set settings: body size, margins, scale and title. */
export function setSettings() {
  const p = S.project; const d = dialog('Set settings', { wide: true });
  const g = clone(p.grid); const meta = { title: p.title, name: p.name };
  const num = (k, label, min, max) => h('label.field.inline', {}, h('span', {}, label), h('input', { type: 'number', value: g[k], min, max, onchange: (e) => { g[k] = Number(e.target.value); } }));
  d.body.append(
    h('div.cols', {},
      h('div', {},
        h('h4', {}, 'Set'),
        h('label.field', {}, h('span', {}, 'Title'), h('input', { type: 'text', value: meta.title, oninput: (e) => { meta.title = e.target.value; } })),
        h('label.field', {}, h('span', {}, 'File name (sprites/<name>.json)'), h('input', { type: 'text', value: meta.name, oninput: (e) => { meta.name = e.target.value; } })),
        h('h4', {}, 'Body'),
        num('w', 'Width (art pixels)', 4, 64), num('h', 'Height (art pixels)', 4, 64),
        num('px', 'Map units per art pixel (PX)', 1, 32)),
      h('div', {},
        h('h4', {}, 'Margins around the body'),
        h('p.hint', {}, 'Frames are drawn on a bigger canvas so attacks can reach outside the body. The game lines the body up using the left and top margins (OX and OY).'),
        num('ox', 'Left (OX)', 0, 40), num('oy', 'Top (OY)', 0, 40), num('right', 'Right', 0, 60), num('bottom', 'Bottom', 0, 40))),
    h('div.row.end', {}, h('button', { onclick: d.close }, 'Cancel'), h('button.primary', { onclick: () => {
      change((pp) => {
        const resize = g.w !== pp.grid.w || g.h !== pp.grid.h;
        pp.grid = g; pp.title = meta.title || pp.title; pp.name = (meta.name || pp.name).toLowerCase().replace(/[^\w-]+/g, '-');
        if (resize) for (const u of Object.values(pp.units)) for (const L of allLayers(u)) L.rows = L.rows.map((r) => r.padEnd(g.w, '.').slice(0, g.w));
      });
      d.close();
    } }, 'Save')));
}

export const SLOTS = LAYER_SLOTS;
