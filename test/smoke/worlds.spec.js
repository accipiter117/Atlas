// Killzone Extrasolar War K1b: the world switcher; switching changes the map and minimap; your
// orders go to the world on screen; the computer plays every world; nothing breaks. (Once on a
// two-world test mod over Killzone: The Front, which was folded into the war.)
import { test, expect } from '@playwright/test';

test('K1b: the world list, orders for the world on screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=7&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="conversion"]').selectOption('killzone-war');
  await page.locator('[data-tab="players"]').click();
  // The ISA Fleet holds a base on Vekta and another on Bastion.
  await page.locator('select[name="faction"]').selectOption('isa_fleet');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });

  // A war of eight worlds picks the world on screen from a list (your worlds first).
  const pick = page.locator('[data-field="worlds"] select[name="world"]');
  await expect(pick.locator('option')).toHaveCount(8);
  const home = await page.evaluate(() => ({ terrain: window.__atlasGame.view.map.terrain.join(), world: window.__atlasGame.viewWorld }));
  expect(home.world).toBe('vekta');

  // The switcher changes the map and the panels; nothing in the game changes.
  const before = await page.evaluate(() => window.__atlasGame.fingerprint());
  await pick.selectOption('bastion');
  await page.waitForFunction(() => window.__atlasGame.viewWorld === 'bastion', null, { timeout: 10_000 });
  const there = await page.evaluate(() => ({ terrain: window.__atlasGame.view.map.terrain.join(), world: window.__atlasGame.viewWorld, mine: window.__atlasGame.view.cities.filter((c) => c.faction === window.__atlasGame.human).length }));
  expect(there.world).toBe('bastion');
  expect(there.terrain).not.toBe(home.terrain);
  expect(there.mine).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__atlasGame.fingerprint())).toBe(before);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/k1b-bastion-${info.project.name}.png` });

  // An order on Bastion is tagged with Bastion and lands there.
  const order = await page.evaluate(() => {
    const g = window.__atlasGame;
    const u = g.view.units.find((x) => x.faction === g.human);
    g.selectUnit(u.id);
    return u.id;
  });
  await page.locator('.actions [data-act]').first().click();
  const tagged = await page.evaluate((id) => {
    const g = window.__atlasGame;
    const last = g.log.at(-1);
    return { last, there: g.state.worlds?.bastion ? g.state.worlds.bastion.units[id] : g.state.units[id] };
  }, order);
  expect(tagged.last).toMatchObject({ world: 'bastion', unit: order });
  expect(tagged.there, 'the unit is still on Bastion').toBeTruthy();

  // The next turn plays every world for the computer.
  await page.locator('#game-map').focus();
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.press('Shift+Enter');
  await expect(page.locator('[data-field="turn"]')).toContainText('Turn 2', { timeout: 90_000 });
  const rivals = await page.evaluate(() => window.__atlasGame.log.filter((c) => c.faction !== window.__atlasGame.human && c.world).map((c) => c.world));
  expect(new Set(rivals).size).toBeGreaterThan(2);
  expect(errors).toEqual([]);
});
