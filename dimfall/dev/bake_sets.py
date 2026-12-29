#!/usr/bin/env python3
"""Take the wardrobe out of the game, cut into its pieces, for the viewer:  python3 dimfall/dev/bake_sets.py OUT_DIR
Writes sets/NAME.json, packs.json, rigs/SET.json and fits.json (pieces by slot, moving part and material, packed as base64), helms.json (how each helmet opens, and where a pack sits on each set), mats.json and tex/*.png."""
import base64, json, os, sys
from playwright.sync_api import sync_playwright
import run as R
JS = """async ([name, extra, only]) => { const G = GAME, STEPS = 40, L = G.Own.look; Object.assign(L, ISSUE, { head: 'bare', face: 'bare', rig: 'none', pack: 'none', cut: 'combat', coat: 'ribk', legs: 'matt', boots: 'c_black', hands: 'knuck' }); if (name !== 'none') WEARKIT.setLook(L, name); Object.assign(L, { visor: 'up', beard: 'stubble', pack: 'none', rig: 'none' }, extra); window.BAKE = 1; for (const k in ARMS) ARMS[k] = ARMS.hang; G.openPanel('wardrobe'); G.dressMe(); G.S.dress.turn = 0; G.S.dress.held = 99; if (!G.POSED) { fq(40, .05); G.POSED = G.me.cloth.length; } else fq(1, .0001); swingPlates(G.me.cloth, 0); drape(G.me); const H = _bm[1].clone(), out = [], mats = {}, movers = [], boxes = [];
  const b64 = a => { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  for (const c of G.me.cloth) { if (!c.pt) continue; let hid = 0; for (let o = c.q; o && o !== G.me.root; o = o.parent) if (!o.visible) hid = 1; if (hid) continue; const P = c.geo.attributes.position.array, N = c.geo.attributes.normal.array, uv = c.geo.attributes.uv.array, ix = c.geo.index.array, grp = new Int8Array(c.N).fill(-1), by = {}; for (const g of c.mv || []) { let m = movers.indexOf(g.m); if (m < 0) { m = movers.push(g.m) - 1; boxes[m] = g.box; } g.idx.forEach(i => { grp[i] = m; }); }
    const face = c.mt.startsWith('face:'), mt = face ? (/half_|exo_/.test(L.head) ? 'face_hair' : 'face') : c.mt, u = c.q.material.uniforms, col = v => [v.r ?? v.x, v.g ?? v.y, v.b ?? v.z].map(q => +q.toFixed(3));
    for (let t = 0; t < ix.length; t += 3) { const f = [ix[t], ix[t + 1], ix[t + 2]], slot = c.pt[f[0]]; if (only && !only.includes(slot)) continue; const key = slot + '|' + grp[f[0]], g = by[key] = by[key] || { map: new Map(), p: [], n: [], u: [], i: [] }; for (const i of f) { if (!g.map.has(i)) { g.map.set(i, g.map.size); for (let q = 0; q < 3; q++) { g.p.push(Math.round(P[i * 3 + q] * 1e4)); g.n.push(Math.round(Math.max(-1, Math.min(1, N[i * 3 + q])) * 120)); } g.u.push(Math.max(-32000, Math.min(32000, Math.round(uv[i * 2] * 1e3))), Math.max(-32000, Math.min(32000, Math.round(uv[i * 2 + 1] * 1e3)))); } g.i.push(g.map.get(i)); } }
    if (Object.keys(by).length && !mats[mt]) { const im = u.tMap.value.image, k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d'); if (im.data) { const d = x.createImageData(im.width, im.height); d.data.set(im.data); x.putImageData(d, 0, 0); } else x.drawImage(im, 0, 0); mats[mt] = { png: k.toDataURL('image/png'), flip: u.tMap.value.flipY, spec: u.uSpec.value, tint: col(u.uTint.value), glow: col(u.uEmis.value), thin: u.uThin.value }; }
    for (const k in by) { const g = by[k], [slot, part] = k.split('|'); out.push({ slot, part: +part, mat: mt, tri: g.i.length / 3, pos: b64(Int16Array.from(g.p)), nor: b64(Int8Array.from(g.n)), uv: b64(Int16Array.from(g.u)), idx: b64(Uint16Array.from(g.i)) }); } }
  return { out, mats, z: WEARKIT.packZ, helm: { steps: STEPS, head: H.elements.map(v => +v.toFixed(5)), moves: movers.map((m, i) => m.flow ? { ...m.spec(boxes[i]), b: { ...boxes[i], is: undefined } } : Array.from({ length: STEPS + 1 }, (_, i) => new THREE.Matrix4().copy(H).multiply(m.at(i / STEPS)).multiply(H.clone().invert()).elements.map(v => +v.toFixed(4)))) } }; }"""
