// The selection panel's unit card (graphics overhaul G2): a portrait slot, the HP bar,
// stats with icons, action buttons showing their keys, odds against the enemy pointed
// at, promotions.
// Split out of src/ui/game.js (graphics overhaul G1) with no change in behaviour:
// everything the game screen shares comes in through `g` (see game.js).

import { foundingProblem, improvementProblem, builderTargets, preachTarget, combatKind, promotionOptions, raidTarget, neighbourCache, atWar, harvestProblem, harvestYields, pillageableRoute, upgradeTarget, upgradePrice, upgradeProblem, formationPartners, formationProblem, excavateProblem } from '../../sim/index.js';
import { renderTraderList } from '../tradeTab.js';
import { el, fill, knownWorld } from './shared.js';
import { icon, unitIconName } from './icons.js';

// The keys the game screen listens for (src/ui/game.js), shown on the buttons.
const ACTION_KEYS = {
  foundCity: { label: 'B', aria: 'B' },
  fortify: { label: 'F', aria: 'F' },
  skip: { label: 'S', aria: 'S' },
  sleep: { label: 'Z', aria: 'Z' },
  wake: { label: 'Z', aria: 'Z' },
  disband: { label: 'Del', aria: 'Delete' },
};

export function createUnitCard(g) {
  function oddsPanel() {
    if (!g.aim) return null;
    const target = g.aim.spec?.defender.city ? g.tt('odds.city', { name: g.aim.spec.defender.city.name })
      : (() => { const e = g.v.units.find((x) => x.tile === g.aim.tile && x.faction !== g.human); return e ? g.nameOfUnit(e.type, e.faction) : ''; })();
    if (g.aim.peaceWith) {
      return el(g.doc, 'div', { class: 'odds', dataset: { field: 'odds' } }, el(g.doc, 'h3', {}, g.tt('odds.title', { target })),
        el(g.doc, 'p', {}, g.tt('game.refused.atPeace')),
        el(g.doc, 'button', { type: 'button', class: 'btn small wide danger', dataset: { action: 'declare-war' },
          onclick: () => { g.run({ type: 'declareWar', faction: g.human, target: g.aim.peaceWith }); g.aimAt(g.aim.tile); } }, g.tt('game.declareWar', { faction: g.civName(g.aim.peaceWith) })));
    }
    if (!g.aim.odds) return el(g.doc, 'div', { class: 'odds', dataset: { field: 'odds' } }, el(g.doc, 'h3', {}, g.tt('odds.title', { target })));
    const o = g.aim.odds;
    const modText = (side) => {
      const list = g.aim.spec.modifiers[side].map((m) => `${m.amount > 0 ? '+' : ''}${m.amount} ${g.tt(`odds.mod.${m.source.split(':')[0]}`)}`).join(', ');
      return list ? el(g.doc, 'p', { class: 'muted small' }, g.tt('odds.mods', { side: g.tt(`odds.${side}`), list })) : null;
    };
    return el(g.doc, 'div', { class: `odds${o.win > 0.5 ? ' good' : o.lose > 0.3 ? ' bad' : ''}`, dataset: { field: 'odds' } },
      el(g.doc, 'h3', {}, g.tt('odds.title', { target })),
      el(g.doc, 'p', { class: 'win' }, g.tt('odds.win', { p: Math.round(o.win * 100) })),
      o.ranged ? null : el(g.doc, 'p', {}, g.tt('odds.youLose', { hp: Math.round(o.attackerLoss) })),
      el(g.doc, 'p', {}, g.tt('odds.theyLose', { hp: Math.round(o.defenderLoss) })),
      el(g.doc, 'p', { class: 'muted small' }, g.tt('odds.strength', { a: o.attack, d: o.defence })),
      modText('attacker'), modText('defender'));
  }

  function promotionPanel(u) {
    const options = promotionOptions(g.ruleset, u);
    if (!options.length) return null;
    return el(g.doc, 'div', { class: 'promote', dataset: { field: 'promote' } },
      el(g.doc, 'h3', {}, g.tt('promote.title')),
      ...options.map((id) => {
        const p = g.ruleset.promotions[id];
        return el(g.doc, 'button', { type: 'button', class: 'btn small wide', dataset: { promotion: id },
          onclick: () => { g.run({ type: 'promote', faction: g.human, unit: u.id, promotion: id }); g.render(); } },
        g.tt('promote.pick', { name: g.ruleset.text[p.nameKey] ?? id, text: g.ruleset.text[p.descriptionKey] ?? '' }));
      }));
  }

  function renderUnitCard(u) {
    const card = g.$('[data-field="unit-card"]');
    const actions = g.$('[data-field="actions"]');
    const def = g.ruleset.units[u.type];
    const turnsLeft = u.goto !== null ? (g.plan(u, u.goto)?.arrivesOnTurn ?? 0) + 1 : 0;
    let status = u.goto !== null ? g.tt('game.unit.status.goto', { turns: turnsLeft }) : g.tt(`game.unit.status.${u.activity}`, { turns: u.fortifiedTurns });
    // K3: an engineer on a job that takes several turns, and a unit cut off from supply.
    if (u.building) status = g.tt('game.unit.status.building', { name: g.ruleset.text[g.ruleset.improvements?.[u.building.improvement]?.nameKey] ?? u.building.improvement, turns: u.building.left });
    if (u.cut) status = `${status} · ${g.tt('game.unit.status.cut', { turns: u.cut })}`;
    const thresholds = g.ruleset.tuning?.experience?.promotionThresholds ?? [15, 45, 90, 150];
    const nextAt = thresholds.find((x) => x > (u.xp ?? 0));
    const strength = def.strength ?? 0;
    const hpClass = u.hp >= 70 ? '' : u.hp >= 35 ? ' hurt' : ' low';
    const me = g.v.factions.find((f) => f.id === u.faction);
    // The portrait (graphics overhaul G4): head and shoulders from the unit's sprite sheet in its
    // faction's colour, or its class icon until the sheet has loaded.
    const sheet = g.mapView.sheetFor(u.type, u.faction);
    const face = g.doc.createElement('canvas');
    face.width = 64;
    face.height = 64;
    face.className = 'portrait-art';
    const drawn = sheet?.drawPortrait(face.getContext('2d'), 64, g.colours[u.faction]);
    const worker = (def.tags ?? []).includes('worker');
    // Not loaded yet: draw the card again once it is.
    if (sheet && !drawn) sheet.image?.decode?.().then(() => { if (g.selected === u.id) g.render(); }).catch(() => {});
    const portrait = el(g.doc, 'div', { class: 'portrait', 'aria-hidden': 'true' }, drawn ? face : icon(g.doc, unitIconName(g.ruleset, u.type), { size: 32 }));
    portrait.style.setProperty('--faction-soft', g.ruleset.factions?.[me?.civ]?.colours.primary ?? '');
    const stat = (name, label, value) => el(g.doc, 'li', { title: label }, icon(g.doc, name, { size: 16, label }), el(g.doc, 'span', {}, value));
    // Compact (graphics overhaul G9): about 200px at 1366x768. The portrait, then the name and class
    // on one line with the health bar under them, then every stat and the status on one row.
    fill(card,
      el(g.doc, 'div', { class: 'unit-head' }, portrait,
        el(g.doc, 'div', { class: 'unit-title' },
          el(g.doc, 'p', { class: 'unit-name' }, el(g.doc, 'h2', {}, g.unitName(u)),
            el(g.doc, 'span', { class: 'muted' }, g.isCivilian(u) ? g.tt('game.unit.civilian') : (g.ruleset.text[g.ruleset.unitClasses[def.class]?.nameKey] ?? def.class))),
          el(g.doc, 'div', { class: `hp-bar${hpClass}`, role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(u.hp), 'aria-label': g.tt('game.unit.health', { hp: u.hp }) },
            el(g.doc, 'span', { style: `width:${Math.max(0, Math.min(100, u.hp))}%` })),
          el(g.doc, 'ul', { class: 'stats' },
            g.isCivilian(u) ? null : stat('strength', g.tt('stat.strength'), String(strength)),
            def.rangedStrength ? stat('ranged', g.tt('stat.ranged'), `${def.rangedStrength} (${def.range ?? 1})`) : null,
            stat('moves', g.tt('stat.moves'), el(g.doc, 'span', { dataset: { field: 'moves' } }, `${u.moves}/${def.moves}`)),
            stat('hp', g.tt('stat.hp'), String(u.hp)),
            combatKind(g.ruleset, u) === 'none' ? null : stat('xp', g.tt('stat.xp'), `${u.xp ?? 0}/${nextAt ?? '-'}`),
            worker ? el(g.doc, 'li', { dataset: { field: 'charges' }, title: g.tt('game.unit.charges', { n: u.charges ?? 0 }) }, g.tt('game.unit.charges', { n: u.charges ?? 0 })) : null,
            el(g.doc, 'li', { class: 'status' }, status)))),
      (u.promotions ?? []).length ? el(g.doc, 'p', { class: 'muted small' }, g.tt('game.unit.promotions', { list: u.promotions.map((p) => g.ruleset.text[g.ruleset.promotions[p]?.nameKey] ?? p).join(', ') })) : null,
      promotionPanel(u),
      oddsPanel(),
    );
    // Each button shows its key (and says it to screen readers through aria-keyshortcuts).
    const button = (type, label, disabled = false, extra = '') => el(g.doc, 'button', { type: 'button', class: `btn small${extra}${type === 'disband' && g.confirmDisband ? ' danger' : ''}`, dataset: { act: type }, disabled, onclick: () => g.act(type),
      ...(ACTION_KEYS[type] ? { 'aria-keyshortcuts': ACTION_KEYS[type].aria } : {}) },
    el(g.doc, 'span', {}, label), ACTION_KEYS[type] ? el(g.doc, 'span', { class: 'key', 'aria-hidden': 'true' }, ACTION_KEYS[type].label) : null);
    const foundable = g.isFounder(u) && u.moves > 0 && !foundingProblem(knownWorld(g.v), g.ruleset, g.human, u.tile);
    // Builders: one button per improvement that fits a hex they can reach now.
    const improve = [];
    if (worker) {
      const world = knownWorld(g.v);
      for (const [id, imp] of Object.entries(g.ruleset.improvements ?? {})) {
        for (const tile of builderTargets(world, g.ruleset, id, u.tile)) {
          if (improvementProblem(world, g.ruleset, g.human, id, tile)) continue;
          const label = (imp.turns ?? 1) > 1 ? g.tt('game.action.improveTurns', { name: g.ruleset.text[imp.nameKey] ?? id, turns: imp.turns }) : g.tt('game.action.improve', { name: g.ruleset.text[imp.nameKey] ?? id });
          improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { improve: id }, title: [g.ruleset.text[imp.descriptionKey] ?? '', Object.entries(imp.yields ?? {}).map(([y, n]) => `+${n} ${g.tt(`yieldShort.${y}`)}`).join(', ')].filter(Boolean).join(' '), disabled: u.moves <= 0,
            onclick: () => { const r = g.run({ type: 'buildImprovement', faction: g.human, unit: u.id, improvement: id, tile }); if (r) g.afterOrders(); } }, label));
          break;
        }
      }
      // Clear woods, jungle or marsh for a burst of production or food (December 2026).
      const map = g.state.map;
      const feature = map.feature[u.tile] >= 0 ? map.featureIds[map.feature[u.tile]] : null;
      const fdef = feature ? g.ruleset.features[feature] : null;
      if (fdef?.harvest && g.state.cities?.[g.state.owner?.[u.tile]]?.faction === g.human) {
        const fname = (g.ruleset.text[fdef.nameKey] ?? feature).toLowerCase();
        const why = harvestProblem(g.state, g.ruleset, g.human, u.tile);
        const gain = Object.entries(harvestYields(g.state, g.ruleset, g.human, feature)).map(([y, n]) => `+${n} ${g.tt(`yieldShort.${y}`)}`).join(', ');
        const tech = fdef.harvest.requires?.tech;
        improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'harvest' }, disabled: u.moves <= 0 || Boolean(why),
          title: why === 'needsTech' ? g.tt('unit.harvestNeeds', { tech: g.techName(tech), feature: fname }) : g.tt('unit.harvestTip', { feature: fname, gain, city: g.state.cities[g.state.owner[u.tile]].name }),
          onclick: () => { if (g.run({ type: 'harvestFeature', faction: g.human, unit: u.id })) g.afterOrders(); } }, g.tt('unit.harvest', { feature: fname })));
      }
    }
    // D4: pillage an enemy district this unit stands on.
    if (!worker && u.moves > 0) {
      const world = knownWorld(g.v);
      for (const c of g.v.cities) {
        const d = (c.districts ?? []).find((x) => x.tile === u.tile && x.built && !x.pillaged);
        if (d && c.faction !== g.human && atWar(world, g.human, c.faction)) {
          improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small danger', dataset: { action: 'pillage' }, onclick: () => { if (g.run({ type: 'pillageDistrict', faction: g.human, unit: u.id })) g.afterOrders(); } },
            g.tt('district.pillage', { district: g.ruleset.text[g.ruleset.districts?.[d.id]?.nameKey] ?? d.id })));
        }
      }
    }
    // December 2026: upgrade an old unit (in your own territory, for gold).
    {
      const world = knownWorld(g.v);
      const to = upgradeTarget(world, g.ruleset, u);
      if (to) {
        const why = upgradeProblem(world, g.ruleset, u);
        const toName = g.ruleset.text[g.ruleset.units[to]?.nameKey] ?? to;
        improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'upgrade' }, disabled: Boolean(why), title: why ? g.tt(`unit.upgradeWhy.${why}`, { unit: toName }) : g.tt('unit.upgradeTip', { unit: toName }),
          onclick: () => { if (g.run({ type: 'upgradeUnit', faction: g.human, unit: u.id })) g.afterOrders(); } }, g.tt('unit.upgrade', { unit: toName, gold: upgradePrice(world, g.ruleset, u) })));
      }
    }
    // December 2026: an archaeologist digs an artifact out of an antiquity site.
    if ((def.tags ?? []).includes('archaeologist')) {
      const why = excavateProblem(knownWorld(g.v), g.ruleset, u);
      improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'excavate' }, disabled: Boolean(why), title: why ? g.tt(`unit.excavateWhy.${why}`) : g.tt('unit.excavateTip'),
        onclick: () => { if (!why && g.run({ type: 'excavate', faction: g.human, unit: u.id })) g.afterOrders(); } }, g.tt('unit.excavate')));
    }
    // December 2026: join a same-type unit beside this one into a corps, then an army.
    if (g.ruleset.tuning?.formations && !worker && !g.ruleset.unitClasses?.[g.ruleset.units[u.type]?.class]?.civilian && (u.formation ?? 0) < 2) {
      const world = knownWorld(g.v);
      const partner = formationPartners(world, g.ruleset, u)[0];
      const why = partner ? null : (() => { const same = Object.values(world.units ?? {}).find((o) => o.id !== u.id && o.faction === u.faction && o.type === u.type); return same ? formationProblem(world, g.ruleset, u, same) : 'noPartner'; })();
      const sea = (g.ruleset.units[u.type]?.domain ?? g.ruleset.unitClasses?.[g.ruleset.units[u.type]?.class]?.domain) === 'sea';
      const label = g.tt(`formation.form.${sea ? 'sea' : 'land'}.${(u.formation ?? 0) + 1}`);
      if (partner || (why && why !== 'noPartner' && why !== 'differentTypes')) {
        improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'form-corps' }, disabled: !partner, title: partner ? g.tt('formation.tip') : g.tt(`formation.why.${why}`),
          onclick: () => { if (partner && g.run({ type: 'formCorps', faction: g.human, unit: u.id, with: partner.id })) g.afterOrders(); } }, label));
      }
    }
    // December 2026: pillage an enemy trade route this unit stands on.
    if (!worker && u.moves > 0 && !g.ruleset.unitClasses?.[g.ruleset.units[u.type]?.class]?.civilian) {
      const r = pillageableRoute(knownWorld(g.v), g.human, u.tile);
      if (r) {
        improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small danger', dataset: { action: 'pillage-route' }, title: g.tt('trade.pillageTip', { gold: g.ruleset.tuning.trade?.pillageGold ?? 30 }),
          onclick: () => { if (g.run({ type: 'pillageTradeRoute', faction: g.human, unit: u.id })) g.afterOrders(); } }, g.tt('trade.pillage', { faction: g.civName(r.faction) })));
      }
    }
    const preach = g.ruleset.units[u.type]?.faithOnly && u.religion ? preachTarget(g.world0(), u) : null;
    const isTrader = (g.ruleset.units[u.type]?.tags ?? []).includes('trader');
    if ((g.ruleset.units[u.type]?.tags ?? []).includes('spy')) improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small primary wide', dataset: { action: 'post-spy' }, onclick: () => g.openEmpire('spies') }, g.tt('spies.postFromCard')));
    // K4: special forces (Shadow Marshals) can sabotage an enemy work or base next to them.
    if ((g.ruleset.units[u.type]?.tags ?? []).includes('saboteur') && u.moves > 0) {
      const world = knownWorld(g.v);
      for (const tile of neighbourCache(world.map)[u.tile].filter((j) => j >= 0)) {
        const hit = raidTarget(world, g.ruleset, g.human, tile);
        if (!hit) continue;
        const what = hit.kind === 'base' ? hit.city.name : g.ruleset.text[g.ruleset.improvements[hit.work.id]?.nameKey] ?? hit.work.id;
        improve.push(el(g.doc, 'button', { type: 'button', class: 'btn small primary wide', dataset: { act: 'sabotage', tile: String(tile) },
          onclick: () => { const r = g.run({ type: 'sabotage', faction: g.human, unit: u.id, tile }); if (r) g.afterOrders(); } }, g.tt('game.action.sabotage', { target: what })));
      }
    }
    if (isTrader) improve.push(renderTraderList(g.doc, { world: g.world0(), view: g.v, ruleset: g.ruleset, text: g.text, unit: u, name: g.civName,
      onStart: (city) => { const r = g.run({ type: 'startTradeRoute', faction: g.human, unit: u.id, city }); if (r) g.afterOrders(); } }));
    fill(actions, ...improve, ...[
      preach ? el(g.doc, 'button', { type: 'button', class: 'btn small primary wide', dataset: { act: 'spreadReligion' }, disabled: u.moves <= 0,
        onclick: () => { const r = g.run({ type: 'spreadReligion', faction: g.human, unit: u.id }); if (r) g.afterOrders(); } }, g.tt('game.action.preach', { city: preach.name })) : null,
      g.isFounder(u) ? button('foundCity', g.tt('game.action.found'), !foundable, ' primary') : null,
      g.isCivilian(u) ? null : button('fortify', g.tt('game.action.fortify'), u.activity === 'fortify'),
      button('skip', g.tt('game.action.skip'), u.moves <= 0 || u.activity === 'skip'),
      u.activity === 'sleep' ? button('wake', g.tt('game.action.wake')) : button('sleep', g.tt('game.action.sleep')),
      button('disband', g.confirmDisband ? g.tt('game.action.confirmDisband') : g.tt('game.action.disband')),
    ].filter(Boolean));
    // The how-to hint lives in Help and the empty panel; on a phone (taps differ) it stays here.
    g.$('[data-field="hint"]').textContent = g.lastTouch ? g.tt('game.hint.moveTouch') : '';
  }

  return { oddsPanel, promotionPanel, renderUnitCard };
}
