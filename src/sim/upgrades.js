// Unit upgrades (December 2026, Civilization VI). An old unit standing in your own territory, with
// moves left, can be paid up to the unit its line leads to (units.json upgradesTo: a warrior to a
// swordsman, a spearman to a pikeman), once you know what the new unit needs (its tech or civic,
// and its strategic resource). A civ's unique unit upgrades along the line of the unit it replaces,
// and a unit upgrades to its civ's unique version where there is one. The price is the difference
// in production cost times tuning upgrades.goldPerProduction (at least minGold), scaled by the game
// speed. The unit keeps its experience, promotions and health; the upgrade uses up its moves.

import { currentFactionId } from './queries.js';
import { knows, speedMultiplier } from './progression.js';
import { hasResource } from './cities.js';
import { stockpilesOn, canAffordResource, spendResource } from './stockpiles.js';

const tun = (ruleset) => ruleset.tuning?.upgrades ?? {};
const refuse = (code, message) => ({ code, message });

/** The unit type this unit would upgrade to (its civ's own version where there is one), or null. */
export function upgradeTarget(state, ruleset, unit) {
  const def = ruleset.units[unit.type];
  if (!def) return null;
  const to = def.upgradesTo ?? ruleset.units[def.replaces]?.upgradesTo ?? null;
  if (!to || !ruleset.units[to]) return null;
  const civ = state.factions.find((f) => f.id === unit.faction)?.civ;
  const own = Object.entries(ruleset.units).find(([, u]) => u.replaces === to && u.requires?.faction === civ && !u.retired);
  return own ? own[0] : to;
}

/** Gold to upgrade this unit now (null if it has nowhere to go). */
export function upgradePrice(state, ruleset, unit) {
  const to = upgradeTarget(state, ruleset, unit);
  if (!to) return null;
  const t = tun(ruleset);
  const diff = Math.max(0, (ruleset.units[to].cost ?? 0) - (ruleset.units[unit.type].cost ?? 0));
  return Math.max(t.minGold ?? 20, Math.round(diff * (t.goldPerProduction ?? 2) * speedMultiplier(state, ruleset)));
}

/** Why this unit cannot upgrade now (a code), or null. */
export function upgradeProblem(state, ruleset, unit) {
  const to = upgradeTarget(state, ruleset, unit);
  if (!to) return 'noUpgrade';
  const def = ruleset.units[to];
  if (def.requires?.tech && !knows(state, unit.faction, def.requires.tech)) return 'needsTech';
  if (def.requires?.civic && !knows(state, unit.faction, def.requires.civic, 'civics')) return 'needsCivic';
  if (def.requires?.resource && (stockpilesOn(ruleset) ? !canAffordResource(state, ruleset, unit.faction, def) : !hasResource(state, ruleset, unit.faction, def.requires.resource))) return 'needsResource';
  const owner = state.owner?.[unit.tile];
  if (owner === null || owner === undefined || state.cities?.[owner]?.faction !== unit.faction) return 'notHome';
  if (unit.moves <= 0) return 'noMoves';
  const f = state.factions.find((x) => x.id === unit.faction);
  if ((f?.stocks?.gold ?? 0) < upgradePrice(state, ruleset, unit)) return 'tooDear';
  return null;
}

export const upgradeUnit = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    const unit = state.units?.[cmd.unit];
    if (!unit || unit.faction !== cmd.faction) return refuse('notYourUnit', 'Not your unit');
    const p = upgradeProblem(state, ruleset, unit);
    return p ? refuse(p, `Cannot upgrade (${p})`) : null;
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    const to = upgradeTarget(state, ruleset, unit);
    const price = upgradePrice(state, ruleset, unit);
    state.factions.find((f) => f.id === cmd.faction).stocks.gold -= price;
    if (stockpilesOn(ruleset) && ruleset.units[to].requires?.resource) spendResource(state, ruleset, cmd.faction, ruleset.units[to]);
    const from = unit.type;
    unit.type = to;
    unit.moves = 0;
    events.push({ type: 'unitUpgraded', unit: unit.id, faction: cmd.faction, from, to, gold: price, tile: unit.tile });
  },
};
