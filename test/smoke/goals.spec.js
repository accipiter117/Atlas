// Historical theatres H4: period goals. The roster cards list each civ's goals; the Victory
// panel lists yours with their progress and every rival's; played to the end year (autoplay,
// ?debug=1), the historical victory is won on goal points and the end screen ranks by them.
import { test, expect } from '@playwright/test';

test('H4: period goals on the roster, in the Victory panel, and the end screen ranked by goal points', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(240_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('atlas:settings', JSON.stringify({ developer: true })));
  await page.goto('/?seed=4&nosw=1&nobrief=1&debug=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="theatre"]').selectOption('test-theatre-218bc');
  // Since the depth pass a theatre plays on past its end year unless asked to end there.
  await page.locator('select[name="periodEnd"]').selectOption('end');
  await page.locator('[data-tab="players"]').click();
  const rome = page.locator('.roster-card[data-civ="rome"]');
  await expect(rome.locator('[data-field="goals"] li')).toHaveCount(3);
  await expect(rome).toContainText('Carthage no longer exists, or Carthago is Roman. (3 points)');
  await rome.click();
  await page.screenshot({ path: `test-results/h4-roster-${info.project.name}.png` });
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });

  await page.keyboard.press('v');
  const goals = page.locator('[data-field="victory-goals"]');
  await expect(goals).toBeVisible();
  await expect(goals.locator('[data-field="my-goals"] li')).toHaveCount(3);
  await expect(goals.locator('[data-goal="pw_rome_carthage"]')).toContainText('+1 if met before 200 BC');
  await expect(goals.locator('[data-field="rival-goals"] details')).toHaveCount(3);
  await page.screenshot({ path: `test-results/h4-victory-${info.project.name}.png` });
  await page.keyboard.press('Escape');

  // Play to the end year: the historical victory, and the end screen ranked by goal points.
  const r = await page.evaluate(() => window.__atlasGame.debug.autoplay(40));
  expect(r.refusals).toEqual([]);
  expect(r.winner?.victory).toBe('historical');
  await expect(page.locator('[data-field="end-title"]')).toBeVisible({ timeout: 30_000 });
  const points = await page.locator('[data-field="goal-points"]').allInnerTexts();
  expect(points.length).toBe(4);
  const nums = points.map(Number);
  expect(nums).toEqual(nums.slice().sort((a, b) => b - a));
  await page.screenshot({ path: `test-results/h4-end-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
