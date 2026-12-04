// Sprite Forge 3D (voxel) pages, in a real browser: the preview renders units live and turns
// them; the gallery loads them from their sheets, marches one about and makes one fire. No
// console errors, and every control is big enough to tap.

import { test, expect } from '@playwright/test';

const watch = (page) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
};
const big = async (buttons) => {
  for (const b of await buttons.all()) {
    const box = await b.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
};

test('Sprite Forge 3D preview: pick a unit, turn, shoot, 16 directions, no errors', async ({ page }, info) => {
  const errors = watch(page);
  const press = (loc) => (info.project.use.hasTouch ? loc.tap() : loc.click());
  await page.goto('/forge/voxel/preview.html');
  await expect(page).toHaveTitle('Sprite Forge 3D preview');
  await expect(page.locator('.vx-stage canvas')).toHaveCount(3);
  await expect(page.locator('.vx-ring canvas')).toHaveCount(8);
  await expect(page.locator('.vx-facts')).toContainText('304 frames rendered');
  const drawn = await page.locator('.vx-stage canvas').last().evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return n;
  });
  expect(drawn).toBeGreaterThan(1000);
  await press(page.getByRole('button', { name: 'German rifleman', exact: true }));
  await expect(page.locator('.vx-top')).toContainText('German rifleman');
  await press(page.locator('[data-anim="shoot"]'));
  await press(page.locator('.vx-dial').getByRole('button', { name: 'Face South-west', exact: true }));
  await expect(page.locator('.vx-facts')).toContainText('Facing South-west, shoot');
  await press(page.locator('.vx-ring').getByRole('button', { name: 'Face North', exact: true }));
  await expect(page.locator('.vx-facts')).toContainText('Facing North,');
  await press(page.getByRole('button', { name: '16 directions' }));
  await expect(page.locator('.vx-ring canvas')).toHaveCount(16);
  await expect(page.locator('.vx-facts')).toContainText('Facing North,');
  await big(page.locator('.vx-side button:visible'));
  await page.screenshot({ path: `test-results/forge-voxel-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('Sprite Forge 3D gallery: units load from their sheets, march and fire', async ({ page }, info) => {
  const errors = watch(page);
  const press = (loc) => (info.project.use.hasTouch ? loc.tap() : loc.click());
  await page.goto('/forge/voxel/gallery.html');
  await expect(page).toHaveTitle('Sprite Forge 3D gallery');
  await expect(page.locator('.vx-card')).toHaveCount(2);
  await press(page.getByRole('button', { name: 'French poilu', exact: true }));
  const field = page.locator('.vx-field');
  const box = await field.boundingBox();
  await (info.project.use.hasTouch ? page.touchscreen.tap(box.x + box.width * 0.2, box.y + box.height * 0.8) : page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.8));
  await expect(page.locator('.vx-facts')).toContainText('French poilu (1916): Walk');
  await press(page.getByRole('button', { name: 'German rifleman', exact: true }));
  await press(page.getByRole('button', { name: 'Fire' }));
  await expect(page.locator('.vx-facts')).toContainText('German rifleman (1916): Shoot');
  await press(page.getByRole('button', { name: 'Fall' }));
  await expect(page.locator('.vx-facts')).toContainText('Death');
  await big(page.locator('.vx-side button:visible'));
  await page.screenshot({ path: `test-results/forge-voxel-gallery-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
