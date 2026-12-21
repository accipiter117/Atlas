// applyCommand: the only way anything changes in a game.
//
// The player's clicks and the AI's choices both become command objects, such
// as { type: 'endTurn', faction: 'f0' }. Because every change goes through
// here, a game can be rebuilt exactly from its seed and its list of commands,
// which is what saves, replays and online play rely on.
//
// A refused command never changes anything: the input state is not touched,
// and the caller gets { ok: false, error } with a reason to show the player.

import { clone } from '../core/clone.js';
import { endTurn } from './turn.js';
import { moveUnit, fortify, skip, sleep, wake, disband, buildImprovement, harvestFeature } from './unitCommands.js';
import { setResearch, queueResearch, applyBoosts } from './progression.js';
import { declareWar, denounce, proposeDeal, answerDeal, noteDiplomacyEvents } from './diplomacy.js';
import { giftMinor, noteMinorEvents, sendEnvoy } from './minors.js';
import { noteGoalEvents } from './goals.js';
import { setGovernment, setPolicy } from './government.js';
import { choosePantheon, foundReligion, buyWithFaith as faithBuy, spreadReligion } from './religion.js';
import { canBuild, completeItem } from './cities.js';
import { startTradeRoute, pillageTradeRoute } from './trade.js';
import { upgradeUnit } from './upgrades.js';
import { formCorps } from './formations.js';
import { excavate } from './greatWorks.js';
import { sendDelegation, openEmbassy } from './access.js';
import { bribeClan, hireFromClan, inciteClan } from './raiders.js';
import { assignSpy, startMission } from './espionage.js';
import { chooseEvent } from './events.js';
import { multiWorld, activeWorld, switchTo } from './worlds.js';
import { moveFleet, loadArmy, landArmy, orbitalStrike, supplyDrop, setBlockade, launchWarhead } from './space.js';
import { councilVote, buyArms, setDelegation, noteWarEvents } from './sides.js';
import { reconSweep, sabotage } from './raids.js';
import { appointGovernor, promoteGovernor, assignGovernor } from './governors.js';
import { patronGreatPerson } from './greatPeople.js';
import { chooseDedication, noteAgeEvents, noteEmergencies } from './ages.js';
import { castVotes } from './congress.js';

// Buying a building with faith finishes it like any other, so it borrows the city rules.
const buyWithFaith = {
  validate: (s, c, r) => faithBuy.validate(s, c, r, { canBuild }),
  apply: (s, c, e, r) => faithBuy.apply(s, c, e, r, { completeItem }),
};
import { attack, cityAttack, resolveBattle, autoResolveBattle, captureChoice, promote, pillageDistrict } from './combatCommands.js';
import { foundCity, setProduction, queueProduction, moveQueueItem, removeQueueItem, buyItem, setFocus, lockTile, unlockTile, buyTile } from './cityCommands.js';

/** Every command the sim understands, by type. Each has validate (returns an error or null) and apply. */
export const COMMANDS = Object.freeze({
  endTurn,
  moveUnit,
  fortify,
  skip,
  sleep,
  wake,
  disband,
  buildImprovement,
  harvestFeature,
  foundCity,
  setProduction,
  queueProduction,
  moveQueueItem,
  removeQueueItem,
  buyItem,
  setFocus,
  lockTile,
  unlockTile,
  buyTile,
  attack,
  cityAttack,
  pillageDistrict,
  pillageTradeRoute,
  upgradeUnit,
  formCorps,
  excavate,
  sendDelegation,
  openEmbassy,
  bribeClan,
  hireFromClan,
  inciteClan,
  resolveBattle,
  autoResolveBattle,
  captureChoice,
  promote,
  setResearch,
  queueResearch,
  declareWar,
  denounce,
  proposeDeal,
  answerDeal,
  giftMinor,
  setGovernment,
  setPolicy,
  choosePantheon,
  foundReligion,
  buyWithFaith,
  spreadReligion,
  startTradeRoute,
  assignSpy,
  startMission,
  chooseEvent,
  // The star map (K2).
  moveFleet,
  loadArmy,
  landArmy,
  orbitalStrike,
  supplyDrop,
  launchWarhead,
  setBlockade,
  // War support and its politics (K4b).
  councilVote,
  setDelegation,
  buyArms,
  reconSweep,
  sabotage,
  // The depth pass (docs/DEPTH.md 4).
  appointGovernor,
  promoteGovernor,
  assignGovernor,
  patronGreatPerson,
  sendEnvoy,
  chooseDedication,
  castVotes,
});

