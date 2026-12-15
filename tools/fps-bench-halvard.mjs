// Times Halvard Valley (the first large map, grey box) with bots: route graph, one route field,
// and a stretch of Conquest and Breakthrough at a chosen team size, with how the battle went.
// A quick check, not a tuning loop: one match per mode.
//
// Run: node tools/fps-bench-halvard.mjs [seconds=120] [teamSize=32] [seed=7]

import { loadRules } from '../test/fps/helpers.js';
import { createMatch, step } from '../fps/src/sim/match.js';
import { buildMap } from '../fps/src/sim/map.js';
import { createBots, botCommands } from '../fps/src/ai/bots.js';
import { buildNav, fieldTo, goalNode } from '../fps/src/ai/nav.js';

const seconds = Number(process.argv[2] ?? 120);
const n = Number(process.argv[3] ?? 32);
const seed = Number(process.argv[4] ?? 7);
const rules = loadRules();
const map = buildMap(rules.maps.halvard, rules.terrain, 'conquest');
console.log(`Halvard: ${map.width} x ${map.depth} m, ${map.w} x ${map.h} tiles`);
let t0 = performance.now();
const nav = buildNav(map);
console.log(`Route graph: ${nav.y.length} nodes, built in ${(performance.now() - t0).toFixed(0)} ms`);
t0 = performance.now();
for (const p of map.points) fieldTo(nav, goalNode(nav, p.x, p.y, p.z));
console.log(`One route field: ${((performance.now() - t0) / map.points.length).toFixed(1)} ms`);

for (const mode of ['conquest', 'breakthrough']) {
  const { state, map: m } = createMatch(rules, { seed, mode, map: 'halvard', playerTeam: -1, playerClass: 'rifleman', playerName: 'You', teamSize: n });
  const bots = createBots(state, rules, m, 'veteran');
  const ticks = seconds * rules.game.tickRate;
  let tb = 0, ts = 0, worst = 0, drown = 0, oob = 0, kills = 0;
  for (let i = 0; i < ticks && !state.over; i++) {
    const a = performance.now();
    const c = botCommands(bots, state, new Map());
    const b = performance.now();
    step(state, rules, m, c);
    const e = performance.now();
    tb += b - a; ts += e - b; worst = Math.max(worst, e - a);
    for (const ev of state.events) { if (ev.type === 'drown') drown++; if (ev.type === 'oobDeath') oob++; if (ev.type === 'kill') kills++; }
  }
  const done = state.tick;
  const pts = state.points.map((p) => `${p.id}:${p.owner}${p.locked ? 'x' : ''}`).join(' ');
  console.log(`${mode} ${n} v ${n}, ${(done / rules.game.tickRate).toFixed(0)} s: bots ${(tb / done).toFixed(2)} ms/tick, rules ${(ts / done).toFixed(2)} ms/tick, worst ${worst.toFixed(0)} ms; kills ${kills}, drowned ${drown}, out of bounds ${oob}; tickets ${state.teams.map((t) => t.tickets).join('/')}; points ${pts}${state.front ? `; sector ${state.front.sector + 1}` : ''}${state.over ? `; over, winner ${state.winner}` : ''}`);
}
