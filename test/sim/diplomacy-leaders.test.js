// December 2026: friendships, alliance types that level up, deals answered at once with
// counter-offers, demands and calls for help, shared maps and cities ceded in a deal.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset } from './fixtures.js';
import { createGame, applyCommand, opinionOf, statusOf, areFriends, allianceLevel, counterOffer, evaluateDeal, effectsFor } from '../../src/sim/index.js';
import { pairKey } from '../../src/sim/diplomacy.js';

function game(kinds = ['human', 'ai', 'ai']) {
  const s = createGame(ruleset, { seed: 5, fog: 'on', players: kinds.map((kind) => ({ kind })), map: { size: 'small', type: 'continents' } });
  const ids = s.factions.filter((f) => !f.minor).map((f) => f.id);
  for (const a of ids) for (const b of ids) if (a < b && !s.diplomacy.met.includes(pairKey(a, b))) s.diplomacy.met.push(pairKey(a, b));
  return s;
}
function as(state, faction, cmd) {
  const s = { ...state, seatIndex: state.seatOrder.indexOf(faction) };
  const r = applyCommand(s, { ...cmd, faction }, ruleset);
  return r.ok ? { state: r.state, events: r.events } : { error: r.error.code };
}
const reason = (s, holder, about, id) => opinionOf(s, ruleset, holder, about).reasons.find((r) => r.id === id)?.amount ?? 0;

test('friends cannot go to war; an alliance needs friendship and levels up with its effects', () => {
  let s = game(['human', 'human', 'ai']);
  s = as(s, 'f0', { type: 'proposeDeal', target: 'f1', give: [{ type: 'friendship' }], get: [] }).state;
  s = as(s, 'f1', { type: 'answerDeal', deal: s.diplomacy.deals[0].id, accept: true }).state;
  assert.ok(areFriends(s, 'f0', 'f1'));
  assert.ok(reason(s, 'f1', 'f0', 'friends') > 0);
  assert.equal(as(s, 'f0', { type: 'declareWar', target: 'f1' }).error, 'friends');
  s = as(s, 'f0', { type: 'proposeDeal', target: 'f1', give: [{ type: 'alliance', alliance: 'research' }], get: [] }).state;
  s = as(s, 'f1', { type: 'answerDeal', deal: s.diplomacy.deals[0].id, accept: true }).state;
  assert.equal(statusOf(s, 'f0', 'f1'), 'alliance');
  assert.equal(allianceLevel(s, ruleset, 'f0', 'f1'), 1);
  const sci = (st, f) => effectsFor(st, ruleset, f).filter((e) => e.source?.kind === 'alliance').reduce((n, e) => n + (e.yield === 'science' ? e.amount : 0), 0);
  assert.equal(sci(s, 'f0'), ruleset.allianceTypes.research.levels[0].effects[0].amount);
  assert.equal(sci(s, 'f1'), sci(s, 'f0'), 'both allies');
  const t = { ...s, turn: s.turn + ruleset.tuning.diplomacy.allianceLevelTurns * 5 };
  assert.equal(allianceLevel(t, ruleset, 'f0', 'f1'), ruleset.allianceTypes.research.levels.length, 'capped at the top level');
  assert.ok(sci(t, 'f0') > sci(s, 'f0'));
  // Denouncing a friend ends the friendship and everyone remembers.
  const d = as(s, 'f0', { type: 'denounce', target: 'f1' }).state;
  assert.ok(!areFriends(d, 'f0', 'f1'));
  assert.ok(reason(d, 'f2', 'f0', 'betrayedFriend') < 0);
});

