// Sprite Forge 3D workshop, Shapes: light changes to the shapes a part is made of. Move,
// resize or recolour a shape, copy or remove it, add a box, or mirror the whole part. The
// first change copies the part into the unit (ownParts), so the library and other units keep
// the original. Making new parts from nothing stays a job for the model files.

import { W, model, edit, emit, prepared, tpl, lib } from './state.js';
import { partsFor, mirrorPart } from '../core/parts.js';
import { slotName } from './build.js';
import { h, confirmBox } from '../../ui/dom.js';

const KINDS = { box: 'Box', ell: 'Rounded', rod: 'Rod', at: 'One voxel', cut: 'Cut-out' };
const AXES = [['Forward and back', 0, 'Back', 'Forward'], ['Left and right', 1, 'Right', 'Left'], ['Up and down', 2, 'Down', 'Up']];
const kindOf = (sh) => Object.keys(KINDS).find((k) => sh[k]);
const ROLE_ORDER = ['clothA', 'clothB', 'metal', 'leather', 'skin', 'accent'];

/** The part in the open slot, and its shapes in a flat list. */
function current(m = model()) {
  const id = m.parts[W.slot];
  const part = id ? partsFor(m, lib(), W.slot)[id] : null;
  const list = part ? part.pieces.flatMap((p, pi) => p.shapes.map((sh, si) => ({ pi, si, sh, bone: p.bone }))) : [];
  return { id, part, list };
}

/** The model to draw: in Shapes, with the chosen shape shown in white so you can see it. */
export function shownModel() {
  const m = model();
  if (W.tab !== 'shapes' || !W.highlight) return m;
  const { id, part, list } = current(m);
  const at = list[W.shape];
  if (!part || !at || at.sh.cut) return m;
  const copy = structuredClone(part);
  copy.pieces[at.pi].shapes[at.si].c = 'W';
  return { ...m, ownParts: { ...(m.ownParts || {}), [W.slot]: { ...((m.ownParts || {})[W.slot] || {}), [id]: copy } } };
}

/** Change the open slot's part, copying it into the unit first. */
function editPart(fn, group) {
  edit((m) => {
    const id = m.parts[W.slot]; if (!id) return;
    m.ownParts = m.ownParts || {}; m.ownParts[W.slot] = m.ownParts[W.slot] || {};
    if (!m.ownParts[W.slot][id]) m.ownParts[W.slot][id] = structuredClone(lib().parts[W.slot][id]);
    fn(m.ownParts[W.slot][id]);
  }, group);
}
const shapeIn = (part) => { const at = current().list[W.shape]; return at && part.pieces[at.pi].shapes[at.si]; };

function move(sh, axis, d) {
  const t = sh.cut || sh;
  if (t.box) { t.box[axis] += d; t.box[axis + 3] += d; }
  if (t.ell) t.ell[axis] += d;
  if (t.rod) { t.rod[axis] += d; t.rod[axis + 3] += d; }
  if (t.at) t.at[axis] += d;
  const k = ['x', 'y', 'z'][axis];
  if (t.clip && t.clip[k]) t.clip[k] = t.clip[k].map((v) => v + d);
}
function resize(sh, axis, d) {
  const t = sh.cut || sh;
  if (t.box) {
    const lo = Math.min(t.box[axis], t.box[axis + 3]); const hi = Math.max(t.box[axis], t.box[axis + 3]);
    t.box[axis] = lo; t.box[axis + 3] = d > 0 ? hi + 1 : Math.max(lo, hi - 1);
  }
  if (t.ell) t.ell[axis + 3] = Math.max(0.5, t.ell[axis + 3] + d * 0.5);
}
function thicken(sh, d) { const t = sh.cut || sh; t.r = Math.max(0.35, Math.round(((t.r ?? 0.6) + d * 0.15) * 100) / 100); }
function lengthen(sh, d) {
  const t = sh.cut || sh; const r = t.rod;
  const v = [r[3] - r[0], r[4] - r[1], r[5] - r[2]]; const l = Math.hypot(...v) || 1;
  if (d < 0 && l <= 1.5) return;
  for (let i = 0; i < 3; i++) r[i + 3] = Math.round((r[i + 3] + (v[i] / l) * d) * 100) / 100;
}

