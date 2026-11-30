// Playtest refinement (Nov 2026): send a unit into the fog of war. With a unit selected, a
// right-click on unexplored ground plans a guessed route (dashed, its turn counts with "?") and
// the unit sets off, finding out what is there as it walks.

import { test, expect } from '@playwright/test';

test('a right-click on unexplored ground sends the selected unit into the fog', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'mouse controls, one layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=42&faction=rome&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy);
  const box = await page.locator('#game-map canvas').boundingBox();
  // Our warrior, and the nearest unexplored hex a few steps east or west of it.
  const s = await page.evaluate(() => {
    const g = window.__atlasGame;
    const w = g.view.units.find((u) => u.faction === g.human && u.type === 'warrior');
    const map = g.view.map;
    const r = Math.floor(w.tile / map.width);
    const c = w.tile - r * map.width;
    let target = -1;
    for (let d = 2; d < 10 && target < 0; d += 1) for (const cc of [c + d, c - d]) if (target < 0 && cc >= 0 && cc < map.width && g.view.fog[r * map.width + cc] === 0) target = r * map.width + cc;
    g.mapView.centreOnTile(w.tile);
    g.mapView.drawNow();
    return { unit: w.id, from: w.tile, target, at: g.mapView.tileToScreen(w.tile), to: g.mapView.tileToScreen(target) };
  });
  expect(s.target).toBeGreaterThanOrEqual(0);
  await page.mouse.click(box.x + s.at.x, box.y + s.at.y);
  await page.mouse.move(box.x + s.to.x, box.y + s.to.y);
  await page.screenshot({ path: `test-results/fog-move-plan-${info.project.name}.png` });
  await page.mouse.click(box.x + s.to.x, box.y + s.to.y, { button: 'right' });
  const after = await page.evaluate((id) => { const u = window.__atlasGame.state.units[id]; return { tile: u.tile, goto: u.goto, fog: u.gotoFog ?? false }; }, s.unit);
  expect(after.tile !== s.from || after.goto === s.target).toBe(true);
  await page.screenshot({ path: `test-results/fog-move-after-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
