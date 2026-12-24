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
  await expect(page.locator('.vx-facts')).toContainText('624 frames rendered');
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
  await expect(page.locator('.vx-card')).toHaveCount(10);
  await press(page.getByRole('button', { name: 'French poilu', exact: true }));
  const field = page.locator('.vx-field');
  const box = await field.boundingBox();
  await (info.project.use.hasTouch ? page.touchscreen.tap(box.x + box.width * 0.2, box.y + box.height * 0.8) : page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.8));
  await expect(page.locator('.vx-facts')).toContainText('French poilu (1916): Walk');
  await press(page.getByRole('button', { name: 'German rifleman', exact: true }));
  await press(page.locator('.vx-side').getByRole('button', { name: 'Attack', exact: true }));
  await expect(page.locator('.vx-facts')).toContainText('German rifleman (1916): Shoot');
  await press(page.getByRole('button', { name: 'Fall' }));
  await expect(page.locator('.vx-facts')).toContainText('Death');
  // The Witcher armies: Redania against Nilfgaard, and an infantryman swings at the nearest enemy.
  await press(page.getByRole('button', { name: 'Witcher armies' }));
  await expect(page.locator('.vx-card')).toHaveCount(9);
  await press(page.getByRole('button', { name: 'Redanian infantry', exact: true }));
  await press(page.locator('.vx-side').getByRole('button', { name: 'Attack', exact: true }));
  await expect(page.locator('.vx-facts')).toContainText('Redanian infantry: Attack');
  // Any two of the nine armies can face each other.
  await page.getByLabel('Army on the left').selectOption('witcher-skellige');
  await page.getByLabel('Army on the right').selectOption('witcher-hunt');
  await expect(page.locator('.vx-card')).toHaveCount(15);
  await expect(page.getByRole('button', { name: 'The Hunt King', exact: true })).toBeVisible();
  // The monsters, from four new bodies: a harpy dives at the nearest enemy.
  await page.getByLabel('Army on the left').selectOption('witcher-monsters');
  await expect(page.locator('.vx-card')).toHaveCount(17);
  await press(page.getByRole('button', { name: 'Harpy', exact: true }));
  await press(page.locator('.vx-side').getByRole('button', { name: 'Attack', exact: true }));
  await expect(page.locator('.vx-facts')).toContainText('Harpy: Attack');
  await big(page.locator('.vx-side button:visible'));
  await page.screenshot({ path: `test-results/forge-voxel-gallery-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('Sprite Forge 3D workshop: build, pose, change a shape, export, keep work after a reload', async ({ page }, info) => {
  const errors = watch(page);
  const press = (loc) => (info.project.use.hasTouch ? loc.tap() : loc.click());
  // The workshop now holds over 500 units, so this long walk through it gets a minute.
  test.setTimeout(60000);
  // The 2D Forge links to the workshop.
  await page.goto('/forge/');
  await press(page.getByRole('link', { name: '3D' }));
  await expect(page).toHaveURL(/forge\/voxel\/index\.html$/);
  await expect(page).toHaveTitle('Sprite Forge 3D');
  await expect(page.locator('.ws-parts .part').first()).toBeVisible();
  await expect(page.locator('.ws-ring canvas')).toHaveCount(8);
  // Build: a Brodie helmet, then undo it.
  await press(page.locator('.slot-tab', { hasText: 'Headgear' }));
  await press(page.locator('.ws-parts .part', { hasText: 'Brodie helmet' }));
  await expect(page.locator('.slot-tab.on')).toContainText('Brodie helmet');
  await press(page.getByRole('button', { name: 'Undo' }));
  await expect(page.locator('.slot-tab.on')).not.toContainText('Brodie helmet');
  await press(page.locator('[data-army="ww1-britain"]'));
  await expect(page.locator('.ws-facts')).toContainText('WW1 Britain colours');
  await press(page.getByRole('button', { name: 'Roll a random soldier' }));
  // Pose: turn the head on the second key of Shoot.
  await press(page.getByRole('tab', { name: 'Pose' }));
  await press(page.locator('[data-anim="shoot"]'));
  await press(page.getByRole('button', { name: /^Key 2/ }));
  await press(page.locator('.ws-bones').getByRole('button', { name: 'Head', exact: true }));
  await page.getByRole('spinbutton', { name: 'Turn left or right (number)' }).fill('30');
  await page.getByRole('spinbutton', { name: 'Turn left or right (number)' }).press('Enter');
  await expect(page.locator('.ws-facts')).toContainText('Own moves: Shoot');
  // The frame strip shows every frame, key poses marked; copy key 2's pose, paste it mirrored into key 3; onion skin on.
  await expect(page.locator('.ws-frames button')).toHaveCount(8);
  await expect(page.locator('.ws-frames button.key').first()).toBeVisible();
  await press(page.getByRole('button', { name: 'Copy pose' }));
  await press(page.getByRole('button', { name: /^Key 3/ }));
  await press(page.getByRole('button', { name: 'Paste mirrored' }));
  await page.getByLabel(/Onion skin/).check();
  await press(page.getByRole('button', { name: 'Side view' }));
  await expect(page.locator('#ws-dir')).toHaveText('Zoomed, from the side');
  await press(page.getByRole('button', { name: 'Side view' }));
  await press(page.locator('.ws-frames button').nth(2));
  await expect(page.locator('.ws-frameno')).toHaveText('Frame 3 of 8');
  // Shapes: move the first shape of the body up.
  await press(page.getByRole('tab', { name: 'Shapes' }));
  await press(page.locator('.ws-slotseg button', { hasText: 'Body' }));
  await press(page.getByRole('button', { name: 'Move up' }));
  await expect(page.locator('.ws-facts')).toContainText('Edited parts');
  await press(page.getByRole('button', { name: 'Add a ball' }));
  await expect(page.locator('.ws-shape.on')).toContainText('Rounded');
  // Export: a GIF and the sheet.
  await press(page.getByRole('button', { name: 'Export' }));
  const gif = page.waitForEvent('download');
  await press(page.getByRole('button', { name: 'Download GIF' }));
  expect((await gif).suggestedFilename()).toMatch(/\.gif$/);
  const sheet = page.waitForEvent('download');
  await press(page.getByRole('button', { name: 'Sprite sheet and index' }));
  expect((await sheet).suggestedFilename()).toMatch(/\.png$/);
  await expect(page.locator('.ex-out').last()).toContainText('KB');
  const contact = page.waitForEvent('download');
  await press(page.getByRole('button', { name: 'Every animation of this unit' }));
  expect((await contact).suggestedFilename()).toMatch(/all-animations\.png$/);
  // A game module of this unit alone, seen from the side.
  await page.getByLabel('Units in the module').selectOption('one');
  await page.getByLabel('View', { exact: true }).selectOption('side');
  const mod = page.waitForEvent('download');
  await press(page.getByRole('button', { name: 'Download game module' }));
  expect((await mod).suggestedFilename()).toMatch(/-side\.js$/);
  await press(page.getByRole('button', { name: 'Close' }));
  // A copy of the unit, kept after a reload.
  await press(page.getByRole('button', { name: 'Copy', exact: true }));
  await page.locator('dialog input').fill('Trench raider');
  await press(page.locator('dialog').getByRole('button', { name: 'OK' }));
  await expect(page.locator('.ws-units .unit')).toHaveCount(994);
  await page.waitForTimeout(500);
  await page.reload();
  // the built-in units come first and the saved copy a moment later, which takes a slow machine a while
  await expect(page.locator('.ws-units .unit')).toHaveCount(994, { timeout: 20000 });
  await expect(page.locator('.ws-title')).toHaveText('Trench raider');
  await big(page.locator('.ws-right button:visible'));
  await page.screenshot({ path: `test-results/forge-voxel-workshop-${info.project.name}.png` });
  // The creatures open in the workshop too, each with its own slots: a griffin's wings, a longship's oars.
  await press(page.getByRole('tab', { name: 'Build' }));
  await press(page.locator('.ws-units .unit', { hasText: 'Griffin' }).first());
  await expect(page.locator('.ws-title')).toHaveText('Griffin');
  await expect(page.locator('.slot-tab', { hasText: 'Wings' })).toBeVisible();
  await press(page.locator('.ws-units .unit', { hasText: 'Skellige longship' }).first());
  await expect(page.locator('.slot-tab', { hasText: 'Oars' })).toBeVisible();
  await expect(page.locator('.ws-ring canvas')).toHaveCount(8);
  await page.screenshot({ path: `test-results/forge-voxel-workshop-boat-${info.project.name}.png` });
  // A new unit on any body: a flyer with its own colours and a part of its own.
  await press(page.getByRole('button', { name: 'New', exact: true }));
  await page.locator('dialog select').selectOption('flyer');
  await page.locator('dialog input').fill('Storm harpy');
  await press(page.locator('dialog').getByRole('button', { name: 'Make it' }));
  await expect(page.locator('.ws-title')).toHaveText('Storm harpy');
  await page.getByLabel('Main colour').fill('#3060a0');
  await page.getByLabel('Mirror the west half in the sheet').check();
  await page.getByLabel('Player colour', { exact: true }).selectOption('clothA');
  await page.getByLabel('Try a player colour').fill('#c03030');
  await expect(page.getByRole('button', { name: 'Show its own colour' })).toBeVisible();
  await press(page.locator('[data-look="rendered"]'));
  await expect(page.locator('[data-look="rendered"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Mirror the west half in the sheet')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Use the army\'s colours' })).toBeVisible();
  await press(page.getByRole('tab', { name: 'Shapes' }));
  await press(page.getByRole('button', { name: 'Start a new part in this slot' }));
  await expect(page.locator('.ws-facts')).toContainText('Edited parts');
  await page.screenshot({ path: `test-results/forge-voxel-workshop-new-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('Sprite Forge 3D workshop: a Woodland piece opens seen from one side and lays snow on its tops; a flag opens too', async ({ page }, info) => {
  const errors = watch(page);
  const press = (loc) => (info.project.use.hasTouch ? loc.tap() : loc.click());
  await page.goto('/forge/voxel/index.html');
  await expect(page.locator('.ws-units .unit').first()).toBeVisible();
  await press(page.locator('.ws-units').getByRole('button', { name: 'Tunnel to the Deep Halls', exact: true }));
  await expect(page.locator('.ws-ring canvas')).toHaveCount(1);
  await expect(page.getByLabel('Snow on every top')).not.toBeChecked();
  await press(page.getByLabel('Snow on every top'));
  await expect(page.getByLabel('Snow on every top')).toBeChecked();
  await press(page.locator('.ws-units').getByRole('button', { name: 'Skellige flag (left)', exact: true }));
  await expect(page.locator('.ws-ring canvas')).toHaveCount(1);
  await page.screenshot({ path: `test-results/forge-voxel-workshop-piece-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
