// Unit commands: moveUnit, fortify, skip, sleep, wake, disband.
// Each has validate (returns a refusal or null) and apply (changes a working
// copy). Refusals carry a code the screen can word for the player.

import { findPath, stepMoves, canStop, passable } from './movement.js';
import { updateVisibility, UNEXPLORED, VISIBLE } from './visibility.js';
import { currentFactionId } from './queries.js';
import { maxMoves, slotOf, unitsAt, isEnemy, promotionSum, isEmbarked } from './units.js';
import { sumHook } from './effects/index.js';
import { improvementProblem, builderTargets, placeImprovement } from './improvements.js';
import { assignCitizens } from './cities.js';
import { setLayer } from './map.js';
import { eraOf, speedMultiplier, knows } from './progression.js';
import { clearCampAt } from './raiders.js';
import { popVillageAt } from './villages.js';
import { onEnter, afterMove, theatreHealPenalty } from './war.js';

const refuse = (code, message) => ({ code, message });

function ownUnit(state, cmd) {
  if (cmd.faction !== currentFactionId(state)) return [null, refuse('notYourTurn', `It is not ${cmd.faction}'s turn`)];
  const unit = state.units?.[cmd.unit];
  if (!unit) return [null, refuse('unknownUnit', `No unit "${cmd.unit}"`)];
  if (unit.faction !== cmd.faction) return [null, refuse('notYourUnit', `${cmd.unit} belongs to ${unit.faction}`)];
  return [unit, null];
}

function fogHelpers(state, factionId, fogOpen = false) {
  const fog = state.fog?.[factionId];
  return {
    known: fog ? (t) => fog[t] !== UNEXPLORED : null,
    seen: fog ? (t) => fog[t] === VISIBLE : null,
    fogOpen: Boolean(fog && fogOpen),
  };
}

/**
 * Walk a unit along its planned path as far as this turn allows, checking
 * the real world at each step (a hidden enemy, newly seen zone of control).
 * Updates fog after each step. Returns the tiles walked through.
 */
export function advanceUnit(state, ruleset, unit, target, events) {
  // An order into the fog (moveUnit with throughFog) may cross unexplored ground; it re-plans
  // whenever the walk reveals tiles it had only guessed at (a few times a turn at most).
  const fogOrder = Boolean(unit.gotoFog);
  const full = maxMoves(ruleset, unit, state);
  const walked = [unit.tile];
  let lastStop = { tile: unit.tile, moves: unit.moves };
  for (let attempt = 0; attempt < (fogOrder ? 6 : 1); attempt += 1) {
    const helpers = fogHelpers(state, unit.faction, fogOrder);
    const plan = findPath(state, ruleset, unit, target, helpers);
    if (!plan) {
      if (walked.length === 1) {
        unit.goto = null;
        delete unit.gotoFog;
        events.push({ type: 'unitBlocked', unit: unit.id, faction: unit.faction, target });
        return [];
      }
      break;
    }
    const guessed = fogOrder && helpers.known ? new Set(plan.tiles.filter((t) => !helpers.known(t))) : null;
    const replan = advanceAlong(state, ruleset, unit, plan.tiles, full, walked, events, guessed, (stop) => { lastStop = stop; });
    if (replan === 'dead') return walked;
    if (!replan || unit.moves <= 0 || unit.tile === target) break;
  }
  return finishWalk(state, ruleset, unit, target, walked, lastStop, events);
}

/**
 * Walk the planned tiles while moves last. Returns 'dead' if the unit died, true if the walk
 * revealed a tile the plan had only guessed at (so the caller should plan again), else false.
 */
