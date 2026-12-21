// The game screen: top bar with turn and empire yields, the advice line,
// the needs-attention list, the map, and the right panel (a unit card, or the
// city drawer when a city is open), with the Next button.
//
// Everything shown comes from view(state, yourFaction), never the raw state,
// so the screen cannot show what your units and cities cannot see. Every
// change goes through applyCommand.

import { reconcileImprovements, reconcileProphets, reconcileResources, validDistrictTiles, districtAdjacency, builderTargets, improvementProblem, validWonderTiles, plannedWonderTile, placesOnTile, tileYields, placementProblem, wonderPlacementProblem, housingOf } from '../sim/index.js';
import { adjacencyLines, adjacencySummary, adjacencyTotal, problemText } from './hud/districtText.js';
import { createGame, applyCommand, view, findPath, currentFactionId, VISIBLE, UNEXPLORED, fingerprint, cityYields, itemCost, claimable, tilePrice, upkeepOf, atWar, buildSpec, attackProblem, combatKind, rangeOf, defenderAt, eraOf, cityHasWalls, cityMaxHp, scoreOf, sideOf, tileDistance, orderZones, traderPlace, clanPrices } from '../sim/index.js';
import { estimateOdds } from './odds.js';

import { el, knownWorld } from './hud/shared.js';
import { createTopBar } from './hud/topBar.js';
import { createAdvice } from './hud/advice.js';
import { createAttention } from './hud/attention.js';
import { createMapHud } from './hud/mapHud.js';
import { createPlayback } from './hud/playback.js';
import { mapThumb } from './thumb.js';
import { hideTooltip } from './hud/tooltip.js';
import { createEncounters } from './screens/encounters.js';
import { createUnitCard } from './hud/unitCard.js';
import { createCityDrawer } from './screens/cityDrawer.js';
import { createDialogs } from './screens/dialogs.js';
import { createOverlays } from './screens/overlays.js';
import { factionCard } from './factionCards.js';
import { createSeatRunner } from '../ai/index.js';
import { unitIconName } from './hud/icons.js';

import { religionName } from './religionTab.js';

import { createMapView } from '../render/canvas.js';
import { createStarMapScreen } from './hud/starMap.js';
import { briefingCard, homeWorldOf } from './hud/warInfo.js';
import { warNews } from './hud/warNews.js';
import { depthNews } from './hud/depthNews.js';
import { createReference } from './screens/reference.js';
import { createCredits } from './screens/credits.js';
import { attachMapInput } from './input.js';
import { t, formatText } from '../data/text.js';

/**
 * The game screen. Starts a new game from `setup` (or a quick default built
 * from seed and faction), or carries on from `resume` ({ state, log, journal })
 * when a save is loaded. `hooks` connect it to the app: saveSlot, exportCode,
 * autosave, quit and newGame.
 */
