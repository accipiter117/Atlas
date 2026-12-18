// Difficulty as skill (December 2026): no level hands anyone free yields or
// units; each level changes how well the AI thinks (aiSkill in difficulty.json,
// applied by src/ai/skill.js), and a shrewd AI wants a margin in deals with you.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleset } from './fixtures.js';
import { createGame, effectsFor, evaluateDeal } from '../../src/sim/index.js';
import { skilledRuleset } from '../../src/ai/skill.js';
import { weightsOf, runawayLeader } from '../../src/ai/evaluate.js';

const game = (difficulty) => createGame(ruleset, { seed: 1, ...(difficulty ? { difficulty } : {}), players: [{ kind: 'human' }, { kind: 'ai' }], map: { size: 'small', type: 'continents' } });
const fromDifficulty = (s, f) => effectsFor(s, ruleset, f).filter((e) => e.source.kind === 'difficulty');
const units = (s, f) => Object.values(s.units).filter((u) => u.faction === f).map((u) => u.type).sort();
const levels = () => Object.values(ruleset.difficulty).sort((a, b) => a.index - b.index);

test('no level gives anyone bonus yields or extra starting units', () => {
  for (const d of levels()) {
    const s = game(d.id);
    assert.deepEqual(fromDifficulty(s, 'f0'), [], d.id);
    assert.deepEqual(fromDifficulty(s, 'f1'), [], d.id);
    assert.deepEqual(units(s, 'f0'), units(s, 'f1'), d.id);
  }
});

test('Prince thinks with the plain weights; other levels change only the AI thinking', () => {
  assert.equal(skilledRuleset(ruleset, 'prince'), ruleset);
  assert.equal(skilledRuleset(ruleset, undefined), ruleset);
  const deity = skilledRuleset(ruleset, 'deity');
  assert.notEqual(deity, ruleset);
  assert.equal(deity, skilledRuleset(ruleset, 'deity'), 'memoised');
  assert.equal(deity.units, ruleset.units, 'game rules untouched');
  assert.equal(weightsOf(deity, 'thresholds').focusFire, 10);
  assert.equal(weightsOf(deity, 'thresholds').attackMinWinChance, weightsOf(ruleset, 'thresholds').attackMinWinChance, 'untouched weights carry over');
  assert.equal(weightsOf(deity, 'military').musterPaths, null, 'musters on every path');
});

test('the levels climb: harder means bolder, sooner to war and quicker to expand', () => {
  const w = (id, planner, k) => weightsOf(skilledRuleset(ruleset, id), planner)[k];
  const ids = levels().map((d) => d.id);
  for (let i = 1; i < ids.length; i += 1) {
    assert.ok(w(ids[i], 'thresholds', 'declareWarMinStrengthRatio') <= w(ids[i - 1], 'thresholds', 'declareWarMinStrengthRatio'), ids[i]);
    assert.ok(w(ids[i], 'military', 'minTurnForWar') <= w(ids[i - 1], 'military', 'minTurnForWar'), ids[i]);
    assert.ok(w(ids[i], 'expansion', 'targetCities') >= w(ids[i - 1], 'expansion', 'targetCities'), ids[i]);
    assert.ok((w(ids[i], 'military', 'humanWarNeed') ?? 1) <= (w(ids[i - 1], 'military', 'humanWarNeed') ?? 1), ids[i]);
  }
  assert.ok(w('settler', 'military', 'humanWarNeed') >= 50, 'the easiest AI never picks a war with you');
});

test('a shrewd AI wants a margin when it gives you something; not from other AIs', () => {
  const deal = { from: 'f1', to: 'f0', give: [{ type: 'gold', amount: 100 }], get: [] };
  const part = (s) => evaluateDeal(s, ruleset, 'f1', deal, { opinion: 0 }).parts.find((p) => p.key === 'shrewd')?.value ?? 0;
  assert.equal(part(game('prince')), 0);
  assert.ok(part(game('deity')) < part(game('king')) && part(game('king')) < 0);
  const aiOnly = game('deity');
  aiOnly.factions[0].kind = 'ai';
  assert.equal(part(aiOnly), 0);
});

test('the runaway leader is the major power far ahead in cities, never yourself', () => {
  const view = (counts, me = 'a') => ({ me, factions: Object.keys(counts).map((id) => ({ id, alive: true })), cities: Object.entries(counts).flatMap(([faction, n]) => Array.from({ length: n }, () => ({ faction }))) });
  assert.equal(runawayLeader(view({ a: 3, b: 8, c: 3 })), 'b');
  assert.equal(runawayLeader(view({ a: 3, b: 4, c: 3 })), null);
  assert.equal(runawayLeader(view({ a: 9, b: 3, c: 3 })), null);
});

test('every level has a summary for the setup screen', () => {
  assert.equal(levels().length, 8);
  assert.equal(levels().filter((d) => d.default).map((d) => d.id).join(), 'prince');
  for (const d of levels()) assert.ok(ruleset.text[d.summaryKey]);
});
