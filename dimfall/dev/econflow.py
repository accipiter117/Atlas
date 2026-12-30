#!/usr/bin/env python3
"""Works the economy: a trip, bodies, a stall that runs out of money, the bench, batteries, the meter. Pictures to /tmp/dimfall/:  python3 dimfall/dev/econflow.py"""
import os, run as R
from playwright.sync_api import sync_playwright
A = """async()=>{const G=GAME,S=G.S,o={};G.stop=true;G.dry=true;const fq=(n,dt=.033)=>{for(let i=0;i<n;i++){S.hp=1;G.frame(dt)}};
 Own.money=0;Own.hands[1]=null;o.hands=Own.hands.map(h=>h&&nameOf(h)+' '+readGun(h).m+'+'+readGun(h).s);await G.go('zone');o.start={guns:S.slots.map(k=>[k,S.guns[k].mag,S.guns[k].spare]),aid:S.aid,filters:S.filters,glows:S.glows,charge:S.charge};
 G.cross(G.sites.zcourt);const RD=G.RD,L=RD.all.filter(g=>!g.dead&&!(g.plan&&g.plan.gone)).slice(0,6);o.found=[];
 for(const g of L){S.pos.copy(g.S.pos).add(new THREE.Vector3(.7,0,0));RD.die?RD.die(g):0;g.hp=0;g.dead=true;g.S.fall=1;const a=G.action&&G.action();if(a&&/search|take the/.test(a[0])){a[1]();o.found.push(document.getElementById('note')?document.getElementById('note').textContent:'')}}
 o.after={guns:S.slots.map(k=>[k,S.guns[k].mag,S.guns[k].spare]),bag:S.bag.slice(),scrap:S.scrap,mats:S.mats};return o}"""
def main():
    os.makedirs("/tmp/dimfall", exist_ok=True); s = R.serve(R.GAME, 8142); errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [1180, 664], errs); g.goto("http://localhost:8142/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); print(g.evaluate(A))
            print("stall", g.evaluate("""()=>{const S=GAME.S;GAME.cross(GAME.sites.zfly);S.bag=['Gold watch','Gold watch','Cold wallet','Memory brick','Servo hand','Power cell','Smart glasses','Handheld game','Batteries'];TILL.who='1';document.getElementById('panel').hidden=false;const o=[['till',tillLeft('1')]];for(const n of S.bag.slice(0,8)){const v=priceFor('1',n);o.push([n,v,saleText('1',v)]);sellTo('1',S,n,v)}o.push(['money',Own.money,'slate',slate('1')]);pay(30);o.push(['after buying at 30',Own.money,slate('1')]);document.getElementById('panel').hidden=true;o.push(['away from the stall can pay 5000',canPay(5000)]);return o}"""))
            print("light", g.evaluate("""()=>{const S=GAME.S,o=[];Own.lamps={head:1};Own.lamp='head';S.torch=true;S.charge=1;S.bag=['Batteries'];let t=0;while(S.torch&&t<4000){drainLight(S,1,m=>o.push([t,m]));t++}return o}"""))
            g.evaluate("()=>{GAME.dry=false;GAME.S.mode='play';Own.money=310;Own.wear[GAME.S.cur]=.42;GAME.S.bag=['Gold watch','Gold watch','Cold wallet','Rifle rounds','Smart glasses','Kettle'];}")
            for k, tab in (("trade", "Sell"), ("trade:guns", "Rounds and repairs"), ("trade", "Buy")):
                g.evaluate(f"GAME.openPanel('{k}')"); g.wait_for_timeout(300)
                for q in g.query_selector_all("#panN button"):
                    if q.inner_text() == tab: q.click(); break
                g.wait_for_timeout(500); g.evaluate("GAME.draw()"); g.screenshot(path=f"/tmp/dimfall/econ_{k.replace(':','_')}_{tab.split()[0]}.png")
            print("home", g.evaluate("""async()=>{const G=GAME,S=G.S;document.getElementById('panel').hidden=true;S.mode='play';const o=[];for(let i=0;i<5;i++){o.push([homePower(true,S).trim(),Own.meter,Own.charge])}G.dry=true;await G.go('home');Object.assign(Own.mats,{wire:9,chem:9,tape:9,cloth:9});Own.scrap=30;Own.stash=['Batteries','Copper coil','Solid-state cell','Solid-state cell','Copper coil','Copper coil','Copper coil','Magnet stack','Magnet stack','Magnet stack','Circuit board','Cracked slab phone'];return o}"""))
            g.evaluate("GAME.dry=false;GAME.openPanel('bench')"); g.wait_for_timeout(300)
            for q in g.query_selector_all("#panN button"):
                if q.inner_text() == "Tech": q.click(); break
            g.wait_for_timeout(700); g.screenshot(path="/tmp/dimfall/econ_tech_dark.png"); g.evaluate("Own.meter=3;GAME.openPanel('bench')"); g.wait_for_timeout(700); g.screenshot(path="/tmp/dimfall/econ_tech.png")
            print("made", g.evaluate("""()=>{const rows=[];const r=(...a)=>rows.push(a);r.head=()=>{};techRows(r,null);const out=[];for(const n of ['Coil gun','Lock reader','Arc jar']){const q=rows.find(a=>a[0]===n)||rows.find(a=>a[0].startsWith(n));if(q&&!q[4]){q[3]();out.push(n)}else out.push(n+' no')}return [out,Own.stash.map(nameOf),Own.sup.arcs,Own.scrap]}"""))
            print("errors", errs[:5]); b.close()
    finally: s.kill()
if __name__ == "__main__": main()