export function createGameScreen(doc, root, { ruleset, text, sheets, seed, toast, sound = null, music = null, setup: given = null, resume = null, players = 4, mapSize = 'small', mapType = 'continents', faction = null, debug = false, hooks = {} }) {
  const tt = (key, args) => t(text, key, args);
  const setup = resume ? resume.state.setup : given ?? {
    seed,
    players: [{ kind: 'human', name: tt('game.you'), ...(faction ? { faction } : {}) }, ...Array.from({ length: players - 1 }, (_, n) => ({ kind: 'ai', name: tt('game.rival', { n: n + 1 }) }))],
    map: { size: mapSize, type: mapType },
    raiders: 'on',
  };
  // December 2026: a saved game picks up rule changes to improvements (a mine on marble becomes a quarry).
  if (resume) { reconcileImprovements(resume.state, ruleset); reconcileProphets(resume.state, ruleset); reconcileResources(resume.state, ruleset); }
  let state = resume ? resume.state : createGame(ruleset, setup);
  // Every command that changed the game, in order: with the seed, this rebuilds it exactly (saves, replays).
  const log = resume ? resume.log.slice() : [];
  /** The one way this screen changes the game: apply a command and log it. */
  function exec(cmd) {
    // Several worlds (K1b): your orders are for the world on screen.
    if (state.worlds && viewWorld && cmd.world === undefined && cmd.type !== 'endTurn') cmd = { ...cmd, world: viewWorld };
    const r = applyCommand(state, cmd, ruleset);
    if (r.ok) { state = r.state; log.push(cmd); }
    return r;
  }
  const human = state.factions.find((f) => f.kind === 'human')?.id ?? 'f0';
  const palette = ruleset.skin.seatColours ?? ['#c23b22', '#2f6fbf', '#e0a526', '#6a4c9c'];
  // A skin may ask for each faction's own colours (skin.factionColours): its primary, or its
  // secondary when the primary is too dark to see on the map; a repeat falls back to the seat palette.
  const lum = (hex) => { const n = Number.parseInt(String(hex).slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; };
  const usedColours = new Set();
  const colours = Object.fromEntries(state.factions.map((f, i) => {
    const own = ruleset.skin.factionColours ? ruleset.factions?.[f.civ]?.colours : null;
    // H3: a minor power has its own colour.
    if (f.minor && ruleset.minors?.[f.minor]?.colour) { usedColours.add(ruleset.minors[f.minor].colour); return [f.id, ruleset.minors[f.minor].colour]; }
    let c = own ? (lum(own.primary) < 0.15 ? own.secondary : own.primary) : null;
    if (!c || usedColours.has(c)) c = palette[i % palette.length];
    usedColours.add(c);
    return [f.id, c];
  }));
  colours.raiders = ruleset.skin.raiderColour ?? '#3d3d3d';
  // December 2026: free cities (broke away by loyalty) in a plain grey.
  colours.free = ruleset.skin.freeCityColour ?? '#8c8578';
  const $ = (sel) => root.querySelector(sel);
  // The computer seats. They play in a Web Worker when the browser allows
  // (phase 10), so the page never freezes; otherwise here, with the same code.
  const aiIds = state.factions.filter((f) => f.kind === 'ai').map((f) => f.id);
  const startMemories = Object.fromEntries(aiIds.map((id) => [id, { journal: resume?.journal?.[id] ?? [] }]));
  const recordOff = setup.recordAI === 'off';
  const seats = createSeatRunner(ruleset, aiIds, { memories: startMemories, recordOff });
  let journals = seats.journals();
  let busy = false;           // the rivals are moving: your commands wait
  const worker = startWorker();
  function startWorker() {
    const params = new URLSearchParams(doc.defaultView.location.search);
    if (params.get('worker') === 'off' || typeof doc.defaultView.Worker !== 'function') return null;
    try {
      const w = new doc.defaultView.Worker(new URL('../aiWorker.js', import.meta.url), { type: 'module' });
      w.postMessage({ type: 'init', ruleset, factions: aiIds, memories: startMemories, recordOff });
      return w;
    } catch {
      return null;
    }
  }
  let playId = 0;
  /** Ask the worker to play the computer seats; resolves with its reply, or null if it failed. */
  function workerPlay(fromState) {
    const id = ++playId;
    return new Promise((resolve) => {
      const done = (e) => {
        if (e.data?.id !== id) return;
        worker.removeEventListener('message', done);
        resolve(e.data.type === 'played' ? e.data : null);
      };
      worker.addEventListener('message', done);
      worker.postMessage({ type: 'play', id, state: fromState, stopAt: human });
    });
  }
  // Several worlds (K1b): the world on screen (null in a one-world game). Views and your
  // orders are for this world; the computer plays every world.
  // K8: a game opens on the world holding your capital (it opened on whichever world the
  // computer had played last).
  let viewWorld = state.worlds ? homeWorldOf(state, human) : null;
  const look = () => view(state, human, ruleset, viewWorld ? { world: viewWorld } : {});
  let v = look();
  let selected = null;        // unit id
  let openCity = null;        // city id
  let pendingTarget = null;   // touch: first tap on a destination
  let pendingBuy = null;      // tile awaiting a second tap to buy
  let confirmDisband = false;
  let showAllOptions = false;
  let aim = null;             // { tile, spec, odds } for the enemy being pointed at
  let aimPinned = false;      // a click (not just pointing) chose this enemy: moving the mouse keeps it
  let shootingCity = null;    // a city choosing what to shoot
  let lastTouch = false;
  let encounters = null;       // leaders and city-states that come to you (December 2026)
  let autoplayAi = null;      // ?debug=1 autoplay: an AI plays your seat too

  // Everything the HUD and screen modules (src/ui/hud, src/ui/screens) share with
  // the game screen, read live through getters (and setters for what they change).
  const g = {
    get $() { return $; },
    get act() { return act; },
    get aiIds() { return aiIds; },
    get aim() { return aim; }, set aim(x) { aim = x; },
    get aimAt() { return aimAt; },
    get api() { return api; },
    get attackAt() { return attackAt; },
    get autoplayAi() { return autoplayAi; }, set autoplayAi(x) { autoplayAi = x; },
    get autosaveNow() { return autosaveNow; },
    get battleReport() { return battleReport; },
    get battleScreen() { return battleScreen; }, set battleScreen(x) { battleScreen = x; },
    get busy() { return busy; }, set busy(x) { busy = x; },
    get checkEnd() { return checkEnd; },
    get cityCmd() { return cityCmd; },
    get cityNameOf() { return cityNameOf; },
    get cityOverlay() { return cityOverlay; },
    get civName() { return civName; },
    get civicName() { return civicName; },
    get colours() { return colours; },
    get confirmDisband() { return confirmDisband; }, set confirmDisband(x) { confirmDisband = x; },
    get debug() { return debug; },
    get dipUi() { return dipUi; },
    get doc() { return doc; },
    get empireTab() { return empireTab; }, set empireTab(x) { empireTab = x; },
    get endShown() { return endShown; }, set endShown(x) { endShown = x; },
    get endTurn() { return endTurn; },
    get enemyAt() { return enemyAt; },
    get exec() { return exec; },
    get faction() { return faction; },
    get firstUnit() { return firstUnit; },
    get foundForm() { return foundForm; }, set foundForm(x) { foundForm = x; },
    get gameOver() { return gameOver; },
    get given() { return given; },
    get goldTurnsLeft() { return goldTurnsLeft; },
    get hexDist() { return hexDist; },
    get hooks() { return hooks; },
    get human() { return human; },
    get humanAlive() { return humanAlive; },
    get idle() { return idle; },
    get isCivilian() { return isCivilian; },
    get isFounder() { return isFounder; },
    get itemName() { return itemName; },
    startPlacement: (item, type) => startPlacement(item, type),
    placesOnTile: (item) => item.kind === 'district' || (item.kind === 'wonder' && placesOnTile(ruleset, item.id)),
    get journals() { return journals; }, set journals(x) { journals = x; },
    get lastTouch() { return lastTouch; }, set lastTouch(x) { lastTouch = x; },
    get lastTree() { return lastTree; }, set lastTree(x) { lastTree = x; },
    get log() { return log; },
    get lum() { return lum; },
    get mapSize() { return mapSize; },
    get mapType() { return mapType; },
    get mapView() { return mapView; },
    get moveTo() { return moveTo; },
    get myCities() { return myCities; },
    get myUnits() { return myUnits; },
    get nameOfUnit() { return nameOfUnit; },
    get netGold() { return netGold; },
    get empireTotals() { return empireTotals; },
    get waitingWorld() { return waitingWorld; },
    get viewWorld() { return viewWorld; },
    /** K8: the reference screen, optionally at one item ({ kind, id }). */
    openReference: (item) => reference.open(item),
    /** K10: where your money goes. */
    openCredits: () => credits.open(),
    // The star map (K2).
    sideOf: (id) => sideOf(state, ruleset, id),
    viewOf: (w) => (w === viewWorld ? v : view(state, human, ruleset, { world: w })),
    hexDistance: (wv, a, b) => tileDistance(wv.map, a, b),
    setSpaceTarget: (t) => setSpaceTarget(t),
    get switchWorld() { return switchWorld; },
    get theatreReport() { return lastReport; },
    get warHistory() { recordWar(); return warHistory; },
    get newsLog() { return newsLog; },
    noteNews: (items) => noteNews(items),
    get worldName() { return worldName; },
    get next() { return next; },
    get noProduction() { return noProduction; },
    get onCityTap() { return onCityTap; },
    get onHover() { return onHover; },
    get onTap() { return onTap; },
    get openCity() { return openCity; }, set openCity(x) { openCity = x; },
    get openCityDrawer() { return openCityDrawer; },
    get opening() { return opening; },
    get overlay() { return overlay; },
    get palette() { return palette; },
    get panel() { return panel; },
    /** D6: while placing a district or wonder, what each tile in reach says (the tooltip). */
    get placingInfo() { return placing?.info ?? null; },
    get pendingBuy() { return pendingBuy; }, set pendingBuy(x) { pendingBuy = x; },
    get pendingTarget() { return pendingTarget; }, set pendingTarget(x) { pendingTarget = x; },
    get pickSlot() { return pickSlot; }, set pickSlot(x) { pickSlot = x; },
    get plan() { return plan; },
    get playComputerSeats() { return playComputerSeats; },
    get playId() { return playId; }, set playId(x) { playId = x; },
    get players() { return players; },
    get raidersName() { return raidersName; },
    get recordOff() { return recordOff; },
    get refresh() { return refresh; },
    get refusal() { return refusal; },
    get religionLens() { return religionLens; }, set religionLens(x) { religionLens = x; },
    get render() { return render; },
    get renderBusy() { return renderBusy; },
    get resume() { return resume; },
    get root() { return root; },
    get ruleset() { return ruleset; },
    get run() { return run; },
    get saveLabel() { return saveLabel; },
    get seats() { return seats; },
    get seed() { return seed; },
    get select() { return select; },
    get selectNextIdle() { return selectNextIdle; },
    get afterOrders() { return afterOrders; },
    get selected() { return selected; }, set selected(x) { selected = x; },
    get selectedUnit() { return selectedUnit; },
    get setDrawer() { return setDrawer; },
    get setSheet() { return setSheet; },
    get setup() { return setup; },
    get sheets() { return sheets; },
    get shootingCity() { return shootingCity; }, set shootingCity(x) { shootingCity = x; },
    get showAllOptions() { return showAllOptions; }, set showAllOptions(x) { showAllOptions = x; },
    get showClose() { return showClose; },
    get showEvents() { return showEvents; },
    get sound() { return sound; },
    get openHelp() { return openHelp; },
    get scoreHistory() { return scoreHistory; },
    get snapshot() { return snapshot; },
    get startMemories() { return startMemories; },
    get startWorker() { return startWorker; },
    get starving() { return starving; },
    get state() { return state; }, set state(x) { state = x; },
    get techName() { return techName; },
    get text() { return text; },
    get theCity() { return theCity; },
    get toast() { return toast; },
    get tt() { return tt; },
    get unitName() { return unitName; },
    get usedColours() { return usedColours; },
    get v() { return v; }, set v(x) { v = x; },
    get worker() { return worker; },
    get workerPlay() { return workerPlay; },
    get world0() { return world0; },
    get yieldsOf() { return yieldsOf; },
    get buildingList() { return buildingList; },
    get canBuildHere() { return canBuildHere; },
    get civicSuggestion() { return civicSuggestion; },
    get currentAdvice() { return currentAdvice; },
    get doAdvice() { return doAdvice; },
    get emptySlot() { return emptySlot; },
    get exportInto() { return exportInto; },
    get faithBuys() { return faithBuys; },
    get frontData() { return frontData; },
    get lensData() { return lensData; },
    get mood() { return mood; },
    get nameOf() { return nameOf; },
    get oddsPanel() { return oddsPanel; },
    get openBattle() { return openBattle; },
    get openDiplomacy() { return openDiplomacy; },
    get openEmpire() { return openEmpire; },
    get openJournal() { return openJournal; },
    get openMenu() { return openMenu; },
    get openTrees() { return openTrees; },
    get openVictory() { return openVictory; },
    get promotionPanel() { return promotionPanel; },
    get readyGovernment() { return readyGovernment; },
    get renderAdvice() { return renderAdvice; },
    get renderAttention() { return renderAttention; },
    get renderBar() { return renderBar; },
    get renderCityDrawer() { return renderCityDrawer; },
    get renderUnitCard() { return renderUnitCard; },
    get showBattleCard() { return showBattleCard; },
    get showCaptureDialog() { return showCaptureDialog; },
    get showEnd() { return showEnd; },
    get showEventDialog() { return showEventDialog; },
    get sideName() { return sideName; },
    get suggestion() { return suggestion; },
    get toggleLens() { return toggleLens; },
  };
  const { renderBar, lensData, toggleLens } = createTopBar(g);
  const { civicSuggestion, readyGovernment, emptySlot, suggestion, currentAdvice, doAdvice, renderAdvice } = createAdvice(g);
  const { renderAttention } = createAttention(g);
  const { oddsPanel, promotionPanel, renderUnitCard } = createUnitCard(g);
  const { faithBuys, canBuildHere, mood, buildingList, renderCityDrawer, setCityTab } = createCityDrawer(g);
  const { showCaptureDialog, frontData, sideName, showBattleCard, openBattle, showEventDialog } = createDialogs(g);
  const { openTrees, openDiplomacy, openEmpire, openJournal, nameOf, openVictory, exportInto, openMenu, showEnd } = createOverlays(g);
  // December 2026: leaders and city-states that come to you.
  encounters = createEncounters(g);
  // K2: the star map (M, or the top bar's button) and the order waiting for a hex on a world's map.
  const starMap = createStarMapScreen(g);
  let spaceTarget = null;
  function setSpaceTarget(t) {
    spaceTarget = t;
    root.classList.toggle('space-target', Boolean(t));
    // K7: the landing planner: where this order can go, and where enemy anti-air covers.
    // A recon sweep (K4) can go anywhere, so it has no zones.
    mapView.setZones(t && t.kind !== 'sweep' ? orderZones(state, ruleset, t.kind, human, t.fleet, t.group ?? 0) : null);
    if (t) { toast(tt(`starmap.pickHex.${t.kind}`)); if (t.kind !== 'sweep') toast(tt('starmap.zonesLegend')); }
  }
  {
    const btn = $('[data-action="starmap"]');
    if (btn) { btn.hidden = !v.space; btn.onclick = () => starMap.open(); }
  }

  const mapView = createMapView($('#game-map'), { map: v.map, ruleset, fog: v.fog, units: v.units, colours, civs: { raiders: ruleset.skin?.raiderLook ?? null, ...Object.fromEntries(v.factions.map((f) => [f.id, f.civ ?? f.minor])) }, sheets, world: viewWorld });
  const { refreshMinimap, updateInsets, toggleYields, toggleGrid, hexHover, hexLeave, hexContent, openHelp, setLens, refreshLens } = createMapHud(g);
  const playback = createPlayback(g);
  const reference = createReference(g);
  const credits = createCredits(g);
  doc.defaultView.addEventListener('resize', () => updateInsets());
  // What tests and the dev tools can see; published on window once the opening seats have played.
  const api = { get state() { return state; }, get view() { return v; }, get busy() { return busy; }, mapView, human, ruleset, get journals() { return journals; }, usesWorker: Boolean(worker),
    /** Several worlds (K1b): the world on screen, and showing another (tests and the screenshot harness). */
    get viewWorld() { return viewWorld; },
    /** The command log so far (tests). */
    get log() { return log; },
    switchWorld: (id) => switchWorld(id),
    waitingWorldNow: () => waitingWorld(),
    /** Open one of your cities' panels (the screenshot harness and tests). */
    openCity: (id) => openCityDrawer(id, { centre: true }),
    /** Select one of your units and centre on it (tests). */
    selectUnit: (id) => select(id, { centre: true }),
    /** What the hover tooltip says about a hex (tests). */
    hexTooltip: (tile) => hexContent(tile),
    /** The game's fingerprint now (tests: animations never change the game). */
    fingerprint: () => fingerprint(state),
    get summary() { return playback.summary; },
    /** The faction colours in use (Settings may switch to the colour-blind safe set). */
    get colours() { return { ...colours }; } };
  if (debug) {
    // Developer cheats (?debug=1 only), like the plan's dev page: they edit a copy of the
    // state directly, outside the rules, so they are never available in a normal game.
    api.debug = {
      spawn(type, factionId, tile) {
        const next = JSON.parse(JSON.stringify(state));
        const id = `dbg_${next.nextId++}`;
        next.units[id] = { id, type, faction: factionId, tile, hp: 100, moves: ruleset.units[type].moves, activity: 'none', fortifiedTurns: 0, goto: null, xp: 0, promotions: [] };
        state = next;
        refresh();
        return id;
      },
      /** Let an AI play your seat as well, for `rounds` rounds or until the game ends (the full-game browser test). */
      autoplay(rounds = 1) {
        // Its own AIs for every seat, played here on the page (debug only).
        autoplayAi ??= createSeatRunner(ruleset, state.factions.map((f) => f.id));
        const refusals = [];
        let round = [];
        for (let i = 0; i < rounds && !gameOver(); i += 1) {
          const before = state.turn;
          round = [];
          while (state.turn === before && !state.winner) {
            const r = autoplayAi.play(state, { maxSeats: state.factions.length });
            state = r.state;
            log.push(...r.commands);
            refusals.push(...r.refusals);
            round.push(...(r.events ?? []));
          }
          // K10: the war news of each round, as in play (the last round also fills the turn summary).
          if (state.warSupport && i < rounds - 1) { v = look(); noteNews(warNews(g, round)); }
        }
        // Then on to your own seat, so the game is ready for you (it may not be first in the round).
        if (!gameOver() && currentFactionId(state) !== human) {
          const r = autoplayAi.play(state, { stopAt: human });
          state = r.state;
          log.push(...r.commands);
          refusals.push(...r.refusals);
        }
        journals = autoplayAi.journals();
        refresh();
        if (state.warSupport && round.length) showEvents(round, { rival: true });
        checkEnd();
        return { turn: state.turn, winner: state.winner ?? null, refusals, log: log.length };
      },
      /** Play the computer seats from the current state both in the worker and on the page, from fresh AIs; compare. */
      async workerCheck() {
        // From the moment you end this turn (without changing the real game).
        const from = currentFactionId(state) === human ? applyCommand(state, { type: 'endTurn', faction: human }, ruleset).state : state;
        const fresh = createSeatRunner(ruleset, aiIds);
        const direct = fresh.play(from, { stopAt: human });
        const w = new doc.defaultView.Worker(new URL('../aiWorker.js', import.meta.url), { type: 'module' });
        const reply = await new Promise((resolve) => {
          w.onmessage = (e) => { if (e.data.type === 'ready') w.postMessage({ type: 'play', id: 1, state: from, stopAt: human }); else resolve(e.data); };
          w.postMessage({ type: 'init', ruleset, factions: aiIds, memories: {} });
        });
        w.terminate();
        return { direct: fingerprint(direct.state), worker: fingerprint(reply.state), commands: [direct.commands.length, reply.commands?.length] };
      },
      /** Reveal the whole map to you (as the plan's developer page does). */
      reveal() {
        const next = JSON.parse(JSON.stringify(state));
        next.fog[human] = next.fog[human].map((f) => Math.max(f, 1));
        state = next;
        refresh();
      },
      /** Make an event happen to you now, in your first city (events tests). */
      event(id) {
        const next = JSON.parse(JSON.stringify(state));
        const city = Object.values(next.cities).find((c) => c.faction === human);
        next.events ??= { pending: {}, last: {}, nextId: 1 };
        next.events.pending[human] = { id: `e${next.events.nextId++}`, event: id, city: city.id, turn: next.turn };
        state = next;
        refresh();
      },
      /** Issue a command as you would by tapping (tests): { ok } or null if refused. */
      run(cmd) { const r = run(cmd); return r ? { ok: true } : null; },
      /** Redraw after a test edits the state directly. */
      refresh() { refresh(); },
      /** Choose how your battles are fought (battle tests): 'auto', 'ask' or 'fight'. */
      battleMode(mode, module = 'tactical') {
        const next = JSON.parse(JSON.stringify(state));
        next.setup.battleMode = mode;
        next.setup.battleModule = mode === 'auto' ? 'auto' : module;
        setup.battleMode = next.setup.battleMode;
        setup.battleModule = next.setup.battleModule;
        state = next;
        refresh();
      },
      /** Add faith to your stock (religion tests). */
      /** December 2026: feed events to the leader and war cards (tests). */
      encounterEvents(events) { encounters?.onEvents(events); },
      faith(n) {
        const next = JSON.parse(JSON.stringify(state));
        next.factions.find((x) => x.id === human).stocks.faith += n;
        state = next;
        refresh();
      },
      /** Put a building in one of your cities at once. */
      addBuilding(cityId, id) {
        const next = JSON.parse(JSON.stringify(state));
        next.cities[cityId].buildings.push(id);
        state = next;
        refresh();
      },
      /** Meet every other faction at once (diplomacy tests). */
      meetAll() {
        const next = JSON.parse(JSON.stringify(state));
        for (const f of next.factions) {
          if (f.id === human) continue;
          const k = human < f.id ? `${human}|${f.id}` : `${f.id}|${human}`;
          if (!next.diplomacy.met.includes(k)) next.diplomacy.met.push(k);
        }
        next.diplomacy.met.sort();
        state = next;
        refresh();
      },
      /** Know these techs or civics at once (tree: 'techs' or 'civics'). */
      learn(tree, ids) {
        const next = JSON.parse(JSON.stringify(state));
        const f = next.factions.find((x) => x.id === human);
        const r = tree === 'civics' ? f.civicResearch : f.research;
        for (const id of ids) if (!r.known.includes(id)) r.known.push(id);
        state = next;
        refresh();
      },
      /** What an item costs in your capital right now (unit costs show the effect of policy cards). */
      cost(kind, id) {
        const c = state.cities && Object.values(state.cities).find((x) => x.faction === human && x.capital);
        return c ? itemCost(ruleset, { kind, id }, state, c) : null;
      },
      setXp(unitId, xp) {
        const next = JSON.parse(JSON.stringify(state));
        next.units[unitId].xp = xp;
        state = next;
        refresh();
      },
    };
  }

  // December 2026: a corps or army says so (a fleet or armada at sea).
  const unitName = (u) => {
    const base = ruleset.text[ruleset.units[u.type]?.nameKey] ?? u.type;
    if (!u.formation) return base;
    const sea = (ruleset.units[u.type]?.domain ?? ruleset.unitClasses?.[ruleset.units[u.type]?.class]?.domain) === 'sea';
    return tt(`formation.${sea ? 'sea' : 'land'}.${u.formation}`, { unit: base });
  };
  const itemName = (item) => (item.kind === 'unit' ? ruleset.text[ruleset.units[item.id]?.nameKey]
    : item.kind === 'district' ? ruleset.text[ruleset.districts?.[item.id]?.nameKey]
      : item.kind === 'repair' ? tt('district.repair', { district: ruleset.text[ruleset.districts?.[item.id]?.nameKey] ?? item.id })
      : ruleset.text[ruleset.buildings?.[item.id]?.nameKey ?? ruleset.wonders?.[item.id]?.nameKey]) ?? item.id;
  const myUnits = () => v.units.filter((u) => u.faction === human);
  const myCities = () => v.cities.filter((c) => c.faction === human);
  // Units in a theatre you delegated (K5) wait for your generals, not for you.
  const delegatedHere = () => Boolean(viewWorld && v.war?.delegation?.[viewWorld]);
  const idle = () => (delegatedHere() ? [] : myUnits().filter((u) => u.moves > 0 && u.activity === 'none' && u.goto === null));
  const selectedUnit = () => v.units.find((u) => u.id === selected && u.faction === human) ?? null;
  const theCity = () => v.cities.find((c) => c.id === openCity && c.faction === human) ?? null;
  const isCivilian = (u) => ruleset.unitClasses[ruleset.units[u.type].class]?.civilian === true;
  const isFounder = (u) => (ruleset.units[u.type].tags ?? []).includes('founder');
  const yieldsOf = (c) => cityYields(knownWorld(v), ruleset, c);
  const noProduction = () => myCities().filter((c) => c.queue.length === 0);
  /** Gold per turn after upkeep, from what you know. */
  const netGold = () => myCities().reduce((n, c) => n + yieldsOf(c).total.gold, 0) - upkeepOf(knownWorld(v), ruleset, human).total;
  const goldTurnsLeft = () => { const net = netGold(); return net < 0 ? Math.floor((v.stocks?.gold ?? 0) / -net) + 1 : Infinity; };
  const techName = (id) => ruleset.text[ruleset.techs?.[id]?.nameKey] ?? id;
  const cityNameOf = (id) => v.cities.find((c) => c.id === id)?.name ?? state.cities?.[id]?.name
    ?? Object.values(state.worlds ?? {}).find((d) => d?.cities?.[id])?.cities[id].name ?? '';
  const civicName = (id) => ruleset.text[ruleset.civics?.[id]?.nameKey] ?? id;
  const civName = (factionId) => {
    if (factionId === 'free') return tt('free.name');
    const f = v.factions.find((x) => x.id === factionId);
    // H7: a state that unified the heartland goes by its empire's name.
    if (v.empire?.faction === factionId && v.empire.nameKey && ruleset.text[v.empire.nameKey]) return ruleset.text[v.empire.nameKey];
    return ruleset.text[(f?.minor ? ruleset.minors?.[f.minor] : ruleset.factions?.[f?.civ])?.nameKey] ?? f?.name ?? '';
  };
  const starving = () => myCities().filter((c) => yieldsOf(c).surplus < 0);

  /**
   * The path a move would take. Through known land when there is a way; otherwise (playtest
   * refinement) through the fog, guessing unexplored ground as open, and marked `fog` so the
   * order goes with throughFog and the unit finds out what is there as it walks.
   */
  function plan(unit, target) {
    if (!unit || target < 0) return null;
    const fog = v.fog;
    const world = knownWorld(v);
    const helpers = { known: (i) => fog[i] !== UNEXPLORED, seen: (i) => fog[i] === VISIBLE };
    const known = findPath(world, ruleset, unit, target, helpers);
    if (known) return known;
    const guess = findPath(world, ruleset, unit, target, { ...helpers, fogOpen: true });
    return guess ? { ...guess, fog: true } : null;
  }

  function refusal(error) {
    const n = ruleset.tuning?.cities?.minCityDistance ?? 3;
    return text[`game.refused.${error.code}`] ? formatText(text[`game.refused.${error.code}`], { n }) : error.message;
  }

  function cityOverlay() {
    const c = theCity();
    if (!c) return null;
    const world = knownWorld(v);
    const prices = claimable(world, ruleset, c).filter((tile) => v.fog[tile] !== UNEXPLORED).map((tile) => ({ tile, price: tilePrice(world, ruleset, c, tile), pending: tile === pendingBuy }));
    return { worked: c.worked, locks: c.locks, prices };
  }

  function select(id, { centre = false } = {}) {
    selected = id;
    aimPinned = false;
    closeMapMenu();
    if (id) setSheet(true);
    openCity = null;
    aim = null;
    shootingCity = null;
    mapView.setTarget(null);
    pendingTarget = null;
    pendingBuy = null;
    confirmDisband = false;
    mapView.setSelection(id);
    mapView.setPath(null, null);
    mapView.setCityOverlay(null, null);
    render();
    // Graphics overhaul G2: the camera keeps the selected unit out from under the panels.
    const u = selectedUnit();
    if (u && centre) mapView.centreOnTile(u.tile);
    else if (u) mapView.ensureVisible(u.tile);
    // G9: the selection panel never covers a city's name plate (the guard is set in updateInsets).
    if (u) mapView.keepPlatesClear();
  }

  function openCityDrawer(id, { centre = false, keepTab = false } = {}) {
    if (!keepTab) setCityTab('production');
    setSheet(true);
    selected = null;
    openCity = id;
    pendingBuy = null;
    showAllOptions = false;
    mapView.setSelection(null);
    mapView.setPath(null, null);
    mapView.setCityOverlay(id, cityOverlay());
    render();
    const c = theCity();
    if (c && centre) mapView.centreOnTile(c.tile);
    else if (c) mapView.ensureVisible(c.tile);
  }

  function selectNextIdle() {
    const list = idle();
    if (!list.length) { select(null); return; }
    const after = list.findIndex((u) => u.id > (selected ?? ''));
    select(list[after >= 0 ? after : 0].id, { centre: true });
  }

  /** H8: a city's culture style, from whoever founded it (a civ's or minor power's cityStyle), or null. */
  function cultureStyle(c) {
    const f = v.factions.find((x) => x.id === (c.foundedBy ?? c.faction)) ?? v.factions.find((x) => x.id === c.faction);
    if (!f) return null;
    return (f.minor ? ruleset.minors?.[f.minor]?.cityStyle : ruleset.factions?.[f.civ]?.cityStyle) ?? null;
  }

  /** What the map needs to draw each city (graphics overhaul G5): era, walls, health, and your builds. */
  function cityExtras(world) {
    const out = {};
    const eras = new Map();
    const eraOfFaction = (f) => {
      // Another faction's era as far as you can tell (your view may not hold their research).
      if (!eras.has(f)) { let e = null; try { e = f === 'raiders' ? null : eraOf(world, ruleset, f); } catch { e = null; } eras.set(f, e); }
      return eras.get(f);
    };
    for (const c of v.cities) {
      const extra = { era: eraOfFaction(c.faction), style: cultureStyle(c), walls: cityHasWalls(ruleset, c), maxHp: cityMaxHp(ruleset, c), producing: c.faction === human ? c.queue?.length > 0 : c.pop >= 4 };
      const item = c.faction === human ? c.queue?.[0] : null;
      if (item) {
        const prod = Math.max(1, yieldsOf(c).total.production);
        const turns = Math.max(1, Math.ceil((itemCost(ruleset, item, world, c) - (c.progress ?? 0)) / prod));
        extra.build = { icon: item.kind === 'unit' ? unitIconName(ruleset, item.id) : 'production', turns };
      }
      // D6: housing on the name plate when your city is at or near its cap.
      if (c.faction === human) {
        const h = housingOf(world, ruleset, c);
        if (h && Math.floor(h.total) - c.pop <= 1) extra.housing = { text: `${c.pop}/${Math.floor(h.total)}`, full: Math.floor(h.total) - c.pop <= 0 };
      }
      // City-states show their type (science, trade, military...) on the name plate.
      const minor = v.factions.find((f) => f.id === c.faction)?.minor;
      const typeIcon = minor ? ruleset.minorTypes?.[ruleset.minors?.[minor]?.type]?.icon : null;
      if (typeIcon) extra.typeIcon = typeIcon;
      out[c.id] = extra;
    }
    return out;
  }

  // December 2026: each trade route's trader walks its route on the map (presentation only, not
  // selectable), as a ship on water; it walks to its new place when the turn moves on.
  const traderAt = new Map(); // route id -> { index, turn }
  function traderUnits() {
    const out = [];
    const shipType = ruleset.tuning.trade?.shipUnit ?? 'trireme';
    for (const r of v.trade?.routes ?? []) {
      const place = traderPlace(ruleset, r, state.turn);
      const mine = r.faction === human;
      if (!mine && v.fog[place.tile] !== VISIBLE) continue;
      const water = ruleset.terrain[v.map.terrainIds[v.map.terrain[place.tile]]]?.water;
      const id = `trader:${r.id}`;
      out.push({ id, type: water && ruleset.units[shipType] ? shipType : r.unitType, faction: r.faction, tile: place.tile, hp: 100, activity: 'none', trader: true, promotions: [] });
      const was = traderAt.get(r.id);
      if (was && was.turn !== state.turn && was.index !== place.index) {
        const a = was.index, b = place.index;
        const step = a < b ? 1 : -1;
        const path = [];
        for (let k = a; k !== b + step; k += step) path.push(r.path[k]);
        if (path.length > 1 && path.length <= 12) mapView.animateMove(id, path, { msPerTile: 200 });
      }
      traderAt.set(r.id, { index: place.index, turn: state.turn });
    }
    return out;
  }

  function refresh() {
    v = look();
    mapView.setWorld({ map: v.map, fog: v.fog, units: [...v.units, ...traderUnits()], cities: v.cities, camps: v.camps, wonderTiles: v.wonderTiles ?? {}, marks: { antiquity: v.antiquity ?? [], villages: v.villages ?? [], volcanoes: v.volcanoes ?? [], storms: v.storms ?? [], naturalWonders: (v.naturalWonders ?? []).map((w) => ({ ...w, name: ruleset.text[ruleset.naturalWonders?.[w.id]?.nameKey] ?? w.id })) } });
    // Seasons on the map (presentation only, the skin's "seasons"): from the turn number.
    mapView.setSeason(state.turn);
    // K7: a storm on the world on screen (Helghan, one turn in four) darkens and streaks the map.
    mapView.setStorm(Boolean(viewWorld && v.space?.worlds?.find((w) => w.id === viewWorld)?.storm));
    mapView.setHome(myCities().length ? myCities().map((c) => c.tile) : myUnits().map((u) => u.tile));
    if (religionLens) mapView.setReligionLens(lensData());
    if (v.frontline) mapView.setFront(frontData());
    if (v.pendingBattle) showBattleCard();
    else if (v.pendingCapture) showCaptureDialog();
    else if (v.pendingEvent) showEventDialog();
    if (selected && !selectedUnit()) select(null);
    if (openCity) mapView.setCityOverlay(openCity, cityOverlay());
    // Borders of factions you are at war with are dashed (graphics overhaul G3).
    const world = knownWorld(v);
    const enemies = v.factions.filter((f) => f.id !== human && atWar(world, human, f.id)).map((f) => f.id);
    mapView.setWar(enemies);
    // December 2026: the soundtrack follows your civ, and turns to war music while you fight another civ.
    music?.({ civ: v.factions.find((f) => f.id === human)?.civ ?? null, war: enemies.some((id) => !v.factions.find((f) => f.id === id)?.minor) });
    mapView.setCityExtras(cityExtras(world));
    refreshLens();
    refreshMinimap();
    render();
    if (starMap?.isOpen()) starMap.render();
  }

  // Raiders keep a conversion's own name for them (tuning.raiders.nameKey: Monsters in the Witcher);
  // a unit only raiders field (a drowner) needs no prefix.
  const raidersName = () => ruleset.text[ruleset.tuning?.raiders?.nameKey] ?? tt('game.raiders');
  const nameOfUnit = (type, faction) => (faction === 'raiders' && !ruleset.units[type]?.raiderOnly ? `${raidersName()} ${unitName({ type }).toLowerCase()}` : unitName({ type }));

  function battleReport(e) {
    if (e.attackerFaction !== human && e.defenderFaction !== human) return;
    const attackerType = e.attackerType ?? '';
    const d = e.damage ?? { toDefender: 0, toAttacker: 0 };
    const city = e.city ? v.cities.find((c) => c.id === e.city) : null;
    const defender = city ? tt('odds.city', { name: city.name }) : nameOfUnit(e.defenderType, e.defenderFaction);
    const attacker = e.kind === 'cityRanged' ? (v.cities.find((c) => c.id === e.attackerCity)?.name ?? '') : nameOfUnit(attackerType, e.attackerFaction);
    toast(e.kind === 'ranged' || e.kind === 'cityRanged'
      ? tt('battle.reportRanged', { attacker, defender, dealt: d.toDefender })
      : tt('battle.report', { attacker, defender, dealt: d.toDefender, taken: d.toAttacker }));
  }

  /** Toasts for what happened, and the animations and sounds (G6). Returns how long the animations run. */
  function showEvents(events, { rival = false } = {}) {
    const ms = playback.play(events, { rival });
    encounters?.onEvents(events);
    for (const e of events) {
      if (e.type === 'battle') battleReport(e);
      // The depth pass (docs/DEPTH.md): the calendar, Real Era Stop, ages, governors and the rest.
      const news = depthNews(e, { tt, ruleset, human, civName, techName, civicName, view: v, state });
      if (news) toast(news);
      // H7: an empire proclaimed by unifying the heartland.
      if (e.type === 'empireProclaimed') toast(tt(e.faction === human ? 'game.empireYou' : 'game.empireRival', { empire: ruleset.text[e.nameKey] ?? civName(e.faction) }));
      // H4: period goals met (yours, and rivals' as news).
      if (e.type === 'goalMet') toast(e.faction === human ? tt(e.early ? 'game.goalMetEarly' : 'game.goalMet', { goal: ruleset.text[ruleset.goals?.[e.goal]?.textKey] ?? e.goal, points: e.points }) : tt('game.rivalGoalMet', { faction: civName(e.faction), goal: ruleset.text[ruleset.goals?.[e.goal]?.textKey] ?? e.goal }));
      // H3: minor powers: patrons won and lost, wars joined and gift units, as they touch you.
      if (e.type === 'patronGained' && (e.faction === human || e.from === human)) toast(tt(e.faction === human ? 'game.patronYou' : 'game.patronOutbid', { minor: civName(e.minor), faction: civName(e.faction) }));
      if (e.type === 'patronLost' && e.faction === human && !e.to) toast(tt(e.conquered ? 'game.patronConquered' : 'game.patronFaded', { minor: civName(e.minor) }));
      if (e.type === 'minorJoinedWar' && (e.faction === human || e.target === human)) toast(tt('game.minorJoinedWar', { minor: civName(e.minor), target: civName(e.target) }));
      if (e.type === 'minorGift' && e.faction === human) toast(tt('game.minorGift', { minor: civName(e.minor), unit: itemName({ kind: 'unit', id: e.unitType }) }));
      if (e.type === 'warDeclared' && (e.faction === human || e.target === human || v.cities.some((c) => c.faction === e.faction))) toast(tt('game.warDeclared', { faction: civName(e.faction), target: civName(e.target) }));
      if (e.type === 'boost' && e.faction === human) toast(tt('game.boost', { item: e.tree === 'civics' ? civicName(e.item) : techName(e.item), pct: Math.round((ruleset.tuning?.progression?.boostShare ?? 0.4) * 100) }));
      if (e.type === 'techLearned' && e.faction === human) toast(tt('game.techLearned', { item: techName(e.item) }));
      const involved = e.faction === human || e.target === human;
      if (e.type === 'peaceMade' && (involved || v.opinions?.[e.faction])) toast(tt('game.peaceMade', { faction: civName(e.faction), target: civName(e.target) }));
      if (e.type === 'treatySigned' && involved) toast(tt('game.treatySigned', { faction: civName(e.faction), target: civName(e.target), kind: tt(`dip.item.${e.kind}`) }));
      if (e.type === 'denounced' && involved) toast(tt('game.denounced', { faction: civName(e.faction), target: civName(e.target) }));
      if (e.type === 'dealAccepted' && e.target === human) toast(tt('game.dealAccepted', { faction: civName(e.faction) }));
      if (e.type === 'dealRefused' && e.target === human) toast(tt('game.dealRefused', { faction: civName(e.faction) }));
      if (e.type === 'dealLapsed' && e.faction === human) toast(tt('game.dealLapsed', { faction: civName(e.target) }));
      if (e.type === 'factionMet' && e.faction === human) toast(tt('game.factionMet', { faction: civName(e.other) }));
      // December 2026: city-state requests (quests).
      if (e.faction === human && (e.type === 'questGiven' || e.type === 'questCompleted' || e.type === 'questLapsed')) {
        const q = ruleset.quests?.[e.quest];
        const quest = formatText(ruleset.text[q?.textKey] ?? '', { tech: techName(e.tech), minor: civName(e.minor) });
        toast(tt(`game.${e.type}`, { minor: civName(e.minor), quest, n: e.envoys ?? 1 }));
      }
      if (e.type === 'friendshipDeclared' && (e.faction === human || e.target === human || v.opinions?.[e.faction])) toast(tt('game.friendshipDeclared', { faction: civName(e.faction), target: civName(e.target) }));
      if (e.type === 'friendshipEnded' && (e.faction === human || e.other === human)) toast(tt('game.friendshipEnded', { faction: civName(e.faction), target: civName(e.other) }));
      if (e.type === 'cityCeded' && (e.faction === human || e.from === human || v.cities.some((c) => c.id === e.city))) toast(tt('game.cityCeded', { city: e.name, faction: civName(e.faction), from: civName(e.from) }));
      if (e.type === 'treatyEnded' && (e.faction === human || e.other === human)) toast(tt('game.treatyEnded', { faction: civName(e.faction === human ? e.other : e.faction) }));
      if (e.type === 'dealProposed' && e.target === human && e.kind !== 'counter') toast(tt('game.attention.offer', { faction: civName(e.faction) }));
      if (e.type === 'pantheonChosen' && (e.faction === human || v.opinions?.[e.faction])) toast(tt('game.pantheonChosen', { faction: civName(e.faction), belief: ruleset.text[ruleset.beliefs?.[e.belief]?.nameKey] ?? '' }));
      if (e.type === 'religionFounded') toast(tt('game.religionFounded', { faction: civName(e.faction), religion: e.name || religionName(ruleset, v, e.religion) }));
      if (e.type === 'cityConverted' && e.faction === human && e.religion) toast(tt('game.cityConverted', { city: e.name, religion: religionName(ruleset, v, e.religion) }));
      if (e.type === 'religionSpread' && e.faction === human) toast(tt('game.religionSpread', { n: e.converted, city: e.name }));
      if (e.type === 'tradeRoutePillaged' && e.victim === human) toast(tt('game.routePillaged', { faction: civName(e.faction), from: cityNameOf(e.origin), to: cityNameOf(e.dest) }));
      if (e.type === 'tradeRoutePillaged' && e.faction === human) toast(tt('game.youPillagedRoute', { gold: e.gold }));
      if (e.type === 'tradeRouteStarted' && e.faction === human) toast(tt('game.routeStarted', { from: cityNameOf(e.origin), to: cityNameOf(e.dest) }));
      if (e.type === 'tradeRouteStarted' && e.faction !== human && e.destFaction === human) toast(tt('game.routeToYou', { faction: civName(e.faction), to: cityNameOf(e.dest) }));
      if (e.type === 'tradeRouteEnded' && e.faction === human) toast(tt('game.routeEnded', { from: cityNameOf(e.origin), to: cityNameOf(e.dest) }));
      if (e.type === 'missionEnded' && e.faction === human) toast(tt(`spies.result.${e.outcome}`, { mission: ruleset.text[ruleset.espionage?.[e.mission]?.nameKey] ?? '', city: e.cityName, gold: e.gold ?? 0 }));
      if (e.type === 'missionEnded' && e.target === human && e.outcome === 'captured') toast(tt('spies.caughtTheirs', { faction: civName(e.faction), city: e.cityName }));
      if (e.type === 'missionEnded' && e.target === human && e.outcome === 'identified') toast(tt('spies.identifiedTheirs', { faction: civName(e.faction), city: e.cityName, mission: ruleset.text[ruleset.espionage?.[e.mission]?.nameKey] ?? '' }));
      if (e.type === 'civicLearned' && e.faction === human) toast(tt('game.civicLearned', { item: civicName(e.item) }));
      if (e.type === 'governmentAdopted' && e.faction === human) toast(tt('game.youGovernment', { government: ruleset.text[ruleset.governments?.[e.government]?.nameKey] ?? '' }));
      if (e.type === 'unitKilled' && e.faction === human) toast(tt('battle.lost', { unit: unitName({ type: e.unitType }) }));
      if (e.type === 'cityCaptured' && e.from === human) toast(tt('battle.cityLost', { city: e.name, faction: civName(e.faction) }));
      // K6: landing battles (auto-resolved): yours, and the enemy's on your side's ground.
      if (e.type === 'landingBattle' && e.faction === human) toast(tt(e.won ? 'landing.won' : 'landing.lost', { world: worldName(e.world), waves: e.waves, shot: e.shotDown }));
      else if (e.type === 'landingBattle' && sideOf(state, ruleset, e.faction) !== sideOf(state, ruleset, human)) toast(tt('landing.seen', { world: worldName(e.world), result: tt(e.won ? 'landing.seenWon' : 'landing.seenLost') }));
      if (e.type === 'campCleared' && e.faction === human) toast(tt('battle.campCleared', { gold: e.gold }));
      if (e.type === 'unitCaptured' && e.faction === human) toast(tt('battle.civilianCaptured', { unit: unitName({ type: e.unitType }) }));
      if (e.type === 'wonderBuilt') {
        const known = e.faction === human || v.cities.some((c) => c.id === e.city);
        toast(tt('game.wonderBuilt', { faction: known ? civName(e.faction) : '?', wonder: ruleset.text[ruleset.wonders[e.wonder]?.nameKey] ?? e.wonder, city: known ? e.cityName : '?' }));
      }
      if (e.faction !== human) continue;
      const city = v.cities.find((c) => c.id === e.city);
      if (e.type === 'wonderLost') toast(tt('game.wonderLost', { wonder: ruleset.text[ruleset.wonders[e.wonder]?.nameKey] ?? e.wonder, gold: Math.round(e.gold) }));
      if (e.type === 'goldWarning') toast(tt('game.goldWarning', { n: e.turns }));
      if (e.type === 'unitDisbanded' && e.reason === 'bankrupt') toast(tt('game.bankrupt', { unit: unitName({ type: e.unitType }) }));
      if (e.type === 'improvementBuilt') toast(tt('game.improvementBuilt', { name: ruleset.text[ruleset.improvements[e.improvement]?.nameKey] ?? e.improvement, n: Math.max(0, e.charges) }));
      if (e.type === 'cityFounded') toast(tt('game.cityFounded', { city: e.name }));
      if (e.type === 'projectCompleted') toast(tt('game.projectCompleted', { faction: civName(e.faction), project: ruleset.text[ruleset.wonders[e.project]?.nameKey] ?? e.project, n: (state.projects?.[e.faction] ?? []).length }));
      if (e.type === 'siteCaptured' && e.side !== null) {
        const holder = v.factions.find((f) => ruleset.factions?.[f.civ]?.frontSide === e.side);
        toast(tt('front.siteCaptured', { side: holder ? civName(holder.id) : '', site: (ruleset.text[ruleset.sites?.[e.site]?.nameKey] ?? e.site).toLowerCase() }));
      }
      if (e.type === 'factionEliminated') toast(tt(e.faction === human ? 'game.youEliminated' : 'game.eliminated', { faction: civName(e.faction) }));
      // K8: a ship never appears on a world's map, so say which fleet it joined and where.
      if (e.type === 'unitBuilt' && e.fleet && e.faction === human) toast(tt('game.shipBuilt', { city: city?.name ?? cityNameOf(e.city), unit: itemName({ kind: 'unit', id: e.unitType }), world: worldName(e.world) }));
      else if (e.type === 'unitBuilt' && !e.bought) toast(tt('game.unitBuilt', { city: city?.name ?? '', unit: itemName({ kind: 'unit', id: e.unitType }) }));
    }
    return ms;
  }

  function run(cmd) {
    if (busy) return null;
    const r = exec(cmd);
    if (!r.ok) {
      toast(refusal(r.error));
      return null;
    }
    refresh();
    showEvents(r.events);
    checkEnd();
    return r;
  }

  const humanAlive = () => state.factions.find((f) => f.id === human)?.alive !== false;
  const gameOver = () => Boolean(state.winner) || !humanAlive();

  /** Everything a save needs right now. */
  function snapshot() {
    return { state, log, journal: journals, meta: saveMeta() };
  }
  /** What the Continue and Load cards show (graphics overhaul G7). */
  function saveMeta() {
    const civ = v.factions.find((f) => f.id === human)?.civ;
    const leader = ruleset.factions?.[civ]?.leaders?.[0];
    try {
      return { faction: civName(human), leader: ruleset.text[ruleset.leaders?.[leader]?.nameKey] ?? '', portrait: sheets?.[`leader.${leader}`]?.src ?? null, colour: colours[human], thumb: mapThumb(v, ruleset, human), history: scoreHistory, ...(warHistory.length ? { warHistory } : {}) };
    } catch { return null; }
  }

  // Scores over time for the Victory chart (graphics overhaul G8): each faction's score at the start of
  // every one of your turns, as [turn, score per faction in seat order]. Kept with the save; never part of the game.
  const scoreHistory = Array.isArray(resume?.meta?.history) ? resume.meta.history.slice() : [];
  // K7: both sides' war support at each of your turns, [turn, side 0, side 1], for the War room chart.
  const warHistory = Array.isArray(resume?.meta?.warHistory) ? resume.meta.warHistory.slice() : [];
  // K10: the war news of the last few turns, for the War room (the turn summary shows the latest).
  const newsLog = [];
  const noteNews = (items) => {
    if (!items.length) return;
    if (newsLog.at(-1)?.turn === state.turn) newsLog.at(-1).items.push(...items);
    else newsLog.push({ turn: state.turn, items: items.slice() });
    while (newsLog.length > 6) newsLog.shift();
  };
  function recordWar() {
    if (!state.warSupport || (warHistory.length && warHistory.at(-1)[0] === state.turn)) return;
    warHistory.push([state.turn, state.warSupport[0], state.warSupport[1]]);
  }
  function recordScores() {
    recordWar();
    if (scoreHistory.length && scoreHistory.at(-1)[0] === state.turn) return;
    try { scoreHistory.push([state.turn, ...state.factions.map((f) => Math.round(scoreOf(state, ruleset, f.id)))]); } catch { /* a chart is a nicety */ }
  }
  function saveLabel() {
    const civ = v.factions.find((f) => f.id === human)?.civ;
    const size = ruleset.text[ruleset.mapSizes?.[setup.map?.size]?.nameKey] ?? setup.map?.size ?? '';
    const type = ruleset.text[ruleset.mapTypes?.[setup.map?.type]?.nameKey] ?? setup.map?.type ?? '';
    return tt('save.label', { faction: ruleset.text[ruleset.factions?.[civ]?.nameKey] ?? '', turn: state.turn, size, type });
  }
  function autosaveNow() {
    // How often comes from Settings (graphics overhaul G7); an old setup's own choice otherwise.
    const every = doc.documentElement.dataset.autosaveEvery ?? setup.autosave ?? 'every';
    if (every === 'off' || !hooks.autosave || gameOver()) return;
    if (every === 'five' && state.turn % 5 !== 0) return;
    hooks.autosave(snapshot(), saveLabel());
  }

  let endShown = false;
  function checkEnd() {
    if (!gameOver() || endShown) return;
    endShown = true;
    showEnd();
  }

  /** Let every computer seat play until it is your turn again: in the worker if there is one. */
  async function playComputerSeats() {
    if (state.winner || currentFactionId(state) === human) return [];
    busy = true;
    renderBusy();
    let r = null;
    if (worker) r = await workerPlay(state);
    if (!r) r = seats.play(state, { stopAt: human });
    state = r.state;
    log.push(...r.commands);
    journals = r.journals ?? seats.journals();
    busy = false;
    return r.events;
  }

  /** While the rivals move, the advice line says so and the Next button waits. */
  function renderBusy() {
    const next = $('[data-action="next"]');
    next.disabled = busy;
    if (busy) {
      next.textContent = tt('game.rivalsMoving');
      $('[data-field="advice"]').replaceChildren(el(doc, 'span', { class: 'busy' }, tt('game.rivalsMoving')));
    }
  }

  /** Play your delegated theatres (K5) and return one report line for each. */
  function playDelegated(all) {
    if (!state.delegation?.[human] || !Object.keys(state.delegation[human]).length) return [];
    const d = seats.delegate(state, human);
    state = d.state;
    log.push(...d.commands);
    all.push(...d.events);
    lastReport = d.report.map((x) => {
      const line = tt('delegate.report', { world: worldName(x.world), stance: tt(`delegate.${x.stance}`), orders: x.orders, won: x.won, lost: x.lost, killed: x.killed, fallen: x.fallen, works: x.works });
      return { world: x.world, text: x.why ? `${line} ${tt('delegate.why', { why: tt(x.why.reasonKey, x.why.params) })}` : line };
    });
    return lastReport.map((x) => x.text);
  }
  // The last turn's theatre reports, also shown on the star map (K5).
  let lastReport = [];

  /** End your turn, let the computer seats play, and come back at your next turn. */
  async function endTurn() {
    if (busy || currentFactionId(state) !== human || gameOver()) return;
    const all = [];
    // K5: the theatres you delegated play first, with the computer in your stance; their orders
    // go in the log like yours, and a short report says what happened in each.
    const report = playDelegated(all);
    const r = exec({ type: 'endTurn', faction: human });
    if (!r.ok) { toast(refusal(r.error)); return; }
    all.push(...r.events);
    refresh();
    all.push(...(await playComputerSeats()));
    $('[data-action="next"]').disabled = false;
    refresh();
    sound?.('endTurn');
    recordScores();
    const ms = showEvents(all, { rival: true });
    for (const line of report) toast(line);
    playback.ribbon(state.turn);
    autosaveNow();
    checkEnd();
    if (gameOver()) return;
    // Let the rivals' moves play before the camera jumps to your first job (at most 2.5 seconds).
    const firstJob = () => {
      if (busy || gameOver() || currentFactionId(state) !== human) return;
      if (noProduction().length) openCityDrawer(noProduction()[0].id, { centre: true });
      else selectNextIdle();
    };
    if (ms > 0) doc.defaultView.setTimeout(firstJob, Math.min(ms, 2500)); else firstJob();
  }

  // ---- Settings that change how the game screen behaves (graphics overhaul G7, docs/OVERHAUL.md 5.2) ----
  const settingOn = (k, fallback = false) => (doc.documentElement.dataset[k] ?? (fallback ? 'on' : 'off')) === 'on';
  // Colour-blind safe faction colours (Okabe and Ito's palette), by seat; standard colours are kept to switch back.
  const SAFE = ['#0072b2', '#e69f00', '#009e73', '#cc79a7', '#56b4e9', '#d55e00', '#f0e442', '#2b2b2b', '#999999', '#6a3d9a', '#b15928', '#1f78b4'];
  const standardColours = { ...colours };
  function applyColourScheme() {
    const safe = doc.documentElement.dataset.factionColours === 'colourblind';
    state.factions.forEach((f, i) => { colours[f.id] = safe ? SAFE[i % SAFE.length] : standardColours[f.id]; });
  }
  function applySettings() {
    toggleGrid(settingOn('showGrid'));
    toggleYields(settingOn('showYields'));
    mapView.setAmbient(settingOn('ambient', true));
    const before = JSON.stringify(colours);
    applyColourScheme();
    if (JSON.stringify(colours) !== before) { refreshMinimap(); mapView.redraw(); render(); }
  }

  // Shift+Enter ends the turn even with units waiting; with "Ask before ending" on, it asks first
  // (press again within three seconds).
  let confirmUntil = 0;
  function endTurnNow() {
    const waiting = idle().length;
    if (waiting && settingOn('confirmEndTurn', true) && doc.defaultView.performance.now() > confirmUntil) {
      confirmUntil = doc.defaultView.performance.now() + 3000;
      toast(tt('game.confirmEnd', { n: waiting }));
      return;
    }
    confirmUntil = 0;
    endTurn();
  }

  // "End the turn by itself when nothing needs you": once per turn, a moment after the last order.
  let autoEndedTurn = -1;
  function maybeAutoEnd() {
    if (!settingOn('autoEndTurn') || busy || gameOver() || autoEndedTurn === state.turn || currentFactionId(state) !== human) return;
    const nothingWaits = () => !idle().length && !noProduction().length && !waitingWorld() && !v.pendingBattle && !v.pendingCapture && !v.pendingEvent && panel.hidden && overlay.hidden && !mapView.isAnimating();
    if (!nothingWaits()) return;
    doc.defaultView.setTimeout(() => {
      if (!settingOn('autoEndTurn') || busy || autoEndedTurn === state.turn || !nothingWaits()) return;
      autoEndedTurn = state.turn;
      endTurn();
    }, 900);
  }

  // Edge scrolling: the map moves while the mouse rests near the edge of the window.
  let edgePointer = null;
  $('#game-map').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') edgePointer = { x: e.clientX, y: e.clientY }; });
  $('#game-map').addEventListener('pointerleave', () => { edgePointer = null; });
  let edgeLast = doc.defaultView.performance.now();
  function edgeTick(now) {
    if (mapView.destroyed) return;
    const dt = Math.min(50, now - edgeLast);
    edgeLast = now;
    const speed = { slow: 0.35, fast: 0.9 }[doc.documentElement.dataset.edgeScroll] ?? 0;
    if (speed && edgePointer && !root.hidden) {
      const win = doc.defaultView;
      const m = 24;
      const dx = edgePointer.x < m ? 1 : edgePointer.x > win.innerWidth - m ? -1 : 0;
      const dy = edgePointer.y < m ? 1 : edgePointer.y > win.innerHeight - m ? -1 : 0;
      if (dx || dy) { const cam = mapView.camera; mapView.setCamera({ ...cam, x: cam.x - (dx * speed * dt) / cam.zoom, y: cam.y - (dy * speed * dt) / cam.zoom }); }
    }
    doc.defaultView.requestAnimationFrame(edgeTick);
  }
  doc.defaultView.requestAnimationFrame(edgeTick);

  /** The Next button: whatever still blocks the turn, else end it (section 10.1). */
  function next() {
    if (v.pendingBattle) showBattleCard();
    else if (v.pendingCapture) showCaptureDialog();
    else if (v.pendingEvent) showEventDialog();
    else if (noProduction().length) openCityDrawer(noProduction()[0].id, { centre: true });
    else if (idle().length) selectNextIdle();
    else if (waitingWorld()) { switchWorld(waitingWorld()); next(); }
    else endTurn();
  }

  /**
   * Several worlds (K1b): the first other world where a city needs production or a unit
   * needs orders (null if none, or in a one-world game), so Next never ends a turn while
   * another world is waiting.
   */
  function waitingWorld() {
    if (!state.worlds) return null;
    const here = v;
    try {
      for (const w of state.worldOrder) {
        if (w === viewWorld) continue;
        v = view(state, human, ruleset, { world: w });
        if (noProduction().length || idle().length) return w;
      }
      return null;
    } finally { v = here; }
  }

  function act(type) {
    const u = selectedUnit();
    if (!u) return;
    if (type === 'disband' && !confirmDisband) {
      confirmDisband = true;
      render();
      return;
    }
    const name = unitName(u);
    const cmd = { type, faction: human, unit: u.id };
    const r = run(cmd);
    if (!r) return;
    if (type === 'disband') toast(tt('game.disbanded', { unit: name }));
    if (type === 'foundCity') {
      const founded = r.events.find((e) => e.type === 'cityFounded');
      openCityDrawer(founded.city);
      return;
    }
    if (['fortify', 'skip', 'sleep', 'disband'].includes(type)) afterOrders();
    else render();
  }

  /**
   * After a unit's orders: the next unit that needs orders (Settings, "Select the next unit
   * after giving orders", on by default), or, with that off, nothing selected once the unit is done.
   */
  function afterOrders() {
    if ((doc.documentElement.dataset.autoNextUnit ?? 'on') === 'on') { selectNextIdle(); return; }
    const u = selectedUnit();
    if (!u || u.moves <= 0 || u.goto !== null || u.activity !== 'none') select(null); else render();
  }

  // D1 (docs/DISTRICTS.md): placing a district. Choosing one in the city screen lights up every
  // valid tile with its adjacency (the best in gold); a tap on one places it. Escape cancels.
  let placing = null;
  function startPlacement(item, type) {
    const c = theCity();
    if (!c) return;
    const world = knownWorld(v);
    const wonder = item.kind === 'wonder';
    const plannedTile = wonder ? plannedWonderTile(world, c.id, item.id) : (c.districts ?? []).find((d) => d.id === item.id && !d.built)?.tile ?? null;
    if (plannedTile !== null && plannedTile !== undefined) { cityCmd({ type, item: { kind: item.kind, id: item.id, tile: plannedTile } }); return; }
    const tiles = wonder ? validWonderTiles(world, ruleset, c, item.id) : validDistrictTiles(world, ruleset, c, item.id);
    if (!tiles.length) { toast(tt(wonder ? 'wonder.noTile' : 'district.noTile')); return; }
    // D3: a wonder's tile gives no yields, so the numbers say what each tile would give up (least is best).
    // D6: every tile of the city's land within reach is shown; a refused one is greyed, and the
    // tooltip says why, or what gives a valid one its bonus.
    const info = new Map();
    const sites = tiles.map((t) => {
      if (wonder) {
        const lost = Object.values(tileYields(world, ruleset, t)).reduce((a, b) => a + b, 0);
        info.set(t, { ok: true, title: lost ? tt('wonder.tipLoses', { n: lost }) : tt('wonder.tipLosesNothing'), lines: [] });
        return { tile: t, sum: -lost, label: lost ? `-${lost}` : '0' };
      }
      const adj = districtAdjacency(world, ruleset, c, item.id, t);
      const sum = Object.values(adj.total).reduce((a, b) => a + b, 0);
      info.set(t, { ok: true, title: tt('district.tipValid', { total: adjacencyTotal(tt, adj.total) }), lines: adjacencyLines(ruleset, tt, adj.parts) });
      return { tile: t, sum, label: sum ? `+${sum}` : '0', sub: adjacencySummary(ruleset, tt, adj.parts) };
    });
    const radius = ruleset.tuning?.districts?.radius ?? 3;
    for (let t = 0; t < (world.owner?.length ?? 0); t += 1) {
      if (info.has(t) || world.owner[t] !== c.id || t === c.tile || tileDistance(world.map, c.tile, t) > radius) continue;
      const code = wonder ? wonderPlacementProblem(world, ruleset, c, item.id, t) : placementProblem(world, ruleset, c, item.id, t);
      info.set(t, { ok: false, title: tt('district.tipInvalid'), lines: [{ text: problemText(tt, code ?? 'other') }] });
      sites.push({ tile: t, invalid: true, sum: -Infinity, label: '' });
    }
    const top = Math.max(...sites.filter((x) => !x.invalid).map((x) => x.sum));
    for (const x of sites) x.best = !x.invalid && x.sum === top && (wonder || top > 0);
    placing = { city: c.id, id: item.id, kind: item.kind, type, tiles: new Set(tiles), info };
    mapView.setDistrictSites(sites);
    toast(tt(wonder ? 'wonder.choose' : 'district.choose', { district: itemName(item) }));
    render();
  }
  function endPlacement() {
    placing = null;
    mapView.setDistrictSites(null);
  }

  function cityCmd(cmd) {
    const c = theCity();
    if (!c) return null;
    const r = run({ ...cmd, faction: human, city: c.id });
    mapView.setCityOverlay(openCity, cityOverlay());
    render();
    return r;
  }

  function moveTo(target) {
    const u = selectedUnit();
    if (!u) return;
    const through = plan(u, target)?.fog === true;
    const r = run({ type: 'moveUnit', faction: human, unit: u.id, to: target, ...(through ? { throughFog: true } : {}) });
    mapView.setPath(null, null);
    pendingTarget = null;
    if (!r) return;
    const after = selectedUnit();
    if (!after || after.moves <= 0 || after.goto !== null) setTimeout(afterOrders, 0);
    else render();
  }

  function onCityTap(tile) {
    const c = theCity();
    const world = knownWorld(v);
    if (c.worked.includes(tile) || c.locks.includes(tile)) {
      cityCmd(c.locks.includes(tile) ? { type: 'unlockTile', tile } : { type: 'lockTile', tile });
      return true;
    }
    if (v.map.owner[tile] === c.id && tile !== c.tile) {
      cityCmd({ type: 'lockTile', tile });
      return true;
    }
    if (claimable(world, ruleset, c).includes(tile)) {
      if (pendingBuy === tile) {
        pendingBuy = null;
        cityCmd({ type: 'buyTile', tile });
      } else {
        pendingBuy = tile;
        toast(tt('city.buyTile', { price: tilePrice(world, ruleset, c, tile) }));
        mapView.setCityOverlay(openCity, cityOverlay());
      }
      return true;
    }
    return false;
  }

  /** A visible enemy unit or enemy city on a hex. */
  function enemyAt(tile) {
    if (tile < 0 || v.fog[tile] !== VISIBLE) return null;
    const city = v.cities.find((c) => c.tile === tile && c.faction !== human);
    const unit = v.units.find((x) => x.tile === tile && x.faction !== human);
    return city || unit ? { city, unit } : null;
  }

  function aimAt(tile) {
    const u = selectedUnit();
    const world = knownWorld(v);
    if (!u || combatKind(ruleset, u) === 'none' || !enemyAt(tile)) { aim = null; mapView.setTarget(null); return; }
    const there = v.units.find((x) => x.tile === tile && x.faction !== human) ?? v.cities.find((c) => c.tile === tile && c.faction !== human);
    if (there && there.faction !== 'raiders' && !atWar(world, human, there.faction)) {
      aim = { tile, spec: null, odds: null, peaceWith: there.faction };
      mapView.setTarget(tile);
      render();
      return;
    }
    const hasDefender = defenderAt(world, ruleset, human, tile) || v.cities.some((c) => c.tile === tile && atWar(world, human, c.faction));
    const spec = hasDefender ? buildSpec(world, ruleset, u, tile) : null;
    aim = { tile, spec, odds: spec ? estimateOdds(spec) : null };
    mapView.setTarget(tile);
    mapView.setPath(null, null);
    render();
  }

  /** Attack if possible; otherwise walk to the nearest hex it can attack from. */
  function attackAt(tile) {
    const u = selectedUnit();
    if (!u) return;
    const world = knownWorld(v);
    const seen = (i) => v.fog[i] === VISIBLE;
    const why = attackProblem(world, ruleset, u, tile, seen);
    if (!why) {
      const r = run({ type: 'attack', faction: human, unit: u.id, target: tile });
      aim = null;
      mapView.setTarget(null);
      if (r) setTimeout(afterOrders, 0);
      return;
    }
    if (why === 'atPeace') { aimAt(tile); return; }
    if (why === 'notAdjacent' || why === 'outOfRange') {
      const reach = combatKind(ruleset, u) === 'ranged' ? rangeOf(ruleset, u) : 1;
      let best = null;
      for (let i = 0; i < v.fog.length; i += 1) {
        if (v.fog[i] === UNEXPLORED || hexDist(i, tile) > reach || i === tile) continue;
        const p = plan(u, i);
        if (p && (!best || p.arrivesOnTurn < best.p.arrivesOnTurn || (p.arrivesOnTurn === best.p.arrivesOnTurn && p.tiles.length < best.p.tiles.length))) best = { i, p };
      }
      if (best) { moveTo(best.i); return; }
    }
    toast(refusal({ code: why, message: why }));
  }

  function hexDist(a, b) {
    const w = v.map.width;
    const ra = Math.floor(a / w); const rb = Math.floor(b / w);
    const qa = a - ra * w - Math.floor(ra / 2); const qb = b - rb * w - Math.floor(rb / 2);
    const dq = qa - qb; const dr = ra - rb;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  }

  function onTap(sx, sy, pointerType) {
    lastTouch = pointerType === 'touch' || pointerType === 'pen';
    hexLeave();
    const tile = mapView.tileAt(sx, sy);
    if (tile < 0) return;
    // K2: a star map order waiting for its hex (a landing, an orbital strike, a supply drop).
    if (spaceTarget) {
      const t = spaceTarget;
      setSpaceTarget(null);
      if (t.kind === 'sweep') { run({ type: 'reconSweep', faction: human, tile, world: t.world }); return; }
      const type = { land: 'landArmy', strike: 'orbitalStrike', drop: 'supplyDrop', warhead: 'launchWarhead' }[t.kind];
      run({ type, faction: human, fleet: t.fleet, tile, world: t.world, ...(t.kind === 'land' ? { group: t.group } : {}) });
      return;
    }
    if (shootingCity) {
      const c = shootingCity;
      shootingCity = null;
      mapView.setTarget(null);
      // D4: an Encampment's shot is { city, from }; the city's own is its id.
      run({ type: 'cityAttack', faction: human, city: c.city ?? c, target: tile, ...(c.from !== undefined ? { from: c.from } : {}) });
      return;
    }
    closeMapMenu();
    if (builderSites?.has(tile) && selectedUnit()) {
      const site = builderSites.get(tile);
      const r = run({ type: 'buildImprovement', faction: human, unit: selectedUnit().id, improvement: site.id, tile });
      if (r) afterOrders();
      return;
    }
    if (placing) {
      const p = placing;
      endPlacement();
      if (p.tiles.has(tile) && theCity()?.id === p.city) cityCmd({ type: p.type, item: { kind: p.kind ?? 'district', id: p.id, tile } });
      else render();
      return;
    }
    if (selectedUnit() && combatKind(ruleset, selectedUnit()) !== 'none' && enemyAt(tile)) {
      // Mouse: a left click picks the enemy and keeps its odds (and Declare war, at peace) in the
      // panel; a right click attacks. Touch: the first tap shows the odds, the second attacks.
      if (!lastTouch) { aimAt(tile); aimPinned = true; if (aim?.odds) toast(tt('odds.rightClick')); return; }
      if (aim?.tile !== tile) { aimAt(tile); toast(tt('odds.confirm')); return; }
      attackAt(tile);
      return;
    }
    const city = myCities().find((c) => c.tile === tile);
    const mine = myUnits().filter((u) => u.tile === tile);
    const u = selectedUnit();

    if (theCity()) {
      if (tile === theCity().tile) { select(null); return; }
      if (!mine.length && onCityTap(tile)) return;
    }
    if (city && !u && !mine.length) { openCityDrawer(city.id); return; }
    if (mine.length) {
      const slot = (x) => (isCivilian(x) ? 'civilian' : 'combat');
      const canShare = u && u.tile !== tile && mine.every((m) => slot(m) !== slot(u));
      if (!canShare) {
        // Tapping your units selects them; tapping again cycles through them, then opens the city if there is one.
        const k = u && u.tile === tile ? mine.findIndex((m) => m.id === u.id) : -1;
        if (city && k === mine.length - 1) { openCityDrawer(city.id); return; }
        select(mine[(k + 1) % mine.length].id);
        return;
      }
    }
    if (city && !u) { openCityDrawer(city.id); return; }
    if (!u) { if (theCity()) select(null); return; }
    // Mouse: a left click away from your units lets go of the selection (right click moves).
    if (!lastTouch) { if (city) { openCityDrawer(city.id); return; } select(null); return; }
    if (pendingTarget !== tile) {
      pendingTarget = tile;
      mapView.setHover(tile);
      mapView.setPath(u.tile, plan(u, tile));
      render();
      return;
    }
    moveTo(tile);
  }

  function onHover(sx, sy) {
    if (sx === null) hexLeave(); else hexHover(sx, sy, mapView.tileAt(sx, sy));
    const u = selectedUnit();
    if (sx === null) { mapView.setHover(null); if (!pendingTarget) mapView.setPath(null, null); return; }
    const tile = mapView.tileAt(sx, sy);
    // With nothing selected the hovered hex still gets its soft outline (G3).
    if (!u) { mapView.setHover(tile >= 0 && v.fog[tile] !== UNEXPLORED ? tile : null); return; }
    if (combatKind(ruleset, u) !== 'none' && enemyAt(tile)) {
      if (aim?.tile !== tile && !aimPinned) aimAt(tile);
      return;
    }
    if (aim && !aimPinned) { aim = null; mapView.setTarget(null); render(); }
    mapView.setHover(tile >= 0 ? tile : null);
    mapView.setPath(u.tile, tile >= 0 && tile !== u.tile ? plan(u, tile) : null);
  }

  /**
   * Right click on the map (graphics overhaul follow-up): the action. With one of your units
   * selected it moves there, or attacks an enemy you are at war with. On a rival's unit or city
   * it opens a small menu: talk to them in Diplomacy, propose a deal, or declare war. On your
   * own city it opens the city. The browser's own menu never appears over the map.
   */
  function onContext(sx, sy) {
    hexLeave();
    closeMapMenu();
    const tile = mapView.tileAt(sx, sy);
    if (tile < 0) return;
    const u = selectedUnit();
    const world = knownWorld(v);
    const theirs = (v.fog[tile] === VISIBLE ? v.units.find((x) => x.tile === tile && x.faction !== human) : null) ?? v.cities.find((c) => c.tile === tile && c.faction !== human);
    const f = theirs?.faction ?? null;
    const hostile = f === 'raiders' || (f && atWar(world, human, f));
    if (u && combatKind(ruleset, u) !== 'none' && enemyAt(tile) && hostile) { aimPinned = false; attackAt(tile); return; }
    // December 2026: a clan's camp you have found: bribe, hire or incite.
    const clan = (v.clans ?? []).find((c) => c.tile === tile);
    if (clan && ruleset.tuning?.raiders?.clans && v.setup?.raiders !== 'off') { openClanMenu(sx, sy, clan); return; }
    if (f && f !== 'raiders') { openMapMenu(sx, sy, tile, f); return; }
    if (u) { moveTo(tile); return; }
    const mine = myCities().find((c) => c.tile === tile);
    if (mine) openCityDrawer(mine.id);
  }

  // The right-click menu for a rival: one small walnut card at the pointer.
  let mapMenu = null;
  function closeMapMenu() { mapMenu?.remove(); mapMenu = null; }
  function openClanMenu(sx, sy, clan) {
    const prices = clanPrices(knownWorld(v), ruleset);
    const gold = v.stocks?.gold ?? 0;
    const names = ruleset.tuning.raiders.clans.names ?? [];
    const name = names.length ? names[clan.name % names.length] : tt('clan.name');
    const item = (action, label, fn, cls = '', disabled = false) => el(doc, 'button', { type: 'button', class: `map-menu-item${cls}`, dataset: { mapAction: action }, disabled, onclick: () => { closeMapMenu(); fn(); } }, label);
    const rivals = v.factions.filter((f) => f.id !== human && f.alive && !f.minor && v.opinions?.[f.id]);
    const act = (cmd, msg) => { if (run({ ...cmd, faction: human, tile: clan.tile })) toast(msg); };
    mapMenu = el(doc, 'div', { class: 'map-menu hud-panel', role: 'menu', dataset: { field: 'clan-menu' } },
      el(doc, 'p', { class: 'map-menu-title' }, tt('clan.title', { name })),
      el(doc, 'p', { class: 'small muted' }, clan.bribedUntil && clan.bribedUntil > v.turn ? tt('clan.bribed', { n: clan.bribedUntil - v.turn }) : tt('clan.how')),
      item('bribe', tt('clan.bribe', { gold: prices.bribe }), () => act({ type: 'bribeClan' }, tt('clan.bribedToast', { name })), '', gold < prices.bribe),
      item('hire', tt('clan.hire', { gold: prices.hire }), () => act({ type: 'hireFromClan' }, tt('clan.hiredToast', { name })), '', gold < prices.hire),
      ...rivals.map((f) => item(`incite-${f.id}`, tt('clan.incite', { faction: civName(f.id), gold: prices.incite }), () => act({ type: 'inciteClan', target: f.id }, tt('clan.incitedToast', { name, faction: civName(f.id) })), ' danger', gold < prices.incite)),
      item('cancel', tt('mapMenu.cancel'), () => {}));
    root.append(mapMenu);
    const host = $('#game-map').getBoundingClientRect();
    mapMenu.style.left = `${Math.round(Math.min(host.left + sx + 6, host.right - mapMenu.offsetWidth - 8))}px`;
    mapMenu.style.top = `${Math.round(Math.min(host.top + sy + 6, host.bottom - mapMenu.offsetHeight - 8))}px`;
    mapMenu.querySelector('button')?.focus({ preventScroll: true });
  }

  function openMapMenu(sx, sy, tile, f) {
    const world = knownWorld(v);
    const met = (v.factions ?? []).some((x) => x.id === f) && Boolean(v.opinions?.[f]);
    const war = atWar(world, human, f);
    const u = selectedUnit();
    const item = (action, label, fn, cls = '') => el(doc, 'button', { type: 'button', class: `map-menu-item${cls}`, dataset: { mapAction: action }, onclick: () => { closeMapMenu(); fn(); } }, label);
    mapMenu = el(doc, 'div', { class: 'map-menu hud-panel', role: 'menu', dataset: { field: 'map-menu' } },
      el(doc, 'p', { class: 'map-menu-title' }, civName(f)),
      met ? item('diplomacy', tt('mapMenu.diplomacy', { faction: civName(f) }), () => openDiplomacy(f)) : el(doc, 'p', { class: 'small muted' }, tt('mapMenu.notMet')),
      met && !war ? item('deal', tt('mapMenu.deal'), () => { dipUi.selected = f; dipUi.deal = { give: [], get: [] }; openDiplomacy(f); }) : null,
      met && !war ? item('declare-war', (v.casusBelli?.[f] ?? []).length ? tt('game.declareWarCb', { faction: civName(f), reason: tt(`cb.name.${v.casusBelli[f][0].id}`) }) : tt('game.declareWarUnprovoked', { faction: civName(f) }), () => {
        if (run({ type: 'declareWar', faction: human, target: f })) { toast(tt('mapMenu.warDeclared', { faction: civName(f) })); if (u && enemyAt(tile)) aimAt(tile); }
      }, ' danger') : null,
      war && u && combatKind(ruleset, u) !== 'none' && enemyAt(tile) ? item('attack', tt('mapMenu.attack'), () => attackAt(tile), ' danger') : null,
      u && !enemyAt(tile) ? item('move', tt('mapMenu.move'), () => moveTo(tile)) : null,
      item('cancel', tt('mapMenu.cancel'), () => {}));
    root.append(mapMenu);
    const host = $('#game-map').getBoundingClientRect();
    const w = mapMenu.offsetWidth;
    const h = mapMenu.offsetHeight;
    mapMenu.style.left = `${Math.round(Math.min(host.left + sx + 6, host.right - w - 8))}px`;
    mapMenu.style.top = `${Math.round(Math.min(host.top + sy + 6, host.bottom - h - 8))}px`;
    mapMenu.querySelector('button')?.focus({ preventScroll: true });
  }

  attachMapInput(mapView, {
    onTap,
    onHover,
    onContext,
    keyPan: (e) => !(e.key.toLowerCase() === 's' && selectedUnit()),
    keyTarget: root,
  });

  // ---- Rendering the panels ----

  const world0 = () => knownWorld(v);

  // The religion lens: pips under each city in the colours of its followers.
  let religionLens = false;

  // ---------- Battles you fight yourself (phase 18) ----------
  let battleScreen = null;   // { host element, mounted module screen, battleId }

  /**
   * Your whole empire's yields across every world (K1b): { total: { food (surplus), production,
   * gold, science, culture, faith }, netGold }. In a one-world game, the world on screen.
   */
  let empireCache = null;
  function empireTotals() {
    if (empireCache) return empireCache;
    const views = state.worlds ? state.worldOrder.map((w) => (w === viewWorld ? v : view(state, human, ruleset, { world: w }))) : [v];
    const total = { gold: 0, science: 0, culture: 0, faith: 0, production: 0, food: 0 };
    let upkeep = 0;
    for (const wv of views) {
      const kw = knownWorld(wv);
      for (const c of wv.cities.filter((x) => x.faction === human)) {
        const r = cityYields(kw, ruleset, c);
        for (const k of ['gold', 'science', 'culture', 'faith', 'production']) total[k] += r.total[k];
        total.food += r.surplus;
      }
      upkeep += upkeepOf(kw, ruleset, human).total;
    }
    empireCache = { total, netGold: total.gold - upkeep };
    return empireCache;
  }

  /** Show another world (K1b): the map, minimap and panels change to it; nothing in the game changes. */
  function switchWorld(id) {
    if (!state.worlds || id === viewWorld || !state.worldOrder.includes(id)) return;
    select(null);
    const leaving = viewWorld;
    viewWorld = id;
    v = look();
    const mine = v.cities.find((c) => c.faction === human && c.capital) ?? v.cities.find((c) => c.faction === human) ?? v.units.find((u) => u.faction === human);
    mapView.changeMap({ key: id, leaving, map: v.map, fog: v.fog, units: v.units, cities: v.cities, camps: v.camps, centre: mine?.tile ?? null });
    refresh();
  }
  const worldName = (id) => ruleset.text[ruleset.worlds?.[id]?.nameKey] ?? id;

  /** The world switcher in the top bar (only in a game with several worlds). */
  function renderWorlds() {
    const host = $('[data-field="worlds"]');
    if (!host) return;
    host.hidden = !state.worlds;
    if (!state.worlds) return;
    // K8: with many worlds (the star map), one compact picker that never crowds the bar: your
    // worlds first (with your bases and troops there), then the rest.
    if (state.worldOrder.length > 3 && v.space) {
      const info = new Map(v.space.worlds.map((w) => [w.id, w]));
      const option = (id) => {
        const w = info.get(id);
        const label = w && (w.myBases || w.myArmies) ? tt('world.option', { world: worldName(id), bases: w.myBases, troops: w.myArmies }) : worldName(id);
        return el(doc, 'option', { value: id, selected: id === viewWorld }, label);
      };
      const yours = state.worldOrder.filter((id) => info.get(id)?.myBases || info.get(id)?.myArmies);
      const rest = state.worldOrder.filter((id) => !yours.includes(id));
      const pick = el(doc, 'select', { class: 'world-select', name: 'world', 'aria-label': tt('world.pick'), title: tt('world.pick'), onchange: (e) => switchWorld(e.target.value) },
        el(doc, 'optgroup', { label: tt('world.yours') }, ...yours.map(option)),
        el(doc, 'optgroup', { label: tt('world.others') }, ...rest.map(option)));
      host.replaceChildren(pick);
      return;
    }
    const shown = state.worldOrder;
    host.replaceChildren(...shown.map((id) => el(doc, 'button', {
      type: 'button', class: 'world-btn', dataset: { world: id }, 'aria-pressed': String(id === viewWorld),
      title: tt('game.worldShow', { world: worldName(id) }), onclick: () => switchWorld(id),
    }, worldName(id))));
  }

  // D2: a selected builder shows every water tile next to it that it could improve, with a
  // letter for the improvement; a tap on one builds it there.
  let builderSites = null;
  function updateBuilderSites() {
    if (placing) return;
    const u = selectedUnit();
    const worker = u && (ruleset.units[u.type]?.tags ?? []).includes('worker') && u.faction === human;
    builderSites = null;
    if (worker) {
      const world = knownWorld(v);
      const sites = new Map();
      for (const [id, imp] of Object.entries(ruleset.improvements ?? {})) {
        if (!imp.water) continue;
        for (const t of builderTargets(world, ruleset, id, u.tile)) {
          if (sites.has(t) || improvementProblem(world, ruleset, human, id, t)) continue;
          sites.set(t, { tile: t, id, label: (ruleset.text[imp.nameKey] ?? id).charAt(0), best: true });
        }
      }
      if (sites.size) builderSites = sites;
    }
    mapView.setDistrictSites(builderSites ? [...builderSites.values()] : null);
  }

  function render() {
    empireCache = null;
    updateBuilderSites();
    renderBar();
    renderWorlds();
    renderAdvice();
    renderAttention();
    const c = theCity();
    const u = selectedUnit();
    root.querySelector('.unit-panel').classList.toggle('city-open', Boolean(c));
    root.classList.toggle('city-open', Boolean(c));
    if (c) renderCityDrawer(c);
    else if (u) renderUnitCard(u);
    else {
      $('[data-field="unit-card"]').replaceChildren(el(doc, 'p', { class: 'muted' }, tt('game.noUnit')));
      $('[data-field="actions"]').replaceChildren();
      $('[data-field="hint"]').textContent = tt('game.hint.select');
    }
    const elsewhere = noProduction().length || idle().length ? null : waitingWorld();
    $('[data-action="next"]').textContent = noProduction().length ? tt('game.nextChooseProduction')
      : idle().length ? tt('game.nextUnit', { n: idle().length }) : elsewhere ? tt('game.nextWorld', { world: worldName(elsewhere) }) : tt('game.nextTurn');
    updateInsets();
    maybeAutoEnd();
  }

  root.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea')) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const handled = {
      ' ': () => selectNextIdle(),
      Enter: () => { if (e.target.closest?.('button')) return false; if (e.shiftKey) endTurnNow(); else next(); },
      b: () => { const u = selectedUnit(); if (u && isFounder(u)) act('foundCity'); else return false; },
      r: () => openTrees('techs'),
      c: () => (ruleset.civics ? openTrees('civics') : false),
      e: () => (ruleset.governments ? openEmpire() : false),
      d: () => (ruleset.diplomacy ? openDiplomacy() : false),
      l: () => (ruleset.beliefs ? toggleLens() : false),
      j: () => openJournal(),
      v: () => openVictory(),
      y: () => toggleYields(),
      g: () => toggleGrid(),
      // D6: the Districts and Appeal lenses.
      x: () => (Object.keys(ruleset.districts ?? {}).length ? setLens('districts') : false),
      a: () => (ruleset.tuning?.appeal ? setLens('appeal') : false),
      m: () => (v.space ? (starMap.isOpen() ? starMap.close() : starMap.open()) : false),
      w: () => {
        if (!state.worlds) return false;
        const order = state.worldOrder;
        switchWorld(order[(order.indexOf(viewWorld) + (e.shiftKey ? order.length - 1 : 1)) % order.length]);
      },
      '?': () => openHelp(),
      // Previous and next city while a city is open (graphics overhaul G8).
      '[': () => (theCity() ? root.querySelector('[data-action="city-prev"]')?.click() : false),
      ']': () => (theCity() ? root.querySelector('[data-action="city-next"]')?.click() : false),
      f: () => act('fortify'),
      s: () => (selectedUnit() ? act('skip') : false),
      z: () => act('sleep'),
      Delete: () => act('disband'),
      // Escape closes whatever is open, the top-most first: a sheet, the faction card, then the selection.
      Escape: () => {
        hideTooltip();
        if (spaceTarget) { setSpaceTarget(null); return true; }
        if (placing) { endPlacement(); render(); return true; }
        if (mapMenu) { closeMapMenu(); return true; }
        if (!panel.hidden) { panel.hidden = true; return true; }
        if (!overlay.hidden) { overlay.hidden = true; return true; }
        if (selected || openCity) select(null); else return false;
      },
    }[key];
    if (handled && handled() !== false) e.preventDefault();
  });
  // Escape also works while a sheet or the faction card has the focus (they sit outside the game screen).
  const onDocKey = (e) => {
    if (e.key !== 'Escape' || root.hidden || root.contains(e.target)) return;
    if (e.target.closest?.('.battle-screen')) return;
    if (!panel.hidden) panel.hidden = true;
    else if (!overlay.hidden) overlay.hidden = true;
    else return;
    hideTooltip();
    e.preventDefault();
    $('#game-map').focus({ preventScroll: true });
  };
  doc.addEventListener('keydown', onDocKey);
  // Right click is the game's own (moves, attacks, the rival menu): the browser's menu stays away
  // from the game screen, except in text boxes.
  root.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); });
  // A click anywhere else closes the rival menu.
  doc.addEventListener('pointerdown', (e) => { if (mapMenu && !mapMenu.contains(e.target)) closeMapMenu(); }, true);
  $('[data-action="next"]').onclick = next;
  const panel = doc.querySelector('[data-field="panel"]');
  let lastTree = 'techs';
  const dipUi = { selected: null, deal: null };
  let pickSlot = null;
  let empireTab = 'government';
  let foundForm = {};
  // Phone layout (phase 21): the attention drawer and the bottom sheet's handle.
  function setDrawer(open) {
    root.classList.toggle('drawer-open', open);
    $('[data-action="attention-toggle"]').setAttribute('aria-expanded', String(open));
    $('[data-field="drawer-backdrop"]').hidden = !open;
    if (open) root.querySelector('.attention .attention-item')?.focus({ preventScroll: true });
  }
  function setSheet(open) {
    root.classList.toggle('sheet-min', !open);
    $('[data-action="sheet-toggle"]').setAttribute('aria-expanded', String(open));
  }
  $('[data-action="attention-toggle"]').onclick = () => setDrawer(!root.classList.contains('drawer-open'));
  $('[data-field="drawer-backdrop"]').onclick = () => setDrawer(false);
  $('[data-action="sheet-toggle"]').onclick = () => setSheet(root.classList.contains('sheet-min'));
  $('[data-action="journal"]').onclick = openJournal;
  $('[data-action="empire"]').onclick = () => openEmpire('government');
  $('[data-action="diplomacy"]').onclick = () => openDiplomacy();
  $('[data-action="victory"]').onclick = openVictory;
  $('[data-action="game-menu"]').onclick = openMenu;
  // Your faction's card, from the chip in the top bar.
  const overlay = doc.querySelector('[data-field="overlay"]');
  $('[data-action="faction"]').onclick = () => {
    const civ = v.factions.find((f) => f.id === human)?.civ;
    if (!civ) return;
    // K8: in a side war the chip opens the briefing (your side, allies, enemies, bases, how to win).
    overlay.querySelector('[data-field="overlay-body"]').replaceChildren(briefingCard(g) ?? factionCard(doc, ruleset, text, civ));
    overlay.classList.toggle('wide', Boolean(v.war));
    overlay.hidden = false;
    overlay.querySelector('.overlay-card').scrollTop = 0;
    overlay.querySelector('[data-action="close-overlay"]').focus({ preventScroll: true });
  };
  overlay.querySelector('[data-action="close-overlay"]').onclick = () => { overlay.hidden = true; };
  const showClose = $('[data-action="faction"]').onclick;
  $('[data-action="faction"]').onclick = () => { overlay.querySelector('[data-action="close-overlay"]').hidden = false; showClose(); };

  // The computer seats before you in the first round play now (a loaded game is already at your turn).
  applySettings();
  refresh();
  const firstUnit = myUnits()[0];
  if (firstUnit) mapView.centreOnTile(firstUnit.tile);
  // The computer seats before you in the first round play now (a loaded game is already at your turn).
  const opening = !resume && currentFactionId(state) !== human ? playComputerSeats() : Promise.resolve([]);
  opening.then((events) => {
    $('[data-action="next"]').disabled = false;
    refresh();
    // K8: a new side war opens with the briefing (the faction chip shows it again).
    if (!resume && v.war && !doc.defaultView?.location?.search?.includes('nobrief')) $('[data-action="faction"]').click();
    recordScores();
    showEvents(events, { rival: true });
    selectNextIdle();
    checkEnd();
    doc.defaultView.__atlasGame = api;
  });
  return { applySettings, destroy: () => { mapView.destroy(); worker?.terminate(); doc.removeEventListener('keydown', onDocKey); hideTooltip(); }, get state() { return state; }, snapshot };
}
