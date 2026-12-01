// Killzone Extrasolar War K8: a campaign you can follow. The opening briefing (who you are,
// your allies and enemies, where your bases are, your ambition and the ways to win) and the
// Forces list on the star map (every fleet and army of yours, and every base by world).
//
// Read-only: it builds elements from the view (g.v and g.viewOf) and the ruleset, and moves
// the screen only through the callbacks it is given.

import { el } from './shared.js';

/** The short name of a faction (its adjective, such as "Army" or "Stahl"), else its full name. */
export function shortName(g, factionId) {
  const civ = g.v.factions.find((f) => f.id === factionId)?.civ;
  const def = g.ruleset.factions?.[civ];
  return (def?.adjectiveKey && g.ruleset.text[def.adjectiveKey]) || g.civName(factionId);
}

/** The world holding your capital (else your first base, else the first world). */
export function homeWorldOf(state, human) {
  if (!state.worlds) return null;
  const data = (w) => (w === state.world ? state : state.worlds[w]);
  const has = (pred) => state.worldOrder.find((w) => Object.values(data(w)?.cities ?? {}).some(pred));
  return has((c) => c.faction === human && (c.capital || c.originalCapital)) ?? has((c) => c.faction === human) ?? state.world;
}

const sideNameOf = (g, side) => g.ruleset.text[`side.${side}.name`] ?? g.tt('starmap.side', { n: side + 1 });
const swatch = (g, id) => el(g.doc, 'span', { class: 'swatch', style: `background:${g.colours[id] ?? '#888'}`, 'aria-hidden': 'true' });

/** The opening briefing for a side war (null in other games). */
export function briefingCard(g) {
  const war = g.v.war;
  if (!war || !g.v.space) return null;
  const tt = g.tt;
  const me = g.v.factions.find((f) => f.id === g.human);
  const civ = g.ruleset.factions[me.civ];
  const side = war.side;
  const others = g.v.factions.filter((f) => f.id !== g.human && f.alive !== false && f.id !== 'raiders');
  const allies = others.filter((f) => g.sideOf(f.id) === side);
  const enemies = others.filter((f) => g.sideOf(f.id) === 1 - side);
  const who = (list) => el(g.doc, 'ul', { class: 'brief-list' }, ...list.map((f) => el(g.doc, 'li', {}, swatch(g, f.id), g.civName(f.id))));
  const bases = g.v.space.worlds.flatMap((w) => (w.baseList ?? []).filter((b) => b.faction === g.human).map((b) => tt('brief.base', { base: b.name, world: g.worldName(w.id) })));
  const chosen = g.setup?.victories;
  const wins = Object.values(g.ruleset.victories ?? {}).filter((v) => v.enabled && v.module === 'sides' && (!Array.isArray(chosen) || chosen.includes(v.id)));
  const ambition = g.ruleset.text[`ambition.${me.civ}`];
  return el(g.doc, 'article', { class: 'briefing', dataset: { field: 'briefing' }, style: `--faction:${g.colours[g.human] ?? '#888'}` },
    el(g.doc, 'h2', {}, tt('brief.title', { faction: g.civName(g.human) })),
    el(g.doc, 'p', { class: 'brief-lead' }, tt('brief.lead', { side: sideNameOf(g, side), enemy: sideNameOf(g, 1 - side) })),
    el(g.doc, 'div', { class: 'brief-cols' },
      el(g.doc, 'section', {}, el(g.doc, 'h3', {}, tt('brief.allies')), allies.length ? who(allies) : el(g.doc, 'p', { class: 'muted small' }, tt('brief.none'))),
      el(g.doc, 'section', {}, el(g.doc, 'h3', {}, tt('brief.enemies')), who(enemies)),
      el(g.doc, 'section', {}, el(g.doc, 'h3', {}, tt('brief.bases')), el(g.doc, 'ul', { class: 'brief-list' }, ...bases.map((b) => el(g.doc, 'li', {}, b))))),
    el(g.doc, 'h3', {}, tt('brief.strengths')),
    el(g.doc, 'p', {}, `${g.ruleset.text[civ.trait.nameKey] ?? ''}: ${g.ruleset.text[civ.trait.descriptionKey] ?? ''}`),
    ambition ? el(g.doc, 'p', {}, el(g.doc, 'strong', {}, tt('brief.ambition')), ' ', ambition) : null,
    el(g.doc, 'h3', {}, tt('brief.win')),
    wins.length
      ? el(g.doc, 'ul', { class: 'brief-wins' }, ...wins.map((v) => el(g.doc, 'li', {}, el(g.doc, 'strong', {}, g.ruleset.text[v.nameKey] ?? v.id), ': ', g.ruleset.text[v.descriptionKey] ?? '')))
      : el(g.doc, 'p', { class: 'warn' }, tt('brief.noWins')),
    // K11: what each world's ground is like (the Reference has every terrain's numbers).
    Object.keys(g.ruleset.worlds ?? {}).some((w) => g.ruleset.text[`world.${w}.terrain`])
      ? el(g.doc, 'details', { class: 'brief-worlds' }, el(g.doc, 'summary', {}, tt('brief.worlds')),
        el(g.doc, 'ul', { class: 'brief-list' }, ...Object.values(g.ruleset.worlds).sort((a, b) => a.order - b.order).filter((w) => g.ruleset.text[`world.${w.id}.terrain`])
          .map((w) => el(g.doc, 'li', {}, el(g.doc, 'span', {}, el(g.doc, 'strong', {}, g.worldName(w.id)), `: ${g.ruleset.text[`world.${w.id}.terrain`]}`)))))
      : null,
    el(g.doc, 'h3', {}, tt('brief.howTitle')),
    el(g.doc, 'ol', { class: 'brief-how' }, ...['brief.how1', 'brief.how2', 'brief.how3', 'brief.how4'].map((k) => el(g.doc, 'li', {}, tt(k)))));
}

