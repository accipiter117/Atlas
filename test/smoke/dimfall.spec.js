// Dimfall (dimfall/): the page loads, a trip starts at home and saves, and "Move your saves" carries everything
// to another address (127.0.0.1 and localhost count as two sites, so each has its own saves). Text that is cut
// short or not a save must change nothing. One laptop size is enough: the page draws in software here, slowly.

import { test, expect } from '@playwright/test';

const ready = (p) => expect(p.locator('#go')).toBeEnabled({ timeout: 180000 });
const kept = (p) => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter((k) => k.startsWith('carrick')).sort().map((k) => [k, localStorage[k]])));

test('Dimfall starts, saves, and moves its saves to another address', async ({ page, context, baseURL }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one size is enough');
  test.setTimeout(600000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('dimfall/');
  await ready(page);
  await page.locator('#go').click();
  await page.waitForTimeout(3000);
  await page.keyboard.press('p');
  await page.locator('#slots button').first().click();
  await expect(page.locator('#pauseMsg')).toHaveText('Saved.');
  await page.reload();
  await ready(page);
  await expect(page.locator('#cont')).toBeVisible();
  const mine = await kept(page);
  await page.locator('#move summary').click();
  await page.getByRole('button', { name: 'Copy my saves' }).click();
  await expect(page.locator('#move textarea')).toHaveValue(/^DIMFALL1\./);
  const text = await page.locator('#move textarea').inputValue();

  const other = await context.newPage();
  other.on('pageerror', (e) => errors.push(String(e)));
  await other.goto(new URL('dimfall/', baseURL.replace('127.0.0.1', 'localhost')).href);
  await ready(other);
  const before = await kept(other);
  await other.locator('#move summary').click();
  const load = other.locator('#move button').nth(1);
  for (const bad of ['hello', text.slice(0, text.length / 2)]) {
    await other.locator('#move textarea').fill(bad);
    await load.click();
    await expect(other.locator('#move [role=status]')).toContainText('not a whole set of saves');
    expect(await kept(other)).toBe(before);
  }
  await other.locator('#move textarea').fill(text);
  await load.click();
  await expect(other.locator('#cont')).toBeVisible({ timeout: 180000 });
  expect(await kept(other)).toBe(mine);
  expect(errors).toEqual([]);
});
