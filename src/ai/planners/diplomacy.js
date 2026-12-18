// Diplomacy planner (phase 12, section 3.11). One command at a time:
//   1. answer offers made to us, with the same evaluateDeal the screen uses;
//   2. at war and losing, after the war has run a while: offer peace, adding
//      gold if they would otherwise say no;
//   3. befriend those we like (open borders, defensive pact, alliance);
//   4. denounce those we dislike most, which also turns a planned war into a
//      formal one rather than a surprise attack.
// December 2026, leaders that come to you: friendship before alliances (with a type that
// suits the leader's situation), trades of a spare luxury, calls for help against an enemy,
// and demands of tribute from a weaker neighbour it dislikes.
// Every threshold and pause lives in ai/weights.json ("diplomacy").

import { evaluateDeal, dealProblem, atWar, statusOf, pairKey, COMMANDS, areFriends, keptCopies, receivedResources, eraOf } from '../../sim/index.js';
import { weightsOf, militaryPower, runawayLeader } from '../evaluate.js';

const ok = (world, ruleset, cmd) => COMMANDS[cmd.type].validate(world, cmd, ruleset) === null;

export function nextDiplomacy(world, view, ruleset, memory) {
  if (!ruleset.diplomacy || !view.diplomacy) return null;
  const w = weightsOf(ruleset, 'diplomacy');
  const me = view.me;
  const ops = view.opinions ?? {};
  memory.dip ??= {};
  const recently = (key, gap) => view.turn - (memory.dip[key] ?? -999) < gap;

  // 1. Offers to us.
  for (const deal of view.diplomacy.deals.filter((x) => x.to === me)) {
    const { value } = evaluateDeal(world, ruleset, me, deal, { opinion: ops[deal.from]?.mine?.total ?? 0 });
    const cmd = { type: 'answerDeal', faction: me, deal: deal.id, accept: value > 0 };
    if (ok(world, ruleset, cmd)) return { cmd, score: value, reasonKey: value > 0 ? 'ai.reason.acceptDeal' : 'ai.reason.refuseDeal', params: { target: deal.from } };
  }

  const others = view.factions.filter((f) => f.id !== me && f.alive && ops[f.id]);
  const pending = (to) => view.diplomacy.deals.some((x) => x.from === me && x.to === to);

  // 2. Peace when losing.
  for (const f of others) {
    if (!atWar(world, me, f.id) || pending(f.id) || recently(`peace:${f.id}`, w.peaceEvery ?? 5)) continue;
    const since = view.diplomacy.warSince?.[pairKey(me, f.id)] ?? 0;
    if (view.turn - since < (w.minWarTurns ?? 10)) continue;
    const offer = { from: me, to: f.id, give: [{ type: 'peace' }], get: [] };
    const mine = evaluateDeal(world, ruleset, me, offer, { opinion: ops[f.id].mine.total }).value;
    if (mine <= (w.peaceWantAbove ?? 0)) continue;
    const theirs = evaluateDeal(world, ruleset, f.id, offer, { opinion: ops[f.id].theirs.total }).value;
    if (theirs <= 0) {
      const gold = Math.min(Math.floor((view.stocks?.gold ?? 0) * (w.peaceGoldShare ?? 0.5)), Math.ceil(-theirs) + 5);
      if (gold > 0 && gold >= -theirs) offer.give.push({ type: 'gold', amount: gold });
    }
    if (dealProblem(world, ruleset, offer)) continue;
    memory.dip[`peace:${f.id}`] = view.turn;
    const cmd = { type: 'proposeDeal', faction: me, target: f.id, give: offer.give, get: [] };
    if (ok(world, ruleset, cmd)) return { cmd, score: mine, reasonKey: 'ai.reason.offerPeace', params: { target: f.id } };
  }

  // 3. Friendship, then the best treaty both sides should want (alliances need friendship).
  const leader = (w.coalition ?? 0) ? runawayLeader(view, w.runawayShare ?? 1.5) : null;
  const allianceType = () => {
    if (others.some((f) => atWar(world, me, f.id))) return 'military';
    const order = w.allianceOrder ?? ['research', 'economic', 'cultural', 'religious', 'military'];
    return order.find((t) => ruleset.allianceTypes?.[t]) ?? null;
  };
  for (const f of others.slice().sort((a, b) => ops[b.id].mine.total - ops[a.id].mine.total || (a.id < b.id ? -1 : 1))) {
    if (atWar(world, me, f.id) || pending(f.id) || recently(`friend:${f.id}`, w.friendEvery ?? 10)) continue;
    const status = statusOf(world, me, f.id);
    const kinds = [...(areFriends(world, me, f.id) ? [] : ['friendship']), 'alliance', 'defensivePact', 'openBorders'];
    for (const kind of kinds) {
      if (kind !== 'friendship' && (status === kind || status === 'alliance' || (status === 'defensivePact' && kind === 'openBorders'))) break;
      const item = kind === 'alliance' ? { type: kind, alliance: allianceType() ?? undefined } : { type: kind };
      if (kind === 'alliance' && !item.alliance) delete item.alliance;
      const offer = { from: me, to: f.id, give: [item], get: [] };
      if (dealProblem(world, ruleset, offer)) continue;
      const mine = evaluateDeal(world, ruleset, me, offer, { opinion: ops[f.id].mine.total }).value;
      const theirs = evaluateDeal(world, ruleset, f.id, offer, { opinion: ops[f.id].theirs.total }).value;
      // Difficulty as skill: no friendship or treaty with the runaway leader (diplomacy.coalition).
      if (f.id === leader) break;
      if (mine > (w.friendWantAbove ?? 10) && theirs > 0) {
        memory.dip[`friend:${f.id}`] = view.turn;
        const cmd = { type: 'proposeDeal', faction: me, target: f.id, give: offer.give, get: [] };
        if (ok(world, ruleset, cmd)) return { cmd, score: mine, reasonKey: 'ai.reason.offerTreaty', params: { target: f.id, treaty: kind } };
      }
    }
  }

  // 3b. Trade a spare luxury for one of theirs, or for a little gold each turn.
  const luxuries = Object.entries(ruleset.resources ?? {}).filter(([, r]) => r.class === 'luxury').map(([id]) => id);
  const traders = view.traders ?? {};
  const has = (f, id) => (f === me ? keptCopies(world, ruleset, me, id) > 0 || receivedResources(world, me).includes(id) : (traders[f]?.has ?? luxuries).includes(id));
  const spare = luxuries.filter((id) => keptCopies(world, ruleset, me, id) >= 2);
  for (const f of others.filter((x) => !x.minor && !atWar(world, me, x.id) && !pending(x.id) && !recently(`trade:${x.id}`, w.tradeEvery ?? 15))) {
    const give = spare.find((id) => !has(f.id, id));
    if (!give) continue;
    const theirSpare = luxuries.find((id) => (traders[f.id]?.spare ?? []).includes(id) && !has(me, id));
    for (const get of [theirSpare ? [{ type: 'resource', resource: theirSpare }] : null, [{ type: 'goldPerTurn', amount: w.luxuryPrice ?? 2 }], [{ type: 'goldPerTurn', amount: 1 }]].filter(Boolean)) {
      const offer = { from: me, to: f.id, give: [{ type: 'resource', resource: give }], get };
      if (dealProblem(world, ruleset, offer)) continue;
      const mine = evaluateDeal(world, ruleset, me, offer, { opinion: ops[f.id].mine.total }).value;
      const theirs = evaluateDeal(world, ruleset, f.id, offer, { opinion: ops[f.id].theirs.total }).value;
      if (mine <= 0 || theirs <= 0) continue;
      memory.dip[`trade:${f.id}`] = view.turn;
      const cmd = { type: 'proposeDeal', faction: me, target: f.id, give: offer.give, get, kind: 'offer' };
      if (ok(world, ruleset, cmd)) return { cmd, score: mine, reasonKey: 'ai.reason.offerTrade', params: { target: f.id } };
    }
  }

  // 3c. A call for help: ask a friend (or someone who dislikes our enemy) to join a war.
  for (const enemy of others.filter((x) => atWar(world, me, x.id) && !x.minor)) {
    for (const f of others.filter((x) => x.id !== enemy.id && !x.minor && !atWar(world, me, x.id) && !atWar(world, x.id, enemy.id) && !pending(x.id))) {
      if (recently(`request:${f.id}`, w.requestEvery ?? 20)) continue;
      if (!areFriends(world, me, f.id) && ops[f.id].mine.total < (w.requestLikeAbove ?? 8)) continue;
      const offer = { from: me, to: f.id, give: [{ type: 'jointWar', target: enemy.id }], get: [] };
      if (dealProblem(world, ruleset, offer)) continue;
      memory.dip[`request:${f.id}`] = view.turn;
      const cmd = { type: 'proposeDeal', faction: me, target: f.id, give: offer.give, get: [], kind: 'request' };
      if (ok(world, ruleset, cmd)) return { cmd, score: 5, reasonKey: 'ai.reason.request', params: { target: f.id, enemy: enemy.id } };
    }
  }

  // 3d. A demand for tribute from a much weaker neighbour we dislike.
  const myPower = militaryPower(ruleset, view.units.filter((u) => u.faction === me));
  for (const f of others.filter((x) => !x.minor && !atWar(world, me, x.id) && !areFriends(world, me, x.id) && !pending(x.id))) {
    if (recently(`demand:${f.id}`, w.demandEvery ?? 30) || ops[f.id].mine.total > (w.demandBelow ?? -4)) continue;
    const theirs = militaryPower(ruleset, view.units.filter((u) => u.faction === f.id)) + view.cities.filter((c) => c.faction === f.id).length * 12;
    if (!view.cities.some((c) => c.faction === f.id) || myPower < theirs * (w.demandPowerRatio ?? 1.6)) continue;
    let era = 0;
    try { era = Object.keys(ruleset.eras ?? {}).indexOf(eraOf(world, ruleset, me)); } catch { era = 0; }
    // No more than half of what they hold (their treasury shows in the deal screen).
    const amount = Math.floor(Math.min((w.demandGold ?? 40) + Math.max(0, era) * (w.demandGoldPerEra ?? 30), (view.diplomacy.gold?.[f.id] ?? 0) * (w.demandShare ?? 0.5)) / 5) * 5;
    if (amount < (w.demandMin ?? 20)) continue;
    const offer = { from: me, to: f.id, give: [], get: [{ type: 'gold', amount }] };
    if (dealProblem(world, ruleset, offer)) continue;
    memory.dip[`demand:${f.id}`] = view.turn;
    const cmd = { type: 'proposeDeal', faction: me, target: f.id, give: [], get: offer.get, kind: 'demand' };
    if (ok(world, ruleset, cmd)) return { cmd, score: 3, reasonKey: 'ai.reason.demand', params: { target: f.id } };
  }

  // 4. Denounce the one we dislike most, or the one we mean to fight.
  const target = memory.warPlan && !atWar(world, me, memory.warPlan) ? memory.warPlan : null;
  const worst = others.filter((f) => !atWar(world, me, f.id)).sort((a, b) => ops[a.id].mine.total - ops[b.id].mine.total)[0];
  for (const f of [target && others.find((x) => x.id === target), worst].filter(Boolean)) {
    if (f.id !== target && ops[f.id].mine.total > (w.denounceBelow ?? -15)) continue;
    if (recently(`denounce:${f.id}`, 20)) continue;
    memory.dip[`denounce:${f.id}`] = view.turn;
    const cmd = { type: 'denounce', faction: me, target: f.id };
    if (ok(world, ruleset, cmd)) return { cmd, score: -ops[f.id].mine.total, reasonKey: 'ai.reason.denounce', params: { target: f.id } };
  }
  return null;
}
