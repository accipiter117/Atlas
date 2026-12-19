# Resource markers: a round medallion per resource with its own Sprite Forge picture inside, for the map to show
# over (or instead of) the object on the tile, as on a strategic map. The rim colour says the class: green bonus,
# purple luxury, red strategic. Built from the rendered resource sheets, so marker and object always match.
#   python3 tools/gen/forge-map-markers.py            (every resource in rules/base-ancient/resources.json)
# writes forge/voxel/markers/<resource id>.png (64 x 64, drawn at 4 pixels per unit like the sheets, so the map draws it
# at about a third) and forge/voxel/markers/index.json ({ id: { image, w, h, class } }).
import json, math, os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SHEETS = os.path.join(ROOT, 'forge', 'voxel', 'sheets')
OUT = os.path.join(ROOT, 'forge', 'voxel', 'markers')
RIM = {'bonus': ((92, 150, 62), (60, 104, 40)), 'luxury': ((150, 96, 196), (100, 60, 140)), 'strategic': ((196, 78, 58), (136, 46, 34))}
FACE = ((246, 238, 214), (226, 214, 184))
SEA = ((120, 168, 196), (92, 140, 172))      # sea and lake resources: a sea-blue face
PALE = ((176, 156, 120), (150, 130, 96))    # pale things (white stone, salt, wool) on a darker face so they show
PALE_IDS = {'stone', 'salt', 'marble', 'nitre', 'sheep', 'cotton', 'pearls'}
INK = (40, 30, 24)
S = 64; R = 27; CX = CY = 31


def disc(draw, r, fill):
    draw.ellipse((CX - r, CY - r, CX + r, CY + r), fill=fill)


def marker(rid, cls, water=False):
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse((CX - R + 2, CY - R + 3, CX + R + 2, CY + R + 3), fill=(0, 0, 0, 70))
    img.alpha_composite(sh)
    d = ImageDraw.Draw(img)
    disc(d, R + 1, INK)
    light, dark = RIM[cls]
    disc(d, R, dark)
    d.pieslice((CX - R, CY - R, CX + R, CY + R), 135, 315, fill=light)   # rim lit from the top left
    disc(d, R - 4, INK)
    face = PALE if rid in PALE_IDS else SEA if water else FACE
    disc(d, R - 5, face[1])
    d.pieslice((CX - R + 5, CY - R + 5, CX + R - 5, CY + R - 5), 135, 315, fill=face[0])
    # the resource's own picture, trimmed, fitted into the face
    j = json.load(open(os.path.join(SHEETS, f'world-res-{rid}.json')))
    a = j['anims'].get('idle') or j['anims']['walk']; f = a['frame']
    pic = Image.open(os.path.join(SHEETS, f'world-res-{rid}.png')).convert('RGBA').crop((0, a['y'], f['w'], a['y'] + f['h']))
    pic = pic.crop(pic.getbbox())
    room = 2 * (R - 8)
    k = min(1.0, room / max(pic.width, pic.height))
    if k < 1:
        pic = pic.resize((max(1, round(pic.width * k)), max(1, round(pic.height * k))), Image.BOX)
        px = pic.load()
        for y in range(pic.height):
            for x in range(pic.width):
                r, g, b, al = px[x, y]; px[x, y] = (r, g, b, 255 if al > 110 else 0)
    mask = Image.new('L', (S, S), 0); ImageDraw.Draw(mask).ellipse((CX - R + 5, CY - R + 5, CX + R - 5, CY + R - 5), fill=255)
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0)); layer.alpha_composite(pic, (CX - pic.width // 2, CY - pic.height // 2 + 1))
    layer.putalpha(Image.composite(layer.getchannel('A'), Image.new('L', (S, S), 0), mask))
    img.alpha_composite(layer)
    return img


if __name__ == '__main__':
    res = json.load(open(os.path.join(ROOT, 'rules', 'base-ancient', 'resources.json')))['entries']
    os.makedirs(OUT, exist_ok=True); idx = {}
    for r in res:
        water = any(t in ('coast', 'ocean', 'lake') for t in r.get('validTerrain', []))
        marker(r['id'], r['class'], water).save(os.path.join(OUT, r['id'] + '.png'))
        idx[r['id']] = {'image': r['id'] + '.png', 'w': S, 'h': S, 'class': r['class']}
    open(os.path.join(OUT, 'index.json'), 'w').write(json.dumps(idx, indent=1) + '\n')
    print(len(idx), 'markers')
