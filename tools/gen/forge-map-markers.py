# Resource markers: a round medallion per resource with a clear flat icon of what it is, floating above the resource's
# object on the tile (the object is the Sprite Forge sheet world-res-<id>; the marker names it at a glance, as the game's
# fish icon does). The rim colour says the class: green bonus, purple luxury, red strategic. Each icon is drawn by hand
# below from simple shapes, outlined in ink.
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
SEA = ((196, 224, 236), (170, 204, 222))      # sea and lake resources: a sea-blue face
PALE = ((176, 156, 120), (150, 130, 96))    # pale things (white stone, salt, wool) on a darker face so they show
PALE_IDS = set()   # the icons carry their own outline, so no face needs darkening
INK = (40, 30, 24)
S = 64; RAD = 29; CX = CY = 31


# ---- flat pictograms, 40 x 40, drawn in simple shapes and outlined in ink ----
C = dict(ink=(40, 30, 24), gold=(232, 186, 60), goldD=(186, 136, 36), brown=(140, 92, 52), brownD=(96, 62, 34), cream=(246, 238, 214),
         white=(250, 250, 246), grey=(150, 150, 146), greyD=(96, 96, 96), greyL=(200, 200, 196), green=(92, 160, 64), greenD=(52, 110, 44),
         greenL=(150, 204, 100), red=(206, 52, 42), redD=(150, 30, 30), orange=(236, 136, 36), yellow=(246, 214, 60), blue=(70, 140, 206),
         blueD=(40, 90, 150), blueL=(140, 196, 236), pink=(242, 150, 180), purple=(130, 70, 170), purpleL=(184, 130, 214), tan=(214, 180, 120),
         tanD=(170, 134, 80), black=(40, 40, 46), jade=(70, 170, 120), jadeD=(40, 120, 84), rust=(170, 80, 44), sand=(226, 206, 150), salmon=(236, 130, 110), beige=(232, 216, 176))


def E(x0, y0, x1, y1, c): return ('e', (x0, y0, x1, y1), c)
def R(x0, y0, x1, y1, c): return ('r', (x0, y0, x1, y1), c)
def Pg(pts, c): return ('p', pts, c)
def L(pts, c, w=2): return ('l', pts, c, w)


def draw_icon(ops):
    from PIL import ImageFilter
    S = 40
    base = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(base)
    mask = Image.new('L', (S, S), 0); dm = ImageDraw.Draw(mask)
    for op in ops:
        kind = op[0]
        if kind == 'e': dm.ellipse(op[1], fill=255)
        elif kind == 'r': dm.rectangle(op[1], fill=255)
        elif kind == 'p': dm.polygon(op[1], fill=255)
        elif kind == 'l': dm.line(op[1], fill=255, width=op[3])
    ink = mask.filter(ImageFilter.MaxFilter(3))
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0)); out.paste(C['ink'] + (255,), (0, 0), ink)
    for op in ops:
        kind, c = op[0], C[op[2]] if isinstance(op[2], str) else op[2]
        if kind == 'e': d.ellipse(op[1], fill=c + (255,))
        elif kind == 'r': d.rectangle(op[1], fill=c + (255,))
        elif kind == 'p': d.polygon(op[1], fill=c + (255,))
        elif kind == 'l': d.line(op[1], fill=c + (255,), width=op[3])
    out.alpha_composite(base)
    return out


def ear(x, y):  # one wheat ear: stacked grains
    return [E(x - 3, y + k * 3, x, y + k * 3 + 4, 'gold') for k in range(4)] + [E(x, y + k * 3 + 1, x + 3, y + k * 3 + 5, 'gold') for k in range(4)]