/**
 * The Forces list: your fleets (where, what, troops aboard), your troops and bases world by
 * world, then every base in the war by world in its faction's colour.
 * onFleet(fleetId), onWorld(worldId) and onShow(worldId) move the star map or the screen.
 */
export function forcesPanel(g, { onFleet, onWorld, onShow }) {
  const tt = g.tt;
  const sp = g.v.space;
  const mine = sp.fleets.filter((f) => f.faction === g.human);
  const shipName = (s) => g.ruleset.text[g.ruleset.units[s.type]?.nameKey] ?? s.type;
  const fleetRow = (f) => el(g.doc, 'li', {},
    el(g.doc, 'button', { type: 'button', class: 'text-btn', dataset: { forcesFleet: f.id }, onclick: () => onFleet(f.id) },
      f.transit ? tt('forces.fleetTransit', { to: g.worldName(f.transit.to), turns: f.transit.left }) : tt('forces.fleetAt', { world: g.worldName(f.at) })),
    el(g.doc, 'span', { class: 'small muted' }, ` ${f.ships.map(shipName).join(', ')}`),
    f.cargo?.length ? el(g.doc, 'span', { class: 'small' }, ` · ${tt('starmap.groupsAboard', { n: f.cargo.length })}`) : null);
  const myWorlds = sp.worlds.filter((w) => w.myBases || w.myArmies);
  const worldRow = (w) => el(g.doc, 'li', {},
    el(g.doc, 'button', { type: 'button', class: 'text-btn', dataset: { forcesWorld: w.id }, onclick: () => onShow(w.id) }, g.worldName(w.id)),
    el(g.doc, 'span', { class: 'small' }, ` ${tt('forces.worldLine', { bases: w.myBases, troops: w.myArmies })}`));
  const allBases = sp.worlds.filter((w) => (w.baseList ?? []).length).map((w) => el(g.doc, 'li', {},
    el(g.doc, 'button', { type: 'button', class: 'text-btn', onclick: () => onWorld(w.id) }, g.worldName(w.id)), ': ',
    ...w.baseList.flatMap((b, i) => [i ? ', ' : '', el(g.doc, 'span', { class: 'base-tag' }, swatch(g, b.faction), `${b.name} (${shortName(g, b.faction)})`)])));
  return el(g.doc, 'div', { class: 'forces', dataset: { field: 'forces' } },
    el(g.doc, 'h3', {}, tt('forces.title')),
    el(g.doc, 'h4', {}, tt('forces.fleets', { n: mine.length })),
    mine.length ? el(g.doc, 'ul', { class: 'forces-list' }, ...mine.map(fleetRow)) : el(g.doc, 'p', { class: 'small muted' }, tt('forces.noFleets')),
    el(g.doc, 'h4', {}, tt('forces.troops')),
    myWorlds.length ? el(g.doc, 'ul', { class: 'forces-list' }, ...myWorlds.map(worldRow)) : el(g.doc, 'p', { class: 'small muted' }, tt('forces.noTroops')),
    el(g.doc, 'h4', {}, tt('forces.bases')),
    el(g.doc, 'ul', { class: 'forces-list' }, ...allBases));
}

