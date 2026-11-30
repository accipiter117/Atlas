// Historical theatres H7: East Asia from New game (no developer mode): ten powers with their
// leaders' portraits; start as Zhao in 300 BC with Handan, Jinyang, Dai and Yunzhong, the Ru
// teaching founded at Qufu, and the heartland line in the Victory panel. H8: the period
// introduction and map preview on the Map tab, and the date ribbon at the next turn.
import { test, expect } from '@playwright/test';

test('H7: East Asia, 300 BC: start as Zhao with its real cities and the heartland to unify', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=4&nosw=1&nobrief=1&debug=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="theatre"]').selectOption('theatre-east-asia');
  await page.locator('[data-tab="map"]').click();
  await expect(page.locator('[data-field="theatre-intro"]')).toContainText('seven kingdoms');
  await expect(page.locator('canvas[data-field="theatre-preview"]')).toBeVisible();
  await page.screenshot({ path: `test-results/h8-setup-map-${info.project.name}.png` });
  await page.locator('[data-tab="players"]').click();
  await expect(page.locator('.roster-card')).toHaveCount(10);
  await expect(page.locator('.roster-card img.roster-face')).toHaveCount(10);
  const zhao = page.locator('.roster-card[data-civ="zhao"]');
  await expect(zhao).toContainText('King Wuling');
  await expect(zhao).toContainText('Zhao horse archer');
  await zhao.click();
  await page.screenshot({ path: `test-results/h7-roster-${info.project.name}.png` });
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 90_000 });
  await expect(page.locator('[data-field="turn"]')).toHaveText('300 BC · Turn 1');
  const mine = await page.evaluate(() => window.__atlasGame.view.cities.filter((c) => c.faction === window.__atlasGame.human).map((c) => c.name).sort());
  expect(mine).toEqual(['Dai', 'Handan', 'Jinyang', 'Yunzhong']);
  const faiths = await page.evaluate(() => Object.keys(window.__atlasGame.state.religion.religions).sort());
  expect(faiths).toEqual(['ru']);
  await page.screenshot({ path: `test-results/h7-game-${info.project.name}.png` });
  await page.keyboard.press('v');
  await expect(page.locator('[data-field="heartland"]')).toContainText('of the 7 regions');
  await expect(page.locator('[data-field="victory-goals"]')).toContainText('Win a war against the Xiongnu');
  await page.screenshot({ path: `test-results/h7-victory-${info.project.name}.png` });
  await page.keyboard.press('Escape');
  // H8: end the turn (units asleep, every city building a scout): the ribbon shows the date.
  await page.evaluate(() => {
    const g = window.__atlasGame;
    for (const u of g.view.units.filter((x) => x.faction === g.human)) g.debug.run({ type: 'sleep', faction: g.human, unit: u.id });
    for (const c of g.view.cities.filter((x) => x.faction === g.human)) g.debug.run({ type: 'setProduction', faction: g.human, city: c.id, item: { kind: 'unit', id: 'scout' } });
  });
  await page.locator('[data-action="next"]').click();
  await expect(page.locator('[data-field="turn-ribbon"]')).toHaveText('296 BC · Turn 2', { timeout: 90_000 });
  await page.screenshot({ path: `test-results/h8-ribbon-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