function advanceAlong(state, ruleset, unit, tiles, full, walked, events, guessed, setStop) {
  for (const next of tiles) {
    const enemyThere = unitsAt(state, next).some((u) => isEnemy(state, unit.faction, u.faction))
      || Object.values(state.cities ?? {}).some((c) => c.tile === next && c.faction !== unit.faction);
    if (enemyThere || !passable(state, ruleset, unit.type, next, unit.faction)) return Boolean(guessed?.has(next) && !enemyThere);
    const left = stepMoves(state, ruleset, unit, unit.tile, next, unit.moves, full);
    if (left === null) return Boolean(guessed?.has(next));
    unit.tile = next;
    unit.moves = left;
    unit.acted = true;
    walked.push(next);
    clearCampAt(state, ruleset, unit, next, events);
    popVillageAt(state, ruleset, unit, next, events);
    // K3: mines, wire and trenches (src/sim/war.js).
    const hit = state.map.works ? onEnter(state, ruleset, unit, next, events) : null;
    if (hit?.dead) { if (walked.length > 1) events.push({ type: 'unitMoved', unit: unit.id, faction: unit.faction, path: walked }); return 'dead'; }
    if (hit?.stop) unit.moves = 0;
    if (canStop(state, ruleset, unit, next)) setStop({ tile: next, moves: unit.moves });
    updateVisibility(state, ruleset, unit.faction);
    if (unit.moves <= 0) return false;
    // Fog order: plan again once the guessed ground ahead has come into view.
    if (guessed) {
      const fog = state.fog?.[unit.faction];
      if (fog && tiles.some((t) => guessed.has(t) && fog[t] !== UNEXPLORED)) return true;
    }
  }
  return false;
}

/** End a walk: back off a shared tile, keep or clear the order, and report the move. */
function finishWalk(state, ruleset, unit, target, walked, lastStop, events) {
  // Never end on a tile shared with a unit of the same kind (passing through is fine).
  if (unit.tile !== lastStop.tile) {
    while (walked.length && walked.at(-1) !== lastStop.tile) walked.pop();
    unit.tile = lastStop.tile;
    unit.moves = lastStop.moves;
    updateVisibility(state, ruleset, unit.faction);
  }
  unit.goto = unit.tile === target ? null : target;
  if (unit.goto === null) delete unit.gotoFog;
  if (walked.length > 1) events.push({ type: 'unitMoved', unit: unit.id, faction: unit.faction, path: walked });
  if (walked.length > 1 && state.map.works) afterMove(state, ruleset, unit, events);
  return walked;
}

export const moveUnit = {
  validate(state, cmd, ruleset) {
    const [unit, problem] = ownUnit(state, cmd);
    if (problem) return problem;
    if (!Number.isInteger(cmd.to)) return refuse('badTarget', 'A move needs a destination tile');
    if (unit.moves <= 0 && unit.goto === null && cmd.to === unit.tile) return refuse('noMoves', 'This unit has no moves left');
    if (!findPath(state, ruleset, unit, cmd.to, fogHelpers(state, cmd.faction, cmd.throughFog === true))) return refuse('noPath', 'This unit cannot get there');
    return null;
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    unit.activity = 'none';
    unit.fortifiedTurns = 0;
    // An order into the fog (playtest refinement): only orders that ask for it, so every older
    // order, and every saved game's command log, plays out exactly as before.
    if (cmd.throughFog === true) unit.gotoFog = true; else delete unit.gotoFog;
    if (unit.moves > 0) advanceUnit(state, ruleset, unit, cmd.to, events);
    else unit.goto = cmd.to;
  },
};

function activity(name, check) {
  return {
    validate(state, cmd, ruleset) {
      const [unit, problem] = ownUnit(state, cmd);
      if (problem) return problem;
      return check ? check(state, ruleset, unit) : null;
    },
    apply(state, cmd) {
      const unit = state.units[cmd.unit];
      unit.goto = null;
      if (name === 'none') { unit.activity = 'none'; return; }
      if (name === 'fortify' && unit.activity !== 'fortify') unit.fortifiedTurns = 0;
      unit.activity = name;
    },
  };
}

export const fortify = activity('fortify', (state, ruleset, unit) => (slotOf(ruleset, unit.type) === 'civilian' ? refuse('cannotFortify', 'Civilians cannot fortify') : null));
export const skip = activity('skip');
export const sleep = activity('sleep');
export const wake = activity('none', (state, ruleset, unit) => (unit.activity === 'none' ? refuse('notAsleep', 'This unit is already awake') : null));

export const disband = {
  validate(state, cmd) {
    return ownUnit(state, cmd)[1];
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    delete state.units[cmd.unit];
    events.push({ type: 'unitDisbanded', unit: unit.id, faction: unit.faction, tile: unit.tile });
    updateVisibility(state, ruleset, unit.faction);
  },
};

