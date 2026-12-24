// Frontier Strike (fps/): the menu opens, a match starts and plays, the HUD
// updates and nothing throws. Laptop sizes only until the phone pass.

import { test, expect } from '@playwright/test';

const laptopOnly = (info) => test.skip(info.project.name.startsWith('touch'), 'touch controls come with the phone pass');

test('menu shows sides, modes, bots and six classes with portraits', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test');
  await expect(page.locator('#title')).toHaveText('Frontier Strike');
  await expect(page.locator('#pick-side button')).toHaveCount(2);
  await expect(page.locator('#pick-map button')).toHaveCount(6); // colony, refinery, outpost, ridge, Halvard Valley, Lantern Row
  await expect(page.locator('#pick-size button')).toHaveCount(3);
  await expect(page.locator('#pick-cond button')).toHaveCount(7);
  await expect(page.locator('#pick-mode button')).toHaveCount(7);
  await expect(page.locator('#pick-bots button')).toHaveCount(3);
  await expect(page.locator('#pick-class img')).toHaveCount(6, { timeout: 20000 });
  await page.screenshot({ path: 'test-results/fps-menu.png' });
  // Halvard Valley (large): only Conquest, Breakthrough and the range, and up to 32 a side.
  await page.locator('#pick-map button', { hasText: 'Halvard' }).click();
  await expect(page.locator('#pick-mode button')).toHaveCount(3, { timeout: 30000 });
  await expect(page.locator('#pick-size button')).toHaveCount(5);
  await page.screenshot({ path: 'test-results/fps-menu-halvard.png' });
  // Lantern Row is always night: its weather picker offers only its own (random, rainy night,
  // night), never daytime, and Colony gets the full list back.
  await page.locator('#pick-map button', { hasText: 'Lantern' }).click();
  await expect(page.locator('#pick-cond button')).toHaveCount(3, { timeout: 30000 });
  await expect(page.locator('#pick-cond button', { hasText: 'Rainy night' })).toHaveCount(1);
  await expect(page.locator('#pick-cond button', { hasText: /^Day/ })).toHaveCount(0);
  await page.locator('#pick-map button').first().click();
  await expect(page.locator('#pick-cond button')).toHaveCount(7, { timeout: 30000 });
  expect(errors).toEqual([]);
});

test('a conquest match plays: soldiers fight, the clock runs and the HUD keeps up', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&seed=smoke');
  await expect(page.locator('#pick-class img')).toHaveCount(6, { timeout: 20000 });
  await page.locator('#pick-map button').nth(2).click();
  await page.locator('#pick-class button').nth(1).click();
  await page.locator('#deploy').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#class-name')).toHaveText('Gunner');
  // Step the rules and draw directly: software graphics in a busy test run can be slow to give frames.
  // Half a minute: your own squad waits with you while you stand still, so the first fight can take a while.
  await page.evaluate(() => { window.__fps.forceStep(1800); window.__fps.drawNow(); });
  const s = await page.evaluate(() => ({ t: window.__fps.state.timeMs, kills: window.__fps.state.teams[0].kills + window.__fps.state.teams[1].kills }));
  expect(s.t).toBeGreaterThan(29000);
  expect(s.kills).toBeGreaterThan(0);
  await expect(page.locator('#mag')).toHaveText(/\d+/);
  await expect(page.locator('#points span')).toHaveCount(3);
  await page.screenshot({ path: 'test-results/fps-match.png' });
  expect(errors).toEqual([]);
});

test('team deathmatch has no points; Tab shows the scoreboard', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  await page.goto('fps/?test&autostart&mode=tdm&seed=tdm');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#points span')).toHaveCount(0);
  await page.keyboard.down('Tab');
  await expect(page.locator('#board')).toBeVisible();
  await expect(page.locator('#board-tables tbody tr')).toHaveCount(20);
  await page.keyboard.up('Tab');
  await expect(page.locator('#board')).toBeHidden();
});

test('controls: double-tap W to sprint, E toggles aim, P pauses, the full screen button shows when windowed', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&seed=controls');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#fullscreen')).toBeVisible();
  // One tap of W walks; a second tap within 300 ms, held, sprints.
  const sprint = await page.evaluate(() => {
    const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code }));
    const i = window.__fps.input;
    key('keydown', 'KeyW');
    const walk = i.command().sprint;
    key('keyup', 'KeyW'); key('keydown', 'KeyW');
    const run = i.command().sprint;
    key('keyup', 'KeyW');
    const stopped = i.command().sprint;
    return { walk, run, stopped };
  });
  expect(sprint).toEqual({ walk: false, run: true, stopped: false });
  await page.keyboard.press('e');
  expect(await page.evaluate(() => window.__fps.input.ads)).toBe(true);
  await page.keyboard.press('e');
  expect(await page.evaluate(() => window.__fps.input.ads)).toBe(false);
  await page.keyboard.press('2');
  await page.evaluate(() => { window.__fps.forceStep(40); window.__fps.drawNow(); });
  await expect(page.locator('#weapon-name')).toContainText('pistol');
  await page.keyboard.press('1');
  await page.keyboard.press('p');
  await expect(page.locator('#pause')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.locator('#pause')).toBeHidden();
  expect(errors).toEqual([]);
});

