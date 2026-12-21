// Buildings, wonders and improvements (section 3.4).

import { entryType, req, str, int, num, bool, ref, refs, list, obj, map, oneOf, effects, yields, key, YIELDS } from './fields.js';

const adjacency = list(obj({
  yield: req(oneOf(YIELDS)),
  amount: req(num(-20, 20)),
  per: int(1, 10),
  countTiles: obj({ terrain: ref('terrain'), feature: ref('features'), resource: ref('resources'), improvement: ref('improvements') }),
  within: oneOf(['borders', 'adjacent']),
}));

const buildingFields = {
  era: ref('eras'),
  // Districts (D1): the district that holds it; left out, the city centre.
  district: ref('districts', { cascade: 'clear' }),
  cost: req(int(1, 5000)),
  upkeep: int(0, 50),
  requires: obj({
    tech: ref('techs'),
    civic: ref('civics'),
    faction: ref('factions'),
    buildings: refs('buildings', { cascade: 'remove' }),
    projects: refs('wonders', { cascade: 'remove' }),
    nearTerrain: ref('terrain'),
    river: bool(),
    capital: bool(),
    // K4: only factions on this front-line side may build it (all three of a side share their kit).
    side: int(0, 1),
  }),
  replaces: ref('buildings', { cascade: 'clear' }),
  // K4: only on these kinds of world (a shipyard on home worlds and stations).
  builtAt: list(oneOf(['homeworld', 'moon', 'asteroid', 'station', 'world'])),
  // K4: fires each round at enemy ships in this world's orbit (orbital defence guns).
  orbitalGuns: int(0, 100),
  // K4: the base supplies this many hexes further (logistics hubs).
  supplyRange: int(0, 6),
  // Phase 16: influence a turn towards a culture victory (wonders also get tuning.culture.influencePerWonder).
  influence: num(0, 100),
  yields: yields(),
  adjacency,
  specialistSlots: map(oneOf(YIELDS), int(0, 5)),
  // December 2026: slots for great works by kind ('any' takes every kind).
  greatWorkSlots: map(oneOf(['writing', 'art', 'music', 'relic', 'artifact', 'any']), int(1, 6)),
  housing: num(0, 20),
  amenities: int(0, 20),
  defence: int(0, 200),
  effects: effects(),
  icon: str(),
  descriptionKey: key(),
  // D2: a yield for each tile of a kind the city works (the Shipyard: +1 production per unimproved coast).
  perWorkedTile: obj({ terrain: ref('terrain'), unimproved: bool(), yields: req(yields()) }),
  // D2: its district's adjacency again, as this yield (the Shipyard turns the Harbour's into production).
  districtAdjacencyAs: oneOf(YIELDS),
};

export const buildings = entryType('buildings', buildingFields);

export const wonders = entryType('wonders', {
  ...buildingFields,
  era: req(ref('eras')),
  project: bool(),
  // K11: a warhead project: once built, one of its faction's cruisers holding orbit can launch it
  // at a hex (launchWarhead). Every land hex of that hex's region (or within radius, where the
  // map has no regions) becomes this terrain; units there are struck at this strength, bases
  // lose half their people, and the launcher's side loses this much war support.
  warhead: obj({ terrain: req(ref('terrain')), strength: int(0, 100), support: int(0, 50), radius: int(0, 5) }),
  // D3: the tile it takes (Civ VI's placement rules); left out, any land tile in reach.
  placement: obj({
    terrain: refs('terrain'), water: bool(), shore: bool(), flat: bool(), hills: bool(), river: bool(),
    nextToDistrict: str(), districtBuilding: refs('buildings'), feature: refs('features'),
    nextToImprovement: ref('improvements', { cascade: 'clear' }), nextToResource: ref('resources', { cascade: 'clear' }),
  }),
});

export const improvements = entryType('improvements', {
  yields: yields(),
  validTerrain: refs('terrain'),
  validFeatures: refs('features'),
  needsHills: bool(),
  needsResource: bool(),
  water: bool(),
  // D2: only next to a sea resource (and land); +yield per sea resource next to it (the Fishery).
  nextToSeaResource: bool(),
  bonusPerSeaResource: yields(),
  road: bool(),
  removesFeature: bool(),
  defence: int(0, 20),
  // K3: resource: the builder's faction must have it (an arc tower needs petrusite).
  requires: obj({ tech: ref('techs'), civic: ref('civics'), resource: ref('resources'), faction: ref('factions') }),
  moveCost: num(0.1, 10),
  charges: int(0, 5),
  art: str(),
  descriptionKey: key(),
  // K3: how many turns an engineer takes over it (1 when left out).
  turns: int(1, 9),
  // K3: war infrastructure (src/sim/war.js). Built anywhere your side holds; who built it counts.
  war: obj({
    faction: ref('factions'),
    zoc: bool(),
    stopsEntry: bool(),
    freeShot: int(0, 100),
    mineDamage: int(0, 100),
    hidden: bool(),
    antiAir: int(0, 6),
    strikeArmour: int(0, 100),
    arcDamage: int(0, 100),
    bombard: obj({ strength: req(int(1, 200)), range: req(int(1, 6)), crew: bool() }),
    landingBay: bool(),
    supply: int(0, 8),
    heal: int(0, 100),
    reveal: int(0, 6),
    // K3: sight round the work for its side (a comms relay); deploy: bases can buy units that appear here (a command post).
    sight: int(0, 8),
    deploy: bool(),
  }),
});

// Districts (docs/DISTRICTS.md, src/sim/districts.js): placed on a tile, earn adjacency, hold buildings.
const fromTile = obj({
  terrain: ref('terrain'), feature: ref('features'), resource: ref('resources'), improvement: ref('improvements'),
  resourceClass: oneOf(['bonus', 'luxury', 'strategic', 'fuel']), district: str(), anyDistrict: bool(), river: bool(), wonder: bool(), seaResource: bool(),
});
export const districts = entryType('districts', {
  era: ref('eras'),
  descriptionKey: key(),
  kind: oneOf(['specialty', 'exempt', 'empire', 'centre']),
  cost: int(0, 5000),
  requires: obj({ tech: ref('techs'), civic: ref('civics'), faction: ref('factions') }),
  replaces: ref('districts', { cascade: 'clear' }),
  placement: obj({ water: bool(), nextToCentre: bool(), notNextToCentre: bool(), nextToAny: list(oneOf(['river', 'lake', 'oasis', 'mountain'])), hills: bool(), flat: bool() }),
  adjacency: list(obj({ yield: req(oneOf(YIELDS)), amount: req(num(-10, 10)), per: int(1, 10), from: req(fromTile) })),
  boostAdjacent: num(0, 10),
  // D4: once per empire although it counts towards the limit (the Government Plaza, Diplomatic Quarter).
  onePerEmpire: bool(),
  // D4: a unit standing in it defends with this much more strength; it shoots like a city (Encampment).
  garrisonBonus: int(0, 20),
  shoots: bool(),
  yields: yields(),
  effects: effects(),
  housing: num(0, 20),
  amenities: int(0, 20),
  defence: int(0, 200),
  rangedStrength: int(0, 200),
  appeal: int(-5, 5),
  // Great Person points, stored for when great people arrive (they do nothing yet).
  greatPeople: map(str(), int(0, 10)),
  // D6: which code-drawn prop the map uses (campus, harbour, power, greenhouse...); else replaces, else id.
  prop: str(),
  // Stored for a later era a ruleset hasn't reached (docs/DISTRICTS.md 2.3): never buildable.
  inactive: bool(),
  icon: str(),
});
