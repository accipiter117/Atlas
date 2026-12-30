# Two minutes of listening to each side when nothing is wrong, then a fight with each. Prints what was said, how much they hurt, and what each sort of man did. Hills do not matter here, so frames are dry.
import sys, run as R
from playwright.sync_api import sync_playwright
s = R.serve(R.GAME, 8128); errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [320, 200], errors); g.goto("http://localhost:8128/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP)
        g.evaluate("""async()=>{const G=GAME;await G.go('home');await G.go('zone');window.heard=()=>{const l=[];let was='';return {l,take(){const t=document.getElementById('note').textContent;if(t!==was){was=t;if(/^[^"]{3,40}: "/.test(t))l.push(t)}}}}}""")
        for site, team in (("zgate", "warden"), ("zcourt", "raider"), ("zcamp", "crew"), ("zfall", "corp")):
            r = g.evaluate("""async([k,team])=>{const G=GAME,S=G.S;S.hp=1;S.dead=0;if(G.site!==G.sites[k])G.cross(G.sites[k]);const R=G.RD;R.stand();const H=heard();let talks=0,was=null;S.crouchOn=true;S.hol=true;
              const men=()=>R.all.filter(q=>q.team===team&&!q.dead&&!q.plan.gone);let alerts=0;
              for(let i=0;i<3000;i++){if(i%200===0){const m=men().filter(q=>q.mode==='calm').sort((a,b)=>(b.meet?1:0)-(a.meet?1:0));const q=m[(i/200|0)%Math.max(1,m.length)];if(q){S.pos.set(q.S.pos.x+7,q.S.pos.y,q.S.pos.z)}}S.hp=1;S.dead=0;S.reeds=1;for(const q of R.all)if(!q.dead){q.aware=0;q.heat=0;if(q.mode!=='calm'){q.mode='calm';alerts++}}G.dry=true;G.frame(.04);H.take();const t=R.talking&&R.talking();if(t&&t!==was){talks++;}was=t}
              return {talks,alerts,lines:H.l.length,some:H.l.slice(0,14)}}""", [site, team])
            print(f"\n== {team} at {site}, 2 min of listening: {r['talks']} conversations, {r['lines']} lines close enough to read"); print("\n".join("   " + x for x in r["some"]))
            r = g.evaluate("""async([k,team])=>{const G=GAME,S=G.S,R=G.RD,H=heard(),me=[];const hot=R.all.filter(q=>q.team===team&&!q.dead&&!q.plan.gone&&q.plan.act!=='sleep');const c=hot[0].S.pos.clone();S.crouchOn=false;S.hol=false;let best=null;for(const n of G.site.nodes){const d=Math.hypot(n[0]-c.x,n[2]-c.z);if(n[1]<.5&&d>12&&d<20&&(!best||Math.random()<.3))best=n}S.pos.set(best[0],groundAt(best[0],best[2],.6),best[2]);R.enrage(hot[0],null,60);let lost=0,t0=null,steel=0,away={},nades=0,first=0,calls=0;const p0=new Map(hot.map(q=>[q,q.S.pos.clone()]));let hp=1;S.hp=1;
              for(let i=0;i<1500;i++){S.pos.set(best[0],S.pos.y,best[2]);S.dead=0;S.hol=false;S.pain=0;S.limb=null;const h0=S.hp;G.dry=true;G.frame(.04);if(S.hp<h0){lost+=h0-S.hp;if(lost>=1&&!first)first=i*.04}S.hp=1;H.take();nades=Math.max(nades,G.NA?G.NA.live.filter(q=>q.foe).length:0);for(const q of hot)if(q.sw>0)steel++;if(i===700&&hot.length>3){const q=hot.find(q=>q.rl.how==='lead'&&!q.dead)||hot[1];R.die(q)}}
              return {men:hot.length,first,perSec:lost/60,steel,nades,moved:hot.map(q=>(q.rk||q.who)+(q.dead?' dead':' '+q.mode)+' '+p0.get(q).distanceTo(q.S.pos).toFixed(0)+'m>'+q.S.pos.distanceTo(S.pos).toFixed(0)+'m').join(', '),said:H.l.slice(0,26),nan:hot.some(q=>!isFinite(q.S.pos.x+q.S.pos.z+q.hp))}}""", [site, team])
            print(f"-- standing still in the open against {r['men']}: dead after {r['first']:.1f} s, {r['perSec']:.2f} lives a second, swings {r['steel']}, grenades in the air {r['nades']}, broken numbers {r['nan']}\n   {r['moved']}"); print("\n".join("   " + x for x in r["said"]))
            errs = [e for e in errors if "WebGL" not in e and "ERR_" not in e]; print("errors", errs[:3])
finally: s.kill()
