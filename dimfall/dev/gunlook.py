#!/usr/bin/env python3
"""A gun in his hands through a draw, an aim and a reload, in first person and from behind, by a lamp. Pictures to /tmp/dimfall/gunlook.png:  python3 dimfall/dev/gunlook.py gun,gun [third]"""
import io, os, sys, run as R, steel as T
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
PORT = 8160 + os.getpid() % 200; W, H = 480, 300
KIT = """k=>{const G=GAME,S=G.S;S.hol=false;S.holK=0;S.slots=[k];S.guns={[k]:{mag:gunOf(k).mag,spare:99}};G.wield?G.wield(k):0;S.cur=k;S.relT=0;S.aim=0;S.aimOn=false;run(40)}"""
FR = [("rest", ""), ("draw", "const g=GAME.gun;for(const v of g())if(v.st){v.st.up=.0}run(9,.016)"), ("aim", "run(40);S.aimOn=true;run(40)")] + [(f"load {q}", f"S.aimOn=false;S.aim=0;run(3);S.guns[S.cur].mag=1;S.shed=1;S.clearing=0;{{const r=gunOf(S.cur).reload;S.relT=r*(1-{q})+.0333;run(1,.0333)}}") for q in (.1, .2, .5, .64, .88)]
def main():
    os.makedirs("/tmp/dimfall", exist_ok=True); s = R.serve(R.GAME, PORT); errs = []; rows = []; third = "third" in sys.argv[2:]
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [W, H], errs); g.goto(f"http://localhost:{PORT}/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP); g.evaluate("async()=>{const G=GAME,S=G.S;G.dry=true;G.Own.sky.zone='dusk';await G.go('zone');const B=G.sites.zfall;if(G.site!==B)G.cross(B);S.mode='play';G.HU&&(G.HU.rest=1e9);G.SKY.wait=1e9;S.pos.set(0,0,40);S.eye=1.6;S.yaw=.9;window.run=(n,d)=>fq(n,d||.033)}")
            g.evaluate("run(5);(()=>{for(const g of GAME.RD.all)if(g.plan)g.plan.gone=1;const p=GAME.S.pos.clone(),o=run;window.run=(n,d)=>{for(let i=0;i<n;i++){const S=GAME.S;S.pos.copy(p);S.dead=0;S.hp=1;S.fade=1;S.hurt=0;Own.lamps.head=1;Own.lamp='head';GAME.Own.sky.zone=window.DAY||'dusk';S.torch=true;S.charge=1;S.vx=S.vz=0;o(1,d)}}})()")
            for k in sys.argv[1].split(","):
                g.evaluate(KIT, k); r = []
                for name, js in FR:
                    g.evaluate("([js,t])=>{const S=GAME.S;S.third=t;S.tp=t?1:0;new Function('S',js)(S)}", [js, third]); g.evaluate("t=>{document.querySelectorAll('body>*:not(canvas)').forEach(e=>{if(!e.querySelector('canvas'))e.style.visibility='hidden'});GAME.S.fade=1;GAME.dry=false;GAME.frame(.02);if(t){const c=GAME.cam,S=GAME.S,y=GAME.cam.rotation.clone(),f=c.getWorldDirection(new THREE.Vector3()).setY(0).normalize(),r=new THREE.Vector3(-f.z,0,f.x);S.fade=1;c.position.set(S.pos.x,S.pos.y+1.45,S.pos.z).addScaledVector(r,-1.5).addScaledVector(f,1);c.lookAt(S.pos.x+f.x*.25,S.pos.y+1.25,S.pos.z+f.z*.25);c.updateMatrixWorld(true)}GAME.draw&&GAME.draw()}", third); im = Image.open(io.BytesIO(g.screenshot())).convert("RGB"); g.evaluate("GAME.dry=true"); r.append((f"{k} {name}", im))
                rows.append(r)
            b.close()
    finally: s.kill()
    S = Image.new("RGB", (W * 4, H * 2 * len(rows))); d = ImageDraw.Draw(S)
    for j, r in enumerate(rows):
        for i, (t, im) in enumerate(r): S.paste(im.point(lambda v: min(255, int(v * 1.5))), (i % 4 * W, (j * 2 + i // 4) * H)); d.text((i % 4 * W + 6, (j * 2 + i // 4) * H + 4), t, fill=(255, 255, 255))
    S.save("/tmp/dimfall/gunlook.png"); print("errors", errs[:5])
if __name__ == "__main__": main()
