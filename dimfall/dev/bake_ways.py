#!/usr/bin/env python3
"""Record the ways of walking, and what people do with their hands, for the movement studio:  python3 dimfall/dev/bake_ways.py OUT_DIR [outfits] [habits to redo, as mug+tin]
Each way (GAITS in manner.js) three times: the slow walk with his habits, the travel walk, and the slow walk with a rifle. Then everything in habits.js, and two plain moves.
Done once for each outfit, since his arms go round whatever he has on: ways_none.json, ways_recon.json, ways_junker.json."""
import array, base64, json, os, sys
from playwright.sync_api import sync_playwright
import run as R, bake_moves as B
KINDS = {"slow": (400, 45, 3, "open_({hol:1});S.brisk=0;"), "quick": (150, 45, 2, "open_({hol:1});S.brisk=1;"), "gun": (150, 45, 2, "open_({hol:0});S.brisk=0;")}
def pack(r, skip, **o):
    f = r["f"][skip:]; f = [[v - (f[0][i] if i in (0, 2) else r["y"] if i == 1 else 0) for i, v in enumerate(a)] for a in f]
    return {**o, "yaw": round(r["w"], 4), "n": len(f), "w": len(f[0]), "gun": int(f[len(f) // 2][-1]), "f": base64.b64encode(array.array("h", [max(-32767, min(32767, round(v * (2000 if i % 7 < 3 else 32000)))) for a in f for i, v in enumerate(a)]).tobytes()).decode()}
def main(out, fits="none,recon,junker", only=""):
    s = R.serve(R.GAME, 8133); errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8133/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); g.evaluate(B.SETUP)
            g.evaluate("async()=>{const G=GAME,s=G.sites.zrow;if(G.site!==s)G.cross(s);window.LONG_={l:40,x:27.7,y:0,z:-25,w:5.497787143782138};stand(27.7,-25,LONG_.w)}"); ways = g.evaluate("Object.values(GAITS).map(w=>[w.id,w.name,w.about,w.habits])"); habs = g.evaluate("Object.values(HABITS.K).map(k=>[k.id,k.name,k.about,k.d,k.walk||0,k.both||k.loop||0])")
            for fit in fits.split(","):
                res = {}; print(fit, g.evaluate("f=>{const G=GAME,L=G.Own.look;if(f!=='none')WEARKIT.setLook(L,f);Object.assign(L,{visor:'up',beard:'stubble',pack:'none',rig:'none'});G.dressMe();fq(2,.03);const h=girthOf(G.me);return [h.up,h.lo,girthAt(h,1,0,0),girthAt(h,0,.1,-1)].map(v=>+v.toFixed(3))}", fit), flush=True)
                if only: res.update(json.load(open(out + f"/ways_{fit}.json"))); ways = []
                for w, name, about, habits in ways:
                    for kind, (n, skip, loop, setup) in KINDS.items():
                        seen = list(dict.fromkeys(habits)); seen = (seen * 3)[:4] if kind == "slow" else []
                        r = g.evaluate("([w,n,setup,H,skip])=>{const G=GAME,S=G.S,K=G.keys;G.me.way=GAITS[w];new Function('G','S','K',setup)(G,S,K);const y=S.pos.y,a=S.yaw;return{w:a,y,f:rec(n,i=>{K.KeyW=1;const t=G.me.stroll;if(t){t.next=1e9;const j=(i-skip-25)/85;if(j>=0&&Number.isInteger(j)&&H[j])stroll.go(G.me,H[j]);}})}}", [w, n, setup, seen, skip])
                        res[w + "_" + kind] = pack(r, skip, name=name, about=about, group="", loop=loop)
                g.evaluate("GAME.me.way=GAITS.easy")
                for h, name, about, d, walk, both in habs:
                    if only and h not in only.split("+"): continue
                    skip = 60 if walk else 20; lead = 0 if walk or both else 8; n = skip + round(d * 30) + (16 if walk or both else 10)
                    r = g.evaluate("([h,n,skip,walk,lead])=>{const G=GAME,S=G.S,K=G.keys;open_({hol:1});S.brisk=0;G.MN.set(0);habitGo(G.me,null);const y=S.pos.y,a=S.yaw,o=rec(n,i=>{if(walk)K.KeyW=1;if(G.me.stroll)G.me.stroll.next=1e9;if(i===(lead?skip+lead:0))habitGo(G.me,h,lead?0:((-skip/30)%HABITS.K[h].d+HABITS.K[h].d)%HABITS.K[h].d);});habitGo(G.me,null);return{w:a,y,f:o}}", [h, n, skip, walk, lead])
                    res["hab_" + h] = pack(r, skip, name=name, about=about, group="Habits", loop=4 if walk or both else 1, lead=lead)
                for q in () if only else ("walk", "sneakfree", "runfree"): r = g.evaluate("(q)=>{const G=GAME,S=G.S,K=G.keys;G.me.way=null;open_({hol:1});S.brisk=0;if(q==='sneakfree')S.crouchOn=true;const y=S.pos.y,a=S.yaw;return{w:a,y,f:rec(160,i=>{K.KeyW=1;if(q==='runfree')K.ShiftLeft=1;if(q==='sneakfree')S.crouchOn=true;if(G.me.stroll)G.me.stroll.next=1e9;})}}", q); res["new_" + q] = pack(r, 50, name="", group="", loop=2)
                json.dump(res, open(out + f"/ways_{fit}.json", "w"), separators=(",", ":")); print(len(res), os.path.getsize(out + f"/ways_{fit}.json") // 1000, "KB", flush=True)
            b.close()
    finally: s.kill()
    print("errors", errs)
if __name__ == "__main__": main(*sys.argv[1:])
