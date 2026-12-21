// view(state, factionId): the game as one faction is allowed to know it.
//
// The player's screen and the AI both read this, never the raw state, so
// nobody can see through the fog (section 9.5). Unexplored tiles come back
// as -1 in every map array; other factions' units appear only on tiles the
// faction can see right now, with only what can be seen from outside.

import { VISIBLE, UNEXPLORED } from './visibility.js';
import { opinionOf, keptCopies, receivedResources, ownsResource, casusBelli, fearOf } from './diplomacy.js';
import { accessLevel, gossipFor } from './access.js';
import { envoyRate, envoyCost } from './minors.js';
import { sumHook } from './effects/index.js';
import { multiWorld, lookAt, activeWorld } from './worlds.js';
import { spaceView, warheadsOf } from './space.js';
import { hiddenFrom, suppliedTiles } from './war.js';
import { sideOf } from './frontline.js';
import { proposalOf } from './sides.js';
import { sweepRadius, sweptThisTurn } from './raids.js';
import { hasResource } from './cities.js';
import { goalProgress } from './goals.js';

const HIDDEN = -1;

/**
 * opts.world: with several worlds (K1a), the world to look at (default: the active one).
 * The view then also says which world it shows and lists them all (world, worlds).
 */
export function view(state, factionId, ruleset = null, opts = {}) {
  const multi = multiWorld(state);
  if (multi && opts.world && opts.world !== activeWorld(state)) {
    if (!state.worldOrder.includes(opts.world)) throw new Error(`No world "${opts.world}"`);
    state = lookAt(state, opts.world);
  }
  const me = state.factions.find((f) => f.id === factionId);
  if (!me) throw new Error(`No faction "${factionId}"`);
  const out = {
    // H2: the historical theatre being played (public), so the era and dates read right.
    ...(state.theatre ? { theatre: state.theatre } : {}),
    turn: state.turn,
    // The calendar (docs/DEPTH.md 2) and a theatre's closed period are public.
    ...(state.calendar ? { calendar: { ...state.calendar } } : {}),
    ...(state.period ? { period: { ...state.period } } : {}),
    // Governors are your own; great person points your own, who recruited whom is public.
    ...(state.governors?.[factionId] ? { governors: JSON.parse(JSON.stringify(state.governors[factionId])) } : {}),
    // Ages (docs/DEPTH.md 6): your own record; everyone's current age is public.
    ...(state.ages?.[factionId] ? { age: JSON.parse(JSON.stringify(state.ages[factionId])) } : {}),
    ...(state.ages ? { ages: Object.fromEntries(Object.entries(state.ages).map(([f, a]) => [f, a.age])) } : {}),
    ...(state.emergencies?.length ? { emergencies: JSON.parse(JSON.stringify(state.emergencies.filter((e) => !e.over))) } : {}),
    ...(state.greatPeople ? { greatPeople: { points: { ...(state.greatPeople.points[factionId] ?? {}) }, recruited: JSON.parse(JSON.stringify(state.greatPeople.recruited)) } } : {}),
    me: factionId,
    current: state.seatOrder[state.seatIndex],
    seatOrder: state.seatOrder.slice(),
    // Everyone's government is public knowledge (as in the board game); cards and research are not.
    factions: state.factions.map((f) => ({ id: f.id, name: f.name, kind: f.kind, alive: f.alive, civ: f.civ ?? null, government: f.government?.id ?? null, ...(f.minor ? { minor: f.minor } : {}) })),
    cities: [],
    map: null,
    fog: null,
    units: [],
  };
  if (multi) { out.world = activeWorld(state); out.worlds = state.worldOrder.slice(); }
  // K5: the hexes this faction can supply here (null when supply does not apply), for its own planning.
  if (ruleset && state.frontline) { const sup = suppliedTiles(state, ruleset, factionId); if (sup) out.supply = [...sup].sort((a, b) => a - b); }
  // K2: the star map, as this faction may know it.
  if (state.space && ruleset) out.space = spaceView(state, ruleset, factionId, sideOf);
  // K11: warheads ready to launch (your own; nobody else knows).
  if (state.space && ruleset && state.projects?.[factionId]?.length) out.warheads = warheadsOf(state, ruleset, factionId).length;
  // K4b: both sides' war support is public; glory and the council only for your own side.
  if (state.warSupport && ruleset) {
    const side = sideOf(state, ruleset, factionId);
    const mates = state.factions.filter((f) => sideOf(state, ruleset, f.id) === side).map((f) => f.id);
    out.war = {
      side, support: { ...state.warSupport }, glory: Object.fromEntries(mates.map((id) => [id, state.glory?.[id] ?? 0])),
      council: state.council?.[side] ? { ...state.council[side] } : null, myProposal: state.council?.proposals?.[factionId] ?? null,
      nextCouncil: Math.ceil((state.turn + 1) / (ruleset.tuning?.warSupport?.councilEvery ?? 10)) * (ruleset.tuning?.warSupport?.councilEvery ?? 10),
      armsSales: state.arms?.sales ?? 0,
      // K7: what each ally will put to the next council (its own pick, else its ambition's world)
      // and whether that is its ambition, and the share of extra glory on the objective.
      proposals: Object.fromEntries(state.factions.filter((f) => mates.includes(f.id)).map((f) => {
        const world = state.council?.votes?.[f.id] ?? proposalOf(state, ruleset, f);
        const ambition = (ruleset.factions?.[f.civ]?.ambition ?? []).some((a) => a.world === world);
        return [f.id, { world, ambition, chosen: Boolean(state.council?.votes?.[f.id]) }];
      })),
      councilBonus: ruleset.tuning?.warSupport?.councilBonus ?? 20,
      // K5: the theatres you have handed to the computer, and the stance for each.
      delegation: { ...(state.delegation?.[factionId] ?? {}) },
      // K4: the recon sweep (its reach, and whether it is used this turn) and petrusite to pay for arms.
      sweep: sweepRadius(state, ruleset, factionId), swept: sweptThisTurn(state, factionId),
      petrusite: Boolean(ruleset.resources?.petrusite && state.map && hasResource(state, ruleset, factionId, 'petrusite')),
    };
  }
  if (!state.map) return out;
  const map = state.map;
  const fog = state.fog?.[factionId] ?? new Array(map.width * map.height).fill(UNEXPLORED);
  const mask = (arr, hidden = HIDDEN) => arr.map((v, i) => (fog[i] === UNEXPLORED ? hidden : v));
  out.fog = fog.slice();
  out.map = {
    width: map.width,
    height: map.height,
    size: map.size,
    type: map.type,
    terrainIds: map.terrainIds.slice(),
    featureIds: map.featureIds.slice(),
    resourceIds: map.resourceIds.slice(),
    terrain: mask(map.terrain),
    hills: mask(map.hills, 0),
    feature: mask(map.feature),
    // Strategic resources stay hidden until the tech that reveals them.
    resource: mask(map.resource).map((r) => {
      const res = r >= 0 && ruleset ? ruleset.resources[map.resourceIds[r]] : null;
      return res?.revealedBy && !(me.research?.known ?? []).includes(res.revealedBy) ? -1 : r;
    }),
    river: mask(map.river, 0),
    road: map.road ? mask(map.road, 0) : null,
    improvementIds: (map.improvementIds ?? []).slice(),
    // K3: enemy minefields stay hidden unless a comms relay of yours reveals them.
    improvement: map.improvement ? mask(map.improvement).map((v, i) => (v >= 0 && map.works?.[i] && hiddenFrom(state, ruleset ?? {}, factionId, i) ? -1 : v)) : null,
    works: map.works ? Object.fromEntries(Object.entries(map.works).filter(([t]) => fog[t] !== UNEXPLORED && !hiddenFrom(state, ruleset ?? {}, factionId, Number(t))).map(([t, w]) => [t, { faction: w.faction }])) : undefined,
    owner: state.owner ? mask(state.owner, null) : null,
    // December 2026: whose land an explored hex is, even before you find the city it belongs to
    // (borders are public, as in Civ VI); the city itself stays unknown until you find it.
    cityFaction: state.owner ? (() => {
      const out = {};
      for (let i = 0; i < state.owner.length; i += 1) {
        const o = state.owner[i];
        if (o !== null && fog[i] !== UNEXPLORED && !(o in out)) out[o] = state.cities?.[o]?.faction ?? null;
      }
      return out;
    })() : null,
    // H1/H4: the named regions of a real-world map (geography is public once explored).
    ...(map.region ? { region: mask(map.region), regionIds: map.regionIds.slice() } : {}),
    // December 2026: the larger regions that stand in for continents (public geography too).
    ...(map.area ? { area: mask(map.area), areaIds: map.areaIds.slice() } : {}),
    // December 2026: natural wonders you have found.
    ...(map.natural ? { natural: Object.fromEntries(Object.entries(map.natural).filter(([t]) => fog[t] !== UNEXPLORED)) } : {}),
  };
  // Cities: your own in full; others where you have explored, outside details only.
  out.cities = [];
  for (const c of Object.values(state.cities ?? {})) {
    if (c.faction === factionId) out.cities.push(JSON.parse(JSON.stringify(c)));
    else if (fog[c.tile] !== UNEXPLORED) out.cities.push({ id: c.id, name: c.name, faction: c.faction, tile: c.tile, pop: c.pop, ...(c.loyalty !== undefined ? { loyalty: c.loyalty } : {}), capital: c.capital, hp: c.hp, buildings: c.buildings.slice(), originalCapital: c.originalCapital, foundedBy: c.foundedBy, districts: (c.districts ?? []).map((d) => ({ id: d.id, tile: d.tile, built: d.built, ...(d.pillaged ? { pillaged: true } : {}) })), followers: { ...(c.followers ?? {}) } });
  }
  const mine = state.factions.find((f) => f.id === factionId);
  out.stocks = mine.stocks ? { ...mine.stocks } : null;
  out.lastNetGold = mine.lastNetGold ?? null;
  out.research = mine.research ? JSON.parse(JSON.stringify(mine.research)) : null;
  out.civicResearch = mine.civicResearch ? JSON.parse(JSON.stringify(mine.civicResearch)) : null;
  out.government = mine.government ? JSON.parse(JSON.stringify(mine.government)) : null;
  out.pendingGovernment = mine.pendingGovernment ? JSON.parse(JSON.stringify(mine.pendingGovernment)) : null;
  out.setup = JSON.parse(JSON.stringify(state.setup ?? {}));
  // Who is at war with whom, who has met whom and the treaties are public (phase 12),
  // as are war weariness levels; opinions, offers and running deals only for the parties.
  out.wars = (state.wars ?? []).slice();
  if (state.diplomacy) {
    const d = state.diplomacy;
    const mine = (x) => x.from === factionId || x.to === factionId;
    out.diplomacy = {
      met: d.met.slice(),
      treaties: JSON.parse(JSON.stringify(d.treaties)),
      peaceUntil: { ...d.peaceUntil },
      warSince: { ...(d.warSince ?? {}) },
      weariness: { ...d.weariness },
      counters: JSON.parse(JSON.stringify(d.counters)),
      denounced: Object.fromEntries(Object.entries(d.denounced).filter(([k]) => k.split('>').includes(factionId))),
      deals: JSON.parse(JSON.stringify(d.deals.filter(mine))),
      resources: d.resources.filter(mine).map((r) => ({ ...r })),
      goldPerTurn: d.goldPerTurn.filter(mine).map((g) => ({ ...g })),
      modifiers: {},
      nextDeal: d.nextDeal,
      // December 2026: diplomatic access (your own delegations and embassies, and theirs with you),
      // your access level with each leader, and the gossip you hear.
      access: Object.fromEntries(Object.entries(d.access ?? {}).filter(([k]) => k.split('>').includes(factionId)).map(([k, x]) => [k, { ...x }])),
      accessLevels: Object.fromEntries(state.factions.filter((f) => f.id !== factionId && !f.minor).map((f) => [f.id, accessLevel(state, factionId, f.id)])),
      gossip: gossipFor(state, factionId),
      // December 2026: warmonger points are public (the world judges them).
      warmonger: { ...(d.warmonger ?? {}) },
      warBy: { ...(d.warBy ?? {}) },
      // Declared friendships are public (December 2026).
      friendships: JSON.parse(JSON.stringify(d.friendships ?? {})),
      // The treasuries of leaders you have met, as their deal screen shows them.
      gold: Object.fromEntries(state.factions.filter((f) => f.id !== factionId && !f.minor && f.alive && d.met.includes(factionId < f.id ? `${factionId}|${f.id}` : `${f.id}|${factionId}`)).map((f) => [f.id, Math.floor(f.stocks?.gold ?? 0)])),
    };
    // Worked out only when read (the AI reads them once a turn, but asks for a view after every move).
    let opinions = null;
    Object.defineProperty(out, 'opinions', {
      enumerable: true,
      get() {
        if (!opinions) {
          opinions = {};
          if (ruleset) {
            for (const f of state.factions) {
              if (f.id === factionId || !d.met.includes(factionId < f.id ? `${factionId}|${f.id}` : `${f.id}|${factionId}`)) continue;
              opinions[f.id] = { mine: opinionOf(state, ruleset, factionId, f.id), theirs: opinionOf(state, ruleset, f.id, factionId) };
            }
          }
        }
        return opinions;
      },
    });
    // December 2026: what you know of each leader, by your access level with them.
    let known = null;
    Object.defineProperty(out, 'intel', {
      enumerable: true,
      get() {
        if (!known) {
          known = {};
          for (const f of state.factions) {
            if (f.id === factionId || f.minor || !f.alive || !d.met.includes(factionId < f.id ? `${factionId}|${f.id}` : `${f.id}|${factionId}`)) continue;
            const level = accessLevel(state, factionId, f.id);
            const cities = Object.values(state.cities ?? {}).filter((c) => c.faction === f.id);
            const capital = cities.find((c) => c.capital);
            const i = { level };
            if (level >= 1) Object.assign(i, { capital: capital?.name ?? null, government: f.government?.id ?? null, cities: cities.length });
            if (level >= 2) Object.assign(i, { researching: f.research?.current ?? null, civic: f.civicResearch?.current ?? null, techs: f.research?.known?.length ?? 0, population: cities.reduce((n, c) => n + c.pop, 0) });
            if (level >= 3) Object.assign(i, { wars: (state.wars ?? []).filter((w) => w.split('|').includes(f.id)).map((w) => w.split('|').find((x) => x !== f.id)), faith: Math.floor(f.stocks?.faith ?? 0) });
            known[f.id] = i;
          }
        }
        return known;
      },
    });
    // December 2026: your reasons for war with each leader you have met, and fear each way.
    let reasons = null;
    Object.defineProperty(out, 'casusBelli', {
      enumerable: true,
      get() {
        if (!reasons) {
          reasons = {};
          if (ruleset) for (const f of state.factions) if (f.id !== factionId && f.alive && d.met.includes(factionId < f.id ? `${factionId}|${f.id}` : `${f.id}|${factionId}`)) reasons[f.id] = casusBelli(state, ruleset, factionId, f.id);
        }
        return reasons;
      },
    });
    let fears = null;
    Object.defineProperty(out, 'fear', {
      enumerable: true,
      get() {
        if (!fears) {
          fears = {};
          if (ruleset) for (const f of state.factions) if (f.id !== factionId && f.alive && !f.minor && d.met.includes(factionId < f.id ? `${factionId}|${f.id}` : `${f.id}|${factionId}`)) fears[f.id] = { ofThem: fearOf(state, ruleset, factionId, f.id), ofYou: fearOf(state, ruleset, f.id, factionId) };
        }
        return fears;
      },
    });
    // What the leaders you have met can trade, as their deal screen shows it (December 2026):
    // their gold, the luxuries they have and the ones they have spare.
    let open = null;
    Object.defineProperty(out, 'traders', {
      enumerable: true,
      get() {
        if (!open) {
          open = {};
          // Luxuries only: strategic resources stay hidden behind their revealing techs.
          const lux = Object.entries(ruleset?.resources ?? {}).filter(([, r]) => r.class === 'luxury').map(([id]) => id);
          for (const f of state.factions) {
            if (f.id === factionId || f.minor || !f.alive || !d.met.includes(factionId < f.id ? `${factionId}|${f.id}` : `${f.id}|${factionId}`)) continue;
            const kept = Object.fromEntries(lux.map((id) => [id, keptCopies(state, ruleset, f.id, id)]));
            const got = receivedResources(state, f.id);
            open[f.id] = { has: lux.filter((id) => kept[id] > 0 || got.includes(id) || ownsResource(state, ruleset, f.id, id)), spare: lux.filter((id) => kept[id] >= 2) };
          }
        }
        return open;
      },
    });
  }
  out.wondersBuilt = { ...(state.wondersBuilt ?? {}) };
  // D3: wonder tiles you have explored (your own plans always).
  out.wonderTiles = {};
  for (const [t, w] of Object.entries(state.wonderTiles ?? {})) {
    if (fog[Number(t)] !== UNEXPLORED || state.cities[w.city]?.faction === factionId) out.wonderTiles[t] = { ...w };
  }
  // H3: the minor powers' patrons and everyone's influence with them are public.
  if (state.minors) out.minors = JSON.parse(JSON.stringify(state.minors));
  // The World Congress (docs/DEPTH.md 7): sessions, resolutions in force and victory points are
  // public; favour your own, and only your own votes until the count.
  if (state.congress) {
    const c = state.congress;
    out.congress = { favour: c.favour[factionId] ?? 0, points: { ...c.points }, active: JSON.parse(JSON.stringify(c.active)), next: c.next,
      session: c.session ? { opened: c.session.opened, resolutions: c.session.resolutions.map((r) => ({ id: r.id, mine: r.votes[factionId] ?? null })) } : null };
  }
  // Stockpiles (docs/DEPTH.md 7): your own.
  if (state.stockpiles?.[factionId]) out.stockpiles = { ...state.stockpiles[factionId] };
  // Envoys (docs/DEPTH.md 5): your own pool.
  // December 2026: with the points each turn and the cost of the next, for the screen.
  if (state.envoys?.[factionId]) out.envoys = { ...state.envoys[factionId], rate: ruleset ? envoyRate(state, ruleset, factionId, sumHook) : 0, cost: ruleset?.tuning?.envoys ? envoyCost(ruleset, state.envoys[factionId]) : 0 };
  // H7: an empire proclaimed by unification is public.
  if (state.empire) out.empire = { ...state.empire };
  // H4: goals scored are public; your own goals' progress is worked out when read.
  if (state.theatre && ruleset?.goals) {
    out.goalsScored = JSON.parse(JSON.stringify(state.goals ?? {}));
    let mine = null;
    Object.defineProperty(out, 'myGoals', {
      enumerable: true,
      get() {
        mine ??= goalProgress(state, ruleset, factionId).map((g) => ({ id: g.goal.id, scored: g.scored, met: g.met, value: g.value, target: g.target, endOnly: g.endOnly }));
        return mine;
      },
    });
  }
  // Trade routes that start or end in your cities (phase 14), and others' routes you can see some of
  // (December 2026: their traders walk the map, and enemies' routes can be pillaged).
  if (state.trade) {
    const own = new Set(Object.values(state.cities ?? {}).filter((c) => c.faction === factionId).map((c) => c.id));
    const shown = (r) => r.faction === factionId || own.has(r.dest) || r.path.some((t) => fog[t] === VISIBLE);
    out.trade = { routes: state.trade.routes.filter(shown).map((r) => ({ ...r, path: r.path.slice() })), nextRoute: state.trade.nextRoute };
  }
  // Your own spies and the intel they brought back (phase 15); rivals' spies stay hidden.
  if (state.espionage) {
    out.espionage = { spies: state.espionage.spies.filter((s) => s.faction === factionId).map((s) => ({ ...s, mission: s.mission ? { ...s.mission } : null })), intel: JSON.parse(JSON.stringify(state.espionage.intel?.[factionId] ?? {})), nextSpy: state.espionage.nextSpy };
  }
  // An event waiting for your choice (phase 16), your influence and lifetime culture, and everyone's lifetime culture (public, for the culture victory).
  out.pendingEvent = state.events?.pending?.[factionId] ? { ...state.events.pending[factionId] } : null;
  out.culture = Object.fromEntries(state.factions.map((f) => [f.id, { lifetime: Math.floor(f.lifetimeCulture ?? 0), influence: Math.floor(f.influence ?? 0) }]));
  // The front line (phase 19) is public: both sides can see where it runs and who holds the sites.
  out.frontline = state.frontline ? { control: state.frontline.control.slice(), sites: JSON.parse(JSON.stringify(state.frontline.sites)) } : null;
  // Pantheons and religions (founders, holy cities, beliefs) are public (phase 13).
  out.religion = state.religion ? JSON.parse(JSON.stringify(state.religion)) : null;
  // Finished projects and the winner are announced to everyone, so every view has them.
  out.projects = JSON.parse(JSON.stringify(state.projects ?? {}));
  out.winner = state.winner ? { ...state.winner } : null;
  out.pendingCapture = state.pendingCapture?.faction === factionId ? { ...state.pendingCapture } : null;
  out.pendingBattle = state.pendingBattle && (state.pendingBattle.spec.attacker.faction === factionId || state.pendingBattle.spec.defender.faction === factionId) ? JSON.parse(JSON.stringify(state.pendingBattle)) : null;
  out.camps = Object.keys(state.raiders?.camps ?? {}).map(Number).filter((t) => fog[t] !== UNEXPLORED);
  // December 2026: the clans you have found: their name, how long your bribe lasts, how near they are to settling.
  out.clans = out.camps.map((t) => { const c = state.raiders.camps[t]; return { tile: t, name: c.name ?? 0, bribedUntil: c.bribed?.[factionId] ?? null, incitedByYou: c.incited?.by === factionId && c.incited.until > state.turn ? c.incited.target : null, progress: c.progress ?? 0 }; });
  // December 2026: volcanoes you have found, storms you can see and tribal villages you have found.
  out.volcanoes = (state.map?.volcanoes ?? []).filter((t) => fog[t] !== UNEXPLORED);
  out.storms = (state.storms ?? []).filter((s) => fog[s.tile] === VISIBLE).map((s) => ({ ...s }));
  out.villages = Object.keys(state.villages ?? {}).map(Number).filter((t) => fog[t] !== UNEXPLORED);
  // December 2026: antiquity sites (once you know the civic that reveals them) and your great works.
  const reveal = ruleset?.tuning?.greatWorks?.antiquity?.revealCivic;
  if (state.antiquity && (!reveal || (state.factions.find((f) => f.id === factionId)?.civicResearch?.known ?? []).includes(reveal))) out.antiquity = Object.keys(state.antiquity).map(Number).filter((t) => fog[t] !== UNEXPLORED);
  if (state.greatWorks) out.greatWorks = Object.values(state.greatWorks.works).filter((w) => w.faction === factionId || (w.city && fog[state.cities?.[w.city]?.tile] === VISIBLE)).map((w) => ({ ...w }));
  out.naturalWonders = Object.entries(state.map?.natural ?? {}).map(([t, id]) => ({ tile: Number(t), id })).filter((w) => fog[w.tile] !== UNEXPLORED);
  for (const u of Object.values(state.units ?? {})) {
    if (u.faction === factionId) {
      out.units.push({ ...u });
    } else if (fog[u.tile] === VISIBLE) {
      out.units.push({ id: u.id, type: u.type, faction: u.faction, tile: u.tile, hp: u.hp, ...(u.formation ? { formation: u.formation } : {}), activity: u.activity === 'fortify' ? 'fortify' : 'none', fortifiedTurns: u.activity === 'fortify' ? u.fortifiedTurns : 0, promotions: (u.promotions ?? []).slice() });
    }
  }
  return out;
}

