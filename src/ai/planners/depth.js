// The computer players and the depth pass's systems (docs/DEPTH.md): governors, great people
// and, as they arrive, envoys, ages and the congress. Each returns one choice
// { cmd, reasonKey, params } or null; the controller checks it against the rules first.
//
// Governors: the computer appoints in an order that follows its grand strategy, promotes the
// governors it has (cheapest tier first), and sends each to its biggest city without one, the
// one with his district first. Great people: it patronises when it can afford the points it
// lacks and still keep its reserve.

import { titlesFree, promotionsOpen, greatKinds, patronPrice, greatCost, dedicationsOpen, votesCost, scoreOf, mayRecruit, prophetFounding, prophetKind, pantheonOf } from '../../sim/index.js';
import { weightsOf } from '../evaluate.js';

/** Which governors to appoint first, by grand strategy (weights may reorder them). */
const ORDER = {
  conquest: ['castellan', 'steward', 'master_builder', 'treasurer', 'scholar', 'abbot', 'ambassador'],
  domination: ['castellan', 'steward', 'master_builder', 'treasurer', 'scholar', 'abbot', 'ambassador'],
  science: ['scholar', 'steward', 'master_builder', 'treasurer', 'ambassador', 'castellan', 'abbot'],
  culture: ['scholar', 'steward', 'ambassador', 'treasurer', 'master_builder', 'abbot', 'castellan'],
  religious: ['abbot', 'steward', 'treasurer', 'scholar', 'master_builder', 'castellan', 'ambassador'],
};
const DEFAULT = ['steward', 'treasurer', 'master_builder', 'scholar', 'castellan', 'abbot', 'ambassador'];

export function nextGovernor(world, view, ruleset, memory) {
  if (!view.governors && !Object.keys(ruleset.governors ?? {}).length) return null;
  const me = view.me;
  const mine = view.governors?.list ?? {};
  const order = (weightsOf(ruleset, 'governors').order?.[memory.path] ?? ORDER[memory.path] ?? DEFAULT).filter((id) => ruleset.governors?.[id]);
  for (const id of Object.keys(ruleset.governors)) if (!order.includes(id)) order.push(id);
  const free = titlesFree(world, me);
  if (free > 0) {
    // A new governor while fewer than half are appointed, else promote the first one that can be.
    const appointed = order.filter((id) => mine[id]);
    const fresh = order.find((id) => !mine[id]);
    if (fresh && appointed.length < Math.ceil(order.length / 2)) return { cmd: { type: 'appointGovernor', faction: me, governor: fresh }, reasonKey: 'ai.reason.governor', params: { governor: fresh } };
    for (const id of appointed) {
      const open = promotionsOpen(world, ruleset, me, id);
      if (open.length) return { cmd: { type: 'promoteGovernor', faction: me, governor: id, promotion: open[0] }, reasonKey: 'ai.reason.governorPromoted', params: { governor: id, promotion: open[0] } };
    }
    if (fresh) return { cmd: { type: 'appointGovernor', faction: me, governor: fresh }, reasonKey: 'ai.reason.governor', params: { governor: fresh } };
  }
  // Send an idle governor to the best city without one.
  const taken = new Set(Object.values(mine).map((g) => g.city).filter((c) => c !== null));
  for (const id of order) {
    const g = mine[id];
    if (!g || g.city !== null) continue;
    const trade = ruleset.governors[id].district;
    const cities = view.cities.filter((c) => c.faction === me && !taken.has(c.id));
    if (!cities.length) return null;
    const score = (c) => c.pop * 10 + (trade && (c.districts ?? []).some((d) => d.built && (d.id === trade || ruleset.districts?.[d.id]?.replaces === trade)) ? 40 : 0) + (c.capital ? 5 : 0);
    const best = cities.slice().sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1))[0];
    return { cmd: { type: 'assignGovernor', faction: me, governor: id, city: best.id }, reasonKey: 'ai.reason.governorSent', params: { governor: id, city: best.name } };
  }
  return null;
}

export function nextPatronage(world, view, ruleset) {
  if (!view.greatPeople) return null;
  const reserve = weightsOf(ruleset, 'economy').goldReserve ?? 60;
  for (const kind of greatKinds(ruleset)) {
    const price = patronPrice(world, ruleset, view.me, kind);
    if (!price || !price.short || !mayRecruit(world, ruleset, view.me, kind)) continue;
    // December 2026: with faith to spare and no religion yet, buy the Great Prophet who founds one.
    if (prophetFounding(ruleset) && kind === prophetKind(ruleset) && pantheonOf(world, view.me) && (view.stocks?.faith ?? 0) >= price.faith) {
      return { cmd: { type: 'patronGreatPerson', faction: view.me, kind, with: 'faith' }, reasonKey: 'ai.reason.patron', params: { person: price.person, price: price.faith } };
    }
    // Otherwise only to close a gap, never to buy a great person from scratch.
    if (price.short > greatCost(world, ruleset, ruleset.greatPeople[price.person]) * (weightsOf(ruleset, 'governors').patronShare ?? 0.35)) continue;
    if (price.gold > 0 && (view.stocks?.gold ?? 0) - price.gold >= reserve * 2) {
      return { cmd: { type: 'patronGreatPerson', faction: view.me, kind, with: 'gold' }, reasonKey: 'ai.reason.patron', params: { person: price.person, price: price.gold } };
    }
    if (price.faith > 0 && (view.stocks?.faith ?? 0) - price.faith >= 150) {
      return { cmd: { type: 'patronGreatPerson', faction: view.me, kind, with: 'faith' }, reasonKey: 'ai.reason.patron', params: { person: price.person, price: price.faith } };
    }
  }
  return null;
}