const EMPTY = Object.freeze({});

// Map layers that never change once the map is made. A new state shares them
// with the old one instead of copying them for every command (phase 10 speed
// work): nothing in the rules may write to them after map generation.
const FIXED_MAP_LAYERS = new Set(['terrain', 'hills', 'feature', 'resource', 'river', 'rivers', 'starts', 'terrainIds', 'featureIds', 'resourceIds', 'improvementIds']);

/** A working copy of the state for one command: everything copied except the fixed map layers. */
export function cloneState(state) {
  if (!state.map) return clone(state);
  const { map, worlds, ...rest } = state;
  const out = clone(rest);
  out.map = cloneMap(map);
  // Parked worlds (K1a) share their fixed layers the same way.
  if (worlds) {
    out.worlds = {};
    for (const [id, w] of Object.entries(worlds)) {
      if (!w) { out.worlds[id] = w; continue; }
      const { map: wm, ...wrest } = w;
      out.worlds[id] = { ...clone(wrest), ...(wm ? { map: cloneMap(wm) } : {}) };
    }
  }
  return out;
}

function cloneMap(map) {
  const m = {};
  for (const key of Object.keys(map)) m[key] = FIXED_MAP_LAYERS.has(key) ? map[key] : clone(map[key]);
  return m;
}

function refuse(code, message) {
  return { ok: false, error: { code, message } };
}

/**
 * Apply one command to a state. The ruleset is the merged, frozen ruleset the
 * game was created with (state.rulesetHash records which one); games with no
 * map can leave it out.
 *
 * @returns {{ok: true, state: object, events: object[]} | {ok: false, error: {code: string, message: string}}}
 */
export function applyCommand(state, cmd, ruleset = EMPTY) {
  if (!cmd || typeof cmd !== 'object' || Array.isArray(cmd)) return refuse('badCommand', 'A command must be an object');
  if (typeof cmd.type !== 'string') return refuse('badCommand', 'A command needs a type');
  if (!Object.hasOwn(COMMANDS, cmd.type)) return refuse('unknownCommand', `Unknown command "${cmd.type}"`);

  // While a battle waits for its screen, only its result may be sent; while a
  // captured city waits for Keep or Raze, its new owner must choose first.
  if (state.pendingBattle && cmd.type !== 'resolveBattle' && cmd.type !== 'autoResolveBattle') return refuse('battlePending', 'Finish the battle first');
  if (state.pendingCapture && cmd.type !== 'captureChoice' && state.pendingCapture.faction === cmd.faction) return refuse('capturePending', 'Choose whether to keep or raze the captured city first');

  if (state.winner) return refuse('gameOver', 'The game is over');

  const handler = COMMANDS[cmd.type];
  // With several worlds (K1a), a command may name the world it is for: that world
  // becomes the active one first (in the new state only; a refusal changes nothing).
  let base = state;
  if (cmd.world !== undefined && multiWorld(state) && cmd.world !== activeWorld(state)) {
    if (!state.worldOrder.includes(cmd.world)) return refuse('unknownWorld', `No world "${cmd.world}"`);
    if (state.pendingBattle || state.pendingCapture) return refuse('battlePending', 'Finish the battle first');
    base = cloneState(state);
    switchTo(base, cmd.world);
  }
  const problem = handler.validate(base, cmd, ruleset);
  if (problem) return { ok: false, error: problem };

  const next = base === state ? cloneState(state) : base;
  const events = [];
  handler.apply(next, cmd, events, ruleset);
  // K10: an order's events happened on the world it was for (turn processing tags its own).
  if (multiWorld(next) && cmd.type !== 'endTurn') for (const e of events) e.world ??= activeWorld(next);
  if (ruleset.techs) applyBoosts(next, ruleset, events);
  if (ruleset.civics) applyBoosts(next, ruleset, events, 'civics');
  if (ruleset.diplomacy) noteDiplomacyEvents(next, ruleset, events);
  if (next.minors) noteMinorEvents(next, ruleset, events);
  if (next.theatre) noteGoalEvents(next, ruleset, events);
  if (next.warSupport) noteWarEvents(next, ruleset, events);
  // The depth pass (docs/DEPTH.md 6): historic moments, and emergencies when a capital falls.
  if (ruleset.tuning?.ages) { noteEmergencies(next, ruleset, events); noteAgeEvents(next, ruleset, events); }
  next.commandCount += 1;
  return { ok: true, state: next, events };
}
