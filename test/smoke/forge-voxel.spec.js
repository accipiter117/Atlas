// Sprite Forge 3D (voxel) preview, in a real browser: the soldier renders in 8 directions,
// turns with the dial or the ring, plays idle and walk, with no console errors.

import { test, expect } from '@playwright/test';

test('Sprite Forge 3D preview: turn, walk, no errors', async ({ page }, info) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const touch = info.project.use.hasTouch;
  const press = (loc) => (touch ? loc.tap() : loc.click());
  await page.goto('/forge/voxel/preview.html');
  await expect(page).toHaveTitle('Sprite Forge 3D preview');
  await expect(page.locator('.vx-stage canvas')).toHaveCount(3);
  await expect(page.locator('.vx-ring canvas')).toHaveCount(8);
  await expect(page.locator('.vx-facts')).toContainText('128 frames rendered');
  // Something is drawn in the zoomed view.
  const drawn = await page.locator('.vx-stage canvas').last().evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return n;
  });
  expect(drawn).toBeGreaterThan(1000);
  await press(page.getByRole('button', { name: 'Walk', exact: true }));
  await press(page.locator('.vx-dial').getByRole('button', { name: 'Face South-west', exact: true }));
  await expect(page.locator('.vx-facts')).toContainText('Facing South-west, walk');
  await press(page.locator('.vx-ring').getByRole('button', { name: 'Face North', exact: true }));
  await expect(page.locator('.vx-facts')).toContainText('Facing North');
  for (const b of await page.locator('.vx-side button:visible').all()) {
    const box = await b.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: `test-results/forge-voxel-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
