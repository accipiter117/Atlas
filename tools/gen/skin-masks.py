#!/usr/bin/env python3
"""Skin masks for the battle games (Over the Top: 1815, A Not So Fragile Antiquity).

For every soldier sheet, finds the pixels drawn in the Forge's skin ramp (faces and hands: steps 2 to 4,
the only skin steps a rendered sheet uses) and packs them, cell by cell, into one small atlas per game:
sprites/skin-<side>.png (one per army), grey 85, 170 or 255 for steps 2, 3 and 4. skin-meta.js says where each cell's skin sits.
The game paints the atlas in other skin tones and draws it over a man whose tone is not the sheet's own,
so a whole army can show a range of faces without a second copy of any sheet in memory.

Run: python3 tools/gen/skin-masks.py   (needs node for the Forge's ramp, and Pillow)
"""
import json, re, subprocess, sys
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
RAMPS = json.loads(subprocess.check_output(['node', str(ROOT / 'tools/gen/skin-ramps.mjs')]))
BONE = {'#e8e2d0', '#ece4d2', '#e0d8c0', '#d9d2b8'}   # the dead and the pale: never recoloured
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def game(folder, skip):
    d = ROOT / folder
    src = (d / 'meta.js').read_text()
    meta = json.loads(src[src.index('{'):src.rindex('}') + 1])
    cells, atlas_parts, out = [], [], {}
    for key, S in meta.items():
        if any(re.search(p, key) for p in skip): continue
        f = d / 'sprites' / f'{key}.webp'
        if not f.exists(): continue
        im = Image.open(f).convert('RGBA'); arr = np.asarray(im)
        # which skin ramp the sheet was drawn with: the one whose three steps cover the most pixels
        counts = {}
        for n, c in im.getcolors(1 << 20) or []:
            if c[3] == 255: counts[c[:3]] = counts.get(c[:3], 0) + n
        best, bn = None, 0
        for b, steps in RAMPS.items():
            if b in BONE: continue
            have = [counts.get(rgb(s), 0) for s in steps]
            if have[0] and sum(1 for h in have if h) >= 2 and sum(have) > bn: best, bn = b, sum(have)
        if not best or bn < 50: continue
        # one grey per pixel: 85, 170, 255 for skin steps 2, 3, 4, else 0
        code = (arr[..., 0].astype(np.uint32) << 16) | (arr[..., 1].astype(np.uint32) << 8) | arr[..., 2]
        grey = np.zeros(code.shape, np.uint8)
        for i, st in enumerate(RAMPS[best]):
            r, g, b = rgb(st); grey[(code == ((r << 16) | (g << 8) | b)) & (arr[..., 3] == 255)] = (i + 1) * 85
        rows = len(S['rows']); entry = {'base': best, 'anims': {}}
        for an, A in S['anims'].items():
            ncol = (max(A['cols']) + 1) if A.get('cols') else A['n']
            x0, y0, w, h = A.get('x', 0), A['y'], A['w'], A['h']
            boxes = []
            for r in range(rows):
                for c in range(ncol):
                    cx, cy = x0 + c * w, y0 + r * h
                    cell = grey[cy:cy + h, cx:cx + w]
                    rows_on = np.nonzero(cell.any(axis=1))[0]
                    if not len(rows_on): boxes.append(0); continue
                    # bands of rows with skin (a face, bare arms, bare legs) each get their own box, so a bare-limbed
                    # Roman does not need one box from helmet to sandals
                    bands, a0 = [], rows_on[0]
                    for prev, r2 in zip(rows_on, rows_on[1:]):
                        if r2 - prev > 2: bands.append((a0, prev)); a0 = r2
                    bands.append((a0, rows_on[-1]))
                    parts = []
                    for y1, y2 in bands:
                        band = cell[y1:y2 + 1]; xs = np.nonzero(band.any(axis=0))[0]
                        bx, bw = int(xs.min()), int(xs.max() - xs.min() + 1); g = band[:, bx:bx + bw]
                        parts.append([len(cells), bx, int(y1)]); cells.append(Image.fromarray(np.dstack([g, np.where(g > 0, 255, 0).astype(np.uint8)]), 'LA'))
                    boxes.append(parts)
            entry['anims'][an] = {'cols': ncol, 'b': boxes}
        out[key] = entry
    # one atlas per side (gb, fr; ro, ga), so a tone is painted only for the army that uses it; tiles shelf-packed
    # tallest first, 1024 wide, a pixel apart
    for side in sorted({k.split('_')[0] for k in out}):
        keys = [k for k in out if k.split('_')[0] == side]
        ids = sorted({p[0] for k in keys for A in out[k]['anims'].values() for b in A['b'] if b for p in b}, key=lambda i: -cells[i].height)
        W, x, y, rowh, pos = 1024, 0, 0, 0, {}
        for i in ids:
            t = cells[i]
            if x + t.width > W: x, y, rowh = 0, y + rowh + 1, 0
            pos[i] = (x, y); x += t.width + 1; rowh = max(rowh, t.height)
        H = y + rowh + 1
        atlas = Image.new('LA', (W, H), (0, 0))
        for i in ids: atlas.paste(cells[i], pos[i])
        for k in keys:
            out[k]['atlas'] = side
            for A in out[k]['anims'].values():
                A['b'] = [0 if not b else [v for p in b for v in (pos[p[0]][0], pos[p[0]][1], cells[p[0]].width, cells[p[0]].height, p[1], p[2])] for b in A['b']]
        atlas.save(d / 'sprites' / f'skin-{side}.png', optimize=True)
        print(folder, side, len(keys), 'sheets,', len(ids), 'tiles, atlas', W, 'x', H)
    (d / 'sprites' / 'skin.png').unlink(missing_ok=True)
    (d / 'skin-meta.js').write_text('// Generated by tools/gen/skin-masks.py: where each sheet\'s skin (faces, hands) sits in sprites/skin-<side>.png\nwindow.SKIN_META=' + json.dumps(out, separators=(',', ':')) + ';\n')

game('over-the-top-1815', [r'_ud', r'^house', r'^torch', r'^windmill', r'^barn', r'^church', r'gun$', r'^tree'])
game('not-so-fragile-antiquity', [r'_ud', r'^house', r'^torch', r'round', r'^tree'])
