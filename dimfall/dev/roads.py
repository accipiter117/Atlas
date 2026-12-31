#!/usr/bin/env python3
"""Where the roads and paths run, and what stands on them:  python3 dimfall/dev/roads.py OUT_DIR
Raises the nine open areas with every solid thing remembering the line of code that put it there, and writes OUT_DIR/solids.json:
{area: {off, rect, solids: [[x0,y0,z0,x1,y1,z1,"file:line:column < file:line:column"]], roads: [[x0,z0,x1,z1]], blocks: what still stands in a lane, paths: [[[x,z],...]], lamps: [[x,z]], stage}}"""
import json, os, sys
from playwright.sync_api import sync_playwright
import run as R
WATCH = """const WATCHED = a => { a.push = (...q) => { for (const v of q) { const e = Error.stackTraceLimit; Error.stackTraceLimit = 9; const s = new Error().stack.split('\\n').slice(2).map(l => (l.match(/([a-z0-9]+\\.js):(\\d+):(\\d+)/) || []).slice(1).join(':')).filter(Boolean); Error.stackTraceLimit = e; v.src = s.join(' < '); Array.prototype.push.call(a, v); } return a.length; }; return a; }, SEEN_ = {}; let seen_ = null;
// What is still in a lane: solid things you would bump into, mounds too steep to ride over, and anything drawn between knee and head height, a little inside the lane's edge
const STANDS = (geo, solids, mounds) => { const out = [], hit = (x0, z0, x1, z1) => ROADS.hit(x0, z0, x1, z1, -.18), add = (k, x, y, z, n) => { const q = out.find(o => o[0] === k && Math.hypot(o[1] - x, o[3] - z) < 1.5); q ? q[5]++ : out.push([k, +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), n, 1]); };
  for (const b of solids) { const x0 = Math.min(b[0], b[3]), x1 = Math.max(b[0], b[3]), z0 = Math.min(b[2], b[5]), z1 = Math.max(b[2], b[5]); if (b[1] < 1.9 && b[4] > .3 && hit(x0, z0, x1, z1)) add(b.bar ? 'bar' : 'solid', (x0 + x1) / 2, b[4], (z0 + z1) / 2, (b.src || '').slice(0, 90) + ' ' + [x1 - x0, z1 - z0].map(v => v.toFixed(1))); }
  for (const m of mounds) for (let i = 0; i < m.h.length; i++) { const x = m.x0 + m.w * (i % (m.nx + 1)) / m.nx, z = m.z0 + m.d * Math.floor(i / (m.nx + 1)) / m.nz; if (m.h[i] > .45 && hit(x, z, x, z)) add('mound', x, m.h[i], z, ''); }
  for (const k in geo) { const P = geo[k].p, I = geo[k].i; for (let i = 0; i < I.length; i += 3) { const t = [0, 1, 2].map(j => [P[I[i + j] * 3], P[I[i + j] * 3 + 1], P[I[i + j] * 3 + 2]]), ys = t.map(q => q[1]); if (Math.min(...ys) > 2.8 || Math.max(...ys) < .45) continue; const xs = t.map(q => q[0]), zs = t.map(q => q[2]); if (!hit(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs))) continue; const d = Math.max(Math.hypot(xs[1] - xs[0], ys[1] - ys[0], zs[1] - zs[0]), Math.hypot(xs[2] - xs[0], ys[2] - ys[0], zs[2] - zs[0])), n = Math.min(60, Math.ceil(d / .35) + 1); let f = 0; for (let a = 0; a <= n && !f; a++) for (let b = 0; a + b <= n && !f; b++) { const u = a / n, v = b / n, p = j => t[0][j] + (t[1][j] - t[0][j]) * u + (t[2][j] - t[0][j]) * v, y = p(1); if (y > .5 && y < 2.8 && hit(p(0), p(2), p(0), p(2))) { add('drawn ' + k, p(0), y, p(2), ''); f = 1; } } } }
  return out; };\n"""
def patch(name, t):
    if name == "world.js":
        t = WATCH + t.replace("geo = {}; solids = []; occ = [];", "seen_ = SEEN_[name] = { roads: [], paths: [], lamps: [] }; geo = {}; solids = WATCHED([]); occ = [];", 1)
    if name == "zone.js": t = t.replace("const lie = (mat, x0, z0, x1, z1, y, b) => {", "const lie = (mat, x0, z0, x1, z1, y, b) => { if (mat === 'asphalt' && y < .1) seen_.roads.push([x0, z0, x1, z1]);", 1)
    if name == "ways.js": t = t.replace("function trodden(pts, w = 1.15) {", "function trodden(pts, w = 1.15) { seen_.paths.push(pts);", 1).replace("function lantern(s, x, z, d, lit = 1) {", "function lantern(s, x, z, d, lit = 1) { seen_.lamps.push([x, z]);", 1)
    if name == "main.js": t = t.replace("await bake(p => say(", "seen_.solids = solids.map(q => [...q.slice(0, 6), q.src, q.bar || 0]); seen_.blocks = ROADS.segs ? STANDS(geo, solids, MOUNDS) : []; await bake(p => say(", 1)
    return t
def main(out, folder=R.GAME, port=8151):
    os.makedirs(out, exist_ok=True); s = R.serve(folder, port); errs = []
    def route(r):
        n = r.request.url.split("/")[-1].split("?")[0]; r.fulfill(body=patch(n, open(os.path.join(folder, n)).read()), content_type="text/javascript")
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs)
            for n in ("world.js", "zone.js", "ways.js", "main.js"): g.route(f"**/{n}", route)
            g.goto(f"http://localhost:{port}/index.html"); g.wait_for_timeout(9000); print("page errors:", errs) if errs else None; g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=100000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); g.evaluate("async()=>{await GAME.go('zone')}")
            d = g.evaluate("()=>{const o={};for(const b of GAME.sites.zone.blocks){const q=SEEN_[b.name];ROADS.start(b.name);o[b.name]={off:b.off,rect:b.rect,...q,main:ROADS.roads,sides:ROADS.sides,cuts:ROADS.paths,exits:(b.exits||[]).map(e=>e.p||e.pos||e.at).filter(Boolean).map(p=>p.isVector3?[p.x,p.z]:[p[0],p[2]]),roads:(b.surf||[]).filter(r=>r[0]==='asphalt'&&r[5]<.1).map(r=>r.slice(1,5)),lanes:b.lanes||[],plans:(b.plans||[]).filter(p=>p.path&&!p.gone).map(p=>p.path),loot:(b.loot||[]).map(l=>[l[1],l[2],l[3],l[0]]),nodes:(b.net?b.net.N:[]).map(n=>[n.x,n.y,n.z])}}return o}")
            b.close()
    finally: s.kill()
    json.dump(d, open(out + "/solids.json", "w"))
    for k, v in d.items():
        print("==", k, "lanes", len(v["roads"]), "still in the way:", len(v["blocks"]))
        for q in v["blocks"]: print("  ", *q)
        for n in v["nodes"]:
            if any(min(b[0], b[3]) < n[0] < max(b[0], b[3]) and min(b[2], b[5]) < n[2] < max(b[2], b[5]) and b[1] < n[1] + 1.4 and b[4] > n[1] + .5 for b in v["solids"]): print("   a man's waypoint is inside something", n)
    print({k: (len(v["solids"]), len(v["roads"]), len(v["paths"]), len(v["lamps"])) for k, v in d.items()}, errs)
if __name__ == "__main__": main(*sys.argv[1:])
