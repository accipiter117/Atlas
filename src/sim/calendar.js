// The calendar and Real Era Stop (December 2026 depth pass, docs/DEPTH.md section 2).
//
// Every game now keeps a year, as Civilization VI does: it starts at the ruleset's opening year
// (or the opening year of the start era picked in setup) and moves on each round by the pace of
// the world's era, the era of the most advanced civ. The pace and each era's closing year live
// in tuning.calendar, so a skin brings its own dates (the Witcher counts from Novigrad's
// founding, the Extrasolar War in the 2300s).
//
// The final era is where history stops: the setup's Real Era Stop (the real-era-stop mod sets
// tuning.calendar.stopEra), a theatre's last era, or else the ruleset's last era. Once the year
// reaches the final era's closing year it holds there. Before then it never runs ahead of the
// world: it waits at the world era's closing year until a civ moves on into the next era. The game itself carries on: this is the
// era the sandbox is played out in, with repeatable techs and civics (progression.js) in place
// of the trees.
//
// A historical theatre keeps its own dates (theatre.js yearOf): its years per turn from its start
// year, holding at its end year.

import { theatreOf, theatreTurns, yearOf } from './theatre.js';
import { eraOf, speedMultiplier } from './progression.js';
import { goalTotal } from './goals.js';
import { scoreOf } from './score.js';

const cal = (ruleset) => ruleset?.tuning?.calendar ?? null;
const erasInOrder = (ruleset) => Object.values(ruleset?.eras ?? {}).sort((a, b) => a.index - b.index);

/** Does this game keep a calendar (a theatre, or tuning.calendar with an opening year)? */
export const calendarOn = (ruleset) => Boolean(theatreOf(ruleset)) || Number.isFinite(cal(ruleset)?.start);

/** The final era (an era id): Real Era Stop, a theatre's last era, else the ruleset's last era. */
export function finalEraOf(ruleset) {
  // The last era with any ordinary tech in it (a ruleset may leave its last eras empty).
  const used = new Set(Object.values(ruleset?.techs ?? {}).filter((t) => !t.repeatable).map((t) => t.era));
  const eras = erasInOrder(ruleset).filter((e) => !used.size || used.has(e.id));
  const named = theatreOf(ruleset)?.eras?.to ?? cal(ruleset)?.stopEra;
  return ruleset?.eras?.[named] ? named : eras.at(-1)?.id ?? null;
}

/** Is Real Era Stop on (a final era earlier than the ruleset's own last era, or a theatre's window)? */
export function realEraStopOn(ruleset) {
  return Boolean(theatreOf(ruleset)) || Boolean(cal(ruleset)?.stopEra && ruleset.eras?.[cal(ruleset).stopEra]);
}

/** The opening year of an era: the ruleset's start for the first, else the closing year of the one before. */
export function eraOpens(ruleset, eraId) {
  const c = cal(ruleset);
  const eras = erasInOrder(ruleset);
  const i = eras.findIndex((e) => e.id === eraId);
  if (i <= 0) return c.start;
  return c.eraEnd?.[eras[i - 1].id] ?? c.start;
}

/** The era of the most advanced living civ (minor powers do not count). */
export function worldEra(state, ruleset) {
  let best = null;
  for (const f of state.factions ?? []) {
    if (!f.alive || f.minor || !f.research) continue;
    const e = ruleset.eras?.[eraOf(state, ruleset, f.id)];
    if (e && (!best || e.index > best.index)) best = e;
  }
  return best?.id ?? erasInOrder(ruleset)[0]?.id ?? null;
}

/** New game: the year the game opens in (the start era's opening year). */
export function startCalendar(state, ruleset) {
  const c = cal(ruleset);
  if (theatreOf(ruleset) || !Number.isFinite(c?.start)) return;
  const from = ruleset.eras?.[state.setup?.startEra] ? state.setup.startEra : erasInOrder(ruleset)[0]?.id;
  state.calendar = { year: eraOpens(ruleset, from), stopped: false };
}

/** The year the final era closes, where the calendar holds. */
export function closingYear(ruleset) {
  const c = cal(ruleset);
  return c?.eraEnd?.[finalEraOf(ruleset)] ?? null;
}

/** End of each round (working copy): move the year on by the world era's pace, up to the closing year. */
export function calendarRound(state, ruleset, events) {
  const c = cal(ruleset);
  if (theatreOf(ruleset) || !Number.isFinite(c?.start)) return;
  // A game saved before the calendar picks it up at the opening year of the world's era.
  state.calendar ??= { year: eraOpens(ruleset, worldEra(state, ruleset)), stopped: false };
  if (state.calendar.stopped) return;
  const era = worldEra(state, ruleset);
  const pace = (c.pace?.[era] ?? 1) / Math.max(0.1, speedMultiplier(state, ruleset));
  let next = state.calendar.year + Math.max(1, Math.round(pace));
  // There is no year 0: 1 BC is followed by AD 1.
  if (state.calendar.year < 0 && next >= 0) next += 1;
  // The year never runs ahead of history: it waits at the world era's closing year until a civ
  // moves on, and at the final era's closing year it stops for good.
  const final = finalEraOf(ruleset);
  const atFinal = (ruleset.eras?.[era]?.index ?? 0) >= (ruleset.eras?.[final]?.index ?? 0);
  const end = atFinal ? closingYear(ruleset) : c.eraEnd?.[era] ?? null;
  if (end !== null && next >= end) {
    state.calendar.year = Math.max(state.calendar.year, end);
    if (atFinal) {
      state.calendar.stopped = true;
      events.push({ type: 'calendarStopped', year: end, era: final, global: true });
    }
    return;
  }
  state.calendar.year = next;
}

/** The year now (negative is BC), or null for a game without a calendar (an old save). */
export function yearNow(state, ruleset) {
  if (theatreOf(ruleset)) return yearOf(ruleset, Math.min(state.turn, theatreTurns(ruleset) ?? state.turn));
  return state.calendar?.year ?? null;
}

/** Has the calendar stopped (the final era's closing year reached, or a theatre's end year)? */
export function calendarStopped(state, ruleset) {
  if (theatreOf(ruleset)) return state.turn >= (theatreTurns(ruleset) ?? Infinity);
  return Boolean(state.calendar?.stopped);
}

/** Does a theatre game play on past its end year (setup "At the end year: play on")? */
export const playsOn = (state) => state.setup?.periodEnd === 'playOn';

/**
 * End of each round in a theatre played on (working copy): at the end year the period closes.
 * The end-only period goals have been judged (goals.js), and whoever has the most goal points
 * (score breaks a tie) is named the period's leader. Then the game simply carries on.
 */
export function periodRound(state, ruleset, events) {
  if (!playsOn(state) || state.period) return;
  const last = theatreTurns(ruleset);
  if (!last || state.turn < last) return;
  let best = null;
  for (const id of state.seatOrder) {
    const f = state.factions.find((x) => x.id === id);
    if (!f?.alive || f.minor) continue;
    const k = [goalTotal(state, f.id), scoreOf(state, ruleset, f.id)];
    if (!best || k[0] > best.k[0] || (k[0] === best.k[0] && k[1] > best.k[1])) best = { id: f.id, k };
  }
  state.period = { closed: state.turn, leader: best?.id ?? null, points: best?.k[0] ?? 0 };
  events.push({ type: 'periodClosed', faction: best?.id ?? null, points: best?.k[0] ?? 0, global: true });
}