/** Hit points a unit regains this turn if it rested: by where it stands, plus healBonus effects. */
export function healAmount(state, ruleset, unit) {
  // H6: no healing at sea.
  if (isEmbarked(state, ruleset, unit)) return 0;
  const h = ruleset.tuning?.healing ?? { neutral: 10, friendly: 15, city: 20 };
  const owner = state.owner?.[unit.tile];
  const city = owner ? state.cities[owner] : null;
  let base = h.neutral;
  if (city?.faction === unit.faction) base = city.tile === unit.tile ? h.city : h.friendly;
  // K11: thin air slows healing for those without the gear.
  return Math.max(0, base + sumHook('heal', state, ruleset, unit.faction, { unit }) + promotionSum(ruleset, unit, 'healBonus') - theatreHealPenalty(state, ruleset, unit));
}

/** Start-of-turn work for a faction's units: heal those that rested, refresh moves, clear skips, count fortify turns, carry on walking. */
export function startUnitsTurn(state, ruleset, factionId, events) {
  for (const unit of Object.values(state.units ?? {})) {
    if (unit.faction !== factionId) continue;
    // K3: a unit cut off from supply (unit.cut) cannot heal.
    if (unit.hp < 100 && !unit.acted && !unit.cut) unit.hp = Math.min(100, unit.hp + healAmount(state, ruleset, unit));
    unit.acted = false;
    unit.moves = maxMoves(ruleset, unit, state);
    if (unit.activity === 'skip') unit.activity = 'none';
    if (unit.activity === 'fortify') unit.fortifiedTurns += 1;
  }
  for (const unit of Object.values(state.units ?? {})) {
    if (unit.faction === factionId && unit.goto !== null && state.units[unit.id]) advanceUnit(state, ruleset, unit, unit.goto, events);
  }
}

/** buildImprovement: a builder improves its own hex (or a neighbouring water hex for water improvements). */
export const buildImprovement = {
  validate(state, cmd, ruleset) {
    const [unit, problem] = ownUnit(state, cmd);
    if (problem) return problem;
    if (!(ruleset.units[unit.type]?.tags ?? []).includes('worker')) return refuse('notBuilder', 'Only builders can improve land');
    if (unit.moves <= 0) return refuse('noMoves', 'This unit has no moves left');
    const def = ruleset.improvements?.[cmd.improvement];
    if (!def) return refuse('unknownImprovement', `No improvement "${cmd.improvement}"`);
    const tile = cmd.tile ?? unit.tile;
    if (!builderTargets(state, ruleset, cmd.improvement, unit.tile).includes(tile)) return refuse('outOfReach', 'The builder must stand on the hex, or beside the water for boats');
    if ((def.charges ?? 1) > (unit.charges ?? 0)) return refuse('noCharges', 'This builder has no charges left');
    const why = improvementProblem(state, ruleset, cmd.faction, cmd.improvement, tile);
    return why ? refuse(why, `Cannot build ${cmd.improvement} there (${why})`) : null;
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    const tile = cmd.tile ?? unit.tile;
    // K3: works that take several turns: the engineer stays on the job (src/sim/war.js warTurn).
    let turns = ruleset.improvements[cmd.improvement].turns ?? 1;
    // K4: workSpeed (the Home Guard on Vekta and Halcyon) takes a share off a war work's turns.
    if (ruleset.improvements[cmd.improvement].war && turns > 1) {
      const pct = Math.min(90, sumHook('workPercent', state, ruleset, unit.faction, { world: state.world ?? null }));
      if (pct > 0) turns = Math.max(1, Math.ceil((turns * (100 - pct)) / 100));
    }
    if (turns > 1) {
      unit.building = { improvement: cmd.improvement, tile, left: turns - 1 };
      unit.moves = 0;
      unit.acted = true;
      unit.activity = 'none';
      events.push({ type: 'improvementStarted', improvement: cmd.improvement, tile, unit: unit.id, faction: unit.faction, turns });
      return;
    }
    finishImprovement(state, ruleset, cmd.improvement, tile, unit, events);
  },
};

