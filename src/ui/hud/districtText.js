// Districts D6 (docs/DISTRICTS.md 7.1): the words for a district's adjacency ("+2 science:
// Mountain x2") and for why a tile can't take one, shared by placement mode, the map tooltip,
// the lenses and the city screen's Districts tab.

/** The name of what an adjacency rule counts (a Mountain, a river, the city centre, any district). */
export function fromName(ruleset, tt, from = {}) {
  const n = (def, id) => ruleset.text?.[def?.nameKey] ?? id;
  if (from.terrain) return n(ruleset.terrain?.[from.terrain], from.terrain);
  if (from.feature) return n(ruleset.features?.[from.feature], from.feature);
  if (from.resource) return n(ruleset.resources?.[from.resource], from.resource);
  if (from.improvement) return n(ruleset.improvements?.[from.improvement], from.improvement);
  if (from.district === 'city_centre') return tt('district.from.centre');
  if (from.district) return n(ruleset.districts?.[from.district], from.district);
  if (from.resourceClass) return tt(`district.from.class.${from.resourceClass}`);
  if (from.anyDistrict) return tt('district.from.anyDistrict');
  if (from.river) return tt('district.from.river');
  if (from.wonder) return tt('district.from.wonder');
  if (from.seaResource) return tt('district.from.seaResource');
  return '?';
}

const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

/** One line per adjacency part: { yield, text: "+1 science: Mountain x2" }. */
export function adjacencyLines(ruleset, tt, parts = []) {
  return parts.map((p) => ({
    yield: p.yield,
    text: tt('district.adjLine', { amount: `+${fmt(p.amount)}`, yield: tt(`tooltip.yield.${p.yield}`).toLowerCase(), from: fromName(ruleset, tt, p.from), count: p.count }),
  }));
}

/** A short "Mountain x2, district x1" summary of what gives the bonus. */
export function adjacencySummary(ruleset, tt, parts = []) {
  return parts.map((p) => `${fromName(ruleset, tt, p.from)} x${p.count}`).join(', ');
}

/** The total as "+3 science, +1 gold" (or the word for nothing). */
export function adjacencyTotal(tt, total = {}) {
  const bits = Object.entries(total).filter(([, v]) => v).map(([y, v]) => `+${fmt(v)} ${tt(`tooltip.yield.${y}`).toLowerCase()}`);
  return bits.length ? bits.join(', ') : tt('district.adjNone');
}

/** Why a tile can't take this district or wonder, in words. */
export function problemText(tt, code) {
  const key = `district.why.${code}`;
  const s = tt(key);
  return s === `[${key}]` ? tt('district.why.other') : s;
}
