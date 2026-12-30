#!/usr/bin/env python3
"""The guns: how each looks in your hands, aimed, firing and hot. Pictures to /tmp/dimfall/iron_*.png:  python3 dimfall/dev/irons.py [gun,gun]"""
import io, os, sys, run as R, steel as T
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
PORT = 8160 + os.getpid() % 200
KIT = """k=>{const G=GAME,S=G.S;S.hol=false;S.third=false;S.tp=0;S.holK=0;S.slots=[k];S.guns={[k]:{mag:gunOf(k).mag,spare:99}};S.cur=k;G.wield?G.wield(k):0;S.relT=0;S.aim=0;S.aimOn=false;run(30)}"""
def lift(im):
    g = sorted(im.convert("L").getdata()); k = min(9, max(1.2, 150 / max(8, g[int(len(g) * .97)]))); return im.point(lambda v: min(255, int(v * k)))
def main():
    os.makedirs("/tmp/dimfall", exist_ok=True); s = R.serve(R.GAME, PORT); errs = []; rows = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [480, 270], errs)
            T.boot(g, PORT); g.evaluate("run(5);(()=>{const p=GAME.S.pos.clone(),o=run;window.run=(n,d)=>{for(let i=0;i<n;i++){const S=GAME.S;S.pos.copy(p);S.dead=0;S.fade=0;Own.lamps.head=1;Own.lamp='head';S.torch=true;S.charge=1;S.vx=S.vz=0;o(1,d)}}})()")
            ks = sys.argv[1].split(",") if len(sys.argv) > 1 else g.evaluate("Object.keys(GUNS)")
            def shot(): g.evaluate("document.querySelectorAll('body>*:not(canvas)').forEach(e=>{if(!e.querySelector('canvas'))e.style.visibility='hidden'});GAME.dry=false;GAME.frame(.001);GAME.draw&&GAME.draw()"); im = Image.open(io.BytesIO(g.screenshot())).convert("RGB"); g.evaluate("GAME.dry=true"); return im
            for k in ks:
                g.evaluate(KIT, k); r = [shot()]
                g.evaluate("GAME.S.aimOn=true;run(40)"); r.append(shot()); g.evaluate("GAME.S.aimOn=false;run(20)")
                r += [None, None]; g.evaluate("(()=>{const S=GAME.S,w=S.guns[S.cur],n=Math.max(1,Math.min(w.mag-1,20));for(let i=0;i<n;i++){w.mag--;run(1,GUNS[S.cur].cool)}w.mag=Math.max(0,w.mag);run(1,.03)})()"); r[2] = shot()
                g.evaluate("GAME.S.third=true;GAME.S.tp=1;run(30)"); r[3] = shot(); g.evaluate("GAME.S.third=false;GAME.S.tp=0;run(5)"); rows.append((k, r)); print(k, g.evaluate("GAME.S.guns[GAME.S.cur].mag"))
            b.close()
    finally: s.kill()
    w, h = 480, 270; sheet = Image.new("RGB", (w * 4, h * len(rows))); d = ImageDraw.Draw(sheet)
    for j, (k, r) in enumerate(rows):
        for i, im in enumerate(r): sheet.paste(lift(im), (i * w, j * h))
        d.text((6, j * h + 4), k, fill=(255, 255, 255))
    sheet.save("/tmp/dimfall/iron.png"); print("errors", errs[:5])
if __name__ == "__main__": main()
