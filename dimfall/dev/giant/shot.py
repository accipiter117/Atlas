#!/usr/bin/env python3
"""Pictures of the siege walker:  python3 dimfall/dev/giant/shot.py SITE_DIR [OUT.jpg]
SITE_DIR is this folder plus dimfall/giant.js and vendor/three.min.js, all side by side."""
import io, subprocess, sys, time
from playwright.sync_api import sync_playwright
from PIL import Image
D = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/giant.jpg"; W, H = 1200, 800
s = subprocess.Popen(["python3", "-m", "http.server", "8150", "--directory", D], stdout=-3, stderr=-3); time.sleep(1); pics = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); g = b.new_page(viewport={"width": W, "height": H}); g.on("pageerror", lambda e: print("ERR", str(e)[:500])); g.on("console", lambda m: m.type == "error" and "ERR_" not in m.text and print("CON", m.text[:300])); g.route("**/fonts.g*/**", lambda r: r.abort())
        g.goto("http://localhost:8150/"); g.wait_for_function("window.GY", timeout=60000); g.evaluate("GY.hold=1"); g.add_style_tag(content="#bar,#say{display:none!important}")
        run = lambda n, js="": g.evaluate("([n,js])=>{const R=GY.R,o=R.render;eval(js);R.render=()=>{};for(let i=0;i<n;i++){if(i===n-1)R.render=o;GY.T=(GY.T||0)+.05;GY.frame(.05,GY.T)}R.render=o}", [n, js])
        for a, q, d in ((.6, -.12, 130), (2.3, .25, 60), (-1.2, .1, 60)):
            run(40, f"Object.assign(GY.st,{{view:'round',a:{a},p:{q},d:{d},fade:0,dist:110}});GY.G.st.wantYaw={0 if a else .5}"); pics.append(g.screenshot())
        for v in ("street", "under", "deck", "far"): run(1, f"GY.view('{v}')"); run(110, "GY.st.fade=0"); pics.append(g.screenshot())
        run(1, "GY.view('street');GY.fire()"); run(105, "GY.st.fade=0"); pics.append(g.screenshot()); run(16); pics.append(g.screenshot()); run(1, "GY.view('round');Object.assign(GY.st,{a:1.2,d:135,p:.05})"); run(12); pics.append(g.screenshot())
        print("triangles, meshes", g.evaluate("(()=>{let n=0,m=0;GY.G.root.traverse(o=>{if(o.isMesh){const q=o.geometry;n+=(q.index?q.index.count:q.attributes.position.count)/3;m++}});return [n,m]})()")); b.close()
finally: s.kill()
sh = Image.new("RGB", (4 * 800, -(-len(pics) // 4) * 533))
for i, d in enumerate(pics): sh.paste(Image.open(io.BytesIO(d)).convert("RGB").resize((800, 533)), (i % 4 * 800, i // 4 * 533))
sh.save(OUT, quality=88); print(OUT)
