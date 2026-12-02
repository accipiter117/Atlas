// Sprite Forge (forge/): the standalone sprite builder, in a real browser.
// Opens the Woodland set (a first visit starts in Build mode with the medieval army), draws and undoes, animates, previews, and exports:
// downloads, then a dry run, a test write and a commit to a stand-in GitHub that
// records every request (no real token or network). Touch runs use taps only.

import { test, expect } from '@playwright/test';

test('Sprite Forge: draw, animate, preview and export', async ({ page }, info) => {
  const errors = [];
  // GitHub answers 404 for a file that does not exist yet; the browser logs that, and it is expected.
  page.on('console', (m) => { if (m.type() === 'error' && !(m.location().url || '').startsWith('https://api.github.com/')) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const touch = info.project.use.hasTouch;
  const press = (loc) => (touch ? loc.tap() : loc.click());

  // A stand-in for api.github.com: remembers what was written.
  const repo = {};
  const calls = [];
  await page.route('https://api.github.com/**', async (route) => {
    const req = route.request(); const url = new URL(req.url());
    calls.push({ method: req.method(), path: url.pathname, auth: req.headers().authorization });
    const path = decodeURIComponent(url.pathname.split('/contents/')[1] || '');
    if (!url.pathname.includes('/contents/')) return route.fulfill({ json: { full_name: 'tester/Root', default_branch: 'main', permissions: { push: true } } });
    if (req.method() === 'GET') return repo[path] ? route.fulfill({ json: repo[path] }) : route.fulfill({ status: 404, json: { message: 'Not Found' } });
    const body = req.postDataJSON();
    repo[path] = { sha: `sha-${Object.keys(repo).length}`, content: body.content, branch: body.branch, message: body.message, prev: body.sha };
    return route.fulfill({ status: 201, json: { commit: { sha: 'c1', html_url: 'https://github.com/tester/Root/commit/c1' } } });
  });

  await page.goto('/forge/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page).toHaveTitle('Sprite Forge');
  // A first visit lands in Build mode on the medieval army; open Woodland and go to Draw.
  await expect(page.getByRole('tab', { name: 'Build' })).toHaveAttribute('aria-selected', 'true');
  await press(page.getByRole('button', { name: 'Open Woodland', exact: true }));
  await press(page.locator('dialog .primary', { hasText: 'Open' }).last());
  await expect(page.getByRole('tab', { name: 'Draw', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: /Cat \(Marquise\)/ })).toBeVisible();
  for (const name of ['Bird (Eyrie)', 'Raccoon (Vagabond)', 'Woodlander (Alliance)']) await expect(page.getByRole('button', { name: new RegExp(name.replace(/[()]/g, '\\$&')) })).toBeVisible();

  // Every button is big enough to tap.
  for (const b of await page.locator('aside.left button:visible, header button:visible').all()) {
    const box = await b.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }

  // Draw a pixel on the cat's body, see the autosave, undo it.
  const canvas = page.locator('canvas.editor');
  const box = await canvas.boundingBox();
  const z = box.width / 45;
  const cell = (x, y) => ({ x: (x + 5 + 0.5) * z, y: (y + 10 + 0.5) * z });
  await press(page.getByRole('button', { name: 'Colour R capital', exact: true }));
  await press(page.getByRole('button', { name: 'Pencil' }));
  await (touch ? canvas.tap({ position: cell(1, 1) }) : canvas.click({ position: cell(1, 1) }));
  const bodyRow = () => page.evaluate(() => JSON.parse(localStorage.getItem('sprite-forge.project') || 'null')?.units.marquise.layers.body);
  await expect.poll(async () => (await bodyRow())?.y).toBe(0);
  await expect.poll(async () => (await bodyRow())?.rows[1][1]).toBe('R');
  await press(page.getByRole('button', { name: 'Undo' }));
  await expect.poll(async () => (await bodyRow())?.rows[1][1]).toBe('.');
  await page.screenshot({ path: `test-results/forge-draw-${info.project.name}.png` });

  // Animate: the sword swing has 8 frames; lunge frame 5 a pixel further and see it in the pose.
  await press(page.getByRole('tab', { name: 'Animate' }));
  await press(page.getByRole('tab', { name: 'Attack' }));
  await expect(page.locator('.strip .frame')).toHaveCount(8);
  await press(page.locator('.strip .frame').nth(4));
  await expect(page.getByText('Body lean or lunge 2, 0')).toBeVisible();
  await press(page.getByRole('button', { name: 'Body lean or lunge right' }));
  await expect(page.getByText('Body lean or lunge 3, 0')).toBeVisible();
  await expect(page.locator('.dial').first()).toBeVisible();
  // The follow-through frame loses spark pixels past the bottom edge: the Forge says so.
  await expect(page.locator('.strip .frame.clip')).toHaveCount(1);
  await press(page.locator('.strip .frame').nth(6));
  await expect(page.locator('.canvas-note')).toContainText('past the canvas edge');
  await page.screenshot({ path: `test-results/forge-animate-${info.project.name}.png` });
  await expect(page.locator('.preview .pv-row.game canvas')).toHaveCount(4);

  // Export: downloads, then the repo export with a stand-in GitHub.
  await press(page.getByRole('button', { name: 'Export' }));
  const dl = page.waitForEvent('download');
  await press(page.getByRole('button', { name: 'sprites.js (for the game)' }));
  const js = await (await dl).path();
  const text = await import('node:fs/promises').then((fs) => fs.readFile(js, 'utf8'));
  expect(text).toContain('export function buildSprites()');
  expect(text).toContain('FORGE-PROJECT-START');
  const gif = page.waitForEvent('download');
  await press(page.getByRole('button', { name: 'Download GIF' }));
  expect((await gif).suggestedFilename()).toMatch(/\.gif$/);

  await page.getByLabel('Token (fine-grained, Contents: Read and write)').fill('github_pat_test');
  await page.getByLabel('Owner').fill('tester');
  await expect(page.locator('.target')).toContainText('tester/Root');
  await expect(page.locator('.target')).toContainText('sprites/woodland.json');
  await press(page.getByRole('button', { name: 'Check token' }));
  await expect(page.locator('.ex-out')).toContainText('Ready: the token can write to tester/Root');
  await press(page.getByRole('button', { name: 'Dry run' }));
  await expect(page.locator('.ex-out')).toContainText('nothing was written');
  await expect(page.locator('.ex-out')).toContainText('sprites/woodland.json: create');
  expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0);

  await press(page.getByRole('button', { name: 'Test write' }));
  await press(page.getByRole('button', { name: 'Write test files' }));
  await expect(page.locator('.ex-out')).toContainText('forge-test/sprites.js: created');
  expect(Object.keys(repo).sort()).toEqual(['forge-test/sprites.js', 'forge-test/woodland.json']);

  await press(page.getByRole('button', { name: 'Commit to repo' }));
  await expect(page.getByRole('dialog', { name: 'Commit to repo' })).toContainText('tester/Root');
  await page.screenshot({ path: `test-results/forge-commit-${info.project.name}.png` });
  await press(page.getByRole('button', { name: 'Commit', exact: true }));
  await expect(page.locator('.ex-out')).toContainText('sprites/sprites.js: created');
  expect(repo['sprites/woodland.json'].branch).toBe('main');
  const saved = JSON.parse(Buffer.from(repo['sprites/woodland.json'].content, 'base64').toString());
  expect(saved.units.marquise.layers.body.rows.length).toBeGreaterThan(10);
  expect(calls.every((c) => c.auth === 'Bearer github_pat_test')).toBe(true);
  // A second commit with nothing changed writes nothing.
  const puts = calls.filter((c) => c.method === 'PUT').length;
  await press(page.getByRole('button', { name: 'Commit to repo' }));
  await press(page.getByRole('button', { name: 'Commit', exact: true }));
  await expect(page.locator('.ex-out')).toContainText('unchanged');
  expect(calls.filter((c) => c.method === 'PUT').length).toBe(puts);

  expect(errors).toEqual([]);
});