/** Dedications by grand strategy, best first (docs/DEPTH.md 6); a dark age looks inward first. */
const DEDICATE = {
  conquest: ['to_arms', 'monumentality', 'reform_the_coinage'],
  domination: ['to_arms', 'monumentality', 'reform_the_coinage'],
  science: ['free_inquiry', 'monumentality', 'reform_the_coinage'],
  culture: ['pen_brush_voice', 'monumentality', 'free_inquiry'],
  religious: ['exodus_of_the_faithful', 'monumentality', 'pen_brush_voice'],
};

export function nextDedication(world, view, ruleset, memory) {
  const open = dedicationsOpen(world, ruleset, view.me);
  if (!open.length) return null;
  const order = [...(view.age?.age === 'dark' ? ['isolationism', 'robber_barons'] : []), ...(weightsOf(ruleset, 'governors').dedications?.[memory.path] ?? DEDICATE[memory.path] ?? ['monumentality', 'reform_the_coinage', 'free_inquiry'])];
  const pick = order.find((id) => open.includes(id)) ?? open[0];
  return { cmd: { type: 'chooseDedication', faction: view.me, dedication: pick }, reasonKey: 'ai.reason.dedication', params: { dedication: pick } };
}

/** How good a list of effects is for whoever gets them (positive is good): a rough sum. */
function worth(effects, memory) {
  let n = 0;
  for (const e of effects ?? []) {
    const a = e.amount ?? 0;
    if (e.effect === 'costPercent') n += -a * (e.target === 'landUnits' && ['conquest', 'domination'].includes(memory.path) ? 1.5 : 1);
    else if (e.effect === 'yieldPercent') n += a * (e.yield === 'science' && memory.path === 'science' ? 1.5 : e.yield === 'culture' && memory.path === 'culture' ? 1.5 : e.yield === 'faith' && memory.path === 'religious' ? 1.5 : 1);
    else if (e.effect === 'tradeRouteYield') n += a * 4;
    else if (e.effect === 'amenityBonus') n += a * 8;
    else n += a;
  }
  return n;
}

/**
 * World Congress votes (docs/DEPTH.md 7): the option better for us; aimed at a civ, a good thing
 * for ourselves and a bad one for the leading rival. Extra votes when favour is plentiful.
 */
export function nextVote(world, view, ruleset, memory) {
  const session = view.congress?.session;
  if (!session) return null;
  const favour = view.congress.favour?.[view.me] ?? 0;
  for (const r of session.resolutions) {
    if (r.votes?.[view.me]) continue;
    const def = ruleset.resolutions?.[r.id];
    if (!def) continue;
    let option = 'A';
    let target;
    if (def.target) {
      const rivals = view.factions.filter((f) => f.alive && !f.minor && f.id !== view.me);
      const leader = rivals.sort((a, b) => (scoreOf(world, ruleset, b.id) - scoreOf(world, ruleset, a.id)) || (a.id < b.id ? -1 : 1))[0];
      const a = worth(def.options.A.target, memory);
      const b = worth(def.options.B.target, memory);
      // A good option goes to ourselves, a bad one to the leader.
      if (Math.max(a, b) > 0 && (Math.max(a, b) >= -Math.min(a, b) || !leader)) { option = a >= b ? 'A' : 'B'; target = view.me; } else { option = a <= b ? 'A' : 'B'; target = leader?.id ?? view.me; }
    } else {
      option = worth(def.options.B.everyone, memory) > worth(def.options.A.everyone, memory) ? 'B' : 'A';
    }
    let votes = 1;
    while (votes < (ruleset.tuning?.congress?.maxVotes ?? 5) && votesCost(ruleset, votes + 1) <= favour * (weightsOf(ruleset, 'governors').favourShare ?? 0.5)) votes += 1;
    return { cmd: { type: 'castVotes', faction: view.me, resolution: r.id, option, votes, ...(target ? { target } : {}) }, reasonKey: 'ai.reason.vote', params: { resolution: r.id, option, votes } };
  }
  return null;
}
