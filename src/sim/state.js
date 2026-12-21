// Creating a new game state.
//
// State is plain JSON data: no classes, no functions, no references between
// objects. That keeps it easy to save, copy, hash and send over the network
// later (online play replays the same commands on every device).

import { normaliseSeed, fork, createRng, forkSeed } from '../core/rng.js';
import { hashValue } from '../core/hash.js';
import { clone, deepFreeze } from '../core/clone.js';
import { generateMap, startsOnMap, scatterResources, scatterWorldFeatures } from './mapgen.js';
import { homesOf } from './areas.js';
import { tileHex } from './map.js';
import { theatreOf, rosterOf, orderStarts, setUpHistory, setUpReligions } from './theatre.js';
import { minorFactions, emptyMinors, placeMinors } from './minors.js';
import { placeStartingUnits, createUnit } from './units.js';
import { placeVillages } from './villages.js';
import { placeNaturalWonders } from './naturalWonders.js';
import { placeAntiquity } from './greatWorks.js';
import { frontlineOn, buildPresetMap, setUpFrontline, sideOf } from './frontline.js';
import { foundCity, assignCitizens } from './cities.js';
import { emptyResearch, grantErasBefore } from './progression.js';
import { emptyGovernment } from './government.js';
import { emptyDiplomacy, setUpTeams } from './diplomacy.js';
import { emptyReligion } from './religion.js';
import { emptyTrade } from './trade.js';
import { emptyEspionage } from './espionage.js';
import { emptyEvents } from './events.js';
import { updateAllVisibility, EXPLORED } from './visibility.js';
import { worldsOn, park, unpark, forEachWorld } from './worlds.js';
import { captureRound } from './war.js';
import { sidesOn, setUpSides } from './sides.js';
import { spaceOn, setUpSpace } from './space.js';
import { startCalendar } from './calendar.js';

export const STATE_VERSION = 1;
export const ENGINE_VERSION = '0.1.0';

export class SetupError extends Error {}

function checkSetup(setup) {
  if (!setup || typeof setup !== 'object') throw new SetupError('Setup must be an object');
  if (!Number.isInteger(setup.seed)) throw new SetupError('Setup needs an integer seed');
  const players = setup.players;
  if (!Array.isArray(players) || players.length < 1) throw new SetupError('Setup needs at least one player');
  players.forEach((p, i) => {
    if (!p || (p.kind !== 'human' && p.kind !== 'ai')) {
      throw new SetupError(`Player ${i} needs kind "human" or "ai"`);
    }
  });
}

/**
 * Start a new game.
 *
 * @param {object} ruleset  the merged, frozen ruleset (an empty object is fine until phase 2)
 * @param {object} setup    match options (section 6); needs seed and players at minimum
 * @returns {object} the starting state, ready for the first seat to act
 */
