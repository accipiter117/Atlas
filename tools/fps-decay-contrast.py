# Frontier Strike: the 40 m spotting check for the Decay look (a gameplay rule).
# For each map and condition, finds open ground with a clear 40 m line (the game's own
# sight check, five parallel lines at three heights; NARROW=1 for built-up maps), stands
# an enemy there, and draws the same view with and without him at a frozen clock, in the
# standard and the Decay look. Prints one JSON line per map, condition and look: the
# contrast ratio between his pixels and what is behind them (ratio), the mean brightness
# difference (meanDiff, 0 to 255) and his height in screen pixels. It also measures him as a
# player sees him, against the typical background round him rather than only the exact spot
# behind him: his body's mean brightness against the median of a surrounding area (surround,
# ratio vsSurround) and the share of his body that differs from that median by a clear step
# of 12 or more (distinct, 0 to 1). DIST sets the distance in metres (default 40).
# Needs the game served at http://localhost:8123/fps/ (python3 -m http.server 8123 from the
# repo root), Python Playwright and a Chrome (CHROME=path, default /usr/bin/google-chrome).
# Usage: python3 tools/fps-decay-contrast.py <outdir>   (MAPS, CONDS, LOOKS to narrow it)
import asyncio, sys, json, math, os
import numpy as np, cv2
from playwright.async_api import async_playwright
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
MAPS = os.environ.get('MAPS', 'colony refinery outpost ridge range halvard').split()
CONDS = os.environ.get('CONDS', 'day night').split()
DIST = float(os.environ.get('DIST', '40'))
# The screen box he stands in at 1280 x 720 (his head at the middle row, feet below it).
BH = int(round(60 * 40 / DIST)); BW = int(round(28 * 40 / DIST))
BOX = (360 - int(BH * 0.25), 360 + BH, 640 - BW, 640 + BW)
STAGE = '''(async ([x, z, yaw, show]) => {
  const f = window.__fps, st = f.state, me = st.soldiers.find(q => q.id === f.match().playerId);
  f.input.yaw = yaw; f.input.pitch = 0;
  me.x = me.px = x; me.z = me.pz = z; f.forceStep(1); me.x = me.px = x; me.z = me.pz = z; me.alive = true;
  const enemy = st.soldiers.find(q => q.team !== me.team);
  for (const q of st.soldiers) if (q !== me) { q.x = q.px = -400; q.z = q.pz = -400; }
  const d = window.__dist ?? 40, ex = x - Math.sin(yaw) * d, ez = z - Math.cos(yaw) * d;
  enemy.x = enemy.px = ex; enemy.z = enemy.pz = ez;
  enemy.stance = 'stand'; enemy.moving = 0; enemy.cover = 0; enemy.alive = true; enemy.downed = false; enemy.yaw = yaw + Math.PI; enemy.pitch = 0;
  // Let his distance version settle, then hold the clock so lamps and flicker match in both pictures.
  const real = window.__realNow ??= performance.now.bind(performance);
  performance.now = real;
  for (let k = 0; k < 12; k++) { f.drawNow(); await new Promise(r => setTimeout(r, 20)); }
  const T = real(); performance.now = () => T;
  if (!show) { enemy.x = enemy.px = -400; enemy.z = enemy.pz = -400; }
  f.drawNow();
  return [ex, ez];
})'''

