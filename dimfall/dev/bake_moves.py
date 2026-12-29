#!/usr/bin/env python3
"""Record how the body really moves in the game, for the wardrobe viewer:  python3 dimfall/dev/bake_moves.py OUT_DIR
Each move is played with the game's own keys and rules. Every step keeps the 18 bones, the gun and where the whole figure is, as a place and a turn.
Writes moves.json (the moves) and gun.json (the rifle he holds)."""
import array, base64, json, os, sys
from playwright.sync_api import sync_playwright
import run as R
FPS = 30
SETUP = """async () => { const G = GAME, S = G.S, L = G.Own.look; Object.assign(L, ISSUE, { head: 'bare', face: 'bare', rig: 'none', pack: 'none', cut: 'combat', coat: 'ribk', legs: 'matt', boots: 'c_black', hands: 'knuck' }); await G.go('zone'); G.HU.rest = 1e9; G.SKY.wait = 1e9; S.mode = 'play'; G.dressMe();
  window.keysOff = () => { for (const k in G.keys) G.keys[k] = 0; };
  window.tame = () => { for (const g of G.RD.all) { g.dead = true; g.settled = true; g.S.pos.set(0, -80, 0); } S.hp = 1; S.stam = 1; S.energy = 1; S.dead = 0; S.hurt = 0; S.lung = 0; S.bag = []; };
  // The longest flat run with nothing in the way, and the first things worth climbing
  { let best = null; const N = G.site.net.N; for (const n of N) for (let a = 0; a < 16; a++) { const w = a * Math.PI / 8, dx = -Math.sin(w), dz = -Math.cos(w); let l = 99; for (const s of [-.6, 0, .6]) for (const h of [.3, .9, 1.6]) { const x = n.x + dz * s, z = n.z - dx * s; l = Math.min(l, ray(x, n.y + h, z, dx, 0, dz, 40, W.SOL)); } if (best && l <= best.l) continue; let ok = 1; for (let d = 0; d < l; d += .5) if (Math.abs(groundAt(n.x + dx * d, n.z + dz * d, n.y + .6) - n.y) > .015) { l = d; break; } if (!best || l > best.l) best = { l, x: n.x, y: n.y, z: n.z, w }; } window.LONG_ = best; }
  window.LEDGE = []; window.ledges = () => { for (const n of G.site.net.N) for (let a = 0; a < 8 && LEDGE.length < 40; a++) { const w = a * Math.PI / 4; stand(n.x, n.z, w); if (Math.abs(S.pos.y - n.y) > .3) continue; G.keys.KeyW = 1; if (G.CL.go() && S.climb) { const c = S.climb; LEDGE.push({ x: n.x, z: n.z, w, k: c.k || c.kind || '', keys: Object.keys(c).map(k => k + '=' + (typeof c[k] === 'object' ? '' : c[k])).join() }); } S.climb = null; } };
  window.open_ = (o = {}, d = 0) => { stand(LONG_.x - Math.sin(LONG_.w) * d, LONG_.z - Math.cos(LONG_.w) * d, LONG_.w, o); }; window.stand = (x, z, w, o = {}) => { S.fall = 0; keysOff(); S.crouchOn = false; S.crouch = 0; S.prone = false; S.pr = 0; S.roll = S.slide = S.climb = S.bash = S.kill = S.act = null; S.fell = 0; S.vy = 0; S.vx = S.vz = 0; S.aimOn = S.trig = false; S.relT = 0; S.lockT = 0; S.third = true; S.hol = !!o.hol; S.pos.set(x, groundAt(x, z, 3), z); G.look = [w, o.p || 0]; S.yaw = w; tame(); fq(24, .033); };
  window.rec = (n, tick) => { const out = [], q = new THREE.Quaternion(), p = V3(), s = V3(), put = (a, m) => { m.decompose(p, q, s); a.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w); }; for (let i = 0; i < n; i++) { tame(); if (tick && tick(i) === false) break; fq(1, 1 / 30); drape(G.me); const a = []; G.me.root.updateMatrix(); put(a, G.me.root.matrix); for (let b = 0; b < _bm.length; b++) put(a, _bm[b]); const g = G.me.gun; g.updateMatrix(); put(a, g.matrix); a.push(S.hol && !S.dress && (S.holK || 0) > .5 ? 0 : 1); out.push(a.map(v => +v.toFixed(4))); } keysOff(); return out; }; return [G.site.name, S.slots, S.cur, G.me.sc, LONG_]; }"""
MOVES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "moves.json")))
def main(out):
    s = R.serve(R.GAME, 8131); errs = []; res = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8131/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); print(g.evaluate(SETUP))
            for m in MOVES:
                f = g.evaluate("([q]) => { const G = GAME, S = G.S, K = G.keys; const ctx = {}; const pre = new Function('G', 'S', 'K', 'ctx', q.setup || ''), tick = new Function('i', 'G', 'S', 'K', 'ctx', q.tick || ''); pre(G, S, K, ctx); return rec(q.n, i => tick(i, G, S, K, ctx)); }", [m])
                f = f[m.get("skip", 0):]; res[m["id"]] = {"name": m["name"], "group": m.get("group", ""), "loop": m.get("loop", 0), "prop": m.get("prop"), "n": len(f), "w": len(f[0]), "gun": int(f[len(f) // 2][-1]), "f": base64.b64encode(array.array("h", [max(-32767, min(32767, round((v - (f[0][i] if i in (0, 2) else 0)) * (3500 if i % 7 < 3 else 32000)))) for q in f for i, v in enumerate(q)]).tobytes()).decode()}
                a, z = f[0], f[-1]; print(m["id"], len(f), "travel", [round(z[i] - a[i], 2) for i in range(3)], "root y", round(min(q[1] for q in f) - a[1], 2), round(max(q[1] for q in f) - a[1], 2), "hips", round(min(q[8] for q in f), 2), round(max(q[8] for q in f), 2), "gun", sum(q[-1] for q in f), flush=True)
            b.close()
    finally: s.kill()
    json.dump(res, open(out + "/moves.json", "w"), separators=(",", ":")); print("errors", errs, os.path.getsize(out + "/moves.json") // 1000, "KB")
if __name__ == "__main__": main(*sys.argv[1:])
