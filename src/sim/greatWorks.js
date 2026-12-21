// Great works and tourism (December 2026, Civilization VI).
//
// A great work is writing, art, music, a relic or an artifact. Great Writers, Artists and Musicians
// each create one when recruited (tuning.greatWorks.fromPeople names the kind each makes, and a
// Great Prophet brings a relic); tribal villages can give a relic; an archaeologist digs an artifact
// out of an antiquity site. A work sits in a slot: buildings and wonders list theirs in
// greatWorkSlots ({ writing: 2 }, 'any' takes every kind). A work with no free slot waits in
// storage (city null) and takes the first slot that opens, at the start of its owner's turn.
//
// Each placed work earns tourism a turn (tuning.greatWorks.tourism by kind). Tourism joins the
// influence of wonders, buildings and policies (culture.js), so the culture victory is now a
// tourism race against every rival's lifetime culture, as in Civ VI. Works belong to the city
// that holds them: take the city and you take its works.
//
// Antiquity sites are scattered at the start from the game's seed (state.antiquity, keyed by
// tile), away from starts and each other. Archaeologists see and dig them; a site in another
// civ's land needs an embassy there.

import { createRng, forkSeed } from '../core/rng.js';
import { distance } from './borders.js';
import { currentFactionId } from './queries.js';
import { accessLevel } from './access.js';

export const KINDS = ['writing', 'art', 'music', 'relic', 'artifact'];
const tun = (ruleset) => ruleset.tuning?.greatWorks ?? null;
const refuse = (code, message) => ({ code, message });

export const greatWorksOn = (ruleset) => Boolean(tun(ruleset));

function record(state) {
  state.greatWorks ??= { works: {}, next: 1 };
  return state.greatWorks;
}

/** A city's slots, by kind ('any' too): its buildings' and the wonders built there. */
export function workSlotsOf(state, ruleset, city) {
  const out = {};
  const add = (def) => { for (const [k, n] of Object.entries(def?.greatWorkSlots ?? {})) out[k] = (out[k] ?? 0) + n; };
  for (const b of city.buildings ?? []) add(ruleset.buildings?.[b]);
  for (const [w, cityId] of Object.entries(state.wondersBuilt ?? {})) if (cityId === city.id) add(ruleset.wonders?.[w]);
  return out;
}

/** The works a city holds. */
export const worksIn = (state, cityId) => Object.values(state.greatWorks?.works ?? {}).filter((w) => w.city === cityId);

/** Whether a city has a free slot for a work of this kind. */
export function freeSlot(state, ruleset, city, kind) {
  const slots = workSlotsOf(state, ruleset, city);
  const held = worksIn(state, city.id);
  const same = held.filter((w) => w.slot === kind).length;
  if ((slots[kind] ?? 0) > same) return kind;
  const anyUsed = held.filter((w) => w.slot === 'any').length;
  return (slots.any ?? 0) > anyUsed ? 'any' : null;
}

/** Put a work in the best city with room (the preferred city first, then the capital, then by id). */
function place(state, ruleset, work, prefer) {
  const cities = Object.values(state.cities ?? {}).filter((c) => c.faction === work.faction)
    .sort((a, b) => (b.id === prefer) - (a.id === prefer) || (b.capital ? 1 : 0) - (a.capital ? 1 : 0) || (a.id < b.id ? -1 : 1));
  for (const c of cities) {
    const slot = freeSlot(state, ruleset, c, work.kind);
    if (slot) { work.city = c.id; work.slot = slot; return true; }
  }
  work.city = null;
  work.slot = null;
  return false;
}

/** Whether a faction has room anywhere for a work of this kind. */
export function roomFor(state, ruleset, factionId, kind) {
  return Object.values(state.cities ?? {}).some((c) => c.faction === factionId && freeSlot(state, ruleset, c, kind));
}

/** Create a work (working copy) and slot it. by: the great person, or the source ('village', 'site'). */
export function createWork(state, ruleset, factionId, kind, by, prefer, events) {
  if (!greatWorksOn(ruleset) || !KINDS.includes(kind)) return null;
  const rec = record(state);
  const id = `gw_${rec.next}`;
  rec.next += 1;
  const work = { id, kind, faction: factionId, by, turn: state.turn ?? 0, city: null, slot: null };
  rec.works[id] = work;
  place(state, ruleset, work, prefer);
  events?.push({ type: 'greatWorkCreated', faction: factionId, work: id, kind, by, city: work.city });
  return work;
}

