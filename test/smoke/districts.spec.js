// Districts D1 (docs/DISTRICTS.md): in a base-ancient game, choose a Campus in the city screen,
// see every valid tile light up with its adjacency (the best in gold), and place it on one.

import { test, expect } from '@playwright/test';

test('D1: place a Campus from the city screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=42&faction=rome&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy);
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const settler = g.view.units.find((u) => u.faction === g.human && u.type === 'settler');
    g.debug.run({ type: 'foundCity', faction: g.human, unit: settler.id });
    g.debug.learn('techs', ['writing']);
  });
  await page.locator('[data-action="next"]').click();
  const more = page.locator('[data-field="options"] ~ button, button', { hasText: /show all/i });
  if (await more.count()) await more.first().click();
  const campus = page.locator('[data-field="options"] button.choose-item[data-item="campus"]');
  await expect(campus).toBeVisible();
  await campus.click();
  const sites = await page.evaluate(() => {
    const g = window.__atlasGame;
    const c = g.view.cities.find((x) => x.faction === g.human);
    return c ? g.mapView.tileToScreen(c.tile + 1) : null;
  });
  await page.screenshot({ path: `test-results/d1-placing-${info.project.name}.png` });
  const box = await page.locator('#game-map canvas').boundingBox();
  await page.mouse.click(box.x + sites.x, box.y + sites.y);
  const placed = await page.evaluate(() => {
    const g = window.__atlasGame;
    const c = Object.values(g.state.cities).find((x) => x.faction === g.human);
    return { districts: c.districts, head: c.queue[0] };
  });
  expect(placed.districts.map((d) => [d.id, d.built])).toEqual([['campus', false]]);
  expect(placed.head).toMatchObject({ kind: 'district', id: 'campus' });
  await page.screenshot({ path: `test-results/d1-placed-${info.project.name}.png` });
  // D2: the city screen shows housing next to food.
  await expect(page.locator('[data-field="city-housing"]')).toContainText('Housing');
  expect(errors).toEqual([]);
});

test('D4: the Reference lists every district, the later ones waiting for their era', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=42&faction=greece&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy);
  await page.locator('[data-action="help"]').click();
  await page.locator('[data-action="open-reference"]').click();
  await page.locator('[data-ref-tab="districts"]').click();
  const ref = page.locator('[data-field="reference"]');
  await expect(ref).toContainText('Campus');
  await expect(ref).toContainText('Diplomatic Quarter');
  await expect(ref).toContainText('Spaceport');
  await expect(ref).toContainText('Acropolis');
  await page.screenshot({ path: `test-results/d4-reference-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
