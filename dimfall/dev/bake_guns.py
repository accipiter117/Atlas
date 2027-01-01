#!/usr/bin/env python3
"""Take the weapons out of the game for the viewer:  python3 dimfall/dev/bake_guns.py OUT_DIR
Writes vendor/guns.js (the game's own gun building code, so any part can be fitted live), guns.json (materials) and tex/gun_*.png."""
import base64, json, os, re, sys
from playwright.sync_api import sync_playwright
import run as R
G = R.GAME; src = lambda f: open(f"{G}/{f}").read()
def cut(t, a, b): i = t.index(a); return t[i:t.index(b, i)]
NEW = ["ordkit.js", "ordissue.js", "ordyard.js", "ordstreet.js", "ordrelic.js", "ordparts.js", "ordmove.js"]
def code():
    p, d, m = src("people.js"), src("dyes.js"), src("main.js")
    parts = ["const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PAINT = {}, MATS = {}, PATTERN = {}, KIT = {}, LAMPS = {}, Own = { mode: {}, hands: [] }; let PART = 'body'; const rng = () => () => 0, dirty = c => c, canvas = () => null, fill = () => () => 0, text = () => 0;",
        cut(p, "function lathe(", "const boxG"), "const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);",
        # one mesh for each material of each part, so the parts can come apart
        "function fuse(group) { const by = new Map(); for (const m of [...group.children]) { if (!m.isMesh) continue; m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix), k = m.userData.part + '|' + m.material.uuid; if (!by.has(k)) by.set(k, [m.material, m.userData.part, []]); by.get(k)[2].push(g); group.remove(m); m.geometry.dispose(); } for (const [mat, part, gs] of by.values()) { const o = { position: [], normal: [], uv: [] }, idx = []; for (const g of gs) { const b = o.position.length / 3; for (const k in o) for (const v of g.attributes[k].array) o[k].push(v); for (const v of g.index.array) idx.push(v + b); g.dispose(); } const n = new THREE.BufferGeometry(); for (const k in o) n.setAttribute(k, new THREE.Float32BufferAttribute(o[k], k === 'uv' ? 2 : 3)); n.setIndex(idx); const q = new THREE.Mesh(n, mat); q.userData.part = part; group.add(q); } }",
        cut(src("kit.js"), "const GUNS = {", "const SIL ="), src("arsenal.js"), src("armoury.js"), cut(src("mods.js"), "const FITS_WORD", "function makeMods"), cut(d, "const GUNPAINT", "PATTERN.grain"), cut(d, "const GUNTEX", "if (!PAINT.never") if "if (!PAINT.never" in d else d[d.index("const GUNTEX"):],
        src("feed.js")[src("feed.js").index("// Rounds you can see."):], src("gunsmith.js").replace("root.add(q); return q;", "q.userData.part = PART; root.add(q); return q;"), src("gunart.js"), src("optics.js"), src("gunrefit.js"), src("irons.js"), src("attach.js"), *[src(f) for f in NEW], src("gunnoise.js"), src("ordnoise.js"), src("bladenoise.js"), src("bladenoise2.js"), src("gunplay.js"),
        "for (const k in BODYART) { const f = BODYART[k]; BODYART[k] = a => { PART = 'body'; a.back = () => { PART = 'body'; }; f(a); }; } { const b = barart, m = magart, u = under, s = sightart, l = silart; barart = (...a) => { PART = 'barrel'; return b(...a); }; magart = (...a) => { PART = 'mag'; m(...a); PART = 'stock'; }; under = (...a) => { PART = 'under'; u(...a); }; sightart = (...a) => { PART = 'sight'; const r = s(...a); PART = 'lamp'; return r; }; silart = (...a) => { PART = 'muzzle'; return l(...a); }; }",
        "window.ARMOURY = { GUNS, KINDS, PARTS, FR, SILS, WORD: { ...FITS_WORD, paint: 'Finish', furn: 'Furniture' }, make: (k, M, B, live) => gunModel(k, M, B, live ? 1 : false, 0), tick: ironTick, mag: magMove, sound: GUNSND, steel: BLADESND, moves: k => !!POSE[k], fits: (...a) => fits(...a), partName: (...a) => partName(...a), gunOf: (...a) => gunOf(...a), STATS, quiet: (k, B) => { const g = gunOf(k, B); return { ...g, quiet: SILS.test(B.muzzle) && fits(k, 'muzzle', B.muzzle) ? g.hush : g.loud }; } };"]
    return "// The gun workshop, taken straight from the game by dev/bake_guns.py\n(() => {\n" + "\n;\n".join(q.replace("'use strict';", "") for q in parts) + "\n})();\n"
NAMES = """() => { const s = new Set(), M = n => { s.add(n); return M[n] || (M[n] = new THREE.MeshBasicMaterial()); }; for (const k of MELEE.ORDER) MELEE.make(k, M, 0, 0, () => Object.assign(new THREE.MeshBasicMaterial(), { uniforms: { uEmis: { value: new THREE.Vector3() } } })); /* the close weapons borrow from the same shelf */ for (const f in MELEE.FIN) if (f !== 'made') M(f); for (const k in GUNS) { gunModel(k, M, {}); gunModel(k, M, {}, 1); for (const p in PARTS) for (const o in PARTS[p][1]) if (o !== 'std' && fits(k, p, o)) gunModel(k, M, { [p]: o }, 1); } return [...s]; }"""
DRAW = """([names, src]) => { const o = {}; for (const n of names) { const s = src[n] || n; if (!PAINT[s]) continue; const im = PAINT[s](), c = im.image || im; o[n] = { png: c.toDataURL('image/png'), spec: (MATS[s] || [1, .5])[1] }; } return o; }"""
def main(out):
    m = src("main.js"); table = lambda a: dict(re.findall(r"(\w+): ('\w+'|\[[^\]]*\])", m[m.index(a):m.index("}", m.index(a))])); alias = {k: v.strip("'") for k, v in table("src = { gunwood").items()}; glow = {k: json.loads(re.sub(r"(?<![\d])\.", "0.", v)) for k, v in table("GLOW = { ").items()}; shine = {k: json.loads(re.sub(r"(?<![\d])\.", "0.", v))[1] for k, v in table("GUNMAT = { steel").items()}
    os.makedirs(out + "/vendor", exist_ok=True); open(out + "/vendor/guns.js", "w").write(code()); s = R.serve(G, 8132); errs = []; mats = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [300, 200], errs); g.goto("http://localhost:8132/index.html"); g.wait_for_function("window.GAME", timeout=180000); g.evaluate("GAME.stop = true"); names = g.evaluate(NAMES); ord_ = g.evaluate("ORDGLOW"); g.evaluate("for (const n in ORDGLOW) if (!PAINT[n]) PAINT[n] = PAINT.white")
            for n, q in g.evaluate(DRAW, [names, alias]).items():
                open(f"{out}/tex/gun_{n}.png", "wb").write(base64.b64decode(q["png"].split(",")[1])); hot = glow.get(n) if n in alias or n in ("tritium", "amber", "gunad") else ord_.get(n)
                mats[n] = {"spec": shine.get(n, q["spec"]), "tint": [.02] * 3 if hot else [1.3] * 3, "glow": hot or [0, 0, 0], "thin": 0, "flip": True}
            print(len(names), "materials, no picture for", [n for n in names if n not in mats]); b.close()
    finally: s.kill()
    json.dump(mats, open(out + "/guns.json", "w"), separators=(",", ":")); print("errors", errs, os.path.getsize(out + "/vendor/guns.js") // 1000, "KB of code")
if __name__ == "__main__": main(*sys.argv[1:])
