# Paints Conquest's pixel-art Earth (art/earth.png) in the Woodland world map style: the same
# water, grass, sand and snow palette as Root's world painter, with Root's Sprite Forge mountain
# and tree pieces (MIT, accipiter117) stood on the land. One art pixel per map unit; light from
# the top left. Run after build_map.py: python3 tools/paint_map.py <folder of extracted sheets>
import json, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage

SHEETS = sys.argv[1]
E = json.load(open('data/earth.json'))
W, H = E['w'], E['h']
tmap = np.array(Image.open('art/territories.png'))
land = tmap > 0
rs = np.random.RandomState(7)
ys, xs = np.mgrid[0:H, 0:W]
lon = E['lon0'] + (xs + .5) / W * 360
lat = E['lat0'] - (ys + .5) / H * (E['lat0'] - E['lat1'])
def px(lo, la): return (lo - E['lon0']) / 360 * W, (E['lat0'] - la) / (E['lat0'] - E['lat1']) * H
def noise(gw, gh, order=3):
    return ndimage.zoom(rs.uniform(0, 1, (gh, gw)), (H / gh, W / gw), order=order)[:H, :W]
def fbm(base, octs=4):
    s = np.zeros((H, W)); a = 1; t = 0
    for o in range(octs):
        s += a * noise(base * 2 ** o, max(2, int(base * 2 ** o * H / W))); t += a; a *= .5
    return s / t
