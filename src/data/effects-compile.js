// The effects vocabulary (docs/PLAN.md section 4.7).
//
// Traits, beliefs, policies, buildings and events all describe what they do
// with the same small set of effects, e.g.
//   { "effect": "yieldPercent", "yield": "production", "amount": 10 }
// This file lists every effect name and its fields, so the loader can refuse
// a misspelt effect or a missing field before the game ever runs. Each effect
// gets a handler in src/sim/effects/ when its system arrives.
//
// Mods are data only: a new effect means a change to the engine, never code
// inside a mod.

import { YIELDS, req, num, int, str, oneOf, ref, refs, obj, any } from './schemas/fields.js';

const amount = req(num(-1000, 1000));
const yieldName = req(oneOf(YIELDS));

/** Fields every effect may carry. */
const COMMON = {
  scope: str(),
  chance: num(0, 1),
  turns: int(1, 500),
  when: any(),
};

export const EFFECTS = Object.freeze({
  yieldBonus: { yield: yieldName, amount },
  yieldPercent: { yield: yieldName, amount },
  cityYieldPercent: { yield: yieldName, amount },
  tileYield: { yield: yieldName, amount, terrain: ref('terrain'), feature: ref('features'), resource: ref('resources'), improvement: ref('improvements') },
  freeBuilding: { building: req(ref('buildings')) },
  freeUnit: { unit: req(ref('units')), count: int(1, 20) },
  freeTech: { tech: ref('techs'), count: int(1, 20) },
  freePolicySlot: { slot: req(oneOf(['military', 'economic', 'diplomatic', 'wildcard'])), amount: req(int(1, 5)) },
  combatBonus: { amount, vs: any() },
  moveBonus: { amount: req(int(-5, 5)), class: ref('unitClasses'), domain: oneOf(['land', 'sea']) },
  sightBonus: { amount: req(int(-3, 3)), class: ref('unitClasses'), domain: oneOf(['land', 'sea']) },
  healBonus: { amount },
  // K4 (Killzone Extrasolar War faction traits).
  fleetRange: { world: req(ref('worlds')), amount: req(int(1, 3)) },
  extraStrikes: { amount: req(int(1, 3)) },
  workSpeed: { percent: req(int(1, 90)), worlds: refs('worlds') },
  // Districts D4: one more spy (the Consulate).
  spyCapacity: { amount: int(1, 5) },
  partisans: { world: req(ref('worlds')), unit: req(ref('units')), count: req(int(1, 6)) },
  reconSweep: { radius: req(int(1, 8)) },
  costPercent: { target: req(str()), amount },
  upkeepPercent: { target: str(), amount },
  growthPercent: { amount },
  borderGrowthPercent: { amount },
  amenityBonus: { amount },
  faithPurchase: { target: req(str()) },
  religiousPressure: { amount },
  tradeRouteYield: { yield: yieldName, amount, kind: oneOf(['domestic', 'foreign']) },
  spyBonus: { amount, mission: ref('espionage') },
  opinionModifier: { amount, reasonKey: str(), target: str() },
  popChange: { amount: req(int(-20, 20)) },
  autoRoad: {},
  // The December 2026 depth pass (docs/DEPTH.md): city strength, influence and favour.
  cityDefence: { amount: req(int(-50, 50)) },
  influencePerTurn: { amount: req(num(-20, 20)) },
  favourPerTurn: { amount: req(num(-20, 20)) },
  // December 2026: wonders with lasting and snowballing effects.
  greatPersonPoints: { amount, kind: str(), perDistrict: any() },
  freeGreatPerson: { kind: req(str()), faith: int(0, 2000) },
  researchBoost: { tree: oneOf(['techs', 'civics']), count: req(int(1, 10)) },
  housingBonus: { amount },
});

/** The full field schema for one effect name, or null if the name is unknown. */
export function effectSchema(name) {
  if (!Object.hasOwn(EFFECTS, name)) return null;
  return obj({ effect: req(str()), ...COMMON, ...EFFECTS[name] });
}
