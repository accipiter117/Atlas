// Over the Top: 1815 (over-the-top-1815/): the sprites load, a new field is generated, a battle starts
// and plays for two minutes of game time, a regiment can garrison a farm, brigades can be selected,
// the HUD keeps up and nothing throws. Laptop sizes only until the phone pass.

import { test, expect } from '@playwright/test';

test('a battle loads and plays without errors', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  // the size choice on the start screen: a skirmish is a brigade each, a battle a division each
  await page.locator('#intro [data-s=skirmish]').click();
  await expect(page.locator('#cards .card')).toHaveCount(6);
  expect(await page.evaluate(() => window.__dbg.map.W)).toBe(1900);
  await page.locator('#intro [data-s=battle]').click();
  await expect(page.locator('#cards .card')).toHaveCount(14);
  await page.locator('#begin').click();
  // the field has places worth holding, each with at least one building
  const objs = await page.evaluate(() => window.__dbg.map.objectives.map((o) => o.buildings.length));
  expect(objs.length).toBeGreaterThanOrEqual(4);
  expect(Math.min(...objs)).toBeGreaterThanOrEqual(1);
  // send the 28th to garrison the nearest building, then two minutes of battle, stepped directly
  await page.evaluate(() => { const r = window.__dbg.regs[0], b = window.__dbg.map.buildings.slice().sort((p, q) => Math.hypot(p.x - r.x, p.y - r.y) - Math.hypot(q.x - r.x, q.y - r.y))[0]; r.x = b.x; r.y = b.y + 100; window.__dbg.order(r, { type: 'garrison', b }); });
  await page.evaluate(() => window.__dbg.step(3600));
  await page.waitForTimeout(800);
  const st = await page.evaluate(() => ({ fighting: window.__dbg.regs.some((r) => r.men.some((m) => !m.alive)), garrison: window.__dbg.regs.some((r) => r.garrison),
    nan: window.__dbg.regs.some((r) => !Number.isFinite(r.x) || !Number.isFinite(r.y) || !Number.isFinite(r.morale)) }));
  expect(st.fighting).toBe(true);
  expect(st.garrison).toBe(true);
  expect(st.nan).toBe(false);
  await page.keyboard.press('2');
  await expect(page.locator('#oname')).toContainText('32nd');
  await page.locator('.bh').first().click();
  await expect(page.locator('#oname')).toContainText('regiments');
  await page.screenshot({ path: `test-results/over-the-top-1815-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
