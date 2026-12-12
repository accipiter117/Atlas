# Bakes the faction sprite sheets (Sprite Forge 3D, MIT, accipiter117) into atlases with only the
# animations Conquest plays (standing, walking, running, firing, falling, lying prone, crawling, giving
# orders, crouching, throwing and charging), all 8 facings, at three sizes so the game can
# always draw a soldier at a whole-number scale of one of them (sharp pixels at every zoom):
# art/units/full/<unit>.png (original size), art/units/<unit>.png (half) and art/units/quarter/<unit>.png.
# Index: data/units.json. Run: python3 tools/bake_units.py <scifi folder> [<coalition folder> ...]
# (each unit is read from the first folder that has it, so later exports simply add units)
import json, os, sys, glob
import numpy as np
from PIL import Image

SRCS = sys.argv[1:]
FACTIONS = [
 ('iron', 'Iron Legion', 'iron-legion', ['ironlegion-infantry', 'ironlegion-officer', 'ironlegion-officer-pistol', 'ironlegion-heavy', 'ironlegion-sniper', 'ironlegion-engineer', 'ironlegion-special-ops']),
 ('directorate', "People's Directorate", 'peoples-directorate', ['directorate-infantry', 'directorate-heavy', 'directorate-officer', 'directorate-grenadier', 'directorate-mg', 'directorate-antiarmour', 'directorate-mortar', 'directorate-engineer']),
 ('pacific', 'Pacific Imperial Compact', 'pacific-compact', ['pacific-line', 'pacific-sniper', 'pacific-engineer', 'pacific-samurai', 'pacific-ninja', 'pacific-antiarmour', 'pacific-medic', 'pacific-drone', 'pacific-recon-drone']),
 ('commonwealth', 'Commonwealth Federation', 'commonwealth-federation', ['commonwealth-infantry', 'commonwealth-officer', 'commonwealth-special-ops', 'commonwealth-heavy', 'commonwealth-recon', 'commonwealth-antiarmour', 'commonwealth-medic', 'commonwealth-engineer'])]
def src(folder, u):
    for d in SRCS:
        for base in (d, os.path.join(d, 'coalition')):
            if os.path.exists(os.path.join(base, folder, u + '.sheet.json')): return os.path.join(base, folder)
    raise SystemExit(f'{u}: sheet not found in {SRCS}')
ANIMS = ['idle', 'walk', 'run', 'shoot', 'death', 'hurt', 'reload', 'prone', 'crawl', 'rise', 'proneShoot', 'order', 'crouch', 'crouchWalk', 'crouchShoot', 'crouchRise', 'throw', 'charge']

def snap(img, pal):
    # Shrinking blends neighbouring pixels into new in-between colours, which reads as blur. Snap every
    # pixel back onto the sheet's own small palette (and its few alpha levels) so the small sizes stay crisp.
    a = np.array(img).reshape(-1, 4).astype(np.float32); out = np.empty_like(a)
    w = np.array([1, 1, 1, 2.5], np.float32)
    for i in range(0, len(a), 200000):
        d = (((a[i:i + 200000, None, :] - pal[None, :, :]) ** 2) * w).sum(-1)
        out[i:i + 200000] = pal[np.argmin(d, 1)]
    return Image.fromarray(out.reshape(img.height, img.width, 4).astype(np.uint8), 'RGBA')

FULL_ANIMS = ['idle', 'walk', 'run', 'shoot', 'death', 'hurt']  # the close-up size only needs the everyday moves

