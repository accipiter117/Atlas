// Empire tabs for the December 2026 depth pass (docs/DEPTH.md): Governors and Great people (and,
// as they arrive, City-states, Ages and the Congress). Each tab is a function returning a node,
// given { doc, world, view, ruleset, text, state, human, name, act }. Effects are described from
// their data (effectText), so a mod's new governor or great person needs no extra text.

import { t } from '../data/text.js';
import { el } from './hud/shared.js';
import { titlesFree, promotionsOpen, establishTurns, greatKinds, nextGreat, greatCost, pointsPerTurn, patronPrice, ageBars, dedicationsOpen, favourPerTurn, votesCost, strategicResources, sourcesOf, stockpileCap } from '../sim/index.js';

/** One effect in plain words ("+10% food", "Districts 15% cheaper"). */
export function effectText(tt, ruleset, e) {
  const y = (id) => tt(`yield.${id}`);
  const n = (v) => (v > 0 ? `+${v}` : `${v}`);
  switch (e.effect) {
    case 'yieldBonus': return tt('fx.yieldBonus', { n: n(e.amount), yield: y(e.yield) });
    case 'yieldPercent': case 'cityYieldPercent': return tt('fx.yieldPercent', { n: n(e.amount), yield: y(e.yield) });
    case 'growthPercent': return tt('fx.growth', { n: n(e.amount) });
    case 'costPercent': return tt(e.amount < 0 ? 'fx.cheaper' : 'fx.dearer', { what: ruleset.text[ruleset.units?.[e.target]?.nameKey ?? ruleset.buildings?.[e.target]?.nameKey ?? ''] ?? tt(`fx.target.${e.target}`), n: Math.abs(e.amount) });
    case 'amenityBonus': return tt('fx.amenity', { n: n(e.amount) });
    case 'healBonus': return tt('fx.heal', { n: n(e.amount) });
    case 'cityDefence': return tt('fx.defence', { n: n(e.amount) });
    case 'religiousPressure': return tt('fx.pressure', { n: n(e.amount) });
    case 'tradeRouteYield': return tt('fx.tradeRoute', { n: n(e.amount), yield: y(e.yield) });
    case 'influencePerTurn': return tt('fx.influence', { n: n(e.amount) });
    case 'favourPerTurn': return tt('fx.favour', { n: n(e.amount) });
    case 'housingBonus': return tt('fx.housing', { n: n(e.amount) });
    case 'greatPersonPoints': return tt('fx.greatPoints', { n: n(e.amount), kind: e.kind ? (ruleset.text[`gpkind.${e.kind}`] ?? e.kind) : tt('fx.greatPointsAny') });
    default: return e.effect;
  }
}

const list = (tt, ruleset, effects) => (effects ?? []).map((e) => effectText(tt, ruleset, e)).join(', ');

/** The Governors tab. act: { appoint(id), promote(id, promotion), assign(id, city) }. */
export function governorsTab({ doc, world, view, ruleset, text, act }) {
  const tt = (k, a) => t(text, k, a);
  const say = (k, f = '') => ruleset.text[k] ?? f;
  const mine = view.governors?.list ?? {};
  const free = titlesFree(world, view.me);
  const cities = view.cities.filter((c) => c.faction === view.me);
  const cards = Object.values(ruleset.governors ?? {}).map((def) => {
    const g = mine[def.id];
    const open = g ? new Set(promotionsOpen(world, ruleset, view.me, def.id)) : new Set();
    const where = g?.city ? cities.find((c) => c.id === g.city) : null;
    const promos = (def.promotions ?? []).map((p) => {
      const has = g?.promotions.includes(p.id);
      const label = `${say(p.nameKey, p.id)} (${tt('gov.tier', { n: p.tier ?? 1 })}): ${list(tt, ruleset, p.effects)}`;
      return has ? el(doc, 'li', { class: 'ok small' }, `✓ ${label}`)
        : open.has(p.id) && free > 0 ? el(doc, 'li', {}, el(doc, 'button', { type: 'button', class: 'btn small', dataset: { promote: `${def.id}:${p.id}` }, onclick: () => act.promote(def.id, p.id) }, label))
          : el(doc, 'li', { class: 'small muted' }, label);
    });
    const send = g ? el(doc, 'label', { class: 'setup-row small' }, el(doc, 'span', {}, tt('gov.sendTo')),
      el(doc, 'select', { name: `gov-${def.id}`, onchange: (e) => e.target.value && act.assign(def.id, e.target.value) },
        el(doc, 'option', { value: '' }, where ? where.name : tt('gov.nowhere')),
        ...cities.filter((c) => c.id !== g.city).map((c) => el(doc, 'option', { value: c.id }, tt('gov.cityTurns', { city: c.name, n: establishTurns(world, ruleset, view.me, def.id, c.id) }))))) : null;
    return el(doc, 'div', { class: `gov-card${g ? ' current' : ''}`, dataset: { governor: def.id } },
      el(doc, 'strong', {}, say(def.nameKey, def.id)),
      el(doc, 'span', { class: 'small' }, say(def.descriptionKey)),
      el(doc, 'span', { class: 'small muted' }, tt('gov.base', { list: list(tt, ruleset, def.effects) })),
      g ? el(doc, 'span', { class: 'small', dataset: { field: 'gov-where' } }, where ? (g.establishing > 0 ? tt('gov.settling', { city: where.name, n: g.establishing }) : tt('gov.serving', { city: where.name })) : tt('gov.idle'))
        : el(doc, 'button', { type: 'button', class: 'btn small primary', disabled: free < 1, dataset: { appoint: def.id }, onclick: () => act.appoint(def.id) }, tt('gov.appoint')),
      send,
      el(doc, 'ul', { class: 'gov-promos' }, ...promos));
  });
  return el(doc, 'div', { class: 'depth-tab' },
    el(doc, 'p', { dataset: { field: 'gov-titles' } }, tt('gov.titles', { n: free })),
    el(doc, 'p', { class: 'small muted' }, tt('gov.how')),
    el(doc, 'div', { class: 'gov-list' }, ...cards));
}

