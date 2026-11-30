// Historical theatres H6: Medieval Europe from New game (no developer mode): eleven civs with
// their leaders' portraits; start as Scotland in 1066 with Scone, Edinburgh and Dumbarton, the
// faiths already founded, and the religious victory in the Victory panel.
import { test, expect } from '@playwright/test';

test('H6: Medieval Europe, 1066: start as Scotland with its real cities and neighbours', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=4&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="theatre"]').selectOption('theatre-medieval-europe');
  await page.locator('[data-tab="players"]').click();
  await expect(page.locator('.roster-card')).toHaveCount(11);
  await expect(page.locator('.roster-card img.roster-face')).toHaveCount(11);
  const scotland = page.locator('.roster-card[data-civ="scotland"]');
  await expect(scotland).toContainText('Robert the Bruce');
  await expect(scotland).toContainText('Schiltron');
  await scotland.click();
  await page.screenshot({ path: `test-results/h6-roster-${info.project.name}.png` });
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 90_000 });
  await expect(page.locator('[data-field="turn"]')).toHaveText('AD 1066 · Turn 1');
  const mine = await page.evaluate(() => window.__atlasGame.view.cities.filter((c) => c.faction === window.__atlasGame.human).map((c) => c.name).sort());
  expect(mine).toEqual(['Dumbarton', 'Edinburgh', 'Scone']);
  const faiths = await page.evaluate(() => Object.keys(window.__atlasGame.state.religion.religions).sort());
  expect(faiths).toEqual(['catholic', 'islam', 'orthodox']);
  await page.screenshot({ path: `test-results/h6-game-${info.project.name}.png` });
  await page.keyboard.press('v');
  await expect(page.locator('[data-victory="religious"]')).toBeVisible();
  await expect(page.locator('[data-field="victory-goals"]')).toContainText('Win a war against England');
  expect(errors).toEqual([]);
});
