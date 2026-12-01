// K8: the reference screen. Every unit, ship, building and war work with what it costs, what it
// needs, its numbers and what it does (K11: and every world's ground, in a war of worlds), so a
// player can compare before building. It opens from Help and from the "?" beside each item in a
// base's build list (click or tap; nothing is hover-only), and can open straight at one entry.
//
// It only reads the ruleset (and the view for your side); it changes nothing in the game.

import { el } from '../hud/shared.js';

const TABS = ['units', 'ships', 'districts', 'buildings', 'works', 'worlds'];

export function createReference(g) {
  let tab = 'units';
  let bothSides = false;

  const tt = g.tt;
  const say = (key, fallback = '') => (key && g.ruleset.text[key]) || fallback;
  const techName = (id) => say(g.ruleset.techs?.[id]?.nameKey, id);
  const resName = (id) => say(g.ruleset.resources?.[id]?.nameKey, id);
  const factionOnly = (r) => {
    const civ = r?.civ ?? r?.faction;
    return civ ? say(g.ruleset.factions?.[civ]?.nameKey, civ) : null;
  };
  const mySide = () => g.v.war?.side ?? null;

  /** What an item needs: research, a resource, a faction, a capital. */
  function needs(r = {}) {
    const out = [];
    if (r.tech) out.push(tt('ref.needsTech', { tech: techName(r.tech) }));
    if (r.civic) out.push(tt('ref.needsTech', { tech: say(g.ruleset.civics?.[r.civic]?.nameKey, r.civic) }));
    if (r.resource) out.push(tt('ref.needsResource', { resource: resName(r.resource) }));
    const only = factionOnly(r);
    if (only) out.push(tt('ref.only', { faction: only }));
    if (r.capital) out.push(tt('ref.capital'));
    return out.length ? out.join(' · ') : tt('ref.nothing');
  }

  // Your side's units only, unless "both sides" is ticked: a unit for one side, or for one faction
  // of the other side, is left out.
  const sideOfCiv = (civ) => g.ruleset.factions?.[civ]?.frontSide;
  const forSide = (u) => {
    if (bothSides || mySide() === null) return true;
    const civ = u.requires?.civ ?? u.requires?.faction;
    if (civ && sideOfCiv(civ) !== undefined && sideOfCiv(civ) !== mySide()) return false;
    return u.requires?.side === undefined || u.requires.side === mySide();
  };

  function unitRows(space) {
    return Object.values(g.ruleset.units)
      .filter((u) => (u.domain === 'space') === space && forSide(u))
      .sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0) || (a.id < b.id ? -1 : 1))
      .map((u) => {
        const stats = [];
        stats.push(u.strength ? tt('ref.strength', { n: u.strength }) : tt('ref.noFight'));
        if (u.rangedStrength) stats.push(tt('ref.ranged', { n: u.rangedStrength, range: u.range ?? 1 }));
        if (!space) stats.push(tt('ref.moves', { n: u.moves ?? 1 }));
        if (u.upkeep) stats.push(tt('ref.upkeep', { n: u.upkeep }));
        if (space && u.space?.capacity) stats.push(tt('ref.carries', { n: u.space.capacity }));
        if (space && u.space?.lands) stats.push(tt('ref.lands'));
        if (space && u.space?.bombard) stats.push(tt('ref.bombards'));
        if (space && u.space?.heavy) stats.push(tt('ref.heavy'));
        return entry('unit', u.id, say(u.nameKey, u.id), u.cost, stats, needs(u.requires), say(u.descriptionKey), u.requires?.side);
      });
  }

  function buildingRows() {
    const byCost = (a, b) => (a.cost ?? 0) - (b.cost ?? 0) || (a.id < b.id ? -1 : 1);
    return [
      ...Object.values(g.ruleset.buildings ?? {}).sort(byCost).map((b) => entry('building', b.id, say(b.nameKey, b.id), b.cost, [...(b.district && g.ruleset.districts?.[b.district] ? [tt('ref.inDistrict', { district: say(g.ruleset.districts[b.district].nameKey, b.district) })] : []), ...(b.upkeep ? [tt('ref.upkeep', { n: b.upkeep })] : [])], needs(b.requires), say(b.descriptionKey))),
      // Wonders and projects (strategic projects in the war) after the ordinary buildings.
      ...Object.values(g.ruleset.wonders ?? {}).sort(byCost).map((w) => entry('wonder', w.id, say(w.nameKey, w.id), w.cost, [w.project ? tt('ref.project') : tt('ref.wonder')], needs(w.requires), say(w.descriptionKey))),
    ];
  }

  // D4: every district: its kind, what it needs, and the later ones marked as waiting for their era.
  function districtRows() {
    const kindName = (d) => tt(d.inactive ? 'ref.districtLater' : d.kind === 'empire' ? 'ref.districtEmpire' : d.onePerEmpire ? 'ref.districtSpecialtyOne' : d.kind === 'exempt' ? 'ref.districtExempt' : 'ref.districtSpecialty');
    return Object.values(g.ruleset.districts ?? {}).filter((d) => d.kind !== 'centre')
      .sort((a, b) => Number(Boolean(a.inactive)) - Number(Boolean(b.inactive)) || (a.cost ?? 0) - (b.cost ?? 0) || (a.id < b.id ? -1 : 1))
      .map((d) => entry('district', d.id, say(d.nameKey, d.id), d.inactive ? null : d.cost, [kindName(d), ...(d.replaces ? [tt('ref.replaces', { name: say(g.ruleset.districts[d.replaces]?.nameKey, d.replaces) })] : [])], needs(d.requires), say(d.descriptionKey)));
  }

  function workRows() {
    return Object.values(g.ruleset.improvements ?? {})
      .filter((i) => i.war || !g.v.war)
      .map((i) => entry('improvement', i.id, say(i.nameKey, i.id), null, [tt('ref.turns', { n: i.turns ?? 1 })], needs(i.requires), say(i.descriptionKey)));
  }

  // K11: every world of a war: what its ground is like, its own rules, then each kind of ground on
  // it with its yields, movement, defence and any hazard (all read from the data).
  function terrainStats(t) {
    const out = [];
    const ys = Object.entries(t.yields ?? {}).filter(([, n]) => n).map(([y, n]) => `${n} ${say(`tooltip.yield.${y}`, y)}`);
    out.push(ys.length ? ys.join(', ') : tt('ref.noYield'));
    if (t.impassable) out.push(tt('ref.impassable'));
    else out.push(tt('ref.moveCost', { n: t.moveCost ?? 1 }));
    if (t.defence) out.push(tt('ref.defence', { n: t.defence > 0 ? `+${t.defence}` : String(t.defence) }));
    if (t.hazard) out.push(tt(t.hazard.chance ? 'ref.hazardChance' : 'ref.hazard', { n: t.hazard.damage, chance: t.hazard.chance ?? 100 }));
    if (t.noVehicles) out.push(tt('ref.noVehicles'));
    if (t.blocksShips) out.push(tt('ref.blocksShips'));
    if (t.noCity) out.push(tt('ref.noBase'));
    return out;
  }
  function worldRows() {
    const out = [];
    for (const w of Object.values(g.ruleset.worlds ?? {}).sort((a, b) => a.order - b.order)) {
      const p = g.ruleset.mapPresets?.[w.map?.preset];
      const count = new Map();
      for (const row of p?.rows ?? []) for (const ch of row) { const id = p.legend[ch]?.terrain; if (id) count.set(id, (count.get(id) ?? 0) + 1); }
      out.push(el(g.doc, 'article', { class: 'ref-entry ref-world', id: `ref-world-${w.id}`, dataset: { ref: `world:${w.id}` } },
        el(g.doc, 'header', {}, el(g.doc, 'h3', {}, say(w.nameKey, w.id))),
        el(g.doc, 'p', {}, say(`world.${w.id}.terrain`, say(w.descriptionKey))),
        el(g.doc, 'ul', { class: 'ref-terrain' }, ...[...count].sort((a, b) => b[1] - a[1]).map(([id]) => {
          const t = g.ruleset.terrain[id];
          return el(g.doc, 'li', {}, el(g.doc, 'strong', {}, say(t?.nameKey, id)), ': ', terrainStats(t ?? {}).join(' · '), t?.descriptionKey ? el(g.doc, 'span', { class: 'muted small' }, ` ${say(t.descriptionKey)}`) : null);
        }))));
    }
    return out;
  }

  function entry(kind, id, name, cost, stats, need, text, side) {
    return el(g.doc, 'article', { class: 'ref-entry', id: `ref-${kind}-${id}`, dataset: { ref: `${kind}:${id}` } },
      el(g.doc, 'header', {}, el(g.doc, 'h3', {}, name),
        cost !== null && cost !== undefined ? el(g.doc, 'span', { class: 'ref-cost' }, tt('ref.cost', { n: cost })) : null,
        side !== undefined && bothSides && g.ruleset.text[`side.${side}.name`] ? el(g.doc, 'span', { class: 'ref-side small muted' }, g.ruleset.text[`side.${side}.name`]) : null),
      stats.length ? el(g.doc, 'p', { class: 'ref-stats' }, stats.join(' · ')) : null,
      text ? el(g.doc, 'p', {}, text) : null,
      el(g.doc, 'p', { class: 'ref-needs small' }, need));
  }

  function rows() {
    if (tab === 'units') return unitRows(false);
    if (tab === 'ships') return unitRows(true);
    if (tab === 'buildings') return buildingRows();
    if (tab === 'districts') return districtRows();
    if (tab === 'worlds') return worldRows();
    return workRows();
  }

  function render(focus = null) {
    const body = g.panel.querySelector('[data-field="panel-body"]');
    const hasShips = Object.values(g.ruleset.units).some((u) => u.domain === 'space');
    const tabs = TABS.filter((t) => (t !== 'ships' || hasShips) && (t !== 'districts' || Object.keys(g.ruleset.districts ?? {}).length > 1) && (t !== 'worlds' || Object.keys(g.ruleset.worlds ?? {}).length > 1));
    body.replaceChildren(
      el(g.doc, 'div', { class: 'tree-head' },
        el(g.doc, 'h2', {}, tt('ref.title')),
        el(g.doc, 'span', { class: 'muted small' }, tt('ref.hint')),
        el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'close-reference' }, onclick: () => { g.panel.hidden = true; } }, tt('help.close'))),
      el(g.doc, 'div', { class: 'ref-bar', role: 'tablist' },
        ...tabs.map((t) => el(g.doc, 'button', { type: 'button', role: 'tab', class: `city-tab${t === tab ? ' on' : ''}`, 'aria-selected': String(t === tab), dataset: { refTab: t }, onclick: () => { tab = t; render(); } }, tt(`ref.tab.${t}`))),
        mySide() !== null && (tab === 'units' || tab === 'ships') ? el(g.doc, 'label', { class: 'tick small' },
          el(g.doc, 'input', { type: 'checkbox', name: 'ref-both', checked: bothSides, onchange: (e) => { bothSides = e.target.checked; render(); } }), el(g.doc, 'span', {}, tt('ref.bothSides'))) : null),
      el(g.doc, 'div', { class: 'ref-list', dataset: { field: 'reference' } }, ...rows()));
    g.panel.classList.remove('starmap-open');
    g.panel.hidden = false;
    const target = focus ? body.querySelector(`[data-ref="${focus}"]`) : null;
    if (target) { target.classList.add('ref-focus'); target.scrollIntoView({ block: 'center' }); }
    body.querySelector('[data-action="close-reference"]').focus({ preventScroll: true });
  }

  /** Open the reference, optionally at one entry ({ kind: 'unit' | 'building' | 'wonder' | 'improvement', id }). */
  function open(item = null) {
    if (item) {
      const u = item.kind === 'unit' ? g.ruleset.units[item.id] : null;
      tab = item.kind === 'unit' ? (u?.domain === 'space' ? 'ships' : 'units') : item.kind === 'improvement' ? 'works' : item.kind === 'district' ? 'districts' : 'buildings';
      if (u?.requires?.side !== undefined && mySide() !== null && u.requires.side !== mySide()) bothSides = true;
    }
    render(item ? `${item.kind}:${item.id}` : null);
  }

  return { open };
}
