#!/usr/bin/env python3
"""Bake only some sets for the Wardrobe, and join them to what it already has:  python3 dimfall/dev/bake_new.py OUT_DIR HELMS_JSON MATS_JSON set,set,...
HELMS_JSON and MATS_JSON are the two files the Wardrobe has now. Writes sets/, rigs/, tex/ (new ones only), helms.json and mats.json."""
import base64, json, os, sys
from playwright.sync_api import sync_playwright
import run as R, bake_sets as B
def average(mats, dirs):
    """The plain colour of every paint, so that the viewer's colour schemes can shift cloth, glass and lettering without losing the wear on them"""
    from PIL import Image
    for k, m in mats.items():
        f = next((f for f in (f"{d}/{k.replace(':', '_').replace('|', '_')}.png" for d in dirs if d) if os.path.exists(f)), None)
        if not f or m.get("avg") and f != f"{dirs[0]}/{k}.png": continue
        im = Image.open(f).convert("RGBA").resize((32, 32), Image.BOX); px = [q for q in im.getdata() if q[3] > 40] or [(90, 90, 90, 255)]; m["avg"] = [round(sum(q[i] for q in px) / len(px)) for i in range(3)]
def main(out, hj, mj, names):
    for d in ("sets", "tex", "rigs"): os.makedirs(f"{out}/{d}", exist_ok=True)
    helms = json.load(open(hj)); mats = json.load(open(mj)); s = R.serve(R.GAME, 8131); errs = []; new = []
    def write(p, L): open(f"{out}/{p}.json", "w").write("[\n" + ",\n".join(json.dumps(q, separators=(",", ":")) for q in L) + "\n]\n"); return sum(q["tri"] for q in L)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.goto("http://localhost:8131/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true; WEARKIT.SPILL = 1"); g.evaluate(R.HELP); g.evaluate("async()=>{await GAME.go('home');fq(5)}")
            def take(n, extra=None, only=None):
                d = g.evaluate(B.JS, [n, extra or {}, only])
                for k, m in d["mats"].items():
                    if k in mats:
                        if os.environ.get("ALLTEX") and "png" in m: open(f"{out}/{os.environ['ALLTEX']}/{k.replace(':', '_').replace('|', '_')}.png", "wb").write(base64.b64decode(m["png"].split(",")[1]))
                        continue
                    png = m.pop("png"); open(f"{out}/tex/{k.replace(':', '_').replace('|', '_')}.png", "wb").write(base64.b64decode(png.split(",")[1])); mats[k] = m; new.append(k)
                return d
            rigs, looks = g.evaluate("[Object.keys(WEARKIT.RIGS), Object.fromEntries(Object.entries(WEARKIT.SETS).map(([k, s]) => [k, { name: s.name, pack: s.look.pack || 'none', legs: s.look.legs }]))]"); take("none")
            for n in names.split(","):
                d = take(n); L = d["out"]
                if not any(q["slot"].startswith("a_knee") for q in L): L += take(n, {"fit": "slim"}, ["a_kneeL", "a_kneeR"])["out"]
                w = take(n, {"pack": looks[n]["pack"] if looks[n]["pack"] in ("creel", "panes", "vault", "hide") else "shell_"}, ["a_back", "sling"])
                for q in w["out"]: q["slot"] = "backp" if q["slot"] == "a_back" else q["slot"]
                helms[n] = {**d["helm"], "z": round(w["z"], 4), **looks[n]}; tri = write(f"sets/{n}", L + w["out"]); write(f"rigs/{n}", [{**q, "slot": r} for r in rigs for q in take(n, {"rig": r}, ["rig"])["out"]]); print(n, tri, "triangles,", len(d["helm"]["moves"]), "moving parts,", os.path.getsize(f"{out}/sets/{n}.json") // 1000, "KB", flush=True)
            for k, m in g.evaluate(B.PAINTS, [x for x in ["c_" + v["legs"] for v in looks.values()] if x not in mats]).items():
                png = m.pop("png"); open(f"{out}/tex/{k}.png", "wb").write(base64.b64decode(png.split(",")[1])); mats[k] = {"flip": True, "tint": [1.1, 1.1, 1.1], "glow": [0, 0, 0], "thin": 0, **m}; new.append(k)
            # PACKSET=creel,... PACKS_JSON=file: bake packs as well and join them to the viewer's packs.json
            if os.environ.get('PACKSET'):
                P = json.load(open(os.environ['PACKS_JSON']))
                for k in os.environ['PACKSET'].split(','): d = take('monolith', {'pack': k}, ['pack']); helms['packs'][k] = round(d['z'], 4); P = [q for q in P if q['slot'] != k] + [{**q, 'slot': k} for q in d['out']]; print(k, sum(q['tri'] for q in d['out']), 'triangles')
                write('packs', P)
            b.close()
    finally: s.kill()
    average(mats, [out + '/tex'] + os.environ.get('TEXDIRS', '').split(':'))
    json.dump(helms, open(out + "/helms.json", "w"), separators=(",", ":")); json.dump(mats, open(out + "/mats.json", "w"), separators=(",", ":")); print(len(new), "new paints | errors", errs)
if __name__ == "__main__": main(*sys.argv[1:])
