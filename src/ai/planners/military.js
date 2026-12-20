// Military planner: when to go to war, and a threat map for everyone else.
//
// War: every few turns (from minTurnForWar), against a faction it has met,
// when its own fighting power is at least declareWarMinStrengthRatio times
// what it can see of theirs (bolder leaders need less), and only one war at
// a time (military.maxWars in data). Threat map: for each hex, the strength of enemy units at war with
// it that could reach it next turn.

import { atWar, areFriends } from '../../sim/index.js';
import { weightsOf, personalityOf, militaryPower, dist, runawayLeader } from '../evaluate.js';
import { goalWarPull } from './goals.js';

export function threatMap(world, view, ruleset) {
  const enemies = view.units.filter((u) => u.faction !== view.me && atWar(world, view.me, u.faction));
  return (tile) => {
    let t = 0;
    for (const u of enemies) {
      const def = ruleset.units[u.type];
      if (ruleset.unitClasses[def.class]?.civilian) continue;
      if (dist(view.map, u.tile, tile) <= (def.moves ?? 2) + Math.max(1, def.range ?? 0)) t += Math.max(def.strength, def.rangedStrength ?? 0) * (u.hp / 100);
    }
    return t;
  };
}

export function considerWar(world, view, ruleset, memory) {
  const w = weightsOf(ruleset, 'military');
  const th = weightsOf(ruleset, 'thresholds');
  if (view.turn < (w.minTurnForWar ?? 30) || view.turn - (memory.warCheck ?? -99) < (w.warCheckEvery ?? 5)) return null;
  memory.warCheck = view.turn;
  const others = view.factions.filter((f) => f.id !== view.me && f.alive);
  const wars = others.filter((f) => atWar(world, view.me, f.id)).length;
  if (wars >= (w.maxWars ?? 1)) return null;
  const mine = militaryPower(ruleset, view.units.filter((u) => u.faction === view.me));
  const bold = personalityOf(ruleset, view).boldness;
  const need = (th.declareWarMinStrengthRatio ?? 1.4) / Math.max(0.3, bold);
  const pathBoost = memory.path === 'conquest' || memory.path === 'sandbox' ? 0.85 : 1.15;
  // Difficulty as skill: a skilled AI turns on the runaway leader (military.runawayPull), and
  // an easy one needs a far bigger edge before it attacks the player (military.humanWarNeed).
  const leader = (w.runawayPull ?? 0) ? runawayLeader(view, w.runawayShare ?? 1.5) : null;
  let best = null;
  for (const f of others) {
    if (atWar(world, view.me, f.id) || areFriends(world, view.me, f.id)) continue;
    // December 2026: no war without a real reason (a casus belli beyond a formal warning).
    if (view.casusBelli && !(view.casusBelli[f.id] ?? []).some((c) => c.id !== 'formalWar')) continue;
    const theirCities = view.cities.filter((c) => c.faction === f.id);
    if (!theirCities.length) continue; // not met
    const theirs = militaryPower(ruleset, view.units.filter((u) => u.faction === f.id)) + theirCities.length * 12;
    // H3: a minor power is worth more as a friend; attacking one needs a bigger edge (data: minors.warNeed).
    const ratio = (mine / Math.max(1, theirs) / (f.minor ? (weightsOf(ruleset, 'minors').warNeed ?? 1) : 1)) * goalWarPull(ruleset, memory, f.civ);
    const pull = f.id === leader ? 1 + (w.runawayPull ?? 0) : 1;
    const humanNeed = f.kind === 'human' ? (w.humanWarNeed ?? 1) : 1;
    if (ratio * pull >= need * pathBoost * humanNeed && (!best || ratio * pull > best.ratio)) best = { target: f.id, ratio: ratio * pull };
  }
  if (!best) return null;
  // Denounce first (diplomacy planner), then declare once the warning has stood a few turns,
  // so the war is a formal one rather than a surprise (data: military.warnBeforeWar).
  const warnTurns = w.warnBeforeWar ?? 0;
  if (warnTurns > 0 && view.diplomacy) {
    const said = view.diplomacy.denounced?.[`${view.me}>${best.target}`];
    if (said === undefined || view.turn - said < warnTurns) {
      memory.warPlan = best.target;
      memory.warCheck = view.turn - (w.warCheckEvery ?? 5) + 1;
      return null;
    }
  }
  memory.warPlan = null;
  return { cmd: { type: 'declareWar', faction: view.me, target: best.target }, score: best.ratio, reasonKey: 'ai.reason.war', params: { target: best.target, ratio: Math.round(best.ratio * 10) / 10 } };
}
