#!/usr/bin/env python3
"""Close pictures of what the player can wear, taken at the mirror:  python3 dimfall/dev/closet.py LIST.json [OUT.jpg]
LIST is {"base": {...}, "views": ["head"], "turns": [-0.5, 2.6], "items": [[name, {slot: value}], ...], "cols": 6}.
Views: head, crown (from above), chin, chest, body, legs, feet. "bright": 1.15 is the game's own brightness. "set" in an item puts on a whole suit first, "blade" gives him a close weapon, "hang" as a view looks at his hips from the side. Anything not given is standard issue without a mask, hat, webbing or pack."""
import io, json, sys
from playwright.sync_api import sync_playwright
import run as R
CAM = {"head": [[0, 1.68, 1.0], [0, 1.64, 0], 30], "face": [[0, .12, .84], [0, .105, 0], 23, 1], "crown": [[0, 2.35, .62], [0, 1.68, 0], 30], "chin": [[0, 1.5, .85], [0, 1.6, 0], 26], "chest": [[0, 1.35, 1.35], [0, 1.28, 0], 36], "body": [[0, 1.2, 2.3], [0, .92, 0], 48], "hang": [[0, 1.15, 1.7], [0, 1.0, 0], 44], "legs": [[0, .6, 1.5], [0, .5, 0], 42], "feet": [[0, .5, .95], [0, .16, 0], 36]}
AT = "cam.rotation.set(wide ? -.1 : -.32, wide ? .3 : 0, 0, 'YXZ'); cam.fov = wide ? 52 : 66;"
def main(path, out="/tmp/dimfall/closet.jpg"):
    from PIL import Image, ImageDraw; import os
    d = json.load(open(path)); errors = []; pics = []; s = R.serve(R.GAME, 8125); size = d.get("size", [440, 440])
    def patched(r):
        t = open(R.GAME + "/main.js").read(); assert t.count(AT) == 1; r.fulfill(body=t.replace(AT, AT + " if (window.CX) { cam.position.set(.35 + CX[0][0], CX[0][1], -4.4 + CX[0][2]); cam.lookAt(.35 + CX[1][0], CX[1][1], -4.4 + CX[1][2]); cam.fov = CX[2]; if (CX[3]) { const h = me.head.getWorldPosition(V3()); cam.position.set(h.x + CX[0][0], h.y + CX[0][1], h.z + CX[0][2]); cam.lookAt(h.x + CX[1][0], h.y + CX[1][1], h.z + CX[1][2]); } }"), content_type="text/javascript")
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, size, errors); g.route("**/main.js", patched); g.goto("http://localhost:8125/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP)
            g.evaluate("""async()=>{const G=GAME;await G.go('home');G.HU&&(G.HU.rest=1e9);const st=document.createElement('style');st.textContent='body>*:not(canvas):not(script){visibility:hidden!important}';document.head.append(st);const e=document.getElementById('grain');e.value=0;e.dispatchEvent(new Event('input'));for(const [i,v] of [['vig',0],['gain',BRIGHT]]){const q=document.getElementById(i);q.value=v;q.dispatchEvent(new Event('input'))}fq(20);G.openPanel('wardrobe');fq(4);}""".replace("BRIGHT", str(d.get("bright", 1.9))))
            for n, c in d["items"]:
                for v in d.get("views", ["head"]):
                    for t in d.get("turns", [-.5]):
                        g.evaluate("""([c,cx,t])=>{const G=GAME;window.CX=cx;Object.assign(G.Own.look,ISSUE,{head:'bare',face:'bare',rig:'none',pack:'none',beard:'none'},c);for(const q in GSLOT)if(GSLOT[q]==='blade')delete Own.gear[q];if(c.blade)Own.gear[c.blade]=1;const bl=c.blade;delete G.Own.look.blade;void bl;if(c.set){WEARKIT.setLook(G.Own.look,c.set);const{set,blade,...r}=c;delete G.Own.look.set;Object.assign(G.Own.look,r)}G.dressMe();fq(2);window.MK=[G.S.mask,WEARKIT.onX(G.Own.look)];G.S.mask=WEARKIT.onX(G.Own.look);G.S.dress.turn=t;G.S.dress.held=99;for(const k in G.me.guns)G.me.guns[k].visible=false;fq(6,.05);G.S.fade=1;G.dry=false;G.frame(.01);G.dry=true;}""", [{**d.get("base", {}), **c}, CAM[v], t]); pics.append((n, g.screenshot()))
            mk = g.evaluate('window.MK'); b.close()
    finally: s.kill()
    c = d.get("cols", 6); w = d.get("tile", 250); sheet = Image.new("RGB", (c * w, -(-len(pics) // c) * w)); k = d.get("gain", 1.5)
    for i, (n, q) in enumerate(pics):
        im = Image.open(io.BytesIO(q)).convert("RGB").resize((w, w), Image.LANCZOS).point(lambda v: min(255, int(255 * (v / 255) ** .75 * k * .8))); ImageDraw.Draw(im).text((4, 4), n, fill="white"); sheet.paste(im, (i % c * w, i // c * w))
    os.makedirs(os.path.dirname(out), exist_ok=True); sheet.save(out, quality=88); print("mask in game, mask chosen", mk); print("pictures", out, "| errors", errors)
if __name__ == "__main__": main(*sys.argv[1:])
