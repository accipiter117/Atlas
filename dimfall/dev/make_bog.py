#!/usr/bin/env python3
"""Make the bog's own page from this folder:  python3 dimfall/dev/make_bog.py OUT
The same game, with the bog's files added and nothing but the bog to go to. Its saves are kept apart (BUILD_TAG)."""
import os, shutil, sys
G = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = sys.argv[1]; shutil.rmtree(out, ignore_errors=True)
shutil.copytree(G, out, ignore=shutil.ignore_patterns("dev", "notes", "README.md", "__pycache__", "narration")); B = G + "/dev/bog/"; files = ["plans/plans.js", "bogland.js", "bogtrees.js", "bogpaint.js", "boglight.js", "bogplants.js", "town/pics.js", "town/shell.js", "town/ground.js", "town/kit.js", "town/homes.js", "town/sallow.js", "town/bustle.js", "ship/parts.js", "ship/dredger.js", "ship/dressing.js", "ship/clutter.js", "ship/night.js", "ship/tricks.js", "town/last.js", "ride/speeder.js", "ride/linewalker.js", "ride/signs.js", "ride/neon.js", "folk/hagg.js", "folk/people.js", "folk/sallowfolk.js", "folk/hum.js", "bogsite.js", "ship/syndicate.js", "ride/bogride.js", "bogcamp.js", "bogmap.js"]; os.makedirs(out + "/bog")
tags = "".join('<script src="bog/%s"></script>' % os.path.basename(f) for f in files if os.path.exists(B + f))
for f in files:
    if os.path.exists(B + f): shutil.copy(B + f, out + "/bog/" + os.path.basename(f))
for f in ("vehink", "vehink2", "vehscr"): shutil.copy(B + "ride/" + f + ".webp", out + "/bog/")
p = out + "/index.html"; h = open(p).read()
for a, b in [("<title>Dimfall</title>", "<title>Dimfall, the bog</title>"), ('<script src="main.js"></script>', "<script>window.BUILD_TAG='-bog';window.BOGMETRE=1</script>" + tags + '<script src="main.js"></script>')]:
    assert h.count(a) == 1, a; h = h.replace(a, b)
h = h.replace('<script src="narrator.js"></script>', '<script>const HIM=new Proxy({},{get:()=>()=>{}})</script>')
open(p, "w").write(h); m = out + "/main.js"; j = open(m).read(); a = "'New trip from home'"; assert a in j; open(m, "w").write(j.replace(a, "'Start from the crash'")); print(out, sum(len(f) for _, _, f in os.walk(out)), "files")
if "--one" in sys.argv: # every script set inside the page itself, each still its own block, so there are few files to carry
    import re
    h = open(p).read(); gone = []
    def put(t):
        f = os.path.join(out, t.group(1).split("?")[0]); gone.append(f); return "<script>" + open(f).read().replace("</script", "<\\/script") + "</script>"
    h = re.sub(r'<script src="([^":]+)"></script>', put, h); open(p, "w").write(h); [os.remove(f) for f in set(gone)]
    for d, _, _ in list(os.walk(out, topdown=False)):
        if not os.listdir(d): os.rmdir(d)
    print("one page,", sum(len(f) for _, _, f in os.walk(out)), "files,", len(h), "characters")
