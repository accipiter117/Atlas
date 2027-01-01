#!/usr/bin/env python3
"""No holes in the top of anybody's head:  python3 dimfall/dev/crowns.py [quick]
Looks straight down on every hat with every haircut, helmets shut and open, and measures how high the thing it sees is. A crown is highest
in the middle or near it, so a middle that lies lower than the ring round it is a hole. Run it whenever a helmet, hat, suit or haircut is added.
"quick" tries three haircuts instead of all of them. checks.py runs the quick one."""
import sys
from playwright.sync_api import sync_playwright
import run as R
LIMIT = 6 # millimetres the middle may lie below the ring
FINE = {"conem", ("jnk", "up"), ("lgn", "up"), ("legion", "up")} # a shallow dish with a floor in it, a grille folded up on top, and an eyepiece folded up on top
OPEN = {"bare", "band", "headset", "half_", "exo_", "weld", "courier", ("vigl", "up")} # hair is meant to show on top
JS = r"""async ([quick, only]) => { const G = GAME, T = THREE; await G.go('home'); G.HU && (G.HU.rest = 1e9); fq(5); const W = 64, B = .07, rn = new T.WebGLRenderer({ antialias: false }), tg = new T.WebGLRenderTarget(W, W, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), cam = new T.OrthographicCamera(-B, B, B, -B, 0, 1), px = new Uint8Array(W * W * 4), sc = new T.Scene(), out = [];  cam.layers.enableAll();
  sc.overrideMaterial = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float d; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); d = -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying float d; void main(){ float v = clamp(1. - d / .5, 0., 1.) * 255.; gl_FragColor = vec4(floor(v) / 255., fract(v), 0., 1.); }' });
  const hats = only || CLOTHES.head.slice(1).map(q => q[0]), hairs = CLOTHES.hair.slice(1).map(q => q[0]), some = quick ? ['bald', 'afro', 'bun'] : ['bald', ...hairs.filter(h => h !== 'bald')];
  for (const head of hats) for (const hair of head === 'bare' ? hairs : some) for (const visor of WEARKIT.HELMS[head] || head === 'splitf' ? ['down', 'up'] : ['down']) {
    Object.assign(G.Own.look, ISSUE, { head, hair, visor, face: 'bare', rig: 'none', pack: 'none', beard: 'none' }); G.dressMe(); for (const k in G.me.guns) G.me.guns[k].visible = false; G.S.pitch = 0; fq(2, .05); G.dry = false; G.frame(.01); G.dry = true;
    const g = G.me.root, h = G.me.head, up = g.parent; g.updateMatrixWorld(true); const s = G.me.sc || 1, at = h.localToWorld(new T.Vector3(0, .4, .0)), dn = h.localToWorld(new T.Vector3(0, 0, 0)), fw = h.localToWorld(new T.Vector3(0, .4, -1)).sub(at);
    cam.position.copy(at); cam.up.copy(fw.normalize()); cam.lookAt(dn); cam.updateMatrixWorld(true); const seen = g.visible; g.visible = true; sc.add(g); rn.setRenderTarget(tg); rn.setClearColor(0, 1); rn.clear(); rn.render(sc, cam); rn.readRenderTargetPixels(tg, 0, 0, W, W, px); up.add(g); g.visible = seen;
    const rows = []; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = (i + .5) / W * 2 * B - B, y = (j + .5) / W * 2 * B - B, k = (j * W + i) * 4; rows.push([x, y, 500 * (px[k] + px[k + 1] / 255) / 255 - 100]); }
    let worst = -99; for (const cx of [-.012, 0, .012]) for (const cy of [-.036, -.024, -.012, 0, .012, .024]) { const mid = [], ring = []; for (const [x, y, z] of rows) { const r = Math.hypot(x - cx, y - cy); if (r < .008) mid.push(z); else if (r > .012 && r < .036) ring.push([Math.atan2(y - cy, x - cx), z]); } mid.sort((a, b) => a - b); const m = mid[mid.length >> 1], arc = Array.from({ length: 8 }, (_, a) => Math.max(...ring.filter(q => (((q[0] + Math.PI) / 6.2832 * 8) | 0) === a).map(q => q[1]))); worst = Math.max(worst, arc.sort((a, b) => a - b)[1] - m); }
    out.push([head, hair, visor, +worst.toFixed(1), +rows[W * (W >> 1) + (W >> 1)][2].toFixed(0), rows.filter((q, i) => i % 7 === 0 && Math.hypot(q[0], q[1]) < .062).map(q => Math.round(q[2]))]); }
  return out; }"""
def look(quick=False, only=None):
    errors = []; s = R.serve(R.GAME, 8126)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=R.ARGS); g = R.page(b, [240, 160], errors); g.goto("http://localhost:8126/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP); out = g.evaluate(JS, [quick, only]); b.close()
    finally: s.kill()
    bad = [q for q in out if q[3] > LIMIT and q[0] not in FINE and (q[0], q[2]) not in FINE or q[4] < 200]
    first = {}; through = []
    for q in out:
        a = first.setdefault((q[0], q[2]), q); n = sum(y - x > 3 for x, y in zip(a[5], q[5]))
        if q[0] not in OPEN and (q[0], q[2]) not in OPEN and n > 1: through.append((q[0], q[1], q[2], n))
    return out, bad, through, errors
if __name__ == "__main__":
    only = [a for a in sys.argv[1:] if a != "quick"] or None; out, bad, through, errors = look("quick" in sys.argv, only)
    if only: print(*[" ".join(map(str, q[:5])) for q in out][:60], sep="\n")
    print(f"crowns: {len(out)} looked at,", f"HOLES: {[q[:4] for q in bad]}" if bad else "no holes", "| hair through the hat:", through or "none", "| errors", errors or "none")
