// What a production choice gives (December 2026): the short chips on each row of
// the city's production list and the hover card with the full detail, so two
// choices can be told apart at a glance, as on Civ VI's production panel.

import { itemCost, buildingDef, adjacencyBonus, districtAdjacency } from '../../sim/index.js';
import { unitIconName } from './icons.js';

const YIELD_ORDER = ['food', 'production', 'gold', 'science', 'culture', 'faith'];
const plus = (n) => (n > 0 ? `+${Math.round(n * 10) / 10}` : `${Math.round(n * 10) / 10}`);

function addYields(into, from) {
  for (const [y, n] of Object.entries(from ?? {})) if (n) into[y] = (into[y] ?? 0) + n;
  return into;
}

/** The icon for an item (the row's leading icon). */
export function itemIcon(ruleset, item) {
  if (item.kind === 'unit') return unitIconName(ruleset, item.id);
  if (item.kind === 'district' || item.kind === 'repair') return 'lens-districts';
  if (item.kind === 'wonder') return 'victory';
  return 'production';
}

/**
 * chips: short { icon, text } pieces for the row (what it gives); lines: the hover card's rows.
 * `turns` is the turns to build at this city's production.
 */
export function describeItem(world, ruleset, city, item, tt, turns) {
  const text = (k) => ruleset.text[k] ?? '';
  const chips = [];
  const lines = [];
  const yieldChips = (ys) => {
    for (const y of YIELD_ORDER) if (ys[y]) chips.push({ icon: y, text: plus(ys[y]) });
  };
  const yieldLines = (ys, labelKey = 'info.yieldLine') => {
    for (const y of YIELD_ORDER) if (ys[y]) lines.push({ icon: y, text: tt(labelKey, { n: plus(ys[y]), yield: tt(`yield.${y}`) }) });
  };
  const extras = (def) => {
    if (def.housing) { chips.push({ icon: 'housing', text: plus(def.housing) }); lines.push({ icon: 'housing', text: tt('info.housing', { n: plus(def.housing) }) }); }
    if (def.amenities) { chips.push({ icon: 'amenity', text: plus(def.amenities) }); lines.push({ icon: 'amenity', text: tt('info.amenities', { n: plus(def.amenities) }) }); }
    if (def.defence) { chips.push({ icon: 'hp', text: plus(def.defence) }); lines.push({ icon: 'hp', text: tt('info.defence', { n: plus(def.defence) }) }); }
    const slots = Object.values(def.specialistSlots ?? {}).reduce((a, b) => a + b, 0);
    if (slots) lines.push({ icon: 'population', text: tt('info.specialists', { n: slots }) });
    if (def.influence) lines.push({ icon: 'influence', text: tt('info.influence', { n: plus(def.influence) }) });
    if (def.greatWorkSlots) lines.push({ text: tt('info.workSlots', { slots: Object.entries(def.greatWorkSlots).map(([k, n]) => `${n} ${tt(`greatWork.kind.${k}`)}`).join(', ') }) });
  };
  let title = '';
  let blurb = '';

  if (item.kind === 'unit') {
    const def = ruleset.units[item.id];
    title = text(def.nameKey) || item.id;
    blurb = text(def.descriptionKey);
    const cls = ruleset.unitClasses[def.class] ?? {};
    const tags = def.tags ?? [];
    if (!cls.civilian && def.strength) { chips.push({ icon: 'strength', text: String(def.strength) }); lines.push({ icon: 'strength', text: tt('info.strength', { n: def.strength }) }); }
    if (def.rangedStrength) { chips.push({ icon: 'ranged', text: String(def.rangedStrength) }); lines.push({ icon: 'ranged', text: tt('info.ranged', { n: def.rangedStrength, r: def.range ?? 1 }) }); }
    chips.push({ icon: 'moves', text: String(def.moves) });
    lines.push({ icon: 'moves', text: tt('info.moves', { n: def.moves }) });
    if (tags.includes('founder')) { chips.push({ icon: 'founder', text: tt('info.founderShort') }); lines.push({ icon: 'founder', text: tt('info.founder') }); }
    if (def.charges) { chips.push({ icon: 'worker', text: tt('info.chargesShort', { n: def.charges }) }); lines.push({ icon: 'worker', text: tt('info.charges', { n: def.charges }) }); }
    if (cls.nameKey) lines.push({ text: text(cls.nameKey), muted: true });
    if (def.upkeep) lines.push({ icon: 'gold', text: tt('info.upkeep', { n: def.upkeep }) });
  } else if (item.kind === 'district') {
    const def = ruleset.districts[item.id];
    title = text(def.nameKey) || item.id;
    blurb = text(def.descriptionKey);
    const adj = districtAdjacency(world, ruleset, city, item.id, item.tile).total;
    const ys = addYields(addYields({}, def.yields), adj);
    yieldChips(ys);
    if (Object.keys(adj).length) yieldLines(adj, 'info.adjacencyLine');
    yieldLines(def.yields ?? {});
    extras(def);
    const holds = Object.entries(ruleset.buildings ?? {}).filter(([, b]) => b.district === item.id || (def.replaces && b.district === def.replaces)).map(([id, b]) => text(b.nameKey) || id);
    if (holds.length) lines.push({ text: tt('info.holds', { list: holds.join(', ') }), muted: true });
    if (!chips.length) chips.push({ icon: 'lens-districts', text: holds.length ? tt('info.holdsShort', { n: holds.length }) : tt('info.special') });
  } else if (item.kind === 'building' || item.kind === 'wonder') {
    const def = buildingDef(ruleset, item.id);
    title = text(def.nameKey) || item.id;
    blurb = text(def.descriptionKey);
    const adj = (def.adjacency ?? []).length ? adjacencyBonus(world, ruleset, { ...city, buildings: [...city.buildings, item.id] }, item.id) : [];
    const adjYields = {};
    for (const a of adj) adjYields[a.yield] = (adjYields[a.yield] ?? 0) + a.amount;
    yieldChips(addYields(addYields({}, def.yields), adjYields));
    yieldLines(def.yields ?? {});
    if (Object.keys(adjYields).length) yieldLines(adjYields, 'info.adjacencyLine');
    extras(def);
    if (def.district) lines.push({ icon: 'lens-districts', text: tt('info.inDistrict', { district: text(ruleset.districts?.[def.district]?.nameKey) || def.district }), muted: true });
    if (def.upkeep) lines.push({ icon: 'gold', text: tt('info.upkeep', { n: def.upkeep }) });
    if (!chips.length && (def.effects?.length || blurb)) chips.push({ icon: 'culture', text: tt('info.special') });
  } else {
    title = ruleset.text[ruleset.districts?.[item.id]?.nameKey] ?? item.id;
    blurb = tt('district.repairReason');
  }
  const cost = itemCost(ruleset, item, world, city);
  lines.push({ icon: 'production', text: tt('info.cost', { n: Math.round(cost), turns }), total: true });
  return { title, blurb, chips, lines };
}
