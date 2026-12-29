#!/usr/bin/env python3
"""Logic time, draw calls and triangles in five areas. Compare two folders:  python3 dimfall/dev/speed.py dimfall /tmp/old_copy
The headless browser draws in software, so read 'logic' and 'calls', not whole frame times. It throws odd slow frames of its own."""
import sys, subprocess, time
from playwright.sync_api import sync_playwright
sp=[('zcourt',0,40,0),('zfly',0,30,0),('zcamp',0,40,.5),('zrow',0,40,0),('zgate',0,60,0)]
for n,d in enumerate(sys.argv[1:]):
    port=8171+n; s=subprocess.Popen(["python3","-m","http.server",str(port),"--directory",d],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    with sync_playwright() as p:
        b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); pg=b.new_page(viewport={"width":1280,"height":720}); pg.on("pageerror",lambda e:print("ERR",str(e)[:300]))
        pg.route("**/fonts.g*/**",lambda r:r.abort())
        pg.goto(f"http://localhost:{port}/index.html"); pg.wait_for_function("window.GAME",timeout=120000); pg.evaluate("GAME.stop=true")
        pg.evaluate("async()=>{const G=GAME,S=G.S;G.dry=true;await G.go('zone');S.mode='play';let R=null;const o=THREE.WebGLRenderer;window.fr=(n,dry)=>{G.dry=dry;const t=performance.now();for(let i=0;i<n;i++){S.hp=1;S.dead=0;G.frame(.02)}if(!dry){const c=document.querySelector('canvas'),g=c.getContext('webgl2')||c.getContext('webgl');g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))}G.dry=true;return (performance.now()-t)/n};const c=document.querySelector('canvas'),g=c.getContext('webgl2')||c.getContext('webgl');window.N={c:0,t:0};for(const k of ['drawElements','drawArrays']){const f=g[k].bind(g);g[k]=(m,a,b,...r)=>{N.c++;N.t+=(k==='drawElements'?a:b)/3;return f(m,a,b,...r)}}}")
        print(d,'objects',pg.evaluate("()=>{let r=GAME.S&&GAME.scene;if(!r){for(const k in GAME.sites){const q=GAME.sites[k].root;if(q){r=q;while(r.parent)r=r.parent;break}}}let n=0,v=0;const w=(o,a)=>{n++;a=a&&o.visible;if(a)v++;o.children.forEach(c=>w(c,a))};w(r,true);return n+' of which shown '+v}"))
        for (k,x,z,yaw) in sp:
            print('  ',k,pg.evaluate(f"()=>{{const G=GAME,S=G.S,s=G.sites['{k}'];if(!s||!s.off)return 'none';if(G.site!==s)G.cross(s);S.pos.set({x},0,{z});G.look=[{yaw},0];S.yaw={yaw};fr(20,true);const cpu=fr(100,true);fr(1,false);N.c=N.t=0;const real=fr(3,false);return 'logic '+cpu.toFixed(1)+' ms, whole '+real.toFixed(0)+' ms, calls '+(N.c/3|0)+', tris '+(N.t/3000|0)+'k'}}"))
        b.close()
    s.kill()
