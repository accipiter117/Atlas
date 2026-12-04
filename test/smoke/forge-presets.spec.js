// Sprite Forge Phase 1 (forge/presets/): a new set from a body template with palette roles,
// faction palettes recolouring every role, a Lospec palette (from a stand-in Lospec), and the
// Woodland units opened from their parts pack. Screenshots for docs/shots/forge/.

import { test, expect } from '@playwright/test';

const PALETTE = { name: 'Stand-in sixteen', colors: ['1a1c2c', '5d275d', 'b13e53', 'ef7d57', 'ffcd75', 'a7f070', '38b764', '257179', '29366f', '3b5dc9', '41a6f6', '73eff7', 'f4f4f4', '94b0c2', '566c86', '333c57'] };

test('Sprite Forge presets: templates, palette roles, factions, Lospec and packs', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('https://lospec.com/**', (route) => route.fulfill({ json: PALETTE, headers: { 'access-control-allow-origin': '*' } }));
  const hideToast = () => page.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.style.transition = 'none'; t.className = ''; } });
  const project = () => page.evaluate(() => JSON.parse(localStorage.getItem('sprite-forge.project') || 'null'));

  await page.goto('/forge/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Build' })).toBeVisible();

  // New set: nine templates (the last is map scenery); human infantry in the blue palette.
  await page.getByRole('button', { name: 'New set' }).click();
  await expect(page.locator('.cards .card')).toHaveCount(9);
  await expect(page.locator('.factions .faction')).toHaveCount(12);
  await page.locator('dialog [data-template="human-infantry"]').click();
  await page.locator('dialog [data-faction="blue"]').click();
  await page.screenshot({ path: `test-results/forge-new-set-${info.project.name}.png` });
  await page.locator('[data-action="start-template"]').click();
  await expect.poll(async () => (await project())?.template).toBe('human-infantry');
  let p = await project();
  expect([p.grid.w, p.grid.h]).toEqual([24, 32]);
  expect(Object.keys(p.roles)).toEqual(['skin', 'clothA', 'clothB', 'metal', 'leather', 'accent']);
  expect(p.palette[p.roles.clothA.letters[2]]).toBe('#3164b0');

  // Every top bar button fits on one row at laptop width, even with a longer set name.
  const tops = await page.locator('header.top > button').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);

  // Draw a few pixels in cloth A, with the template's anchors showing.
  const canvas = page.locator('canvas.editor');
  const box = await canvas.boundingBox();
  const z = box.width / (24 + 6 + 22);
  for (let x = 10; x < 14; x++) for (let y = 10; y < 16; y++) await canvas.click({ position: { x: (x + 6 + 0.5) * z, y: (y + 12 + 0.5) * z } });
  await hideToast();
  await page.screenshot({ path: `test-results/forge-anchors-${info.project.name}.png` });

  // Palette roles: the ash faction recolours cloth A; the pixels keep their letter.
  await page.locator('[data-action="roles"]').click();
  await expect(page.locator('.role')).toHaveCount(6);
  await page.locator('.dlg [data-faction="ash"]').click();
  await expect.poll(async () => { const q = await project(); return q.palette[q.roles.clothA.letters[2]]; }).toBe('#6a6660');
  // Lospec: fetch a palette (a stand-in), and every role takes only its colours.
  await page.getByLabel('Lospec palette').fill('endesga-32');
  await page.locator('[data-action="lospec-fetch"]').click();
  await expect(page.locator('.imported i')).toHaveCount(16);
  await page.locator('[data-action="lospec-apply"]').click();
  await expect.poll(async () => { const q = await project(); return Object.values(q.roles).every((r) => [...r.letters].every((ch) => PALETTE.colors.includes(q.palette[ch].slice(1)))); }).toBe(true);
  await expect(page.locator('#toast')).toContainText('16 colours');
  await page.locator('dialog.dlg').evaluate((el) => { el.scrollTop = 0; el.querySelector('.dlg-body').scrollTop = 0; });
  await page.screenshot({ path: `test-results/forge-roles-${info.project.name}.png` });
  await page.keyboard.press('Escape');

  // Packs: the Woodland pack opens its four units, built from 25 parts.
  await page.getByRole('button', { name: 'Packs' }).click();
  await expect(page.locator('[data-pack="woodland"]')).toContainText('Woodland');
  await hideToast();
  await page.screenshot({ path: `test-results/forge-packs-${info.project.name}.png` });
  await page.locator('[data-pack="woodland"] button').click();
  await page.getByRole('dialog', { name: 'Open Woodland' }).getByRole('button', { name: 'Open', exact: true }).click();
  await expect.poll(async () => (await project())?.pack).toBe('woodland');
  p = await project();
  expect(Object.keys(p.units)).toEqual(['marquise', 'eyrie', 'vagabond', 'alliance']);
  expect(errors).toEqual([]);
});
