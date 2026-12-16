// Large battles (plan step 2): 32 a side on a battlefield about 380 x 240 m built from
// today's maps laid side by side (test/fps/largeMap.js). Bots think in tiers, route
// fields are capped and handed out a few per tick, and the match still replays exactly.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from './helpers.js';
import { withLargeMap } from './largeMap.js';
import { createMatch, step } from '../../fps/src/sim/match.js';
import { createBots, botCommands } from '../../fps/src/ai/bots.js';

const rules = withLargeMap(loadRules(), 4, 3);
const brain = rules.bots.brain;

function run(seconds, watch = null) {
  const { state, map } = createMatch(rules, { seed: 'large', mode: 'conquest', map: 'large-test', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: 32 });
  // The player is left to stand at the Legion's base, so the tiers have someone to measure from.
  const bots = createBots(state, rules, map, 'veteran');
  for (let i = 0; i < seconds * 60; i++) {
    // Long routes only: the short searches near a goal on big maps (bots.json largeRoutes) are cheap.
    const before = [...bots.fields.keys()].filter((k) => !k.startsWith('n')).length;
    step(state, rules, map, botCommands(bots, state, new Map()));
    watch?.(state, bots, before, i);
  }
  return { state, bots, map };
}

test('the big test battlefield is the size the plan aims for and full of points', () => {
  const { map, state } = run(0);
  assert.ok(map.width >= 380 && map.depth >= 240, `${map.width} x ${map.depth}`);
  assert.equal(state.soldiers.length, 64);
  assert.ok(state.points.length >= 30);
});

test('32 a side: new routes a few per tick, the route cache capped, far bots think less, nothing breaks', () => {
  let mostNew = 0, slowThinkers = 0;
  const { state, bots } = run(20, (st, b, before, i) => {
    mostNew = Math.max(mostNew, [...b.fields.keys()].filter((k) => !k.startsWith('n')).length - before);
    if (i === 60 * 15) {
      const me = st.soldiers.find((s) => s.id === st.playerId);
      for (const s of st.soldiers) {
        const br = b.brains.get(s.id);
        if (br && s.alive && br.enemy < 0 && Math.hypot(s.x - me.x, s.z - me.z) > brain.thinkTiers[1].within && br.thinkIn > brain.thinkTiers[1].every) slowThinkers++;
      }
    }
  });
  // This battlefield is big enough for the large-map route rules.
  const lr = brain.largeRoutes;
  assert.ok(bots.large, 'large-map routes in use');
  assert.ok(mostNew <= lr.newFieldsPerTick, `at most ${lr.newFieldsPerTick} new long route fields a tick (saw ${mostNew})`);
  assert.ok(bots.fields.size <= lr.maxFields);
  assert.ok(slowThinkers > 0, 'bots far from the player and out of a fight think less often');
  for (const s of state.soldiers) for (const k of ['x', 'y', 'z', 'hp']) assert.ok(Number.isFinite(s[k]), `${s.name} ${k}`);
  assert.ok(state.teams[0].kills + state.teams[1].kills > 0 || state.points.some((p) => p.owner >= 0), 'they got on with the battle');
});

test('a 32 a side battle on the big battlefield replays exactly', () => {
  const fp = () => {
    const { state } = run(8);
    return JSON.stringify(state.soldiers.map((s) => [s.x.toFixed(3), s.z.toFixed(3), s.hp.toFixed(2)])) + JSON.stringify(state.points.map((p) => [p.owner, p.progress.toFixed(4)]));
  };
  assert.equal(fp(), fp());
});
