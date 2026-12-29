"""Walk across every join in the open map, every 4 m, both ways, and list where you are stopped. Run it after moving or adding a block.
The Cutter Yard and Gate Nine join should say 0: that is the wall."""
import run as R
root = R.GAME; port = 8131
from playwright.sync_api import sync_playwright
e=[];s=R.serve(root,port)
with sync_playwright() as p:
    b=p.chromium.launch(args=R.ARGS); g=R.page(b,[320,180],e); g.goto(f"http://localhost:{port}/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled",timeout=100000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP); g.evaluate("async()=>{await GAME.go('home');await GAME.go('zone');fq(20);GAME.S.tp=false}")
    out=g.evaluate("""()=>{const G=GAME,S=G.S,B=G.sites.zone.blocks,res=[];const run=(a,b,ax,sg)=>{const r=a.rect,q=b.rect,dx=a.off[0]-b.off[0],dz=a.off[1]-b.off[1];const lo=ax?Math.max(r[0]+a.off[0],q[0]+b.off[0]):Math.max(r[1]+a.off[1],q[1]+b.off[1]),hi=ax?Math.min(r[2]+a.off[0],q[2]+b.off[0]):Math.min(r[3]+a.off[1],q[3]+b.off[1]);let ok=0,n=0,solid=0;const bad=[];
      for(let t=lo+3;t<hi-2;t+=4){let x,z;if(ax){x=t-a.off[0];z=sg>0?r[3]-3:r[1]+3}else{z=t-a.off[1];x=sg>0?r[2]-3:r[0]+3}
        S.mode='play';if(G.site!==a)G.cross(a);S.dead=0;S.hp=100;S.lockT=0;S.pos.set(x,groundAt(x,z,.6),z);G.SKY.wait=1e9;for(const o of G.RD.all)o.root.visible=false;if(blocked&&blocked(x,z,S.pos.y,1.7,.3)){solid++;continue}
        n++;G.look2(ax?(sg>0?Math.PI:0):(sg>0?-Math.PI/2:Math.PI/2),0);G.keys.KeyW=1;for(let i=0;i<26&&G.site===a;i++){S.hp=100;fq(5,1/30)}G.keys.KeyW=0;if(G.site===b)ok++;else bad.push([G.site.name,+S.pos.x.toFixed(1),+S.pos.z.toFixed(1)])}
      res.push([a.name+' to '+b.name,ok+' of '+n,'solid '+solid,JSON.stringify(bad)])};
    for(const a of B)for(const b of B){if(a===b)continue;const R=(o)=>[o.rect[0]+o.off[0],o.rect[1]+o.off[1],o.rect[2]+o.off[0],o.rect[3]+o.off[1]],p=R(a),q=R(b),ox=Math.min(p[2],q[2])-Math.max(p[0],q[0]),oz=Math.min(p[3],q[3])-Math.max(p[1],q[1]);if(ox>30&&Math.abs(q[1]-p[3])<16)run(a,b,1,1);if(ox>30&&Math.abs(p[1]-q[3])<16)run(a,b,1,-1);if(oz>30&&Math.abs(q[0]-p[2])<16)run(a,b,0,1);if(oz>30&&Math.abs(p[0]-q[2])<16)run(a,b,0,-1)}return res}""")
    for r in out: print(*r)
    b.close()
s.kill(); print(e[:3])
