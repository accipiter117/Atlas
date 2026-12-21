// News from the December 2026 depth pass (docs/DEPTH.md): the calendar, Real Era Stop and the
// systems after it. One function per event type keeps src/ui/game.js from growing; each returns
// the toast text for the human player, or null when the event does not concern them.

import { yearText, workTitle } from './shared.js';

/** ctx: { tt, ruleset, human, civName, techName, civicName }. */
const NEWS = {
  calendarStopped: (e, c) => c.tt('game.calendarStopped', { year: yearText(c.tt, c.ruleset, e.year) }),
  periodClosed: (e, c) => c.tt('game.periodClosed', { name: e.faction ? c.civName(e.faction) : '', points: e.points }),
  greatPersonRecruited: (e, c) => {
    const person = c.ruleset.text[c.ruleset.greatPeople?.[e.person]?.nameKey] ?? e.person;
    if (e.faction === c.human) return c.tt('game.greatPersonYou', { person, city: c.state.cities?.[e.city]?.name ?? '' });
    return c.view.opinions?.[e.faction] ? c.tt('game.greatPersonRival', { faction: c.civName(e.faction), person }) : null;
  },
  prophetReady: (e, c) => (e.faction === c.human ? c.tt('game.prophetReady', { person: c.ruleset.text[c.ruleset.greatPeople?.[e.person]?.nameKey] ?? e.person }) : null),
  governorTitle: (e, c) => (e.faction === c.human ? c.tt('game.governorTitle') : null),
  governorEstablished: (e, c) => (e.faction === c.human ? c.tt('game.governorEstablished', { governor: c.ruleset.text[c.ruleset.governors?.[e.governor]?.nameKey] ?? e.governor, city: c.state.cities?.[e.city]?.name ?? '' }) : null),
  envoyEarned: (e, c) => (e.faction === c.human ? c.tt('game.envoyEarned', { n: e.tokens }) : null),
  envoyWelcome: (e, c) => (e.faction === c.human ? c.tt('game.envoyWelcome', { minor: c.civName(e.minor) }) : null),
  ageBegan: (e, c) => (e.faction === c.human ? c.tt('game.ageBegan', { age: c.tt(`age.${e.age}`).toLowerCase() }) : c.view.opinions?.[e.faction] && e.age !== 'normal' ? c.tt('game.ageBeganRival', { faction: c.civName(e.faction), age: c.tt(`age.${e.age}`).toLowerCase() }) : null),
  villagePopped: (e, c) => (e.faction === c.human ? c.tt(`game.village.${e.kind}`, { n: e.amount ?? '', unit: c.ruleset.text[c.ruleset.units?.[e.unitType]?.nameKey] ?? e.unitType ?? '', city: c.state.cities?.[e.city]?.name ?? '' }) : null),
  greatWorkCreated: (e, c) => {
    if (e.faction !== c.human) return null;
    const title = workTitle(c.tt, c.ruleset, { id: e.work, kind: e.kind, by: e.by });
    const city = c.state.cities?.[e.city]?.name;
    return city ? c.tt('game.greatWork', { title, city }) : c.tt('game.greatWorkStored', { title });
  },
  campSettled: (e, c) => (c.view.fog?.[e.tile] !== 0 ? c.tt('game.campSettled', { name: e.name }) : null),
  cityFreed: (e, c) => (e.from === c.human ? c.tt('game.cityFreedYou', { city: e.name }) : c.view.opinions?.[e.from] ? c.tt('game.cityFreedRival', { city: e.name, faction: c.civName(e.from) }) : null),
  cityRevolted: (e, c) => (e.from === c.human ? c.tt('game.cityRevoltedYou', { city: e.name, faction: c.civName(e.faction) }) : e.faction === c.human ? c.tt('game.cityRevoltedGain', { city: e.name, faction: c.civName(e.from) }) : null),
  emergencyBegan: (e, c) => (e.members.includes(c.human) || e.target === c.human ? c.tt('game.emergencyBegan', { target: c.civName(e.target), city: e.name }) : null),
  emergencyEnded: (e, c) => (e.members.includes(c.human) || e.target === c.human ? c.tt(e.won ? 'game.emergencyWon' : 'game.emergencyLost', { target: c.civName(e.target), city: c.state.cities?.[e.city]?.name ?? '' }) : null),
  congressConvened: (e, c) => c.tt('game.congressConvened'),
  resolutionPassed: (e, c) => { const def = c.ruleset.resolutions?.[e.resolution]; return def ? c.tt('game.resolutionPassed', { resolution: c.ruleset.text[def.nameKey] ?? e.resolution, option: c.ruleset.text[def.options[e.option].textKey] ?? e.option }) : null; },
  disaster: (e, c) => {
    if (!e.factions?.includes(c.human)) return null;
    if (e.kind === 'drought') return c.tt('game.drought', { city: e.name });
    const near = Object.values(c.state.cities ?? {}).find((x) => x.faction === c.human && (e.tiles ?? [e.tile]).some((t) => c.state.owner?.[t] === x.id));
    if (e.kind === 'volcano') return c.tt('game.volcano', { city: near?.name ?? '', n: e.buried ?? 0 });
    if (e.kind === 'hurricane' || e.kind === 'dustStorm' || e.kind === 'blizzard') return c.tt(`game.storm.${e.kind}`, { city: near?.name ?? '', n: e.torn ?? 0 });
    return c.tt('game.flood', { city: near?.name ?? '', n: e.washed });
  },
  featureHarvested: (e, c) => (e.faction === c.human ? c.tt('game.harvested', { city: c.state.cities?.[e.city]?.name ?? '', gain: Object.entries(e.yields).map(([y, n]) => `${n} ${c.tt(`yieldShort.${y}`)}`).join(', '), feature: (c.ruleset.text[c.ruleset.features?.[e.feature]?.nameKey] ?? e.feature).toLowerCase() }) : null),
  repeatLearned: (e, c) => (e.faction === c.human ? c.tt('game.repeatLearned', { item: e.tree === 'civics' ? c.civicName(e.item) : c.techName(e.item), n: e.times }) : null),
};

/** The toast for one event, or null. */
export function depthNews(e, ctx) {
  const f = NEWS[e.type];
  return f ? f(e, ctx) : null;
}

/** Register more news (each later system adds its own). */
export function addNews(more) { Object.assign(NEWS, more); }
