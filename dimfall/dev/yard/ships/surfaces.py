#!/usr/bin/env python3
"""The ships' surfaces: tileable colour, bump and shine for each kind of material.  python3 ships/surfaces.py
Colour is near white on purpose: every plate brings its own paint. In the shine picture green is how rough, blue is how much it is bare metal."""
import numpy as np, os
from PIL import Image
from scipy import ndimage as ndi
H = os.path.dirname(os.path.abspath(__file__)); OUT = H + '/../art/'; N = 512; R = np.random.default_rng(7)
def noise(b=2., sx=1., sy=1., s=None, lo=2.5):  # periodic, 0 to 1. b: how soft, sx and sy: stretch
    r = np.random.default_rng(s); f = np.fft.fft2(r.normal(size=(N, N))); k = np.hypot(np.fft.fftfreq(N)[:, None] * N * sy, np.fft.fftfreq(N)[None] * N * sx); k[0, 0] = 1; a = k ** (-b / 1.); a[k < lo] = 0; v = np.real(np.fft.ifft2(f * a)); v = ndi.zoom(v, 1); q = np.argsort(np.argsort(v.ravel())).reshape(N, N) / (N * N - 1.); return q
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def lines(n, L, s, w=1, ang=None):  # scratches, wrapped round the edges
    r = np.random.default_rng(s); im = np.zeros((N, N))
    for _ in range(n):
        x, y = r.uniform(0, N, 2); a = r.uniform(0, np.pi) if ang is None else r.normal(ang, .16); l = r.exponential(L); t = np.arange(0, l, .5); c = r.normal(0, .0006); X = x + np.cos(a + c * t) * t; Y = y + np.sin(a + c * t) * t; v = r.uniform(.3, 1) * np.sin(np.pi * np.clip(t / max(l, 1), 0, 1)) ** .4
        for o in range(w): np.maximum.at(im, (Y.astype(int) % N, (X.astype(int) + o) % N), v)
    return im
def normal(h, k): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.stack([-gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n * .5 + .5
def save(name, col, h, rough, metal, k=3., q=82):
    f = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); f(col).save(OUT + f's_{name}.webp', quality=q, method=6); f(normal(h, k)).save(OUT + f's_{name}_n.webp', quality=86, method=6); f(np.stack([np.ones_like(h), rough, metal], -1)).save(OUT + f's_{name}_r.webp', quality=78, method=6)
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(a) == 1 or np.ndim(a) == 3 else t)
C = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def paint():
    a, b, c = noise(1.6, s=1), noise(1., s=2), noise(2.2, s=3); run = noise(1.5, sx=.35, sy=3.2, s=4); col = np.ones((N, N, 3)) * .86; col = mix(col, C('#c9c2b4'), st(.5, .85, a) * .5); col = mix(col, C('#8f877a'), st(.62, .95, run) * .5); col *= (.93 + .14 * b)[..., None]
    sc = lines(150, 46, 5); chips = st(.915, .94, noise(1.25, s=6)) * st(.35, .6, noise(2.2, s=7)); edge = ndi.gaussian_filter(chips, 1.2, mode='wrap') * (1 - chips); bare = np.clip(chips + sc * .55, 0, 1); col = mix(col, C('#5a5148'), np.clip(chips, 0, 1)); col = mix(col, C('#7a4a2e'), np.clip(edge * 2.2, 0, 1) * .8); col = mix(col, C('#6f6a62'), sc * .55); pits = st(.975, .99, noise(.6, s=8)); col = mix(col, C('#5b3a28'), pits * .7)
    h = -chips * .8 - sc * .25 + c * 1.6 + b * .10 - pits * .5; save('paint', col, h, np.clip(.50 + .22 * st(.4, .9, a) + .18 * st(.6, .95, run) + chips * .1 - sc * .12, 0, 1), np.clip(bare * .55, 0, 1))
def steel():
    a, g, b = noise(1.7, s=11), noise(.9, sx=.12, sy=3, s=12), noise(1.1, s=13); col = np.ones((N, N, 3)) * .70; col = mix(col, C('#8c8a86'), st(.4, .8, a) * .6); col *= (.86 + .22 * g)[..., None]; col = mix(col, C('#6b5140'), st(.72, .96, a) * st(.3, .8, b) * .6); sc = lines(130, 60, 14); col = mix(col, C('#e6e4df'), sc * .35); h = g * .22 + a * .9 - sc * .2; save('steel', col, h, .30 + .30 * st(.3, .9, a) + .10 * g, .92 - .5 * st(.72, .96, a) * st(.3, .8, b), 2.2)
