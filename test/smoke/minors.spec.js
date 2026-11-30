// Historical theatres H3: minor powers. In the 218 BC test theatre everyone already knows
// everyone, Massalia and Numidia among them: they have their own colours on the map and their
// own list in Diplomacy (type, bonus and patron), and a gift of gold buys influence.
import { test, expect } from '@playwright/test';

test('H3: minor powers in Diplomacy: type, patron, influence and a gift of gold', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('atlas:settings', JSON.stringify({ developer: true })));
  await page.goto('/?seed=4&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="theatre"]').selectOption('test-theatre-218bc');
  await page.locator('[data-tab="players"]').click();
  await page.locator('.roster-card[data-civ="carthage"]').click();
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  // The minor powers' cities are on the map.
  const minorCities = await page.evaluate(() => { const g = window.__atlasGame; const minors = new Set(g.state.factions.filter((f) => f.minor).map((f) => f.id)); return Object.values(g.state.cities).filter((c) => minors.has(c.faction)).map((c) => c.name).sort(); });
  expect(minorCities).toEqual(['Cirta', 'Massalia']);

  await page.keyboard.press('d');
  const list = page.locator('[data-field="minors"]');
  await expect(list).toBeVisible();
  await expect(list.locator('.dip-minor')).toHaveCount(2);
  await list.locator('.dip-minor[data-minor="numidia"]').click();
  const panel = page.locator('[data-field="minor"]');
  await expect(panel).toContainText('Numidia');
  await expect(panel).toContainText('Militaristic');
  await expect(panel.locator('[data-field="minor-patron"]')).toHaveText('No patron yet');
  await expect(panel.locator('[data-field="minor-influence"]')).toContainText('Your influence: 0.');
  const gold = () => page.evaluate(() => { const g = window.__atlasGame; return g.state.factions.find((f) => f.id === g.human).stocks.gold; });
  const before = await gold();
  await panel.locator('[data-gift="10"]').click();
  await expect(page.locator('[data-field="minor"] [data-field="minor-influence"]')).toContainText('Your influence: 5.');
  expect(await gold()).toBeCloseTo(before - 10, 5);
  // Give until the treasury is below 10: then the gift is disabled (D1: Carthage's districts mean it
  // no longer starts with exactly 10 gold).
  while (await gold() >= 10) await page.locator('[data-field="minor"] [data-gift="10"]').click();
  await expect(page.locator('[data-field="minor"] [data-gift="10"]')).toBeDisabled();
  await page.screenshot({ path: `test-results/h3-diplomacy-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
