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
  if (!art || improved) return null;
  return `world-res-${resourceId}`;
}
