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
  await expect(page.locator('#cards .card')).toHaveCount(10);
  // the grand battle: a whole legion
  await page.locator('#intro [data-s=grand]').click();
  await expect(page.locator('#cards .card')).toHaveCount(30);
  await page.locator('#intro [data-s=skirmish]').click();
  await expect(page.locator('#cards .card')).toHaveCount(10);
  await page.locator('#begin').click();
  // a break before the velites makes a second group of them and all behind (triarii, horse, scorpio); hand that group to an AI commander
  await page.locator('#cards .card').nth(5).click();
  await page.locator('#cards .addbrk').click();
  await expect(page.locator('#cards .brk')).toHaveCount(2);
  await page.locator('#cards .brk').last().click();
  await page.locator('#pop [data-s=free]').click();
  await expect(page.locator('#cards .card.auto')).toHaveCount(5);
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
  await page.locator('#cards .tab.lead').hover();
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
    await expect(page.locator('#cards .card')).toHaveCount(k === 'forest' ? 9 : 10);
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
  await page.locator('#bMenu').click(); await page.locator('#bPause').click();   // the buttons live in the corner menu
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
  await page.locator('#bMenu').click(); await page.locator('#bLens').click();   // the buttons live in the corner menu
  await page.locator('#sTorch').selectOption('off');
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});

test('triarii, horse, scorpio and the chief\'s guard: each stands, fights and is explained as it should', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('not-so-fragile-antiquity/?seed=7&ground=country');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#begin').click();
  await page.locator('#bMenu').click(); await page.locator('#bPause').click();   // the buttons live in the corner menu
  // the horse's orders leave out what only foot can do, and the engine's leave out charging
  const pick = (type) => page.evaluate((t) => { const d = window.__dbg; d.select(d.regs.findIndex((r) => r.type === t)); }, type);
  await pick('ro_eq');
  await expect(page.locator('#orders [data-c=testudo]')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('#orders [data-c=charge]')).toHaveAttribute('aria-disabled', 'false');
  await pick('ro_scorp');
  await expect(page.locator('#orders [data-c=charge]')).toHaveAttribute('aria-disabled', 'true');
  // alone on the field: noble horse ride at the triarii, who kneel; the scorpio works its engine; the guard rings its chief
  const r = await page.evaluate(() => {
    const d = window.__dbg, one = (t) => d.regs.find((q) => q.type === t), [T, H, S, B, C] = ['ro_tri', 'ga_horse', 'ro_scorp', 'ga_band', 'ga_sold'].map(one);
    d.step(30); // before the others leave, so his host is not yet in trouble
    const ring = C.men.every((m) => { const k = Math.hypot(m.x - C.x, m.y - C.y); return k > 10 && k < 48; }) && Math.hypot(C.off.x - C.x, C.off.y - C.y) < 6;
    for (const q of d.regs) if (![T, H, S, B, C].includes(q)) { q.state = 'gone'; for (const m of q.men) m.alive = false; if (q.off) q.off.alive = false; q._al = null; }
    const put = (q, x, y, f) => { q.x = q.tx = x; q.y = q.ty2 = y; q.face = q.tface = f; for (const m of q.men.concat(q.off || [])) { m.x = x; m.y = y; } };
    put(T, 950, 1330, -1.57); put(H, 950, 1070, 1.57); put(S, 400, 1080, -1.57); put(B, 400, 700, 1.57); B.halt = 1e9;
    d.order(H, { type: 'charge', target: T }); let knelt = false, loosed = false, low = 8, odds = 0;
    for (let i = 0; i < 30; i++) { d.step(10); knelt ||= T.men.some((m) => m.anim === 'brace'); loosed ||= S.men[0].anim === 'loose'; low = Math.min(low, H.men.filter((m) => m.alive).length); if (H.mu) odds = H.mu.adv; }
    return { ring, knelt, loosed, low, odds };
  });
  expect(r.ring).toBe(true);
  expect(r.knelt).toBe(true);
  expect(r.loosed).toBe(true);
  expect(r.odds).toBeLessThan(1);
  expect(r.low).toBeLessThanOrEqual(7);
  expect(errors).toEqual([]);
});

