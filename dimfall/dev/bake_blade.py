#!/usr/bin/env python3
"""Record how he carries a close weapon, and how he folds his arms, for the movement studio:  python3 dimfall/dev/bake_blade.py OUT_DIR [outfit,outfit] [GAME_DIR] [prefix]
Once for each outfit, since his arms go round whatever he has on: blade_OUTFIT.json. GAME_DIR is another copy of the game, for the version before (prefix 'was_').
Also writes blades.json (the three weapons) and their paints, in tex/ and blademats.json."""
import base64, json, os, sys
from playwright.sync_api import sync_playwright
import run as R, bake_moves as B, bake_ways as W
KIT = {"seam": "One hand", "yard": "Two hands", "press": "Fist"}
MOVES = {  # name, frames, skipped, loop, before, each frame
 "stand": ("Standing", 190, 90, 1, "", ""), "walk": ("Walking", 190, 70, 2, "", "K.KeyW=1;"), "brisk": ("Walking briskly", 170, 70, 2, "S.brisk=1;", "K.KeyW=1;"), "run": ("Running", 130, 60, 2, "", "K.KeyW=1;K.ShiftLeft=1;"), "sneak": ("Sneaking", 190, 80, 2, "S.crouchOn=true;", "K.KeyW=1;S.crouchOn=true;"),
 "strike": ("Strike, then lower it", 130, 60, 1, "", "if(i===66){G.SB.press();}if(i===67)G.SB.release();"), "guard": ("Guard, then lower it", 130, 60, 1, "", "if(i===66)G.SB.guard(1);if(i===92)S.steel.guard=0;"), "off": ("Set off, run, stop", 190, 60, 1, "", "K.KeyW=i>70&&i<150?1:0;K.ShiftLeft=i>100&&i<140?1:0;")}
SETUP = """()=>{const G=GAME,S=G.S;window.recB=(n,tick)=>{const inv=new THREE.Matrix4(),q=new THREE.Quaternion(),p=V3(),s=V3(),A=rec(n,i=>{tick(i);});return A;};
 const g0=G.me.gun; window.recSteel=(k,n,tick)=>{const out=[],inv=new THREE.Matrix4(),q=new THREE.Quaternion(),p=V3(),s=V3(),root=G.SB.model(k);for(let i=0;i<n;i++){const a=rec(1,()=>{S.stam=1;tick(i)})[0];for(const t in KEEP_)G.keys[t]=0;G.me.root.updateMatrixWorld(true);root.updateMatrixWorld(true);inv.copy(G.me.root.matrixWorld).invert().multiply(root.matrixWorld).decompose(p,q,s);a.splice(a.length-8,8,p.x,p.y,p.z,q.x,q.y,q.z,q.w,1);out.push(a)}return out};window.KEEP_={};
 window.suit=k=>{Object.assign(G.Own.look,ISSUE);if(k!=='none')WEARKIT.setLook(G.Own.look,k);Object.assign(G.Own.look,{beard:'stubble',pack:'none',rig:'none'});if(k==='none')Object.assign(G.Own.look,{head:'bare',face:'bare',cut:'combat',coat:'ribk',legs:'matt',boots:'c_black',hands:'knuck'});G.dressMe();fq(2,.03)};window.kit=k=>{for(const q in GSLOT)if(GSLOT[q]==='blade')delete Own.gear[q];if(k)Own.gear[k]=1}}"""
def main(out, fits="none,recon,junker,anchorite,vigil", game=None, pre=""):
    os.makedirs(out + "/tex", exist_ok=True); s = R.serve(game or R.GAME, 8134); errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8134/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); g.evaluate(B.SETUP); g.evaluate(SETUP)
            g.evaluate("async()=>{const G=GAME,s=G.sites.zrow;if(G.site!==s)G.cross(s);window.LONG_={l:40,x:27.7,y:0,z:-25,w:5.497787143782138};stand(27.7,-25,LONG_.w);G.me.way=GAITS.easy}")
            if not pre:
                P = {}; M = {}
                for k in KIT:
                    d = g.evaluate("k=>{const m=GAME.SB.model(k),v=m.visible;m.visible=true;const o=(" + B_GUN.replace("G.me.guns[G.S.cur] || G.me.gun", "m").replace("G.ready(G.S.cur);", "") + ")();m.visible=v;return o}", k)
                    P[k] = [{**q, "mat": q["mat"].replace("gun", k)} for q in d["out"]]
                    for n, m in d["mats"].items(): n = n.replace("gun", k); open(f"{out}/tex/{n}.png", "wb").write(base64.b64decode(m.pop("png").split(",")[1])); M[n] = m
                    print(k, sum(q["tri"] for q in P[k]), "triangles", flush=True)
                json.dump(P, open(out + "/blades.json", "w"), separators=(",", ":")); json.dump(M, open(out + "/blademats.json", "w"), separators=(",", ":"))
            for fit in fits.split(","):
                res = {}; print(fit, g.evaluate("f=>{suit(f);return typeof foldOf==='function'?(q=>q&&[q.g.map(v=>+v.toFixed(3)),+q.c.toFixed(2)])(foldOf(GAME.me)):0}", fit), flush=True)
                for k in KIT:
                    for m, (name, n, skip, loop, setup, tick) in MOVES.items():
                        r = g.evaluate("([k,n,setup,tick])=>{const G=GAME,S=G.S,K=G.keys;kit(k);open_({hol:1});S.brisk=0;G.MN.set(0);G.SB.away(1);G.SB.draw();const pre=new Function('G','S','K',setup),t=new Function('i','G','S','K',tick);pre(G,S,K);const y=S.pos.y,a=S.yaw,f=recSteel(k,n,i=>{for(const q in K)K[q]=0;if(G.me.stroll)G.me.stroll.next=1e9;t(i,G,S,K)});if(!S.steel)f.lost=1;const e=S.steel?S.steel.ez:-1;keysOff();G.SB.away(1);return{w:a,y,f,e}}", [k, n, setup, tick])
                        if r["e"] == -1: print("LOST", k, m)
                        res[f"{k}_{m}"] = W.pack(r, skip, name=name, group="", loop=loop, piece=k)
                r = g.evaluate("()=>{const G=GAME,S=G.S;kit(null);open_({hol:1});G.MN.set(0);const y=S.pos.y,a=S.yaw;const f=rec(230,i=>{if(i<70)G.MN.set(0);if(i===70)G.MN.set(5);if(i===190)G.MN.set(0)});return{w:a,y,f}}"); res["_fold"] = W.pack(r, 50, name="Arms folded", group="", loop=1)
                json.dump(res, open(f"{out}/{pre}blade_{fit}.json", "w"), separators=(",", ":")); print(len(res), os.path.getsize(f"{out}/{pre}blade_{fit}.json") // 1000, "KB", flush=True)
            b.close()
    finally: s.kill()
    print("errors", errs[:5])
from bake_sets import GUN as B_GUN
if __name__ == "__main__": main(*sys.argv[1:])