def hexc(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def pal(*cs): return np.array([hexc(c) for c in cs], np.float32)

n1, n2, n3, n4 = fbm(24), fbm(40), fbm(90, 3), fbm(160, 2)
dither = rs.uniform(0, 1, (H, W))
seaD = ndimage.distance_transform_edt(~land)
landD = ndimage.distance_transform_edt(land)

def blob(spots, jit=.6):
    v = np.full((H, W), -9.0)
    for lo, la, rl, rb in spots:
        v = np.maximum(v, 1 - np.sqrt(((lon - lo) / rl) ** 2 + ((lat - la) / rb) ** 2))
    return v + (n2 - .5) * jit * 2 + (n4 - .5) * .7
desert = blob([(10, 23, 26, 9), (47, 22, 12, 7), (58, 30, 9, 4), (71, 27, 4.5, 3), (83, 39, 8, 3), (104, 43, 11, 4),
               (130, -25, 14, 7), (-70, -23, 2.5, 6), (46, 7, 6, 4), (17, -24, 5, 6)])
dry = blob([(-113, 34, 7, 5), (-68, -44, 5, 7), (65, 46, 16, 5), (-102, 40, 6, 8), (35, 15, 12, 4), (133, -21, 18, 9),
            (100, 38, 18, 7), (-40, -10, 4, 5), (75, 21, 6, 5), (20, -18, 10, 5)])
rain = blob([(-62, -4, 14, 8), (20, 0, 11, 5), (115, 0, 22, 8), (-85, 13, 6, 6), (-5, 7, 10, 3), (100, 15, 6, 8), (145, -6, 6, 4), (49, -18, 2, 6)])
late = lat + (n1 - .5) * 6
tundra = (late > 66) | ((late > 60) & (lon > 120)) | ((late > 59) & (lon < -60) & (lon > -100))
ice = ((tmap == 3) & (seaD > 10)) | (late > 79)
boreal = ~tundra & (late > 50) & ((lon < -50) | (lon > 0))
trop = np.abs(lat) < 20

# mountain ranges: (look, snow, size bias, [(lon,lat)...])
RANGES = [
 ('blue', 'cap', 1, [(-152, 62), (-146, 61.5), (-140, 61)]), ('blue', 'snow', 0, [(-156, 68), (-148, 68.5), (-142, 69)]),
 ('blue', 'cap', 1, [(-128, 58), (-122, 53), (-116, 49), (-112, 45), (-108, 41), (-106, 37), (-107, 33)]),
 ('kestrel', 'cap', 0, [(-122, 47), (-121, 42), (-119, 37)]), ('amell', 'bare', 0, [(-106, 28), (-103, 24), (-100, 20), (-97, 17)]),
 ('hill', 'summer', 1, [(-84, 34), (-80, 37), (-77, 40), (-73, 43), (-69, 46)]),
 ('kestrel', 'cap', 1, [(-75, 10), (-77, 3), (-79, -2), (-76, -10), (-71, -16), (-69, -22), (-70, -30), (-71, -38), (-72, -46), (-73, -52)]),
 ('hill', 'summer', 0, [(-47, -15), (-44, -19), (-46, -22)]),
 ('blue', 'snow', 1, [(6, 45.5), (9, 46.3), (12, 47), (15, 47.2)]), ('blue', 'cap', 0, [(-1, 43), (2, 42.6)]),
 ('hill', 'summer', 1, [(19, 49), (23, 48), (25, 46), (24, 45.5)]), ('hill', 'summer', 0, [(16, 44), (19, 42.5)]),
 ('skellige', 'cap', 0, [(6, 59), (8, 61), (12, 63), (15, 66), (18, 68), (21, 69.5)]), ('skellige', 'bare', 0, [(-5, 57), (-4, 57.6)]),
 ('blue', 'snow', 1, [(40, 43.5), (44, 42.7), (48, 41.5)]), ('mahakam', 'cap', 0, [(59, 51), (59, 55), (59.5, 59), (60, 63), (62, 66), (65, 68)]),
 ('amell', 'bare', 1, [(-8, 31), (-4, 32.5), (0, 34), (5, 36), (9, 36.3)]), ('tochair', 'bare', 1, [(38, 13), (39, 9), (38, 6)]),
 ('gorgon', 'cap', 0, [(37.3, -3.1)]), ('amell', 'bare', 0, [(29, -29), (30, -26)]),
 ('amell', 'bare', 1, [(45, 35), (48, 33), (52, 30), (56, 27.5)]), ('amell', 'cap', 0, [(31, 37), (35, 37.5)]),
 ('dragon', 'snow', 1, [(66, 35), (70, 36.5), (73, 38)]),
 ('dragon', 'snow', 2, [(73, 35), (77, 33), (80, 30.5), (84, 28.5), (88, 27.8), (92, 27.8), (95, 28.5)]),
 ('dragon', 'cap', 1, [(78, 36), (85, 36), (92, 36), (98, 35)]), ('blue', 'cap', 1, [(70, 42), (76, 42), (80, 42.5), (86, 43), (92, 43)]),
 ('mahakam', 'cap', 0, [(85, 50), (88, 49.5), (92, 48), (96, 47)]), ('mahakam', 'cap', 0, [(95, 52), (100, 51.5)]),
 ('blue', 'snow', 0, [(125, 64), (130, 67), (135, 69)]), ('fiery', 'cap', 0, [(158, 54), (160, 56), (161, 58)]),
 ('fiery', 'cap', 0, [(137, 36), (138.5, 35.5), (140, 38), (142, 43)]), ('fiery', 'bare', 0, [(101, -1), (105, -6), (110, -7.5), (115, -8.3)]),
 ('hill', 'summer', 1, [(145, -16), (147, -22), (150, -28), (149, -33), (147, -37)]), ('kestrel', 'bare', 0, [(138, -4), (143, -5.5), (146, -6.5)]),
 ('tochair', 'bare', 0, [(36, 28), (39, 22), (42, 17), (44, 14)]), ('amell', 'bare', 0, [(6, 23), (18, 21)]),
 ('hill', 'summer', 0, [(98, 47.5), (102, 47)]), ('hill', 'summer', 0, [(74, 16), (76, 11)])]
rock = np.zeros((H, W), bool)
peaks = []
for look, snow, big, pts in RANGES:
    P = [px(*p) for p in pts]
    if len(P) == 1:
        peaks.append((P[0][0], P[0][1], look, snow, big)); continue
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        L = np.hypot(x1 - x0, y1 - y0); n = max(1, int(L / 22))
        for k in range(n):
            t = (k + rs.uniform(0, .6)) / n
            x = x0 + (x1 - x0) * t + rs.uniform(-6, 6); y = y0 + (y1 - y0) * t + rs.uniform(-5, 5)
            peaks.append((x, y, look, snow, big))
            if look not in ('hill',) and rs.uniform() < .3:
                peaks.append((x + rs.uniform(-12, 12), y + rs.uniform(5, 11), look, snow, max(0, big - 1)))
# keep only peaks whose whole base stands on land (volcanoes on narrow islands are let off a little)
SCALE = .62  # Dec 2026: scenery at 62 percent of Woodland's pieces so the map reads through it
BASEW = {'dragon': 42, 'blue': 39, 'kestrel': 48, 'mahakam': 48, 'amell': 45, 'tochair': 48, 'fiery': 45, 'skellige': 47, 'hill': 31, 'gorgon': 60}
def standable(x, y, look):
    xi, yi = int(x), int(y)
    if not (0 <= xi < W and 0 <= yi < H) or not land[yi, xi]: return False
    half = BASEW[look] * SCALE * (.22 if look == 'fiery' else .42)
    if landD[yi, xi] < (2.5 if look == 'fiery' else max(4, half * .55)): return False
    return all(land[yi, int(min(W - 1, max(0, xi + dx)))] for dx in (-half, half))
peaks = [pk for pk in peaks if standable(pk[0], pk[1], pk[2])]
rn = (n1 - .5) * 10
for x, y, *_ in peaks:
    xi, yi = int(x), int(y)
    y0, y1, x0, x1 = max(0, yi - 10), min(H, yi + 9), max(0, xi - 16), min(W, xi + 17)
    yy, xx = np.mgrid[y0:y1, x0:x1]
    rock[y0:y1, x0:x1] |= ((xx - xi) / 15.) ** 2 + ((yy - yi) / 8.5) ** 2 + rn[y0:y1, x0:x1] * .08 < 1
rock &= land

GRASS = pal('#5b6941', '#53613b', '#626f46', '#4d5a37')
FOREST = pal('#4a5434', '#434d30', '#55593a', '#4d5634')
JUNGLE = pal('#3e5a2e', '#365229', '#44632f', '#3a552b')
SAVANNA = pal('#8a8350', '#7e7a4a', '#948c56', '#857e4c')
STEPPE = pal('#7a7a4c', '#71724a', '#828050', '#6c6c46')
SAND = pal('#cdbb8c', '#c3b07f', '#d6c697', '#b9a676')
TUNDRA = pal('#77746a', '#6c695f', '#817d72', '#6b7058')
SNOW = pal('#e4e9ec', '#d4dbe0', '#c6ced4', '#dbe7ec')
ROCKY = pal('#6a675f', '#5e5b54', '#77746a', '#625f57')
DEEP = pal('#183a48', '#1b3f4e', '#1a3c4a'); MID = pal('#22505c', '#245460'); SHAL = pal('#2f6a72', '#33707a')

idx = np.clip(((n3 * .6 + dither * .4) * 4).astype(int), 0, 3)
img = np.zeros((H, W, 3), np.float32)
def fill(mask, P):
    k = idx[mask] % len(P); img[mask] = P[k]
biome = np.full((H, W), 'grass', dtype=object)
forestM = land & ((n2 > .52) | boreal) & ~tundra
biome[forestM] = 'forest'
biome[land & trop & ~(rain > 0)] = 'savanna'
biome[land & (dry > 0)] = 'steppe'
biome[land & (rain > 0)] = 'jungle'
biome[land & (desert > 0)] = 'desert'
biome[land & tundra] = 'tundra'
biome[land & ice] = 'snow'
biome[rock & ~ice] = 'rocky'
for b, P in (('grass', GRASS), ('forest', FOREST), ('jungle', JUNGLE), ('savanna', SAVANNA), ('steppe', STEPPE),
             ('desert', SAND), ('tundra', TUNDRA), ('snow', SNOW), ('rocky', ROCKY)):
    fill(land & (biome == b), P)
# dunes in the sand seas
dm = land & (biome == 'desert') & (desert > .25)
dune = np.sin(xs * .35 + ys * .12 + n1 * 12)
img[dm & (dune > .8)] = hexc('#e2d4a6'); img[dm & (dune < -.85)] = hexc('#b09c6c')
# snow dusting on tundra
tm = land & (biome == 'tundra') & (dither > .78); img[tm] = SNOW[1]
# light from the top left
hill = fbm(60, 3)
g = np.roll(np.roll(hill, 2, 0), 2, 1) - np.roll(np.roll(hill, -2, 0), -2, 1)
img[land] *= (1 + np.clip(g[land] * 6, -.1, .1))[:, None]
# water
sea = ~land
# The shelf (mid water) follows the coasts of real landmasses with a ragged, noisy edge; specks and tiny
# islands only get a tight, broken ring of shallows, so the open ocean has no perfect circles.
lab, nlab = ndimage.label(land)
area = ndimage.sum(np.ones_like(lab), lab, range(1, nlab + 1))
bigland = np.isin(lab, 1 + np.nonzero(area >= 400)[0])
seaB = ndimage.distance_transform_edt(~bigland)
wob = (n1 - .5) * 16 + (n3 - .5) * 8 + (dither - .5) * 2.5
dmid = seaB + wob
dsh = np.minimum(seaB + wob * .45, seaD * 1.9 + (n3 - .5) * 4 + (dither - .5) * 2)
img[sea] = DEEP[idx[sea] % 3]
m = sea & (dmid <= 24); img[m] = MID[idx[m] % 2]
m = sea & (dsh <= 6.5); img[m] = SHAL[idx[m] % 2]
m = sea & (seaD <= 1.5) & (dsh <= 6); img[m] = np.where((dither[m] < .5)[:, None], hexc('#4a8a8e'), hexc('#3f7f85'))
# wave glints in open water
wv = sea & (seaD > 10) & (rs.uniform(0, 1, (H, W)) < .006)
for y, x in np.argwhere(wv):
    img[y, x:x + 3][(sea[y, x:x + 3])] = hexc('#2f6a72')
# graticule every 30 degrees, faint
for lo in range(-150, 181, 30):
    x = int(px(lo, 0)[0])
    if 0 <= x < W: img[sea[:, x], x] *= 1.08
for la in range(-30, 61, 30):
    y = int(px(0, la)[1]); img[y, sea[y]] *= 1.08
# beach or rocky shore
coast = land & (seaD == 0) & (landD <= 1.5)
warm = np.abs(lat) < 42
img[coast & warm & (biome != 'snow')] = hexc('#cdbb8c')
img[coast & ~warm & (biome != 'snow')] = hexc('#6c695f')

base = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
meta = {'mountains': json.load(open(os.path.join(SHEETS, 'mountains.json'))), 'trees': json.load(open(os.path.join(SHEETS, 'trees.json')))}
cache = {}
def shrink(im, k=None):
    k = SCALE if k is None else k
    im = im.convert('RGBA'); a = np.array(im)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    pal = np.unique(a.reshape(-1, 4), axis=0).astype(np.float32)
    b = np.array(im.resize((w, h), Image.BOX)).reshape(-1, 4).astype(np.float32)
    d = ((b[:, None, :] - pal[None, :, :]) ** 2 * np.array([1, 1, 1, 3])).sum(-1)
    return Image.fromarray(pal[np.argmin(d, 1)].reshape(h, w, 4).astype(np.uint8), 'RGBA')
def sprite(kind, sid):
    if (kind, sid) not in cache:
        md = meta[kind][sid]
        cache[(kind, sid)] = (shrink(Image.open(os.path.join(SHEETS, f'{kind}-{sid}.png'))), {'w': round(md['w'] * SCALE), 'h': round(md['h'] * SCALE), 'ox': md['ox'] * SCALE, 'oy': md['oy'] * SCALE})
    return cache[(kind, sid)]
_pose = {}
def treepose(sid, p):
    if (sid, p) not in _pose: _pose[(sid, p)] = shrink(Image.open(os.path.join(SHEETS, f'treepose-{sid}-{p}.png')))
    return _pose[(sid, p)]
pieces = []
for x, y, look, snow, big in peaks:
    xi, yi = int(x), int(y)
    if not (0 <= xi < W and 0 <= yi < H) or not land[yi, xi]: continue
    if look == 'gorgon': sid = f'gorgon-{snow}'
    elif look == 'fiery': sid = f'fiery-0-{snow}'
    elif look == 'hill': sid = f'hill-{min(2, big + rs.randint(0, 2))}-{"winter" if lat[yi, xi] > 58 else snow}'
    else: sid = f'{look}-{min(3, big + rs.randint(0, 2))}-{snow}'
    pieces.append((yi, xi, 'mountains', sid, rs.uniform() < .5))
# trees by biome on jittered grids
TREES = {'forest': (5, .3), 'jungle': (5, .27), 'savanna': (20, .25), 'tundra': (15, .12), 'grass': (14, .07)}  # Dec 2026: thinned so the map shows through
for gy in range(0, H, 5):
    for gx in range(0, W, 5):
        x = gx + rs.randint(0, 5); y = gy + rs.randint(0, 5)
        if x >= W or y >= H or not land[y, x] or landD[y, x] < 6 or rock[y, x]: continue
        b = biome[y, x]
        if b not in TREES: continue
        sp, pr = TREES[b]
        if (gx // 5) % max(1, sp // 5) or (gy // 5) % max(1, sp // 5) or rs.uniform() > pr: continue
        if b in ('forest', 'jungle') and n2[y, x] < .42: continue  # clearings between woods
        if b == 'forest':
            if boreal[y, x]: sid = f'pine-{rs.randint(0, 2)}-{"snow" if lat[y, x] > 60 else "green"}'
            else: sid = ['broad-0-summer', 'broad-1-summer', 'birch-summer', 'old-summer', 'broad-0-autumn'][rs.randint(0, 5) if rs.uniform() < .9 else 4]
        elif b == 'jungle': sid = ['broad-1-summer', 'broad-0-summer', 'willow-summer'][rs.randint(0, 3)]
        elif b == 'savanna': sid = ['broad-0-summer', 'old-summer', 'dead-green'][0 if rs.uniform() < .6 else rs.randint(1, 3)]
        elif b == 'tundra': sid = ['pine-0-snow', 'dead-snow'][rs.randint(0, 2)]
        else: sid = ['broad-1-summer', 'pine-0-green'][rs.randint(0, 2)]
        pieces.append((y, x, 'trees', sid, rs.uniform() < .5))
pieces.sort()
# Ground (terrain and mountains) and three tree layers, one per sway pose (rest, lean one way, lean the
# other), so the game can sway the woods tile by tile in the wind. earth.png is ground plus resting trees.
trees = [Image.new('RGBA', (W, H)) for _ in range(3)]
volcanoes = []
# The globe stands every mountain and tree up as its own piece, so it also needs the ground with nothing on
# it (art/bare.png), a sheet of the pieces (art/pieces.png) and where each one stands (data/scenery.json).
q0 = lambda im: im.quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE)
q0(base.convert('RGB')).save('art/bare.png', optimize=True)
frames, order = {}, []
def frame_of(kind, sid, pose):
    key = f'{kind[0]}:{sid}:{pose}'
    if key not in frames:
        path = os.path.join(SHEETS, f'mountains-{sid}.png' if kind == 'mountains' else f'treepose-{sid}-{pose}.png')
        im = sprite(kind, sid)[0] if kind == 'mountains' else treepose(sid, pose); md = sprite(kind, sid)[1]
        frames[key] = {'im': im, 'ox': md['ox'], 'oy': md['oy']}; order.append(key)
    return order.index(key)
def put(layer, im, x, y, ox, oy, md):
    X, Y = int(x - ox), int(y - oy)
    if 0 <= X and X + md['w'] <= W and 0 <= Y and Y + md['h'] <= H: layer.alpha_composite(im, (X, Y))
PIECES = []
for y, x, kind, sid, flip in pieces:
    im, md = sprite(kind, sid)
    ox = md['w'] - md['ox'] if flip else md['ox']
    if kind == 'mountains':
        PIECES.append([int(x), int(y), frame_of(kind, sid, 0), 1 if flip else 0, -1])
        put(base, im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im, x, y, ox, md['oy'], md)
        if sid.startswith('fiery'): volcanoes.append([int(x), int(y - md['oy'] * .8)])
    else:
        PIECES.append([int(x), int(y), frame_of(kind, sid, 0), 1 if flip else 0, frame_of(kind, sid, 1) * 1000 + frame_of(kind, sid, 2)])
        for p in range(3):
            pim = treepose(sid, p)
            put(trees[p], pim.transpose(Image.FLIP_LEFT_RIGHT) if flip else pim, x, y, ox, md['oy'], md)
q = lambda im: im.quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE)
q(base.convert('RGB')).save('art/ground.png', optimize=True)
for p in range(3): trees[p].save(f'art/trees-{p}.png', optimize=True)
# Half-size copies for the zoomed-out flat map: shrunk once here and snapped back onto their own colours,
# so the far view is crisp pixels instead of the browser blurring the full map down on every frame.
def half(im, path, rgb=False):
    im = im.convert('RGBA'); a = np.array(im)
    small = np.array(im.resize((im.width // 2, im.height // 2), Image.BOX)).reshape(-1, 4).astype(np.float32)
    small[:, 3] = np.where(small[:, 3] < 110, 0, 255)
    src = q(Image.fromarray(a[..., :3], 'RGB')).convert('RGB')
    pal = np.unique(np.array(src).reshape(-1, 3), axis=0).astype(np.float32)
    out = np.empty((len(small), 3), np.float32)
    for i in range(0, len(small), 60000):
        d = ((small[i:i + 60000, None, :3] - pal[None]) ** 2).sum(-1); out[i:i + 60000] = pal[np.argmin(d, 1)]
    res = np.concatenate([out, small[:, 3:]], 1).reshape(im.height // 2, im.width // 2, 4).astype(np.uint8)
    (q(Image.fromarray(res[..., :3], 'RGB')) if rgb else Image.fromarray(res, 'RGBA')).save(path, optimize=True)
half(base, 'art/ground-h.png', rgb=True)
for p in range(3): half(trees[p], f'art/trees-h-{p}.png')
full = base.copy(); full.alpha_composite(trees[0]); q(full.convert('RGB')).save('art/earth.png', optimize=True)
# shelf-pack the piece frames into one sheet
SW, cx, cy, rowh, meta = 1024, 0, 0, 0, []
for key in order:
    im = frames[key]['im']
    if cx + im.width > SW: cx, cy, rowh = 0, cy + rowh + 2 + (cy + rowh) % 2, 0
    meta.append([cx, cy, im.width, im.height, frames[key]['ox'], frames[key]['oy']]); frames[key]['at'] = (cx, cy)
    cx += im.width + 2; cx += cx % 2; rowh = max(rowh, im.height)
sheet = Image.new('RGBA', (SW, cy + rowh + 1))
for key in order: sheet.paste(frames[key]['im'], frames[key]['at'])
sheet.save('art/pieces.png', optimize=True)
# and a half-size sheet of the same frames (each shrunk and snapped on its own) for the far globe
sheetH, metaH = Image.new('RGBA', (SW // 2, sheet.height // 2 + 1)), []
for key in order:
    sm = shrink(frames[key]['im'], .5); x, y = frames[key]['at']; sheetH.paste(sm, (x // 2, y // 2))
    metaH.append([x // 2, y // 2, sm.width, sm.height, frames[key]['ox'] / 2, frames[key]['oy'] / 2])
sheetH.save('art/pieces-h.png', optimize=True)
json.dump({'volcanoes': volcanoes, 'frames': meta, 'framesH': metaH, 'pieces': PIECES}, open('data/scenery.json', 'w'), separators=(',', ':'))
print('piece frames', len(order), 'sheet', sheet.size, os.path.getsize('art/pieces.png'), 'scenery', os.path.getsize('data/scenery.json'))
print('pieces', len(pieces), 'volcanoes', len(volcanoes), {f: os.path.getsize('art/' + f) for f in ['ground.png', 'earth.png', 'trees-0.png', 'trees-1.png', 'trees-2.png']})