/**
 * A state-shaped object built only from a view: what this player knows,
 * arranged so the rules' own checks (paths, founding, building, attacking,
 * validating a command) can run on it. The screen and the AI both use it,
 * so what they allow is exactly what the rules allow, without peeking.
 */
export function worldFromView(v) {
  return {
    ...(v.theatre ? { theatre: v.theatre } : {}),
    map: v.map,
    units: Object.fromEntries(v.units.map((u) => [u.id, u])),
    cities: Object.fromEntries(v.cities.map((c) => [c.id, c])),
    owner: v.map?.owner ?? null,
    factions: v.factions.map((f) => (f.id === v.me ? { ...f, research: v.research, civicResearch: v.civicResearch, government: v.government, pendingGovernment: v.pendingGovernment, stocks: v.stocks } : v.diplomacy?.gold?.[f.id] !== undefined ? { ...f, stocks: { gold: v.diplomacy.gold[f.id] } } : f)),
    turn: v.turn,
    seatOrder: v.seatOrder,
    seatIndex: v.seatOrder.indexOf(v.current),
    fog: v.fog ? { [v.me]: v.fog } : {},
    wars: v.wars ?? [],
    diplomacy: v.diplomacy ?? undefined,
    religion: v.religion ?? undefined,
    trade: v.trade ?? undefined,
    frontline: v.frontline ?? undefined,
    events: v.pendingEvent ? { pending: { [v.me]: v.pendingEvent }, last: {}, nextId: 0 } : undefined,
    espionage: v.espionage ? { spies: v.espionage.spies, intel: { [v.me]: v.espionage.intel }, nextSpy: v.espionage.nextSpy } : undefined,
    ...(v.minors ? { minors: v.minors } : {}),
    ...(v.envoys ? { envoys: { [v.me]: v.envoys } } : {}),
    ...(v.stockpiles ? { stockpiles: { [v.me]: v.stockpiles } } : {}),
    ...(v.congress ? { congress: { favour: { [v.me]: v.congress.favour }, points: v.congress.points, active: v.congress.active, next: v.congress.next,
      session: v.congress.session ? { opened: v.congress.session.opened, resolutions: v.congress.session.resolutions.map((r) => ({ id: r.id, votes: r.mine ? { [v.me]: r.mine } : {} })) } : null } } : {}),
    ...(v.age ? { ages: { [v.me]: v.age } } : {}),
    // The depth pass (docs/DEPTH.md): the calendar, your governors, great people.
    ...(v.calendar ? { calendar: v.calendar } : {}),
    ...(v.governors ? { governors: { [v.me]: v.governors } } : {}),
    ...(v.greatPeople ? { greatPeople: { points: { [v.me]: v.greatPeople.points }, recruited: v.greatPeople.recruited } } : {}),
    wondersBuilt: v.wondersBuilt ?? {}, wonderTiles: v.wonderTiles ?? {}, projects: v.projects ?? {}, winner: v.winner ?? null,
    setup: v.setup ?? {},
    pendingCapture: v.pendingCapture ?? null,
    raiders: { camps: Object.fromEntries((v.camps ?? []).map((t) => [t, {}])) },
    ...(v.antiquity ? { antiquity: Object.fromEntries(v.antiquity.map((t) => [t, true])) } : {}),
    ...(v.greatWorks ? { greatWorks: { works: Object.fromEntries(v.greatWorks.map((w) => [w.id, w])), next: 0 } } : {}),
    // K5: which world this is and that the star map exists, so the rules can say what is buildable here.
    // A war across worlds: this world only, the others out of sight (so world-aware rules know which world it is).
    ...(v.world ? { world: v.world, worlds: { [v.world]: null }, worldOrder: [v.world] } : {}),
    ...(v.space ? { space: { fleets: Object.fromEntries((v.space.fleets ?? []).map((f) => [f.id, { cargo: [], struck: [], ...f }])), drops: [] } } : {}),
  };
}
