// K10: where your money goes. Opened from the credits figure in the top bar (click or tap): what
// each base earns, what your troops, ships and buildings cost, the free allowance, and the net,
// world by world (upkeep is paid on each world with that world's own allowance), with a few
// plain suggestions when you are losing money.
//
// Read-only: it uses the views and the same rules the turn uses (cityYields, upkeepOf).

import { cityYields, upkeepOf } from '../../sim/index.js';
import { el, knownWorld } from '../hud/shared.js';

const fmt = (n) => (Math.round(n * 10) / 10).toString();
const signed = (n) => (n > 0 ? `+${fmt(n)}` : fmt(n));

/** The numbers, world by world: [{ world, bases: [{ name, gold }], income, units: [{ type, n, each }], unitGross, free, unitNet, buildings: [{ id, n, each }], buildingNet, net }]. */
export function creditsBreakdown(g) {
  const worlds = g.state.worlds ? g.state.worldOrder : [null];
  const econ = g.ruleset.tuning?.economy ?? {};
  const out = [];
  for (const w of worlds) {
    const wv = w === null ? g.v : g.viewOf(w);
    const kw = knownWorld(wv);
    const mine = wv.cities.filter((c) => c.faction === g.human);
    const myUnits = wv.units.filter((u) => u.faction === g.human);
    if (!mine.length && !myUnits.length) continue;
    const bases = mine.map((c) => ({ name: c.name, gold: cityYields(kw, g.ruleset, c).total.gold }));
    const byType = new Map();
    for (const u of myUnits) {
      const each = g.ruleset.units[u.type]?.upkeep ?? 0;
      if (!each) continue;
      byType.set(u.type, { type: u.type, n: (byType.get(u.type)?.n ?? 0) + 1, each });
    }
    const byBuilding = new Map();
    for (const c of mine) for (const b of c.buildings ?? []) {
      const each = g.ruleset.buildings?.[b]?.upkeep ?? 0;
      if (each) byBuilding.set(b, { id: b, n: (byBuilding.get(b)?.n ?? 0) + 1, each });
    }
    const up = upkeepOf(kw, g.ruleset, g.human);
    const unitGross = [...byType.values()].reduce((n, x) => n + x.n * x.each, 0);
    const free = (econ.freeUpkeep ?? 0) + (econ.freeUpkeepPerCity ?? 0) * mine.length;
    const income = bases.reduce((n, b) => n + b.gold, 0);
    out.push({ world: w, bases, income, units: [...byType.values()], unitGross, free, unitNet: up.units, buildings: [...byBuilding.values()], buildingNet: up.buildings, net: income - up.total });
  }
  return out;
}

export function createCredits(g) {
  const tt = g.tt;
  const name = (kind, id) => g.ruleset.text[(kind === 'unit' ? g.ruleset.units : g.ruleset.buildings)?.[id]?.nameKey] ?? id;

  function open() {
    const rows = creditsBreakdown(g);
    const total = rows.reduce((n, r) => n + r.net, 0);
    const line = (label, value, cls = '') => el(g.doc, 'tr', { class: cls }, el(g.doc, 'td', {}, label), el(g.doc, 'td', { class: 'num' }, value));
    const worldCard = (r) => el(g.doc, 'section', { class: 'war-card credits-world', dataset: { creditsWorld: r.world ?? 'main' } },
      r.world ? el(g.doc, 'h3', {}, g.worldName(r.world)) : null,
      el(g.doc, 'table', { class: 'credits-table' },
        ...r.bases.map((b) => line(tt('credits.base', { base: b.name }), signed(b.gold))),
        line(tt('credits.income'), signed(r.income), 'sub'),
        ...r.units.map((u) => line(tt('credits.unitLine', { n: u.n, unit: name('unit', u.type), each: u.each }), signed(-u.n * u.each))),
        r.unitGross ? line(tt('credits.free', { n: Math.min(r.free, r.unitGross) }), signed(Math.min(r.free, r.unitGross))) : null,
        ...r.buildings.map((b) => line(tt('credits.buildingLine', { n: b.n, building: name('building', b.id), each: b.each }), signed(-b.n * b.each))),
        line(tt('credits.net'), signed(r.net), `total${r.net < 0 ? ' bad' : ''}`)));
    // Plain suggestions when money is short.
    const tips = [];
    if (total < 0 || (g.v.stocks?.gold ?? 0) < 20) {
      const idle = rows.flatMap((r) => r.units).sort((a, b) => b.each * b.n - a.each * a.n)[0];
      if (idle) tips.push(tt('credits.tipUnits', { unit: name('unit', idle.type) }));
      tips.push(tt('credits.tipBuild'));
      tips.push(tt('credits.tipFocus'));
    }
    const body = g.panel.querySelector('[data-field="panel-body"]');
    body.replaceChildren(
      el(g.doc, 'div', { class: 'tree-head' },
        el(g.doc, 'h2', {}, tt('credits.title')),
        el(g.doc, 'span', { class: 'muted small' }, tt('credits.hint')),
        el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'close-credits' }, onclick: () => { g.panel.hidden = true; } }, tt('help.close'))),
      el(g.doc, 'p', { class: `credits-total${total < 0 ? ' bad' : ''}`, dataset: { field: 'credits-total' } }, tt('credits.total', { stock: fmt(g.v.stocks?.gold ?? 0), net: signed(total) })),
      el(g.doc, 'div', { class: 'credits-grid', dataset: { field: 'credits' } }, ...rows.map(worldCard)),
      tips.length ? el(g.doc, 'ul', { class: 'credits-tips' }, ...tips.map((t) => el(g.doc, 'li', {}, t))) : null);
    g.panel.classList.remove('starmap-open');
    g.panel.hidden = false;
    body.querySelector('[data-action="close-credits"]').focus({ preventScroll: true });
  }

  return { open };
}