/** The Great people tab. act: { patron(kind, with) }. */
export function greatPeopleTab({ doc, world, state, view, ruleset, text, name, act }) {
  const tt = (k, a) => t(text, k, a);
  const say = (k, f = '') => ruleset.text[k] ?? f;
  const rate = pointsPerTurn(state, ruleset, view.me);
  const pts = view.greatPeople?.points ?? {};
  const rows = greatKinds(ruleset).map((kind) => {
    const next = nextGreat(state, ruleset, kind);
    const cost = next ? greatCost(state, ruleset, next) : null;
    const price = patronPrice(state, ruleset, view.me, kind);
    const have = Math.floor(pts[kind] ?? 0);
    const deeds = (next?.deeds ?? []).map((d) => Object.entries(d).map(([k, v]) => tt(`gp.deed.${k}`, { n: v, unit: say(ruleset.units?.[v]?.nameKey, String(v)) })).join(', ')).join(', ');
    return el(doc, 'div', { class: 'gp-row', dataset: { kind } },
      el(doc, 'strong', {}, say(`gpkind.${kind}`, tt(`gpkind.${kind}`))),
      next ? el(doc, 'span', {}, tt('gp.next', { person: say(next.nameKey, next.id), have, cost, rate: rate[kind] ?? 0 })) : el(doc, 'span', { class: 'muted' }, tt('gp.noneOpen')),
      next ? el(doc, 'span', { class: 'small' }, tt('gp.does', { deeds: deeds || tt('gp.nothing'), effects: list(tt, ruleset, next.effects) || tt('gp.nothing') })) : null,
      price?.short ? el(doc, 'span', { class: 'gp-buy' },
        el(doc, 'button', { type: 'button', class: 'btn small', disabled: (view.stocks?.gold ?? 0) < price.gold, dataset: { patron: `${kind}:gold` }, onclick: () => act.patron(kind, 'gold') }, tt('gp.buyGold', { n: price.gold })),
        el(doc, 'button', { type: 'button', class: 'btn small', disabled: (view.stocks?.faith ?? 0) < price.faith, dataset: { patron: `${kind}:faith` }, onclick: () => act.patron(kind, 'faith') }, tt('gp.buyFaith', { n: price.faith }))) : null);
  });
  const past = Object.entries(view.greatPeople?.recruited ?? {}).sort((a, b) => b[1].turn - a[1].turn).slice(0, 12)
    .map(([id, r]) => el(doc, 'li', { class: 'small' }, tt('gp.recruitedBy', { person: say(ruleset.greatPeople?.[id]?.nameKey, id), faction: name(r.faction), turn: r.turn })));
  return el(doc, 'div', { class: 'depth-tab' },
    el(doc, 'p', { class: 'small muted' }, tt('gp.how')),
    ...rows,
    past.length ? el(doc, 'h3', {}, tt('gp.past')) : null,
    past.length ? el(doc, 'ul', {}, ...past) : null);
}