test('loadouts: pick a weapon, sidearm, gadget and perks, and deploy with them', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&seed=loadout');
  await expect(page.locator('#pick-class img')).toHaveCount(6, { timeout: 20000 });
  await page.locator('#pick-class button').nth(5).click();
  await expect(page.locator('#open-loadout')).toContainText('Officer');
  await page.locator('#open-loadout').click();
  await expect(page.locator('#loadout')).toBeVisible();
  await page.locator('#lo-weapon button').nth(1).click();
  await page.locator('#lo-gadget button').nth(1).click();
  await page.locator('#lo-perk1 button').nth(1).click();
  await expect(page.locator('#lo-weapon button').nth(1)).toHaveClass(/on/);
  await page.screenshot({ path: 'test-results/fps-loadout.png' });
  await page.locator('#lo-done').click();
  await page.locator('#deploy').click();
  await expect(page.locator('#hud')).toBeVisible();
  const lo = await page.evaluate(() => { const st = window.__fps.state; return st.soldiers.find((x) => x.id === st.playerId).loadout; });
  expect(lo.weapon).toBe('burst');
  expect(lo.gadget).toBe('smoke');
  expect(lo.perks[1]).toBe('inspire');
  await expect(page.locator('#gadget')).toContainText('Smoke');
  await expect(page.locator('#ability')).toContainText('Rally');
  expect(errors).toEqual([]);
});

test('terrain: the ridge map loads, Space jumps, and breaking cover redraws without errors', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&map=ridge&seed=ridge');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  // Space jumps: the feet leave the ground and come back down.
  const jump = await page.evaluate(() => {
    const f = window.__fps;
    f.freeze(true);
    const me = f.state.soldiers.find((s) => s.id === f.state.playerId);
    Object.assign(me, { x: 30, y: 0, z: 36, px: 30, py: 0, pz: 36, grounded: true, vy: 0, stance: 'stand' });
    f.input.stance = 'stand';
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    document.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    let top = 0;
    for (let i = 0; i < 20; i++) { f.forceStep(1); top = Math.max(top, me.y); }
    f.forceStep(60);
    return { top, after: me.y };
  });
  expect(jump.top).toBeGreaterThan(0.8);
  expect(jump.after).toBe(0);
  // Break every crate and board on the map and redraw.
  await page.evaluate(() => {
    const f = window.__fps;
    const m = f.match().map;
    for (let k = 0; k < m.kinds.length; k++) if (m.kinds[k] === 'crate') { m.kinds[k] = 'debris'; m.heights[k] = 0.3; }
    for (let i = 0; i < m.wallN.length; i++) if (m.wallTypes[m.wallN[i]]?.id === 'plank') m.wallN[i] = m.wallIndex.breach;
    f.world().refresh(m);
    f.drawNow();
  });
  await page.screenshot({ path: 'test-results/fps-ridge.png' });
  expect(errors).toEqual([]);
});

test('attachments: customise a rifle, see it drawn, deploy with it and aim through the new sight', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&seed=attach');
  await expect(page.locator('#pick-class img')).toHaveCount(6, { timeout: 20000 });
  await page.locator('#pick-class button').nth(0).click();
  await page.locator('#open-loadout').click();
  const slot = (name) => page.locator('.lo-slot').filter({ hasText: name }).locator('button');
  await slot('Optic').filter({ hasText: 'Prism' }).click();
  await slot('Barrel').filter({ hasText: 'Suppressor' }).click();
  await slot('Magazine').filter({ hasText: 'Extended' }).click();
  await slot('Underbarrel').filter({ hasText: 'Vertical grip' }).click();
  await expect(slot('Optic').filter({ hasText: 'Prism' })).toHaveClass(/on/);
  await page.screenshot({ path: 'test-results/fps-attachments.png' });
  await page.locator('#lo-done').click();
  await page.locator('#deploy').click();
  await expect(page.locator('#hud')).toBeVisible();
  const me = await page.evaluate(() => { const st = window.__fps.state; const s = st.soldiers.find((x) => x.id === st.playerId); return { attach: s.loadout.attach.rifle, mag: s.mag }; });
  expect(me.attach).toEqual({ optic: 'prism', barrel: 'suppressor', mag: 'extendedMag', under: 'vgrip' });
  expect(me.mag).toBe(45);
  await page.evaluate(() => { window.__fps.freeze(true); window.__fps.input.ads = true; window.__fps.forceStep(30); for (let i = 0; i < 12; i++) window.__fps.drawNow(); });
  await page.screenshot({ path: 'test-results/fps-prism-aim.png' });
  expect(errors).toEqual([]);
});

