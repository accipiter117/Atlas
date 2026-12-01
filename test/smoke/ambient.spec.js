// Ambient sparkle: sun glints on the sea and lakes every 0.5 s, a few glints along rivers, hot air
// rising off desert, glitter on snow and tundra, and gusts that sway woods and stir grass.
// Cosmetic only: frames change over time, the game does not, and nothing moves with reduced motion.
import { test, expect } from '@playwright/test';

async function start(page) {
  await page.goto('/?seed=42&faction=egypt&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy);
  // Everything in sight (the effects play only on hexes you can see right now).
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const f = g.state.fog?.[g.human];
    if (f) for (let i = 0; i < f.length; i += 1) f[i] = 2;
    g.debug.refresh();
  });
  await page.waitForTimeout(300);
}

/**
 * How many pixel channels of the map canvas differ between two moments `wait` ms apart (1.1 s
 * is two sea cycles). Compared inside the page: copying millions of numbers out of the browser
 * was slow enough to time out on a busy machine.
 */
async function changed(page, wait = 1100) {
  const before = await page.evaluate(() => window.__atlasGame.fingerprint());
  const n = await page.evaluate(async (ms) => {
    const c = document.querySelector('#game-map canvas');
    const g = c.getContext('2d');
    const a = g.getImageData(0, 0, c.width, c.height).data;
    await new Promise((r) => setTimeout(r, ms));
    const b = g.getImageData(0, 0, c.width, c.height).data;
    let d = 0;
    for (let k = 0; k < a.length; k += 1) if (k % 4 !== 3 && a[k] !== b[k]) d += 1;
    return d;
  }, wait);
  const after = await page.evaluate(() => window.__atlasGame.fingerprint());
  return { n, same: before === after };
}

test('the map twinkles over time, and the game never changes because of it', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  await start(page);
  const r = await changed(page);
  expect(r.n).toBeGreaterThan(50);
  expect(r.same).toBe(true);
  await page.screenshot({ path: `test-results/ambient-${info.project.name}.png` });
});

test('with reduced motion nothing twinkles', async ({ browser }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  await start(page);
  // Let the map settle first: under a busy full run, sprites and terrain chunks can still be
  // loading for a while, which changes pixels for reasons that have nothing to do with motion.
  for (let k = 0; k < 10 && (await changed(page, 400)).n > 0; k += 1);
  const r = await changed(page);
  expect(r.n).toBe(0);
  await ctx.close();
});