PAIR = '''(async ([x, z, yaw]) => {
  const f = window.__fps, st = f.state, me = st.soldiers.find(q => q.id === f.match().playerId);
  const enemy = st.soldiers.find(q => q.team !== me.team);
  enemy.x = enemy.px = -400; enemy.z = enemy.pz = -400;
  f.drawNow();
})'''
def lum(img): return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.int16)
async def pair(pg, x, z, yaw, pa, pe):
    await pg.evaluate(STAGE, [x, z, yaw, True])
    await pg.screenshot(path=pa)
    await pg.evaluate(PAIR, [x, z, yaw])
    await pg.screenshot(path=pe)
    return cv2.imread(pa), cv2.imread(pe)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        chosen = {}
        for mp in MAPS:
            for cond in CONDS:
                for look in os.environ.get('LOOKS', 'standard decay').split():
                    await pg.goto(f'http://localhost:8123/fps/?autostart&test&seed=7&map={mp}&cond={cond}&look={look}')
                    await pg.wait_for_function('window.__fps && window.__fps.state', timeout=60000)
                    if os.environ.get('NARROW'): await pg.evaluate('window.__narrow = true')
                    await pg.evaluate(f'window.__dist = {DIST}')
                    await pg.wait_for_timeout(9000)
                    await pg.evaluate('window.__fps.freeze(true); document.getElementById("hud").hidden = true; document.querySelectorAll(".crosshair, #crosshair").forEach(e => e.hidden = true)')
                    W = await pg.evaluate('[window.__fps.state && window.__fps.match().map.w * window.__fps.match().map.tile, window.__fps.match().map.h * window.__fps.match().map.tile]')
                    if os.environ.get('AT'): chosen[(mp, cond)] = tuple(float(v) for v in os.environ['AT'].split(','))
                    if (mp, cond) not in chosen:
                        # A clear 40 m line on open, flat ground, found with the game's own sight check.
                        chosen[(mp, cond)] = await pg.evaluate("""(() => {
                          const f = window.__fps, map = f.match().map, W = map.w * map.tile, H = map.h * map.tile;
                          for (const fz of (window.__narrow ? [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] : [0.5, 0.35, 0.65, 0.25, 0.75])) for (const fx of (window.__narrow ? [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45] : [0.15, 0.25, 0.75, 0.85, 0.35, 0.65])) for (const yaw of (window.__narrow ? [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((k) => k * Math.PI) : [-Math.PI / 2, Math.PI / 2, 0, Math.PI])) {
                            const x = W * fx, z = H * fz, ex = x - Math.sin(yaw) * (window.__dist ?? 40), ez = z - Math.cos(yaw) * (window.__dist ?? 40);
                            if (ex < 4 || ez < 4 || ex > W - 4 || ez > H - 4) continue;
                            const g0 = f.groundAt(map, x, z), g1 = f.groundAt(map, ex, ez);
                            if (Math.abs(g0 - g1) > 0.3) continue;
                            // Open ground, not a view through doorways: parallel lines a metre either side, at three heights, all clear.
                            const sx = Math.cos(yaw), sz = -Math.sin(yaw);
                            let open = true;
                            for (const off of (window.__narrow ? [-0.5, 0, 0.5] : [-1.5, -0.75, 0, 0.75, 1.5])) for (const h of [0.4, 1.2, 2.4]) {
                              if (!f.lineClear(map, x + sx * off, g0 + h, z + sz * off, ex + sx * off, g1 + h, ez + sz * off)) open = false;
                            }
                            if (open) return [x, z, yaw];
                          }
                          return null;
                        })()""")
                    if not chosen[(mp, cond)]: print(json.dumps({'map': mp, 'cond': cond, 'look': look, 'error': 'no clear line'})); continue
                    x, z, yaw = chosen[(mp, cond)]
                    for attempt in range(3):
                        a, e = await pair(pg, x, z, yaw, f'{OUT}/{mp}-{cond}-{look}-with.png', f'{OUT}/{mp}-{cond}-{look}-without.png')
                        if (np.abs(lum(a) - lum(e))[BOX[0]:BOX[1], BOX[2]:BOX[3]] > 6).sum() > 8: break
                        await pg.wait_for_timeout(3000)
                    la, le = lum(a), lum(e)
                    diff = np.abs(la - le); m = diff > 6
                    box = np.zeros_like(m); box[BOX[0]:BOX[1], BOX[2]:BOX[3]] = True; m &= box
                    ys, xs = np.nonzero(m)
                    if len(xs) == 0: print(json.dumps({'map': mp, 'cond': cond, 'look': look, 'error': 'not visible'})); continue
                    hpx = int(ys.max() - ys.min() + 1)
                    body = la[m].mean() / 255; back = le[m].mean() / 255
                    ratio = (max(body, back) + 0.05) / (min(body, back) + 0.05)
                    # Him against the typical background round him: a ring three times his size.
                    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
                    hh, ww = y1 - y0, x1 - x0
                    ring = np.zeros_like(m); ring[max(0, y0 - hh):min(720, y1 + hh), max(0, x0 - ww * 2):min(1280, x1 + ww * 2)] = True; ring &= ~m
                    sur = float(np.median(le[ring])) / 255
                    vs = (max(body, sur) + 0.05) / (min(body, sur) + 0.05)
                    distinct = float((np.abs(la[m] - sur * 255) >= 12).mean())
                    print(json.dumps({'dist': DIST, 'surround': round(sur, 3), 'vsSurround': round(vs, 2), 'distinct': round(distinct, 2), 'body': round(float(body), 3), 'back': round(float(back), 3), 'map': mp, 'cond': cond, 'look': look, 'at': [round(x), round(z), round(yaw, 2)], 'pixels': int(m.sum()), 'heightPx': hpx, 'meanDiff': round(float(diff[m].mean()), 1), 'ratio': round(ratio, 2)}), flush=True)
        await b.close()
asyncio.run(main())