test('downed: the nearest medic is shown, and medics see markers over wounded allies', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&seed=medic&autostart&mode=tdm&class=rifleman');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => {
    const st = window.__fps.state;
    const me = st.soldiers.find((x) => x.id === st.playerId);
    window.__fps.freeze(true);
    Object.assign(me, { downed: true, downAtMs: st.timeMs, bleedMs: 9000, hp: 0 });
    window.__fps.drawNow();
  });
  await expect(page.locator('#downed')).toBeVisible();
  await expect(page.locator('#downed-medic')).toContainText(/medic|coming/i);
  await page.screenshot({ path: 'test-results/fps-downed.png' });
  // Now play a medic looking at a wounded ally.
  await page.goto('fps/?test&seed=medic2&autostart&mode=tdm&class=medic');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => {
    const st = window.__fps.state;
    const me = st.soldiers.find((x) => x.id === st.playerId);
    const ally = st.soldiers.find((x) => x.team === me.team && x.id !== me.id);
    window.__fps.freeze(true);
    Object.assign(ally, { x: me.x - Math.sin(me.yaw) * 6, z: me.z - Math.cos(me.yaw) * 6, downed: true, downAtMs: st.timeMs, bleedMs: 9000, hp: 0 });
    ally.px = ally.x; ally.pz = ally.z;
    window.__fps.drawNow();
  });
  await expect(page.locator('#revive-marks .rmark').first()).toBeVisible();
  await expect(page.locator('#revive-marks .rmark').first()).toContainText('m');
  await page.screenshot({ path: 'test-results/fps-revive-marker.png' });
  expect(errors).toEqual([]);
});

test('night: the torch and night vision keys work, and the night kit shows on the HUD', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&cond=night&seed=night');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(() => window.__fps.state.conditionId)).toBe('night');
  await page.keyboard.press('t');
  await page.evaluate(() => { window.__fps.forceStep(2); window.__fps.drawNow(); });
  expect(await page.evaluate(() => window.__fps.state.soldiers.find((s) => s.id === window.__fps.state.playerId).torch)).toBe(true);
  await expect(page.locator('#night-kit')).toContainText('Torch on');
  await page.keyboard.press('n');
  await expect(page.locator('body')).toHaveClass(/nv/);
  await page.screenshot({ path: 'test-results/fps-night.png' });
  await page.keyboard.press('n');
  await expect(page.locator('body')).not.toHaveClass(/nv/);
  expect(errors).toEqual([]);
});

test('weather: sandstorm and rain matches draw their weather without errors', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const cond of ['sandstorm', 'rain']) {
    await page.goto(`fps/?test&autostart&cond=${cond}&seed=${cond}`);
    await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
    await page.evaluate(() => { window.__fps.forceStep(30); for (let i = 0; i < 5; i++) window.__fps.drawNow(); });
    await page.screenshot({ path: `test-results/fps-${cond}.png` });
  }
  expect(errors).toEqual([]);
});

test('death recap and end of match: who got you and how, your numbers and the awards', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(150000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&seed=recap&mode=conquest');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  // Stand in the open at the enemy's point until someone gets you.
  const died = await page.evaluate(() => {
    const f = window.__fps, st = f.state, me = st.soldiers.find((s) => s.id === st.playerId);
    me.protectMs = 0;
    for (let i = 0; i < 400 && me.deaths === 0; i++) {
      const c = st.points[st.points.length - 1];
      Object.assign(me, { x: c.x, z: c.z, px: c.x, pz: c.z, y: c.y ?? 0, py: c.y ?? 0 });
      f.forceStep(15);
    }
    f.forceStep(120);
    f.drawNow();
    return me.deaths;
  });
  expect(died).toBeGreaterThan(0);
  await expect(page.locator('#death')).toBeVisible();
  await expect(page.locator('#death-recap')).toContainText(/got you with the|damage in/);
  await page.screenshot({ path: 'test-results/fps-recap.png' });
  await page.evaluate(() => { const f = window.__fps; f.state.teams[0].tickets = 0; f.state.teams[1].tickets = 0; f.forceStep(5); f.drawNow(); });
  await expect(page.locator('#end-summary')).toContainText('Accuracy');
  await expect(page.locator('#end-summary .award').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/fps-end.png' });
  expect(errors).toEqual([]);
});

test('settings: field of view, volume, head bob, touchpad options, graphics quality and the frame counter; the deploy map picks a spawn', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&seed=settings');
  await expect(page.locator('#pick-class img')).toHaveCount(6, { timeout: 20000 });
  await page.locator('#open-settings').click();
  await expect(page.locator('#settings')).toBeVisible();
  await page.locator('#set-quality button').nth(2).click();
  await page.locator('#set-fps').check();
  await page.locator('#set-fov').fill('90');
  await expect(page.locator('#set-bob button')).toHaveCount(3);
  await page.locator('#set-bob button').nth(2).click();
  await page.locator('#set-aim-mode button').nth(1).click();
  await page.locator('#set-ads-sens').fill('0.6');
  await page.locator('#set-smooth').check();
  await page.locator('#set-aim-slow').check();
  await page.screenshot({ path: 'test-results/fps-settings.png' });
  await page.locator('#settings-done').click();
  await expect(page.locator('#menu')).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('frontier-strike-settings')));
  expect(saved.quality).toBe('low');
  expect(saved.fov).toBe(90);
  expect(saved.headBob).toBe('strong');
  expect(saved).toMatchObject({ aimMode: 'toggle', adsSens: 0.6, smoothing: true, aimSlow: true });
  await page.locator('#deploy').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#fps-counter')).toBeVisible();
  // B turns you round (over a few frames).
  const yaw0 = await page.evaluate(() => window.__fps.input.yaw);
  await page.keyboard.press('b');
  await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__fps.drawNow(); });
  const yaw1 = await page.evaluate(() => window.__fps.input.yaw);
  expect(Math.abs(yaw1 - yaw0 - Math.PI)).toBeLessThan(0.01);
  // Die, then pick the base on the deploy map.
  await page.evaluate(() => {
    const f = window.__fps, st = f.state, me = st.soldiers.find((s) => s.id === st.playerId);
    f.freeze(true);
    Object.assign(me, { alive: false, hp: 0, deathMs: st.timeMs - 2000, respawnMs: 0, killedBy: -1 });
    f.drawNow();
  });
  await expect(page.locator('#death')).toBeVisible();
  await expect(page.locator('#death-map')).toBeVisible();
  await page.screenshot({ path: 'test-results/fps-deploy-map.png' });
  expect(errors).toEqual([]);
});

