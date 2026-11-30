// Historical theatres H1: the map editor on the developer page. The Mediterranean opens with its
// regions and the real coastline; painting a hex, placing a start marker and toggling a river
// edge become overrides; a text code is made; undo works; a test game starts on the edited map.
import { test, expect } from '@playwright/test';

test('H1: the map editor paints, exports a code, undoes and starts a test game', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/dev.html?map=earth_mediterranean');
  await expect(page.locator('[data-field="info"]')).toContainText('real-world map: earth_mediterranean');
  await page.waitForFunction(() => window.__atlasDev?.editor);
  await page.evaluate(() => window.__atlasDev.editor.ready);
  const box = await page.locator('#map-host').boundingBox();
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const tile = await page.evaluate(([x, y]) => { const ed = window.__atlasDev.editor; const r = ed.view.canvas.getBoundingClientRect(); return ed.view.tileAt(x - r.left, y - r.top); }, [at.x, at.y]);
  const width = await page.evaluate(() => window.__atlasDev.map.width);
  await page.locator('[data-ed="terrain"]').selectOption('tundra');
  await page.mouse.click(at.x, at.y);
  const key = `${tile % width},${Math.floor(tile / width)}`;
  expect((await page.evaluate(() => window.__atlasDev.editor.overrides())).tiles[key]).toEqual({ t: 'tundra' });
  await page.screenshot({ path: `test-results/h1-editor-${info.project.name}.png` });

  await page.locator('[data-ed-action="code"]').click();
  await expect(page.locator('[data-ed="code"]')).toHaveValue(/^ATLASMAP1:/);
  await page.keyboard.press('Control+z');
  expect((await page.evaluate(() => window.__atlasDev.editor.overrides())).tiles[key]).toBeUndefined();
  // Load the code back: the edit returns.
  await page.locator('[data-ed-action="load"]').click();
  await expect.poll(() => page.evaluate((k) => window.__atlasDev.editor.overrides().tiles[k], key)).toEqual({ t: 'tundra' });

  const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('[data-ed-action="play"]').click()]);
  await tab.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  const game = await tab.evaluate((i) => ({ preset: window.__atlasGame.state.map.preset, terrain: window.__atlasGame.state.map.terrainIds[window.__atlasGame.state.map.terrain[i]], players: window.__atlasGame.state.factions.length }), tile);
  expect(game).toEqual({ preset: 'earth_mediterranean', terrain: 'tundra', players: 5 });
  expect(errors).toEqual([]);
});