export function shapesPanel() {
  const slots = h('div.seg.ws-slotseg');
  const head = h('p.hint');
  const list = h('div.ws-shapes');
  const tools = h('div.ws-shape-tools');
  const swatches = h('div.swatches.ws-swatches');
  const highlight = h('input', { type: 'checkbox', checked: W.highlight, onchange: (e) => { W.highlight = e.target.checked; emit('view'); } });
  const partBtns = h('div.row.wrap');
  const el = h('section.panel.ws-shapes-panel', {},
    h('h3', {}, 'Shapes'),
    h('p.hint', {}, 'Small changes to a part: move, resize or recolour its shapes. Your changes stay with this unit.'),
    slots, head, partBtns,
    h('label.check', {}, highlight, ' Show the chosen shape in white'),
    h('h4', {}, 'Shapes in this part'), list,
    tools,
    h('h4', {}, 'Colour'), swatches);

  function update() {
    const m = model();
    if (!lib().slots.includes(W.slot)) W.slot = lib().slots[0];
    slots.textContent = '';
    for (const s of lib().slots) slots.append(h(`button.small${s === W.slot ? '.on' : ''}`, { onclick: () => { W.slot = s; W.shape = 0; emit('view'); } }, slotName(s)));
    const { id, part, list: shapes } = current(m);
    if (W.shape >= shapes.length) W.shape = 0;
    const edited = !!(m.ownParts || {})[W.slot]?.[id];
    head.textContent = part ? `${part.name}${edited ? ', changed for this unit' : ''}. ${shapes.length} shapes.` : 'This slot is empty. Pick a part in Build first.';
    partBtns.textContent = '';
    if (part) {
      partBtns.append(h('button.small', { onclick: () => editPart((p) => { const mp = mirrorPart(p); p.pieces = mp.pieces; if (mp.anchors) p.anchors = mp.anchors; }) }, 'Mirror left and right'));
      if (edited) partBtns.append(h('button.small', { onclick: async () => { if (await confirmBox('Put the part back', `Undo every change to ${part.name} on this unit?`, 'Put back')) edit((x) => { delete x.ownParts[W.slot][id]; if (!Object.keys(x.ownParts[W.slot]).length) delete x.ownParts[W.slot]; if (!Object.keys(x.ownParts).length) delete x.ownParts; }); } }, 'Put the part back'));
    }
    // the shapes
    list.textContent = '';
    const pal = prepared().palette;
    shapes.forEach((s, i) => {
      const kind = kindOf(s.sh);
      list.append(h(`button.ws-shape${i === W.shape ? '.on' : ''}`, { onclick: () => { W.shape = i; emit('view'); } },
        h('i.ws-dot', { style: { background: s.sh.cut ? 'transparent' : pal[s.sh.c] || '#f0f' } }),
        h('span', {}, `${i + 1}. ${KINDS[kind]}`), h('small', {}, ` on the ${s.bone}`)));
    });
    // tools for the chosen shape
    tools.textContent = '';
    const at = shapes[W.shape];
    if (at) {
      const kind = kindOf(at.sh.cut || at.sh); const g = `shape:${W.unitId}:${W.slot}:${W.shape}`;
      const op = (fn, grp) => () => editPart((p) => fn(shapeIn(p)), grp);
      for (const [label, axis, less, more] of AXES) {
        const row = h('div.ws-axis', {}, h('span', {}, label),
          h('button.small', { onclick: op((sh) => move(sh, axis, -1), `${g}:m${axis}`), 'aria-label': `Move ${less.toLowerCase()}` }, less),
          h('button.small', { onclick: op((sh) => move(sh, axis, 1), `${g}:m${axis}`), 'aria-label': `Move ${more.toLowerCase()}` }, more));
        if (kind === 'box' || kind === 'ell') row.append(h('button.small', { onclick: op((sh) => resize(sh, axis, -1), `${g}:s${axis}`) }, 'Smaller'), h('button.small', { onclick: op((sh) => resize(sh, axis, 1), `${g}:s${axis}`) }, 'Bigger'));
        tools.append(row);
      }
      if (kind === 'rod') {
        tools.append(h('div.ws-axis', {}, h('span', {}, 'Rod'),
          h('button.small', { onclick: op((sh) => thicken(sh, -1), `${g}:t`) }, 'Thinner'), h('button.small', { onclick: op((sh) => thicken(sh, 1), `${g}:t`) }, 'Thicker'),
          h('button.small', { onclick: op((sh) => lengthen(sh, -1), `${g}:l`) }, 'Shorter'), h('button.small', { onclick: op((sh) => lengthen(sh, 1), `${g}:l`) }, 'Longer')));
      }
      tools.append(h('div.row.wrap', {},
        h('button.small', { onclick: () => editPart((p) => { const a = current().list[W.shape]; p.pieces[a.pi].shapes.splice(a.si + 1, 0, structuredClone(p.pieces[a.pi].shapes[a.si])); W.shape += 1; }) }, 'Copy shape'),
        h('button.small', { disabled: shapes.length <= 1, onclick: () => editPart((p) => { const a = current().list[W.shape]; p.pieces[a.pi].shapes.splice(a.si, 1); W.shape = Math.max(0, W.shape - 1); }) }, 'Remove shape'),
        h('button.small', { onclick: () => editPart((p) => {
          const a = current().list[W.shape]; const bone = tpl().skeleton.bones.find((b) => b.id === a.bone);
          const [x, y, z] = bone.joint.map(Math.round);
          p.pieces[a.pi].shapes.push({ box: [x, y, z, x + 1, y + 1, z + 1], c: a.sh.c || '7' });
          W.shape = p.pieces.slice(0, a.pi + 1).reduce((t, pc) => t + pc.shapes.length, 0) - 1;
        }) }, 'Add a box')));
    }
    // colours from the army's ramps
    swatches.textContent = '';
    const packRoles = (W.packs[m.pack] || {}).roles || {};
    const letters = [...ROLE_ORDER.flatMap((r) => [...(packRoles[r]?.letters || '')]), 'K'];
    for (const ch of letters) {
      const on = at && !at.sh.cut && at.sh.c === ch;
      swatches.append(h(`button.swatch${on ? '.on' : ''}`, { disabled: !at || !!at.sh.cut, title: ch === 'K' ? 'Outline ink' : `Colour ${ch}`, 'aria-label': ch === 'K' ? 'Outline ink' : `Colour ${ch}`, style: { background: pal[ch] }, onclick: () => editPart((p) => { shapeIn(p).c = ch; }) }));
    }
  }
  return { el, update };
}