/** The Ages tab: your age, era score and its bars, dedications, emergencies, history. act: { dedicate(id) }. */
export function agesTab({ doc, world, view, ruleset, text, name, act }) {
  const tt = (k, a) => t(text, k, a);
  const say = (k, f = '') => ruleset.text[k] ?? f;
  const a = view.age;
  if (!a) return el(doc, 'p', { class: 'muted' }, tt('age.how', { cycle: ruleset.tuning?.ages?.cycleTurns ?? 40 }));
  const bars = ageBars(ruleset, a.era);
  const open = dedicationsOpen(world, ruleset, view.me);
  const ded = (d, choose) => el(doc, 'div', { class: `gov-card${a.dedications.includes(d.id) ? ' current' : ''}`, dataset: { dedication: d.id } },
    el(doc, 'strong', {}, say(d.nameKey, d.id)),
    el(doc, 'span', { class: 'small' }, say(d.descriptionKey)),
    el(doc, 'span', { class: 'small muted' }, tt('age.moments', { list: Object.entries(d.moments ?? {}).map(([k, v]) => `${tt(`moment.${k}`)} +${v}`).join(', ') })),
    choose ? el(doc, 'button', { type: 'button', class: 'btn small primary', dataset: { dedicate: d.id }, onclick: () => act.dedicate(d.id) }, tt('age.chooseThis')) : null);
  const emergencies = (view.emergencies ?? []).filter((e) => e.members.includes(view.me) || e.target === view.me);
  return el(doc, 'div', { class: 'depth-tab' },
    el(doc, 'h3', { dataset: { field: 'age-now' } }, tt('age.now', { age: tt(`age.${a.age}`), turn: a.since })),
    el(doc, 'p', { dataset: { field: 'age-score' } }, tt('age.score', { n: a.score, dark: bars.dark, golden: bars.golden })),
    el(doc, 'div', { class: 'age-bar', role: 'img', 'aria-label': tt('age.score', { n: a.score, dark: bars.dark, golden: bars.golden }) },
      el(doc, 'span', { class: 'age-fill', style: `width:${Math.min(100, Math.round((a.score / Math.max(1, bars.golden)) * 100))}%` }),
      el(doc, 'span', { class: 'age-mark', style: `left:${Math.round((bars.dark / Math.max(1, bars.golden)) * 100)}%` })),
    a.choose > 0 ? el(doc, 'h3', {}, tt('age.choose', { n: a.choose })) : el(doc, 'h3', {}, tt('age.dedications')),
    !a.choose && !a.dedications.length ? el(doc, 'p', { class: 'small muted' }, tt('age.noDedication')) : null,
    el(doc, 'div', { class: 'gov-list' }, ...(a.choose > 0
      ? Object.values(ruleset.dedications ?? {}).filter((d) => open.includes(d.id)).map((d) => ded(d, true))
      : a.dedications.map((id) => ruleset.dedications?.[id]).filter(Boolean).map((d) => ded(d, false)))),
    ...emergencies.map((e) => el(doc, 'p', { class: 'warn', dataset: { field: 'emergency' } }, tt('age.emergency', { city: world.cities?.[e.city]?.name ?? '', target: name(e.target), turn: e.ends }))),
    a.history.length ? el(doc, 'h3', {}, tt('age.history')) : null,
    a.history.length ? el(doc, 'ul', {}, ...a.history.map((h) => el(doc, 'li', { class: 'small' }, tt('age.historyRow', { era: say(ruleset.eras?.[h.era]?.nameKey, h.era), age: tt(`age.${h.age}`), n: h.score })))) : null,
    el(doc, 'p', { class: 'small muted' }, tt('age.how', { cycle: ruleset.tuning?.ages?.cycleTurns ?? 40 })));
}

