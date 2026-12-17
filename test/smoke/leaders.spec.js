// December 2026: leaders and city-states that come to you. Meeting a city-state shows who it is
// and what being its suzerain gives; leaders greet you in their own voice; in Diplomacy you can
// declare friendship (answered at once, in their words), and the deal editor offers cities,
// maps, friendship and alliance types, with "What would make this work?".
import { test, expect } from '@playwright/test';

test('city-state cards, leader voices, friendship and the deal editor', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=11&debug=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  // Meet everyone: reveal the map and end the turn (meetings happen at the end of the round).
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const map = g.state.map;
    const land = (i) => i >= 0 && i < map.terrain.length && !/ocean|coast|lake|mountain/.test(map.terrainIds[map.terrain[i]]);
    // A scout beside every foreign city, so everyone meets at the end of the round.
    for (const c of Object.values(g.state.cities)) {
      if (c.faction === g.human) continue;
      const spot = [c.tile + 1, c.tile - 1, c.tile + map.width, c.tile - map.width].find(land);
      if (spot !== undefined) g.debug.spawn('scout', g.human, spot);
    }
  });
  const card = page.locator('[data-field="encounter"]');
  for (let i = 0; i < 4 && !(await card.isVisible()); i += 1) {
    await page.locator('#game-map').focus();
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.press('Shift+Enter');
    await page.waitForFunction(() => !window.__atlasGame.busy);
    await page.waitForTimeout(300);
  }
  await expect(card).toBeVisible();
  await page.screenshot({ path: `test-results/leaders-card-${info.project.name}.png` });
  // Click through the cards; each says something.
  for (let i = 0; i < 20 && (await card.isVisible()); i += 1) {
    await expect(card).not.toBeEmpty();
    const later = card.locator('[data-action="encounter-later"]');
    await (await later.count() ? later : card.locator('[data-action="encounter-ok"]')).click();
  }
  // Diplomacy: a leader's greeting, then declare friendship (answered at once).
  await page.locator('.game-bar [data-action="diplomacy"]').click();
  const leader = page.locator('.dip-leaders .dip-leader').first();
  await leader.click();
  await expect(page.locator('[data-field="leader-says"]')).not.toBeEmpty();
  const friendship = page.locator('[data-action="declare-friendship"]');
  if (await friendship.count()) {
    await friendship.click();
    await expect(page.locator('[data-field="leader-says"]')).not.toBeEmpty();
  }
  await page.locator('[data-action="make-deal"]').click();
  await expect(page.locator('[data-item="give:shareMaps:"]')).toHaveCount(1);
  await expect(page.locator('select[name="allianceType"]')).toHaveCount(1);
  // Ask for a lot of their gold: a no, and the counter button suggests something they would take (or says nothing would).
  await page.locator('input[name="get-gold"]').fill('500');
  await page.locator('input[name="get-gold"]').dispatchEvent('change');
  const ask = page.locator('[data-action="ask-counter"]');
  if (await ask.count()) {
    await ask.click();
    await expect(page.locator('[data-field="counter-note"]')).not.toBeEmpty();
  }
  await page.screenshot({ path: `test-results/leaders-diplomacy-${info.project.name}.png` });
  // City-states show their type on the list.
  const minors = page.locator('[data-field="minors"] .dip-minor');
  if (await minors.count()) await expect(minors.first().locator('svg.icon')).toHaveCount(1);
  expect(errors).toEqual([]);
});
