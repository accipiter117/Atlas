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
        'ro_tri': 'roman-triarius', 'ro_eq': 'roman-eques', 'ro_scorp': 'roman-scorpio', 'ro_scorp_wind': 'roman-scorpio-windlass', 'ro_scorp_load': 'roman-scorpio-loader',
        'ga_sold': 'gaul-soldurius', 'ga_spear': 'gaul-spearman', 'ga_horse': 'gaul-noble-horse',
        'house': 'round-house', 'hall': 'long-hall', 'granary': 'granary', 'domus': 'domus', 'temple': 'temple', 'watchtower': 'watchtower'}
# the two buildings made for Over the Top: 1815, which go into that game's sprites and meta.js
KEYS_1815 = {'windmill': 'napoleonic-windmill', 'barn': 'napoleonic-barn'}
OUT_1815 = os.path.join(ROOT, 'over-the-top-1815')
# the torch both games share is drawn by battle-torch.py
TORCH = {'rows': ['E'], 'mirror': {}, 'anims': {'idle': {'ms': 75, 'n': 12, 'loop': True, 'x': 0, 'y': 0, 'w': 22, 'h': 62, 'ox': 11, 'oy': 60, 'cols': None}}, 'size': [264, 62]}
SKIP = {'hurt', 'attack', 'walk'}  # drawn in the Forge, not used in the battle
MAXW = 2048
# engines and their crews keep their walk; a horse's plain death is only for the Forge's checks (the battle uses death-fall)
KEEP_WALK = {'ro_scorp', 'ro_scorp_wind', 'ro_scorp_load'}
SKIP_FOR = {'ro_eq': {'death'}, 'ga_horse': {'death'}}

meta = {}
total = 0
for key, unit in list(KEYS.items()) + list(KEYS_1815.items()):
    for_1815 = key in KEYS_1815
    name = unit if for_1815 else f'antiquity-{unit}'
    idx = json.load(open(os.path.join(SHEETS, f'{name}.json')))
    im = Image.open(os.path.join(SHEETS, f'{name}.png')).convert('RGBA')
    rows = idx.get('rows') or idx['directions']
    bands = []
    for name, a in idx['anims'].items():
        if (name in SKIP and not (name == 'walk' and key in KEEP_WALK)) or name in SKIP_FOR.get(key, ()):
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
    sheet.save(os.path.join(OUT_1815 if for_1815 else OUT, 'sprites', f'{key}.webp'), lossless=True, quality=100, method=4)
    size = os.path.getsize(os.path.join(OUT_1815 if for_1815 else OUT, 'sprites', f'{key}.webp')); total += size
    meta[key] = {'rows': rows, 'mirror': idx.get('mirror') or {}, 'anims': {n: m for n, _, m in bands}, 'size': list(sheet.size)}
    print(f'{key}: {sheet.width} x {sheet.height}, {size // 1024} KB')
old = open(os.path.join(OUT_1815, 'meta.js')).read()
theirs = json.loads(old[old.index('=') + 1:].strip().rstrip(';'))
for key in KEYS_1815:
    theirs[key] = meta.pop(key)
theirs['torch'] = meta['torch'] = TORCH
with open(os.path.join(OUT_1815, 'meta.js'), 'w') as f:
    f.write('window.SPRITE_META=' + json.dumps(theirs) + ';\n')
with open(os.path.join(OUT, 'meta.js'), 'w') as f:
    f.write('window.SPRITE_META=' + json.dumps(meta) + ';\n')
print(f'{total // 1024} KB in all')