export function createGame(ruleset, setup) {
  checkSetup(setup);
  const frozenSetup = deepFreeze(clone(setup));

  const factions = setup.players.map((p, i) => ({
    id: `f${i}`,
    name: typeof p.name === 'string' ? p.name : `Player ${i + 1}`,
    kind: p.kind,
    alive: true,
  }));
  // H3: a theatre's minor powers are factions too, after the players (they never take a seat's setup).
  const majors = factions.length;
  factions.push(...minorFactions(ruleset ?? {}, majors, setup));

  const state = {
    stateVersion: STATE_VERSION,
    engineVersion: ENGINE_VERSION,
    setup: frozenSetup,
    rulesetHash: hashValue(ruleset ?? {}),
    turn: 1,
    rng: normaliseSeed(setup.seed),
    nextId: 1,
    factions,
    seatOrder: [],
    seatIndex: 0,
    commandCount: 0,
  };

  // Seat order is random per game, from the seed, then fixed (section 3.14).
  // A named fork keeps the main dice stream untouched.
  state.seatOrder = fork(state, 'seats').shuffle(factions.map((f) => f.id));

  // Each player plays a faction from the ruleset: their choice, or one drawn
  // from the seed (no repeats until every faction is taken).
  // H2: a historical theatre's players come from its roster.
  const civs = (rosterOf(ruleset) ?? Object.keys(ruleset?.factions ?? {})).filter((c) => ruleset?.factions?.[c]);
  if (civs.length) {
    const chosen = new Set(setup.players.map((p) => p.faction).filter(Boolean));
    let pool = fork(state, 'civs').shuffle(civs.filter((c) => !chosen.has(c)));
    factions.forEach((f, i) => {
      if (f.minor) return;
      if (setup.players[i].faction && ruleset.factions[setup.players[i].faction]) { f.civ = setup.players[i].faction; return; }
      if (!pool.length) pool = fork(state, `civs${i}`).shuffle(civs);
      f.civ = pool.shift();
    });
  }
  for (const f of factions) {
    f.stocks = { gold: ruleset?.tuning?.economy?.startingGold ?? 0, science: 0, culture: 0, faith: 0 };
    if (ruleset?.civics) f.civicResearch = emptyResearch();
    if (ruleset?.techs) {
      f.research = emptyResearch();
      const before = ruleset.tuning?.start?.grantErasBefore;
      if (before) grantErasBefore({ factions }, ruleset, f.id, before);
      // Setup "starting era": every tech of the eras before it is known from the start.
      if (setup.startEra && ruleset.eras?.[setup.startEra]) grantErasBefore({ factions }, ruleset, f.id, setup.startEra);
    }
    if (ruleset?.governments) { f.government = emptyGovernment(); f.pendingGovernment = null; }
  }
  state.wars = [];
  if (ruleset?.diplomacy) { state.diplomacy = emptyDiplomacy(); setUpTeams(state); }
  if (ruleset?.beliefs) state.religion = emptyReligion();
  if (ruleset?.trade) state.trade = emptyTrade();
  if (ruleset?.espionage) state.espionage = emptyEspionage();
  if (ruleset?.events) state.events = emptyEvents();
  if (majors < factions.length) state.minors = emptyMinors(state);
  // The calendar (docs/DEPTH.md 2): the year the game opens in.
  startCalendar(state, ruleset);

  // The world, when the setup asks for one and the ruleset can build it.
  // A front-line game (phase 19) is fought on a fixed map from mapPresets.json.
  // A ruleset with several worlds (K1a, src/sim/worlds.js) builds each in turn, parks
  // all but the starting one under state.worlds, and starts on that one.
  if (setup.map && worldsOn(ruleset)) {
    const list = Object.values(ruleset.worlds).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
    // K2: a scenario may give a world another preset (who holds what at the start).
    const scenarios = Object.values(ruleset.scenarios ?? {});
    const scenario = ruleset.scenarios?.[setup.scenario] ?? scenarios.find((x) => x.default) ?? scenarios[0] ?? null;
    const start = (list.find((w) => w.start) ?? list[0]).id;
    state.worlds = {};
    state.worldOrder = list.map((w) => w.id);
    state.wondersBuilt = {};
    for (const w of list) {
      state.world = w.id;
      const chosen = scenario?.presets?.[w.id] ?? w.map.preset;
      const preset = chosen && frontlineOn(ruleset) && ruleset.mapPresets?.[chosen] ? chosen : null;
      buildWorld(state, ruleset, setup, factions, { preset, size: w.map.size, type: w.map.type, units: w.id === start });
      park(state);
    }
    unpark(state, start);
    if (spaceOn(ruleset)) setUpSpace(state, ruleset, sideOf);
    if (sidesOn(ruleset)) setUpSides(state, ruleset);
    // K3: who holds each world at the start (recorded quietly).
    forEachWorld(state, () => captureRound(state, ruleset, []));
    if (scenario) state.scenario = scenario.id;
    return state;
  }
  // H1: a world map preset (a real-world map, kind 'world') plays as an ordinary game on that map.
  const theatre = theatreOf(ruleset);
  const named = theatre?.map ?? setup.map?.preset;
  const worldMap = named && ruleset?.mapPresets?.[named]?.kind === 'world' ? named : null;
  if (theatre) state.theatre = theatre.id;
  const preset = !worldMap && frontlineOn(ruleset) && setup.map && ruleset.mapPresets ? (ruleset.mapPresets[setup.map.preset] ? setup.map.preset : Object.keys(ruleset.mapPresets)[0]) : null;
  if (setup.map && (ruleset?.mapSizes || preset || worldMap)) {
    state.wondersBuilt = {};
    buildWorld(state, ruleset, setup, factions.slice(0, majors), { preset, worldMap, units: true });
  }
  return state;
}

/** Fair spots for city-states on a generated map: starts found for everyone, the players' taken first. */
function cityStateSpots(state, ruleset, setup, majors) {
  const n = state.factions.filter((f) => f.minor).length;
  if (!n || theatreOf(ruleset)) return null;
  const all = startsOnMap(state.map, ruleset, majors + n, (setup.seed + 104729) | 0);
  const taken = state.map.starts.slice(0, majors);
  const far = (a, b) => { const x = tileHex(state.map, a); const y = tileHex(state.map, b); return (Math.abs(x.q - y.q) + Math.abs(x.r - y.r) + Math.abs(x.q + x.r - y.q - y.r)) / 2 >= (ruleset.tuning?.cityStates?.minDistance ?? 5); };
  const out = [];
  for (const t of all) {
    if (out.length >= n) break;
    if (state.owner[t] !== null || ![...taken, ...out].every((x) => far(t, x))) continue;
    out.push(t);
  }
  return out;
}

