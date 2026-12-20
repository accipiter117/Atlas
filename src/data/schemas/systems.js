// Trade, espionage, diplomacy, events and victories (sections 3.9 to 3.12).
// Their systems arrive in phases 9 to 16; the schemas exist now so mods can be
// checked against them from day one.

import { entryType, req, int, num, bool, oneOf, effects, key, str, obj, list, any, yields, refs, ref, colour, map } from './fields.js';
import { LOOKS } from './factions.js';

export const trade = entryType('trade', {
  kind: req(oneOf(['domestic', 'foreign'])),
  domain: oneOf(['land', 'sea']),
  originYields: yields(),
  destinationYields: yields(),
  perResource: yields(),
  // December 2026: per region the way crosses, and per working district at the destination (by district id).
  perRegion: yields(),
  perDistrict: obj({}, { open: true }),
});

export const espionage = entryType('espionage', {
  turns: req(int(1, 30)),
  baseOdds: req(int(0, 100)),
  outcome: effects(),
  requiresLevel: int(0, 5),
  descriptionKey: key(),
  // Phase 15: what success does (the engine knows these five), with its numbers.
  action: oneOf(['intel', 'siphon', 'boost', 'sabotage', 'unrest']),
  amount: num(0, 1000),
  cap: int(0, 10000),
  effectTurns: int(1, 100),
});

export const diplomacy = entryType('diplomacy', {
  amount: req(int(-100, 100)),
  reasonKey: key(),
  decays: bool(),
  trigger: str(),
  // December 2026: the most a live reason can come to (the warmonger reason).
  cap: int(-100, 100),
});

export const events = entryType('events', {
  when: req(obj({
    trigger: req(str()),
    chance: num(0, 1),
    conditions: list(any()),
    minTurn: int(0, 2000),
  })),
  textKey: req(key()),
  choices: req(list(obj({ textKey: req(key()), effects: effects() }), { min: 1 })),
  // Phase 16: disasters only happen with the Disasters setup option on.
  disaster: bool(),
});

// Difficulty (section 9.5): the only advantages anyone gets, all listed on the setup screen.
export const difficulty = entryType('difficulty', {
  index: req(int(0, 20)),
  default: bool(),
  aiEffects: effects(),
  humanEffects: effects(),
  aiStartUnits: refs('units'),
  // Difficulty as skill (December 2026): planner weight overrides and a deal margin for the AI's thinking (src/ai/skill.js).
  aiSkill: obj({}, { open: true }),
  summaryKey: req(key()),
});

export const victories = entryType('victories', {
  module: req(str()),
  enabled: req(bool()),
  params: obj({}, { open: true }),
});

// Phase 19: the optional front-line system (tuning.frontline.enabled).
// Capturable sites (a factory, a power plant) and the bonuses their holder's
// side enjoys, through the effects registry.
export const sites = entryType('sites', {
  descriptionKey: key(),
  icon: str(),
  // K11: false for a site worth holding that a side need not hold to take the world.
  key: bool(),
  effects: effects(),
});

