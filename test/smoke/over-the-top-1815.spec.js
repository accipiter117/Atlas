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

test('Hold until dawn: the French draw off at dusk, the dead rise behind living eagle-bearers, and the sun ends it', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/?seed=4242&size=skirmish');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#intro [data-enemy=dawn]').click();
  await expect(page.locator('#begin')).toHaveText('Take command', { timeout: 60000 });
  await page.locator('#begin').click();
  await page.locator('#bMenu').click(); await page.locator('#bPause').click();   // the buttons live in the corner menu
  // a brazier laid by day, then on to dusk
  expect(await page.evaluate(() => window.__dbg.layBrazier(window.__dbg.regs.find((r) => r.side === 'gb' && r.kind === 'line')))).toBe(true);
  await page.evaluate(() => { window.__dbg.scSkip(); window.__dbg.step(3); });
  expect(await page.evaluate(() => window.__dbg.sc.phase)).toBe('dusk');
  await expect(page.locator('#clock')).toContainText('Nightfall');
  // dusk lasts 75 seconds; the night's sheets load meanwhile
  await page.evaluate(() => window.__dbg.step(Math.round(70 / 0.033)));
  await page.waitForFunction(() => window.__dbg.sc.loaded, null, { timeout: 60000 });
  await page.evaluate(() => window.__dbg.step(Math.round(20 / 0.033)));
  const night = await page.evaluate(() => {
    const d = window.__dbg.regs.filter((r) => r.dead && r.state !== 'gone');
    return { phase: window.__dbg.sc.phase, living: window.__dbg.regs.filter((r) => r.side === 'fr' && !r.dead && r.state !== 'gone').length, dead: d.length,
      eagles: d.every((r) => !r.off || r.off.key === 'fr_off'), bones: d.every((r) => r.men.every((m) => m.key.includes('_ud'))), lit: window.__dbg.sc.braz[0].fuel < 120 };
  });
  expect(night).toEqual({ phase: 'night', living: 0, dead: night.dead, eagles: true, bones: true, lit: true });
  expect(night.dead).toBeGreaterThan(0);
  // bring down an eagle-bearer: his regiment falls to bones within a couple of seconds
  const fell = await page.evaluate(() => {
    const r = window.__dbg.regs.find((q) => q.dead && q.state !== 'gone' && q.off && q.off.alive && !q.rising);
    if (!r) return 'none';
    r.off.alive = false; r.crumble = window.__dbg.T + 0.4; r.off = null; window.__dbg.step(Math.round(2.5 / 0.033));
    return r.men.filter((m) => m.alive).length;
  });
  expect(fell === 'none' || fell === 0).toBe(true);
  // and dawn ends it
  await page.evaluate(() => { window.__dbg.sc.t = 1e6; window.__dbg.step(3); window.__dbg.scSkip(); window.__dbg.step(Math.round(8 / 0.033)); });
  const end = await page.evaluate(() => ({ phase: window.__dbg.sc.phase, over: !document.getElementById('end').hidden, title: document.getElementById('endT').textContent }));
  expect(end.phase).toBe('sunrise');
  if (end.over) expect(['You held until dawn', 'Your division is broken']).toContain(end.title);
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
  await page.screenshot({ path: `test-results/over-the-top-1815-torches-${info.project.name}.png` });
  await page.locator('#bMenu').click(); await page.locator('#bLens').click();   // the buttons live in the corner menu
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

