// The full-screen sheets: trees, diplomacy, Empire, journal, victory, the game menu and the end screen.
// Split out of src/ui/game.js (graphics overhaul G1) with no change in behaviour:
// everything the game screen shares comes in through `g` (see game.js).

import { renderTrees } from '../trees.js';
import { renderEmpire } from '../empire.js';
import { renderDiplomacy } from '../diplomacy.js';
import { renderReligionTab } from '../religionTab.js';
import { renderTradeTab } from '../tradeTab.js';
import { renderSpiesTab } from '../spiesTab.js';
import { renderCityTable } from '../cityTable.js';
import { renderJournal } from '../journal.js';
import { renderVictory, renderEnd } from '../victoryPanel.js';
import { renderGameMenu, codeBox } from '../gameMenu.js';
import { el, knownWorld, yearText } from '../hud/shared.js';
import { icon } from '../hud/icons.js';
import { leaderLine, leaderOf } from '../leaderVoice.js';
import { yearNow, eraOf } from '../../sim/index.js';
import { governorsTab, greatPeopleTab, agesTab, congressTab, resourcesTab } from '../depthTabs.js';

export function createOverlays(g) {
  function openTrees(tree = g.lastTree) {
    g.lastTree = tree === 'civics' && g.ruleset.civics ? 'civics' : 'techs';
    const rate = g.myCities().reduce((n, c) => n + g.yieldsOf(c).total[g.lastTree === 'civics' ? 'culture' : 'science'], 0);
    const civ = g.lastTree === 'civics' ? { tree: 'civics' } : {};
    renderTrees(g.doc, g.panel.querySelector('[data-field="panel-body"]'), {
      world: knownWorld(g.v), view: g.v, ruleset: g.ruleset, text: g.text, tree: g.lastTree, rate,
      onResearch: (id) => { g.run({ type: 'setResearch', faction: g.human, item: id, ...civ }); openTrees(g.lastTree); },
      onQueue: (id) => { g.run({ type: 'queueResearch', faction: g.human, item: id, ...civ }); openTrees(g.lastTree); },
      onTab: (t2) => openTrees(t2),
      onClose: () => { g.panel.hidden = true; },
    });
    g.panel.hidden = false;
  }

  function openDiplomacy(select = g.dipUi.selected) {
    g.dipUi.selected = select ?? Object.keys(g.v.opinions ?? {})[0] ?? null;
    const civOf = (id) => g.v.factions.find((f) => f.id === id)?.civ;
    renderDiplomacy(g.doc, g.panel.querySelector('[data-field="panel-body"]'), {
      world: knownWorld(g.v), view: g.v, ruleset: g.ruleset, text: g.text, ui: g.dipUi, name: g.civName,
      leaderName: (id) => g.ruleset.text[g.ruleset.leaders?.[g.ruleset.factions?.[civOf(id)]?.leaders?.[0]]?.nameKey] ?? '',
      // Graphics overhaul G4: the leader's portrait, if the skin has one.
      // December 2026: city-states have portraits too (Sprite Forge figures of their region).
      portrait: (id) => { const f = g.v.factions.find((x) => x.id === id); return (f?.minor ? g.sheets[`minor.${f.minor}`]?.src : g.sheets[`leader.${g.ruleset.factions?.[civOf(id)]?.leaders?.[0]}`]?.src) ?? null; },
      act: {
        select: (id) => { g.dipUi.selected = id; g.dipUi.deal = null; g.dipUi.note = null; g.dipUi.reply = null; openDiplomacy(id); },
        editDeal: (deal) => { g.dipUi.deal = deal; if (!deal) g.dipUi.note = null; openDiplomacy(); },
        // A computer leader answers at once (December 2026): their reply shows in their own words.
        propose: (target, give, get) => {
          const r = g.run({ type: 'proposeDeal', faction: g.human, target, give, get });
          g.dipUi.note = null;
          if (r) {
            const leader = leaderOf(g.ruleset, g.v, target);
            const say = (moment) => leaderLine(g.ruleset, g.text, leader, moment, { civ: g.civName(g.human) });
            const yes = r.events.some((e) => e.type === 'dealAccepted' && e.target === g.human);
            const no = r.events.some((e) => e.type === 'dealRefused' && e.target === g.human);
            const counter = r.events.some((e) => e.type === 'dealProposed' && e.kind === 'counter' && e.target === g.human);
            const friendship = give.some((x) => x.type === 'friendship');
            const alliance = give.some((x) => x.type === 'alliance');
            if (yes) g.dipUi.reply = { faction: target, text: say(alliance ? 'alliance' : friendship ? 'friendship' : 'accepted') };
            else if (counter) g.dipUi.reply = { faction: target, text: say('counter') };
            else if (no) g.dipUi.reply = { faction: target, text: say('refused') };
            else g.toast(g.tt('dip.sent', { faction: g.civName(target) }));
            g.dipUi.deal = null;
          }
          openDiplomacy();
        },
        answer: (deal, accept) => { g.run({ type: 'answerDeal', faction: g.human, deal, accept }); openDiplomacy(); },
        denounce: (target) => { g.run({ type: 'denounce', faction: g.human, target }); openDiplomacy(); },
        delegation: (target) => { g.run({ type: 'sendDelegation', faction: g.human, target }); openDiplomacy(); },
        embassy: (target) => { g.run({ type: 'openEmbassy', faction: g.human, target }); openDiplomacy(); },
        declareWar: (target) => { g.run({ type: 'declareWar', faction: g.human, target }); openDiplomacy(); },
        // H3: a gift of gold to a minor power.
        gift: (minor, gold) => { if (g.run({ type: 'giftMinor', faction: g.human, minor, gold })) g.toast(g.tt('dip.minor.gifted', { gold, minor: g.civName(minor) })); openDiplomacy(); },
        // Envoys (docs/DEPTH.md 5).
        envoy: (minor) => { if (g.run({ type: 'sendEnvoy', faction: g.human, minor })) g.toast(g.tt('dip.minor.envoySent', { minor: g.civName(minor) })); openDiplomacy(); },
        close: () => { g.dipUi.deal = null; g.panel.hidden = true; },
      },
    });
    g.panel.hidden = false;
  }

  function openEmpire(tab = g.empireTab) {
    g.empireTab = tab;
    const world = knownWorld(g.v);
    renderEmpire(g.doc, g.panel.querySelector('[data-field="panel-body"]'), {
      world, view: g.v, ruleset: g.ruleset, text: g.text, pick: g.pickSlot, tab,
      onTab: (t2) => { g.pickSlot = null; openEmpire(t2); },
      citiesTab: () => renderCityTable(g.doc, { world, view: g.v, ruleset: g.ruleset, text: g.text, itemName: g.itemName,
        onOpen: (id) => { g.panel.hidden = true; g.openCityDrawer(id, { centre: true }); }, onSort: () => openEmpire('cities') }),
      tradeTab: g.ruleset.trade ? () => renderTradeTab(g.doc, { world, view: g.v, ruleset: g.ruleset, text: g.text, name: g.civName }) : null,
      spiesTab: g.ruleset.espionage ? () => renderSpiesTab(g.doc, {
        world, view: g.v, ruleset: g.ruleset, text: g.text, name: g.civName,
        act: {
          assignUnit: (unit, city) => { g.run({ type: 'assignSpy', faction: g.human, unit, city }); openEmpire('spies'); },
          move: (spy, city) => { g.run({ type: 'assignSpy', faction: g.human, spy, city }); openEmpire('spies'); },
          mission: (spy, mission) => { g.run({ type: 'startMission', faction: g.human, spy, mission }); openEmpire('spies'); },
        },
      }) : null,
      religionTab: g.ruleset.beliefs ? () => renderReligionTab(g.doc, {
        world, view: g.v, ruleset: g.ruleset, text: g.text, name: g.civName, form: g.foundForm,
        act: {
          pantheon: (belief) => { g.run({ type: 'choosePantheon', faction: g.human, belief }); openEmpire('religion'); },
          form: (f) => { g.foundForm = f; openEmpire('religion'); },
          found: (f) => { if (g.run({ type: 'foundReligion', faction: g.human, ...f })) g.foundForm = {}; openEmpire('religion'); },
        },
      }) : null,
      extraTabs: depthTabs(world),
      onGovernment: (id) => { g.pickSlot = null; g.run({ type: 'setGovernment', faction: g.human, government: id }); openEmpire(); },
      onPolicy: (kind, index, policy) => { g.pickSlot = null; g.run({ type: 'setPolicy', faction: g.human, slot: kind, index, policy }); openEmpire(); },
      onPick: (slot) => { g.pickSlot = slot; openEmpire(); },
      onClose: () => { g.pickSlot = null; g.panel.hidden = true; },
    });
    g.panel.hidden = false;
  }

  /** The depth pass's Empire tabs (docs/DEPTH.md), those these rules use. */
  function depthTabs(world) {
    const ctx = { doc: g.doc, world, state: g.state, view: g.v, ruleset: g.ruleset, text: g.text, human: g.human, name: g.civName };
    const again = (tab) => () => openEmpire(tab);
    const tabs = [];
    if (Object.keys(g.ruleset.governors ?? {}).length) {
      tabs.push({ id: 'governors', label: g.tt('empire.tab.governors'), render: () => governorsTab({ ...ctx, act: {
        appoint: (governor) => { g.run({ type: 'appointGovernor', faction: g.human, governor }); again('governors')(); },
        promote: (governor, promotion) => { g.run({ type: 'promoteGovernor', faction: g.human, governor, promotion }); again('governors')(); },
        assign: (governor, city) => { g.run({ type: 'assignGovernor', faction: g.human, governor, city }); again('governors')(); },
      } }) });
    }
    if (Object.keys(g.ruleset.greatPeople ?? {}).length) {
      tabs.push({ id: 'greatPeople', label: g.tt('empire.tab.greatPeople'), render: () => greatPeopleTab({ ...ctx, act: {
        patron: (kind, w) => { g.run({ type: 'patronGreatPerson', faction: g.human, kind, with: w }); again('greatPeople')(); },
      } }) });
    }
    if (g.ruleset.tuning?.ages) {
      tabs.push({ id: 'ages', label: g.tt('empire.tab.ages'), render: () => agesTab({ ...ctx, act: {
        dedicate: (dedication) => { g.run({ type: 'chooseDedication', faction: g.human, dedication }); again('ages')(); },
      } }) });
    }
    if (Object.keys(g.ruleset.resolutions ?? {}).length && g.ruleset.tuning?.congress?.every) {
      g.congressUi ??= {};
      tabs.push({ id: 'congress', label: g.tt('empire.tab.congress'), render: () => congressTab({ ...ctx, ui: g.congressUi, act: {
        refresh: again('congress'),
        vote: (resolution, option, votes, target) => { g.run({ type: 'castVotes', faction: g.human, resolution, option, votes, ...(target ? { target } : {}) }); again('congress')(); },
      } }) });
    }
    if (g.ruleset.tuning?.stockpiles?.on) tabs.push({ id: 'resources', label: g.tt('empire.tab.resources'), render: () => resourcesTab(ctx) });
    return tabs;
  }

  function openJournal() {
    renderJournal(g.doc, g.panel.querySelector('[data-field="panel-body"]'), {
      ais: Object.fromEntries(Object.entries(g.journals).map(([id, journal]) => [id, { memory: { journal } }])), factions: g.v.factions, ruleset: g.ruleset, text: g.text, factionName: (id) => (id === 'raiders' ? g.raidersName() : g.civName(id)), onClose: () => { g.panel.hidden = true; },
    });
    g.panel.hidden = false;
  }

  const nameOf = (id) => (id === g.human ? g.tt('victory.you', { faction: g.civName(id) }) : g.civName(id));

  function openVictory() {
    renderVictory(g.doc, g.panel.querySelector('[data-field="panel-body"]'), { state: g.state, ruleset: g.ruleset, text: g.text, human: g.human, name: nameOf, colours: g.colours, history: g.scoreHistory, onClose: () => { g.panel.hidden = true; } });
    g.panel.hidden = false;
  }

  async function exportInto(out) {
    if (!g.hooks.exportCode) return;
    out.replaceChildren(el(g.doc, 'p', { class: 'small muted' }, g.tt('menu.working')));
    const code = await g.hooks.exportCode(g.snapshot(), g.saveLabel());
    out.replaceChildren(codeBox(g.doc, g.text, code, `atlas-turn-${g.state.turn}.txt`));
  }

  function openMenu() {
    const y = yearNow(g.state, g.ruleset);
    const era = g.ruleset.text[g.ruleset.eras?.[eraOf(g.state, g.ruleset, g.human)]?.nameKey] ?? '';
    const diff = g.ruleset.difficulty?.[g.state.setup?.difficulty];
    const summary = [
      { label: g.tt('menu.sumCiv'), value: nameOf(g.human) },
      { label: g.tt('menu.sumDate'), value: y === null ? g.tt('game.turn', { n: g.state.turn }) : g.tt('game.turnDate', { date: yearText(g.tt, g.ruleset, y), n: g.state.turn }) },
      era ? { label: g.tt('menu.sumEra'), value: era } : null,
      diff ? { label: g.tt('menu.sumDifficulty'), value: g.ruleset.text[diff.nameKey] ?? diff.id } : null,
    ].filter(Boolean);
    const close = (fn) => () => { g.panel.hidden = true; fn(); };
    const screens = [
      { id: 'techs', icon: 'techs', label: g.tt('menu.toTechs'), key: 'R', open: close(() => openTrees('techs')) },
      g.ruleset.civics ? { id: 'civics', icon: 'civics', label: g.tt('menu.toCivics'), key: 'C', open: close(() => openTrees('civics')) } : null,
      { id: 'empire', icon: 'empire', label: g.tt('menu.toEmpire'), open: close(() => openEmpire()) },
      { id: 'diplomacy', icon: 'diplomacy', label: g.tt('menu.toDiplomacy'), open: close(() => openDiplomacy()) },
      { id: 'victory', icon: 'victory', label: g.tt('menu.toVictory'), key: 'V', open: close(() => openVictory()) },
      { id: 'journal', icon: 'journal', label: g.tt('menu.toJournal'), open: close(() => openJournal()) },
    ].filter(Boolean);
    renderGameMenu(g.doc, g.panel.querySelector('[data-field="panel-body"]'), {
      text: g.text, label: g.saveLabel(), summary, screens, icon,
      onSave: async (label, out) => {
        out.replaceChildren(el(g.doc, 'p', { class: 'small muted' }, g.tt('menu.working')));
        const r = await g.hooks.saveSlot?.(g.snapshot(), label);
        if (r?.ok) out.replaceChildren(el(g.doc, 'p', { class: 'ok', dataset: { field: 'saved' } }, g.tt('menu.saved', { label })));
        else {
          out.replaceChildren(el(g.doc, 'p', { class: 'warn' }, r?.message ?? g.tt('menu.saveFailed')));
          await exportInto(out.appendChild(el(g.doc, 'div')));
        }
      },
      onExport: (out) => exportInto(out),
      onLoad: () => { g.panel.hidden = true; g.hooks.openLoad?.(); },
      onSettings: () => { g.panel.hidden = true; g.hooks.openSettings?.(); },
      onHelp: () => g.openHelp(),
      onTitle: () => { g.panel.hidden = true; g.hooks.quit?.(); },
      onClose: () => { g.panel.hidden = true; },
    });
    g.panel.hidden = false;
  }

  function showEnd() {
    renderEnd(g.doc, g.panel.querySelector('[data-field="panel-body"]'), {
      state: g.state, ruleset: g.ruleset, text: g.text, human: g.human, name: nameOf,
      onExport: () => exportInto(g.panel.querySelector('[data-field="end-code"]')),
      onNew: () => { g.panel.hidden = true; g.hooks.newGame?.(); },
      onTitle: () => { g.panel.hidden = true; g.hooks.quit?.(); },
      onClose: () => { g.panel.hidden = true; },
    });
    g.panel.hidden = false;
    g.hooks.ended?.();
  }

  return { openTrees, openDiplomacy, openEmpire, openJournal, nameOf, openVictory, exportInto, openMenu, showEnd };
}