/** Jumps along the lanes from world a to world b (null if no route); long jumps only for heavy fleets. */
export function jumpsBetween(ruleset, a, b, heavy = false) {
  if (a === b) return 0;
  const lanes = Object.values(ruleset.lanes ?? {}).filter((l) => heavy || !l.heavyOnly);
  const seen = new Map([[a, 0]]);
  const queue = [a];
  while (queue.length) {
    const w = queue.shift();
    for (const l of lanes) {
      const to = l.from === w ? l.to : l.to === w ? l.from : null;
      if (to === null || seen.has(to)) continue;
      seen.set(to, seen.get(w) + 1);
      if (to === b) return seen.get(to);
      queue.push(to);
    }
  }
  return null;
}

/**
 * K10: your side's operations. The war council's objective (if any), every allied fleet carrying
 * troops and where it is bound (an invasion in the making), and your nearest fleet to the
 * objective. { objective, invasions: [{ faction, world, turns, groups, ships }], nearest }.
 */
export function operations(g) {
  const war = g.v.war;
  const sp = g.v.space;
  if (!war || !sp) return null;
  const allied = (f) => f !== g.human && g.sideOf(f) === war.side;
  const objective = war.council?.world ?? null;
  const invasions = sp.fleets
    .filter((f) => allied(f.faction) && (f.groups ?? f.cargo?.length ?? 0) > 0)
    .map((f) => ({ faction: f.faction, world: f.transit?.to ?? f.at, turns: f.transit?.left ?? 0, groups: f.groups ?? f.cargo.length, ships: f.ships.length }))
    .sort((a, b) => a.turns - b.turns || (a.world < b.world ? -1 : 1));
  const mine = sp.fleets.filter((f) => f.faction === g.human && !f.transit);
  let nearest = null;
  if (objective) {
    for (const f of mine) {
      const jumps = jumpsBetween(g.ruleset, f.at, objective, f.ships.every((s) => g.ruleset.units[s.type]?.space?.heavy));
      if (jumps !== null && (!nearest || jumps < nearest.jumps)) nearest = { fleet: f.id, at: f.at, jumps, groups: f.cargo?.length ?? 0 };
    }
  }
  return { objective, proposer: war.council?.proposer ?? null, invasions, nearest };
}

/** The Operations block (star map Forces and the War room). onWorld(worldId) shows a world. */
export function operationsPanel(g, { onWorld }) {
  const tt = g.tt;
  const op = operations(g);
  if (!op) return null;
  const link = (w) => el(g.doc, 'button', { type: 'button', class: 'text-btn', dataset: { opWorld: w }, onclick: () => onWorld(w) }, g.worldName(w));
  const rows = [];
  if (op.objective) {
    rows.push(el(g.doc, 'p', { dataset: { field: 'op-objective' } }, tt('ops.objective'), ' ', link(op.objective),
      op.proposer ? el(g.doc, 'span', { class: 'small muted' }, ` ${tt('ops.proposedBy', { faction: g.civName(op.proposer) })}`) : null));
    const toObjective = op.invasions.filter((i) => i.world === op.objective);
    rows.push(el(g.doc, 'p', { class: 'small' }, toObjective.length ? tt('ops.alliesGoing', { n: toObjective.reduce((n, i) => n + i.groups, 0) }) : tt('ops.alliesNotYet')));
    rows.push(el(g.doc, 'p', { class: 'small' }, op.nearest
      ? tt(op.nearest.jumps === 0 ? 'ops.youThere' : 'ops.youNear', { world: g.worldName(op.nearest.at), n: op.nearest.jumps, groups: op.nearest.groups })
      : tt('ops.youNoFleet')));
  } else rows.push(el(g.doc, 'p', { class: 'small muted' }, tt('ops.noObjective', { turn: g.v.war.nextCouncil })));
  rows.push(el(g.doc, 'h4', {}, tt('ops.invasions')));
  rows.push(op.invasions.length
    ? el(g.doc, 'ul', { class: 'forces-list', dataset: { field: 'op-invasions' } }, ...op.invasions.map((i) => el(g.doc, 'li', {},
      el(g.doc, 'span', { class: 'base-tag' }, el(g.doc, 'span', { class: 'swatch', style: `background:${g.colours[i.faction] ?? '#888'}`, 'aria-hidden': 'true' }), g.civName(i.faction)), ' ',
      tt(i.turns ? 'ops.inbound' : 'ops.over', { groups: i.groups, turns: i.turns }), ' ', link(i.world))))
    : el(g.doc, 'p', { class: 'small muted' }, tt('ops.noInvasions')));
  return el(g.doc, 'div', { class: 'operations', dataset: { field: 'operations' } }, el(g.doc, 'h3', {}, tt('ops.title')), ...rows);
}
