#!/usr/bin/env python3
"""Rebuild landmask.js: where the ground has to stay level. Run it after adding or moving buildings, floors, cellars or water."""
import os
import run as R
SRV=R.serve(R.GAME)
import json,sys,base64
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); pg=b.new_page(viewport={"width":320,"height":200}); pg.on("pageerror",lambda e:print("ERR",e))
    pg.route("**/fonts.g*/**",lambda r:r.abort())
    pg.goto("http://localhost:8123/index.html"); pg.wait_for_function("window.GAME",timeout=120000); pg.evaluate("GAME.stop=true")
    r=pg.evaluate("""async()=>{const G=GAME;await G.go('zone');const W=LAND.W,H=LAND.H,m=new Uint8Array(W*H),put=(x0,z0,x1,z1,g=0)=>{for(let j=Math.max(0,Math.floor(z0-g-LAND.Z0));j<=Math.min(H-1,Math.ceil(z1+g-LAND.Z0));j++)for(let i=Math.max(0,Math.floor(x0-g-LAND.X0));i<=Math.min(W-1,Math.ceil(x1+g-LAND.X0));i++)m[j*W+i]=1};const why={};
    for(const k in G.sites){const s=G.sites[k];if(!s.off&&k!=='zout')continue;const [ox,oz]=s.off||[0,0];const R=s.rect;let n=[0,0,0,0];
      const box=(L,f)=>{for(let i=0;i<L.length;i+=6){const b=L.slice(i,i+6);const cx=(b[0]+b[3])/2,cz=(b[2]+b[5])/2;if(k!=='zout'&&R&&(cx<R[0]||cx>R[2]||cz<R[1]||cz>R[3]))continue;const w=b[3]-b[0],d=b[5]-b[2];if(w>400||d>400)continue;if(f(b,w,d)){put(b[0]+ox,b[2]+oz,b[3]+ox,b[5]+oz)}}};
      box(s.OCC,(b,w,d)=>b[4]>1.9&&b[1]>1.5&&w*d>=3&&Math.min(w,d)>.8&&(n[0]++,1));box(s.SOL,(b,w,d)=>Math.min(w,d)>2.4&&b[4]-b[1]>1.3&&(n[1]++,1));
      for(const f of s.floors)if((f[4]>.25||f[4]<-.05)&&f[2]-f[0]<200){n[2]++;put(f[0]+ox,f[1]+oz,f[2]+ox,f[3]+oz)}
      for(const q of s.surf||[])if(/water/.test(q[0])&&(q[3]-q[1])*(q[4]-q[2])>3){n[3]++;put(q[1]+ox,q[2]+oz,q[3]+ox,q[4]+oz)} why[k]=n.join()+' rect '+R}
    // pack
    const B=new Uint8Array(Math.ceil(W*H/8));for(let i=0;i<W*H;i++)if(m[i])B[i>>3]|=1<<(i&7);let s='';for(const c of B)s+=String.fromCharCode(c);return {why,on:m.reduce((a,b)=>a+b,0)/m.length,b64:btoa(s),W,H}}"""); b.close()
print(json.dumps(r['why'],indent=0),r['on'],len(r['b64']))
import zlib
raw=base64.b64decode(r['b64'])
# run lengths, as pairs in base 36
bits=[(raw[i>>3]>>(i&7))&1 for i in range(r['W']*r['H'])]; runs=[]; c=0; v=0
for x in bits:
    if x==v: c+=1
    else: runs.append(c); c=1; v=x
runs.append(c)
def b36(n):
    d='0123456789abcdefghijklmnopqrstuvwxyz'; s=''
    while True:
        s=d[n%36]+s; n//=36
        if not n: return s
t=' '.join(map(b36,runs)); print(len(t),'chars')
open(os.path.join(R.GAME,'landmask.js'),'w').write("// Where the ground has to stay level: under roofs, upper floors, cellars and water. Made by dev/landmask.py from the finished blocks. Run lengths, base 36\n'use strict';\nconst LANDMASK = '"+t+"';\n")
SRV.kill()
