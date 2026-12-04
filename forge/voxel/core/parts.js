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
    const part = (library.parts[slot] || {})[id];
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
