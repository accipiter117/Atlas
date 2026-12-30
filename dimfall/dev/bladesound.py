#!/usr/bin/env python3
"""What each close weapon plays when you draw it, switch it on, swing, hit, guard and put it away:  python3 dimfall/dev/bladesound.py [kerf,yard]"""
import os, sys, run as R, steel as T
from playwright.sync_api import sync_playwright
PORT = 8160 + os.getpid() % 200
def main():
    s = R.serve(R.GAME, PORT); e = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS + ["--autoplay-policy=no-user-gesture-required"]); g = R.page(b, [420, 260], e); T.boot(g, PORT); g.evaluate("Snd.start()")
            g.evaluate("(()=>{const p=GAME.S.pos.clone(),o=run;window.run=(n,d)=>{for(let i=0;i<n;i++){const S=GAME.S;S.pos.copy(p);S.dead=0;S.hp=1;S.stam=1;S.charge=1;S.vx=S.vz=0;o(1,d)}}})()"); print("sound on", g.evaluate("Snd.on"), g.evaluate("Snd.c.state"))
            said = lambda: g.evaluate("(()=>{const o=[];for(const n of GUNSND.log||[]){const l=o[o.length-1];if(l&&l[0]===n)l[1]++;else o.push([n,1])}GUNSND.log=[];return o.map(([n,c])=>c>1?n+' x'+c:n).join(', ')})()")
            for k in (sys.argv[1].split(",") if len(sys.argv) > 1 else g.evaluate("Object.keys(STEEL)")):
                g.evaluate("k=>{const S=GAME.S,B=GAME.SB;B.away(1);for(const q in STEEL)delete Own.gear[q];Own.gear[k]=1;S.hol=true;GUNSND.log=[];run(5);B.draw();run(30)}", k); a = said()
                g.evaluate("GAME.SB.press();run(2);GAME.SB.release();run(45)"); o = said(); g.evaluate("GAME.SB.power();run(40)"); u = said()
                g.evaluate("GAME.SB.press();run(2);GAME.SB.release();run(45)"); l = said(); g.evaluate("GAME.SB.press();run(50);GAME.SB.release();run(60)"); h = said()
                g.evaluate("GAME.SB.guard(1);run(6);GAME.SB.guard(0);run(6)"); d = said(); g.evaluate("GAME.SB.power();run(30)"); f = said(); g.evaluate("GAME.SB.away()"); print(f"{k}\n   draw: {a}\n   swing, off: {o}\n   switch on: {u}\n   light: {l}\n   heavy: {h}\n   guard: {d}\n   switch off: {f}\n   away: {said()}")
            print("errors", e[:5]); b.close()
    finally: s.kill()
if __name__ == "__main__": main()