// Fixed maps for front-line games: rows of map letters (legend says what each
// letter is), where the front starts (a column), each side's cities and
// units, and the sites on the map.
const placed = obj({ side: req(int(0, 1)), col: req(int(0, 200)), row: req(int(0, 200)) }, { open: true });
export const mapPresets = entryType('mapPresets', {
  descriptionKey: key(),
  legend: req(obj({}, { open: true })),
  rows: req(list(str(), { min: 4 })),
  front: req(int(0, 200)),
  // K2: who holds the ground at the start: split at the front column (the default), all one
  // side's, or nobody's (a neutral world waiting to be claimed). Then cities may be none.
  start: oneOf(['front', 'side0', 'side1', 'neutral']),
  cities: req(list(placed)),
  units: list(placed),
  sites: list(obj({ site: req(ref('sites')), col: req(int(0, 200)), row: req(int(0, 200)) })),
  // H1: a real-world map (kind 'world') plays as an ordinary game; front-line maps are 'front'.
  kind: oneOf(['front', 'world']),
  // H1: rivers along hex edges, a list of [tile, direction] pairs per river.
  rivers: list(list(list(int(0, 99999)))),
  // H1: named regions: ids, a letter per hex (rows), the letter legend, label positions.
  regions: obj({ ids: req(list(str())), legend: req(obj({}, { open: true })), rows: req(list(str())), labels: obj({}, { open: true }) }),
  // December 2026: the larger regions (Iberia, Britannia, Anatolia) that stand in for Civ VI's continents: each
  // groups provinces from regions.ids and names the resources tied to it (a resource tied anywhere on the map
  // appears only in its regions; a luxury tied nowhere does not appear). Names: text area.<id>.name.
  areas: list(obj({ id: req(str()), provinces: req(list(str())), resources: list(ref('resources')) })),
  // H1: start markers on a world map (true start locations), optionally for a named faction.
  starts: list(obj({ col: req(int(0, 200)), row: req(int(0, 200)), civ: str() }, { open: true })),
  // A world map offered in Setup beside the generated map types (the Witcher's Continent).
  offer: bool(),
  // H1: where the map came from (the generator's settings), for the editor and credits.
  source: obj({}, { open: true }),
});

// Killzone Extrasolar War, phase K1a: several worlds in one game (on when any are listed).
// Each world has its own map: a fixed one from mapPresets, or one generated at a size and
// type. Exactly one world is where the game starts (start: true): the first one viewed, and
// on a generated map the one that gets the starting units.
export const worlds = entryType('worlds', {
  descriptionKey: key(),
  kind: req(oneOf(['homeworld', 'moon', 'asteroid', 'station', 'world'])),
  order: req(int(0, 99)),
  start: bool(),
  map: req(obj({ preset: ref('mapPresets'), size: ref('mapSizes'), type: ref('mapTypes') })),
  // K2: fleets in this world's orbit at the start, by side (ships are units with domain space).
  fleets: list(obj({ side: req(int(0, 1)), faction: ref('factions'), ships: req(list(ref('units'), { min: 1 })) })),
  // K4b: whose home world it is (the enemy landing here costs that side war support).
  homeOf: int(0, 1),
  // K7: how its ground looks: every land (and water) colour blended towards a tint by a share
  // (0 to 1), so Helghan reads rust and ash, the moons grey and a station a metal deck.
  art: obj({ tint: req(colour()), land: num(0, 1), water: num(0, 1) }),
  // K2: where the world sits on the star map, in percent of its width and height.
  pos: obj({ x: req(int(0, 100)), y: req(int(0, 100)) }),
  // K3: the world's own theatre rules (src/sim/war.js).
  theatre: obj({
    storm: obj({ every: req(int(2, 20)), offset: int(0, 19), sight: int(-3, 0), blocksOrbit: bool() }),
    toxic: obj({ damage: req(int(1, 50)), terrain: refs('terrain'), immune: refs('factions') }),
    lowGravity: obj({ moves: req(int(1, 3)), tag: str() }),
    noVehicles: bool(),
    vehicleTag: str(),
    // K11: blizzards some turns on the listed (polar) terrain only: sight and moves change, and
    // units there take frostbite damage, sparing immune factions.
    blizzard: obj({ every: req(int(2, 20)), offset: int(0, 19), terrain: refs('terrain'), sight: int(-3, 0), moves: int(-3, 0), damage: int(0, 50), immune: refs('factions') }),
    // K11: thin air: weaker fighting and slower healing for those without the gear.
    thinAir: obj({ strength: int(-10, 0), heal: int(0, 50), immune: refs('factions'), immuneTags: list(str()) }),
    objective: ref('sites'),
    // K3: one side's defenders fight harder in their own bases here (Vekta: the ISA +2).
    homeDefence: obj({ side: req(int(0, 1)), amount: req(int(1, 10)) }),
  }),
});

// K2: the star map's lanes between worlds. turns: how many system turns the jump takes;
// heavyOnly: only fleets of heavy ships (cruisers) may take it.
export const lanes = entryType('lanes', {
  from: req(ref('worlds')),
  to: req(ref('worlds')),
  turns: req(int(1, 9)),
  heavyOnly: bool(),
});

