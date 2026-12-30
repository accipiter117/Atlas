#!/usr/bin/env python3
"""What each gun plays when you draw it, fire it and load it, by real mouse and key:  python3 dimfall/dev/gunsound.py [gun,gun]"""
import os, sys, run as R, steel as T
from playwright.sync_api import sync_playwright
PORT = 8160 + os.getpid() % 200
def main():
    s = R.serve(R.GAME, PORT); e = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS + ["--autoplay-policy=no-user-gesture-required"]); g = R.page(b, [420, 260], e); T.boot(g, PORT); g.evaluate("Snd.start()"); g.evaluate("(()=>{const p=GAME.S.pos.clone(),o=run;window.run=(n,d)=>{for(let i=0;i<n;i++){const S=GAME.S;S.pos.copy(p);S.dead=0;S.vx=S.vz=0;S.jam=false;o(1,d)}}})()"); g.mouse.move(200, 120); print("sound on", g.evaluate("Snd.on"), g.evaluate("Snd.c.state"))
            said = lambda: g.evaluate("(()=>{const o=[];for(const n of GUNSND.log){const l=o[o.length-1];if(l&&l[0]===n)l[1]++;else o.push([n,1])}GUNSND.log=[];return o.map(([n,c])=>c>1?n+' x'+c:n).join(', ')})()")
            for k in (sys.argv[1].split(",") if len(sys.argv) > 1 else g.evaluate("Object.keys(GUNS)")):
                g.evaluate("k=>{const S=GAME.S;GUNSND.log=[];S.hol=false;S.slots=[k];S.guns={[k]:{mag:gunOf(k).mag,spare:90}};GAME.wield(k);S.cool=0;run(12)}", k); a = said()
                g.evaluate("GAME.S.aimOn=true;run(12)"); g.mouse.down(); g.evaluate("run(45)"); g.mouse.up(); g.evaluate("run(30)"); f = said(); g.evaluate("GAME.S.aimOn=false;run(15)"); g.keyboard.press("KeyR"); g.evaluate("run(140)"); print(f"{k}\n   draw: {a}\n   fire: {f}\n   load: {said()}")
            g.evaluate("(()=>{const S=GAME.S;S.guns[S.cur].mag=2;GUNSND.log=[]})()"); print("errors", e[:5]); b.close()
    finally: s.kill()
if __name__ == "__main__": main()
