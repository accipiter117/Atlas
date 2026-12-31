#!/usr/bin/env python3
"""The map the handheld shows at home, where none of the open map is loaded. Walks into the open map once and writes its outlines to survey.js.
Run it again whenever buildings, walls, exits or place names on the open map change:  python3 dimfall/dev/survey.py"""
import json
from playwright.sync_api import sync_playwright
import run as R
def main():
    s = R.serve(R.GAME, 8127); errors = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [640, 360], errors); g.goto("http://localhost:8127/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP)
            # The same choice of what is worth drawing as shape() in wrist.js. kind: 0 low, 1 a wall, 2 a building. Tenths of a metre
            d = g.evaluate("""async()=>{await GAME.go('zone');const v=GAME.sites.zone.sheet,out=[];for(const pl of v.places){const L=pl[0];for(let i=0;i<L.length;i+=6){const x0=L[i]+pl[1],x1=L[i+3]+pl[1],z0=L[i+2]+pl[2],z1=L[i+5]+pl[2],w=x1-x0,d=z1-z0,a=Math.min(w,d),b=Math.max(w,d),h=L[i+4]-v.y;if(L[i+1]>v.y+1.2||h<.7||w>39&&d>3||b>90)continue;if(pl[1]===260&&inWreck((x0+x1)/2-260,(z0+z1)/2-145))continue;const k=h>1.45&&a<.6?1:h>1.9&&a>1.6?2:0;if(k<2&&b<=(k?.7:.8))continue;out.push(k,...[x0,z0,x1,z1].map(n=>Math.round(n*10)))}}const r=n=>Math.round(n*10)/10;return {places:out,green:v.green.map(q=>q.map(r)),words:v.words.map(([x,z,s])=>[r(x),r(z),s]),exits:v.exits.map(([e,k,x,z])=>[e.kind,e.name||'',k,r(e.p.x+x),r(e.p.z+z)])}}""")
            b.close()
    finally: s.kill()
    open(R.GAME + "/survey.js", "w").write("// Written by dev/survey.py, not by hand: the outlines of the open map, for the handheld at home.\n'use strict';\nconst SURVEYED = " + json.dumps(d, separators=(",", ":"), ensure_ascii=False) + ";\n")
    print("outlines", len(d["places"]) // 5, "ways out", len(d["exits"]), "| errors", errors)
if __name__ == "__main__": main()
