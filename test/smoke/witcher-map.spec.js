// The Witcher's Continent: a fixed world map offered in Setup beside the generated map types.
// Each kingdom starts at its capital (Temeria at Vizima by its lake), with the setting's regions
// named on the map at strategic zoom.
import { test, expect } from '@playwright/test';

test('The Witcher: play on the Continent, starting at your capital', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=4&nosw=1&nobrief=1&debug=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForSelector('#setup:not([hidden])');
  await page.locator('select[name="conversion"]').selectOption('witcher');
  await page.locator('[data-tab="map"]').click();
  await page.locator('select[name="mapType"]').selectOption('preset:witcher_continent');
  await expect(page.locator('[data-field="fixed-map-text"]')).toContainText('Northern Kingdoms');
  await expect(page.locator('select[name="mapSize"]')).toHaveCount(0);
  await page.screenshot({ path: `test-results/witcher-map-setup-${info.project.name}.png` });
  await page.locator('[data-tab="players"]').click();
  await page.locator('select[name="faction"]').selectOption('temeria');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  const info2 = await page.evaluate(() => {
    const g = window.__atlasGame;
    const u = g.view.units.find((x) => x.faction === g.human && x.type === 'settler');
    return { at: [u.tile % g.view.map.width, Math.floor(u.tile / g.view.map.width)], size: [g.view.map.width, g.view.map.height], regions: g.state.map.regionIds?.length ?? 0 };
  });
  expect(info2.at).toEqual([31, 27]); // Vizima, on the east shore of its lake
  expect(info2.size).toEqual([58, 57]);
  expect(info2.regions).toBeGreaterThan(15);
  await page.screenshot({ path: `test-results/witcher-map-start-${info.project.name}.png` });
  // The whole Continent, revealed, at strategic zoom with its region names.
  await page.evaluate(() => {
    const g = window.__atlasGame;
    g.debug?.reveal?.();
    const mv = g.mapView;
    mv.setCamera({ ...mv.camera, zoom: 0.28 });
    mv.centreOnTile(Math.floor(g.view.map.height / 2) * g.view.map.width + Math.floor(g.view.map.width / 2));
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/witcher-map-continent-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