test('search and destroy: rounds, the plant prompt, the charge and the round banner', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(150000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&mode=sd&side=0&seed=sd');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#advice')).toContainText('plant the charge');
  // Walk you onto site B and hold F until the charge is down.
  const planted = await page.evaluate(() => {
    const f = window.__fps, st = f.state, me = st.soldiers.find((s) => s.id === st.playerId);
    const b = st.round.sites.find((p) => p.id === 'B');
    for (const s of st.soldiers) if (s.team !== me.team) s.protectMs = 0;
    for (let i = 0; i < 400 && !st.round.bomb; i++) {
      Object.assign(me, { x: b.x, z: b.z, px: b.x, pz: b.z, y: b.y ?? 0, py: b.y ?? 0, protectMs: 99999, hp: 100 });
      f.input.keys.add('KeyF');
      f.forceStep(1);
    }
    f.input.keys.delete('KeyF');
    f.drawNow();
    return !!st.round.bomb;
  });
  expect(planted).toBe(true);
  await expect(page.locator('#advice')).toContainText('Guard it');
  await page.screenshot({ path: 'test-results/fps-sd.png' });
  expect(errors).toEqual([]);
});

test('firing range: targets, distance boards, hit readout and the change-kit button', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&mode=range&seed=range');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#advice')).toContainText('10, 25, 50 and 75 m');
  await page.evaluate(() => {
    const f = window.__fps, st = f.state, me = st.soldiers.find((s) => s.id === st.playerId);
    const tg = st.soldiers.find((s) => s.dummy && s.name === '10 m');
    f.input.yaw = Math.atan2(-(tg.x - me.x), -(tg.z - me.z));
    f.input.pitch = Math.atan2(tg.y + 1.2 - (me.y + 1.6), Math.hypot(tg.x - me.x, tg.z - me.z));
    f.input.fire = true;
    f.forceStep(30);
    f.input.fire = false;
    f.drawNow();
  });
  await expect(page.locator('#advice')).toContainText(/Hit at|Headshot at|Down at/);
  await page.keyboard.press('p');
  await expect(page.locator('#pause-loadout')).toBeVisible();
  expect(errors).toEqual([]);
});

test('sights: a red dot draws its reticle in the glass; a variable scope shows the eyepiece, zooms with X and a thermal scope draws', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(300000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&mode=range&class=marksman&seed=sights');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  // Is anything drawn on the reticle overlay near the middle of the screen?
  const inked = () => page.evaluate(() => {
    const c = document.getElementById('optic'), x = c.getContext('2d');
    const d = x.getImageData(c.width / 2 - 40, c.height / 2 - 40, 80, 80).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  });
  // Fit an optic, aim, and draw frame by frame (as a browser would) until the sight is up.
  const fit = async (optic, frames = 22) => {
    await page.evaluate((o) => {
      const f = window.__fps, st = f.state, me = st.soldiers.find((s) => s.id === st.playerId);
      me.loadout.weapon = 'dmr'; me.loadout.attach = { dmr: { optic: o } };
      f.input.adsToggle = true; f.forceStep(60);
    }, optic);
    for (let i = 0; i < frames; i++) await page.evaluate(() => window.__fps.drawNow());
  };
  await fit('reflex', 8);
  expect(await inked()).toBeGreaterThan(0);
  await fit('varScope');
  expect(await inked()).toBeGreaterThan(0);
  await expect(page.locator('#zoom-read')).toContainText('3x');
  await page.keyboard.press('x');
  await page.evaluate(() => window.__fps.drawNow());
  await expect(page.locator('#zoom-read')).toContainText('6x');
  await page.screenshot({ path: 'test-results/fps-scope.png' });
  await fit('thermal');
  await page.screenshot({ path: 'test-results/fps-thermal.png' });
  await page.evaluate(() => { window.__fps.input.adsToggle = false; window.__fps.forceStep(30); window.__fps.drawNow(); });
  expect(await inked()).toBe(0);
  expect(errors).toEqual([]);
});

