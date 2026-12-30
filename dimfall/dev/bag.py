#!/usr/bin/env python3
"""The bag, worked through at home and out on a trip:  python3 dimfall/dev/bag.py
Puts armour on and off, swaps a gun, loots a dead man, walks off, and takes pictures into /tmp/dimfall/."""
import os
from playwright.sync_api import sync_playwright
import run as R
O = "/tmp/dimfall/"; os.makedirs(O, exist_ok=True); s = R.serve(R.GAME, 8152); errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [1440, 810], errs); g.goto("http://localhost:8152/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP)
        F = lambda n: g.evaluate("n => fq(n, .033)", n)
        def shot(n): g.evaluate("GAME.draw()"); g.screenshot(path=f"{O}bag_{n}.png")
        def drag(name, x=720, y=300):
            i = g.evaluate("n => { const a = GAME.INV.reach().indexOf(n), b = (GAME.site.home ? Own.load : GAME.S.bag).indexOf(n); return a >= 0 ? 'near:' + a : 'bag:' + b; }", name); q = g.evaluate("i => GAME.INV.at(i)", i)
            g.evaluate("([a, b, x, y]) => { const I = GAME.INV; I.warp(a, b); I.down(0); I.point(x - a, y - b); I.release(); }", [*q, x, y]); F(85)
        g.evaluate("async () => { Own.runs = 1; Own.pack = 2; Own.stash.push('Breaker helmet', 'Courier back plate', 'Siege left knee', newGun('legion')); await GAME.go('home'); fq(20, .04); }"); g.keyboard.press("b"); F(80); shot("home")
        for n in ("Breaker helmet", "Courier back plate", "Siege left knee"): drag(n)
        shot("dressed"); on = g.evaluate("piecesOf()"); print("dressed at home:", sorted(on), "ok" if len(on) == 3 else "WRONG"); g.keyboard.press("b"); F(60)
        g.evaluate("""async () => { const G = GAME, S = G.S; G.dry = true; await G.go('zone'); G.cross(G.sites.zcourt); S.pos.set(24, 0, 60); fq(10, .033); const m = G.RD.all.find(g => !g.dead); m.dead = m.looted = m.found = true; m.S.fall = 1; m.S.pos.set(S.pos.x + .9, S.pos.y, S.pos.z - .9); m.spoil = ['Scrapper left knee']; fq(5, .033); }""")
        g.keyboard.press("b"); F(80); shot("field"); drag("Scrapper left knee"); print("off a dead man:", g.evaluate("[pieceIn('a_kneeL'), GAME.S.bag]")); g.keyboard.down("w"); F(14); g.keyboard.up("w"); F(60); print("walked off, shut:", g.evaluate("[GAME.INV.on, +GAME.CA.q.toFixed(2)]")); print("errors", errs); b.close()
finally: s.kill()
