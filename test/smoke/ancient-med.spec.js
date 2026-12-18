// Historical theatres H5: the Ancient Mediterranean is in New game for everyone (no developer
// mode): eight civs on the roster with their leaders' portraits, uniques and goals; the game
// starts in 600 BC at your true start, with the minor powers on the map.
import { test, expect } from '@playwright/test';

test('H5: the Ancient Mediterranean from New game: roster, portraits, 600 BC and minor powers', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=4&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  // The theatre list fills in once the mods have loaded: wait for it before reading it.
  await expect(page.locator('select[name="theatre"] option', { hasText: 'The Ancient Mediterranean, 600 BC' })).toHaveCount(1);
  const options = await page.locator('select[name="theatre"] option').allInnerTexts();
  expect(options).toContain('The Ancient Mediterranean, 600 BC');
  expect(options.some((o) => o.startsWith('Test theatre'))).toBe(false);
  await page.locator('select[name="theatre"]').selectOption('theatre-ancient-med');
  await page.locator('[data-tab="players"]').click();
  await expect(page.locator('.roster-card')).toHaveCount(8);
  const macedon = page.locator('.roster-card[data-civ="macedon"]');
  await expect(macedon).toContainText('Alexander the Great');
  await expect(macedon).toContainText('Companion cavalry');
  await expect(macedon.locator('[data-field="goals"] li')).toHaveCount(3);
  await expect(page.locator('.roster-card img.roster-face')).toHaveCount(8);
  await macedon.click();
  await page.screenshot({ path: `test-results/h5-roster-${info.project.name}.png` });
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  await expect(page.locator('[data-field="turn"]')).toHaveText('600 BC · Turn 1');
  const at = await page.evaluate(() => { const g = window.__atlasGame; const u = g.view.units.find((x) => x.faction === g.human && x.type === 'settler'); return [u.tile % g.view.map.width, Math.floor(u.tile / g.view.map.width)]; });
  expect(at).toEqual([44, 14]);
  const minors = await page.evaluate(() => window.__atlasGame.state.factions.filter((f) => f.minor).length);
  expect(minors).toBe(11);
  await page.screenshot({ path: `test-results/h5-game-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
