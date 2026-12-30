#!/usr/bin/env python3
"""Run a scene against the game in a headless browser, and take its pictures.
   python3 dimfall/dev/run.py stealth        (a name from scenes/, or a path to a json file)
A scene is {"setup": js, "shots": [[name, js], ...], "size": [w, h], "cols": n}. In the js, G is window.GAME and S is G.S.
fq(n, dt) steps the game n times without drawing. The pictures land in one sheet at /tmp/dimfall/<name>.jpg."""
import io, json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.dirname(HERE)
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
HELP = """()=>{window.fq=(n,dt)=>{for(let i=0;i<n;i++){GAME.dry=true;GAME.frame(dt||.05)}};window.dispatchEvent(new Event('resize'))}"""

def serve(folder, port=8123):
    p = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--directory", folder], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); return p

def page(browser, size, errors):
    g = browser.new_page(viewport={"width": size[0], "height": size[1]}); g.on("pageerror", lambda e: errors.append(str(e)[:300]))
    g.route("**/fonts.g*/**", lambda r: r.abort()); return g

def run(name, folder=GAME, port=8123):
    path = name if name.endswith(".json") else os.path.join(HERE, "scenes", name + ".json"); sp = json.load(open(path)); size = sp.get("size", [320, 180]); errors = []; pics = []
    s = serve(folder, port)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=ARGS); g = page(b, size, errors); g.goto(f"http://localhost:{port}/index.html"); 
            try: g.wait_for_function("window.GAME", timeout=60000)
            except Exception: print("did not start:", errors); raise SystemExit(1)
            g.evaluate("GAME.stop=true"); g.evaluate(HELP)
            r = g.evaluate("async()=>{const G=GAME,S=G.S;" + sp.get("setup", "") + "}")
            if r: print("setup", r)
            for n, js in sp["shots"]:
                print(n, g.evaluate("async()=>{const G=GAME,S=G.S;" + js + "}")); pics.append((n, g.screenshot()))
            b.close()
    finally: s.kill()
    print("errors", errors)
    try:
        from PIL import Image, ImageDraw
        c = min(sp.get("cols", 3), len(pics)); W, H = size; sheet = Image.new("RGB", (c * W, -(-len(pics) // c) * H))
        for i, (n, d) in enumerate(pics):
            im = Image.open(io.BytesIO(d)).convert("RGB").point(lambda v: min(255, int(v * sp.get("gain", 1.35)))); ImageDraw.Draw(im).text((8, 8), n, fill="white"); sheet.paste(im, (i % c * W, i // c * H))
        os.makedirs("/tmp/dimfall", exist_ok=True); out = f"/tmp/dimfall/{os.path.basename(path)[:-5]}.jpg"; sheet.save(out, quality=86); print("pictures", out)
    except ImportError: pass
    return errors

if __name__ == "__main__":
    for n in sys.argv[1:]: run(n)