/** The Congress tab: favour, the session's resolutions to vote on, what is in force. act: { vote(resolution, option, votes, target) }. */
export function congressTab({ doc, state, view, ruleset, text, name, ui, act }) {
  const tt = (k, a) => t(text, k, a);
  const say = (k, f = '') => ruleset.text[k] ?? f;
  const c = view.congress ?? { favour: 0, points: {}, active: [], session: null };
  const target = ruleset.tuning?.congress?.dvpTarget ?? 10;
  const majors = view.factions.filter((f) => f.alive && !f.minor);
  ui.votes ??= {};
  const optLine = (def, o) => say(def.options[o].textKey, o);
  const session = (c.session?.resolutions ?? []).map((r) => {
    const def = ruleset.resolutions?.[r.id];
    if (!def) return null;
    const pick = (ui.votes[r.id] ??= { votes: 1, target: view.me });
    const cost = votesCost(ruleset, pick.votes);
    return el(doc, 'div', { class: 'gp-row', dataset: { resolution: r.id } },
      el(doc, 'strong', {}, say(def.nameKey, r.id)),
      el(doc, 'span', { class: 'small muted' }, say(def.descriptionKey)),
      el(doc, 'span', { class: 'small' }, `A: ${optLine(def, 'A')}`),
      el(doc, 'span', { class: 'small' }, `B: ${optLine(def, 'B')}`),
      r.mine ? el(doc, 'span', { class: 'ok small' }, tt('congress.voted', { option: r.mine.option, n: r.mine.votes })) : el(doc, 'span', { class: 'gp-buy' },
        def.target ? el(doc, 'select', { name: `target-${r.id}`, onchange: (e) => { pick.target = e.target.value; } }, ...majors.map((f) => el(doc, 'option', { value: f.id, selected: f.id === pick.target }, f.id === view.me ? tt('dip.minor.you') : name(f.id)))) : null,
        el(doc, 'select', { name: `votes-${r.id}`, onchange: (e) => { pick.votes = Number(e.target.value); act.refresh(); } },
          ...Array.from({ length: ruleset.tuning?.congress?.maxVotes ?? 5 }, (_, k) => el(doc, 'option', { value: String(k + 1), selected: k + 1 === pick.votes, disabled: votesCost(ruleset, k + 1) > c.favour }, tt('congress.votes', { n: k + 1, cost: votesCost(ruleset, k + 1) })))),
        el(doc, 'button', { type: 'button', class: 'btn small primary', dataset: { vote: `${r.id}:A` }, disabled: cost > c.favour, onclick: () => act.vote(r.id, 'A', pick.votes, def.target ? pick.target : undefined) }, tt('congress.voteA')),
        el(doc, 'button', { type: 'button', class: 'btn small', dataset: { vote: `${r.id}:B` }, disabled: cost > c.favour, onclick: () => act.vote(r.id, 'B', pick.votes, def.target ? pick.target : undefined) }, tt('congress.voteB'))));
  }).filter(Boolean);
  const active = c.active.map((a) => {
    const def = ruleset.resolutions?.[a.id];
    return el(doc, 'li', { class: 'small' }, `${say(def?.nameKey, a.id)}: ${def ? optLine(def, a.option) : a.option}${a.target ? ` (${a.target === view.me ? tt('dip.minor.you') : name(a.target)})` : ''}`);
  });
  const standings = Object.entries(c.points).sort((a, b) => b[1] - a[1]).map(([f, n]) => el(doc, 'li', { class: f === view.me ? 'good small' : 'small' }, `${f === view.me ? tt('dip.minor.you') : name(f)}: ${n} / ${target}`));
  return el(doc, 'div', { class: 'depth-tab' },
    el(doc, 'p', { dataset: { field: 'favour' } }, tt('congress.favour', { n: Math.floor(c.favour), rate: favourPerTurn(state, ruleset, view.me) })),
    c.session ? el(doc, 'h3', {}, tt('congress.session')) : el(doc, 'p', { class: 'muted' }, c.next ? tt('congress.next', { turn: c.next }) : tt('congress.notYet', { era: say(ruleset.eras?.[ruleset.tuning?.congress?.firstEra]?.nameKey, '') })),
    ...session,
    active.length ? el(doc, 'h3', {}, tt('congress.inForce')) : null,
    active.length ? el(doc, 'ul', {}, ...active) : null,
    standings.length ? el(doc, 'h3', {}, tt('congress.points')) : null,
    standings.length ? el(doc, 'ul', {}, ...standings) : null,
    el(doc, 'p', { class: 'small muted' }, tt('congress.how', { every: ruleset.tuning?.congress?.every ?? 30, target })));
}

/** The Resources tab: strategic resource stockpiles. */
export function resourcesTab({ doc, state, view, ruleset, text }) {
  const tt = (k, a) => t(text, k, a);
  const say = (k, f = '') => ruleset.text[k] ?? f;
  const cap = stockpileCap(state, ruleset, view.me);
  const per = ruleset.tuning?.stockpiles?.perSource ?? 2;
  const rows = strategicResources(ruleset).map((r) => el(doc, 'li', { dataset: { resource: r } },
    tt('stock.row', { name: say(ruleset.resources[r].nameKey, r), n: Math.floor(view.stockpiles?.[r] ?? 0), cap, rate: sourcesOf(state, ruleset, view.me, r) * per })));
  return el(doc, 'div', { class: 'depth-tab' }, el(doc, 'ul', {}, ...rows), el(doc, 'p', { class: 'small muted' }, tt('stock.how', { per, cost: ruleset.tuning?.stockpiles?.unitCost ?? 10 })));
}
