# The Continent: a hand-laid world map for the Witcher conversion (58 x 57 hexes), with each
# kingdom's start at its capital. Imported by tools/gen/witcher.py, which writes it to
# rules/witcher/mapPresets.json. Re-runnable and deterministic (a fixed random seed).
#
# Redrawn (Dec 2026) from a world map of the setting Matthew supplied (a 1413 x 2000 picture; not
# committed): the coastline below is our own hex outline of it, sampled hex by hex (land or sea),
# and the mountains, rivers, lakes, regions and capitals are placed by hand at the picture's
# coordinates, converted to hexes by px() at one even scale, so nothing is squashed. The map covers
# the Northern Kingdoms from Kovir and the Dragon Mountains to the Blue Mountains, the Skellige
# isles (drawn a little larger than on the picture so a kingdom fits on them), and only the
# northern edge of the Nilfgaardian Empire: Nazair, Mag Turga and Toussaint, south of the Amell,
# are Nilfgaard's home and its start, so the map stays on the North where the war is fought.
import math
import random

W, H = 58, 57
rng = random.Random(20261202)

# The picture's frame for this map, and the size of a hex on it (pixels).
X0, Y0, CW = 110, 40, 21.97
RH = CW * 0.866


def px(x, y):
    """A point on the reference picture, in this map's hex coordinates (centre() space)."""
    return ((x - X0) / CW - 0.5, (y - Y0) / RH - 0.5)


def centre(x, y):
    return (x + (0.5 if y % 2 else 0.0), y)


