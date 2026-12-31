#!/usr/bin/env python3
"""Record the moves for the movement studio:  python3 dimfall/dev/bake_studio.py OUT_DIR
Everything in moves.json, with the crawl cut out as a loop, plus the moves below. Same recorder as bake_moves.py; also keeps which way he faced and the height of the floor."""
import array, base64, json, os, sys
from playwright.sync_api import sync_playwright
import run as R, bake_moves as B
O = "open_({hol:0});"; W = "K.KeyW=1;"; WR = "K.KeyW=1;K.ShiftLeft=1;"; FLAT = O + "G.PR.go();fq(40,.033);"
def m(id, name, group, n, setup, tick="", loop=1, skip=0): return dict(id=id, name=name, group=group, n=n, setup=setup, tick=tick, loop=loop, skip=skip)
EXTRA = [
 m("start", "Set off and stop", "Basics", 110, O, "K.KeyW=i>8&&i<65?1:0;"),
 m("brake", "Run and pull up", "Basics", 110, O, "K.KeyW=K.ShiftLeft=i>4&&i<62?1:0;", 1, 20),
 m("cut", "Run and change direction", "Basics", 120, O, WR + "if(i===50)G.look=[S.yaw+1.2,0];", 1, 24),
 m("aimwalk", "Walk while aiming", "Fighting", 120, O + "S.aimOn=true;", "S.aimOn=true;" + W, 2, 50),
 m("aimside", "Sidestep while aiming", "Fighting", 110, O + "S.aimOn=true;", "S.aimOn=true;K.KeyD=1;", 2, 45),
 m("aimback", "Walk back while aiming", "Fighting", 110, O + "S.aimOn=true;", "S.aimOn=true;K.KeyS=1;", 2, 45),
 m("sneakfree", "Sneak, gun away", "Low", 140, "open_({hol:1});S.crouchOn=true;", "S.crouchOn=true;" + W, 2, 50),
 m("goflat", "Go flat", "Low", 45, O, "if(i===6)G.PR.go();"),
 m("crawl", "Crawl", "Low", 190, FLAT, W, 2, 40),
 m("crawlfast", "Crawl, fast", "Low", 150, FLAT, WR, 2, 40),
 m("getup", "Get up from flat", "Low", 50, FLAT, "if(i===6)G.PR.up(1);"),
 m("proneaim", "Flat, aim and fire", "Low", 90, FLAT, "S.aimOn=i>8;if(i>25&&i<75&&i%14===0){S.guns[S.cur].mag=9;G.fire();}"),
 m("rollstand", "Roll from standing", "Acrobatics", 60, O, "K.KeyW=i<34?1:0;if(i===10)G.RL.go('neat');"),
 m("heal", "Bandage an arm", "Hands", 110, O, "if(i===4)G.ACT.start('heal',2.9,()=>{});"),
 m("maskon", "Put on gas mask", "Hands", 65, O, "if(i===4)G.ACT.start('maskOn',1.5,()=>{});"),
 m("pick", "Pick something up", "Hands", 40, O, "if(i===4)G.ACT.start('take',.5,()=>{});"),
 m("fallf", "Fall forward", "Hit", 75, O, "S.back=-1;S.fall=Math.max(0,Math.min(1,(i-8)/28));", 0)]