// K2: scenarios, presets of starting ownership: per world, the map preset to use instead of
// the world's own (whose cities and front say who holds it). One is the default.
export const scenarios = entryType('scenarios', {
  descriptionKey: key(),
  default: bool(),
  presets: obj({}, { open: true }),
});

// Historical theatres H2: a ready-made game on a real-world map in a window of history
// (docs/THEATRES.md). A theatre mod holds one; it fixes the map, the dates, the era window, the
// roster and the start: true start locations (a civ's starting units at its marker) or a
// historical setup (cities, units, techs and wars as they stood on the start date).
const at = { col: req(int(0, 200)), row: req(int(0, 200)) };
export const theatres = entryType('theatres', {
  descriptionKey: key(),
  // H8: a short introduction to the period, shown on the setup screen with the map preview.
  introKey: key(),
  map: req(ref('mapPresets')),
  // Years: negative is BC. The game ends and is scored at the end year.
  dates: req(obj({ start: req(int(-5000, 3000)), end: req(int(-5000, 3000)), yearsPerTurn: req(num(0.1, 100)) })),
  // The eras that exist: later ones are removed (with what needs them), earlier ones granted.
  eras: req(obj({ from: req(ref('eras')), to: req(ref('eras')), historicalTo: ref('eras') })),
  civs: req(refs('factions', { min: 2 })),
  minors: refs('minors'),
  startStyle: req(oneOf(['tsl', 'setup'])),
  // TSL: each civ's start marker (else the map preset's start marked for that civ).
  starts: map(str(), obj(at)),
  // A historical setup on the start date.
  setup: obj({
    cities: list(obj({ ...at, civ: req(str()), name: str(), size: int(1, 40), buildings: list(str()), capital: bool(), borders: int(0, 4) }, { open: true })),
    units: list(obj({ ...at, civ: req(str()), type: req(str()) }, { open: true })),
    techs: map(str(), list(str())),
    wars: list(list(str())),
    alliances: list(list(str())),
    // H6: faiths founded before the start: founder (a civ or minor power), holy city by name,
    // beliefs, and the civs and minor powers whose cities follow it.
    religions: list(obj({ religion: req(ref('religions')), founder: req(str()), holyCity: req(str()), beliefs: list(str()), followers: list(str()) })),
  }),
  // Domination: hold this share of the map's named regions for this many turns (H2).
  domination: obj({ regionShare: num(0.1, 1), turns: int(1, 100) }),
  // H7: unification. A civ holding more than half of every one of these regions becomes an
  // empire (once a game): its name (per civ, else nameKey) and effects (a free policy slot).
  unification: obj({ regions: req(list(str())), nameKey: key(), names: map(str(), key()), effects: effects() }),
});

// Historical theatres H3: minor powers (docs/THEATRES.md section 5.4). A minor type is what a
// patron gets: effects through the effects registry, and for some a unit every few turns.
export const minorTypes = entryType('minorTypes', {
  descriptionKey: key(),
  // The icon on its city's name plate and in Diplomacy (December 2026).
  icon: str(),
  effects: effects(),
  gift: obj({ unit: req(str()), every: req(int(1, 100)) }),
  // Envoys (docs/DEPTH.md 5): the yield its envoys bring at 1, 3 and 6.
  envoyYield: oneOf(['food', 'production', 'gold', 'science', 'culture', 'faith']),
});

