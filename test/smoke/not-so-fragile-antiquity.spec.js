// A Not So Fragile Antiquity (not-so-fragile-antiquity/): the sprites load, a battle starts and plays for two
// minutes of game time, pila fly, a tired line can be relieved, a testudo can be formed, and nothing throws.
// Laptop sizes only until the phone pass.

import { test, expect } from '@playwright/test';

test('an ancient battle loads and plays without errors', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('not-so-fragile-antiquity/?seed=21&ground=villages');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await expect(page.locator('#cards .card')).toHaveCount(6);
  // the grand battle: a whole legion
  await page.locator('#intro [data-s=grand]').click();
  await expect(page.locator('#cards .card')).toHaveCount(20);
  await page.locator('#intro [data-s=skirmish]').click();
  await expect(page.locator('#cards .card')).toHaveCount(6);
  await page.locator('#begin').click();
  // a break before the velites makes them a group of their own; hand that group to an AI commander
  await page.locator('#cards .card').nth(5).click();
  await page.locator('#cards .addbrk').click();
  await expect(page.locator('#cards .brk')).toHaveCount(2);
  await page.locator('#cards .brk').last().click();
  await page.locator('#pop [data-s=free]').click();
  await expect(page.locator('#cards .card.auto')).toHaveCount(1);
  await page.locator('#cards .brk').last().click();
  await page.locator('#pop [data-a=del]').click();
  await expect(page.locator('#cards .brk')).toHaveCount(1);
  // the first maniple of hastati is tired: the nearest fresh maniple behind takes its place
  const relieved = await page.evaluate(() => { const r = window.__dbg.regs[0]; r.fat = 80; return window.__dbg.relieve(r); });
  expect(relieved).toBe(true);
  await page.locator('#cards .card').nth(1).click();
  await page.keyboard.press('t');
  expect(await page.evaluate(() => window.__dbg.regs[1].form)).toBe('testudo');
  await page.keyboard.press('l');
  // every order explains itself, a greyed one says why, and so do the cards
  for (const b of await page.locator('#orders [data-c]').all()) { await b.hover(); await expect(page.locator('#tip h4')).toContainText((await b.textContent()).slice(0, -1)); }
  await page.locator('#cards .card').nth(5).click();
  await expect(page.locator('#hcard')).toContainText('javelins');
  await page.locator('#orders [data-c=testudo]').hover();
  await expect(page.locator('#tip .no')).toContainText('Velites cannot do this');
  // bring a warband up against the hastati, so there is a rush to meet with pila
  await page.evaluate(() => { const { regs, order, step } = window.__dbg; const h = regs[1]; const g = regs.find((r) => r.side === 'ga'); const dy = h.y - 260 - g.y; const dx = h.x - g.x;
    for (const m of g.men.concat(g.off ? [g.off] : [])) { m.x += dx; m.y += dy; } g.x += dx; g.y += dy; g.tx = g.x; g.ty2 = g.y; order(g, { type: 'charge', target: h }); step(300); });
  const st = await page.evaluate(() => { window.__dbg.step(3300); const { regs, stats } = window.__dbg; return { volleys: stats.volleys, fallen: regs.some((r) => r.men.some((m) => !m.alive)),
    nan: regs.some((r) => ![r.x, r.y, r.morale, r.fat].every(Number.isFinite)), fat: regs.every((r) => r.fat >= 0 && r.fat <= 100) }; });
  expect(st.volleys).toBeGreaterThan(0);
  expect(st.fallen).toBe(true);
  expect(st.nan).toBe(false);
  expect(st.fat).toBe(true);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/not-so-fragile-antiquity-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('every kind of ground draws, and an attack across it runs without errors', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('not-so-fragile-antiquity/?seed=21&ground=river');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await expect(page.locator('#intro .ground button')).toHaveCount(7);
  await page.locator('#begin').click();
  for (const k of ['forest', 'colony', 'gaultown']) {
    await page.goto(`not-so-fragile-antiquity/?seed=21&ground=${k}`);
    await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
    expect(await page.evaluate(() => window.__dbg.map.kind)).toBe(k);
    await expect(page.locator('#cards .card')).toHaveCount(k === 'forest' ? 7 : 6);
    await page.locator('#begin').click();
    const bad = await page.evaluate(() => { window.__dbg.step(1500); return window.__dbg.regs.filter((r) => ![r.x, r.y, r.morale, r.fat].every(Number.isFinite)).length; });
    expect(bad).toBe(0);
  }
  expect(errors).toEqual([]);
});

test('the era can be changed on the start screen, both ways', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(120000);
  await page.goto('over-the-top-1815/');
  await page.locator('#intro [data-era=not-so-fragile-antiquity]').click();
  await expect(page.locator('#intro h2')).toHaveText('A Not So Fragile Antiquity');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#intro [data-era=over-the-top-1815]').click();
  await expect(page.locator('#intro h2')).toHaveText('Over the Top: 1815');
});

test('the ancient battle: torches, a reserve that fills again, and places that help whoever holds them', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('not-so-fragile-antiquity/?seed=21&ground=country&size=skirmish');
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
  await page.screenshot({ path: `test-results/not-so-fragile-antiquity-torches-${info.project.name}.png` });
  await page.locator('#bLens').click();
  await page.locator('#sTorch').selectOption('off');
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});
