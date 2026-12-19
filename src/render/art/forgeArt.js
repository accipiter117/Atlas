// Sprite Forge map art for districts and resources (docs/DECISIONS.md, December 2026: district map art style).
// The skin's districtArt and resourceArt blocks say where the sheets are and how big to draw them; these helpers
// only work out names, so the renderer can load a sheet once and fall back to the code-drawn art until it arrives.

/**
 * The forge sheet for a district, or null to keep the code-drawn one: a unique district has its own set, a standard
 * one uses its city's culture (from the civ's unit look), and the stage is how many buildings stand in it, capped at
 * the district's last stage. Planned and pillaged districts keep the code-drawn look.
 */
export function districtSpriteId(art, districtId, { look, fullness = 0, built = true, pillaged = false } = {}) {
  if (!art || !built || pillaged) return null;
  const last = art.stages?.[districtId];
  if (last === undefined) return null;
  const stage = Math.max(0, Math.min(last, fullness));
  const name = art.artIds?.[districtId] ?? districtId;
  if (art.unique?.includes(districtId)) return `world-district-${name}-${stage}`;
  const culture = art.cultures?.[look];
  return culture ? `world-district-${culture}-${name}-${stage}` : null;
}

/** The forge sheet for a resource's object on the tile, or null once the tile is improved (the improvement shows it). */
export function resourceSpriteId(art, resourceId, improved = false) {
  // objects: false (Matthew, 19 Dec 2026: the objects on the hex were unclear) shows the icon marker alone.
  if (!art || improved || art.objects === false) return null;
  return `world-res-${resourceId}`;
}

/**
 * Where a resource's objects stand on its hex (Matthew, 19 Dec 2026: a few of them, scattered, not centred).
 * The skin's resourceArt.layout gives the number of copies (copies, or copiesOf[id]), the candidate spots as
 * fractions of the hex radius (slots: round the edge, clear of the centre where a unit stands and of the
 * bottom right where the icon marker sits), a little jitter, and whether copies may face either way. The
 * choice is seeded from the tile, so a hex always looks the same and drawing never touches game randomness.
 * Returns [{ dx, dy, mirror, size }], back to front (by dy) so nearer objects overlap farther ones.
 */
export function resourceSpots(art, resourceId, tile, random) {
  const lay = art?.layout;
  if (!lay?.slots?.length) return [{ dx: -0.3, dy: 0.22, mirror: false, size: 1 }];
  const rnd = random(tile, 7177);
  const n = Math.max(1, Math.min(lay.slots.length, lay.copiesOf?.[resourceId] ?? lay.copies ?? 1));
  const order = lay.slots.map((s, i) => ({ s, k: rnd(), i })).sort((a, b) => a.k - b.k || a.i - b.i).slice(0, n);
  const j = lay.jitter ?? 0;
  const sj = lay.sizeJitter ?? 0;
  return order.map(({ s }) => ({
    dx: s[0] + (rnd() * 2 - 1) * j,
    dy: s[1] + (rnd() * 2 - 1) * j,
    mirror: Boolean(lay.mirror) && rnd() < 0.5,
    size: 1 - sj + rnd() * sj,
  })).sort((a, b) => a.dy - b.dy);
}