PAINTS = """names => { const o = {}; for (const n of names) { const im = PAINT[n](), c = im.image || im, m = MATS[n] || [1, .02, .8]; o[n] = { png: c.toDataURL('image/png'), spec: m[1] }; } return o; }"""
def main(out):
    for d in ("sets", "tex", "rigs"): os.makedirs(f"{out}/{d}", exist_ok=True)
    s = R.serve(R.GAME, 8130); errs = []; mats = {}; helms = {}; total = [0]
    def keep(n, m, base=None):
        if n in mats: return
        png = m.pop("png"); open(f"{out}/tex/{n.replace(':', '_').replace('|', '_')}.png", "wb").write(base64.b64decode(png.split(",")[1])); mats[n] = {**(base or {}), **m}
    def write(path, L):
        open(f"{out}/{path}.json", "w").write("[\n" + ",\n".join(json.dumps(q, separators=(",", ":")) for q in L) + "\n]\n"); total[0] += os.path.getsize(f"{out}/{path}.json"); return sum(q["tri"] for q in L)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8130/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true"); g.evaluate(R.HELP); g.evaluate("async()=>{await GAME.go('home');fq(5)}")
            def take(name, extra=None, only=None):
                d = g.evaluate(JS, [name, extra or {}, only])
                for k, m in d["mats"].items(): keep(k, m)
                return d
            rigs, packs, fits, looks = g.evaluate("[Object.keys(WEARKIT.RIGS), Object.keys(WEARKIT.PACKS), Object.keys(WEARKIT.FITS2), Object.fromEntries(Object.entries(WEARKIT.SETS).map(([k, s]) => [k, { name: s.name, pack: s.look.pack || 'none', legs: s.look.legs }]))]")
            names = ["none", *looks]
            for n in names:
                d = take(n); L = d["out"]
                if n != "none" and not any(q["slot"].startswith("a_knee") for q in L): L += take(n, {"fit": "slim"}, ["a_kneeL", "a_kneeR"])["out"]  # loose trousers hide the knees
                w = take(n, {"pack": "shell_"}, ["a_back", "sling"])
                for q in w["out"]: q["slot"] = "backp" if q["slot"] == "a_back" else q["slot"]
                helms[n] = {**d["helm"], "z": round(w["z"], 4), **looks.get(n, {})}; tri = write(f"sets/{n}", L + w["out"])
                write(f"rigs/{n}", [{**q, "slot": r} for r in rigs for q in take(n, {"rig": r}, ["rig"])["out"]])
                print(n, tri, "triangles,", len(d["helm"]["moves"]), "moving parts", flush=True)
            P = []; Q = []
            for k in packs: d = take("monolith", {"pack": k}, ["pack"]); helms.setdefault("packs", {})[k] = round(d["z"], 4); P += [{**q, "slot": k} for q in d["out"]]
            for k in fits: Q += [{**q, "slot": k} for q in take("none", {"fit": k, "legs": "linen"}, ["fit"])["out"]] + [{**q, "slot": k + "_p"} for q in take("siege", {"fit": k, "legs": "linen"}, ["fit"])["out"]]
            write("packs", P); write("fits", Q)
            helms["round"] = g.evaluate("WEARKIT.roundTable()"); helms["names"] = g.evaluate("Object.fromEntries(['PACKS','RIGS','FITS2'].map(k => [k, Object.fromEntries(Object.entries(WEARKIT[k]).map(([q, v]) => [q, v[0]]))]))")
            more = ["hpl", "hsub", "hgry", "hsnd", "hsnk", "holv", "holk", "hnvy", "hbone", "hrst", "hirn", "hred", "horg", "hyel", "hpnk", "hwht", "hgrn", "c_blood", "c_oranged", "c_ochre", "c_pinkd", "c_linen", "c_moss", "c_matt", *{"c_" + v["legs"] for v in looks.values()}]
            for k, m in g.evaluate(PAINTS, more).items(): keep(k, m, {"flip": True, "tint": [1.1, 1.1, 1.1], "glow": [0, 0, 0], "thin": 0})
            b.close()
    finally: s.kill()
    json.dump(helms, open(out + "/helms.json", "w"), separators=(",", ":")); json.dump(mats, open(out + "/mats.json", "w"), separators=(",", ":")); print(len(mats), "materials |", total[0] // 1000, "KB of pieces | errors", errs)
if __name__ == "__main__": main(*sys.argv[1:])
