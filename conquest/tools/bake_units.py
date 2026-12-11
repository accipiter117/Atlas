# Bakes the faction sprite sheets (Sprite Forge 3D, MIT, accipiter117) into atlases with only the
# animations Conquest plays (standing, walking, running, firing, falling, lying prone, crawling, giving
# orders, crouching, throwing and charging), all 8 facings, at three sizes so the game can
# always draw a soldier at a whole-number scale of one of them (sharp pixels at every zoom):
# art/units/full/<unit>.png (original size), art/units/<unit>.png (half) and art/units/quarter/<unit>.png.
# Index: data/units.json. Run: python3 tools/bake_units.py <scifi folder>
import json, os, sys, glob
import numpy as np
from PIL import Image

SRC = sys.argv[1]
FACTIONS = [
 ('iron', 'Iron Legion', 'iron-legion', ['ironlegion-infantry', 'ironlegion-officer', 'ironlegion-officer-pistol', 'ironlegion-heavy', 'ironlegion-sniper', 'ironlegion-engineer', 'ironlegion-special-ops']),
 ('directorate', "People's Directorate", 'peoples-directorate', ['directorate-infantry', 'directorate-heavy']),
 ('pacific', 'Pacific Imperial Compact', 'pacific-compact', ['pacific-sniper', 'pacific-engineer']),
 ('commonwealth', 'Commonwealth Federation', 'commonwealth-federation', ['commonwealth-officer', 'commonwealth-special-ops'])]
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

def bake(im, sheet, K, path):
        pal = PAL
        blocks, meta, y = [], {}, 0
        for a in ANIMS:
            if a not in sheet['anims']: continue
            A = sheet['anims'][a]; fw, fh = A['frame']['w'], A['frame']['h']
            seq = A.get('cols', list(range(A['length']))); ncol = max(seq) + 1
            nw, nh = (fw + K - 1) // K, (fh + K - 1) // K
            blk = Image.new('RGBA', (nw * ncol, nh * 8))
            for d in range(8):
                for c in range(ncol):
                    fr = im.crop((c * fw, A['y'] + d * fh, c * fw + fw, A['y'] + d * fh + fh))
                    if K > 1: fr = fr.resize((nw, nh), Image.BOX)
                    blk.paste(fr, (c * nw, d * nh))
            if K > 1: blk = snap(blk, pal)
            blocks.append(blk)
            meta[a] = {'y': y, 'w': nw, 'h': nh, 'ox': A['origin']['x'] / K, 'oy': A['origin']['y'] / K, 'n': ncol, 'seq': seq, 'ms': A['ms'], 'loop': A['loop']}
            y += nh * 8
        atlas = Image.new('RGBA', (max(b.width for b in blocks), y))
        yy = 0
        for b in blocks: atlas.paste(b, (0, yy)); yy += b.height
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
        sheet = json.load(open(os.path.join(SRC, folder, u + '.sheet.json')))
        im = Image.open(os.path.join(SRC, folder, u + '.png')).convert('RGBA')
        out['directions'] = sheet['directions']
        global PAL
        packed = np.unique(np.array(im).view(np.uint32).reshape(-1))
        PAL = packed.view(np.uint8).reshape(-1, 4).astype(np.float32)
        out['units'][u] = {'faction': fid, 'name': sheet.get('name', u), 'lv': {}}
        for K, outdir in LEVELS.items():
            meta = bake(im, sheet, K, f'{outdir}/{u}.png')
            out['units'][u]['lv'][str(K)] = meta
            if K == 2: out['units'][u]['anims'] = meta
        print(u, 'baked')
json.dump(out, open('data/units.json', 'w'), separators=(',', ':'))
