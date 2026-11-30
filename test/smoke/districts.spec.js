// Districts D1 (docs/DISTRICTS.md): in a base-ancient game, choose a Campus in the city screen,
// see every valid tile light up with its adjacency (the best in gold), and place it on one.

import { test, expect } from '@playwright/test';

test('D1: place a Campus from the city screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=42&faction=rome&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy);
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const settler = g.view.units.find((u) => u.faction === g.human && u.type === 'settler');
    g.debug.run({ type: 'foundCity', faction: g.human, unit: settler.id });
    g.debug.learn('techs', ['writing']);
  });
  await page.locator('[data-action="next"]').click();
  const more = page.locator('[data-field="options"] ~ button, button', { hasText: /show all/i });
  if (await more.count()) await more.first().click();
  const campus = page.locator('[data-field="options"] button.choose-item[data-item="campus"]');
  await expect(campus).toBeVisible();
  await campus.click();
  const sites = await page.evaluate(() => {
    const g = window.__atlasGame;
    const c = g.view.cities.find((x) => x.faction === g.human);
    return c ? g.mapView.tileToScreen(c.tile + 1) : null;
  });
  await page.screenshot({ path: `test-results/d1-placing-${info.project.name}.png` });
  const box = await page.locator('#game-map canvas').boundingBox();
  await page.mouse.click(box.x + sites.x, box.y + sites.y);
  const placed = await page.evaluate(() => {
    const g = window.__atlasGame;
    const c = Object.values(g.state.cities).find((x) => x.faction === g.human);
    return { districts: c.districts, head: c.queue[0] };
  });
  expect(placed.districts.map((d) => [d.id, d.built])).toEqual([['campus', false]]);
  expect(placed.head).toMatchObject({ kind: 'district', id: 'campus' });
  await page.screenshot({ path: `test-results/d1-placed-${info.project.name}.png` });
  // D2: the city screen shows housing next to food.
  await expect(page.locator('[data-field="city-housing"]')).toContainText('Housing');
  expect(errors).toEqual([]);
});

test('D4: the Reference lists every district, the later ones waiting for their era', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=42&faction=greece&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy);
  await page.locator('[data-action="help"]').click();
  await page.locator('[data-action="open-reference"]').click();
  await page.locator('[data-ref-tab="districts"]').click();
  const ref = page.locator('[data-field="reference"]');
  await expect(ref).toContainText('Campus');
  await expect(ref).toContainText('Diplomatic Quarter');
  await expect(ref).toContainText('Spaceport');
  await expect(ref).toContainText('Acropolis');
  await page.screenshot({ path: `test-results/d4-reference-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('D6: placement explains every tile, the Districts tab, both lenses, drawn districts', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=42&faction=rome&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy);
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const settler = g.view.units.find((u) => u.faction === g.human && u.type === 'settler');
    g.debug.run({ type: 'foundCity', faction: g.human, unit: settler.id });
    g.debug.learn('techs', ['writing', 'bronze_working', 'currency']);
    // Give the new city its second ring, so an Encampment (never next to the centre) has room.
    const c = Object.values(g.state.cities).find((x) => x.faction === g.human);
    const w = g.state.map.width;
    for (let t = 0; t < g.state.owner.length; t += 1) {
      const dx = Math.abs((t % w) - (c.tile % w));
      const dy = Math.abs(Math.floor(t / w) - Math.floor(c.tile / w));
      if (dx <= 2 && dy <= 2 && g.state.owner[t] === null) g.state.owner[t] = c.id;
    }
    g.debug.refresh();
  });
  await page.locator('[data-action="next"]').click();
  const more = page.locator('button', { hasText: /show all/i });
  if (await more.count()) await more.first().click();
  await page.locator('[data-field="options"] button.choose-item[data-item="encampment"]').click();
  // Every tile in reach says something: a valid one its bonus, a refused one why.
  const tips = await page.evaluate(() => {
    const g = window.__atlasGame;
    const c = g.view.cities.find((x) => x.faction === g.human);
    const near = g.view.map.terrain.map((_, t) => t).filter((t) => g.view.map.owner?.[t] === c.id && t !== c.tile);
    return near.map((t) => g.hexTooltip(t)?.title ?? '');
  });
  expect(tips.some((t) => t.startsWith('Can not place here'))).toBe(true);
  const refused = await page.evaluate(() => {
    const g = window.__atlasGame;
    const c = g.view.cities.find((x) => x.faction === g.human);
    const t = g.view.map.terrain.map((_, i) => i).find((i) => g.view.map.owner?.[i] === c.id && i !== c.tile && g.hexTooltip(i)?.title === 'Can not place here');
    return g.hexTooltip(t).lines[0].text;
  });
  expect(refused.length).toBeGreaterThan(5);
  await page.screenshot({ path: `test-results/d6-placing-${info.project.name}.png` });
  // Keys go to the game (focus can leave it when the city panel redraws).
  const key = (k) => page.locator('#game-map').dispatchEvent('keydown', { key: k, bubbles: true });
  await key('Escape');
  // A built Campus with a Library, a planned Commercial Hub and a pillaged Encampment, drawn on the map.
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const c = Object.values(g.state.cities).find((x) => x.faction === g.human);
    const ring = g.state.map.terrain.map((_, t) => t).filter((t) => g.state.owner[t] === c.id && t !== c.tile);
    c.districts = [{ id: 'campus', tile: ring[0], built: true, cost: 54 }, { id: 'commercial_hub', tile: ring[1], built: false, cost: 54 }, { id: 'encampment', tile: ring[2], built: true, cost: 54, pillaged: true }];
    c.buildings.push('library');
    g.debug.refresh();
  });
  await page.evaluate(() => window.__atlasGame.openCity(window.__atlasGame.view.cities.find((x) => x.faction === window.__atlasGame.human).id));
  await page.locator('[data-city-tab="districts"]').click();
  await expect(page.locator('[data-field="district-list"]')).toContainText('Library');
  await expect(page.locator('[data-field="district-list"]')).toContainText('pillaged');
  await page.screenshot({ path: `test-results/d6-districts-tab-${info.project.name}.png` });
  await page.locator('[data-action="close-city"]').click();
  await key('x');
  await expect(page.locator('[data-action="lens-districts"]')).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: `test-results/d6-districts-lens-${info.project.name}.png` });
  await key('a');
  await expect(page.locator('[data-action="lens-appeal"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-action="lens-districts"]')).toHaveAttribute('aria-pressed', 'false');
  await page.screenshot({ path: `test-results/d6-appeal-lens-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