test('recon drone: G launches it, you see from its camera with a battery meter, G brings it home', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&mode=tdm&map=colony&teamSize=5&class=officer&seed=drone');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => {
    const f = window.__fps, st = f.state, me = st.soldiers.find((s) => s.id === st.playerId);
    me.loadout = { ...me.loadout, gadget: 'drone' }; me.gadgetCharges = 1;
    f.input.gadget = true; f.forceStep(2);
    for (let i = 0; i < 6; i++) f.drawNow();
  });
  await expect(page.locator('#drone-hud')).toBeVisible();
  await page.screenshot({ path: 'test-results/fps-drone.png' });
  await page.evaluate(() => { const f = window.__fps; f.input.gadget = true; f.forceStep(2); f.drawNow(); });
  await expect(page.locator('#drone-hud')).toBeHidden();
  expect(errors).toEqual([]);
});

test('blight: the wave panel shows, the shop opens between waves and sells, the blighted come in', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&mode=blight&map=colony&seed=blight');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#blight-hud')).toBeVisible();
  await expect(page.locator('#blight-hud')).toContainText('Wave 1');
  await page.keyboard.press('u');
  await expect(page.locator('#shop')).toBeVisible();
  await page.evaluate(() => { const f = window.__fps, me = f.state.soldiers.find((s) => s.id === f.state.playerId); me.mag = 1; });
  const cash0 = await page.evaluate(() => window.__fps.state.soldiers.find((s) => s.id === window.__fps.state.playerId).cash);
  await page.locator('[data-buy=ammo]').click();
  await page.evaluate(() => window.__fps.forceStep(2));
  const cash1 = await page.evaluate(() => window.__fps.state.soldiers.find((s) => s.id === window.__fps.state.playerId).cash);
  expect(cash1).toBeLessThan(cash0);
  await page.screenshot({ path: 'test-results/fps-blight-shop.png' });
  await page.locator('#shop-done').click();
  await expect(page.locator('#shop')).toBeHidden();
  for (let i = 0; i < 10; i++) await page.evaluate(() => window.__fps.forceStep(120));
  await page.evaluate(() => window.__fps.drawNow());
  expect(await page.evaluate(() => window.__fps.state.blight.phase)).toBe('wave');
  await expect(page.locator('#blight-hud')).toContainText('left');
  await page.screenshot({ path: 'test-results/fps-blight-wave.png' });
  expect(errors).toEqual([]);
});

test('VIP escort: the VIP is marked and the advice says what to do', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&mode=vip&side=0&seed=vip');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#advice')).toContainText('Escort the VIP');
  expect(await page.evaluate(() => window.__fps.state.soldiers.filter((s) => s.vip).length)).toBe(1);
  await page.evaluate(() => { window.__fps.forceStep(60); window.__fps.drawNow(); });
  await page.screenshot({ path: 'test-results/fps-vip.png' });
  expect(errors).toEqual([]);
});

test('touch screens: the stick, look area and buttons drive the soldier', async ({ page }, info) => {
  test.skip(info.project.name !== 'touch-820', 'touch screens only');
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&autostart&touch&seed=touch');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => window.__fps.drawNow());
  await expect(page.locator('#touch')).toBeVisible();
  await expect(page.locator('.tc-btn')).toHaveCount(12);
  // Push the stick forward and check the command moves you.
  const cmd = await page.evaluate(() => {
    const stick = document.getElementById('tc-stick'), r = stick.getBoundingClientRect();
    const mk = (y) => new Touch({ identifier: 1, target: stick, clientX: r.x + r.width / 2, clientY: y });
    stick.dispatchEvent(new TouchEvent('touchstart', { changedTouches: [mk(r.y + r.height / 2)], bubbles: true, cancelable: true }));
    stick.dispatchEvent(new TouchEvent('touchmove', { changedTouches: [mk(r.y + r.height / 2 - 40)], bubbles: true, cancelable: true }));
    return window.__fps.input.command();
  });
  expect(cmd.mz).toBeGreaterThan(0.5);
  await page.screenshot({ path: 'test-results/fps-touch.png' });
  expect(errors).toEqual([]);
});

test('large battles: Breakthrough shows the sector and attackers\' lives; your squad panel and squad spawns', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&seed=front&autostart&mode=breakthrough&class=rifleman&map=ridge');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#score')).toContainText('Sector 1 of 3');
  await expect(page.locator('#points span.locked')).toHaveCount(2);
  await expect(page.locator('#squad-panel')).toBeVisible();
  await expect(page.locator('#squad-panel')).toContainText('Alpha squad');
  await expect(page.locator('#squad-panel')).toContainText('Leader');
  // As leader, V orders the squad onto the point you are looking towards.
  await page.evaluate(() => { const f = window.__fps; const st = f.state; const me = st.soldiers.find((s) => s.id === st.playerId); const p = st.points.find((q) => !q.locked); f.input.yaw = Math.atan2(-(p.x - me.x), -(p.z - me.z)); });
  await page.keyboard.press('KeyV');
  await page.evaluate(() => window.__fps.forceStep(2));
  await expect(page.locator('#squad-panel')).toContainText(/Attack|Defend/);
  await page.screenshot({ path: 'test-results/fps-breakthrough-squad.png' });
  // V again calls the squad back to follow you.
  await page.keyboard.press('KeyV');
  await page.evaluate(() => window.__fps.forceStep(2));
  await expect(page.locator('#squad-panel')).toContainText('Following you');
  // Dead: a safe squad mate is offered as a spawn.
  await page.evaluate(() => {
    const f = window.__fps; const st = f.state; const me = st.soldiers.find((s) => s.id === st.playerId);
    f.freeze(true);
    for (const s of st.soldiers) if (s.team !== me.team) Object.assign(s, { x: 4, z: 4 });
    for (const s of st.soldiers) if (s.team === me.team) s.lastHurtMs = -1e9;
    Object.assign(me, { hp: 1, downed: true, downAtMs: st.timeMs, bleedMs: 0 });
    f.forceStep(90);
    f.drawNow();
  });
  await expect(page.locator('#death')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#death-spawn button').filter({ hasText: 'Alpha' }).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/fps-squad-spawn.png' });
  expect(errors).toEqual([]);
});

