// Sprite Forge 3D (voxel) mode: units made from parts.
//
// A parts library belongs to one template (one skeleton) and offers parts per slot:
//   { format: 'sprite-forge-voxel-parts/1', template, slots: ['legs', 'boots', ...],
//     parts: { slot: { partId: { name, text, pieces: [{ bone, shapes }], anchors } } } }
// A unit names one part per slot (or none, to leave the slot empty) and may add pieces of its
// own:
//   { format: 'sprite-forge-voxel/2', id, name, template, pack,
//     parts: { slot: partId }, extra: [{ bone, shapes }] }
// Slots paint in the library's order, so a later slot wins where two overlap (a helmet over the
// head). Anchors are named points on a bone that effects come from (the muzzle of a rifle).
// A unit may carry parts of its own (ownParts: { slot: { partId: part } }), made by editing a
// library part in the Forge's 3D workshop; they are looked up before the library's.
// The older format, sprite-forge-voxel/1, lists its pieces directly under parts and still works.

export const PARTS_FORMAT = 'sprite-forge-voxel-parts/1';

/** The pieces and anchors of a unit: { parts: [{ id, bone, shapes }], anchors }. */
export function resolve(model, library) {
  if (Array.isArray(model.parts)) return { parts: model.parts, anchors: model.anchors || {} };
  if (!library) throw new Error(`${model.id} is made from parts and needs the ${model.template} parts library`);
  if (library.template !== model.template) throw new Error(`${model.id}: the parts library is for ${library.template}, not ${model.template}`);
  const parts = []; const anchors = {};
  const chosen = model.parts || {};
  for (const slot of Object.keys(chosen)) if (!library.slots.includes(slot)) throw new Error(`${model.id}: there is no ${slot} slot`);
  for (const slot of library.slots) {
    const id = chosen[slot];
    if (!id) continue;
    const part = ((model.ownParts || {})[slot] || {})[id] || (library.parts[slot] || {})[id];
    if (!part) throw new Error(`${model.id}: no ${slot} part called ${id}`);
    part.pieces.forEach((p, i) => parts.push({ id: `${slot}:${id}:${i}`, bone: p.bone, shapes: p.shapes }));
    Object.assign(anchors, part.anchors || {});
  }
  (model.extra || []).forEach((p, i) => parts.push({ id: `extra:${i}`, bone: p.bone, shapes: p.shapes }));
  return { parts, anchors: { ...anchors, ...(model.anchors || {}) } };
}

/** Every part in a library, for pickers: [{ slot, id, name, text }]. */
export function partList(library) {
  const out = [];
  for (const slot of library.slots) for (const [id, p] of Object.entries(library.parts[slot] || {})) out.push({ slot, id, name: p.name || id, text: p.text || '' });
  return out;
}

/** The parts a unit can pick in one slot: its own first, then the library's. */
export function partsFor(model, library, slot) {
  return { ...(library.parts[slot] || {}), ...((model.ownParts || {})[slot] || {}) };
}

// ---- Mirroring left and right (y) ----
// Voxel y fills [y, y + 1], so the mirror of cell y is cell -y, and a continuous y (a centre, a
// rod's end) becomes 1 - y: the body's middle plane is y = 0.5.
const flipCells = ([a, b]) => [0 - Math.max(a, b), 0 - Math.min(a, b)]; // 0 - v, never -0
const flip = (v) => { const r = 1 - v; const q = Math.round(r * 1e9) / 1e9; return Math.abs(q - r) < 1e-12 ? q : r; }; // without floating-point crumbs
export function mirrorShape(sh) {
  const o = JSON.parse(JSON.stringify(sh));
  if (o.box) { const [y0, y1] = flipCells([o.box[1], o.box[4]]); o.box[1] = y0; o.box[4] = y1; }
  if (o.ell) o.ell[1] = flip(o.ell[1]);
  if (o.rbox) { o.rbox[1] = flip(o.rbox[1]); o.rbox[4] = flip(o.rbox[4]); }
  if (o.rod) { o.rod[1] = flip(o.rod[1]); o.rod[4] = flip(o.rod[4]); }
  if (o.at) o.at[1] = 0 - Math.floor(o.at[1]);
  if (o.cut) o.cut = mirrorShape(o.cut);
  if (o.clip && o.clip.y) o.clip.y = flipCells(o.clip.y);
  return o;
}
/** A part with every shape mirrored, its left-side bones swapped for right (thighL and thighR). */
export function mirrorPart(part) {
  const swap = (b) => (/L$/.test(b) ? b.replace(/L$/, 'R') : /R$/.test(b) ? b.replace(/R$/, 'L') : b);
  const anchors = {};
  for (const [k, a] of Object.entries(part.anchors || {})) anchors[k] = { ...a, bone: swap(a.bone), at: [a.at[0], flip(a.at[1]), a.at[2]], ...(a.dir ? { dir: [a.dir[0], 0 - a.dir[1], a.dir[2]] } : {}) };
  return { ...JSON.parse(JSON.stringify(part)), pieces: part.pieces.map((p) => ({ bone: swap(p.bone), shapes: p.shapes.map(mirrorShape) })), ...(part.anchors ? { anchors } : {}) };
}