# Cover. Each has a wall made only for the recording: how far off it is, how tall, and where it ends to his left and right
def cv(id, name, n, wall, setup, tick="", loop=1, skip=20): d, h, l, r = wall; return m(id, name, "Cover", n, f"stand(27.7,-25,0);const p=S.pos;ctx.wall=[p.x-{l},p.y-.1,p.z-{d}-.3,p.x+{r},p.y+{h},p.z-{d}];G.CV.extra=ctx.wall;{setup}fq(30,.033);", tick, loop, skip)
LOW = (.32, 1.0, 1.8, 1.8); SHOT = "if({0}&&i%7===0){{S.guns[S.cur].mag=9;G.fire();}}"; D_ = "S.crouchOn=true;"; PIS = "S.guns.pistol=S.guns.pistol||{mag:9,spare:90,sil:0};G.swap(1);fq(30,.033);"
COVER = [
 cv("cvin", "Down into cover, and up", 110, LOW, "", "S.crouchOn=i>12&&i<80;", 1, 0),
 cv("cvlow", "Behind a low wall", 90, LOW, D_, D_),
 cv("cvalong", "Along a low wall", 110, (.32, 1.0, 1.2, 6), D_, D_ + "K.KeyD=i>10&&i<85?1:0;", 1, 0),
 cv("cvover", "Aim over the top", 110, LOW, D_, D_ + "S.aimOn=i>12&&i<80;" + SHOT.format("i>32&&i<74"), 1, 0),
 cv("cvpop", "Fire without aiming", 110, LOW, D_, D_ + "if(i===12||i===24||i===32){S.guns[S.cur].mag=9;G.fire();}", 1, 0),
 cv("cvlowr", "Round the end, right", 110, (.32, 1.0, 1.8, .1), D_, D_ + "S.aimOn=i>12&&i<80;" + SHOT.format("i>32&&i<74"), 1, 0),
 cv("cvlowl", "Round the end, left", 110, (.32, 1.0, .1, 1.8), D_, D_ + "S.aimOn=i>12&&i<80;" + SHOT.format("i>32&&i<74"), 1, 0),
 cv("cvreload", "Reload behind it", 110, LOW, D_, D_ + "if(i===8){S.guns[S.cur].mag=1;S.guns[S.cur].spare=60;G.press('KeyR');}", 1, 0),
 cv("cvtall", "Against a tall wall", 90, (.32, 2.5, 2, .3), "", ""),
 cv("cvtallgo", "Along a tall wall", 110, (.32, 2.5, 1.2, 2.6), "", "K.KeyD=i>10&&i<62?1:0;", 1, 0),
 cv("cvright", "Corner, right", 110, (.32, 2.5, 2, .3), "", "S.aimOn=i>12&&i<80;" + SHOT.format("i>32&&i<74"), 1, 0),
 cv("cvleft", "Corner, left", 110, (.32, 2.5, .3, 2), "", "S.aimOn=i>12&&i<80;" + SHOT.format("i>32&&i<74"), 1, 0),
 cv("cvcrouch", "Corner, crouched", 110, (.32, 2.5, 2, .3), D_, D_ + "S.aimOn=i>12&&i<80;" + SHOT.format("i>32&&i<74"), 1, 0),
 cv("cvpistol", "Pistol, over the top", 110, LOW, PIS + D_, D_ + "S.aimOn=i>12&&i<80;" + SHOT.format("i>32&&i<74"), 1, 0),
 cv("cvpiscor", "Pistol, corner", 110, (.32, 2.5, 2, .3), PIS, "S.aimOn=i>12&&i<80;" + SHOT.format("i>32&&i<74"), 1, 0)]
def main(out, only=""):
    L = [q for q in B.MOVES if q["id"] != "prone"] + EXTRA + COVER; L = [q for q in L if not only or q["group"] == only]; s = R.serve(R.GAME, 8132); errs = []; res = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8132/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); print(g.evaluate(B.SETUP)); g.evaluate("async()=>{const G=GAME,s=G.sites.zrow;if(G.site!==s)G.cross(s);window.LONG_={l:40,x:27.7,y:0,z:-25,w:5.497787143782138};stand(27.7,-25,LONG_.w)}"); print(g.evaluate("[GAME.site.name,GAME.S.safe]"))
            for q in L:
                r = g.evaluate("([q]) => { const G = GAME, S = G.S, K = G.keys, ctx = {}; new Function('G', 'S', 'K', 'ctx', q.setup || '')(G, S, K, ctx); const w = S.yaw, y = S.pos.y, tick = new Function('i', 'G', 'S', 'K', 'ctx', q.tick || ''); const f = rec(q.n, i => tick(i, G, S, K, ctx)); const cur = S.cur; if (G.CV) G.CV.extra = null; if (cur !== 'rifle') { open_(); G.swap(0); fq(30, .033); } return { w, y, f, wall: ctx.wall, cur }; }", [q])
                f = r["f"][q["skip"]:]; x0, z0 = f[0][0], f[0][2]; wall = r.get("wall") and [round(v - [x0, r["y"], z0][i % 3], 3) for i, v in enumerate(r["wall"])]; f = [[v - (f[0][i] if i in (0, 2) else r["y"] if i == 1 else 0) for i, v in enumerate(a)] for a in f]
                res[q["id"]] = {"name": {"side": "Walk to the side", "back": "Turn and walk back"}.get(q["id"], q["name"]), "group": q["group"], "loop": q["loop"], "prop": q.get("prop"), "wall": wall, "piece": r["cur"], "yaw": 0 if wall else round(r["w"], 4), "n": len(f), "w": len(f[0]), "gun": int(f[len(f) // 2][-1]), "f": base64.b64encode(array.array("h", [max(-32767, min(32767, round(v * (2000 if i % 7 < 3 else 32000)))) for a in f for i, v in enumerate(a)]).tobytes()).decode()}
                print(q["id"], len(f), "travel", [round(f[-1][i], 2) for i in range(3)], flush=True)
            b.close()
    finally: s.kill()
    json.dump(res, open(out + "/moves.json", "w"), separators=(",", ":")); print("errors", errs, os.path.getsize(out + "/moves.json") // 1000, "KB")
if __name__ == "__main__": main(*sys.argv[1:])
