#!/usr/bin/env python3
"""Work out how hidden every corner of every ship is, by looking out from it in all directions, and write ships/shade.js.  python3 ships/shade.py [tug ...]
Run it again whenever a ship's shape changes. If the count does not match, the page simply draws the ship without it."""
import sys, os, time, subprocess, base64, json, re, numpy as np
from playwright.sync_api import sync_playwright
import embreex.rtcore_scene as rs, embreex.mesh_construction as mc
Y = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = Y + '/ships/shade.js'; have = {}
if os.path.exists(OUT): have = dict(re.findall(r'(\w+): "([^"]*)"', open(OUT).read()))
JS = [f for f in ('three.min.js', 'shipart.js', 'shipkit.js', 'shipparts.js', 'diverstuff.js', 'shiprooms.js', 'diverin.js', 'worlds.js', 'campkit.js', 'yachtin.js', 'landerin.js', 'tugin.js', 'shiptug.js', 'shipdiver.js', 'shipyacht.js', 'shiplander.js', 'divercamp.js') if os.path.exists(Y + '/' + f)]
open(Y + '/_shade.html', 'w').write('<body>' + ''.join(f'<script src="{f}"></script>' for f in JS) + '''<script>const b64=a=>{const u=new Uint8Array(a.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};window.get=k=>{const K=SHIPKIT.begin(SHIPS[k].seed);SHIPS[k].build(K);const P=[],N=[],I=[],S=[],Q=[];let at=0;for(const n in K.parts)for(const m in K.parts[n].bins){const b=K.parts[n].bins[m],solid=!/^(lit_|beam_|room|glass|fx_)/.test(m);P.push(...[]);for(const v of b.p)P.push(v);for(const v of b.n)N.push(v);for(let q=0;q<b.p.length/3;q++)Q.push(/^i_/.test(m)?1:0);if(solid)for(const i of b.i)I.push(i+at);at+=b.p.length/3}return [b64(new Float32Array(P)),b64(new Float32Array(N)),b64(new Uint32Array(I)),b64(new Uint8Array(Q))]};window.names=Object.keys(SHIPS)</script>''')
s = subprocess.Popen([sys.executable, '-m', 'http.server', '8396', '--directory', Y], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.5)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page(); g.on('pageerror', lambda e: print('ERROR', e)); g.goto('http://localhost:8396/_shade.html')
        for k in sys.argv[1:] or g.evaluate('names'):
            t = time.time(); P, N, I, Q = [np.frombuffer(base64.b64decode(x), d) for x, d in zip(g.evaluate('k=>get(k)', k), (np.float32, np.float32, np.uint32, np.uint8))]; P = P.reshape(-1, 3); N = N.reshape(-1, 3); I = I.reshape(-1, 3).astype(np.int32)
            V = np.concatenate([P, np.float32([[-90, 0, -90], [90, 0, -90], [90, 0, 90], [-90, 0, 90]])]); F = np.concatenate([I, np.int32([[0, 1, 2], [0, 2, 3]]) + len(P)]); sc = rs.EmbreeScene(); mc.TriangleMesh(sc, V.astype(np.float32), F)
            key = np.concatenate([np.round(P * 500), np.round(N * 12)], 1).astype(np.int64); _, ia, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); p0, n0 = P[ia], N[ia]; R = 72; acc = np.zeros(len(p0)); rng = np.random.default_rng(3); MAXD = 5.
            a = np.where(np.abs(n0[:, 1:2]) < .9, [[0, 1, 0]], [[1, 0, 0]]); tx = np.cross(a, n0); tx /= np.linalg.norm(tx, axis=1, keepdims=True) + 1e-9; ty = np.cross(n0, tx)
            for i in range(R): u = (i + .5) / R; r = np.sqrt(u); ph = i * 2.39996 + rng.uniform(0, 6.283, len(p0)); d = tx * (r * np.cos(ph))[:, None] + ty * (r * np.sin(ph))[:, None] + n0 * np.sqrt(1 - u); o = p0 + n0 * .012 + d * .004; dist = np.full(len(p0), MAXD, np.float32); h = sc.run(o.astype(np.float32), d.astype(np.float32), dist, query='DISTANCE'); acc += np.where(h >= MAXD * .999, 1, np.clip(h / MAXD, 0, 1) ** .6 * .75)
            ao = acc / R; ao = (np.clip((ao - .02) / .72, 0, 1) ** .72)[inv.ravel()]; ao = np.where(Q > 0, .40 + .60 * ao, ao); q = np.round(ao * 31).astype(np.uint8) * 8; have[k] = base64.b64encode(q.tobytes()).decode(); print(k, len(P), 'corners,', len(F), 'triangles, shade', round(float(ao.mean()), 2), f'{time.time() - t:.0f} s')
        b.close()
finally: s.kill(); os.remove(Y + '/_shade.html')
open(OUT, 'w').write('// Made by ships/shade.py: how open to the sky each corner is, 0 to 255, in the order the ship is built\nconst SHIPSHADE = (L => { const o = {}; for (const k in L) { const s = atob(L[k]), a = o[k] = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); } return o; })({ ' + ', '.join(f'{k}: "{v}"' for k, v in have.items()) + ' });\n'); print(os.path.getsize(OUT) // 1024, 'KB')
