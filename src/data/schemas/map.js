// Map content: terrain, features, resources, map sizes and map types (section 3.1).

import { entryType, req, str, key, int, num, bool, yields, refs, ref, oneOf, obj, list, effects } from './fields.js';

export const terrain = entryType('terrain', {
  yields: req(yields()),
  moveCost: req(int(1, 99)),
  impassable: bool(),
  water: bool(),
  blocksSight: bool(),
  defence: int(-20, 20),
  allowsHills: bool(),
  art: str(),
  // K11: how the ground is drawn (a pattern: ice, urban, scrap, deck...) and which ambient
  // effect plays on it (grass, desert, snow, tundra, water); both default to the terrain's id.
  look: str(),
  ambient: oneOf(['grass', 'desert', 'snow', 'tundra', 'water', 'none']),
  // K11: hazards and bars (src/sim/war.js). A hazard hurts units standing here at the start of
  // their faction's turn (chance in percent, 100 if missing), sparing immune factions or tags.
  hazard: obj({ damage: req(int(1, 100)), chance: int(1, 100), cause: str(), immune: refs('factions'), immuneTags: list(str()) }),
  blocksShips: bool(),
  noVehicles: bool(),
  // K11: no base may be founded or placed here (sea ice, void, a reactor core).
  noCity: bool(),
  // How the map generator uses this terrain (section 3.1). Land terrain is
  // picked by climate: the nearest temperature and moisture point wins.
  mapgen: obj({
    role: req(oneOf(['land', 'mountain', 'coast', 'ocean', 'lake'])),
    temperature: num(0, 1),
    moisture: num(0, 1),
  }),
});

export const features = entryType('features', {
  yields: yields(),
  moveCost: int(1, 99),
  defence: int(-20, 20),
  blocksSight: bool(),
  validTerrain: refs('terrain'),
  removable: bool(),
  // What a builder gets for clearing it (harvestFeature): yields to the owning city, and the tech it needs.
  harvest: obj({ yields: yields(), requires: obj({ tech: ref('techs', { cascade: 'clear' }) }) }),
  art: str(),
  // Where the generator places this feature: a chance per valid tile within a climate window.
  mapgen: obj({
    chance: req(num(0, 1)),
    minTemperature: num(0, 1),
    maxTemperature: num(0, 1),
    minMoisture: num(0, 1),
    maxMoisture: num(0, 1),
    needsRiver: bool(),
    avoidsRiver: bool(),
    flatOnly: bool(),
    nearLand: bool(),
    // December 2026 (kelp): only beside land of these terrains, and also scattered onto real-world maps.
    nearLandTerrain: refs('terrain'),
    worldTopUp: bool(),
    // On real-world maps (no climate data there): beside which land, and at what chance (else nearLandTerrain and chance).
    worldNearLandTerrain: refs('terrain'),
    worldChance: num(0, 1),
  }),
});

export const resources = entryType('resources', {
  // December 2026: fuel (coal, oil, uranium) for later eras; stockpiled like strategic resources.
  class: req(oneOf(['bonus', 'luxury', 'strategic', 'fuel'])),
  yields: yields(),
  revealedBy: ref('techs'),
  improvement: ref('improvements', { cascade: 'clear' }),
  improvedYields: yields(),
  validTerrain: refs('terrain'),
  validFeatures: refs('features'),
  needsHills: bool(),
  // December 2026: only on flat land, or only under one of validFeatures.
  flatOnly: bool(),
  featureOnly: bool(),
  // Only beside land of one of these terrains (seals by tundra and snow coasts).
  nearTerrain: refs('terrain'),
  // December 2026: on real-world maps, only in regions that list it (bamboo in East Asia, dates in the deserts).
  regional: bool(),
  frequency: num(0, 10),
  amenities: int(0, 10),
  art: str(),
});

export const mapSizes = entryType('mapSizes', {
  width: req(int(10, 200)),
  height: req(int(10, 200)),
  factions: req(int(1, 16)),
  startSpacing: req(int(2, 30)),
  default: bool(),
});

export const mapTypes = entryType('mapTypes', {
  recipe: req(obj({
    landShare: req(num(0.05, 0.95)),
    landmasses: req(int(1, 20)),
    mountainShare: req(num(0, 0.5)),
    hillShare: num(0, 0.8),
    rivers: req(int(0, 200)),
    inlandSea: bool(),
  })),
  descriptionKey: key(),
  default: bool(),
});


// December 2026: natural wonders (Civ VI): one-of-a-kind tiles placed at the start on the terrain
// they need (terrain), worked for their yields where the tile can be worked, with effects for the
// city whose land they are in (scope thisCity unless given), tourism for their owner and appeal
// for their neighbours. setTerrain turns the tile into that terrain (a lake for the Dead Sea).
export const naturalWonders = entryType('naturalWonders', {
  descriptionKey: key(),
  terrain: req(refs('terrain')),
  setTerrain: ref('terrain'),
  yields: yields(),
  effects: effects(),
  tourism: int(0, 20),
  volcano: bool(),
});