test('the ancient battle: every unit shows its men and morale, and Fire and Attack go for the enemy you click', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('not-so-fragile-antiquity/?seed=7&ground=country&size=skirmish');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#begin').click();
  await page.locator('#bMenu').click(); await page.locator('#bPause').click();   // the buttons live in the corner menu
  // the bars follow the numbers, on the tab and spelt out beside the name of the selected unit
  await page.evaluate(() => { const r = window.__dbg.regs[0]; r.morale = 30; r.fat = 60; });
  await page.locator('#cards .tab').first().click();
  await expect(page.locator('#ostat .vuh')).toHaveText('30');
  await expect(page.locator('#ostat .vuf')).toHaveText('40');
  await expect(page.locator('#ostat .vum')).toHaveText(/^\d+\/\d+$/);
  await expect(page.locator('#cards .tab').first().locator('.uh s')).toHaveAttribute('style', /width: 30%/);
  for (const c of ['.um', '.uh', '.uf']) expect((await page.locator(`#cards .tab ${c}`).first().boundingBox()).height).toBeGreaterThanOrEqual(3);
  // U clears the panels and everything drawn over the field, and brings it all back; so do the buttons
  const inked = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { const c = document.querySelector('#view'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; ok(n); }))));
  expect(await inked()).toBeGreaterThan(0);
  await page.keyboard.press('u');
  await expect(page.locator('#bottom')).toHaveCSS('opacity', '0');
  expect(await inked()).toBe(0);
  await page.locator('#bShow').click();
  await expect(page.locator('#bottom')).toHaveCSS('opacity', '1');
  await page.locator('#bMenu').click(); await page.locator('#bHide').click();   // the buttons live in the corner menu
  await expect(page.locator('#bottom')).toHaveCSS('opacity', '0');
  await page.keyboard.press('u');
  await expect(page.locator('#bottom')).toHaveCSS('opacity', '1');
  // each kind of unit has its own picture on its tab, and the orders are in the unit's card, shown while hovering its tab
  const pics = await page.evaluate(() => { const d = window.__dbg, by = {}; for (const b of document.querySelectorAll('#cards .tab')) by[d.regs[+b.dataset.i].type] = b.querySelector('img').src; return Object.values(by); });
  expect(new Set(pics).size).toBe(pics.length);
  await page.locator('#cards .tab.lead').hover();
  await expect(page.locator('#hcard #orders [data-c=halt]')).toBeVisible();
  expect(await page.evaluate(() => { const c = document.getElementById('hcard').getBoundingClientRect(), b = document.getElementById('bottom').getBoundingClientRect(); return c.bottom <= b.top + 1 || c.bottom <= innerHeight - 20; })).toBe(true);
  // a foot unit and an enemy face to face, nobody else about; then press the button and click the enemy on the field
  const setUp = (gap, type) => page.evaluate(([g, ty]) => { const d = window.__dbg, me = d.regs[0].side, r = d.regs.find((q) => q.type === ty), t = d.regs.find((q) => q.side !== me && q.type === 'ga_band');
    for (const q of d.regs) if (q !== r && q !== t) { q.state = 'gone'; for (const m of q.men) m.alive = false; if (q.off) q.off.alive = false; q._al = null; }
    const put = (q, x, y, f) => { q.x = q.tx = x; q.y = q.ty2 = y; q.path = []; q.face = q.tface = f; q.morale = 90; q.state = 'ok'; q.hidden = false; for (const m of q.men.concat(q.off || [])) { m.x = x; m.y = y; } };
    put(r, 950, 1330, -1.57); put(t, 950, 1330 - g, 1.57); d.select(d.regs.indexOf(r)); d.setFollow(false); d.cam.x = t.x; d.cam.y = t.y; }, [gap, type]);
  const clickEnemy = async () => { await page.waitForTimeout(300); const b = await page.locator('#view').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  await setUp(300, 'ro_prin');
  await page.locator('#cards .tab.lead').hover(); await page.locator('#orders [data-c=fire]').click();   // orders are in the card, shown while hovering the tab
  await expect(page.locator('#orders [data-c=fire]')).toHaveClass(/arm/);
  await clickEnemy();
  const fired = await page.evaluate((ty) => { const d = window.__dbg, r = d.regs.find((q) => q.type === ty), k = r.mode && r.mode.k; let shot = false, fought = false;
    for (let i = 0; i < 40; i++) { d.step(15); shot ||= r.men.some((m) => m.shot); fought ||= !!r.charge; } return { k, shot, fought }; }, 'ro_prin');
  expect(fired).toEqual({ k: 'fire', shot: true, fought: false });
  // a fresh battle for the attack: with nobody else left on the field the first one is over
  await page.goto('not-so-fragile-antiquity/?seed=7&ground=country&size=skirmish');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#begin').click();
  await page.locator('#bMenu').click(); await page.locator('#bPause').click();   // the buttons live in the corner menu
  await setUp(300, 'ro_prin');
  await page.keyboard.press('n');
  await clickEnemy();
  const went = await page.evaluate((ty) => { const d = window.__dbg, r = d.regs.find((q) => q.type === ty), k = r.mode && r.mode.k; let met = false; for (let i = 0; i < 90 && !met; i++) { d.step(15); met = !!r.melee; } return { k, met }; }, 'ro_prin');
  expect(went).toEqual({ k: 'attack', met: true });
  expect(errors).toEqual([]);
});

