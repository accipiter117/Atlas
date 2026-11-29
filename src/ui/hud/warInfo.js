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
    el(g.doc, 'button', { type: 'button', class: 'link-like', dataset: { forcesFleet: f.id }, onclick: () => onFleet(f.id) },
      f.transit ? tt('forces.fleetTransit', { to: g.worldName(f.transit.to), turns: f.transit.left }) : tt('forces.fleetAt', { world: g.worldName(f.at) })),
    el(g.doc, 'span', { class: 'small muted' }, ` ${f.ships.map(shipName).join(', ')}`),
    f.cargo?.length ? el(g.doc, 'span', { class: 'small' }, ` · ${tt('starmap.groupsAboard', { n: f.cargo.length })}`) : null);
  const myWorlds = sp.worlds.filter((w) => w.myBases || w.myArmies);
  const worldRow = (w) => el(g.doc, 'li', {},
    el(g.doc, 'button', { type: 'button', class: 'link-like', dataset: { forcesWorld: w.id }, onclick: () => onShow(w.id) }, g.worldName(w.id)),
    el(g.doc, 'span', { class: 'small' }, ` ${tt('forces.worldLine', { bases: w.myBases, troops: w.myArmies })}`));
  const allBases = sp.worlds.filter((w) => (w.baseList ?? []).length).map((w) => el(g.doc, 'li', {},
    el(g.doc, 'button', { type: 'button', class: 'link-like', onclick: () => onWorld(w.id) }, g.worldName(w.id)), ': ',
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
