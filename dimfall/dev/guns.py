#!/usr/bin/env python3
"""Shots needed to put a man down, by gun and by who he is, chest hits from the front:  python3 dimfall/dev/guns.py
open: he knows you are there. unseen: he does not, and you keep firing at the gun's own pace."""
import run as R
from playwright.sync_api import sync_playwright
JS = """async()=>{const G=GAME,S=G.S,out=[];G.dry=true;await G.go('zone');const all=[];for(const b of ['zcamp','zrow','zgate','zarc','zcourt']){G.cross(G.sites[b]);const seen=new Set(all.map(a=>a[0]));for(const g of G.RD.all)if(!g.plan.gone&&g.rl&&!g.plan.boss&&!g.plan.bounty&&['Picker','Yardman','Warden','Rifleman','Bulwark'].includes(g.rl.n)&&!seen.has(g.rl.n)&&g.wears.plates){all.push([g.rl.n,g,b]);seen.add(g.rl.n)}}
 const guns=['pistol','machpist','revolver','smg','flech','rifle','kalash','saw','marks','chassis','shotgun','drum','legion'];
 for(const [n,g,b] of all){const row=[],w={...g.wears.plates};if(!w.a_chest)w.a_chest=Object.values(w)[0]||'junker';g.wears={...g.wears,plates:w};const hp=g.rl.hp;
  for(const k of guns){const Z=GUNS[k],r=[];for(const how of ['old','open','unseen']){let h=hp,c=0,t=S.t0||100;const was=S.t;S.t=t;g.broke_=null;g.snuck=-99;g.mode=how==='unseen'?'calm':'fight';g.tgt=null;g.sees=how!=='unseen';g.S.fall=0;g.down_=0;const f=new THREE.Vector3(Math.sin(g.S.yaw),0,Math.cos(g.S.yaw)),p=g.S.pos.clone().setY(g.S.pos.y+1.35);
   while(h>0&&c<60){for(let q=0;q<(Z.pellets||1)&&h>0;q++){const calm=g.mode==='calm',v=how==='old'?Z.dmg:G.GP.worth(g,p,f,Z.dmg,null,false,k,false);h-=v*(calm?1.7:1);g.mode='fight';g.sees=true}c++;S.t+=Z.cool}S.t=was;r.push(c)}row.push(k+' '+r.join('/'))}out.push(n+' '+hp+' '+w.a_chest+': '+row.join('  '))}
 return out.join('\\n')}"""
s = R.serve(R.GAME, 8131); e = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [200, 120], e); g.goto("http://localhost:8131/index.html"); g.wait_for_function("window.GAME", timeout=90000); g.evaluate("GAME.stop=true"); print("shots to drop him: before / in a fight / unseen"); print(g.evaluate(JS)); print("errors", e); b.close()
finally: s.kill()
