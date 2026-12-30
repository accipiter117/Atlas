#!/usr/bin/env python3
"""The overnight build, for review only:  python3 dimfall/dev/make_night.py /tmp/dimfall_night
Same as make_test.py, but with its own saves, a menu that drops you straight at each new thing, and every script in one file."""
import json, os, re, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1]; subprocess.check_call([sys.executable, H + "/make_test.py", out]); p = out + "/index.html"; h = open(p).read()
h = h.replace('"-test"', '"-night"').replace("Dimfall test version", "Dimfall night build").replace("Test version. Its saves are kept apart from the main game.", "Night build, 30 December. Nothing in here touches your real game or its saves. Pick something new to stand in front of, or start as usual below.")
names = re.findall(r'<script src="([a-z0-9_]+\.js)"[^>]*></script>', h)
json.dump([[n, open(f"{out}/{n}").read()] for n in names] + [["night.js", open(H + "/night.js").read()]], open(out + "/game.json", "w"))
load = "<script>fetch('game.json').then(r => r.json()).then(L => { for (const [n, t] of L) { const s = document.createElement('script'); s.textContent = t + '\\n//# sourceURL=' + n; document.body.append(s); } });</script>"
for n in names: h = re.sub(rf'<script src="{re.escape(n)}"[^>]*></script>', lambda m: load if n == names[-1] else "", h, count=1); os.remove(f"{out}/{n}")
menu = '<div id="night" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:0 0 18px"></div>'
h = h.replace('<button class="go" id="cont" hidden>', menu + '<button class="go" id="cont" hidden>', 1); open(p, "w").write(h); print(len(names), "scripts in one file", sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(out) for f in fs) // 1000, "kB", [f for _, _, fs in os.walk(out) for f in fs])