test('Halvard Valley (large map, grey box): loads for Breakthrough, warns when you leave the battle area', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?test&seed=halvard&autostart&mode=breakthrough&class=rifleman&map=halvard');
  await expect(page.locator('#hud')).toBeVisible({ timeout: 90000 });
  await expect(page.locator('#score')).toContainText('Sector 1 of 4');
  await expect(page.locator('#points span.locked')).toHaveCount(7);
  await page.evaluate(() => { const f = window.__fps; f.forceStep(30); f.drawNow(); });
  await page.screenshot({ path: 'test-results/fps-halvard.png' });
  // Run past the first sector's eastern edge: the countdown shows.
  await page.evaluate(() => {
    const f = window.__fps; const st = f.state; const me = st.soldiers.find((s) => s.id === st.playerId);
    f.freeze(true);
    Object.assign(me, { x: 470, z: 350, px: 470, pz: 350, y: 0.5, py: 0.5, vy: 0 });
    f.forceStep(2);
    f.drawNow();
  });
  await expect(page.locator('#oob')).toBeVisible();
  await expect(page.locator('#oob')).toContainText('Return to the battle area');
  await page.screenshot({ path: 'test-results/fps-halvard-oob.png' });
  expect(errors).toEqual([]);
});

test('3D soldiers: the preview models load, close soldiers get the fine version and far ones a simpler one; Settings swaps to sprites', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(150000); // about 11 MB of models, close-up versions last
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?autostart&test&seed=7&map=colony');
  await page.waitForFunction(() => window.__fps?.state);
  // Every roster unit (the Legion medic included) has all three distance versions.
  await page.waitForFunction(() => {
    const m = window.__fps.soldiers().models;
    const roster = Object.values(window.__fps.rules.factions.sides).flatMap((side) => Object.values(side.classes).flat());
    return roster.every((u) => m.get(u)?.near && m.get(u)?.mid && m.get(u)?.far);
  }, null, { timeout: 90000 });
  const levels = await page.evaluate(async () => {
    const f = window.__fps, st = f.state, me = st.soldiers.find((q) => q.id === f.match().playerId);
    f.freeze(true);
    me.x = me.px = 5; me.z = me.pz = 40; f.forceStep(1); me.x = me.px = 5; me.z = me.pz = 40;
    const others = st.soldiers.filter((q) => q.id !== me.id);
    const at = [10, 55, 88];
    others.slice(0, 3).forEach((q, i) => { q.x = q.px = 5 + at[i]; q.z = q.pz = 40; q.alive = true; q.downed = false; });
    for (let k = 0; k < 30; k++) f.drawNow();
    const sv = f.soldiers();
    return others.slice(0, 3).map((q) => sv.views.get(q.id).level);
  });
  expect(levels).toEqual(['near', 'mid', 'far']);
  // The Legion's medic class is the Legion medic now, not the special operations trooper.
  expect(await page.evaluate(() => window.__fps.rules.factions.sides.legion.classes.medic)).toEqual(['ironlegion-medic']);
  await page.screenshot({ path: 'test-results/fps-soldiers-3d.png' });
  // The old sprites are still there as a fallback.
  await page.evaluate(() => { localStorage.setItem('frontier-strike-settings', JSON.stringify({ soldierLook: 'sprites' })); });
  await page.goto('fps/?autostart&test&seed=7&map=colony');
  await page.waitForFunction(() => window.__fps?.state);
  await page.waitForTimeout(1500);
  const kinds = await page.evaluate(() => { window.__fps.drawNow(); return [...new Set([...window.__fps.soldiers().views.values()].map((v) => v.kind))]; });
  expect(kinds).toEqual(['sprite']);
  expect(errors).toEqual([]);
});

