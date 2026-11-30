// Killzone Extrasolar War: every leader's portrait is made from the RTS game's own fine sprites
// (tools/gen/kz-portraits.mjs) and shows in Diplomacy (playing the ISA, so Templar is you).
import { test, expect } from '@playwright/test';

test('Killzone: every rival leader has a portrait from the RTS sprites in Diplomacy', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=3&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="conversion"]').selectOption('killzone-war');
  await page.locator('[data-tab="players"]').click();
  await page.locator('select[name="faction"]').selectOption('isa');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  // Meet everyone, then open Diplomacy.
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const ids = g.state.factions.map((f) => f.id);
    const pairs = [];
    for (const a of ids) for (const b of ids) if (a < b) pairs.push(`${a}|${b}`);
    g.state.diplomacy.met = pairs;
    g.debug.refresh();
  });
  await page.locator('#game-map').dispatchEvent('keydown', { key: 'd', bubbles: true });
  const faces = page.locator('img[src*="leader."]:visible');
  await expect(faces.first()).toBeVisible();
  const srcs = await faces.evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')));
  for (const id of ['visari', 'varga', 'kerr', 'stahl', 'orlock']) expect(srcs.some((s) => s.includes(`leader.${id}`)), `${id} shows`).toBe(true);
  const loaded = await faces.evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0));
  expect(loaded).toBe(true);
  await page.screenshot({ path: `test-results/kz-portraits-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
