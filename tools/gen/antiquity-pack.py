#!/usr/bin/env python3
# Packs the antiquity Forge sheets into the game: python3 tools/gen/antiquity-pack.py
# Each animation is trimmed to the smallest box that holds all its frames, the bands are packed side by side,
# and the result is saved as lossless WebP in not-so-fragile-antiquity/sprites/ with its index in meta.js.
# The trimming matters: a browser keeps every sheet unpacked in memory, and untrimmed these take twice the room.
import json, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SHEETS = os.path.join(ROOT, 'forge', 'voxel', 'sheets')
OUT = os.path.join(ROOT, 'not-so-fragile-antiquity')
KEYS = {'ro_hast': 'roman-hastatus', 'ro_prin': 'roman-princeps', 'ro_vel': 'roman-velite', 'ro_cent': 'roman-centurion',
        'ga_green': 'gaul-warrior-green', 'ga_blue': 'gaul-warrior-blue', 'ga_gaes': 'gaul-gaesatus', 'ga_chief': 'gaul-chieftain', 'ga_jav': 'gaul-javelin',
        'house': 'round-house', 'hall': 'long-hall', 'granary': 'granary', 'domus': 'domus', 'temple': 'temple'}
SKIP = {'hurt', 'attack', 'walk'}  # drawn in the Forge, not used in the battle
MAXW = 2048

meta = {}
total = 0
for key, unit in KEYS.items():
    idx = json.load(open(os.path.join(SHEETS, f'antiquity-{unit}.json')))
    im = Image.open(os.path.join(SHEETS, f'antiquity-{unit}.png')).convert('RGBA')
    rows = idx.get('rows') or idx['directions']
    bands = []
    for name, a in idx['anims'].items():
        if name in SKIP:
            continue
        w, h, ox, oy = a['frame']['w'], a['frame']['h'], a['origin']['x'], a['origin']['y']
        cols = a.get('cols') or list(range(a['length']))
        n = max(cols) + 1
        cells = [[im.crop((c * w, a['y'] + r * h, c * w + w, a['y'] + r * h + h)) for c in range(n)] for r in range(len(rows))]
        boxes = [b for row in cells for c in row if (b := c.getbbox())]
        x0, y0, x1, y1 = min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)
        # an even box, so the half-size shadow copies line up with whole pixels
        x0 -= x0 % 2; y0 -= y0 % 2; x1 += (x1 - x0) % 2; y1 += (y1 - y0) % 2
        bw, bh = x1 - x0, y1 - y0
        band = Image.new('RGBA', (n * bw, len(rows) * bh))
        for r, row in enumerate(cells):
            for c, cell in enumerate(row):
                band.paste(cell.crop((x0, y0, x1, y1)), (c * bw, r * bh))
        bands.append((name, band, {'ms': a['ms'], 'n': a['length'], 'loop': a['loop'], 'w': bw, 'h': bh, 'ox': ox - x0, 'oy': oy - y0, 'cols': a.get('cols')}))
    x = y = shelf = width = 0
    placed = []
    for name, band, m in sorted(bands, key=lambda b: -b[1].height):
        if x and x + band.width > MAXW:
            y += shelf; x = shelf = 0
        placed.append((band, x, y)); m['x'] = x; m['y'] = y
        x += band.width; shelf = max(shelf, band.height); width = max(width, x)
    sheet = Image.new('RGBA', (width, y + shelf))
    for band, bx, by in placed:
        sheet.paste(band, (bx, by))
    sheet.save(os.path.join(OUT, 'sprites', f'{key}.webp'), lossless=True, quality=100, method=4)
    size = os.path.getsize(os.path.join(OUT, 'sprites', f'{key}.webp')); total += size
    meta[key] = {'rows': rows, 'mirror': idx.get('mirror') or {}, 'anims': {n: m for n, _, m in bands}, 'size': list(sheet.size)}
    print(f'{key}: {sheet.width} x {sheet.height}, {size // 1024} KB')
with open(os.path.join(OUT, 'meta.js'), 'w') as f:
    f.write('window.SPRITE_META=' + json.dumps(meta) + ';\n')
print(f'{total // 1024} KB in all')