// A minor power: 1 to 3 cities placed at the start, a small army at home, and its type.
export const minors = entryType('minors', {
  descriptionKey: key(),
  type: req(ref('minorTypes')),
  colour: colour(),
  // A city-state for generated maps (docs/DEPTH.md 5) has no place: it is given one at the start.
  cities: req(list(obj({ col: int(0, 200), row: int(0, 200), name: str(), size: int(1, 40), buildings: list(str()), capital: bool(), borders: int(0, 4) }, { open: true }), { min: 1, max: 3 })),
  units: refs('units'),
  techs: refs('techs'),
  // H8: how its cities are drawn (a style in src/render/art/cityArt.js).
  cityStyle: oneOf(['ancient', 'stone', 'timber', 'bunker', 'mediterranean', 'northern', 'east_asian', 'steppe']),
  // December 2026: the regional look its troops wear (and its district culture), as for civs: no uniques of its own.
  look: oneOf(LOOKS),
  lookLater: obj({ look: req(oneOf(LOOKS)), from: req(ref('eras')) }),
  // A unit given to the patron every few turns, in place of the type's own (Numidia's horsemen).
  gift: obj({ unit: req(str()), every: req(int(1, 100)) }),
  // Kept so old saves still find it, but never drawn for a new game (December 2026).
  retired: bool(),
});

// Historical theatres H4: period goals (docs/THEATRES.md 5.3). A civ's goal is worth points,
// with a bonus for meeting it before a year; the condition is one of the types in
// src/sim/goals.js (CONDITIONS), checked by test/sim/goals.test.js.
export const goals = entryType('goals', {
  civ: req(ref('factions')),
  points: req(int(0, 100)),
  earlyBonus: obj({ beforeYear: req(int(-5000, 3000)), points: req(int(0, 100)) }),
  condition: req(obj({}, { open: true })),
  textKey: req(key()),
});

// The December 2026 depth pass (docs/DEPTH.md section 4): governors and great people.
export const governors = entryType('governors', {
  descriptionKey: key(),
  effects: effects(),
  // The district of his trade: he settles in faster where one is built.
  district: ref('districts', { cascade: 'clear' }),
  establish: int(0, 20),
  promotions: list(obj({ id: req(str()), nameKey: key(), descriptionKey: key(), tier: int(1, 5), effects: effects() })),
});

export const greatPeople = entryType('greatPeople', {
  kind: req(str()),
  era: req(ref('eras', { cascade: 'clear' })),
  descriptionKey: key(),
  cost: int(1, 10000),
  deeds: list(obj({ gold: int(0, 5000), faith: int(0, 5000), production: int(0, 5000), boostTechs: int(0, 5), boostCivics: int(0, 5), unit: ref('units', { cascade: 'clear' }), governorTitles: int(0, 3), envoys: int(0, 10) })),
  effects: effects(),
});

// Ages (docs/DEPTH.md 6): a dedication chosen at the start of an age, its effects for the age and
// extra era score for some historic moments.
export const dedications = entryType('dedications', {
  descriptionKey: key(),
  effects: effects(),
  moments: map(str(), int(0, 10)),
  ages: list(oneOf(['dark', 'normal', 'golden', 'heroic'])),
});

// The World Congress (docs/DEPTH.md 7): two options, each with effects for everyone and/or for the
// civ the votes name (target: true).
export const resolutions = entryType('resolutions', {
  descriptionKey: key(),
  target: bool(),
  options: req(obj({
    A: req(obj({ textKey: key(), everyone: effects(), target: effects() })),
    B: req(obj({ textKey: key(), everyone: effects(), target: effects() })),
  })),
});

// Alliances (December 2026): a type chosen when the alliance is signed, whose effects grow with
// its level (tuning diplomacy.allianceLevelTurns per level). Both allies get the level's effects.
export const allianceTypes = entryType('allianceTypes', {
  descriptionKey: key(),
  icon: str(),
  levels: req(list(obj({ effects: effects() }), { min: 1, max: 5 })),
});

// City-state quests (December 2026, src/sim/quests.js): what a city-state asks of you, and how it
// is judged. kind counter: a deed counter rises by count since the quest was given (counter, or
// unitClass for units of a class); tech: learn the tech named when given; tradeRoute: a trade
// route to the city-state. types: the city-state types likelier to ask it.
export const quests = entryType('quests', {
  textKey: key(),
  kind: req(oneOf(['counter', 'tech', 'tradeRoute'])),
  counter: str(),
  unitClass: ref('unitClasses'),
  count: int(1, 20),
  requires: obj({ tech: ref('techs'), civic: ref('civics') }),
  types: refs('minorTypes'),
});
