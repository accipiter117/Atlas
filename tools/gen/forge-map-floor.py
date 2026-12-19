# Paint a district's floor as its own image, for the map to draw under the district's Sprite Forge sheet.
#
# The floor is flat, so it is drawn straight in 2D pixel art rather than built from voxels (smoothed voxels fill in the
# gaps that make it fade out): a rough round area of light beaten earth over most of the hex, slightly see-through so the
# terrain tints it, breaking into scattered pixels towards its edge; from the middle outwards, grey setts cover the
# paved share of it, their own edge breaking up into the earth. It is kept apart from the sheet (sheets hold palette
# colours only and are checked against a fresh render), so the map can also fade or tint it. Run after forge-voxel.mjs:
#   python3 tools/gen/forge-map-floor.py <unit id>=<paved share 0..1> ...
# writes forge/voxel/floors/<unit id>.png (one frame, the sheet's frame size) and adds it to forge/voxel/floors/index.json
# ({ id: { image, w, h, origin } }, the origin being the sheet's, so floor and sprite line up when drawn at the same spot).
# Tile geometry (matches tools/gen/forge-map-art.py): 4 pixels per unit across, 2 per unit in depth (the map's 30 degree
# view), the hex centre at the frame's origin.
import json, math, os, sys
from PIL import Image

SHEETS = os.path.join(os.path.dirname(__file__), '..', '..', 'forge', 'voxel', 'sheets')
EARTH = [(196, 168, 120), (184, 154, 106), (206, 182, 138)]
SETT = [(170, 164, 150), (150, 144, 132), (186, 180, 166)]
MORTAR = (110, 104, 94)


def rnd(i, j, k=0, seed=7):
    h = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791) ^ (seed * 2654435761)
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return (h & 0xffff) / 65535


def floor_image(w, h, ox, oy, paved, rx=11.6, ry=23.5, seed=7, px=2, cy=-3.0):
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0)); pix = img.load()
    for by in range(0, h, px):
        for bx in range(0, w, px):
            tx = (bx + px / 2 - ox) / 4.0; ty = -(by + px / 2 - oy) / 2.0 - cy
            a = math.atan2(ty / ry, tx / rx)
            wob = 1 + 0.07 * math.sin(3 * a + seed) + 0.05 * math.sin(5 * a + 2 * seed)
            d = math.hypot(tx / rx, ty / ry) / wob
            if d > 1: continue
            i, j = bx // px, by // px
            dens = 1.0 if d < 0.62 else (1 - (d - 0.62) / 0.38) ** 1.4
            if rnd(i, j, 0, seed) > dens: continue
            pv = paved > 0 and (d < paved - 0.1 or (d < paved + 0.08 and rnd(i, j, 1, seed) < (paved + 0.08 - d) / 0.18))
            if pv:
                # setts: 6 x 3 pixel stones in staggered rows with dark joints
                sx, sy = bx, by
                row = sy // 3; col = (sx + (row % 2) * 3) // 6
                joint = (sy % 3 == 2) or ((sx + (row % 2) * 3) % 6 == 5)
                c = MORTAR if joint else SETT[int(rnd(col, row, 2, seed) * 3) % 3]
                alpha = 235
            else:
                c = EARTH[0] if rnd(i, j, 3, seed) > 0.25 else EARTH[1 + int(rnd(i, j, 4, seed) * 2)]
                alpha = 150 if d < 0.62 else 120
            for yy in range(by, min(by + px, h)):
                for xx in range(bx, min(bx + px, w)):
                    if pv:
                        row = yy // 3; joint = (yy % 3 == 2) or ((xx + (row % 2) * 3) % 6 == 5)
                        cc = MORTAR if joint else SETT[int(rnd((xx + (row % 2) * 3) // 6, row, 2, seed) * 3) % 3]
                        pix[xx, yy] = cc + (alpha,)
                    else:
                        pix[xx, yy] = c + (alpha,)
    return img


FLOORS = os.path.join(os.path.dirname(__file__), '..', '..', 'forge', 'voxel', 'floors')


def apply(uid, paved):
    j = json.load(open(os.path.join(SHEETS, uid + '.json')))
    a = j['anims']['idle'] if 'idle' in j['anims'] else next(iter(j['anims'].values()))
    f, o = a['frame'], a['origin']
    os.makedirs(FLOORS, exist_ok=True)
    floor_image(f['w'], f['h'], o['x'], o['y'], paved).save(os.path.join(FLOORS, uid + '.png'))
    ip = os.path.join(FLOORS, 'index.json')
    idx = json.load(open(ip)) if os.path.exists(ip) else {}
    idx[uid] = {'image': uid + '.png', 'w': f['w'], 'h': f['h'], 'origin': o, 'paved': paved}
    json.dump(dict(sorted(idx.items())), open(ip, 'w'), indent=1)
    open(ip, 'a').write('\n')


if __name__ == '__main__':
    for arg in sys.argv[1:]:
        uid, v = arg.split('='); apply(uid, float(v))
