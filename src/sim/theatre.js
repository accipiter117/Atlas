// Historical theatres H2 (docs/THEATRES.md section 2): a ready-made game on a real-world map in
// a window of history. The loader has already applied the era window (later eras removed,
// earlier ones granted at the start); here are the dates, the roster, true start locations, a
// historical setup on the start date, and how many turns the theatre lasts.
//
// A ruleset has at most one theatre (one theatre mod per match).

import { grantStartBuildings } from './districts.js';
import { tileHex } from './map.js';
import { canStand } from './units.js';

/** The loaded theatre, or null. */
export function theatreOf(ruleset) {
  const list = Object.values(ruleset?.theatres ?? {});
  return list.length ? list[0] : null;
}

/** Years between two dates, with no year 0 between 1 BC and AD 1. */
const spanOf = (a, b) => b - a - (a < 0 && b > 0 ? 1 : 0);
/** A date plus some years, with no year 0. */
const plusYears = (a, n) => { const y = Math.round(a + n); return a < 0 && y >= 0 ? y + 1 : y; };

/**
 * The year the theatre's period ends. With a final era chosen later than the theatre's own
 * (December 2026: setup's Final era in a theatre), the period runs on to that era's closing year
 * (tuning calendar.eraEnd), at tuning calendar.theatreExtendYearsPerTurn after the historical end.
 */
export function theatreEndYear(ruleset) {
  const t = theatreOf(ruleset);
  if (!t) return null;
  const eras = ruleset.eras ?? {};
  const own = t.eras?.historicalTo;
  if (!own || (eras[t.eras.to]?.index ?? 0) <= (eras[own]?.index ?? 0)) return t.dates.end;
  return Math.max(t.dates.end, ruleset.tuning?.calendar?.eraEnd?.[t.eras.to] ?? t.dates.end);
}
const extendPace = (ruleset) => ruleset.tuning?.calendar?.theatreExtendYearsPerTurn ?? 10;

/** Turns of the historical window (start year to the theatre's own end year). */
function historicalTurns(t) {
  return Math.max(1, Math.floor(spanOf(t.dates.start, t.dates.end) / t.dates.yearsPerTurn) + 1);
}

/** The year a turn falls in (negative is BC); null outside a theatre. */
export function yearOf(ruleset, turn) {
  const t = theatreOf(ruleset);
  if (!t) return null;
  const base = historicalTurns(t);
  if (turn > base && theatreEndYear(ruleset) > t.dates.end) {
    return Math.min(theatreEndYear(ruleset), plusYears(t.dates.end, (turn - base) * extendPace(ruleset)));
  }
  const y = Math.round(t.dates.start + (turn - 1) * t.dates.yearsPerTurn);
  // There is no year 0: 1 BC is followed by AD 1 (H7, a theatre that crosses the turn of the era).
  return t.dates.start < 0 && y >= 0 ? y + 1 : y;
}

/** How many turns the theatre runs: from the start year to the end year (and on to a later final era's close). */
export function theatreTurns(ruleset) {
  const t = theatreOf(ruleset);
  if (!t) return null;
  const base = historicalTurns(t);
  const end = theatreEndYear(ruleset);
  if (end <= t.dates.end) return base;
  return base + Math.ceil(spanOf(t.dates.end, end) / extendPace(ruleset));
}

/** The civs a theatre's players draw from (its roster, in order). */
export const rosterOf = (ruleset) => theatreOf(ruleset)?.civs?.slice() ?? null;

/**
 * True start locations: map.starts reordered so each faction starts at its civ's marker (the
 * theatre's starts, else a start marked for that civ on the map preset). Factions without one
 * keep the fair starts the map found for them.
 */
export function orderStarts(state, ruleset, factions, presetId = theatreOf(ruleset)?.map) {
  // A theatre's own starts first; any world map's civ markers too (the Witcher's Continent).
  const t = theatreOf(ruleset) ?? {};
  const preset = ruleset.mapPresets?.[presetId];
  const w = state.map.width;
  const markerOf = (civ) => {
    const s = t.starts?.[civ] ?? preset?.starts?.find((x) => x.civ === civ);
    return s ? s.row * w + s.col : null;
  };
  const taken = new Set(factions.map((f) => markerOf(f.civ)).filter((x) => x !== null));
  const spare = state.map.starts.filter((s) => !taken.has(s));
  state.map.starts = factions.map((f) => markerOf(f.civ) ?? spare.shift() ?? state.map.starts[0]);
}

/**
 * A historical setup: each civ's cities (name, size, buildings), units and known techs, and the
 * wars and alliances as they stood. Cities and units of a civ nobody plays are left out.
 * deps: { foundCity, createUnit, assignCitizens, learn }.
 */
