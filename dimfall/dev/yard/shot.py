#!/usr/bin/env python3
"""Pictures of one machine from all round:  python3 dimfall/dev/yard/shot.py YARD_DIR wheel [OUT.jpg]"""
import io, subprocess, sys, time
from playwright.sync_api import sync_playwright
from PIL import Image
D, WHO = sys.argv[1], sys.argv[2]; OUT = sys.argv[3] if len(sys.argv) > 3 else "/tmp/yard.jpg"; W, H = 900, 760
s = subprocess.Popen(["python3", "-m", "http.server", "8140", "--directory", D], stdout=-3, stderr=-3); time.sleep(1); pics = []
# angle, height, distance, load, rider
VIEWS = [(.75, .22, 10, 0, 1, 0), (1.571, .16, 11, 0, 1, 0), (2.5, .28, 10, 0, 1, 1), (0, .15, 7.5, 0, 1, 0), (3.14, .15, 7, 0, 1, 1), (-.7, .35, 6.5, 0, 0, 0), (2.2, .4, 5.5, 0, 1, 1), (.5, .9, 9, 0, 1, 1)] if WHO in ('hauler', 'boat') else [(.75, .1, 6.6, 0, 1, 0), (1.571, .0, 6.4, 8, 1, 0), (2.6, .1, 6.4, 8, 1, 0), (0, .1, 6.4, 8, 1, 0), (3.14, .05, 6.4, 8, 1, 0), (-.7, .3, 4.2, 8, 0, 0), (.9, .12, 7, 4, 1, -1), (.9, .0, 7, 4, 1, 1)] if WHO.startswith("line") else [(.75, .15, 4.2, 0, 1, 0), (1.571, .05, 4.2, 3, 1, 0), (2.5, .2, 4.2, 3, 1, 0), (0, .15, 4, 3, 1, 0), (3.14, .1, 4, 3, 1, 0), (-.9, .3, 3, 3, 0, 0), (2.4, .25, 2.4, 0, 0, 0), (.6, .8, 3.8, 0, 0, 0)] if WHO == "hover" else [(.75, .2, 5.6, 0, 1, 0), (1.571, .05, 5.4, 5, 1, 0), (2.5, .25, 5.4, 5, 1, 0), (0, .2, 5, 5, 1, 0), (3.14, .15, 5, 0, 1, 0), (-.9, .4, 4, 5, 0, 0), (2.6, .45, 3.2, 0, 0, 0), (.6, .8, 5, 0, 0, 0)] if WHO == "speeder" else [(.75, .2, 4.6, 0, 1, 0), (1.571, .05, 4.4, 7, 1, 0), (2.5, .25, 4.4, 7, 1, 0), (0, .25, 4.2, 7, 1, 0), (3.14, .15, 4.2, 0, 1, 0), (-.9, .5, 3.4, 7, 0, 0), (2.5, .45, 2.8, 0, 0, 0), (.6, .8, 4.2, 0, 0, 0)] if WHO == "tank" else [(.75, .15, 3.6, 0, 1, 0), (1.571, .05, 3.6, 4, 1, 0), (2.6, .2, 3.6, 4, 1, 0), (0, .1, 3.6, 4, 1, 0), (3.14, .1, 3.6, 4, 1, 0), (-.7, .2, 3.4, 4, 0, 0), (-1.571, .05, 3.6, 2, 0, 0), (.6, .75, 3.2, 4, 0, 0)]
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); g = b.new_page(viewport={"width": W, "height": H}); g.on("pageerror", lambda e: print("ERR", str(e)[:400])); g.on("console", lambda m: m.type == "error" and "ERR_" not in m.text and print("CON", m.text[:300])); g.route("**/fonts.g*/**", lambda r: r.abort())
        g.goto("http://localhost:8140/"); g.wait_for_function("window.YARD", timeout=60000); g.evaluate("YARD.go()"); g.wait_for_timeout(2500); g.add_style_tag(content="#card,#top,#veil{display:none!important}")
        for a, q, d, l, r, h in VIEWS:
            g.evaluate("([k,a,q,d,l,r,h])=>{YARD.pick(k);const v=VEH[k];if(v.out){YARD.openUp(!!h);YARD.set(0,!!r)}else YARD.set(l,!!r,h<0?v.low:h>0?v.high:v.rest);Object.assign(YARD.orb,{a:a+(k==='boat'?Math.PI/2:0),p:q,d,held:1});for(let i=0;i<(v.out?130:60);i++){YARD.dry=i<(v.out?128:58);YARD.frame(.03,1)}}", [WHO, a, q, d, l, r, h]); g.wait_for_timeout(200); g.evaluate("YARD.frame(.03,1)"); pics.append(g.screenshot())
        print("triangles", g.evaluate("(()=>{let n=0,m=0;YARD.O.g.traverse(o=>{if(o.isMesh&&o.visible){n+=o.geometry.index.count/3;m++}});return [n,m]})()"))
        g.evaluate("YARD.ride(true);0"); print("ride", g.evaluate("(()=>{YARD.keys.KeyW=1;YARD.keys.KeyA=1;YARD.dry=true;for(let i=0;i<50;i++){if(i==49)YARD.dry=false;YARD.frame(.033,i*.033)}YARD.keys.KeyW=YARD.keys.KeyA=0;return [YARD.st.x,YARD.st.z,YARD.st.v]})()")); pics.append(g.screenshot()); b.close()
finally: s.kill()
sh = Image.new("RGB", (4 * W // 1, 3 * H))
for i, d in enumerate(pics): sh.paste(Image.open(io.BytesIO(d)).convert("RGB"), (i % 4 * W, i // 4 * H))
sh.save(OUT, quality=88); print(OUT)
