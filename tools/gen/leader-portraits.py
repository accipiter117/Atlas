# Renders leader and city-state portraits from Sprite Forge sheets (December 2026). Called by
# tools/gen/leader-portraits.mjs with a task list: [{ id, sheet, colour }]. For each, the
# south-facing idle frame is painted in the owner's colour where the sheet's team mask says,
# cropped to head and shoulders, scaled up with hard pixels and centred in a 128 by 128 PNG,
# with a descriptor beside it: assets/sprites/portraits/<id>.png and <id>.json. Leader models
# (atlas-leader-*, atlas-envoy-*, tools/gen/forge-leaders.py) are cropped to a fixed window at the shoulders.
import json, os, sys
from PIL import Image

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(REPO, 'assets', 'sprites', 'portraits')
SIZE = 128
LEADER_SHOULDER = 64  # art pixels from a leader model's feet up to where its portrait ends

def rgb(hexs):
    h = hexs.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def ramp(colour):
    # The same ramp as src/render/art/spriteSheet.js teamRamp.
    c = rgb(colour)
    return [tuple(round(v * k if k <= 1 else v + (255 - v) * (k - 1) * 0.6) for v in c) for k in (0.5, 0.72, 1, 1.3, 1.6)]

def portrait(task):
    sheet_path = os.path.join(REPO, task['sheet'])
    d = json.load(open(sheet_path))
    base = os.path.dirname(sheet_path)
    img = Image.open(os.path.join(base, d['image'])).convert('RGBA')
    mask = Image.open(os.path.join(base, d['team']['image'])).convert('RGBA') if d.get('team') else None
    a = d['anims'].get('idle') or next(iter(d['anims'].values()))
    rows = d.get('rows') or d['directions']
    row = rows.index('S') if 'S' in rows else 0
    fw, fh = a['frame']['w'], a['frame']['h']
    box = (0, a['y'] + row * fh, fw, a['y'] + row * fh + fh)
    fr = img.crop(box)
    if mask is not None and task.get('colour'):
        m = mask.crop(box)
        rp = ramp(task['colour'])
        px, mp = fr.load(), m.load()
        for y in range(fh):
            for x in range(fw):
                if mp[x, y][3]:
                    r, g, b = rp[max(0, min(4, round((mp[x, y][0] - 40) / 50)))]
                    px[x, y] = (r, g, b, px[x, y][3])
    bb = fr.getbbox()
    if not bb:
        return False
    x0, y0, x1, y1 = bb
    if os.path.basename(task['sheet']).startswith(('atlas-leader-', 'atlas-envoy-')):
        # Leader models (drawn large, on one skeleton): a window half the portrait tall, ending at the
        # shoulders and centred where the figure stands, so every leader doubles cleanly; a tall hat
        # loses its tip, as in a painted portrait.
        bottom = y1 - LEADER_SHOULDER
        win = SIZE // 2
        ox = a['origin']['x']
        top = fr.crop((round(ox - win / 2), bottom - win, round(ox + win / 2), bottom))
        cx = win / 2
    else:
        top = fr.crop((x0, y0, x1, y0 + max(8, round((y1 - y0) * 0.48))))
        # Centre on the head: the columns used by the top few rows of the figure.
        cols = [x for x in range(top.width) if any(top.getpixel((x, y))[3] for y in range(min(top.height, 10)))]
        cx = (cols[0] + cols[-1]) / 2 if cols else top.width / 2
    side = max(top.height, 14)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(top, (round(side / 2 - cx), side - top.height), top)
    scale = max(1, SIZE // side)
    big = sq.resize((side * scale, side * scale), Image.NEAREST)
    canvas = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    canvas.paste(big, ((SIZE - big.width) // 2, SIZE - big.height), big)
    os.makedirs(OUT, exist_ok=True)
    canvas.save(os.path.join(OUT, task['id'] + '.png'))
    with open(os.path.join(OUT, task['id'] + '.json'), 'w') as f:
        json.dump({'id': task['id'], 'src': f"assets/sprites/portraits/{task['id']}.png", 'frame': {'w': SIZE, 'h': SIZE}, 'anchor': {'x': SIZE // 2, 'y': SIZE}, 'layout': 'image',
                   'credits': f"Head and shoulders from the Sprite Forge sheet {task['sheet']} ({d.get('credits', 'original Atlas art')}). {d.get('licence', 'Original art by the owner of Atlas, MIT')}."}, f, indent=2)
        f.write('\n')
    return True

tasks = json.load(open(sys.argv[1]))
done = sum(1 for t in tasks if portrait(t))
print(done, 'portraits drawn')
