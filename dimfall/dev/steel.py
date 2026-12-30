#!/usr/bin/env python3
"""Close weapons: how each is held, and what happens in a fight. Pictures to /tmp/dimfall/steel_*.png:  python3 dimfall/dev/steel.py [look|fight] [weapon,weapon]"""
import os, sys, run as R
from PIL import Image
import io
PORT = 8160 + os.getpid() % 200
from playwright.sync_api import sync_playwright
def boot(g, port):
    g.goto(f"http://localhost:{port}/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP)
    print(g.evaluate("""async()=>{const G=GAME,S=G.S;G.dry=true;Own.hands[1]=null;await G.go('zone');G.cross(G.sites.zcamp);{const l=G.RD.all.filter(g=>!g.plan.gone&&g.S.pos.y<.5&&!g.plan.act);let b=null,m=0;for(const g of l){let d=9;for(let i=0;i<12;i++){const a=i*.5236;d=Math.min(d,ray(g.S.pos.x,1.2,g.S.pos.z,Math.sin(a),0,Math.cos(a),9,W.SOL))}if(d>m){m=d;b=g}}S.pos.copy(b.S.pos)}const st=document.createElement('style');st.textContent='#note,#a,#r,#v,#task,.hud,#en{display:none!important}';document.head.append(st);S.torch=false;window.back=()=>{for(const g of GAME.RD.all)if(g.wasGone===0)g.plan.gone=0};window.kit=k=>{for(const q in GSLOT)if(GSLOT[q]==='blade')delete Own.gear[q];Own.gear[k]=1};window.run=(n,d)=>{for(let i=0;i<n;i++){S.hp=1;S.pain=0;G.dry=true;G.frame(d||.033)}};for(const g of G.RD.all){g.wasGone=g.plan.gone||0;g.plan.gone=1}run(20);return [S.mode,S.safe,S.steel]}"""))
def look(g, ks, third):
    rows = []
    for k in ks:
        g.evaluate(f"kit('{k}');GAME.S.third={str(third).lower()};GAME.S.stam=1;GAME.S.charge=1;GAME.SB.draw();run(30)"); g.evaluate("GAME.SB.power();run(40)"); ims = []
        def shot(): g.evaluate("document.querySelectorAll('body>*:not(canvas)').forEach(e=>{if(!e.querySelector('canvas'))e.style.visibility='hidden'});GAME.dry=false;GAME.frame(.001);GAME.draw&&GAME.draw()"); ims.append(Image.open(io.BytesIO(g.screenshot())).convert("RGB"))
        shot(); g.evaluate("GAME.SB.press();run(28)"); shot(); g.evaluate("GAME.SB.release();run(3,.033)"); g.evaluate("(()=>{const s=GAME.S;let n=0;while(s.steel.sw&&s.steel.sw.t<.43&&n++<60)run(1,.016)})()"); shot(); g.evaluate("run(60);GAME.S.stam=1;GAME.SB.press();run(2);GAME.SB.release();(()=>{const s=GAME.S;let n=0;while(s.steel.sw&&s.steel.sw.t<.4&&n++<60)run(1,.016)})()"); shot(); g.evaluate("run(50);GAME.SB.guard(1);run(14)"); shot(); g.evaluate("GAME.SB.guard(0);run(20);GAME.SB.away();run(20)"); rows.append(ims)
    w, h = rows[0][0].size; sheet = Image.new("RGB", (w * 5, h * len(rows)))
    for j, r in enumerate(rows):
        for i, im in enumerate(r): sheet.paste(im.point(lambda v: min(255, int(v * 1.7))), (i * w, j * h))
    f = f"/tmp/dimfall/steel_{'out' if third else 'eyes'}.png"; sheet.save(f); print(f)
def fight(g):
    print("who fights with his hands", g.evaluate("""()=>{const o={};for(const k in GAME.sites){if(!/^z/.test(k)||k==="zout")continue;try{GAME.cross(GAME.sites[k])}catch(e){continue}const l=GAME.RD.all.filter(g=>!g.dead&&!(g.plan&&g.plan.gone)&&g.rk);if(l.length)o[k]=[l.filter(g=>g.rl.bare).length,l.length]}return o}"""))
    if len(sys.argv) < 3: print("blows to drop a man"); print(g.evaluate("""()=>{const G=GAME,S=G.S,out=[];try{G.cross(G.sites.zcamp)}catch(e){}back();const f=()=>G.cam.getWorldDirection(new THREE.Vector3()),all=G.RD.all,L=all.filter(g=>!g.dead&&!g.plan.gone&&!g.plan.act&&!g.plan.boss);for(const q of all)q.plan.gone=1;
      for(const [k,on] of [['seam',0],['seam',1],['breach',0],['breach',1],['baton',1]])for(const heavy of [0,1]){const g=L.pop();if(!g)break;g.plan.gone=0;const rl=g.rl;g.rl={...rl,parry:0};const put=()=>{if(g.dead||g.down_)return;const v=f(),n=Math.hypot(v.x,v.z);g.S.pos.set(S.pos.x+v.x/n*1.4,S.pos.y,S.pos.z+v.z/n*1.4);g.mode='fight';g.last=S.pos.clone();g.lost=0;g.cool=9;S.stam=1};kit(k);S.charge=1;G.SB.draw();run(18);if(on){G.SB.power();run(26)}const hp0=g.hp;let n=0;while(!g.dead&&!g.down_&&n<9){G.SB.press();for(let i=0;i<(heavy?30:2);i++){put();run(1)}G.SB.release();for(let i=0;i<40&&S.steel&&S.steel.sw;i++){put();run(1)}n++}out.push(`${k} ${on?'on':'off'} ${heavy?'heavy':'light'}: ${n} on a ${g.rl.n} of ${hp0}${g.dead?'':g.down_?' (crawling)':' STILL UP'}`);G.SB.away();run(6);g.plan.gone=1;g.rl=rl}return out.join('\\n')}"""))
    print("he swings at you, eleven seconds each"); print(g.evaluate("""()=>{let T=[],i_=0;const G=GAME,S=G.S,out=[],m0=G.SB.meet;back();const g=G.RD.all.find(q=>q.rl.bare&&!q.dead&&!q.down_&&!q.rl.quick&&!q.plan.gone);for(const o of G.RD.all)if(o!==g)o.plan.gone=1;for(const how of ['open','guard','neat']){kit('seam');G.SB.draw();run(18);let n=0,got=0,big=0;g.hp=900;g.reel=0;g.sw=0;const v=G.cam.getWorldDirection(new THREE.Vector3());g.S.pos.set(S.pos.x+v.x*2.5,S.pos.y,S.pos.z+v.z*2.5);G.SB.meet=(q,h)=>{const k=m0(q,h);if(q!==g)return 0;T.push(i_);n++;big+=h?1:0;got+=k;return k};T=[];for(let i=0;i<330;i++){i_=i;g.mode='fight';g.last=S.pos.clone();g.lost=0;S.stam=1;G.face(g.S.pos);if(S.steel&&how!=='open'){S.steel.guard=1;S.steel.gt=how==='neat'?S.t:-9}run(1)}out.push(`${how}: ${n} blows landed (${big} heavy), got through ${got.toFixed(2)} at ${T.slice(0,8)}`);G.SB.away();run(5)}G.SB.meet=m0;return g.rl.n+' '+out.join('; ')}"""))
def main():
    what = sys.argv[1] if len(sys.argv) > 1 else "look"; ks = sys.argv[2].split(",") if len(sys.argv) > 2 else ["seam", "breach", "baton"]; os.makedirs("/tmp/dimfall", exist_ok=True); s = R.serve(R.GAME, PORT); errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [420, 260], errs); boot(g, PORT)
            if what == "look": look(g, ks, False)
            if what == "out": look(g, ks, True)
            if what == "fight": fight(g)
            print("errors", errs[:5]); b.close()
    finally: s.kill()
if __name__ == "__main__": main()