def in_poly(px_, py_, poly):
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > py_) != (y2 > py_) and px_ < (x2 - x1) * (py_ - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def seg_dist(p, a, b):
    ax, ay = a; bx, by = b; qx, qy = p
    dx, dy = bx - ax, by - ay
    t = 0 if dx == dy == 0 else max(0, min(1, ((qx - ax) * dx + (qy - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(qx - (ax + t * dx), qy - (ay + t * dy))


def near_line(p, pts, width):
    return any(seg_dist(p, pts[i], pts[i + 1]) <= width for i in range(len(pts) - 1))


# ---------- Land: our hex outline of the reference (# land, . sea), cleaned in build() ----------
MASK = [
    '...##########################.###.##.###.#################',
    '..######.################################################.',
    '..########################################################',
    '.########################################################.',
    '.#########################################################',
    '#########################################################.',
    '..########################################################',
    '.########################################################.',
    '.##########..############################################.',
    '.#######......####..#####################################.',
    '.#######......####....###################################.',
    '.###.........####......##################################.',
    '.###.........###.......###################################',
    '..#..........#.........##################################.',
    '.......................###################################',
    '.....................####################################.',
    '....................######################################',
    '....................#####################################.',
    '...................#######################################',
    '..................#######################################.',
    '...................#######################################',
    '...................######################################.',
    '....................######################################',
    '....................#####################################.',
    '....................######################################',
    '....................#####################################.',
    '......................#..#################################',
    '....................#####################################.',
    '.....................#####################################',
    '.....................####################################.',
    '.................###..####################################',
    '................#########################################.',
    '................########################.#################',
    '.............############################################.',
    '..................########################################',
    '...................########.#############################.',
    '...................#######.###############################',
    '..................##########################.############.',
    '...................#######################################',
    '...................#####.#.###########.....#############..',
    '....................#######.####....##.###################',
    '....................##########.#####.####################.',
    '.....................####.####.###########################',
    '......................##.################################.',
    '.......................###################################',
    '......................###################################.',
    '.......................################.#################.',
    '.......................################################.#.',
    '.......................###################################',
    '.......................##################################.',
    '......................####################################',
    '........................################################..',
    '.........................#################################',
    '.........................################################.',
    '.........................##.##############################',
    '........................#################################.',
    '.........................#################################',
]


def ellipse(cx, cy, rx, ry, n=14):
    return [(cx + rx * math.cos(2 * math.pi * k / n), cy + ry * math.sin(2 * math.pi * k / n)) for k in range(n)]


# Skellige: each isle at its place on the picture, spread and grown 1.8 times about Ard Skellig
# so the islanders have room for a kingdom. (centre x, y, radius x, y in picture pixels)
SKELLIGE_AT = (300, 815)
SKELLIGE = [
    ('Ard Skellig', 312, 812, 30, 40), ('An Skellig', 352, 757, 20, 12), ('Spikeroog', 268, 760, 11, 20),
    ('Hindarsfjall', 360, 812, 9, 9), ('Faroe', 352, 846, 13, 7), ('Undvik', 262, 868, 15, 10), ('Isle of Mists', 210, 840, 9, 7),
]


def skellige_polys():
    out = []
    for _name, x, y, rx, ry in SKELLIGE:
        cx = SKELLIGE_AT[0] + (x - SKELLIGE_AT[0]) * 1.8
        cy = SKELLIGE_AT[1] + (y - SKELLIGE_AT[1]) * 1.8
        gx, gy = px(cx, cy)
        out.append(ellipse(gx, gy, max(1.1, rx * 1.8 / CW), max(1.0, ry * 1.8 / RH)))
    return out


ISLANDS = skellige_polys()
# Lakes (picture pixels: centre and radii): Vizima, Loc Eskalott in Rivia, Toussaint's, Nazair's.
LAKES = [ellipse(*px(780, 563), 1.0, 0.75), ellipse(*px(1072, 700), 0.9, 0.8), ellipse(*px(982, 925), 0.8, 0.6), ellipse(*px(716, 1090), 0.8, 0.6)]

# ---------- Regions (named on the map at strategic zoom; nearest seed wins) ----------
REGIONS = [
    # id, name, seed point (picture pixels), biome
    ('kovir', 'Kovir and Poviss', (330, 170), 'north'),
    ('hengfors', 'The Hengfors League', (700, 150), 'frost'),
    ('redania', 'Redania', (700, 390), 'farm'),
    ('kaedwen', 'Kaedwen', (1110, 280), 'woods'),
    ('velen', 'Velen and Pontaria', (610, 580), 'bog'),
    ('temeria', 'Temeria', (790, 625), 'farm'),
    ('aedirn', 'Aedirn', (1150, 600), 'upland'),
    ('dol_blathanna', 'Dol Blathanna', (1290, 455), 'valley'),
    ('mahakam', 'Mahakam', (975, 560), 'peaks'),
    ('cidaris', 'Cidaris, Kerack and Verden', (470, 690), 'coastland'),
    ('brokilon', 'Brokilon', (650, 740), 'deepwood'),
    ('angren', 'Angren', (930, 740), 'bog'),
    ('lyria', 'Lyria and Rivia', (1160, 695), 'upland'),
    ('sodden', 'Sodden and Brugge', (860, 850), 'farm'),
    ('dol_angra', 'Dol Angra', (1130, 850), 'upland'),
    ('cintra', 'Cintra', (650, 910), 'coastland'),
    ('nazair', 'Nazair and Attre', (690, 1040), 'south'),
    ('mag_turga', 'Mag Turga', (925, 1075), 'south'),
    ('toussaint', 'Toussaint', (1140, 1045), 'vine'),
    ('skellige', 'The Skellige Isles', (305, 815), 'isles'),
]

# terrain mix (weights), hills chance, feature chances
BIOMES = {
    'north': dict(t={'tundra': 4, 'plains': 3, 'grassland': 1}, hills=0.35, f={'forest': 0.25}),
    'frost': dict(t={'tundra': 5, 'snow': 1, 'plains': 1}, hills=0.25, f={'forest': 0.3}),
    'farm': dict(t={'grassland': 5, 'plains': 4}, hills=0.12, f={'forest': 0.18}),
    'woods': dict(t={'plains': 4, 'grassland': 2, 'tundra': 1}, hills=0.25, f={'forest': 0.42}),
    'bog': dict(t={'grassland': 6, 'plains': 2}, hills=0.05, f={'marsh': 0.3, 'forest': 0.2}),
    'upland': dict(t={'plains': 4, 'grassland': 4}, hills=0.35, f={'forest': 0.2}),
    'valley': dict(t={'grassland': 6, 'plains': 2}, hills=0.2, f={'forest': 0.35}),
    'peaks': dict(t={'plains': 3, 'tundra': 2}, hills=0.7, f={'forest': 0.1}),
    'deepwood': dict(t={'grassland': 5, 'plains': 2}, hills=0.08, f={'forest': 0.85}),
    'coastland': dict(t={'grassland': 5, 'plains': 3}, hills=0.1, f={'forest': 0.12}),
    'south': dict(t={'plains': 5, 'grassland': 4, 'desert': 1}, hills=0.12, f={'forest': 0.1}),
    'vine': dict(t={'grassland': 5, 'plains': 2}, hills=0.45, f={'forest': 0.15}),
    'sand': dict(t={'desert': 7, 'plains': 2}, hills=0.15, f={}),
    'isles': dict(t={'tundra': 3, 'grassland': 3, 'plains': 2}, hills=0.45, f={'forest': 0.3}),
}

# ---------- Mountains (ridges through picture points, half-width in hexes) ----------
def ridge(pts, w):
    return ([px(*p) for p in pts], w)


RIDGES = [
    ridge([(140, 62), (400, 58), (650, 62), (880, 70)], 0.9),                    # the Dragon Mountains
    ridge([(150, 110), (175, 230)], 0.8),                                          # Poviss's coast range
    ridge([(912, 130), (905, 280), (900, 415)], 0.8),                              # the Kestrel Mountains
    ridge([(1330, 60), (1360, 300), (1365, 560), (1360, 800), (1372, 1130)], 1.3), # the Blue Mountains
    ridge([(1180, 90), (1290, 110)], 0.6),                                         # Kaedwen's northern peaks
    ridge([(965, 445), (982, 560), (995, 640), (965, 700)], 1.2),                  # Mahakam
    ridge([(780, 930), (870, 965), (960, 1000), (1020, 960)], 1.0),               # the Amell range
    ridge([(1195, 830), (1205, 950), (1235, 1080)], 0.9),                          # between Dol Angra and Toussaint
    ridge([(1100, 955), (1112, 965)], 0.6),                                        # Mount Gorgon
    ridge([(660, 985), (730, 1060)], 0.7),                                         # Nazair's hills
    ridge([(1060, 1125), (1250, 1130)], 0.8),                                      # the Tir Tochair, the southern edge
    ridge([(300, 805), (318, 822)], 0.35),                                         # Ard Skellig's peak
]


# ---------- Rivers: bank paths (tiles on one bank) and which edges the water runs along ----------
# A west-flowing river runs along the south-west and south-east edges of its north bank;
# a south-flowing one along the east and south-east edges of its west bank.
def line_tiles(a, b):
    out = []
    steps = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) * 2) + 1
    for i in range(steps + 1):
        t = i / steps
        x = round(a[0] + (b[0] - a[0]) * t)
        y = round(a[1] + (b[1] - a[1]) * t)
        if not out or out[-1] != (x, y):
            out.append((x, y))
    return out


def river(name, pts, flow):
    return (name, [px(*p) for p in pts], flow)


RIVERS = [
    river('Pontar', [(1300, 205), (1220, 290), (1150, 370), (1100, 405), (1000, 420), (900, 425), (840, 450), (790, 480), (740, 505), (680, 525), (600, 545)], 'west'),
    river('Yaruga', [(1200, 720), (1100, 745), (1055, 770), (1000, 785), (950, 800), (895, 808), (830, 812), (780, 822), (730, 838), (660, 852), (600, 862)], 'west'),
    river('Ismena', [(775, 565), (700, 560), (630, 570)], 'west'),
    river('Dyfne', [(1300, 470), (1150, 455), (1060, 450), (1005, 440)], 'west'),
    river('Gwenllech', [(1280, 120), (1200, 195), (1050, 212), (935, 225)], 'west'),
    river('Toina', [(860, 440), (870, 560), (880, 700), (880, 800)], 'south'),
    river('Sansretour', [(1150, 1060), (1080, 1050), (1000, 1110)], 'west'),
    river('Velda', [(1010, 930), (1000, 1040), (980, 1120)], 'south'),
]

# ---------- Starts (the capitals, at their places on the picture) ----------
STARTS = {
    'temeria': (818, 568),      # Vizima, on the east shore of its lake
    'redania': (735, 415),      # Tretogor
    'kaedwen': (1045, 200),     # Ard Carraigh
    'aedirn': (1235, 590),      # Vengerberg
    'nilfgaard': (905, 1060),   # Mag Turga: the Empire's northern province, its start on this map
    'skellige': (300, 805),     # Kaer Trolde, on Ard Skellig
    'kovir': (385, 175),        # Lan Exeter
    'scoiatael': (1225, 470),   # Dol Blathanna, under the Blue Mountains
}
STARTS = {civ: tuple(round(v) for v in (px(*p)[0] - (0.5 if round(px(*p)[1]) % 2 else 0), px(*p)[1])) for civ, p in STARTS.items()}

# ---------- Resources: (region, resource, how many) ----------
RESOURCES = [
    ('kovir', 'iron', 3), ('kovir', 'stone', 2), ('kovir', 'deer', 2), ('kovir', 'silk', 2), ('kovir', 'wheat', 2), ('kovir', 'wine', 1),
    ('hengfors', 'deer', 3), ('hengfors', 'iron', 1), ('hengfors', 'horses', 1),
    ('redania', 'wheat', 3), ('redania', 'cattle', 2), ('redania', 'horses', 2), ('redania', 'wine', 2), ('redania', 'stone', 1),
    ('kaedwen', 'iron', 2), ('kaedwen', 'deer', 3), ('kaedwen', 'horses', 2), ('kaedwen', 'cattle', 1), ('kaedwen', 'silk', 1),
    ('velen', 'cattle', 2), ('velen', 'wheat', 1), ('velen', 'incense', 1),
    ('temeria', 'wheat', 3), ('temeria', 'cattle', 2), ('temeria', 'wine', 1), ('temeria', 'horses', 1), ('temeria', 'stone', 2), ('temeria', 'iron', 1),
    ('aedirn', 'wheat', 2), ('aedirn', 'stone', 2), ('aedirn', 'iron', 1), ('aedirn', 'wine', 2), ('aedirn', 'horses', 1),
    ('dol_blathanna', 'silk', 2), ('dol_blathanna', 'deer', 3), ('dol_blathanna', 'wheat', 1), ('dol_blathanna', 'horses', 1), ('dol_blathanna', 'wine', 1),
    ('mahakam', 'iron', 2), ('mahakam', 'stone', 2),
    ('cidaris', 'wheat', 1), ('cidaris', 'wine', 1), ('cidaris', 'cattle', 1),
    ('brokilon', 'deer', 3), ('brokilon', 'silk', 2),
    ('angren', 'cattle', 1), ('angren', 'iron', 1), ('angren', 'deer', 1),
    ('sodden', 'wheat', 3), ('sodden', 'cattle', 2), ('sodden', 'horses', 1),
    ('lyria', 'stone', 1), ('lyria', 'iron', 1), ('lyria', 'wine', 1), ('lyria', 'cattle', 1),
    ('dol_angra', 'horses', 2), ('dol_angra', 'iron', 1), ('dol_angra', 'wheat', 1),
    ('cintra', 'horses', 2), ('cintra', 'cattle', 2), ('cintra', 'wine', 1),
    ('nazair', 'wheat', 2), ('nazair', 'iron', 1), ('nazair', 'incense', 1), ('nazair', 'stone', 1),
    ('mag_turga', 'wheat', 2), ('mag_turga', 'horses', 2), ('mag_turga', 'iron', 1), ('mag_turga', 'incense', 1), ('mag_turga', 'wine', 1),
    ('toussaint', 'wine', 4), ('toussaint', 'cattle', 1), ('toussaint', 'horses', 1),
    ('skellige', 'deer', 3), ('skellige', 'iron', 1), ('skellige', 'silk', 1), ('skellige', 'cattle', 2), ('skellige', 'horses', 1),
]
RES_TERRAIN = {
    'wheat': {'plains', 'grassland'}, 'cattle': {'grassland'}, 'stone': {'grassland', 'plains', 'desert'}, 'wine': {'plains', 'grassland'},
    'silk': {'grassland', 'plains'}, 'incense': {'desert', 'plains'}, 'horses': {'grassland', 'plains'}, 'iron': {'plains', 'grassland', 'desert', 'tundra'},
    'deer': {'grassland', 'plains', 'tundra'},
}
RES_NEEDS_FOREST = {'silk', 'deer'}
FISH_PER_COAST = 0.14


def build():
    terrain = [['ocean'] * W for _ in range(H)]
    hills = [[False] * W for _ in range(H)]
    feature = [[None] * W for _ in range(H)]
    resource = [[None] * W for _ in range(H)]
    region = [[None] * W for _ in range(H)]
    land = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            p = centre(x, y)
            if MASK[y][x] == '#' or any(in_poly(p[0], p[1], isl) for isl in ISLANDS):
                land[y][x] = True
    # Clean the outline: the east edge is the Blue Mountains (land), and any pocket of "sea"
    # inside the land that is not joined to the open sea (a river line, a lettering) is land.
    for y in range(H):
        land[y][W - 1] = land[y][W - 1] or land[y][W - 2]
    seen = [[False] * W for _ in range(H)]
    for y0 in range(H):
        for x0 in range(W):
            if land[y0][x0] or seen[y0][x0]:
                continue
            comp, stack, edge = [], [(x0, y0)], False
            seen[y0][x0] = True
            while stack:
                x, y = stack.pop()
                comp.append((x, y))
                if x == 0 or y == H - 1 or (y == 0 and x < W // 3):
                    edge = True
                odd = y % 2
                for dx, dy in ((1, 0), (-1, 0), (0 + odd, -1), (-1 + odd, -1), (0 + odd, 1), (-1 + odd, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and not land[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if not edge and len(comp) < 40:
                for x, y in comp:
                    land[y][x] = True
    # Regions: nearest seed (Skellige for the isles only).
    for y in range(H):
        for x in range(W):
            if not land[y][x]:
                continue
            p = centre(x, y)
            island = any(in_poly(p[0], p[1], isl) for isl in ISLANDS)
            best = None
            for rid, _, seed, _b in REGIONS:
                if (rid == 'skellige') != island:
                    continue
                d = dist(p, px(*seed))
                if best is None or d < best[0]:
                    best = (d, rid)
            region[y][x] = best[1]
    biome_of = {rid: b for rid, _, _, b in REGIONS}
    for y in range(H):
        for x in range(W):
            if not land[y][x]:
                continue
            b = BIOMES[biome_of[region[y][x]]]
            items = list(b['t'].items())
            r = rng.random() * sum(v for _, v in items)
            for t, v in items:
                r -= v
                if r <= 0:
                    terrain[y][x] = t
                    break
            # The far north edge is colder.
            if y <= 3 and terrain[y][x] in ('grassland', 'plains'):
                terrain[y][x] = 'tundra'
            hills[y][x] = rng.random() < b['hills']
            for f, chance in b['f'].items():
                if feature[y][x] is None and rng.random() < chance:
                    feature[y][x] = f
    # Mountains.
    for pts, wd in RIDGES:
        for y in range(H):
            for x in range(W):
                if land[y][x] and near_line(centre(x, y), pts, wd):
                    terrain[y][x] = 'mountain'
                    hills[y][x] = False
                    feature[y][x] = None
                elif land[y][x] and near_line(centre(x, y), pts, wd + 1.2) and rng.random() < 0.6:
                    hills[y][x] = True
    # Lakes.
    for poly in LAKES:
        for y in range(H):
            for x in range(W):
                if in_poly(*centre(x, y), poly):
                    terrain[y][x] = 'lake'
                    hills[y][x] = False
                    feature[y][x] = None
    # Features must suit their terrain.
    valid = {'forest': {'grassland', 'plains', 'tundra'}, 'marsh': {'grassland'}, 'floodplain': {'desert', 'plains', 'grassland'}}
    for y in range(H):
        for x in range(W):
            f = feature[y][x]
            if f and terrain[y][x] not in valid.get(f, set()):
                feature[y][x] = None
            if f == 'marsh':
                hills[y][x] = False
    # Water: coast next to land, ocean beyond.
    def nbrs(x, y):
        odd = y % 2
        for dx, dy in ((1, 0), (-1, 0), (0 + odd, -1), (-1 + odd, -1), (0 + odd, 1), (-1 + odd, 1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H:
                yield nx, ny
    for y in range(H):
        for x in range(W):
            if not land[y][x] and terrain[y][x] == 'ocean' and any(land[ny][nx] for nx, ny in nbrs(x, y)):
                terrain[y][x] = 'coast'
    # Starts: flat open land with no feature, and a ring that can feed a city.
    for civ, (sx, sy) in STARTS.items():
        assert land[sy][sx], f'{civ} start is in the sea'
        terrain[sy][sx] = 'grassland' if terrain[sy][sx] in ('tundra', 'snow', 'desert', 'mountain') else terrain[sy][sx]
        if terrain[sy][sx] not in ('grassland', 'plains'):
            terrain[sy][sx] = 'grassland'
        hills[sy][sx] = False
        feature[sy][sx] = None
        ring = [(nx, ny) for nx, ny in nbrs(sx, sy) if land[ny][nx]]
        for i, (nx, ny) in enumerate(ring):
            if terrain[ny][nx] in ('mountain', 'snow', 'desert'):
                terrain[ny][nx] = 'plains'
            if terrain[ny][nx] == 'tundra' and i % 2 == 0:
                terrain[ny][nx] = 'grassland'
            if feature[ny][nx] == 'marsh':
                feature[ny][nx] = None
        # At least two tiles of production in the first ring (a hill or a wood).
        prod = [(nx, ny) for nx, ny in ring if terrain[ny][nx] in ('grassland', 'plains', 'tundra') and (hills[ny][nx] or feature[ny][nx] == 'forest')]
        for nx, ny in [t for t in ring if t not in prod and terrain[t[1]][t[0]] in ('grassland', 'plains')][: max(0, 2 - len(prod))]:
            hills[ny][nx] = True
    # Resources by region.
    taken = {(x, y) for x, y in STARTS.values()}
    for rid, res, n in RESOURCES:
        cands = [(x, y) for y in range(H) for x in range(W)
                 if region[y][x] == rid and terrain[y][x] in RES_TERRAIN[res] and resource[y][x] is None and (x, y) not in taken
                 and (feature[y][x] in (None, 'floodplain') or (res in RES_NEEDS_FOREST and feature[y][x] == 'forest'))]
        rng.shuffle(cands)
        for x, y in cands[:n]:
            resource[y][x] = res
    # The sea's resources: fish, crabs and pearls off the coasts (fish in the lakes), the odd
    # whale out in the open sea.
    for y in range(H):
        for x in range(W):
            if terrain[y][x] in ('coast', 'lake') and rng.random() < FISH_PER_COAST:
                resource[y][x] = 'fish' if terrain[y][x] == 'lake' else rng.choice(['fish', 'fish', 'crabs', 'crabs', 'pearls', 'whales'])
            elif terrain[y][x] == 'ocean' and rng.random() < 0.012:
                resource[y][x] = 'whales'
    # Every capital: two food resources, a luxury and a strategic resource near it.
    for civ, (sx, sy) in STARTS.items():
        near = [(x, y) for y in range(max(0, sy - 3), min(H, sy + 4)) for x in range(max(0, sx - 3), min(W, sx + 4))
                if land[y][x] and (x, y) != (sx, sy) and terrain[y][x] in ('grassland', 'plains') and resource[y][x] is None and dist(centre(x, y), centre(sx, sy)) <= 3.2]
        rng.shuffle(near)
        have = [resource[y][x] for y in range(max(0, sy - 3), min(H, sy + 4)) for x in range(max(0, sx - 3), min(W, sx + 4))
                if resource[y][x] and dist(centre(x, y), centre(sx, sy)) <= 3.2]
        want = []
        if sum(r in ('wheat', 'cattle', 'fish', 'deer') for r in have) < 2:
            want += ['wheat', 'cattle'][: 2 - sum(r in ('wheat', 'cattle', 'fish', 'deer') for r in have)]
        if not any(r in ('wine', 'silk', 'incense') for r in have):
            want.append('wine')
        if not any(r in ('horses', 'iron') for r in have):
            want.append('horses')
        for res in want:
            for x, y in near:
                if resource[y][x] is None and terrain[y][x] in RES_TERRAIN[res] and (res != 'cattle' or terrain[y][x] == 'grassland'):
                    resource[y][x] = res
                    if feature[y][x] not in (None, 'floodplain'):
                        feature[y][x] = None
                    break
    # Rivers.
    rivers = []
    river_tiles = set()
    for _name, pts, flow in RIVERS:
        bank = []
        for i in range(len(pts) - 1):
            for t in line_tiles(pts[i], pts[i + 1]):
                if not bank or bank[-1] != t:
                    bank.append(t)
        edges = []
        for x, y in bank:
            if not (0 <= x < W and 0 <= y < H) or not land[y][x] or terrain[y][x] in ('mountain', 'lake'):
                continue
            dirs = (4, 5) if flow == 'west' else (0, 5)
            for d in dirs:
                edges.append([y * W + x, d])
            river_tiles.add((x, y))
        if edges:
            rivers.append(edges)
    # Floodplains along the big rivers in the farmland.
    for x, y in river_tiles:
        if region[y][x] in ('temeria', 'sodden', 'mag_turga', 'redania', 'cintra') and terrain[y][x] in ('grassland', 'plains') and not hills[y][x] \
                and feature[y][x] is None and resource[y][x] is None and (x, y) not in taken and rng.random() < 0.35:
            feature[y][x] = 'floodplain'
    # Legend letters for each kind of hex.
    pool = [chr(c) for c in range(33, 127) if chr(c) not in '"\\']
    legend, codes = {}, {}
    rows = []
    for y in range(H):
        row = ''
        for x in range(W):
            cell = {'terrain': terrain[y][x]}
            if hills[y][x]:
                cell['hills'] = True
            if feature[y][x]:
                cell['feature'] = feature[y][x]
            if resource[y][x]:
                cell['resource'] = resource[y][x]
            key = (cell['terrain'], cell.get('hills', False), cell.get('feature'), cell.get('resource'))
            if key not in codes:
                codes[key] = pool[len(codes)]
                legend[codes[key]] = cell
            row += codes[key]
        rows.append(row)
    # Regions as letters.
    rletters = {rid: chr(ord('a') + i) for i, (rid, *_rest) in enumerate(REGIONS)}
    rrows = [''.join(rletters[region[y][x]] if region[y][x] else '.' for x in range(W)) for y in range(H)]
    labels = {}
    for rid, _n, seed, _b in REGIONS:
        gx, gy = px(*seed)
        labels[rid] = {'col': int(round(gx - (0.5 if round(gy) % 2 else 0))), 'row': int(round(gy))}
    preset = {
        'id': 'witcher_continent', 'nameKey': 'mapPreset.witcher_continent.name', 'descriptionKey': 'mapPreset.witcher_continent.text',
        'kind': 'world', 'offer': True, 'legend': legend, 'rows': rows, 'front': 0, 'cities': [], 'units': [], 'rivers': rivers,
        'regions': {'ids': [r[0] for r in REGIONS], 'legend': {v: k for k, v in rletters.items()}, 'rows': rrows, 'labels': labels},
        'starts': [{'col': x, 'row': y, 'civ': civ} for civ, (x, y) in STARTS.items()],
        'source': {'generator': 'tools/gen/witcher_map.py', 'size': {'width': W, 'height': H}},
    }
    names = {'mapPreset.witcher_continent.name': 'The Continent',
             'mapPreset.witcher_continent.text': 'The Northern Kingdoms from Kovir to the Blue Mountains, the Skellige Isles, and the Empire\'s northern provinces of Nazair, Mag Turga and Toussaint beyond the Amell, each kingdom starting at its capital.'}
    for rid, nm, _s, _b in REGIONS:
        names[f'region.{rid}.name'] = nm
    return preset, names


if __name__ == '__main__':
    p, _ = build()
    for r in p['rows']:
        print(''.join({'ocean': '~', 'coast': '-', 'lake': 'o', 'mountain': '^'}.get(p['legend'][c]['terrain'], 'n' if p['legend'][c].get('hills') else '.') for c in r))
