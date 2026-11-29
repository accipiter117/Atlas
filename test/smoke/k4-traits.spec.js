// Killzone Extrasolar War K4 traits: the ISA Fleet's recon sweep from the star map.
import { test, expect } from '@playwright/test';

test('K4: the ISA Fleet sweeps a world from the star map, once a turn', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=5&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="conversion"]').selectOption('killzone-war');
  await page.locator('[data-tab="players"]').click();
  await page.locator('select[name="faction"]').selectOption('isa_fleet');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });

  await page.locator('[data-action="starmap"]').click();
  await page.locator('.world-card[data-world="halcyon"]').click();
  const sweep = page.locator('[data-action="sweep"]');
  await expect(sweep).toBeEnabled();
  await page.screenshot({ path: `test-results/k4-sweep-button-${info.project.name}.png` });
  await sweep.click();
  await expect(page.locator('.panel-overlay')).toBeHidden();
  const box = await page.locator('#game-map').boundingBox();
  // A hex away from our base, up and to the left.
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.waitForFunction(() => !window.__atlasGame.busy);
  await page.screenshot({ path: `test-results/k4-sweep-done-${info.project.name}.png` });
  await page.locator('[data-action="starmap"]').click();
  await page.locator('.world-card[data-world="halcyon"]').click();
  await expect(page.locator('[data-action="sweep"]')).toBeDisabled();
  expect(errors).toEqual([]);
});
