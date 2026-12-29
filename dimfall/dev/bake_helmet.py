#!/usr/bin/env python3
"""Take one helmet out of the game for the helmet viewer:  python3 dimfall/dev/bake_helmet.py HEAD OUT.json [LOOK] [LOWEST]
LOOK is the rest of the outfit as JSON; LOWEST is how far down to keep him (1.14 for a bust, -1 for all of him).
Writes a list with one record a line: first how the moving parts travel, then one record for each piece of the model."""
import json, sys
from playwright.sync_api import sync_playwright
import run as R
JS = """async ([head, look, low]) => { const G = GAME; await G.go('home'); fq(5); Object.assign(G.Own.look, ISSUE, { head, visor: 'up', face: 'bare', rig: 'none', pack: 'none', beard: 'stubble', cut: 'shellj', coat: 'matt' }, look); G.openPanel('wardrobe'); G.dressMe(); G.S.dress.turn = 0; G.S.dress.held = 99; for (const k in ARMS) ARMS[k] = ARMS.hang; fq(30, .05); swingPlates(G.me.cloth, 0); drape(G.me); const H = _bm[1].clone(), out = [], movers = [], STEPS = 40, r = (a, k) => a.map(v => Math.round(v * k));
  for (const c of G.me.cloth) { let hid = 0; for (let o = c.q; o && o !== G.me.root; o = o.parent) if (!o.visible) hid = 1; if (hid) continue; const P = Float32Array.from(c.geo.attributes.position.array), N = Float32Array.from(c.geo.attributes.normal.array), grp = new Int8Array(c.N).fill(-1); for (const g of c.mv || []) { let m = movers.indexOf(g.m); if (m < 0) m = movers.push(g.m) - 1; g.idx.forEach(i => { grp[i] = m; }); }
    const ix = c.geo.index.array, uv = c.geo.attributes.uv.array, by = {}, u = c.q.material.uniforms, T = u.tMap.value; for (let t = 0; t < ix.length; t += 3) { const f = [ix[t], ix[t + 1], ix[t + 2]]; if (f.some(i => P[i * 3 + 1] < low)) continue; const g = by[grp[f[0]]] = by[grp[f[0]]] || { map: new Map(), p: [], n: [], u: [], i: [] }; for (const i of f) { if (!g.map.has(i)) { g.map.set(i, g.map.size); g.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); g.n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); g.u.push(uv[i * 2], uv[i * 2 + 1]); } g.i.push(g.map.get(i)); } }
    let png = ''; const im = T && T.image; if (im) { const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d'); if (im.data) { const d = x.createImageData(im.width, im.height); d.data.set(im.data); x.putImageData(d, 0, 0); } else x.drawImage(im, 0, 0); png = k.toDataURL('image/png'); }
    const col = v => v && v.isColor ? [v.r, v.g, v.b] : v && v.isVector3 ? [v.x, v.y, v.z] : [v, v, v]; for (const m in by) { const g = by[m]; out.push({ part: +m, pos: r(g.p, 1e5), nor: r(g.n, 100), uv: r(g.u, 1e4), idx: g.i, tex: png, flip: T ? T.flipY : true, spec: u.uSpec.value, tint: col(u.uTint.value), glow: col(u.uEmis.value) }); } }
  const L = movers.map(m => Array.from({ length: STEPS + 1 }, (_, i) => new THREE.Matrix4().copy(H).multiply(m.at(i / STEPS)).multiply(H.clone().invert()).elements.map(v => +v.toFixed(5)))); return [{ steps: STEPS, head: H.elements.slice(12, 15), moves: L }, ...out]; }"""
def main(head, out, look='{}', low=1.14):
    s = R.serve(R.GAME, 8130); errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8130/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); d = g.evaluate(JS, [head, json.loads(look), float(low)]); b.close()
    finally: s.kill()
    seen = {}
    for q in d[1:]:
        if q["tex"] in seen: q["tex"] = seen[q["tex"]]
        else: seen[q["tex"]] = len(seen); q["texid"] = seen[q["tex"]]
    open(out, "w").write("[\n" + ",\n".join(json.dumps(q, separators=(",", ":")) for q in d) + "\n]\n"); print(out, len(d) - 1, "pieces,", len(d[0]["moves"]), "moving parts,", sum(len(q["idx"]) // 3 for q in d[1:]), "triangles | errors", errs)
if __name__ == "__main__": main(*sys.argv[1:])
