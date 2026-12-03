// Sprite Forge Build mode: someone new lands on the medieval army and builds a soldier
// from parts (helmet, weapon, colours), adds a second soldier, and rolls a surprise one.
// Screenshots for docs/shots/forge/.

import { test, expect } from '@playwright/test';

test('Sprite Forge Build mode: a soldier from parts, army colours and a new soldier', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const project = () => page.evaluate(() => JSON.parse(localStorage.getItem('sprite-forge.project') || 'null'));
  const unitOf = async () => { const p = await project(); const v = await page.evaluate(() => JSON.parse(localStorage.getItem('sprite-forge.view') || '{}')); return p?.units[v.unitId] || { parts: {}, strike: {} }; };
  const hideToast = () => page.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.style.transition = 'none'; t.className = ''; } });

  await page.goto('/forge/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // A first visit opens Build on the medieval army.
  await expect(page.getByRole('tab', { name: 'Build' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.slot-tab')).toHaveCount(9);
  await expect(page.locator('.part-grid .part').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Knight/ })).toBeVisible();
  await hideToast();
  await page.screenshot({ path: `test-results/forge-build-start-${info.project.name}.png` });

  // Helmet: the great helm; weapon: the axe (its attack becomes an axe chop).
  await page.locator('[data-slot="helmet"]').click();
  await page.locator('[data-part="helm-great"]').click();
  await expect.poll(async () => (await unitOf()).parts.helmet).toBe('helm-great');
  await page.locator('[data-slot="weapon"]').click();
  await page.locator('[data-part="weapon-axe"]').click();
  await expect.poll(async () => (await unitOf()).strike.kind).toBe('axe');
  // A bow makes an archer: the attack becomes draw and loose.
  await page.locator('[data-part="weapon-longbow"]').click();
  await expect.poll(async () => (await unitOf()).anims.attack).toBe('shoot');
  await expect(page.locator('.part-grid .part')).toHaveCount(16);
  await hideToast();
  await page.screenshot({ path: `test-results/forge-build-weapons-${info.project.name}.png` });
  // Optional slots can be emptied; required ones cannot.
  await page.locator('[data-slot="shield"]').click();
  await expect(page.locator('[data-part="none"]')).toHaveCount(1);
  await page.locator('[data-part="none"]').click();
  await expect.poll(async () => (await unitOf()).parts.shield).toBeUndefined();
  await page.locator('[data-slot="torso"]').click();
  await expect(page.locator('[data-part="none"]')).toHaveCount(0);

  // Army colours and skin.
  await page.locator('[data-faction="blue"]').click();
  await expect.poll(async () => { const p = await project(); return p?.palette[p?.roles.clothA.letters[2]]; }).toBe('#3164b0');
  await page.locator('[data-skin="tan"]').click();
  await expect.poll(async () => { const p = await project(); return p?.palette[p?.roles.skin.letters[2]]; }).toBe('#a8703f');
  await hideToast();
  await page.screenshot({ path: `test-results/forge-build-blue-${info.project.name}.png` });

  // Add a soldier (a copy to vary), then roll a surprise one.
  await expect.poll(project).not.toBeNull();
  const before = Object.keys((await project()).units).length;
  await page.locator('[data-action="new-soldier"]').click();
  await expect.poll(async () => Object.keys((await project()).units).length).toBe(before + 1);
  await page.locator('[data-action="surprise"]').click();
  const u = await unitOf();
  for (const req of ['head', 'torso', 'legs', 'weapon']) expect(u.parts[req]).toBeTruthy();

  // Draw mode still works on a built soldier.
  await page.getByRole('tab', { name: 'Draw', exact: true }).click();
  await expect(page.locator('canvas.editor')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Sprite Forge: the four Witcher-war armies open from Packs, three soldiers each, ready to build', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/forge/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Build' })).toHaveAttribute('aria-selected', 'true');
  for (const [id, title, first] of [['witcher-redania', 'Redania', 'Redanian infantry'], ['witcher-nilfgaard', 'Nilfgaard', 'Nilfgaardian heavy infantry'], ['witcher-scoiatael', "Scoia'tael", "Scoia'tael archer"], ['witcher-witchers', 'Witchers', 'Aldric, veteran witcher']]) {
    await page.getByRole('button', { name: 'Packs' }).click();
    await page.locator(`[data-pack="${id}"] button`).click();
    await page.getByRole('dialog', { name: `Open ${title}` }).getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.locator('.units .unit')).toHaveCount(3);
    await expect(page.getByRole('tab', { name: 'Build' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.build h2')).toContainText(first);
  }
  // The witchers: a second sword on the back in the Cape or pack slot.
  await expect(page.locator('[data-slot="back"]')).toContainText('Sword on the back');
  await page.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.style.transition = 'none'; t.className = ''; } });
  await page.screenshot({ path: `test-results/forge-witchers-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('Sprite Forge: the Monsters pack opens, mixes sizes, and shows a death animation', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/forge/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('.build .slot-tab').first()).toBeVisible();
  await page.getByRole('button', { name: 'Packs' }).click();
  await page.locator('[data-pack="witcher-monsters"] button').click();
  await page.getByRole('dialog', { name: 'Open Monsters' }).getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.locator('.units .unit')).toHaveCount(5);
  // Not built from parts, so it opens for drawing; the preview has a Death cell.
  await expect(page.getByRole('tab', { name: 'Draw', exact: true })).toHaveAttribute('aria-selected', 'true');
  for (const name of ['Nekker', 'Ghoul', 'Drowner', 'Water hag', 'Fleder']) {
    await page.locator('.units .unit', { hasText: name }).click();
    await expect(page.locator('.pv', { hasText: 'Death' }).first()).toBeVisible();
  }
  // The canvas follows the unit's own size: the fleder's frame is wider than the nekker's.
  const ratio = async () => page.locator('canvas.editor').evaluate((c) => c.width / c.height);
  const fleder = await ratio();
  await page.locator('.units .unit', { hasText: 'Nekker' }).click();
  expect(Math.abs((await ratio()) - 45 / 34)).toBeLessThan(0.05);
  expect(Math.abs(fleder - 59 / 46)).toBeLessThan(0.05);
  await page.getByRole('tab', { name: 'Animate' }).click();
  await page.getByRole('tab', { name: 'Death' }).click();
  await page.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.style.transition = 'none'; t.className = ''; } });
  await page.screenshot({ path: `test-results/forge-monsters-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('Sprite Forge: a world war army opens in Build, swaps a weapon, and the rifleman has a bayonet charge', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/forge/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('.build .slot-tab').first()).toBeVisible();
  await page.getByRole('button', { name: 'Packs' }).click();
  await page.locator('[data-pack="ww2-usa"] button').click();
  await page.getByRole('dialog', { name: 'Open WW2 USA' }).getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.locator('.units .unit')).toHaveCount(5);
  await expect(page.getByRole('tab', { name: 'Build' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.build h2')).toContainText('Rifleman');
  await expect(page.locator('.pv', { hasText: 'Charge' }).first()).toBeVisible();
  // Weapons: every firearm in the library, shown on this soldier.
  await page.locator('[data-slot="weapon"]').click();
  await expect(page.locator('.part-grid .part')).toHaveCount(10);
  await page.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.style.transition = 'none'; t.className = ''; } });
  await page.screenshot({ path: `test-results/forge-ww2-usa-${info.project.name}.png` });
  // Swap to the submachine gun: the attack becomes a burst and the bayonet charge goes.
  await page.locator('[data-part="weapon-smg"]').click();
  await expect(page.locator('.pv', { hasText: 'Charge' })).toHaveCount(0);
  expect(errors).toEqual([]);
});
