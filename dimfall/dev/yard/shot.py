#!/usr/bin/env python3
"""Pictures of one machine from all round:  python3 dimfall/dev/yard/shot.py YARD_DIR wheel [OUT.jpg]"""
import io, subprocess, sys, time
from playwright.sync_api import sync_playwright
from PIL import Image
D, WHO = sys.argv[1], sys.argv[2]; OUT = sys.argv[3] if len(sys.argv) > 3 else "/tmp/yard.jpg"; W, H = 900, 760
s = subprocess.Popen(["python3", "-m", "http.server", "8140", "--directory", D], stdout=-3, stderr=-3); time.sleep(1); pics = []
# angle, height, distance, load, rider
VIEWS = [(.75, .15, 3.6, 0, 1), (1.571, .05, 3.6, 4, 1), (2.6, .2, 3.6, 4, 1), (0, .1, 3.6, 4, 1), (3.14, .1, 3.6, 4, 1), (-.7, .2, 3.4, 4, 0), (-1.571, .05, 3.6, 2, 0), (.6, .75, 3.2, 4, 0), (.5, .1, 2.0, 0, 0)]
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); g = b.new_page(viewport={"width": W, "height": H}); g.on("pageerror", lambda e: print("ERR", str(e)[:400])); g.on("console", lambda m: m.type == "error" and "ERR_" not in m.text and print("CON", m.text[:300])); g.route("**/fonts.g*/**", lambda r: r.abort())
        g.goto("http://localhost:8140/"); g.wait_for_function("window.YARD", timeout=60000); g.evaluate("YARD.go()"); g.wait_for_timeout(2500); g.add_style_tag(content="#card,#top,#veil{display:none!important}")
        for a, q, d, l, r in VIEWS:
            g.evaluate("([k,a,q,d,l,r])=>{YARD.pick(k);YARD.set(l,!!r);Object.assign(YARD.orb,{a,p:q,d,held:1});for(let i=0;i<40;i++){YARD.dry=i<38;YARD.frame(.05,1)}}", [WHO, a, q, d, l, r]); g.wait_for_timeout(200); g.evaluate("YARD.frame(.03,1)"); pics.append(g.screenshot())
        print("triangles", g.evaluate("(()=>{let n=0,m=0;YARD.O.g.traverse(o=>{if(o.isMesh&&o.visible){n+=o.geometry.index.count/3;m++}});return [n,m]})()"))
        g.evaluate("YARD.ride(true)"); print("ride", g.evaluate("(()=>{YARD.keys.KeyW=1;YARD.keys.KeyA=1;YARD.dry=true;for(let i=0;i<50;i++){if(i==49)YARD.dry=false;YARD.frame(.033,i*.033)}YARD.keys.KeyW=YARD.keys.KeyA=0;return [YARD.st.x,YARD.st.z,YARD.st.v]})()")); pics.append(g.screenshot()); b.close()
finally: s.kill()
sh = Image.new("RGB", (4 * W // 1, 3 * H))
for i, d in enumerate(pics): sh.paste(Image.open(io.BytesIO(d)).convert("RGB"), (i % 4 * W, i // 4 * H))
sh.save(OUT, quality=88); print(OUT)
