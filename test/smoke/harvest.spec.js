// December 2026: a builder on woods in your borders clears them for production (button, tooltip, toast).
import { test, expect } from '@playwright/test';
test('clear woods button', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=42&faction=rome&debug=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame);
  const ok = await page.evaluate(() => {
    const g = window.__atlasGame;
    const s = g.view.units.find((u) => u.faction === g.human && u.type === 'settler');
    g.debug.run({ type: 'foundCity', faction: g.human, unit: s.id });
    g.debug.learn('techs', ['mining']);
    const m = g.state.map;
    const fi = m.featureIds.indexOf('forest');
    const c = Object.values(g.state.cities)[0];
    // Any land hex of the new city without a unit; put woods on it.
    const t = g.state.owner.findIndex((o, i) => o === c.id && i !== c.tile && !/ocean|coast|lake|mountain|snow/.test(m.terrainIds[m.terrain[i]]) && !g.view.units.some((u) => u.tile === i));
    if (t < 0) return 'no forest';
    m.feature = m.feature.slice();
    m.feature[t] = fi;
    const id = g.debug.spawn('builder', g.human, t);
    g.state.units[id].charges = 3;
    g.selectUnit(id);
    return id;
  });
  expect(ok).not.toBe('no forest');
  const btn = page.locator('[data-action="harvest"]');
  await expect(btn).toBeVisible();
  await btn.hover();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/harvest-button-laptop.png' });
  await btn.click();
  await expect(page.locator('[data-toast]').last()).toContainText('clearing');
  expect(errors).toEqual([]);
});
