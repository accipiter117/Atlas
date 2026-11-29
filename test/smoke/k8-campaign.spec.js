// Killzone Extrasolar War K8: a campaign you can follow. New game ticks the war's ways to win;
// the game opens on your home world with the briefing; the star map names every base and has
// a Forces list; the reference opens from Help and from the "?" beside a build item.
import { test, expect } from '@playwright/test';

test('K8: briefing at home, bases on the star map, Forces and the reference', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=9&debug=1&nosw=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="conversion"]').selectOption('killzone-war');
  await page.locator('[data-tab="victory"]').click();
  for (const id of ['war_capitals', 'war_support', 'war_territory', 'war_time']) await expect(page.locator(`input[name="victory-${id}"]`)).toBeChecked();
  await page.locator('[data-tab="players"]').click();
  await page.locator('select[name="faction"]').selectOption('helghast');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });

  // The briefing, on Helghan.
  const brief = page.locator('[data-field="briefing"]');
  await expect(brief).toBeVisible();
  await expect(brief).toContainText('Helghast Navy');
  await expect(brief).toContainText('Pyrrhus on Helghan');
  await expect(brief).toContainText('Hold the system');
  expect(await page.evaluate(() => window.__atlasGame.viewWorld)).toBe('helghan');
  await page.screenshot({ path: `test-results/k8-briefing-${info.project.name}.png` });
  await page.locator('[data-action="close-overlay"]').click();
  await expect(page.locator('select.world-select')).toHaveValue('helghan');

  // The star map names the bases; Forces lists your fleet and every base.
  await page.locator('[data-action="starmap"]').click();
  await expect(page.locator('.world-card[data-world="helghan"]')).toContainText('Stahl Foundry (Stahl)');
  await page.locator('[data-action="forces"]').click();
  const forces = page.locator('[data-field="forces"]');
  await expect(forces).toContainText('Fleet over Helghan');
  await expect(forces).toContainText('Black Dock (Navy)');
  await page.screenshot({ path: `test-results/k8-forces-${info.project.name}.png` });
  await forces.locator('[data-forces-fleet]').first().click();
  await expect(page.locator('.fleet-btn.selected')).toBeVisible();
  await page.locator('[data-action="close-starmap"]').click();

  // The reference: from Help, and at one item from a base's build list.
  await page.locator('[data-action="help"]').click();
  await page.locator('[data-action="open-reference"]').click();
  await expect(page.locator('[data-field="reference"]')).toContainText('Assault trooper');
  await expect(page.locator('[data-field="reference"]')).not.toContainText('Home Guard militia');
  await page.locator('[data-ref-tab="ships"]').click();
  await expect(page.locator('[data-field="reference"]')).toContainText('Carries 2 army groups');
  await page.locator('[data-action="close-reference"]').click();
  await page.evaluate(() => { const g = window.__atlasGame; const c = g.view.cities.find((x) => x.faction === g.human); g.openCity(c.id); });
  const info1 = page.locator('[data-ref-item]').first();
  const ref = await info1.getAttribute('data-ref-item');
  await info1.click();
  await expect(page.locator(`[data-ref="${ref}"]`)).toHaveClass(/ref-focus/);
  await page.screenshot({ path: `test-results/k8-reference-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