def trim_box(im, A):
    # the smallest box (on a grid of 4 so every size lines up) that holds this animation in every frame and facing
    fw, fh = A['frame']['w'], A['frame']['h']; ncol = max(A.get('cols', list(range(A['length'])))) + 1
    al = np.array(im.crop((0, A['y'], ncol * fw, A['y'] + 8 * fh)))[..., 3]
    m = (al > 0).reshape(8, fh, ncol, fw).any(axis=(0, 2))
    ys, xs = np.where(m)
    if not len(xs): return 0, 0, 4, 4
    x0, y0 = (xs.min() // 4) * 4, (ys.min() // 4) * 4
    x1, y1 = min(fw, -(-(xs.max() + 1) // 4) * 4), min(fh, -(-(ys.max() + 1) // 4) * 4)
    return int(x0), int(y0), int(x1), int(y1)

def bake(im, sheet, K, path):
        # Frames are trimmed to what the soldier actually fills and the animation blocks shelf-packed,
        # which keeps the sheets (and the memory the browser decodes them into) about a third the size.
        pal = PAL
        blocks, meta = [], {}
        for a in ANIMS:
            if a not in sheet['anims'] or (K == 1 and a not in FULL_ANIMS): continue
            A = sheet['anims'][a]; fw, fh = A['frame']['w'], A['frame']['h']
            x0, y0, x1, y1 = trim_box(im, A)
            seq = A.get('cols', list(range(A['length']))); ncol = max(seq) + 1
            tw, th = x1 - x0, y1 - y0
            nw, nh = (tw + K - 1) // K, (th + K - 1) // K
            blk = Image.new('RGBA', (nw * ncol, nh * 8))
            for d in range(8):
                for c in range(ncol):
                    fr = im.crop((c * fw + x0, A['y'] + d * fh + y0, c * fw + x1, A['y'] + d * fh + y1))
                    if K > 1: fr = fr.resize((nw, nh), Image.BOX)
                    blk.paste(fr, (c * nw, d * nh))
            if K > 1: blk = snap(blk, pal)
            blocks.append((a, blk))
            meta[a] = {'w': nw, 'h': nh, 'ox': (A['origin']['x'] - x0) / K, 'oy': (A['origin']['y'] - y0) / K, 'n': ncol, 'seq': seq, 'ms': A['ms'], 'loop': A['loop']}
        SW = max(max(b.width for _, b in blocks), 2048 // K)
        cx = cy = rowh = 0
        for a, b in sorted(blocks, key=lambda t: -t[1].height):
            if cx + b.width > SW: cx, cy, rowh = 0, cy + rowh, 0
            meta[a]['x'], meta[a]['y'] = cx, cy; cx += b.width; rowh = max(rowh, b.height)
        atlas = Image.new('RGBA', (SW, cy + rowh))
        for a, b in blocks: atlas.paste(b, (meta[a]['x'], meta[a]['y']))
        if len(atlas.getcolors(1 << 20) or range(999)) > 256:
            atlas = atlas.quantize(colors=255, method=Image.FASTOCTREE, dither=Image.NONE)
        atlas.save(path, optimize=True)
        return meta
LEVELS = {1: 'art/units/full', 2: 'art/units', 4: 'art/units/quarter'}
for d in LEVELS.values(): os.makedirs(d, exist_ok=True)
out = {'directions': None, 'factions': [], 'units': {}}
for fid, fname, folder, units in FACTIONS:
    out['factions'].append({'id': fid, 'name': fname, 'units': units})
    for u in units:
        d = src(folder, u)
        sheet = json.load(open(os.path.join(d, u + '.sheet.json')))
        im = Image.open(os.path.join(d, u + '.png')).convert('RGBA')
        out['directions'] = sheet['directions']
        global PAL
        packed = np.unique(np.array(im).view(np.uint32).reshape(-1))
        PAL = packed.view(np.uint8).reshape(-1, 4).astype(np.float32)
        out['units'][u] = {'faction': fid, 'name': sheet.get('name', u), 'credits': sheet.get('credits', ''), 'licence': sheet.get('licence', ''), 'lv': {}}
        for K, outdir in LEVELS.items():
            meta = bake(im, sheet, K, f'{outdir}/{u}.png')
            out['units'][u]['lv'][str(K)] = meta
            if K == 2: out['units'][u]['anims'] = meta
        print(u, 'baked')
json.dump(out, open('data/units.json', 'w'), separators=(',', ':'))
