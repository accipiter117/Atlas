// Atlas unit art (claude/atlas-unit-sprites-plan.md, tasks A1 to A4): Rome's own Legionary
// sheet, the Mediterranean look's swordsman for Rome, the shared sheet where a civ's look has
// none, player colours on the forge sheets, and sheets loaded only once a unit needs them.
// Uses the ?debug=1 developer hook to put the units beside your warrior.

import { test, expect } from '@playwright/test';

test('Rome\'s Legionary and Mediterranean swordsman on the map, in Rome\'s colour', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const fetched = [];
  page.on('request', (r) => fetched.push(r.url()));
  await page.goto('/?seed=42&faction=rome&debug=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame?.debug);

  // Before any legionary is on the map, his sheet has not been fetched.
  expect(fetched.some((u) => u.includes('atlas-rome-legionary.png'))).toBe(false);

  const setup = await page.evaluate(() => {
    const g = window.__atlasGame;
    const w = g.view.units.find((u) => u.faction === 'f0' && u.type === 'warrior');
    const map = g.view.map;
    const width = map.width;
    const r = Math.floor(w.tile / width);
    const c = w.tile - r * width;
    const around = [[c + 1, r], [c - 1, r], [c, r - 1], [c, r + 1], [c + (r % 2 ? 1 : -1), r - 1], [c + (r % 2 ? 1 : -1), r + 1]];
    const ok = (t) => map.terrain[t] >= 0 && !['ocean', 'coast', 'lake', 'mountain'].includes(map.terrainIds[map.terrain[t]])
      && !g.view.units.some((u) => u.tile === t) && !g.view.cities.some((x) => x.tile === t);
    const spots = around.map(([cc, rr]) => rr * width + cc).filter(ok);
    const other = g.state.factions.find((f) => f.id !== 'f0');
    g.debug.spawn('legionary', 'f0', spots[0]);
    g.debug.spawn('swordsman', 'f0', spots[1]);
    g.debug.spawn('swordsman', other.id, spots[2]);
    const mv = g.mapView;
    mv.centreOnTile(w.tile);
    mv.setCamera({ ...mv.camera, zoom: 2 });
    mv.centreOnTile(w.tile);
    return { spots: spots.length, other: other.id, otherCiv: other.civ, otherLook: g.ruleset?.factions?.[other.civ]?.look ?? null };
  });
  expect(setup.spots).toBeGreaterThanOrEqual(3);

  const unitOf = (type, faction) => page.evaluate(([t, f]) => window.__atlasGame.mapView.sheetFor(t, f)?.desc?.unit ?? null, [type, faction]);
  expect(await unitOf('legionary', 'f0')).toBe('atlas-rome-legionary');
  for (const t of ['warrior', 'scout', 'slinger', 'archer', 'spearman', 'swordsman', 'horseman']) expect(await unitOf(t, 'f0')).toBe(`atlas-mediterranean-${t}`);
  // Another civ's swordsman: its own look's sheet once that look is drawn, else the old shared one.
  const drawn = ['mediterranean', 'nile_persia', 'celtic', 'steppe', 'chinese', 'east_sea', 'latin', 'orthodox', 'norse', 'islamic'];
  expect(await unitOf('swordsman', setup.other)).toBe(drawn.includes(setup.otherLook) ? `atlas-${setup.otherLook.replace('_', '-')}-swordsman` : null);

  // Drawn: both sheets (and their player colour masks) load once the units are on screen.
  await page.waitForFunction(() => {
    const mv = window.__atlasGame.mapView;
    mv.redraw();
    return mv.sheetFor('legionary', 'f0').ready && mv.sheetFor('swordsman', 'f0').ready;
  }, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  for (const id of ['atlas-rome-legionary', 'atlas-mediterranean-swordsman']) expect(fetched.some((u) => u.includes(`${id}-team.png`))).toBe(true);
  await page.locator('#game-map').screenshot({ path: `test-results/unit-art-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
