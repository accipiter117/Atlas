#!/usr/bin/env python3
"""Cut every creature and write art/fauna.webp (their skins, one sheet) and art/faunadata.js (their shapes).
python3 dev/fauna/pack.py [names]   With names, only those are cut again: the rest come from the store in /tmp/fauna."""
import sys, os, json, base64, pickle, time, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); game = os.path.dirname(os.path.dirname(here)); STORE = '/tmp/fauna'; SHEET = 2048
import kit, all as ALL
def cut(n):
    t = time.time(); b = ALL.BEASTS[n](); r = dict(bones=b.bones, size=b.size, lod=[kit.finish(b, f) for f in (False, True)]); pickle.dump(r, open(f'{STORE}/{n}.pkl', 'wb')); return f"{n}: {len(r['lod'][0]['f'])} and {len(r['lod'][1]['f'])} triangles, skin {b.size}, {time.time() - t:.0f} s"
def col(a):  # differences, low bytes then high bytes: the same numbers, but they squeeze far better on the way down the wire
    d = np.diff(a.astype(np.int64).ravel(order='F'), prepend=0); return d
def b16(d): u = (d & 0xffff).astype(np.uint16); return (u & 255).astype(np.uint8).tobytes() + (u >> 8).astype(np.uint8).tobytes()
def b8(d): return (d & 255).astype(np.uint8).tobytes()
def main(names):
    os.makedirs(STORE, exist_ok=True); todo = [n for n in ALL.BEASTS if n in names or not names or not os.path.exists(f'{STORE}/{n}.pkl')]
    with ProcessPoolExecutor(min(4, os.cpu_count() or 2)) as ex: [print(s, flush=True) for s in ex.map(cut, todo)]
    R = {n: pickle.load(open(f'{STORE}/{n}.pkl', 'rb')) for n in ALL.BEASTS}; J = sorted([(l['img'].shape[0], n, i) for n, r in R.items() for i, l in enumerate(r['lod'])], reverse=True); im = Image.new('RGB', (SHEET, SHEET), (60, 52, 46)); free = [(0, 0, SHEET, SHEET)]; at = {}
    for s, n, i in J:  # biggest first, into the tightest hole left
        k = min((f for f in free if f[2] >= s and f[3] >= s), key=lambda f: (min(f[2], f[3]) - s, f[1], f[0]), default=None); assert k, ('the sheet is full at', n); free.remove(k); x, y, w, h = k; at[n, i] = (x, y, s); im.paste(Image.fromarray(R[n]['lod'][i]['img']), (x, y))
        if w - s >= h - s: free += [(x + s, y, w - s, h), (x, y + s, s, h - s)]
        else: free += [(x, y + s, w, h - s), (x + s, y, w - s, s)]
        free = [f for f in free if f[2] > 7 and f[3] > 7]
    im.save(game + '/art/fauna.webp', quality=82, method=6); O = {}
    for n, r in R.items():
        L = []
        for i, l in enumerate(r['lod']):
            x, y, s = at[n, i]; lo = l['v'].min(0); sc = float((l['v'].max(0) - lo).max() / 8191); uv = (l['uv'] * s + [x, y]) / SHEET; uv[:, 1] = 1 - uv[:, 1]; w = (np.round(l['bw'] * 51) * 5).astype(int)
            f = l['f']; raw = b16(col(np.round((l['v'] - lo) / sc))) + b16(col(np.minimum(np.round(uv * 8192) * 8, 65535))) + b16(col(f)[0:]) + b8(col(np.round(l['n'] * 31) * 4)) + b8(col(np.round(l['ao'] * 15) * 17)) + b8(col(l['bi'])) + b8(col(w[:, :2])); L.append(dict(n=len(l['v']), f=len(f), lo=np.round(lo, 6).tolist(), s=sc, d=base64.b64encode(raw).decode()))
        O[n] = dict(b=[[q[0]] + [np.round(v, 5).tolist() for v in q[1:]] for q in r['bones']], lod=L)
    open(game + '/art/faunadata.js', 'w').write('// Made by dev/fauna/pack.py. Do not edit\nFAUNAART.got(' + json.dumps(O, separators=(',', ':')) + ');\n')
    import gzip; d = open(game + '/art/faunadata.js', 'rb').read(); print('skins', os.path.getsize(game + '/art/fauna.webp') // 1024, 'KB, shapes', len(d) // 1024, 'KB,', len(gzip.compress(d)) // 1024, 'KB on the wire')
if __name__ == '__main__': main(sys.argv[1:])
