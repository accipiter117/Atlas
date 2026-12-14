#!/usr/bin/env python3
"""Repack Sprite Forge 3D sheets for the first-person shooter (fps/).

Why: a Forge sheet is about 1176 x 11500 pixels, mostly empty space, and
holds animations the shooter never plays. Loaded as is, thirteen soldiers
would take about 700 MB of graphics memory, and many phones refuse any image
taller than 4096 pixels. This tool keeps only the animations the shooter
uses, trims every frame to its drawn pixels, drops repeated frames and packs
the rest onto one small sheet per soldier (2048 pixels wide at most).

Output per unit, in fps/assets/sprites/:
  <unit>.png   the packed frames (indexed colour, same palette as the source)
  <unit>.json  format "fps-sprite/1":
    mpp        metres per pixel, so a standing soldier is 1.8 m tall
    anims      name -> { ms, loop, dirs: [8 lists of frame numbers] }
               directions E, SE, S, SW, W, NW, N, NE as in the Forge
    frames     [x, y, w, h, ox, oy]: rectangle on the sheet, and the feet
               point (the Forge origin) measured from the rectangle's top left

Run:  python3 tools/fps-pack-sprites.py <source folder> [<source folder> ...]
The units to pack are read from fps/rules/factions.json.
"""
import json
import os
import sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'fps', 'assets', 'sprites')
KEEP = ['idle', 'walk', 'run', 'shoot', 'reload', 'death', 'hurt', 'prone', 'crawl',
        'proneShoot', 'rise', 'crouch', 'crouchWalk', 'crouchShoot', 'throw']
STANDING_HEIGHT_M = 1.8
SHEET_W = 2048


def find_sources(folders):
    found = {}
    for folder in folders:
        for dirpath, _dirs, files in os.walk(folder):
            for f in files:
                if f.endswith('.sheet.json'):
                    found[f[:-len('.sheet.json')]] = os.path.join(dirpath, f)
    return found


def wanted_units():
    with open(os.path.join(ROOT, 'fps', 'rules', 'factions.json')) as fh:
        data = json.load(fh)
    units = set()
    for side in data['sides'].values():
        for variants in side['classes'].values():
            units.update(variants)
    return sorted(units)


def pack(unit, sheet_path):
    with open(sheet_path) as fh:
        sheet = json.load(fh)
    src = Image.open(sheet_path[:-len('.sheet.json')] + '.png')
    if src.mode != 'P':
        raise SystemExit(f'{unit}: expected an indexed PNG')
    rgba = src.convert('RGBA')
    alpha = rgba.getchannel('A')

    frames = []          # [crop box on source, origin x, origin y]
    seen = {}            # pixel bytes -> frame number
    anims = {}
    for name in KEEP:
        a = sheet['anims'].get(name)
        if not a:
            continue
        fw, fh_ = a['frame']['w'], a['frame']['h']
        cols = a.get('cols') or list(range(a['length']))
        dirs = []
        for d in range(8):
            seq = []
            for c in cols:
                x0, y0 = c * fw, a['y'] + d * fh_
                box = alpha.crop((x0, y0, x0 + fw, y0 + fh_)).getbbox()
                if box is None:
                    box = (fw // 2, fh_ - 2, fw // 2 + 1, fh_ - 1)
                crop = (x0 + box[0], y0 + box[1], x0 + box[2], y0 + box[3])
                key = src.crop(crop).tobytes() + bytes(f'{crop[2]-crop[0]}x{crop[3]-crop[1]}:{a["origin"]["x"]-box[0]},{a["origin"]["y"]-box[1]}', 'ascii')
                if key not in seen:
                    seen[key] = len(frames)
                    frames.append([crop, a['origin']['x'] - box[0], a['origin']['y'] - box[1]])
                seq.append(seen[key])
            dirs.append(seq)
        anims[name] = {'ms': a['ms'], 'loop': bool(a['loop']), 'dirs': dirs}

    # Shelf packing, tallest first, one pixel of padding.
    order = sorted(range(len(frames)), key=lambda i: -(frames[i][0][3] - frames[i][0][1]))
    x = y = shelf = 0
    rects = [None] * len(frames)
    for i in order:
        c = frames[i][0]
        w, h = c[2] - c[0], c[3] - c[1]
        if x + w + 1 > SHEET_W:
            x, y, shelf = 0, y + shelf + 1, 0
        rects[i] = (x, y, w, h)
        x += w + 1
        shelf = max(shelf, h)
    height = y + shelf + 1
    width = SHEET_W if height > shelf + 1 else max(r[0] + r[2] for r in rects) + 1
    if height > 4096:
        raise SystemExit(f'{unit}: packed sheet {height}px tall, over the 4096 limit')

    out = Image.new('P', (width, height), 0)
    out.putpalette(src.getpalette())
    trans = src.info.get('transparency')
    if isinstance(trans, int):
        out.paste(trans, (0, 0, width, height))
    for i, (crop, _ox, _oy) in enumerate(frames):
        out.paste(src.crop(crop), rects[i][:2])

    # Scale: the standing soldier (idle, facing the viewer) is 1.8 m tall.
    idle_s = anims['idle']['dirs'][2][0]
    stand_h = frames[idle_s][0][3] - frames[idle_s][0][1]
    mpp = STANDING_HEIGHT_M / stand_h

    meta = {
        'format': 'fps-sprite/1',
        'unit': unit,
        'name': sheet.get('name', unit),
        'mpp': round(mpp, 5),
        'anims': anims,
        'frames': [[*rects[i], frames[i][1], frames[i][2]] for i in range(len(frames))],
    }
    os.makedirs(OUT, exist_ok=True)
    save = {'transparency': trans} if trans is not None else {}
    out.save(os.path.join(OUT, unit + '.png'), **save)
    with open(os.path.join(OUT, unit + '.json'), 'w') as fh:
        json.dump(meta, fh, separators=(',', ':'))
    return len(frames), width, height


def main():
    folders = sys.argv[1:]
    if not folders:
        raise SystemExit(__doc__)
    sources = find_sources(folders)
    for unit in wanted_units():
        if unit not in sources:
            raise SystemExit(f'{unit}: no sheet found in the source folders')
        n, w, h = pack(unit, sources[unit])
        size = os.path.getsize(os.path.join(OUT, unit + '.png')) // 1024
        print(f'{unit}: {n} frames on {w} x {h}, {size} KB')


if __name__ == '__main__':
    main()
