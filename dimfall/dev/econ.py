#!/usr/bin/env python3
"""What a trip is worth. Adds up what lies about, what is in the lockers and what is on the bodies, without playing:  python3 dimfall/dev/econ.py"""
import sys, run as R
from playwright.sync_api import sync_playwright
JS = """async()=>{const G=GAME,S=G.S,out={};G.dry=true;await G.go('zone');const W=n=>typeof worth==='function'?worth(n):0;
 out.trip={hands:S.slots.map(k=>k+' '+S.guns[k].mag+'+'+S.guns[k].spare),aid:S.aid,filters:S.filters,glows:S.glows,glass:S.glass};
 const sites=Object.values(G.sites).filter(s=>s.lootM&&s.plans&&/^z/.test(s.key||s.name||''));let L=0,LV=0,mats=0,bod=0,BV=0;
 const keys=Object.keys(G.sites).filter(k=>/^z/.test(k));out.blocks={};
 for(const k of keys){const s=G.sites[k];if(!s.lootM)continue;const l=s.lootM.filter(q=>!q.got&&!q.main),v=l.reduce((a,q)=>a+(MATLOOT[q.name]||q.name==='Scrap metal'?0:W(fixItem(q.name))),0),m=l.filter(q=>MATLOOT[q.name]||q.name==='Scrap metal').length;out.blocks[k]=[l.length,v,m,(s.plans||[]).length]}
 const avg=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);out.finds={};for(const k in FINDS){out.finds[k]=[Math.round(avg(FINDS[k][0].map(W))),FINDS[k][1]]}
 out.piece=Math.round(avg(Array.from({length:400},()=>W(pieceDraw()))));out.guns=Object.fromEntries(Object.keys(GUNS).map(k=>[k,W(packGun(k,{},gunOf(k,{}).mag,0,.32))]));
 return out}"""
def main():
    s = R.serve(R.GAME, 8141); errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 240], errs); g.goto("http://localhost:8141/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); r = g.evaluate(JS)
            for k, v in r.items(): print(k, v)
            print("errors", errs[:4]); b.close()
    finally: s.kill()
if __name__ == "__main__": main()