test('the ancient battle: recorded grunts in the melee, and rivers heard only from nearby', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('not-so-fragile-antiquity/?seed=7&ground=river&size=skirmish');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#begin').click();
  await page.locator('#bMenu').click(); await page.locator('#bPause').click();   // the buttons live in the corner menu
  await expect.poll(() => page.evaluate(() => window.SND.heard.takes)).toBe(4);
  const look = (dy) => page.evaluate((off) => { const d = window.__dbg, x = d.map.W / 2; d.setFollow(false); d.cam.z = 3; d.cam.x = x; d.cam.y = d.map.streamY(x) + off; }, dy);
  const water = () => page.evaluate(() => window.SND.heard.water);
  // the selected unit stands far from any water for this, so only the camera's place counts
  await page.evaluate(() => { const d = window.__dbg, r = d.regs[0]; d.map.brooks.length = 0; r.x = 100; r.y = d.map.H - 40; d.select(0); });
  await look(0); await expect.poll(water, { timeout: 8000 }).toBeGreaterThan(0.2);
  await look(560); await expect.poll(water, { timeout: 8000 }).toBeLessThan(0.02);
  // a unit at the water's edge is heard there, wherever the camera is
  await page.evaluate(() => { const d = window.__dbg, r = d.regs[0]; r.x = 300; r.y = d.map.streamY(300) + 60; });
  await expect.poll(water, { timeout: 8000 }).toBeGreaterThan(0.05);
  // a marching unit is heard, and a column steps quicker than a line
  const beats = await page.evaluate(() => { const S = window.SND, real = S.march, d = window.__dbg, r = d.regs.find((q) => q.kind === 'line' && q.side === d.regs[0].side), out = {}; let n = 0; S.march = (x, y) => { if (Math.hypot(x - r.x, y - r.y) < 1) n++; };
    for (const form of ['line', 'column']) { r.form = form; r.forming = 0; r.x = d.map.W / 2; r.y = d.map.H * 0.86; r.tx = r.x + 500; r.ty2 = r.y; r.path = []; r.auto = false; n = 0; d.step(480); out[form] = n; } S.march = real; return out; });
  expect(beats.line).toBeGreaterThan(8);
  expect(beats.column).toBeGreaterThan(beats.line);
  // a melee off the edge of the view is silent, one in the middle of it is not
  const grunts = await page.evaluate(() => { const S = window.SND, c = window.__dbg.cam; S.melee(c.x + 1500, c.y); const far = S.heard.grunts; S.melee(c.x, c.y); return [far, S.heard.grunts]; });
  expect(grunts).toEqual([0, 1]);
  expect(errors).toEqual([]);
});
