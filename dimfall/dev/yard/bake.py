#!/usr/bin/env python3
"""Fetch the pictures the yard needs out of the game:  python3 dimfall/dev/yard/bake.py YARD_DIR
Adds to YARD_DIR/tex.json, so the ones already there stay."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from playwright.sync_api import sync_playwright
import run as R
WANT = "hgry hsub hedge hpl hptl hcrm hred hyel hash hstl hirn hrst hrubb hrubbs hsnd holv horg gorg hlac hciv hbone c_matt c_webbing c_sacking c_leather c_char fhptl fhgry fwood frustwool fc_sacking fholv fhash fhrst fc_char fc_leather vehink vehink2 vehscr".split()
def main(out):
    s = R.serve(R.GAME, 8161); errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [300, 200], errs); g.goto("http://localhost:8161/index.html"); g.wait_for_function("window.GAME", timeout=180000); g.add_script_tag(path=HERE + "/paints.js")
            d = g.evaluate("""names => { const o = {}; for (const n of names) { if (!PAINT[n]) continue; const im = PAINT[n](), c = im.image || im; let k = c; if (!c.toDataURL) { k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(c.data), c.width, c.height), 0, 0); } o[n] = [k.toDataURL(n === 'vehscr' ? 'image/png' : 'image/jpeg', .86), (MATS[n] || [1])[0], 'ok', c.width]; } return o; }""", WANT); b.close()
    finally: s.kill()
    f = out + "/tex.json"; t = json.load(open(f)); t.update(d); json.dump(t, open(f, "w")); print("baked", {k: v[3] for k, v in d.items()}, "| not there:", [w for w in WANT if w not in d], "|", os.path.getsize(f) >> 10, "KB | errors", errs)
main(sys.argv[1])
