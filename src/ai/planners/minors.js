// Minor powers planner (historical theatres H3, docs/THEATRES.md section 5.4).
//
// For a major power: court the minor powers worth having (gifts of gold when it would win or
// keep the patronage, valued by the minor's type) and protect them (declare war on whoever
// attacks a minor we are patron of, when strong enough). For a minor power: answer offers,
// but never make peace with an enemy of its patron.
// Every number lives in ai/weights.json ("minors").

import { atWar, evaluateDeal, COMMANDS } from '../../sim/index.js';
import { weightsOf, militaryPower } from '../evaluate.js';

const ok = (world, ruleset, cmd) => COMMANDS[cmd.type].validate(world, cmd, ruleset) === null;

/** The best gift to a minor power this turn, or a war to protect one, or null. */
export function nextCourtship(world, view, ruleset, memory) {
  if (!view.minors) return null;
  const w = weightsOf(ruleset, 'minors');
  const t = ruleset.tuning?.minors ?? {};
  const me = view.me;
  memory.court ??= {};

  // Protect: someone at war with a minor we are patron of, and not yet at war with us.
  for (const [mid, m] of Object.entries(view.minors)) {
    if (m.patron !== me || !view.factions.find((f) => f.id === mid)?.alive) continue;
    for (const f of view.factions) {
      if (f.id === me || f.id === mid || f.minor || !f.alive || !atWar(world, mid, f.id) || atWar(world, me, f.id)) continue;
      if (m.joined.includes(f.id)) continue;
      const mine = militaryPower(ruleset, view.units.filter((u) => u.faction === me));
      const theirs = militaryPower(ruleset, view.units.filter((u) => u.faction === f.id)) + view.cities.filter((c) => c.faction === f.id).length * 12;
      if (mine < theirs * (w.protectStrength ?? 1)) continue;
      const cmd = { type: 'declareWar', faction: me, target: f.id };
      if (ok(world, ruleset, cmd)) return { cmd, score: mine / Math.max(1, theirs), reasonKey: 'ai.reason.protectMinor', params: { minor: m.id, target: f.id } };
    }
  }

  // Envoys (docs/DEPTH.md 5): send each one where it counts most.
  if (ruleset.tuning?.envoys) return envoyChoice(world, view, ruleset, w);

  // Court: one gift every few turns, to the minor where gold buys the most.
  if (view.turn - (memory.court.last ?? -99) < (w.courtEvery ?? 3)) return null;
  const spare = (view.stocks?.gold ?? 0) - (w.giftReserve ?? 80);
  if (spare < (t.minGift ?? 10)) return null;
  const at = t.patronAt ?? 30;
  const per = t.influencePerGold ?? 0.5;
  let best = null;
  for (const [mid, m] of Object.entries(view.minors)) {
    if (!view.factions.find((f) => f.id === mid)?.alive || atWar(world, me, mid)) continue;
    if (!view.cities.some((c) => c.faction === mid)) continue; // not yet found
    const mineNow = m.influence[me] ?? 0;
    const rivals = Object.entries(m.influence).filter(([f]) => f !== me).map(([, v]) => v);
    const top = Math.max(0, ...rivals);
    // The influence we need: to become patron (beat the threshold and outbid), or to stay
    // comfortably ahead when a rival is close.
    const keep = (w.keepMargin ?? 10);
    const need = m.patron === me
      ? Math.max(0, Math.max(at + keep, top + (t.outbidBy ?? 10) + 5) - mineNow) * (mineNow < at + keep / 2 || top + (t.outbidBy ?? 10) > mineNow ? 1 : 0)
      : Math.max(at, m.patron ? (m.influence[m.patron] ?? 0) + (t.outbidBy ?? 10) : top + 1) - mineNow;
    if (need <= 0) continue;
    const gold = Math.max(t.minGift ?? 10, Math.ceil(need / per));
    if (gold > Math.min(spare, w.maxGift ?? 120)) continue;
    const type = ruleset.minors?.[m.id]?.type;
    const value = (w.typeValue?.[type] ?? 1) * 100 / gold;
    if (!best || value > best.value) best = { mid, gold, value, id: m.id };
  }
  if (!best) return null;
  const cmd = { type: 'giftMinor', faction: me, minor: best.mid, gold: best.gold };
  if (!ok(world, ruleset, cmd)) return null;
  memory.court.last = view.turn;
  return { cmd, score: best.value, reasonKey: 'ai.reason.giftMinor', params: { minor: best.id, gold: best.gold } };
}

/**
 * Where to send an envoy: to become suzerain (or stay one when a rival is close), to reach the
 * next bonus tier (1, 3, 6), weighed by how much this faction values the city-state's type.
 */
function envoyChoice(world, view, ruleset, w) {
  if ((view.envoys?.tokens ?? 0) < 1) return null;
  const me = view.me;
  const at = ruleset.tuning.envoys.suzerainAt ?? 3;
  const tiers = (ruleset.tuning.envoys.tiers ?? []).map((t) => t.at);
  let best = null;
  for (const [mid, m] of Object.entries(view.minors)) {
    const cmd = { type: 'sendEnvoy', faction: me, minor: mid };
    if (!ok(world, ruleset, cmd)) continue;
    const mine = m.influence[me] ?? 0;
    const top = Math.max(0, ...Object.entries(m.influence).filter(([f]) => f !== me).map(([, v]) => v));
    let score = (w.typeValue?.[ruleset.minors?.[m.id]?.type] ?? 1);
    if (tiers.includes(mine + 1)) score += 2;
    if (m.patron !== me && mine + 1 >= at && mine + 1 > top) score += 5;
    if (m.patron === me && top >= mine - 1) score += 4;
    if (m.patron !== me && top > mine + 3) score -= 2;
    if (!best || score > best.score) best = { cmd, score, id: m.id };
  }
  return best ? { cmd: best.cmd, score: best.score, reasonKey: 'ai.reason.envoy', params: { minor: best.id } } : null;
}

/** A minor power's answers to offers: as anyone would, but no peace with its patron's enemies. */
export function minorAnswer(world, view, ruleset) {
  const m = view.minors?.[view.me];
  for (const deal of view.diplomacy?.deals?.filter((x) => x.to === view.me) ?? []) {
    const peace = [...deal.give, ...deal.get].some((i) => i.type === 'peace');
    const value = peace && m?.joined.includes(deal.from) ? -1 : evaluateDeal(world, ruleset, view.me, deal, { opinion: view.opinions?.[deal.from]?.mine?.total ?? 0 }).value;
    const cmd = { type: 'answerDeal', faction: view.me, deal: deal.id, accept: value > 0 };
    if (ok(world, ruleset, cmd)) return { cmd, score: value, reasonKey: value > 0 ? 'ai.reason.acceptDeal' : 'ai.reason.refuseDeal', params: { target: deal.from } };
  }
  return null;
}
