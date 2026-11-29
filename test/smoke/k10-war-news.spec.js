// Killzone Extrasolar War K10: the New game cards keep every faction; after some turns the turn
// summary carries war news, the War room shows operations and the news, the star map marks the
// council objective, and the credits figure opens where your money goes.
import { test, expect } from '@playwright/test';

test('K10: war news, operations and where your money goes', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(240_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=9&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="conversion"]').selectOption('killzone-war');
  await expect(page.locator('[data-preset="quick"]')).toContainText('all 6 factions');
  await page.locator('[data-preset="quick"]').click();
  await page.locator('[data-tab="players"]').click();
  await expect(page.locator('select[name="ais"]')).toHaveValue('5');
  await page.locator('select[name="faction"]').selectOption('helghast');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });

  // Where your money goes, from the credits figure.
  await page.locator('[data-action="credits"]').click();
  await expect(page.locator('[data-field="credits"]')).toContainText('Pyrrhus earns');
  await expect(page.locator('[data-field="credits"]')).toContainText('Free allowance');
  await page.screenshot({ path: `test-results/k10-credits-${info.project.name}.png` });
  await page.locator('[data-action="close-credits"]').click();

  // Some turns, past the first war council.
  await page.evaluate(() => window.__atlasGame.debug.autoplay(22));
  await page.waitForFunction(() => !window.__atlasGame.busy, null, { timeout: 180_000 });
  await page.locator('[data-action="starmap"]').click();
  await page.locator('[data-action="war-room"]').click();
  await expect(page.locator('[data-field="operations"]')).toBeVisible();
  await expect(page.locator('[data-field="war-news"]')).toContainText('Turn');
  await page.screenshot({ path: `test-results/k10-warroom-${info.project.name}.png` });
  await page.locator('[data-action="war-back"]').click();
  const objective = await page.evaluate(() => window.__atlasGame.view.war?.council?.world ?? null);
  if (objective) await expect(page.locator(`.world-card[data-world="${objective}"]`)).toContainText('Council objective');
  await page.locator('[data-action="forces"]').click();
  await expect(page.locator('[data-field="forces"] .link-like')).toHaveCount(0);
  await page.screenshot({ path: `test-results/k10-forces-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
