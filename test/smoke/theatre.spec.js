// Historical theatres H2: in developer mode, New game offers the test theatres; choosing one
// shows its dates and eras instead of map options and its roster as portrait cards; the game
// starts on its date (in the top bar) with its historical cities, or at true start locations.
import { test, expect } from '@playwright/test';

test('H2: a historical theatre from New game, its roster, and its date in the top bar', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('atlas:settings', JSON.stringify({ developer: true })));
  await page.goto('/?seed=4&nosw=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="theatre"]').selectOption('test-theatre-218bc');
  await expect(page.locator('select[name="conversion"]')).toBeDisabled();
  await page.locator('[data-tab="map"]').click();
  await expect(page.locator('[data-panel="map"]')).toContainText('218 BC to 146 BC, 2 years a turn (37 turns)');
  await expect(page.locator('select[name="mapType"]')).toHaveCount(0);
  await page.locator('[data-tab="players"]').click();
  await expect(page.locator('.roster-card')).toHaveCount(4);
  await page.locator('.roster-card[data-civ="rome"]').click();
  await expect(page.locator('.roster-card[data-civ="rome"]')).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: `test-results/h2-roster-${info.project.name}.png` });
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  await expect(page.locator('[data-field="turn"]')).toHaveText('218 BC · Turn 1');
  await expect(page.locator('[data-field="era"]')).toContainText('Classical');
  const mine = await page.evaluate(() => window.__atlasGame.view.cities.filter((c) => c.faction === window.__atlasGame.human).map((c) => c.name).sort());
  expect(mine).toEqual(['Capua', 'Roma', 'Syracusae']);
  await page.screenshot({ path: `test-results/h2-game-${info.project.name}.png` });

  // The true-start theatre: your settler stands at your civ's marker.
  await page.goto('/?seed=4&nosw=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="theatre"]').selectOption('test-theatre-tsl');
  await page.locator('[data-tab="players"]').click();
  await page.locator('.roster-card[data-civ="carthage"]').click();
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  await expect(page.locator('[data-field="turn"]')).toHaveText('600 BC · Turn 1');
  const at = await page.evaluate(() => { const g = window.__atlasGame; const u = g.view.units.find((x) => x.faction === g.human && x.type === 'settler'); return [u.tile % g.view.map.width, Math.floor(u.tile / g.view.map.width)]; });
  expect(at).toEqual([28, 22]);

  // December 2026: a theatre's final era is a choice. The 600 BC Mediterranean run on to the medieval era.
  await page.goto('/?seed=4&nosw=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="theatre"]').selectOption('test-theatre-tsl');
  await page.locator('[data-tab="rules"]').click();
  const finalEra = page.locator('select[name="finalEra"]');
  await expect(finalEra).toHaveValue('classical');
  await finalEra.selectOption('medieval');
  await expect(page.locator('select[name="finalEra"]')).toHaveValue('medieval');
  await expect(page.locator('[data-field="final-era"]')).toContainText('AD 1400');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  expect(await page.evaluate(() => Boolean(window.__atlasGame.ruleset.units.knight))).toBe(true);
  expect(errors).toEqual([]);
});
