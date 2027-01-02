#!/usr/bin/env python3
"""Pictures of the city and the traffic from fixed places:  python3 dimfall/dev/skyline.py OUT.jpg [dusk,night,rain,fog,foul] [which]
Take a set before and after any change to skyline.js, traffic.js or the fog."""
import io, sys
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import run as R
out = sys.argv[1]; skies = (sys.argv[2] if len(sys.argv) > 2 else 'dusk').split(','); which = sys.argv[3].split(',') if len(sys.argv) > 3 else None
# name, area, x, height, z, which way (degrees), up or down
V = [('stack west', 'zcourt', -46, 0, 52, 90, .14), ('stack north', 'zcourt', 0, 0, 40, 0, .14), ('ember south', 'zrow', 0, 0, 50, 180, .14), ('ember west', 'zrow', -50, 0, 0, 90, .14), ('highline north', 'zfly', 0, 0, 40, 20, .14), ('gate east', 'zgate', 40, 0, 30, -90, .14), ('gate north', 'zgate', 0, 0, 45, 10, .14), ('lazaret south', 'zhosp', 0, 0, 45, 180, .14), ('roof west', 'zcourt', -58, 70, 52, 90, -.02), ('roof north', 'zcourt', 0, 80, -60, 0, -.02)]
if which: V = [v for v in V if any(w in v[0] for w in which)]
errors = []; s = R.serve(R.GAME, 8161); pics = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [960, 540], errors); g.goto("http://localhost:8161/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=90000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP)
        g.evaluate("async()=>{const G=GAME,S=G.S;window.G=G;window.S=S;S.mode='play';G.dry=true;await G.go('zone');S.mode='play';for(let i=0;i<3;i++)G.frame(.02);window.K=G.SKY;K.reset();K.capAt=1e9;K.wait=1e9;const st=document.createElement('style');st.textContent='body>*:not(canvas):not(script){visibility:hidden!important}';document.head.append(st)}")
        for k in skies:
            g.evaluate("k=>G.RUN.turn(k)", k)
            for n, *q in V:
                r = g.evaluate("""([site,x,y,z,yaw,pit])=>{const s=G.sites[site];if(G.site!==s)G.cross(s);S.third=false;const Y=yaw*Math.PI/180;for(let i=0;i<12;i++){S.hp=1;S.dead=0;S.hol=true;S.pos.set(x,y,z);S.vy=0;S.yaw=Y;G.look2(Y,pit);G.dry=true;G.frame(.05)}S.pos.set(x,y,z);S.yaw=Y;G.look2(Y,pit);G.dry=false;G.frame(.001);G.dry=true;return K.air.up.map(e=>e.k+' '+Math.round(e.d)).join(', ')}""", q)
                print(k, n, '|', r); pics.append((k + ' ' + n, Image.open(io.BytesIO(g.screenshot())).convert('RGB')))
        b.close()
finally: s.kill()
print('errors', errors[:3]); c, w, h = 2, 960, 540; sheet = Image.new('RGB', (c * w, -(-len(pics) // c) * h))
for i, (n, im) in enumerate(pics): ImageDraw.Draw(im).text((4, 4), n, fill=(255, 255, 255)); sheet.paste(im, (i % c * w, i // c * h))
sheet.save(out, quality=90)
