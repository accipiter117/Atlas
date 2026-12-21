// Over the Top: 1815 (over-the-top-1815/): the sprites load, a battle starts and plays for a minute
// of game time, the HUD keeps up and nothing throws. Laptop sizes only until the phone pass.

import { test, expect } from '@playwright/test';

test('a battle loads and plays without errors', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#begin').click();
  await expect(page.locator('#cards .card')).toHaveCount(6);
  // A minute of battle, stepped directly so the test does not wait in real time.
  await page.evaluate(() => window.__dbg.step(1800));
  await page.waitForTimeout(800);
  const fighting = await page.evaluate(() => window.__dbg.regs.some((r) => r.men.some((m) => !m.alive)));
  expect(fighting).toBe(true);
  await page.keyboard.press('2');
  await expect(page.locator('#oname')).toContainText('92nd');
  await page.screenshot({ path: `test-results/over-the-top-1815-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
