// Killzone Extrasolar War K11: worlds with character. Every world drawn from its own ground (with
// region names at strategic zoom on the planets), and the map editor opening a Killzone world with
// its committed bases, sites and regions and taking a new site marker.
import { test, expect } from '@playwright/test';

const WORLDS = ['vekta', 'helghan', 'halcyon', 'morrow', 'kerberos', 'bastion', 'ardent', 'midway'];

test('K11: every Killzone world draws its own ground, with region names on the planets', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(240_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?seed=7&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="conversion"]').selectOption('killzone-war');
  await page.locator('[data-tab="players"]').click();
  await page.locator('select[name="faction"]').selectOption('isa');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  for (const w of WORLDS) {
    await page.evaluate((id) => window.__atlasGame.switchWorld(id), w);
    // Everything in sight for the pictures (the war's maps start known but not seen).
    await page.evaluate(() => {
      const g = window.__atlasGame;
      const f = g.view.fog;
      if (f) for (let i = 0; i < f.length; i += 1) f[i] = 2;
      g.mapView.setAmbient(true);
    });
    await page.waitForTimeout(500);
    const ground = await page.evaluate(() => { const m = window.__atlasGame.view.map; return [...new Set(m.terrain.map((t) => m.terrainIds[t]))]; });
    expect(ground.some((id) => ['grassland', 'plains', 'desert', 'tundra', 'snow'].includes(id)), `${w}: no ancient ground`).toBe(false);
    await page.screenshot({ path: `test-results/k11-${w}-${info.project.name}.png` });
    if (['vekta', 'helghan'].includes(w)) {
      expect(await page.evaluate(() => window.__atlasGame.view.map.regionIds?.length ?? 0)).toBeGreaterThan(6);
      await page.evaluate(() => { const mv = window.__atlasGame.mapView; mv.setCamera({ ...mv.camera, zoom: 0.45 }); });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `test-results/k11-${w}-strategic-${info.project.name}.png` });
      await page.evaluate(() => { const mv = window.__atlasGame.mapView; mv.setCamera({ ...mv.camera, zoom: 1 }); });
    }
  }
  expect(errors).toEqual([]);
});

test('K11: the map editor opens Helghan with its bases, sites and regions, and takes a site marker', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/dev.html?map=kw_helghan');
  await expect(page.locator('[data-field="info"]')).toContainText('Killzone world: kw_helghan');
  await page.waitForFunction(() => window.__atlasDev?.editor);
  await page.evaluate(() => window.__atlasDev.editor.ready);
  const before = await page.evaluate(() => window.__atlasDev.editor.overrides().markers);
  expect(before.filter((m) => m.kind === 'city').length).toBe(3);
  expect(before.filter((m) => m.kind === 'site' && m.site === 'oil_rig').length).toBe(2);
  await page.locator('input[name="ed-tool"][value="site"]').check();
  await page.locator('[data-ed="site"]').selectOption('arms_works');
  // A land hex: Pyrrhus's own.
  const at = await page.evaluate(() => { const ed = window.__atlasDev.editor; const m = window.__atlasDev.map; const r = ed.view.canvas.getBoundingClientRect(); const p = ed.view.tileToScreen(12 * m.width + 30); return { x: r.left + p.x, y: r.top + p.y }; });
  await page.evaluate(() => { const ed = window.__atlasDev.editor; ed.view.centreOnTile?.(12 * window.__atlasDev.map.width + 30); });
  const at2 = await page.evaluate(() => { const ed = window.__atlasDev.editor; const m = window.__atlasDev.map; const r = ed.view.canvas.getBoundingClientRect(); const p = ed.view.tileToScreen(12 * m.width + 30); return { x: r.left + p.x, y: r.top + p.y }; });
  await page.mouse.click((at2 ?? at).x, (at2 ?? at).y);
  const after = await page.evaluate(() => window.__atlasDev.editor.overrides().markers);
  expect(after.filter((m) => m.kind === 'site' && m.site === 'arms_works').length).toBe(2);
  await page.screenshot({ path: `test-results/k11-editor-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('K11: the briefing and the Reference say what each world\'s ground is like', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  await page.goto('/?seed=5&debug=1&nosw=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="conversion"]').selectOption('killzone-war');
  await page.locator('[data-tab="players"]').click();
  await page.locator('select[name="faction"]').selectOption('helghast');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });
  const brief = page.locator('[data-field="briefing"]');
  await expect(brief).toBeVisible();
  await brief.locator('.brief-worlds summary').click();
  await expect(brief.locator('.brief-worlds')).toContainText('Kaznan jungle');
  await page.screenshot({ path: `test-results/k11-briefing-${info.project.name}.png` });
  await page.locator('[data-action="close-overlay"]').click();
  await page.locator('[data-action="help"]').click();
  await page.locator('[data-action="open-reference"]').click();
  await page.locator('[data-ref-tab="worlds"]').click();
  const ref = page.locator('[data-field="reference"]');
  await expect(ref).toContainText('Alien jungle');
  await expect(ref).toContainText('Hazard: 10 damage, 35% of turns');
  await expect(ref).toContainText('Hull breach');
  await page.screenshot({ path: `test-results/k11-reference-${info.project.name}.png` });
});
