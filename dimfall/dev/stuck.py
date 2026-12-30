# Loads a save with you pinned in the edge wall and one from beyond it, in every area, and checks that you can walk away with everything you had. Then presses the button in the pause menu.
import run as R
from playwright.sync_api import sync_playwright
s = R.serve(R.GAME, 8126); errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [640, 400], errors); g.goto("http://localhost:8126/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true")
        print(g.evaluate("""async()=>{const G=GAME,S=G.S,out=[];G.dry=true;await G.go('zone');S.bag.push('Dog tags');let bad=0,n=0;
          const go=()=>{const a=S.pos.clone();let far=0;for(const y of [0,1.57,3.14,-1.57]){S.pos.copy(a);S.vx=S.vz=0;G.look=[y,0];G.keys.KeyW=1;for(let i=0;i<25;i++){S.hp=1;G.frame(.033)}G.keys.KeyW=0;far=Math.max(far,Math.hypot(S.pos.x-a.x,S.pos.z-a.z))}return far};
          for(const k of G.sites.zone.blocks.map(b=>b.name))for(const [x,z] of [[64.4,60],[-64.4,60],[80,60],[-80,-50],[20,64.4],[20,-64.4]]){if(G.site!==G.sites[k])G.cross(G.sites[k]);const d=JSON.parse(JSON.stringify(G.snapshot()));d.me.pos={$v:[x,0,z]};d.site=k;d.me.mode='play';await G.loadGame(d);const at=[G.site.name,S.pos.x.toFixed(1),S.pos.z.toFixed(1)].join(),w=go();n++;if(w<1||!S.bag.includes('Dog tags')){bad++;out.push(k+' '+[x,z]+' -> '+at+' walked '+w.toFixed(1))}}
          return n+' loads, still stuck or lost something: '+bad+'\\n'+out.join('\\n')}"""))
        print("button:", g.evaluate("""()=>{const G=GAME,S=G.S;G.cross(G.sites.zfall);for(const q of G.RDs||[])0;S.pos.set(64.8,0,58);const l=[];for(let i=0;i<3;i++){G.pause();document.getElementById('stuck').click();l.push([S.mode,S.pos.x.toFixed(1),S.pos.z.toFixed(1),document.getElementById('pauseMsg').textContent].join())}return l.join(' | ')}"""))
        g.evaluate("GAME.pause()"); g.screenshot(path="/tmp/dimfall/stuck.png"); print("errors", [e for e in errors if "WebGL" not in e][:5])
finally: s.kill()
