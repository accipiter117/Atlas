#!/usr/bin/env python3
"""Record the ways of walking for the movement studio:  python3 dimfall/dev/bake_ways.py OUT_DIR
Each way (GAITS in manner.js) three times: the slow walk with his habits, the travel walk, and the slow walk with a rifle. Written to ways.json, in the same form as moves.json."""
import array, base64, json, os, sys
from playwright.sync_api import sync_playwright
import run as R, bake_moves as B
KINDS = {"slow": (400, 45, 3, "open_({hol:1});S.brisk=0;"), "quick": (150, 45, 2, "open_({hol:1});S.brisk=1;"), "gun": (150, 45, 2, "open_({hol:0});S.brisk=0;")}
def main(out):
    s = R.serve(R.GAME, 8133); errs = []; res = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8133/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); g.evaluate(B.SETUP)
            g.evaluate("async()=>{const G=GAME,s=G.sites.zrow;if(G.site!==s)G.cross(s);window.LONG_={l:40,x:27.7,y:0,z:-25,w:5.497787143782138};stand(27.7,-25,LONG_.w)}"); ways = g.evaluate("Object.values(GAITS).map(w=>[w.id,w.name,w.about,w.habits])")
            for w, name, about, habits in ways:
                for kind, (n, skip, loop, setup) in KINDS.items():
                    seen = list(dict.fromkeys(habits)); seen = (seen * 3)[:4] if kind == "slow" else []
                    r = g.evaluate("([w,n,setup,H,skip])=>{const G=GAME,S=G.S,K=G.keys;G.me.way=GAITS[w];new Function('G','S','K',setup)(G,S,K);const y=S.pos.y,a=S.yaw;return{w:a,y,f:rec(n,i=>{K.KeyW=1;const t=G.me.stroll;if(t){t.next=1e9;const j=(i-skip-25)/85;if(j>=0&&Number.isInteger(j)&&H[j])stroll.go(G.me,H[j]);}})}}", [w, n, setup, seen, skip])
                    f = r["f"][skip:]; f = [[v - (f[0][i] if i in (0, 2) else r["y"] if i == 1 else 0) for i, v in enumerate(a)] for a in f]
                    res[w + "_" + kind] = {"name": name, "about": about, "group": "", "loop": loop, "yaw": round(r["w"], 4), "n": len(f), "w": len(f[0]), "gun": int(f[len(f) // 2][-1]), "f": base64.b64encode(array.array("h", [max(-32767, min(32767, round(v * (2000 if i % 7 < 3 else 32000)))) for a in f for i, v in enumerate(a)]).tobytes()).decode()}
                    d = ((f[-1][0] ** 2 + f[-1][2] ** 2) ** .5) / (len(f) - 1) * 30; print(w, kind, len(f), "m/s %.2f" % d, "gun", res[w + "_" + kind]["gun"], flush=True)
            b.close()
    finally: s.kill()
    json.dump(res, open(out + "/ways.json", "w"), separators=(",", ":")); print("errors", errs, os.path.getsize(out + "/ways.json") // 1000, "KB")
if __name__ == "__main__": main(*sys.argv[1:])
