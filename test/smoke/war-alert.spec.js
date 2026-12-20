// December 2026: a declaration of war on you is an alert you cannot miss, with the reason.

import { test, expect } from '@playwright/test';

test('war alert: who declared war on you, and their casus belli', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=42&faction=rome&debug=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame);
  await page.evaluate(() => window.__atlasGame.debug.meetAll());
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const other = g.state.factions.find((f) => f.id !== g.human && !f.minor).id;
    g.debug.encounterEvents([{ type: 'warDeclared', faction: other, target: g.human, casusBelli: 'competingControl', cbParams: { why: 'borders' } }]);
  });
  const card = page.locator('[data-field="encounter"]');
  await expect(card).toBeVisible();
  await expect(card.locator('[data-field="war-title"]')).toContainText('has declared war on you');
  await expect(card.locator('[data-field="war-reason"]')).toContainText('competing control');
  await page.screenshot({ path: `test-results/war-alert-${info.project.name}.png` });
  await card.locator('[data-action="encounter-ok"]').click();
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});