def gunk():
    a, b, c = noise(1.5, s=21), noise(1., s=22), noise(2., sx=.5, sy=2.4, s=23); col = np.ones((N, N, 3)) * .62; col = mix(col, C('#3a3632'), st(.45, .75, a) * .7); col = mix(col, C('#7b5a40'), st(.70, .9, c) * .55); col *= (.85 + .3 * b)[..., None]; h = a * .8 + b * .45; save('gunk', col, h, np.clip(.62 - .36 * st(.55, .85, a) + .15 * b, 0, 1), np.clip(.55 - .4 * st(.7, .9, c), 0, 1), 3.)
def rust():
    a, b, c = noise(1.35, s=31), noise(.8, s=32), noise(1.9, sx=.5, sy=2.6, s=33); col = np.zeros((N, N, 3)) + C('#7d4a2c'); col = mix(col, C('#a8683a'), st(.55, .8, a)); col = mix(col, C('#432a1f'), st(.5, .2, a)); col = mix(col, C('#b98a5c'), st(.8, .97, c) * .5); col *= (.78 + .42 * b)[..., None]; fl = st(.5, .54, noise(1.2, s=34)); save('rust', col * 1.25, a * 1.1 + b * .9 + fl * .7, .78 + .18 * b, .18 * st(.5, .2, a), 3.4)
def ceram():
    a, b = noise(1.9, s=41), noise(1., s=42); yy, xx = np.mgrid[:N, :N]; wv = .5 + .25 * np.sin(xx * 2 * np.pi * 64 / N) * np.sin(yy * 2 * np.pi * 64 / N); col = np.ones((N, N, 3)) * .93; col = mix(col, C('#d3cdbf'), st(.5, .9, a) * .6); run = noise(1.6, sx=.35, sy=3.4, s=43); col = mix(col, C('#9a8f7e'), st(.74, .98, run) * .5); cr = lines(16, 150, 44); col = mix(col, C('#6d655b'), cr * .5); save('ceram', col, a * .5 + wv * .05 - cr * .3, .30 + .24 * st(.4, .9, a) + .2 * st(.74, .98, run), np.zeros((N, N)) + .02, 1.8)
def lacq():
    a, b = noise(1.9, s=51), noise(1., s=52); sc = lines(60, 70, 53); col = np.ones((N, N, 3)) * .9; col = mix(col, C('#a89c8a'), st(.7, .98, a) * .35); col = mix(col, C('#ffffff'), sc * .3); pl = st(.93, .95, noise(1.5, s=54)) * st(.5, .7, a); col = mix(col, C('#6a5f52'), pl); save('lacq', col, a * .28 - pl * .6 - sc * .08, .13 + .2 * st(.6, .95, a) + pl * .4 + sc * .1, np.zeros((N, N)) + .25, 2.)
def cloth():
    a, b = noise(1.6, s=61), noise(.9, s=62); yy, xx = np.mgrid[:N, :N]; w = .5 + .5 * np.sin(xx * 2 * np.pi * 96 / N) * np.sin(yy * 2 * np.pi * 96 / N); f = noise(2., sx=2., sy=.6, s=63); col = np.ones((N, N, 3)) * .74; col *= (.72 + .35 * f + .12 * w)[..., None]; col = mix(col, C('#5b5044'), st(.6, .9, a) * .5); save('cloth', col, f * 3.2 + w * .2, .9 + .08 * b, np.zeros((N, N)), 3.)
def ground():  # the pad: cast slabs, tyre marks, paint, and where the water lies
    a, b, c = noise(1.8, s=71), noise(1., s=72), noise(2.1, s=73); col = np.zeros((N, N, 3)) + C('#6d6a63'); col = mix(col, C('#54514b'), st(.45, .75, a) * .8); col *= (.82 + .34 * b)[..., None]; oil = st(.9, .97, noise(1.9, s=74)); col = mix(col, C('#1e1c1a'), oil * .8); crk = np.abs(noise(1.7, s=75) - .5); crk = st(.006, .001, crk); col = mix(col, C('#2a2724'), crk * .8); h = a * .5 + b * .7 - crk * 1.2; save('pad', col, h, np.clip(.80 - oil * .5, 0, 1), np.zeros((N, N)), 2.6)
if __name__ == '__main__':
    for f in (paint, steel, gunk, rust, ceram, lacq, cloth, ground): f()
    for n in 'paint steel gunk rust ceram lacq cloth pad'.split(): print(n, [os.path.getsize(OUT + f's_{n}{e}.webp') // 1024 for e in ('', '_n', '_r')], 'KB')
    o = Image.new('RGB', (8 * 256, 768)); [o.paste(Image.open(OUT + f's_{n}{e}.webp').resize((256, 256)), (i * 256, j * 256)) for i, n in enumerate('paint steel gunk rust ceram lacq cloth pad'.split()) for j, e in enumerate(('', '_n', '_r'))]; o.save('/tmp/dimfall/surf.jpg')