ICONS = {
    'wheat': [L([(20, 36), (12, 12)], 'goldD', 2), L([(20, 36), (20, 10)], 'goldD', 2), L([(20, 36), (28, 12)], 'goldD', 2)] + ear(12, 5) + ear(20, 3) + ear(28, 5) + [R(14, 26, 26, 29, 'brown')],
    'rice': [E(6, 20, 34, 36, 'brown'), R(6, 20, 34, 27, 'brown'), E(6, 17, 34, 25, 'cream')] + [E(10 + k * 4, 16 + (k % 2) * 2, 14 + k * 4, 21 + (k % 2) * 2, 'white') for k in range(5)] + [L([(28, 16), (32, 4)], 'greenD', 2), E(29, 3, 35, 8, 'greenL')],
    'cattle': [E(9, 10, 31, 34, 'brown'), E(13, 24, 27, 35, 'beige'), E(15, 28, 18, 31, 'brownD'), E(22, 28, 25, 31, 'brownD'), E(13, 16, 17, 20, 'ink'), E(23, 16, 27, 20, 'ink'), Pg([(9, 12), (2, 6), (4, 3), (12, 10)], 'cream'), Pg([(31, 12), (38, 6), (36, 3), (28, 10)], 'cream'), E(4, 14, 10, 19, 'brown'), E(30, 14, 36, 19, 'brown')],
    'sheep': [E(4, 12, 32, 32, 'white')] + [E(x, y, x + 9, y + 9, 'white') for x, y in ((3, 10), (11, 7), (20, 8), (24, 15), (5, 22), (16, 24))] + [E(26, 10, 37, 22, 'black'), E(31, 13, 33, 15, 'white'), R(9, 30, 12, 37, 'black'), R(22, 30, 25, 37, 'black')],
    'horses': [Pg([(10, 37), (12, 22), (8, 14), (14, 5), (22, 3), (32, 12), (33, 18), (27, 19), (22, 15), (20, 22), (26, 37)], 'brown'), Pg([(14, 5), (8, 14), (6, 24), (11, 18), (12, 10)], 'black'), E(20, 7, 23, 10, 'ink'), E(29, 13, 31, 15, 'ink'), Pg([(15, 3), (17, 0), (19, 4)], 'brown')],
    'camels': [E(8, 14, 30, 26, 'tan'), E(12, 8, 22, 18, 'tan'), R(10, 24, 13, 37, 'tanD'), R(25, 24, 28, 37, 'tanD'), L([(29, 18), (33, 8)], 'tan', 5), E(30, 5, 38, 11, 'tan'), E(34, 6, 36, 8, 'ink')],
    'deer': [E(12, 14, 28, 34, 'brown'), E(15, 26, 25, 35, 'tan'), E(15, 19, 18, 22, 'ink'), E(22, 19, 25, 22, 'ink'), L([(14, 14), (8, 4)], 'brownD', 2), L([(9, 8), (4, 6)], 'brownD', 2), L([(11, 10), (10, 3)], 'brownD', 2), L([(26, 14), (32, 4)], 'brownD', 2), L([(31, 8), (36, 6)], 'brownD', 2), L([(29, 10), (30, 3)], 'brownD', 2), E(6, 14, 13, 19, 'brown'), E(27, 14, 34, 19, 'brown')],
    'stone': [Pg([(4, 34), (6, 22), (14, 18), (20, 24), (20, 34)], 'greyL'), Pg([(16, 34), (18, 16), (26, 10), (34, 16), (36, 34)], 'grey'), Pg([(18, 16), (26, 10), (30, 14), (22, 19)], 'greyL')],
    'copper': [Pg([(4, 32), (8, 16), (20, 8), (34, 14), (36, 30), (22, 36)], 'rust'), E(10, 18, 18, 26, 'jade'), E(22, 22, 30, 30, 'orange'), E(24, 12, 30, 18, 'jade'), E(12, 28, 17, 33, 'orange')],
    'bananas': [L([(22, 4), (22, 10)], 'greenD', 3)] + [Pg([(22, 9), (8 + k * 7, 34 - abs(k - 1) * 3), (4 + k * 7, 30 - abs(k - 1) * 3), (18, 9)], 'yellow') for k in range(4)],
    'dates': [Pg([(18, 38), (19, 14), (22, 14), (23, 38)], 'brown')] + [L([(20, 14), (20 + dx, 14 + dy)], 'green', 3) for dx, dy in ((-14, 2), (-11, -8), (0, -12), (11, -8), (14, 2))] + [E(x, y, x + 5, y + 5, 'rust') for x, y in ((13, 15), (17, 18), (22, 16))],
    'bamboo': [R(x, 4 + o, x + 5, 38, 'green') for x, o in ((8, 4), (17, 0), (26, 6))] + [R(x - 1, y, x + 6, y + 1, 'greenD') for x, o in ((8, 4), (17, 0), (26, 6)) for y in (14 + o, 26 + o)] + [E(30, 4, 38, 9, 'greenL')],
    'wine': [L([(20, 3), (20, 9)], 'brownD', 3), E(20, 3, 32, 10, 'green')] + [E(x, y, x + 8, y + 8, 'purple') for x, y in ((8, 10), (16, 10), (24, 10), (11, 17), (19, 17), (15, 24))] + [E(x + 2, y + 2, x + 4, y + 4, 'purpleL') for x, y in ((8, 10), (16, 10), (24, 10), (11, 17), (19, 17), (15, 24))],
    'silk': [E(4, 12, 14, 34, 'purple'), R(9, 12, 30, 34, 'purpleL'), E(25, 12, 35, 34, 'purpleL'), E(27, 17, 33, 29, 'purple'), Pg([(10, 30), (4, 38), (20, 38), (22, 32)], 'purpleL'), L([(12, 16), (28, 16)], 'white', 1), L([(12, 24), (28, 24)], 'white', 1)],
    'incense': [Pg([(8, 24), (32, 24), (28, 36), (12, 36)], 'goldD'), R(6, 21, 34, 25, 'gold'), L([(16, 20), (12, 12), (16, 6)], 'greyL', 3), L([(24, 20), (28, 12), (24, 4)], 'greyL', 3)],
    'olives': [L([(4, 34), (34, 6)], 'brown', 2)] + [E(x, y, x + 11, y + 6, 'green') for x, y in ((8, 20), (18, 10), (22, 22), (6, 10))] + [E(x, y, x + 7, y + 8, 'greenD') for x, y in ((14, 24), (26, 12))],
    'citrus': [E(6, 10, 32, 36, 'orange'), E(10, 14, 16, 20, 'yellow'), L([(19, 10), (19, 5)], 'brownD', 2), Pg([(20, 6), (32, 2), (30, 10)], 'green')],
    'saffron': [L([(20, 38), (20, 24)], 'green', 2)] + [Pg([(20, 24), (20 + dx, 8), (20 + dx * 0.3 + 4 * (1 if dx >= 0 else -1), 14)], 'purpleL') for dx in (-10, -3, 4, 11)] + [L([(20, 22), (16, 10)], 'red', 2), L([(20, 22), (24, 10)], 'red', 2), L([(20, 22), (20, 8)], 'red', 2)],
    'cherry': [L([(12, 26), (22, 6)], 'greenD', 2), L([(28, 24), (22, 6)], 'greenD', 2), Pg([(22, 6), (34, 2), (30, 10)], 'green'), E(4, 22, 18, 36, 'red'), E(22, 20, 36, 34, 'red'), E(7, 25, 10, 28, 'pink'), E(25, 23, 28, 26, 'pink')],
    'honey': [Pg([(10, 12), (30, 12), (34, 26), (28, 36), (12, 36), (6, 26)], 'gold'), R(12, 8, 28, 13, 'goldD'), L([(8, 22), (32, 22)], 'goldD', 2), E(26, 4, 36, 12, 'yellow'), L([(28, 6), (34, 10)], 'black', 2), E(25, 2, 30, 6, 'white')],
    'cheese': [Pg([(4, 22), (36, 10), (36, 32), (4, 34)], 'yellow'), Pg([(4, 22), (36, 10), (34, 8), (4, 20)], 'gold'), E(12, 24, 18, 30, 'goldD'), E(24, 18, 29, 23, 'goldD'), E(26, 26, 31, 31, 'goldD')],
    'marble': [R(12, 8, 28, 34, 'white'), R(8, 4, 32, 9, 'white'), R(8, 33, 32, 38, 'white'), L([(16, 10), (16, 32)], 'greyL', 1), L([(20, 10), (20, 32)], 'greyL', 1), L([(24, 10), (24, 32)], 'greyL', 1)],
    'salt': [Pg([(4, 36), (20, 8), (36, 36)], 'white'), Pg([(20, 8), (36, 36), (26, 36)], 'greyL'), R(6, 34, 34, 38, 'greyL')],
    'silver': [Pg([(4, 30), (10, 20), (30, 20), (36, 30)], 'greyL'), Pg([(10, 20), (14, 14), (34, 14), (30, 20)], 'white'), Pg([(30, 20), (34, 14), (38, 24), (36, 30)], 'grey')],
    'gold_ore': [Pg([(6, 30), (8, 18), (18, 10), (30, 12), (36, 24), (30, 34), (14, 36)], 'gold'), Pg([(8, 18), (18, 10), (24, 14), (14, 20)], 'yellow'), E(24, 22, 28, 26, 'goldD')],
    'jade': [E(4, 4, 36, 36, 'jade'), E(14, 14, 26, 26, 'cream'), E(8, 8, 16, 14, 'greenL')],
    'iron': [Pg([(4, 34), (8, 26), (32, 26), (36, 34)], 'greyD'), Pg([(8, 26), (11, 22), (35, 22), (32, 26)], 'grey'), Pg([(32, 26), (35, 22), (38, 30), (36, 34)], 'black'), Pg([(10, 22), (14, 14), (30, 14), (34, 22)], 'greyD'), Pg([(14, 14), (17, 10), (33, 10), (30, 14)], 'grey'), Pg([(30, 14), (33, 10), (36, 18), (34, 22)], 'black')],
    'nitre': [Pg([(10, 36), (12, 14), (16, 10), (20, 36)], 'white'), Pg([(18, 36), (22, 6), (26, 4), (30, 36)], 'white'), Pg([(4, 36), (6, 24), (9, 22), (12, 36)], 'greyL'), Pg([(28, 36), (32, 20), (35, 18), (36, 36)], 'greyL')],
    'dyes': [Pg([(8, 16), (32, 16), (30, 36), (10, 36)], 'brown'), E(8, 12, 32, 20, 'blue'), E(10, 4, 18, 12, 'red'), E(20, 2, 28, 10, 'yellow'), E(24, 8, 30, 14, 'purple')],
    'spices': [Pg([(8, 30), (20, 10), (30, 6), (34, 10), (24, 22), (12, 34)], 'red'), Pg([(28, 6), (32, 2), (36, 4), (34, 10)], 'green'), E(4, 26, 14, 36, 'redD')],
    'tea': [Pg([(6, 34), (10, 16), (22, 6), (34, 4), (32, 18), (22, 30)], 'green'), L([(8, 32), (30, 8)], 'greenD', 2), Pg([(4, 30), (14, 22), (12, 34)], 'greenL')],
    'cotton': [L([(20, 38), (20, 22)], 'brownD', 2)] + [E(x, y, x + 13, y + 13, 'white') for x, y in ((6, 12), (20, 12), (13, 4), (13, 16))] + [Pg([(12, 24), (20, 30), (28, 24), (20, 28)], 'brown')],
    'sugar': [R(x, 6 + o, x + 4, 38, 'greenL') for x, o in ((8, 6), (16, 0), (24, 4))] + [R(x - 1, 20 + o, x + 5, 21 + o, 'greenD') for x, o in ((8, 6), (16, 0), (24, 4))] + [Pg([(18, 6), (30, 2), (24, 10)], 'green'), E(28, 26, 36, 34, 'white'), E(30, 30, 34, 36, 'white')],
    'truffles': [E(6, 14, 30, 36, 'black'), E(10, 18, 14, 22, 'greyD'), E(18, 26, 22, 30, 'greyD'), E(22, 16, 25, 19, 'greyD'), Pg([(26, 12), (36, 6), (32, 18)], 'green')],
    'papyrus': [R(8, 6, 32, 34, 'beige'), E(4, 4, 12, 10, 'tan'), E(4, 30, 12, 36, 'tan'), E(28, 4, 36, 10, 'tan'), E(28, 30, 36, 36, 'tan'), L([(12, 14), (28, 14)], 'brownD', 1), L([(12, 20), (26, 20)], 'brownD', 1), L([(12, 26), (28, 26)], 'brownD', 1)],
    'furs': [Pg([(6, 10), (12, 4), (16, 10), (24, 10), (28, 4), (34, 10), (30, 20), (34, 34), (24, 30), (16, 30), (6, 34), (10, 20)], 'orange'), E(14, 14, 26, 26, 'beige')],
    'ivory': [Pg([(6, 36), (10, 22), (18, 12), (30, 6), (34, 8), (24, 16), (16, 28), (12, 36)], 'cream'), Pg([(30, 6), (34, 8), (32, 12), (28, 10)], 'beige')],
    'fish': [Pg([(4, 20), (16, 10), (26, 12), (30, 20), (26, 28), (16, 30)], 'blueL'), Pg([(28, 20), (38, 10), (38, 30)], 'blue'), E(10, 16, 14, 20, 'ink')],
    'crabs': [E(8, 16, 32, 34, 'red'), L([(10, 22), (4, 30)], 'red', 2), L([(30, 22), (36, 30)], 'red', 2), L([(12, 18), (6, 8)], 'red', 3), L([(28, 18), (34, 8)], 'red', 3), E(2, 2, 10, 10, 'red'), E(30, 2, 38, 10, 'red'), E(14, 18, 18, 22, 'white'), E(22, 18, 26, 22, 'white')],
    'whales': [Pg([(4, 30), (12, 20), (26, 18), (34, 24), (30, 32), (10, 34)], 'blueD'), Pg([(4, 30), (0, 22), (8, 26)], 'blueD'), E(10, 28, 30, 34, 'blueL'), L([(22, 18), (20, 8), (16, 4)], 'blueL', 2), L([(22, 18), (24, 8), (28, 4)], 'blueL', 2), E(26, 22, 29, 25, 'ink')],
    'turtles': [E(8, 10, 32, 32, 'green'), E(12, 14, 28, 28, 'greenD'), E(30, 16, 38, 24, 'greenL'), E(4, 6, 11, 12, 'greenL'), E(29, 6, 36, 12, 'greenL'), E(4, 30, 11, 36, 'greenL'), E(29, 30, 36, 36, 'greenL')],
    'seals': [Pg([(4, 34), (8, 22), (18, 16), (24, 10), (30, 8), (34, 12), (30, 18), (32, 34)], 'greyD'), E(24, 8, 36, 18, 'greyD'), E(30, 11, 32, 13, 'white'), Pg([(8, 30), (2, 36), (12, 36)], 'greyD')],
    'squid': [E(12, 2, 28, 22, 'pink')] + [L([(14 + k * 3, 20), (12 + k * 4, 36)], 'pink', 2) for k in range(5)] + [E(15, 12, 18, 15, 'ink'), E(22, 12, 25, 15, 'ink')],
    'salmon': [Pg([(6, 30), (14, 18), (26, 12), (32, 16), (26, 24), (14, 30)], 'salmon'), Pg([(6, 30), (2, 22), (2, 36)], 'salmon'), E(26, 14, 29, 17, 'ink'), L([(4, 36), (14, 34), (24, 36), (34, 34)], 'blueL', 2)],
    'mussels': [Pg([(6, 34), (4, 22), (12, 8), (20, 6), (22, 16), (16, 30)], 'blueD'), Pg([(12, 8), (20, 6), (18, 12), (12, 14)], 'blueL'), Pg([(20, 36), (22, 24), (30, 12), (36, 14), (34, 28)], 'blueD'), Pg([(30, 12), (36, 14), (33, 20), (29, 18)], 'blueL'), L([(10, 28), (16, 12)], 'black', 1), L([(24, 32), (32, 16)], 'black', 1)],
    'pearls': [Pg([(4, 24), (20, 34), (36, 24), (30, 36), (10, 36)], 'tan'), Pg([(4, 22), (8, 8), (20, 4), (32, 8), (36, 22)], 'beige'), E(14, 16, 26, 28, 'white'), E(16, 18, 20, 22, 'cream')],
    'amber': [Pg([(20, 4), (32, 18), (30, 32), (20, 36), (10, 32), (8, 18)], 'orange'), Pg([(20, 4), (26, 12), (16, 14)], 'yellow'), E(16, 20, 24, 28, 'brownD')],
    'murex': [Pg([(6, 34), (10, 20), (20, 8), (32, 6), (34, 18), (24, 30)], 'purpleL')] + [Pg([(x, y), (x - 4, y - 6), (x + 2, y - 2)], 'purple') for x, y in ((14, 18), (22, 12), (30, 10), (12, 28))] + [E(20, 18, 28, 26, 'purple')],
    'coral': [L([(20, 38), (20, 20)], 'red', 4), L([(20, 26), (10, 14)], 'red', 3), L([(10, 14), (8, 4)], 'red', 3), L([(10, 14), (14, 6)], 'red', 2), L([(20, 22), (30, 12)], 'red', 3), L([(30, 12), (32, 4)], 'red', 2), L([(30, 12), (36, 8)], 'red', 2), L([(20, 20), (20, 8)], 'red', 3)],
    'sponges': [E(6, 8, 34, 34, 'gold'), E(12, 14, 17, 19, 'goldD'), E(22, 12, 26, 16, 'goldD'), E(14, 24, 18, 28, 'goldD'), E(24, 22, 29, 27, 'goldD'), E(20, 30, 23, 33, 'goldD')],
    'caviar': [E(4, 18, 36, 36, 'blueD'), E(6, 18, 34, 28, 'blueL')] + [E(x, y, x + 4, y + 4, 'black') for x, y in ((10, 20), (15, 19), (20, 20), (25, 19), (12, 23), (18, 23), (23, 23), (28, 22))],
}


def disc(draw, r, fill):
    draw.ellipse((CX - r, CY - r, CX + r, CY + r), fill=fill)


def marker(rid, cls, water=False):
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse((CX - RAD + 2, CY - RAD + 3, CX + RAD + 2, CY + RAD + 3), fill=(0, 0, 0, 70))
    img.alpha_composite(sh)
    d = ImageDraw.Draw(img)
    disc(d, RAD + 1, INK)
    light, dark = RIM[cls]
    disc(d, RAD, dark)
    d.pieslice((CX - RAD, CY - RAD, CX + RAD, CY + RAD), 135, 315, fill=light)   # rim lit from the top left
    disc(d, RAD - 4, INK)
    face = PALE if rid in PALE_IDS else SEA if water else FACE
    disc(d, RAD - 5, face[1])
    d.pieslice((CX - RAD + 5, CY - RAD + 5, CX + RAD - 5, CY + RAD - 5), 135, 315, fill=face[0])
    # the resource's icon, centred on the face
    img.alpha_composite(draw_icon(ICONS[rid]), (CX - 19, CY - 19))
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
