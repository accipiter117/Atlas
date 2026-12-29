#!/usr/bin/env python3
"""Take every armour set out of the game, cut into its pieces, for the viewer:  python3 dimfall/dev/bake_sets.py OUT_DIR
Writes sets/NAME.json (one record a line: slot, moving part, material, shape), helms.json (how each helmet opens), mats.json and tex/*.png."""
import base64, json, os, sys
from playwright.sync_api import sync_playwright
import run as R
JS = """async ([name, fit]) => { const G = GAME, STEPS = 40; WEARKIT.setLook(Object.assign(G.Own.look, ISSUE), name); Object.assign(G.Own.look, { visor: 'up', beard: 'stubble' }); if (fit) G.Own.look.fit = fit; window.BAKE = 1; for (const k in ARMS) ARMS[k] = ARMS.hang; G.openPanel('wardrobe'); G.dressMe(); G.S.dress.turn = 0; G.S.dress.held = 99; if (!G.POSED) { fq(40, .05); G.POSED = G.me.cloth.length; } else fq(1, .0001); swingPlates(G.me.cloth, 0); drape(G.me); const H = _bm[1].clone(), out = [], mats = {}, movers = [];
  for (const c of G.me.cloth) { if (!c.pt) continue; let hid = 0; for (let o = c.q; o && o !== G.me.root; o = o.parent) if (!o.visible) hid = 1; if (hid) continue; const P = c.geo.attributes.position.array, N = c.geo.attributes.normal.array, uv = c.geo.attributes.uv.array, ix = c.geo.index.array, grp = new Int8Array(c.N).fill(-1), by = {}; for (const g of c.mv || []) { let m = movers.indexOf(g.m); if (m < 0) m = movers.push(g.m) - 1; g.idx.forEach(i => { grp[i] = m; }); }
    const face = c.mt.startsWith('face:'), mt = face ? (G.Own.look.head === 'half_' ? 'face_hair' : 'face') : c.mt, u = c.q.material.uniforms, col = v => [v.r ?? v.x, v.g ?? v.y, v.b ?? v.z].map(q => +q.toFixed(3)); if (!mats[mt]) { const im = u.tMap.value.image, k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d'); if (im.data) { const d = x.createImageData(im.width, im.height); d.data.set(im.data); x.putImageData(d, 0, 0); } else x.drawImage(im, 0, 0); mats[mt] = { png: k.toDataURL('image/png'), flip: u.tMap.value.flipY, spec: u.uSpec.value, tint: col(u.uTint.value), glow: col(u.uEmis.value), thin: u.uThin.value }; }
    for (let t = 0; t < ix.length; t += 3) { const f = [ix[t], ix[t + 1], ix[t + 2]], key = c.pt[f[0]] + '|' + grp[f[0]], g = by[key] = by[key] || { map: new Map(), p: [], n: [], u: [], i: [] }; for (const i of f) { if (!g.map.has(i)) { g.map.set(i, g.map.size); for (let q = 0; q < 3; q++) { g.p.push(Math.round(P[i * 3 + q] * 1e4)); g.n.push(Math.round(N[i * 3 + q] * 100)); } g.u.push(Math.round(uv[i * 2] * 1e3), Math.round(uv[i * 2 + 1] * 1e3)); } g.i.push(g.map.get(i)); } }
    for (const k in by) { const g = by[k], [slot, part] = k.split('|'); out.push({ slot, part: +part, mat: mt, pos: g.p, nor: g.n, uv: g.u, idx: g.i }); } }
  return { out, mats, helm: { steps: STEPS, moves: movers.map(m => Array.from({ length: STEPS + 1 }, (_, i) => new THREE.Matrix4().copy(H).multiply(m.at(i / STEPS)).multiply(H.clone().invert()).elements.map(v => +v.toFixed(4)))) } }; }"""
PAINTS = """names => { const o = {}; for (const n of names) { const im = PAINT[n](), c = im.image || im, m = MATS[n] || [1, .02, .8]; o[n] = { png: c.toDataURL('image/png'), spec: m[1] }; } return o; }"""
def main(out):
    os.makedirs(out + "/sets", exist_ok=True); os.makedirs(out + "/tex", exist_ok=True); s = R.serve(R.GAME, 8130); errs = []; mats = {}; helms = {}
    def keep(n, m, base=None):
        if n in mats: return
        png = m.pop("png"); open(f"{out}/tex/{n}.png", "wb").write(base64.b64decode(png.split(",")[1])); mats[n] = {**(base or {}), **m}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8130/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); g.evaluate("async()=>{await GAME.go('home');fq(5)}")
            for n in g.evaluate("Object.keys(WEARKIT.SETS)"):
                d = g.evaluate(JS, [n, ""]); helms[n] = d["helm"]
                if not any(q["slot"].startswith("a_knee") for q in d["out"]): x = g.evaluate(JS, [n, "slim"]); d["out"] += [q for q in x["out"] if q["slot"].startswith("a_knee")]; d["mats"] = {**x["mats"], **d["mats"]}  # loose trousers hide the knees
                for k, m in d["mats"].items(): keep(k, m)
                open(f"{out}/sets/{n}.json", "w").write("[\n" + ",\n".join(json.dumps(q, separators=(",", ":")) for q in d["out"]) + "\n]\n"); print(n, len(d["out"]), "records,", sum(len(q["idx"]) // 3 for q in d["out"]), "triangles,", os.path.getsize(f"{out}/sets/{n}.json") // 1000, "KB", sorted({q["slot"] for q in d["out"]}).__len__(), "slots")
            more = ["hpl", "hsub", "hgry", "hsnd", "hsnk", "holv", "holk", "hnvy", "hbone", "hrst", "hirn", "hred", "horg", "hyel", "hpnk", "hwht", "hgrn", "c_blood", "c_oranged", "c_ochre", "c_pinkd", "c_linen", "c_moss", "c_matt"]
            for k, m in g.evaluate(PAINTS, more).items(): keep(k, m, {"flip": True, "tint": [1.1, 1.1, 1.1], "glow": [0, 0, 0], "thin": 0})
            b.close()
    finally: s.kill()
    json.dump(helms, open(out + "/helms.json", "w"), separators=(",", ":")); json.dump(mats, open(out + "/mats.json", "w"), separators=(",", ":")); print(len(mats), "materials | errors", errs)
if __name__ == "__main__": main(*sys.argv[1:])