export function setUpHistory(state, ruleset, deps) {
  const t = theatreOf(ruleset);
  const s = t.setup ?? {};
  const w = state.map.width;
  const byCiv = new Map(state.factions.map((f) => [f.civ, f]));
  // Capitals first, so each civ's first city is its capital.
  const cities = (s.cities ?? []).slice().sort((a, b) => Number(Boolean(b.capital)) - Number(Boolean(a.capital)));
  for (const c of cities) {
    const f = byCiv.get(c.civ);
    if (!f) continue;
    const { city } = deps.foundCity(state, ruleset, f.id, c.row * w + c.col);
    if (!city) continue;
    if (c.name) city.name = c.name;
    // A city of long standing holds the land around it: two rings from size 3 (a new city has one).
    const radius = c.borders ?? (c.size >= 3 ? 2 : 1);
    for (let i = 0; i < state.owner.length; i += 1) {
      if (state.owner[i] === null && hexesApart(state.map, city.tile, i) <= radius) { state.owner[i] = city.id; city.tilesClaimed += 1; }
    }
    // D1: buildings in districts bring their district (placed on its best tile).
    grantStartBuildings(state, ruleset, city, c.buildings);
    // D2 (agreed before D1): a big city starts with its Aqueduct where one can go, so it isn't far over its housing.
    if ((c.size ?? 1) >= (ruleset.tuning?.districts?.setupAqueductAt ?? 5) && ruleset.tuning?.housing) grantStartBuildings(state, ruleset, city, ['aqueduct']);
    if (c.size) { city.pop = c.size; deps.assignCitizens(state, ruleset, city); }
    f.foundedCapital = true;
  }
  // Units stand where the data puts them; one that cannot (a soldier on a sea hex, two of a kind
  // on one hex) goes to the nearest hex that takes it, within three hexes.
  for (const u of s.units ?? []) {
    const f = byCiv.get(u.civ);
    if (!f || !ruleset.units[u.type]) continue;
    const at = u.row * w + u.col;
    const ok = (i) => canStand(state, ruleset, u.type, f.id, i);
    let tile = ok(at) ? at : null;
    for (let d = 1; tile === null && d <= 3; d += 1) {
      for (let i = 0; i < state.owner.length && tile === null; i += 1) if (hexesApart(state.map, at, i) === d && ok(i)) tile = i;
    }
    if (tile !== null) deps.createUnit(state, ruleset, u.type, f.id, tile);
  }
  for (const [civ, techs] of Object.entries(s.techs ?? {})) {
    const f = byCiv.get(civ);
    if (f) for (const id of techs) if (ruleset.techs?.[id] && !f.research.known.includes(id)) f.research.known.push(id);
  }
  // Everyone in a historical setup knows everyone (they are neighbours of long standing).
  const key = (a, b) => [a, b].sort().join('|');
  if (state.diplomacy) {
    for (const a of state.factions) for (const b of state.factions) if (a.id < b.id && !state.diplomacy.met.includes(key(a.id, b.id))) state.diplomacy.met.push(key(a.id, b.id));
    state.diplomacy.met.sort();
  }
  for (const [x, y] of s.wars ?? []) {
    const a = byCiv.get(x);
    const b = byCiv.get(y);
    if (!a || !b) continue;
    const k = key(a.id, b.id);
    if (!state.wars.includes(k)) state.wars.push(k);
    if (state.diplomacy) state.diplomacy.warSince[k] = state.turn;
  }
  for (const [x, y] of s.alliances ?? []) {
    const a = byCiv.get(x);
    const b = byCiv.get(y);
    if (a && b && state.diplomacy) state.diplomacy.treaties[key(a.id, b.id)] = { kind: 'alliance', until: null };
  }
}

/** Distance in hexes (for starts that must keep apart). */
export function hexesApart(map, a, b) {
  const x = tileHex(map, a);
  const y = tileHex(map, b);
  return (Math.abs(x.q - y.q) + Math.abs(x.r - y.r) + Math.abs(x.q + x.r - y.q - y.r)) / 2;
}

/**
 * H6: faiths already founded on the start date (theatre.setup.religions): each with its founder
 * (a civ or a minor power), holy city (by name), beliefs, and the peoples who follow it, whose
 * cities start wholly of that faith. Run after the cities and minor powers are placed.
 */
export function setUpReligions(state, ruleset) {
  const t = theatreOf(ruleset);
  const list = t?.setup?.religions ?? [];
  if (!list.length || !state.religion) return;
  const who = (id) => state.factions.find((f) => f.civ === id || f.minor === id) ?? null;
  for (const r of list) {
    if (!ruleset.religions?.[r.religion]) continue;
    const holy = Object.values(state.cities).find((c) => c.name === r.holyCity) ?? null;
    if (!holy) continue;
    // A founder nobody plays leaves the faith to whoever holds its holy city.
    const founder = who(r.founder) ?? state.factions.find((f) => f.id === holy.faction) ?? null;
    if (!founder) continue;
    state.religion.religions[r.religion] = { id: r.religion, name: null, founder: founder.id, holyCity: holy.id, beliefs: (r.beliefs ?? []).filter((b) => ruleset.beliefs?.[b]), founded: 0 };
    const followers = new Set((r.followers ?? []).map(who).filter(Boolean).map((f) => f.id));
    followers.add(founder.id);
    for (const c of Object.values(state.cities)) {
      if (!followers.has(c.faction) && c.id !== holy.id) continue;
      c.followers = { [r.religion]: c.pop };
    }
  }
}
