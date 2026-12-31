#!/usr/bin/env python3
"""The short standing checks for Dimfall. A few minutes. Run before any update goes out:  python3 dimfall/dev/checks.py
1. the scripts parse together and no two files use the same top-level name; 2. a save made in the live version (origin/main)
carries on in this one, and no hat has a hole in the top (crowns.py); 3. the stealth rule: nobody warns or attacks a man crouched 6 m behind them."""
import collections, glob, os, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
import run as R
G = R.GAME; html = open(G + "/index.html").read(); names = [n for n in re.findall(r'src="([a-z0-9]+\.js)"', html)]
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f: f.write("\n;\n".join(open(f"{G}/{n}").read() for n in names))
print("1. merged:", "ok" if subprocess.run(["node", "--check", f.name]).returncode == 0 else "BROKEN")
d = collections.defaultdict(list)
for p in glob.glob(G + "/*.js"):
    if p.endswith("/main.js"): continue
    for l in open(p):
        m = re.match(r"(?:async )?(?:function|const|let|class)\s+([\w$]+)", l)
        if m: d[m[1]].append(os.path.basename(p))
# names that exist nowhere: these only fail when somebody presses that key
with tempfile.TemporaryDirectory() as lint:
    open(lint + "/all.js", "w").write("\n;\n".join(open(f"{G}/{n}").read().replace("'use strict';", "") for n in names)); known = "THREE GAME document window MutationObserver setInterval setTimeout clearTimeout performance localStorage innerWidth innerHeight addEventListener matchMedia console Path2D requestAnimationFrame indexedDB Response Blob TextEncoder TextDecoder CompressionStream DecompressionStream btoa atob navigator location Image Audio fetch devicePixelRatio URL".split()
    open(lint + "/eslint.config.mjs", "w").write("export default [{ languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals: {" + ",".join(f"{k}:'readonly'" for k in known) + "} }, rules: { 'no-undef': 'error' } }];")
    q = subprocess.run([os.path.join(G, "../node_modules/.bin/eslint"), "all.js"], cwd=lint, capture_output=True, text=True); print("   names that do not exist:", sorted(set(re.findall(r"'([^']+)' is not defined", q.stdout))) or ("none" if q.returncode == 0 else "COULD NOT CHECK " + (q.stderr or q.stdout)[:200]))
print("   names used twice:", {k: v for k, v in d.items() if len(v) > 1} or "none", "| files not loaded:", [os.path.basename(p) for p in glob.glob(G + "/*.js") if os.path.basename(p) not in names] or "none")
root = subprocess.check_output(["git", "-C", G, "rev-parse", "--show-toplevel"], text=True).strip(); old = {"on": True}; errors = []; s = R.serve(G, 8124)
KIND = {"html": "text/html", "js": "text/javascript"}
def route(r):
    u = r.request.url.split(":8124/")[1].split("?")[0] or "index.html"
    if not old["on"]: return r.continue_()
    q = subprocess.run(["git", "-C", root, "show", "origin/main:dimfall/" + u], capture_output=True); r.fulfill(status=200 if q.returncode == 0 else 404, body=q.stdout, content_type=KIND.get(u.split(".")[-1], "text/plain"))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [640, 360], errors); g.route("http://localhost:8124/**", route); ready = "window.GAME && !document.getElementById('go').disabled"
        g.goto("http://localhost:8124/index.html"); g.wait_for_function(ready, timeout=180000); g.evaluate("GAME.stop=true")
        g.evaluate("""async()=>{const G=GAME,S=G.S,T=window.BUILD_TAG||'';G.dry=true;G.Own.money=640;await G.go('zone');G.cross(G.sites.zcourt);S.pos.set(24,0,60);S.bag.push('Dog tags');for(let i=0;i<30;i++){S.hp=1;G.frame(.033)}localStorage.setItem('carrick'+T+'-save0',JSON.stringify(G.snapshot()))}""")
        old["on"] = False; g.reload(); g.wait_for_function(ready, timeout=180000); g.evaluate("GAME.stop=true")
        print("2. old save:", g.evaluate("""async()=>{const G=GAME,S=G.S;G.dry=true;await G.loadGame(G.Saves.read(0));for(let i=0;i<60;i++){S.hp=1;G.frame(.033)}return [S.mode,G.site.name,'money '+G.Own.money,'tags '+S.bag.includes('Dog tags'),'scenery lifted as if it were a person (must be 0): '+(()=>{let n=0;for(const b of G.sites.zone.blocks)b.root.traverse(m=>{const u=m.material&&m.material.uniforms;if(u&&u.uAt&&u.uAt.value.w)n++});return n})()].join(', ')}"""), "| errors", errors); b.close()
finally: s.kill()
import crowns as C; _, bad, through, _ = C.look(True); print("   holes in the top of a hat:", [q[:4] for q in bad] or "none", "| hair through a hat:", through or "none")
if __import__("os").environ.get("QUICK"): raise SystemExit
print("3.", end=" "); R.run("stealth")