test('Decay look: Settings offers it, ?look=decay draws it with moving film grain and no errors, Standard stays the default', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/');
  await page.waitForFunction(() => document.querySelectorAll('#pick-look button').length === 2);
  expect(await page.evaluate(() => document.documentElement.dataset.look)).toBe('standard');
  await page.locator('#open-settings').click();
  await expect(page.locator('#set-render-look button')).toHaveCount(2);
  await page.goto('fps/?look=decay&autostart&test&seed=7&map=colony');
  await page.waitForFunction(() => window.__fps?.state);
  expect(await page.evaluate(() => window.__fps.look)).toBe('decay');
  await page.evaluate(() => { window.__fps.freeze(true); document.getElementById('hud').hidden = true; });
  // The sim is frozen, so any change between two frames a moment apart is the grain.
  const a = await page.evaluate(() => { window.__fps.drawNow(); return window.__fps.renderer.domElement.toDataURL('image/png'); });
  await page.waitForTimeout(250);
  const b = await page.evaluate(() => { window.__fps.drawNow(); return window.__fps.renderer.domElement.toDataURL('image/png'); });
  expect(a).not.toEqual(b);
  // Decay's own art is there: dressing, a painted sky, baked corner light, ground detail, and
  // the standard sky and mountains hidden.
  const art = await page.evaluate(() => {
    const root = window.__fps.world().root;
    let dress = 0, sky = 0, baked = 0, floor = 0, backdropShown = 0;
    root.traverse((o) => {
      if (o.userData.decayDress) dress++;
      if (o.userData.decaySky) sky++;
      if (o.isMesh && o.material?.userData?.decayBaked && o.geometry.attributes.decayBake) baked++;
      if (o.userData.floor && o.material?.userData?.decayBaked) floor++;
      if (o.userData.backdrop && o.visible) backdropShown++;
    });
    return { dress, sky, baked, floor, backdropShown };
  });
  expect(art.dress).toBe(1);
  expect(art.sky).toBe(1);
  expect(art.baked).toBeGreaterThan(10);
  expect(art.floor).toBe(1);
  expect(art.backdropShown).toBe(0);
  await page.screenshot({ path: 'test-results/fps-decay.png' });
  expect(errors).toEqual([]);
});

test('Decay on Halvard Valley: right after the long load the camera is at eye height, the floor shows and the gun is drawn', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(150000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // A live match (not frozen): Halvard Valley's Decay load is long (corner light is baked once),
  // which once gave the first frame a negative time step and put the camera metres underground.
  await page.goto('fps/?autostart&seed=7&map=halvard&look=decay');
  await page.waitForFunction(() => window.__fps?.state);
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(() => {
    const f = window.__fps, me = f.state.soldiers.find((q) => q.id === f.match().playerId);
    let floor = null;
    f.world().root.traverse((o) => { if (o.userData.floor) floor = o; });
    return {
      alive: me.alive,
      eye: f.camera().position.y - me.y,
      floor: !!floor && floor.visible && !!floor.material.userData.decayBaked,
      gunAgo: performance.now() - (f.viewModel().drawnAt ?? -1e9),
    };
  });
  expect(seen.alive).toBe(true);
  expect(seen.eye).toBeGreaterThan(1.2);
  expect(seen.eye).toBeLessThan(1.8);
  expect(seen.floor).toBe(true);
  expect(seen.gunAgo).toBeLessThan(1000);
  expect(errors).toEqual([]);
});

