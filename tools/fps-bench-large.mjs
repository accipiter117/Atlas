// Times the shooter's rules and bots on a big battlefield (large battles plan, step 2).
// Builds the in-memory test map from test/fps/largeMap.js (today's maps laid 4 x 3,
// about 380 x 240 m), then reports route building, one route field, and the time per
// tick for bots and rules at several team sizes, with bot thinking tiers on and off.
//
// Run: node tools/fps-bench-large.mjs   (add a number of seconds to simulate, default 30)

import { loadRules } from '../test/fps/helpers.js';
import { withLargeMap } from '../test/fps/largeMap.js';
import { createMatch, step } from '../fps/src/sim/match.js';
import { buildMap } from '../fps/src/sim/map.js';
import { createBots, botCommands } from '../fps/src/ai/bots.js';
import { buildNav, fieldTo, goalNode } from '../fps/src/ai/nav.js';

const seconds = Number(process.argv[2] ?? 30);
const rules = withLargeMap(loadRules(), 4, 3);
const data = rules.maps['large-test'];
const map = buildMap(data, rules.terrain);
console.log(`Battlefield ${map.width} x ${map.depth} m, ${map.w} x ${map.h} tiles, ${data.points.length} points`);

let t0 = performance.now();
const nav = buildNav(map);
let t1 = performance.now();
console.log(`Route graph: ${nav.y.length} nodes, built in ${(t1 - t0).toFixed(0)} ms`);
t0 = performance.now();
for (let i = 0; i < 5; i++) fieldTo(nav, goalNode(nav, 20 + i * 60, 0, map.depth / 2));
t1 = performance.now();
console.log(`One route field: ${((t1 - t0) / 5).toFixed(1)} ms`);

const tiersOff = { ...rules, bots: { ...rules.bots, brain: { ...rules.bots.brain, thinkTiers: null } } };
for (const n of [16, 24, 32]) {
  for (const [label, r] of [['tiers on', rules], ['tiers off', tiersOff]]) {
    // A human-like watcher: the Legion's first soldier, left to the bots but counted as the player.
    const { state, map: m } = createMatch(r, { seed: 'bench-large', mode: 'conquest', map: 'large-test', playerTeam: 0, playerClass: 'rifleman', playerName: 'You', teamSize: n });
    const me = state.soldiers.find((s) => s.id === state.playerId);
    me.isBot = true;
    const bots = createBots(state, r, m, 'veteran');
    const ticks = seconds * 60;
    let tb = 0, ts = 0, worst = 0;
    for (let i = 0; i < ticks; i++) {
      const a = performance.now();
      const c = botCommands(bots, state, new Map());
      const b = performance.now();
      step(state, r, m, c);
      const e = performance.now();
      tb += b - a; ts += e - b; worst = Math.max(worst, e - a);
    }
    console.log(`${n} v ${n}, ${label}: bots ${(tb / ticks).toFixed(2)} ms/tick, rules ${(ts / ticks).toFixed(2)} ms/tick, worst tick ${worst.toFixed(0)} ms, cached route fields ${bots.fields.size}`);
  }
}
