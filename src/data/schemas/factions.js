// Factions, leaders and city name lists (section 4.6).

import { entryType, req, key, ref, refs, obj, colour, effects, str, list, num, int, oneOf } from './fields.js';

// Culture looks for unit art: civs in one look share its standard unit sheets.
export const LOOKS = Object.freeze(['mediterranean', 'nile_persia', 'celtic', 'steppe', 'chinese', 'east_sea', 'latin', 'orthodox', 'norse', 'islamic']);

const trait = obj({ id: req(str()), nameKey: key(), descriptionKey: key(), effects: effects() });

export const factions = entryType('factions', {
  adjectiveKey: key(),
  descriptionKey: key(),
  colours: req(obj({ primary: req(colour()), secondary: req(colour()) })),
  leaders: req(refs('leaders')),
  startBias: obj({ terrain: refs('terrain'), avoid: refs('terrain') }),
  trait,
  uniqueUnits: refs('units'),
  uniqueBuildings: refs('buildings'),
  // D1: unique districts (Rome's Bath, Carthage's Cothon).
  uniqueDistricts: refs('districts'),
  // December 2026: the historical religions this civ founds, first choice first (religions.json ids).
  religions: list(str()),
  // D4: improvements only this civ's builders make (Persia's Pairidaeza).
  uniqueImprovements: refs('improvements'),
  cityNames: ref('cityNames', { cascade: 'clear' }),
  // H8: how its cities are drawn (a style in src/render/art/cityArt.js), whatever the era.
  cityStyle: oneOf(['ancient', 'stone', 'timber', 'bunker', 'mediterranean', 'northern', 'east_asian', 'steppe']),
  // Unit art (claude/atlas-unit-sprites-plan.md): the culture look whose shared unit sheets
  // this civ's units wear (unit.<type>.<look>), and the look its units of a later era wear.
  look: oneOf(LOOKS),
  lookLater: obj({ look: req(oneOf(LOOKS)), from: req(ref('eras')) }),
  // Phase 19: which side of a front-line war (0 or 1) the faction fights on.
  frontSide: int(0, 1),
  // K4b: what earns this faction glory beyond battles and conquest (src/sim/sides.js).
  ambition: list(obj({
    when: req(oneOf(['battleWon', 'captureWorld', 'landOn', 'captureCapital', 'holdWorld', 'holdOrbit', 'holdCapital', 'resourceWorked'])),
    world: ref('worlds'),
    resource: ref('resources'),
    amount: int(0, 100),
    perTurn: int(0, 20),
    // Held ambitions pay every so many rounds (1 when left out).
    every: int(1, 20),
  })),
  // K4b: unit tags it sells to its allies (an arms dealer).
  sellsArms: list(str()),
});

const VICTORIES = ['conquest', 'science', 'culture', 'religious', 'score'];

export const leaders = entryType('leaders', {
  faction: req(ref('factions')),
  trait,
  agenda: obj({ id: req(str()), nameKey: key(), descriptionKey: key(), likes: str(), hates: str(), weight: int(0, 20) }),
  ai: obj({
    personality: ref('aiPersonalities', { cascade: 'clear' }),
    victoryBias: obj(Object.fromEntries(VICTORIES.map((v) => [v, num(0, 5)])), { open: true }),
  }),
  portrait: str(),
  // How the leader talks in diplomacy (December 2026): the voice.<voice>.* lines, unless the
  // leader has its own leader.<id>.say.* line for the moment.
  voice: oneOf(['proud', 'warm', 'cunning', 'stern', 'fierce']),
});

export const cityNames = entryType('cityNames', {
  names: req(list(str(), { min: 1 })),
});

// A personality multiplies each category of decision (section 9.3), plus how
// bold (war), loyal (treaties) and grudging (old wars) the leader is.
export const aiPersonalities = entryType('aiPersonalities', {
  weights: obj({}, { open: true }),
  boldness: num(0, 2),
  loyalty: num(0, 2),
  grudge: num(0, 2),
  style: oneOf(['builder', 'conqueror', 'builder_conqueror', 'trader', 'zealot', 'explorer']),
});

export const aiWeights = entryType('aiWeights', {
  planner: req(str()),
  weights: req(obj({}, { open: true })),
});