test('Decay soldiers and guns: low-poly soldiers with glowing faction marks, a low-poly gun, and your shot lights the fog', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(150000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('fps/?autostart&test&seed=7&map=colony&look=decay');
  await page.waitForFunction(() => window.__fps?.state);
  // Every soldier in view is one of Decay's own models (one version each).
  await page.waitForFunction(() => {
    const sv = window.__fps.soldiers();
    window.__fps.drawNow();
    return sv.views.size > 0 && [...sv.views.values()].every((v) => v.kind === 'model' && v.model);
  }, null, { timeout: 60000 });
  const seen = await page.evaluate(() => {
    const f = window.__fps, sv = f.soldiers();
    const views = [...sv.views.values()];
    let gunTris = 0;
    f.viewModel().gun.group.traverse((o) => { if (o.isMesh) { const g = o.geometry; gunTris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
    const marks = views.filter((v) => (v.model.mesh.geometry.attributes.decayMark?.array ?? []).some((x) => x > 0)).length;
    return { maxTris: Math.max(...views.map((v) => v.model.triangles)), marks, views: views.length, gunTris };
  });
  expect(seen.maxTris).toBeLessThanOrEqual(1000);
  expect(seen.marks).toBe(seen.views);
  expect(seen.gunTris).toBeLessThan(2500);
  // Fire: within the flash the fog is warmer than it was; after it, back exactly.
  const fogs = await page.evaluate(async () => {
    const f = window.__fps, fog = f.scene().fog, before = fog.color.getHex();
    let during = null;
    const orig = f.scene().onBeforeRender;
    f.scene().onBeforeRender = () => { during ??= fog.color.getHex(); };
    // The same call the game makes on your own shot.
    f.decay.muzzleFlash(1);
    f.drawNow();
    f.scene().onBeforeRender = orig;
    await new Promise((r) => setTimeout(r, 200));
    f.drawNow();
    return { before, during, after: fog.color.getHex() };
  });
  expect(fogs.during).not.toBeNull();
  expect(fogs.during).not.toBe(fogs.before);
  expect(fogs.after).toBe(fogs.before);
  expect(errors).toEqual([]);
});

test('scopes: a soldier at 60 m stands out clearly through the marksman scope, in the standard look and in Decay', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const look of ['standard', 'decay']) {
    await page.goto(`fps/?test&autostart&mode=tdm&map=range&class=marksman&seed=scope60&look=${look}`);
    await page.waitForFunction(() => window.__fps?.state);
    // How many pixels round the aim point change by a clear step (40 of 255) when the soldier
    // stands there, against the same view without him. Read straight back after drawing.
    const changed = await page.evaluate(async () => {
      const f = window.__fps, st = f.state, me = st.soldiers.find((s) => s.id === st.playerId);
      f.freeze(true);
      me.loadout.weapon = 'dmr'; me.loadout.attach = { dmr: { optic: 'varScope' } };
      const foe = st.soldiers.find((s) => s.team !== me.team);
      st.soldiers.filter((s) => s !== me && s !== foe).forEach((s) => { s.x = s.px = 2; s.z = s.pz = 2; });
      const place = (fx) => { me.x = me.px = 6; me.z = me.pz = 40; foe.x = foe.px = fx; foe.z = foe.pz = 40; foe.alive = true; foe.downed = false; foe.stance = 'stand'; foe.moving = 0; foe.cover = 0; };
      f.input.yaw = -Math.PI / 2; f.input.pitch = 0; f.input.adsToggle = true;
      for (let i = 0; i < 60; i++) { place(66); f.forceStep(1); }
      f.input.yaw = -Math.PI / 2; f.input.pitch = -0.012;
      const gl = f.renderer.getContext();
      const grab = () => {
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, bw = Math.round(w * 0.12), bh = Math.round(h * 0.3);
        const px = new Uint8Array(bw * bh * 4);
        gl.readPixels(Math.round(w / 2 - bw / 2), Math.round(h / 2 - bh / 2), bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return px;
      };
      const shot = async (fx) => { for (let i = 0; i < 25; i++) { place(fx); f.drawNow(); } place(fx); f.drawNow(); return grab(); };
      const withFoe = await shot(66), without = await shot(400);
      let n = 0;
      for (let i = 0; i < withFoe.length; i += 4) {
        const l = (a) => a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114;
        if (Math.abs(l(withFoe) - l(without)) > 40) n++;
      }
      return n;
    });
    expect(changed, `${look}: pixels the soldier changes through the scope`).toBeGreaterThan(60);
  }
  expect(errors).toEqual([]);
});

test('Decay HUD and menus: their own skin and pixel font in Decay, Standard untouched, every HUD part still there', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const hudParts = ['#score', '#points', '#minimap', '#hp-num', '.ammo .mag', '.feed'];
  for (const look of ['standard', 'decay']) {
    await page.goto(`fps/?autostart&test&seed=7&map=colony&look=${look}`);
    await page.waitForFunction(() => window.__fps?.state, null, { timeout: 90000 });
    const r = await page.evaluate(async (parts) => {
      await document.fonts.ready;
      const font = getComputedStyle(document.querySelector('#hud')).fontFamily;
      const css = [...document.styleSheets].some((s) => (s.href ?? '').endsWith('/decay.css'));
      const pixel = [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Decay Pixel' && f.status === 'loaded');
      return { font, css, pixel, parts: parts.map((q) => !!document.querySelector(q)) };
    }, hudParts);
    expect(r.parts.every(Boolean)).toBe(true);
    if (look === 'decay') { expect(r.css).toBe(true); expect(r.font).toContain('Decay Pixel'); expect(r.pixel).toBe(true); }
    else { expect(r.css).toBe(false); expect(r.font).not.toContain('Decay Pixel'); }
  }
  expect(errors).toEqual([]);
});

test('a match replayed from its seed gives identical results in both looks', async ({ page }, info) => {
  laptopOnly(info);
  test.setTimeout(180000);
  // In each look's page, after that look has set itself up, play a bot match from one seed with
  // the page's own rules objects, keeping the command log; then replay the Standard log in Decay.
  const play = async (look, log) => {
    await page.goto(`fps/?autostart&test&seed=7&map=colony&look=${look}`);
    await page.waitForFunction(() => window.__fps?.rules, null, { timeout: 90000 });
    await page.evaluate(() => window.__fps.freeze(true));
    return page.evaluate(async (logIn) => {
      const { createMatch, step } = await import('./src/sim/match.js');
      const { createBots, botCommands } = await import('./src/ai/bots.js');
      const rules = window.__fps.rules;
      const run = (cmdsFor) => {
        const { state, map } = createMatch(rules, { seed: 'replay', mode: 'conquest', map: 'lantern', conditions: 'random', playerTeam: -1, playerClass: 'rifleman', playerName: 'You' });
        const bots = createBots(state, rules, map, 'veteran');
        const out = [];
        for (let i = 0; i < 2400 && !state.over; i++) { const cmds = cmdsFor(i, bots, state); out.push([...cmds]); step(state, rules, map, cmds); }
        const digest = JSON.stringify([state.tick, state.conditionId, state.teams.map((t) => [t.tickets, t.kills]), state.soldiers.map((s) => [s.id, Math.round(s.x * 1000), Math.round(s.z * 1000), s.hp, s.alive])]);
        return { digest, log: out };
      };
      const live = run((i, bots, state) => botCommands(bots, state, new Map()));
      const replay = logIn ? run((i) => new Map(logIn[i] ?? [])) : null;
      return { digest: live.digest, log: live.log, replay: replay?.digest ?? null };
    }, log);
  };
  const std = await play('standard', null);
  const dec = await play('decay', std.log);
  expect(dec.digest).toBe(std.digest);
  expect(dec.replay).toBe(std.digest);
});