test('a computer leader answers at once; a refusal can come back as a counter-offer that pays', () => {
  let s = game();
  s.factions[0].stocks.gold = 400;
  // Free gold: accepted straight away, nothing left waiting.
  let r = as(s, 'f0', { type: 'proposeDeal', target: 'f1', give: [{ type: 'gold', amount: 50 }], get: [] });
  assert.ok(r.events.some((e) => e.type === 'dealAccepted'));
  assert.equal(r.state.diplomacy.deals.length, 0);
  // Asking for their gold for nothing: refused; the counter, if any, is something they would take.
  s = r.state;
  s.factions[1].stocks.gold = 300;
  r = as(s, 'f0', { type: 'proposeDeal', target: 'f1', give: [], get: [{ type: 'gold', amount: 100 }] });
  assert.ok(r.events.some((e) => e.type === 'dealRefused'));
  for (const deal of r.state.diplomacy.deals) {
    assert.equal(deal.kind, 'counter');
    assert.equal(deal.from, 'f1');
    assert.ok(evaluateDeal(r.state, ruleset, 'f1', deal).value > 0);
  }
  // counterOffer is deterministic and never returns a deal the holder would refuse.
  const ask = { from: 'f0', to: 'f1', give: [{ type: 'openBorders' }], get: [{ type: 'gold', amount: 80 }] };
  const a = counterOffer(s, ruleset, 'f1', ask);
  assert.deepEqual(counterOffer(s, ruleset, 'f1', ask), a);
  if (a) assert.ok(evaluateDeal(s, ruleset, 'f1', a).value > 0);
});

test('demands: fear of a stronger neighbour, and refusing is remembered', () => {
  let s = game(['ai', 'human', 'ai']);
  s.factions[1].stocks.gold = 200;
  const start = Object.values(s.units).find((u) => u.faction === 'f0').tile;
  const demand = { from: 'f0', to: 'f1', give: [], get: [{ type: 'gold', amount: 60 }], kind: 'demand' };
  const before = evaluateDeal(s, ruleset, 'f1', demand, { opinion: 0 }).value;
  for (let i = 0; i < 12; i += 1) s.units[`x${i}`] = { id: `x${i}`, type: 'swordsman', faction: 'f0', tile: start, hp: 100, moves: 0, activity: null, goto: null, xp: 0, promotions: [] };
  const after = evaluateDeal(s, ruleset, 'f1', demand, { opinion: 0 }).value;
  assert.ok(after > before, 'a big army makes paying look better');
  s = as(s, 'f0', { type: 'proposeDeal', target: 'f1', give: [], get: demand.get, kind: 'demand' }).state;
  const d = s.diplomacy.deals.find((x) => x.kind === 'demand');
  assert.ok(d, 'a demand to a human waits for an answer');
  const no = as(s, 'f1', { type: 'answerDeal', deal: d.id, accept: false }).state;
  assert.ok(reason(no, 'f0', 'f1', 'refusedDemand') < 0);
  const yes = as(s, 'f1', { type: 'answerDeal', deal: d.id, accept: true }).state;
  assert.equal(yes.factions[1].stocks.gold, 140);
  assert.ok(reason(yes, 'f0', 'f1', 'metDemand') > 0);
});

test('shared maps reveal explored land; a city can change hands, never a capital', () => {
  let s = game(['human', 'human', 'ai']);
  const unseen = s.fog.f1.filter((f) => f === 0).length;
  s = as(s, 'f0', { type: 'proposeDeal', target: 'f1', give: [{ type: 'shareMaps' }], get: [] }).state;
  s = as(s, 'f1', { type: 'answerDeal', deal: s.diplomacy.deals[0].id, accept: true }).state;
  assert.ok(s.fog.f1.filter((f) => f === 0).length <= unseen);
  for (let i = 0; i < s.fog.f0.length; i += 1) if (s.fog.f0[i] > 0) assert.ok(s.fog.f1[i] > 0);
  // Found two cities for f0 (the first is the capital).
  const settler = Object.values(s.units).find((u) => u.faction === 'f0' && u.type === 'settler');
  s = as(s, 'f0', { type: 'foundCity', unit: settler.id }).state;
  const capital = Object.values(s.cities).find((c) => c.faction === 'f0');
  assert.equal(as(s, 'f0', { type: 'proposeDeal', target: 'f1', give: [{ type: 'city', city: capital.id }], get: [] }).error, 'capitalCity');
  const town = { ...capital, id: 'ctown', capital: false, tile: capital.tile + 6, name: 'Town' };
  s.cities = { ...s.cities, ctown: town };
  s = as(s, 'f0', { type: 'proposeDeal', target: 'f1', give: [{ type: 'city', city: 'ctown' }], get: [] }).state;
  const r = as(s, 'f1', { type: 'answerDeal', deal: s.diplomacy.deals[0].id, accept: true });
  assert.equal(r.state.cities.ctown.faction, 'f1');
  assert.ok(r.events.some((e) => e.type === 'cityCeded'));
});
