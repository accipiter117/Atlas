# Works the handheld with real key presses: every page, every entry of the log reachable by the wheel, a place picked and kept, wounds seen to from the body page, and the goggles staying on.
import run as R
from playwright.sync_api import sync_playwright
s = R.serve(R.GAME, 8127); errors = []
SET = """async()=>{const G=GAME,S=G.S;await G.go('home');const Q=G.Own.quests;Q.up=Q.up||{};Q.on=Q.on||{};for(const w of Object.keys(QUESTS).slice(0,6)){Q.up[w]='s';Q.on[w]=1}bounties().on.pike=1;for(const i of Object.keys(STORIES).slice(0,3))storyOn(i);await G.go('zone');G.cross(G.sites.zfly);S.pos.set(0,0,30);S.bag.push('Tinned stew');S.hp=.6;S.limb={leg:1};S.aid=2;S.third=false;fq(20);for(const q of G.RD.all){q.root.visible=false;q.dead=true;q.S.pos.set(0,-80,0)}G.Own.eye='green';S.nv=true}"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [1280, 800], errors); g.goto("http://localhost:8127/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP); g.evaluate(SET)
        key = lambda *l: [(g.keyboard.press(k), g.evaluate("fq(6,.04)")) for k in l]; look = lambda js: g.evaluate("(()=>{const S=GAME.S,W=GAME.RUN.WR;return " + js + "})()")
        def shot(n): g.evaluate("fq(20,.03);GAME.dry=false;GAME.frame(.01);GAME.frame(.01);GAME.dry=true"); g.screenshot(path=f"/tmp/dimfall/hh_{n}.png")
        key("m"); print("open:", look("GAME.RUN.map"), "goggles still on:", look("S.nv"))
        key("e", "e", "e", "f"); a = look("S.track"); shot("map"); key("1", "1"); shot("work"); key("1", "1"); print("going to:", a)
        key("n"); g.evaluate("fq(40,.04)"); off = look("S.nv"); print("N with the map up turns them off:", off is False, "and the map comes back:", look("GAME.RUN.map")); key("n"); g.evaluate("fq(45,.04)"); print("and on again:", look("S.nv"))
        key("3"); n = look("W.list.length"); seen = {look("W.at")}
        for i in range(n + 3): g.evaluate("GAME.RUN.WR.wheel(1)"); seen.add(look("W.at"))
        shot("log_end"); print("log entries", n, "reached by the wheel", len(seen))
        key("3"); key("e", "e"); shot("log_work"); key("f"); print("from the log to the map:", look("[W.page,S.track,!!W.hot&&W.hot.id===S.track].join()"))
        g.evaluate("()=>{const G=GAME.Own.guide=GAME.Own.guide||{};G['warden.stormer']={s:3,k:2,h:7};G['warden.bulwark']={s:1,k:0,h:2};G['crew.runner']={s:2,k:1,h:0};G['corp.lead']={s:1,k:0,h:9}}"); key("4", "e"); shot("guide"); key("e", "e"); shot("guide2"); print("guide page:", look("W.page+' '+W.gat")); key("2"); shot("body"); hp = look("S.hp"); key("f"); g.evaluate("fq(120,.04)"); print("bandaged from the body page:", round(hp, 2), "to", round(look("S.hp"), 2), "limb", look("S.limb"))
        print("ms to draw each page:", look("[0,1,2].map(p=>{W.page=p;W.zoom=0;W.paint();const a=performance.now();for(let i=0;i<30;i++)W.paint();return ((performance.now()-a)/30).toFixed(1)}).join(', ')"))
        g.evaluate("GAME.RUN.WR.page=0;GAME.S.third=false;fq(30)"); shot("whole"); d = look("JSON.stringify(GAME.snapshot()).includes('\"track\"')"); print("kept in a save:", d); key("m"); print("put away:", look("!GAME.RUN.map")); print("errors", [e for e in errors if "WebGL" not in e and "ERR_" not in e][:5])
finally: s.kill()