/**
 * Build one world's map, borders, units and cities at the top of the state (the active
 * world). preset: a front-line map; otherwise generated from the setup's map options,
 * with size and type overriding them; units: place the starting units here.
 */
function buildWorld(state, ruleset, setup, factions, { preset = null, worldMap = null, size, type, units = true }) {
  const mapOpts = { ...setup.map, ...(size ? { size } : {}), ...(type ? { type } : {}), seed: setup.seed, factions: factions.length };
  // Each extra world draws its own map from a seed of its own, so worlds never repeat.
  if (state.world && state.worldOrder?.indexOf(state.world) > 0) mapOpts.seed = (setup.seed + 7919 * state.worldOrder.indexOf(state.world)) | 0;
  state.map = preset ? buildPresetMap(ruleset, preset) : worldMap ? buildPresetMap(ruleset, worldMap) : generateMap(ruleset, mapOpts);
  // December 2026: a real-world map keeps its own resources and gets more scattered on top, to
  // the same share of land and shore as a generated map (tuning mapgen.topUpWorldMaps).
  if (worldMap && ruleset.tuning?.mapgen?.topUpWorldMaps) {
    const level = ruleset.tuning.mapgen.resourceLevels?.[mapOpts.resources ?? 'standard'] ?? 1;
    // December 2026: on a map with regions, the map's own resources (scattered by terrain alone: silk
    // next to Rome) are kept only where their region allows them; the scatter then adds the rest.
    if (state.map.areaResources) {
      const homes = homesOf(state.map, ruleset);
      state.map.resource = state.map.resource.map((r, i) => {
        const home = r >= 0 ? homes(state.map.resourceIds[r]) : null;
        return home && !home.has(state.map.area[i]) ? -1 : r;
      });
    }
    scatterWorldFeatures(state.map, ruleset, createRng(forkSeed(mapOpts.seed, 'features')));
    scatterResources(state.map, ruleset, createRng(forkSeed(mapOpts.seed, 'resources')), { level });
  }
  // A world map keeps its start markers; any more players get fair starts found on it (as a
  // generated map would), at least 4 hexes from every marker.
  if (worldMap && state.map.starts.length < factions.length) {
    const marked = state.map.starts.slice();
    const far = (a, b) => { const x = tileHex(state.map, a); const y = tileHex(state.map, b); return (Math.abs(x.q - y.q) + Math.abs(x.r - y.r) + Math.abs(x.q + x.r - y.q - y.r)) / 2 >= 4; };
    const fair = startsOnMap(state.map, ruleset, factions.length + marked.length, setup.seed).filter((t) => marked.every((m) => far(t, m)));
    state.map.starts = [...marked, ...fair].slice(0, factions.length);
  }
  state.map.road = new Array(state.map.width * state.map.height).fill(0);
  state.map.improvementIds = Object.keys(ruleset.improvements ?? {});
  state.map.improvement = new Array(state.map.width * state.map.height).fill(-1);
  state.units = {};
  state.cities = {};
  state.owner = new Array(state.map.width * state.map.height).fill(null);
  const theatre = worldMap ? theatreOf(ruleset) : null;
  if (preset) setUpFrontline(state, ruleset, preset, { foundCity, createUnit, assignCitizens });
  else if (theatre?.startStyle === 'setup') setUpHistory(state, ruleset, { foundCity, createUnit, assignCitizens });
  else if (units) {
    // H2: true start locations: each faction at its civ's marker.
    if (theatre || worldMap) orderStarts(state, ruleset, factions, worldMap);
    placeStartingUnits(state, ruleset);
  }
  // H3: the minor powers, already settled. City-states on a generated map (docs/DEPTH.md 5) get
  // spots of their own, well away from the players' starts.
  if (state.minors) placeMinors(state, ruleset, { foundCity, createUnit, assignCitizens }, cityStateSpots(state, ruleset, setup, factions.length));
  // December 2026: tribal villages, with the setup's option on.
  if (!preset) placeNaturalWonders(state, ruleset);
  if (!preset) placeVillages(state, ruleset);
  if (!preset) placeAntiquity(state, ruleset);
  // H6: faiths founded before the start date, and who follows them.
  if (theatre) setUpReligions(state, ruleset);
  updateAllVisibility(state, ruleset);
  // A front-line war is fought on a known map: both sides start with every tile explored.
  if (preset && state.fog) for (const fog of Object.values(state.fog)) for (let i = 0; i < fog.length; i += 1) if (fog[i] < EXPLORED) fog[i] = EXPLORED;
}