/** Start of a faction's turn (working copy): works follow their city's owner; stored works find slots. */
export function startGreatWorksTurn(state, ruleset, factionId) {
  if (!greatWorksOn(ruleset) || !state.greatWorks) return;
  for (const w of Object.values(state.greatWorks.works)) {
    const city = w.city ? state.cities?.[w.city] : null;
    if (w.city && !city) { w.city = null; w.slot = null; }
    if (city && city.faction !== w.faction) w.faction = city.faction;
  }
  for (const w of Object.values(state.greatWorks.works)) if (w.faction === factionId && !w.city) place(state, ruleset, w, null);
}

/** Tourism a turn from a faction's placed works. */
export function worksTourism(state, ruleset, factionId) {
  const t = tun(ruleset);
  if (!t || !state.greatWorks) return 0;
  let n = 0;
  for (const w of Object.values(state.greatWorks.works)) {
    if (!w.city || state.cities?.[w.city]?.faction !== factionId) continue;
    n += t.tourism?.[w.kind] ?? 2;
  }
  return n;
}

/** Scatter the antiquity sites at the start (working copy), from the game's seed. */
export function placeAntiquity(state, ruleset) {
  const t = tun(ruleset)?.antiquity;
  if (!t || !state.map) return;
  const map = state.map;
  const rng = createRng(forkSeed(state.setup?.seed ?? 0, 'antiquity'));
  const land = [];
  for (let i = 0; i < map.terrain.length; i += 1) {
    const tr = ruleset.terrain[map.terrainIds[map.terrain[i]]];
    if (tr && !tr.water && !tr.impassable && state.villages?.[i] === undefined && state.map.natural?.[i] === undefined) land.push(i);
  }
  const want = Math.min(t.max ?? 20, Math.floor(land.length / (t.landPer ?? 90)));
  const avoid = [...Object.values(state.units ?? {}).map((u) => u.tile), ...Object.values(state.cities ?? {}).map((c) => c.tile)];
  const placed = [];
  for (const i of rng.shuffle(land.slice())) {
    if (placed.length >= want) break;
    if (avoid.some((a) => distance(map, a, i) < (t.fromStarts ?? 3))) continue;
    if (placed.some((p) => distance(map, p, i) < (t.apart ?? 3))) continue;
    placed.push(i);
  }
  state.antiquity = Object.fromEntries(placed.sort((a, b) => a - b).map((i) => [i, true]));
}

/** Why this archaeologist cannot dig here now (a code), or null. */
export function excavateProblem(state, ruleset, unit) {
  if (!unit || !(ruleset.units[unit.type]?.tags ?? []).includes('archaeologist')) return 'notArchaeologist';
  if (!state.antiquity?.[unit.tile]) return 'noSite';
  if (unit.moves <= 0) return 'noMoves';
  const cityId = state.owner?.[unit.tile];
  const owner = cityId !== null && cityId !== undefined ? state.cities?.[cityId]?.faction : null;
  if (owner && owner !== unit.faction && accessLevel(state, unit.faction, owner) < 2) return 'needsEmbassy';
  if (!roomFor(state, ruleset, unit.faction, 'artifact')) return 'noSlot';
  return null;
}

export const excavate = {
  validate(state, cmd, ruleset) {
    if (cmd.faction !== currentFactionId(state)) return refuse('notYourTurn', 'Wait for your turn');
    const unit = state.units?.[cmd.unit];
    if (!unit || unit.faction !== cmd.faction) return refuse('notYourUnit', 'Not your unit');
    const p = excavateProblem(state, ruleset, unit);
    return p ? refuse(p, `Cannot dig here (${p})`) : null;
  },
  apply(state, cmd, events, ruleset) {
    const unit = state.units[cmd.unit];
    const tile = unit.tile;
    delete state.antiquity[tile];
    events.push({ type: 'siteExcavated', faction: cmd.faction, unit: unit.id, tile });
    createWork(state, ruleset, cmd.faction, 'artifact', 'site', null, events);
    unit.moves = 0;
    unit.charges = (unit.charges ?? ruleset.units[unit.type].charges ?? 1) - 1;
    if (unit.charges <= 0) { delete state.units[unit.id]; events.push({ type: 'unitRetired', faction: cmd.faction, unit: unit.id }); }
  },
};