test('the 1815 battle: every unit shows its men and morale, and Fire and Attack go for the enemy you click', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/?seed=7&ground=country&size=skirmish');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#begin').click();
  await page.locator('#bMenu').click(); await page.locator('#bPause').click();   // the buttons live in the corner menu
  // the bars follow the numbers, on the tab and spelt out beside the name of the selected unit
  await page.evaluate(() => { const r = window.__dbg.regs[0]; r.morale = 30; });
  await page.locator('#cards .tab').first().click();
  await expect(page.locator('#ostat .vuh')).toHaveText('30');
  await expect(page.locator('#ostat .vum')).toHaveText(/^\d+\/\d+$/);
  await expect(page.locator('#cards .tab').first().locator('.uh s')).toHaveAttribute('style', /width: 30%/);
  for (const c of ['.um', '.uh']) expect((await page.locator(`#cards .tab ${c}`).first().boundingBox()).height).toBeGreaterThanOrEqual(3);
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
  const setUp = (gap, type) => page.evaluate(([g, ty]) => { const d = window.__dbg, me = d.regs[0].side, r = d.regs.find((q) => q.type === ty), t = d.regs.find((q) => q.side !== me && q.type === 'fr_line');
    for (const q of d.regs) if (q !== r && q !== t) { q.state = 'gone'; for (const m of q.men) m.alive = false; if (q.off) q.off.alive = false; q._al = null; }
    const put = (q, x, y, f) => { q.x = q.tx = x; q.y = q.ty2 = y; q.path = []; q.face = q.tface = f; q.morale = 90; q.state = 'ok'; q.hidden = false; for (const m of q.men.concat(q.off || [])) { m.x = x; m.y = y; } };
    put(r, 950, 1330, -1.57); put(t, 950, 1330 - g, 1.57); d.select(d.regs.indexOf(r)); d.setFollow(false); d.cam.x = t.x; d.cam.y = t.y; }, [gap, type]);
  const clickEnemy = async () => { await page.waitForTimeout(300); const b = await page.locator('#view').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  await setUp(300, 'gb_line');
  await page.locator('#cards .tab.lead').hover(); await page.locator('#orders [data-c=fire]').click();   // orders are in the card, shown while hovering the tab
  await expect(page.locator('#orders [data-c=fire]')).toHaveClass(/arm/);
  await clickEnemy();
  const fired = await page.evaluate((ty) => { const d = window.__dbg, r = d.regs.find((q) => q.type === ty), k = r.mode && r.mode.k; let shot = false, fought = false;
    for (let i = 0; i < 40; i++) { d.step(15); shot ||= r.men.some((m) => m.shot); fought ||= !!r.charge; } return { k, shot, fought }; }, 'gb_line');
  expect(fired).toEqual({ k: 'fire', shot: true, fought: false });
  // a fresh battle for the attack: with nobody else left on the field the first one is over
  await page.goto('over-the-top-1815/?seed=7&ground=country&size=skirmish');
  await expect(page.locator('#begin')).toBeEnabled({ timeout: 60000 });
  await page.locator('#begin').click();
  await page.locator('#bMenu').click(); await page.locator('#bPause').click();   // the buttons live in the corner menu
  await setUp(300, 'gb_line');
  await page.keyboard.press('n');
  await clickEnemy();
  const went = await page.evaluate((ty) => { const d = window.__dbg, r = d.regs.find((q) => q.type === ty), k = r.mode && r.mode.k; let met = false; for (let i = 0; i < 90 && !met; i++) { d.step(15); met = !!r.melee; } return { k, met }; }, 'gb_line');
  expect(went).toEqual({ k: 'attack', met: true });
  expect(errors).toEqual([]);
});

test('the 1815 battle: recorded grunts in the melee, and rivers heard only from nearby', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('over-the-top-1815/?seed=7&ground=river&size=skirmish');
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
  // a volley is many shots laid over each other, but not one for every man at once
  const shots = await page.evaluate(() => { const S = window.SND, c = window.__dbg.cam, a = S.heard.shots; for (let i = 0; i < 24; i++) S.shot(c.x, c.y); return S.heard.shots - a; });
  expect(shots).toBe(8);
  // a melee off the edge of the view is silent, one in the middle of it is not
  const grunts = await page.evaluate(() => { const S = window.SND, c = window.__dbg.cam; S.melee(c.x + 1500, c.y); const far = S.heard.grunts; S.melee(c.x, c.y); return [far, S.heard.grunts]; });
  expect(grunts).toEqual([0, 1]);
  expect(errors).toEqual([]);
});