/** An engineer finishes a work: place it, spend the charge, and update who works the land. */
export function finishImprovement(state, ruleset, improvement, tile, unit, events) {
  {
    const cmd = { improvement };
    placeImprovement(state, ruleset, cmd.improvement, tile, unit.faction);
    unit.charges -= ruleset.improvements[cmd.improvement].charges ?? 1;
    unit.moves = 0;
    unit.acted = true;
    events.push({ type: 'improvementBuilt', improvement: cmd.improvement, tile, unit: unit.id, faction: unit.faction, charges: unit.charges });
    if (unit.charges <= 0 && (ruleset.improvements[cmd.improvement].charges ?? 1) > 0) {
      delete state.units[unit.id];
      events.push({ type: 'unitDisbanded', reason: 'charges', unit: unit.id, unitType: unit.type, faction: unit.faction, tile: unit.tile });
    }
    // Citizens may prefer the improved tile now.
    const owner = state.owner?.[tile];
    if (owner && state.cities[owner]) assignCitizens(state, ruleset, state.cities[owner]);
    updateVisibility(state, ruleset, unit.faction);
  }
}

/**
 * harvestFeature (December 2026): a builder clears the woods, jungle or marsh on its hex, as in
 * Civilization VI. It spends a charge, and what the feature gives (its harvest yields, grown by a
 * quarter for each era its owner has passed, times the game speed's pace) goes to the city that
 * owns the hex: production into its current build, food into its store.
 */
export const harvestFeature = {
  validate(state, cmd, ruleset) {
    const [unit, problem] = ownUnit(state, cmd);
    if (problem) return problem;
    if (!(ruleset.units[unit.type]?.tags ?? []).includes('worker')) return refuse('notBuilder', 'Only builders can clear land');
    if (unit.moves <= 0) return refuse('noMoves', 'This unit has no moves left');
    if ((unit.charges ?? 0) < 1) return refuse('noCharges', 'This builder has no charges left');
    const why = harvestProblem(state, ruleset, cmd.faction, unit.tile);
    return why ? refuse(why, `Nothing to clear there (${why})`) : null;
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    const tile = unit.tile;
    const map = state.map;
    const feature = map.featureIds[map.feature[tile]];
    const city = state.cities[state.owner[tile]];
    const got = harvestYields(state, ruleset, cmd.faction, feature);
    setLayer(map, 'feature', tile, -1);
    // A lumber mill or other improvement that needed the feature goes with it.
    if (map.improvement?.[tile] >= 0 && (ruleset.improvements[map.improvementIds[map.improvement[tile]]]?.validFeatures ?? []).includes(feature) && !ruleset.improvements[map.improvementIds[map.improvement[tile]]]?.validTerrain) map.improvement[tile] = -1;
    if (got.production) city.progress = (city.progress ?? 0) + got.production;
    if (got.food) city.food = (city.food ?? 0) + got.food;
    unit.charges -= 1;
    unit.moves = 0;
    unit.acted = true;
    events.push({ type: 'featureHarvested', faction: unit.faction, tile, feature, city: city.id, yields: got, unit: unit.id, charges: unit.charges });
    if (unit.charges <= 0) {
      delete state.units[unit.id];
      events.push({ type: 'unitRemoved', unit: unit.id, reason: 'noCharges' });
    }
    assignCitizens(state, ruleset, city);
  },
};

/** What clearing a feature gives a faction now: { production, food }. */
export function harvestYields(state, ruleset, factionId, feature) {
  const h = ruleset.features?.[feature]?.harvest;
  if (!h) return {};
  const era = ruleset.eras?.[eraOf(state, ruleset, factionId)]?.index ?? 0;
  const k = (1 + era * (ruleset.tuning?.builders?.harvestPerEra ?? 0.25)) * speedMultiplier(state, ruleset);
  return Object.fromEntries(Object.entries(h.yields ?? {}).map(([y, n]) => [y, Math.round(n * k)]));
}

/** Why the builder's hex cannot be cleared by this faction (a code), or null. */
export function harvestProblem(state, ruleset, factionId, tile) {
  const map = state.map;
  const feature = map.feature[tile] >= 0 ? map.featureIds[map.feature[tile]] : null;
  const def = feature ? ruleset.features[feature] : null;
  if (!def?.removable || !def.harvest) return 'nothingToClear';
  const owner = state.owner?.[tile];
  if (owner === null || owner === undefined || state.cities[owner]?.faction !== factionId) return 'notYourLand';
  if (def.harvest.requires?.tech && !knows(state, factionId, def.harvest.requires.tech)) return 'needsTech';
  return null;
}
