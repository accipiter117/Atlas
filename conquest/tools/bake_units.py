# Bakes the faction sprite sheets (Sprite Forge 3D, MIT, accipiter117) into one half-size atlas
# per unit with only the animations Conquest plays: idle, run, shoot and death, all 8 facings.
# Output: art/units/<unit>.png and data/units.json. Run: python3 tools/bake_units.py <scifi folder>
import json, os, sys, glob
from PIL import Image

SRC = sys.argv[1]
FACTIONS = [
 ('iron', 'Iron Legion', 'iron-legion', ['ironlegion-infantry', 'ironlegion-officer', 'ironlegion-officer-pistol', 'ironlegion-heavy', 'ironlegion-sniper', 'ironlegion-engineer', 'ironlegion-special-ops']),
 ('directorate', "People's Directorate", 'peoples-directorate', ['directorate-infantry', 'directorate-heavy']),
 ('pacific', 'Pacific Imperial Compact', 'pacific-compact', ['pacific-sniper', 'pacific-engineer']),
 ('commonwealth', 'Commonwealth Federation', 'commonwealth-federation', ['commonwealth-officer', 'commonwealth-special-ops'])]
ANIMS = ['idle', 'run', 'shoot', 'death']
K = 2  # shrink factor
os.makedirs('art/units', exist_ok=True)
out = {'directions': None, 'factions': [], 'units': {}}
for fid, fname, folder, units in FACTIONS:
    out['factions'].append({'id': fid, 'name': fname, 'units': units})
    for u in units:
        sheet = json.load(open(os.path.join(SRC, folder, u + '.sheet.json')))
        im = Image.open(os.path.join(SRC, folder, u + '.png')).convert('RGBA')
        out['directions'] = sheet['directions']
        blocks, meta, y = [], {}, 0
        for a in ANIMS:
            A = sheet['anims'][a]; fw, fh = A['frame']['w'], A['frame']['h']
            seq = A.get('cols', list(range(A['length']))); ncol = max(seq) + 1
            nw, nh = (fw + K - 1) // K, (fh + K - 1) // K
            blk = Image.new('RGBA', (nw * ncol, nh * 8))
            for d in range(8):
                for c in range(ncol):
                    fr = im.crop((c * fw, A['y'] + d * fh, c * fw + fw, A['y'] + d * fh + fh))
                    fr = fr.resize((nw, nh), Image.BOX)
                    px = fr.load()
                    for yy in range(nh):
                        for xx in range(nw):
                            r, g, b, al = px[xx, yy]
                            if al < 48: px[xx, yy] = (0, 0, 0, 0)
                    blk.paste(fr, (c * nw, d * nh))
            blocks.append(blk)
            meta[a] = {'y': y, 'w': nw, 'h': nh, 'ox': A['origin']['x'] / K, 'oy': A['origin']['y'] / K, 'n': ncol, 'seq': seq, 'ms': A['ms'], 'loop': A['loop']}
            y += nh * 8
        atlas = Image.new('RGBA', (max(b.width for b in blocks), y))
        yy = 0
        for b in blocks: atlas.paste(b, (0, yy)); yy += b.height
        atlas = atlas.quantize(colors=255, method=Image.FASTOCTREE, dither=Image.NONE)
        atlas.save(f'art/units/{u}.png', optimize=True)
        out['units'][u] = {'faction': fid, 'name': sheet.get('name', u), 'anims': meta}
        print(u, atlas.size, os.path.getsize(f'art/units/{u}.png'))
json.dump(out, open('data/units.json', 'w'), separators=(',', ':'))
