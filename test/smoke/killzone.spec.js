// Killzone Extrasolar War: a front line instead of settlers; attacking opens the platoon battle,
// and its result comes back to the map and moves the front. (Once Phase 19's test of Killzone:
// The Front, which was folded into the war.)
import { test, expect } from '@playwright/test';

test('Killzone: a front instead of settlers, and a platoon battle that moves it', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'the laptop layout');
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?seed=7&debug=1&nosw=1&nobrief=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="conversion"]').selectOption('killzone-war');
  // Killzone: The Front is gone from the list; the war is the one Killzone game.
  await expect(page.locator('select[name="conversion"] option[value="killzone"]')).toHaveCount(0);
  await page.locator('[data-tab="advanced"]').click();
  await expect(page.locator('select[name="battleMode"]')).toHaveValue('ask');
  await expect(page.locator('select[name="battleModule"]')).toHaveValue('killzone');
  await page.locator('[data-tab="players"]').click();
  await page.locator('select[name="faction"]').selectOption('isa');
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60_000 });

  const start = await page.evaluate(() => {
    const g = window.__atlasGame;
    return { settlers: Object.values(g.state.units).filter((u) => u.type === 'settler').length, front: Boolean(g.state.frontline), held: g.state.frontline.control.filter((x) => x > 0).length };
  });
  expect(start.settlers).toBe(0);
  expect(start.front).toBe(true);
  expect(start.held).toBeGreaterThan(100);

  // Make the game's active world the one on screen with a harmless order, then put a Helghast
  // squad beside one of ours and attack it.
  await page.evaluate(() => {
    const g = window.__atlasGame;
    const u = g.view.units.find((x) => x.faction === g.human && g.ruleset.units[x.type].strength > 0);
    g.debug.run({ type: 'fortify', faction: g.human, unit: u.id, world: g.viewWorld ?? 'vekta' });
  });
  const setup = await page.evaluate(() => {
    const g = window.__atlasGame;
    const me = g.human;
    const hel = g.state.factions.find((f) => f.civ === 'helghast').id;
    const units = Object.values(g.state.units);
    const cities = Object.values(g.state.cities);
    const mine = units.find((u) => u.faction === me && g.ruleset.units[u.type].strength > 0 && g.ruleset.units[u.type].class === 'melee') ?? units.find((u) => u.faction === me && g.ruleset.units[u.type].strength > 0);
    const map = g.state.map;
    const w = map.width;
    const r = Math.floor(mine.tile / w);
    const c = mine.tile - r * w;
    const around = [[c + 1, r], [c - 1, r], [c, r - 1], [c, r + 1], [c + (r % 2 ? 1 : -1), r - 1], [c + (r % 2 ? 1 : -1), r + 1]];
    const land = (t) => !g.ruleset.terrain[map.terrainIds[map.terrain[t]]]?.water && !g.ruleset.terrain[map.terrainIds[map.terrain[t]]]?.impassable;
    const spot = around.map(([cc, rr]) => rr * w + cc).find((t) => t >= 0 && land(t) && !units.some((u) => u.tile === t) && !cities.some((x) => x.tile === t) && !map.works?.[t]);
    g.debug.spawn('assault_trooper', hel, spot);
    g.state.units[mine.id].moves = g.ruleset.units[mine.type].moves;
    return { mine: mine.id, spot, control: g.state.frontline.control[spot] };
  });
  const res = await page.evaluate(({ mine, spot }) => window.__atlasGame.debug.run({ type: 'attack', faction: window.__atlasGame.human, unit: mine, target: spot }), setup);
  expect(res?.ok).toBe(true);
  const card = page.locator('[data-field="overlay"]');
  await expect(card.locator('[data-battle="fight"]')).toBeVisible();
  await card.locator('[data-battle="fight"]').click();
  const screen = page.locator('[data-field="battle-screen"]');
  await expect(screen.locator('[data-field="kz-platoons"]')).toContainText('Your platoons');
  await screen.locator('[data-kz="begin"]').click();
  await screen.locator('[data-kz="speed-8"]').click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `test-results/killzone-battle-${info.project.name}.png` });
  await screen.locator('[data-kz="finish"]').click();
  await expect(screen.locator('[data-field="kz-outcome"]')).toBeVisible({ timeout: 60_000 });
  await screen.locator('[data-kz="continue"]').click();
  await expect(screen).toBeHidden();
  const after = await page.evaluate(({ spot }) => {
    const g = window.__atlasGame;
    return { module: g.state.battleLog.at(-1).module, control: g.state.frontline.control[spot], pending: g.state.pendingBattle };
  }, setup);
  expect(after.module).toBe('killzone');
  expect(after.pending).toBeNull();
  expect(after.control).not.toBe(setup.control);
  expect(errors).toEqual([]);
});
