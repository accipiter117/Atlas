// Over the Top: 1815 (over-the-top-1815/): the sprites load, a new field is generated, a battle starts
// and plays for two minutes of game time, a regiment can garrison a farm, brigades can be selected,
// the HUD keeps up and nothing throws. Laptop sizes only until the phone pass.

import { test, expect } from '@playwright/test';

test('a battle loads and plays without errors', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  // the size choice on the start screen: a skirmish is a brigade each, a battle a division each
  await page.locator('#intro [data-s=skirmish]').click();
  await expect(page.locator('#cards .card')).toHaveCount(6);
  expect(await page.evaluate(() => window.__dbg.map.W)).toBe(1900);
  await page.locator('#intro [data-s=battle]').click();
  await expect(page.locator('#cards .card')).toHaveCount(14);
  // the grand battle: a corps each
  await page.locator('#intro [data-s=grand]').click();
  await expect(page.locator('#cards .card')).toHaveCount(26);
  await page.locator('#intro [data-s=battle]').click();
  await expect(page.locator('#cards .card')).toHaveCount(14);
  await page.locator('#begin').click();
  // the field has places worth holding, most of them with buildings
  const objs = await page.evaluate(() => window.__dbg.map.objectives.map((o) => o.buildings.length));
  expect(objs.length).toBeGreaterThanOrEqual(4);
  expect(objs.filter((n) => n > 0).length).toBeGreaterThanOrEqual(2);
  // send the 28th to garrison the nearest building, then two minutes of battle, stepped directly
  await page.evaluate(() => { const r = window.__dbg.regs[0], b = window.__dbg.map.buildings.slice().sort((p, q) => Math.hypot(p.x - r.x, p.y - r.y) - Math.hypot(q.x - r.x, q.y - r.y))[0]; r.x = b.x; r.y = b.y + 100; window.__dbg.order(r, { type: 'garrison', b }); });
  await page.evaluate(() => window.__dbg.step(3600));
  await page.waitForTimeout(800);
  const st = await page.evaluate(() => ({ fighting: window.__dbg.regs.some((r) => r.men.some((m) => !m.alive)), garrison: window.__dbg.regs.some((r) => r.garrison),
    nan: window.__dbg.regs.some((r) => !Number.isFinite(r.x) || !Number.isFinite(r.y) || !Number.isFinite(r.morale)) }));
  expect(st.fighting).toBe(true);
  expect(st.garrison).toBe(true);
  expect(st.nan).toBe(false);
  await page.keyboard.press('2');
  await expect(page.locator('#oname')).toContainText('32nd');
  await page.locator('#cards .brk').first().click();
  await page.locator('#pop [data-a=sel]').click();
  await expect(page.locator('#oname')).toContainText('regiments');
  // hand the first group to an AI commander told to hold, then take one regiment back with an order
  await page.locator('#cards .brk').first().click();
  await page.locator('#pop [data-s=hold]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#cards .card.auto')).not.toHaveCount(0);
  await page.evaluate(() => window.__dbg.step(600));
  await page.keyboard.press('1'); await page.keyboard.press('z');
  expect(await page.evaluate(() => window.__dbg.regs[0].auto)).toBe(false);
  await page.screenshot({ path: `test-results/over-the-top-1815-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('the tutorial starts, waits for the taught action and can be skipped', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/');
  await expect(page.locator('#bTut')).toBeEnabled({ timeout: 60000 });
  await page.locator('#bTut').click();
  await expect(page.locator('#tutText')).toContainText('92nd');
  // a skirmish on the tutorial's fixed field, with the battle held until the step is done
  expect(await page.evaluate(() => [window.__dbg.map.W, window.__tut.TUT.frozen])).toEqual([1900, true]);
  await page.locator('#cards .card').nth(1).click();
  await expect(page.locator('#tutText')).toContainText('march', { timeout: 20000 });
  await page.locator('#tutSkip').click();
  expect(await page.evaluate(() => window.__tut.TUT.active)).toBe(false);
  expect(errors).toEqual([]);
});

test('Fight the undead: the dead French load only when chosen, with their own names', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/?seed=4242&size=skirmish');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  expect(await page.evaluate(() => !!window.UNDEAD_META)).toBe(false);
  await page.locator('#intro [data-enemy=undead]').click();
  await expect(page.locator('#begin')).toHaveText('Take command', { timeout: 60000 });
  await expect(page.locator('#foeName')).toHaveText('The dead');
  const keys = await page.evaluate(() => [...new Set(window.__dbg.regs.filter((r) => r.side === 'fr').flatMap((r) => r.men.map((m) => m.key)))]);
  expect(keys.every((k) => k.endsWith('_ud') || k.includes('_ud_'))).toBe(true);
  await page.locator('#begin').click();
  await page.evaluate(() => window.__dbg.step(900));
  expect(errors).toEqual([]);
});

test('the 1815 battle: torches, a reserve that fills again, and places that help whoever holds them', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/?seed=21&ground=country&size=skirmish');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#begin').click();
  await page.locator('#bPause').click();
  // take the camp with the first unit: men join at once, and more come in every minute for it
  const r = await page.evaluate(() => { const d = window.__dbg, [me] = d.regs.map((q) => q.side), u = d.regs[0], o = d.map.objectives.find((q) => q.gives === 'camp');
    const before = d.reserves[me], slow = d.growth(me); u.x = u.tx = o.x; u.y = u.ty2 = o.y; for (const m of u.men) { m.x = o.x; m.y = o.y; } d.step(3); const after = d.reserves[me];
    return { gain: after - before, slow, fast: d.growth(me) }; });
  expect(r.gain).toBeGreaterThanOrEqual(12);
  expect(r.fast).toBeGreaterThan(r.slow);
  await expect(page.locator('#reserves')).toContainText(/min|full/);
  // every unit carries a torch or two in the Grim look, and none when they are switched off
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__dbg.regs.filter((q) => !q.hidden && q.state === 'ok').every((q) => q.torch && q.torch.length >= 1 && q.torch.length <= 2 && q.torch.every((t) => Number.isFinite(t.x))))).toBe(true);
  await page.screenshot({ path: `test-results/over-the-top-1815-torches-${info.project.name}.png` });
  await page.locator('#bLens').click();
  await page.locator('#sTorch').selectOption('off');
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});

test('every kind of ground in 1815 draws, and the battle runs on it without errors', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const k of ['river', 'forest', 'town']) {
    await page.goto(`over-the-top-1815/?seed=21&size=skirmish&ground=${k}`);
    await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
    expect(await page.evaluate(() => window.__dbg.map.kind)).toBe(k);
    await page.locator('#begin').click();
    expect(await page.evaluate(() => { window.__dbg.step(1200); return window.__dbg.regs.filter((r) => ![r.x, r.y, r.morale].every(Number.isFinite)).length; })).toBe(0);
  }
  expect(errors).toEqual([]);
});
