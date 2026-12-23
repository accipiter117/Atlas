// The battlefields of A Not So Fragile Antiquity and Over the Top: 1815: every kind of ground, on both sizes of field. Each has places worth
// holding, the same seed gives the same map, both foot and horse can reach every place from either side without swimming
// a deep river, and the forest is mostly trees with paths through it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = (game) => { const win = {}; new Function('window', readFileSync(new URL(`../../${game}/map.js`, import.meta.url), 'utf8'))(win); return win.MAPGEN; };
const GAMES = [
  { game: 'not-so-fragile-antiquity', theirs: 'gaRidgeY', grounds: ['river', 'country', 'forest', 'villages', 'gaultown', 'colony'], sizes: [[1900, 1400], [3400, 2500]] },
  { game: 'over-the-top-1815', theirs: 'frRidgeY', grounds: ['river', 'country', 'forest', 'villages', 'town'], sizes: [[1900, 1400], [3200, 2400], [4200, 2800]] },
];
const share = (m, kinds) => { let n = 0, k = 0; for (let r = Math.floor(m.rows * 0.3); r < m.rows * 0.68; r++) for (let c = 0; c < m.cols; c++) { n++; if (kinds.includes(m.ground[r * m.cols + c])) k++; } return k / n; };

for (const { game, theirs, grounds, sizes } of GAMES) {
const { generate, G } = load(game);
for (const [W, H] of sizes) for (const ground of grounds) test(`${game}, ${ground} at ${W} wide: places to hold, all of them reachable`, () => {
  for (let seed = 1; seed <= 8; seed++) {
    const m = generate(W, H, seed * 977, { ground });
    assert.ok(m.objectives.length >= 3, `seed ${seed}: at least three places`);
    assert.ok(m.elev.every(Number.isFinite), 'heights are numbers');
    assert.ok(m.buildings.every((b) => b.spots.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y) && s.spr)), 'houses stand somewhere');
    for (const kind of ['inf', 'cav']) for (const o of m.objectives) for (const y0 of [m.ridgeY(W / 2), m[theirs](W / 2)]) {
      const to = kind === 'cav' ? m.nearestOpen(o.x, o.y) : o, path = m.findPath(kind, W / 2, y0, to.x, to.y);
      assert.ok(path, `seed ${seed}: ${kind} can reach ${o.name}`);
      let p = { x: W / 2, y: y0 }, wet = 0;
      for (const q of path) { const d = Math.hypot(q.x - p.x, q.y - p.y); for (let t = 0; t < d; t += 4) if (m.at(p.x + (q.x - p.x) * t / d, p.y + (q.y - p.y) * t / d) === G.WATER) wet += 4; p = q; }
      if (m.deep) assert.ok(wet <= 24, `seed ${seed}: ${kind} to ${o.name} keeps out of the deep river (${wet})`);
    }
  }
});

test(`${game}: the same seed draws the same field`, () => {
  for (const ground of grounds) { const a = generate(1900, 1400, 4242, { ground }), b = generate(1900, 1400, 4242, { ground }); assert.deepEqual([...a.ground], [...b.ground], ground); assert.deepEqual(a.objectives.map((o) => [o.name, o.x, o.y]), b.objectives.map((o) => [o.name, o.x, o.y])); }
});

test(`${game}: the forest is about half trees, with paths through it, and the river can only be crossed in places`, () => {
  for (let seed = 1; seed <= 8; seed++) {
    const f = generate(1900, 1400, seed * 31, { ground: 'forest' }), r = generate(1900, 1400, seed * 31, { ground: 'river' });
    assert.ok(share(f, [G.WOOD]) > 0.3, `seed ${seed}: ${share(f, [G.WOOD])}`);
    assert.ok(share(f, [G.PATH]) > 0.03 && f.trails.length >= 4);
    assert.ok(r.crossings.length >= 3 && r.crossings.length <= 5 && r.crossings.some((c) => c.kind === 'bridge'));
    assert.ok(r.moveMul('inf', r.crossings[0].x + 150, r.streamY(r.crossings[0].x + 150)) < 0.6);
  }
});

test(`${game}: foot crawl among trees, march on a path, and light troops hardly notice either`, () => {
  const m = generate(1900, 1400, 77, { ground: 'forest' }), at = (g) => { const i = m.ground.indexOf(g); return [(i % m.cols + 0.5) * m.CELL, (Math.floor(i / m.cols) + 0.5) * m.CELL]; };
  const w = at(G.WOOD), p = at(G.PATH);
  assert.ok(m.moveMul('inf', ...w) < 0.5 && m.moveMul('inf', ...p) >= 0.95);
  assert.ok(m.moveMul('skirm', ...w) >= 0.9);
});

test(`${game}: every field has a camp, and places that help you do so by a name the game knows`, () => {
  for (const ground of grounds) for (let seed = 1; seed <= 6; seed++) { const m = generate(1900, 1400, seed * 53, { ground }), gives = m.objectives.map((o) => o.gives).filter(Boolean);
    assert.ok(gives.every((g) => ['lookout', 'spring', 'camp', 'shrine'].includes(g)), ground); assert.ok(gives.length >= 1, `${ground} ${seed}`); assert.ok(m.scenery.length > 8, `${ground} ${seed}: scenery`); }
});
}
