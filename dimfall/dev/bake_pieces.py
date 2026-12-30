#!/usr/bin/env python3
"""Take the picture of every piece of armour, for the bag:  python3 dimfall/dev/bake_pieces.py
Writes art/pieces.webp, one square each in the order of PIECE (pieces.js). Run it again when a set is added or changes."""
import base64, io, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright
import run as R
CELL, COLS = 128, 20
MAIN = open(R.GAME + "/main.js").read().replace("powerPreference: 'high-performance' });", "powerPreference: 'high-performance' }); window.GLX = gl;", 1).replace("window.GAME = {", "window.MATF = material; window.GAME = {", 1)
JS = """() => { const T = THREE, W = 320, mats = {}, db = { value: new T.Vector2(3.6, 9) }, dv = { value: new T.Vector4() }, mk = n => mats[n] || (mats[n] = MATF(n, { dyn: 1, tint: 1.5, db, dv })), rt = new T.WebGLRenderTarget(W, W), c = document.createElement('canvas'), x = (c.width = c.height = W, c.getContext('2d')), buf = new Uint8Array(W * W * 4);
  window.PIC = n => { const s = PIECE[n].slot, g = pieceModel(n, mk), h = new T.Group(), k = new T.Group(), sc = new T.Scene(); g.rotation.x = Math.PI / 2; const u = new T.Group(); u.add(g); u.rotation.z = Math.PI; h.add(u); h.rotation.y = /R$/.test(s) ? .45 : /^a_(chest|belly|hips|neck|back)$/.test(s) ? .2 : -.45; k.add(h); k.rotation.x = .1; sc.add(k); sc.updateMatrixWorld(true); const b = new T.Box3().setFromObject(k), m = b.getCenter(V3()), q = b.getSize(V3()), r = Math.max(q.x, q.y) * .53, cam = new T.OrthographicCamera(-r, r, r, -r, .1, 20); cam.position.set(m.x, m.y, m.z + 6); cam.lookAt(m); cam.updateMatrixWorld(true);
    k.traverse(o => { if (o.isMesh) o.layers.enable(0); }); const was = GLX.getRenderTarget(), a0 = GLX.getClearAlpha(), c0 = GLX.getClearColor(new T.Color()); GLX.setRenderTarget(rt); GLX.setClearColor(0, 0); GLX.clear(true, true, true); GLX.render(sc, cam); GLX.readRenderTargetPixels(rt, 0, 0, W, W, buf); GLX.setRenderTarget(was); GLX.setClearColor(c0, a0); const d = x.createImageData(W, W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const p = ((W - 1 - j) * W + i) * 4, o = (j * W + i) * 4; for (let e = 0; e < 3; e++) d.data[o + e] = Math.min(255, 265 * Math.pow(buf[p + e] / 255 * 2, .58)); d.data[o + 3] = buf[p + 3] > 8 ? 255 : 0; } x.putImageData(d, 0, 0); return c.toDataURL('image/png'); }; return Object.keys(PIECE); }"""
s = R.serve(R.GAME, 8131); errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [400, 300], errs); g.route("**/main.js*", lambda r: r.fulfill(body=MAIN, content_type="text/javascript")); g.goto("http://localhost:8131/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop = true")
        names = g.evaluate(JS); only = int(os.environ.get("N", len(names))); S = Image.new("RGBA", (CELL * COLS, CELL * ((len(names) + COLS - 1) // COLS)), (0, 0, 0, 0))
        for i, n in enumerate(names[:only]):
            m = Image.open(io.BytesIO(base64.b64decode(g.evaluate("n => PIC(n)", n).split(",")[1]))).convert("RGBA").resize((CELL - 8, CELL - 8), Image.LANCZOS); S.paste(m, (i % COLS * CELL + 4, i // COLS * CELL + 4))
        b.close()
finally: s.kill()
os.makedirs(R.GAME + "/art", exist_ok=True); f = R.GAME + "/art/pieces.webp"; S.save(f, quality=78, method=6); print(len(names), "pieces,", os.path.getsize(f) // 1000, "KB | errors", errs)
