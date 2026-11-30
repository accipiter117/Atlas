# The Continent: a hand-laid world map for the Witcher conversion (large, 74 x 46 hexes), with
# each kingdom's start at its capital. Imported by tools/gen/witcher.py, which writes it to
# rules/witcher/mapPresets.json. Re-runnable and deterministic (a fixed random seed).
#
# Geography follows the setting's broad layout, drawn here as original work: the Great Sea to the
# west with the Skellige isles; Kovir and the Hengfors League on the northern coast; Redania north
# of the Pontar, Temeria and Aedirn south of it, Kaedwen to the north-east under the Blue
# Mountains, the elves' Dol Blathanna in their foothills; Mahakam's peaks between Temeria and
# Aedirn; Brokilon's forest and the Yaruga to the south, with Cintra at its mouth; and beyond the
# Yaruga, Nilfgaard, Toussaint under its mountains, and the deserts of Zerrikania in the far east.
import math
import random

W, H = 74, 46
rng = random.Random(20261201)


def centre(x, y):
    return (x + (0.5 if y % 2 else 0.0), y)


def in_poly(px, py, poly):
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > py) != (y2 > py) and px < (x2 - x1) * (py - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def seg_dist(p, a, b):
    ax, ay = a; bx, by = b; px, py = p
    dx, dy = bx - ax, by - ay
    t = 0 if dx == dy == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def near_line(p, pts, width):
    return any(seg_dist(p, pts[i], pts[i + 1]) <= width for i in range(len(pts) - 1))


# ---------- Land ----------
MAINLAND = [(12, 5), (22, 4), (33, 3), (40, 2.5), (52, 3), (62, 2.5), (74.6, 2), (74.6, 45.5), (8, 45.5), (8.5, 41), (10.5, 37),
            (10, 34.5), (11.5, 31), (11, 27), (12.5, 23), (14, 21), (13, 19.6), (12, 18), (13.5, 14), (11.5, 10), (12.5, 7)]
# Skellige: Ard Skellig, An Skellig, Spikeroog, Undvik, Faroe, Hindarsfjall.
ISLANDS = [
    [(1.5, 12.5), (8, 12.5), (9.6, 16), (9.2, 19.6), (4.5, 20.2), (1, 17)],
    [(0.8, 20.8), (5.6, 20.8), (6.2, 24.2), (1.4, 24.8)],
    [(6.5, 9.5), (10, 9.5), (10.2, 11.8), (6.8, 11.9)],
    [(0.6, 8.6), (4.2, 8.6), (4.4, 11.6), (0.8, 11.8)],
    [(7.2, 21), (10.4, 21), (10.4, 24.4), (7.4, 24)],
    [(3.2, 25.6), (8.2, 25.6), (8.2, 27.4), (3.4, 27.4)],
]
LAKES = [[(24.5, 22.6), (26.6, 22.6), (26.8, 24.2), (24.4, 24.2)],   # Lake Vizima
         [(51.5, 28.6), (53.4, 28.6), (53.4, 29.6), (51.5, 29.6)]]   # Loc Eskalott

# ---------- Regions (named on the map at strategic zoom; Voronoi by these points) ----------
REGIONS = [
    # id, name, seed point, biome
    ('kovir', 'Kovir and Poviss', (43, 6), 'north'),
    ('hengfors', 'The Hengfors League', (58, 6), 'frost'),
    ('redania', 'Redania', (23, 11), 'farm'),
    ('kaedwen', 'Kaedwen', (51, 15), 'woods'),
    ('velen', 'Velen', (18, 21), 'bog'),
    ('temeria', 'Temeria', (28, 26), 'farm'),
    ('aedirn', 'Aedirn', (46, 24), 'upland'),
    ('dol_blathanna', 'Dol Blathanna', (59, 24), 'valley'),
    ('mahakam', 'Mahakam', (37, 29), 'peaks'),
    ('brokilon', 'Brokilon', (18, 31), 'deepwood'),
    ('sodden', 'Sodden and Brugge', (27, 32.5), 'farm'),
    ('lyria', 'Lyria and Rivia', (51, 30), 'upland'),
    ('cintra', 'Cintra', (14, 36), 'coastland'),
    ('ebbing', 'Ebbing', (21, 40), 'bog'),
    ('nilfgaard', 'Nilfgaard', (34, 41), 'south'),
    ('toussaint', 'Toussaint', (49, 41), 'vine'),
    ('zerrikania', 'Zerrikania', (67, 39), 'sand'),
    ('wilds', 'The Eastern Wilds', (69, 17), 'frost'),
    ('skellige', 'The Skellige Isles', (5, 17), 'isles'),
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

# ---------- Mountains (ridges: points, half-width) ----------
RIDGES = [
    ([(64, 3), (63.5, 9), (62.5, 15)], 1.1),            # the Blue Mountains, north
    ([(62.5, 20.5), (63, 26), (61.5, 31)], 1.1),        # the Blue Mountains, south (a pass at the Gwenllech, row 17 to 19)
    ([(36, 27), (38, 29.5), (37, 32)], 1.2),            # Mahakam
    ([(44, 33.5), (50, 35), (57, 35.5)], 0.9),          # the Amell
    ([(44, 45), (52, 44.6), (58, 45)], 1.0),            # Toussaint's southern peaks
    ([(36, 5.5), (40, 7.5)], 0.7),                      # Kovir's ridge
    ([(4.5, 16.2), (5.8, 17.2)], 0.4),                  # Ard Skellig's peak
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


RIVERS = [
    ('Pontar', [(56, 18), (44, 18), (33, 18), (24, 19), (15, 19)], 'west'),
    ('Yaruga', [(44, 33), (34, 33), (24, 34), (12, 34)], 'west'),
    ('Ismena', [(27, 19), (27, 22)], 'south'),
    ('Gwenllech', [(51, 9), (51, 17)], 'south'),
    ('Dyfne', [(23, 9), (23, 17)], 'south'),
    ('Toina', [(46, 20), (46, 23), (45, 26), (44, 32)], 'south'),
    ('Alba', [(36, 36), (35, 40), (31, 43), (27, 45)], 'south'),
    ('Sansretour', [(51, 37), (50, 41)], 'south'),
    ('Dol stream', [(60, 21), (59, 27)], 'south'),
]

# ---------- Starts (the capitals) ----------
STARTS = {
    'temeria': (27, 24), 'redania': (24, 11), 'kaedwen': (52, 14), 'aedirn': (46, 25),
    'nilfgaard': (35, 40), 'skellige': (5, 16), 'kovir': (42, 5), 'scoiatael': (59, 24),
}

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
    ('brokilon', 'deer', 3), ('brokilon', 'silk', 2),
    ('sodden', 'wheat', 3), ('sodden', 'cattle', 2), ('sodden', 'horses', 1),
    ('lyria', 'stone', 1), ('lyria', 'iron', 1), ('lyria', 'wine', 1), ('lyria', 'cattle', 1),
    ('cintra', 'horses', 2), ('cintra', 'cattle', 2), ('cintra', 'wine', 1),
    ('ebbing', 'cattle', 2), ('ebbing', 'wheat', 1),
    ('nilfgaard', 'wheat', 3), ('nilfgaard', 'horses', 2), ('nilfgaard', 'iron', 2), ('nilfgaard', 'incense', 2), ('nilfgaard', 'wine', 1), ('nilfgaard', 'stone', 1),
    ('toussaint', 'wine', 4), ('toussaint', 'cattle', 1), ('toussaint', 'horses', 1),
    ('zerrikania', 'incense', 3), ('zerrikania', 'iron', 1), ('zerrikania', 'horses', 1),
    ('wilds', 'deer', 2), ('wilds', 'iron', 1),
    ('skellige', 'deer', 3), ('skellige', 'iron', 1), ('skellige', 'silk', 1), ('skellige', 'cattle', 2), ('skellige', 'horses', 1),
]
RES_TERRAIN = {
    'wheat': {'plains', 'grassland'}, 'cattle': {'grassland'}, 'stone': {'grassland', 'plains', 'desert'}, 'wine': {'plains', 'grassland'},
    'silk': {'grassland', 'plains'}, 'incense': {'desert', 'plains'}, 'horses': {'grassland', 'plains'}, 'iron': {'plains', 'grassland', 'desert', 'tundra'},
    'deer': {'grassland', 'plains', 'tundra'},
}
RES_NEEDS_FOREST = {'silk', 'deer'}
FISH_PER_COAST = 0.1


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
            if in_poly(p[0], p[1], MAINLAND) or any(in_poly(p[0], p[1], isl) for isl in ISLANDS):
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
                d = dist(p, seed)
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
    # Zerrikania's oases.
    for _ in range(4):
        cands = [(x, y) for y in range(H) for x in range(W) if region[y][x] == 'zerrikania' and terrain[y][x] == 'desert' and not hills[y][x]]
        if cands:
            x, y = rng.choice(cands)
            feature[y][x] = 'oasis'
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
    # Fish off the coasts and in the lakes.
    for y in range(H):
        for x in range(W):
            if terrain[y][x] in ('coast', 'lake') and rng.random() < FISH_PER_COAST:
                resource[y][x] = 'fish'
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
        if region[y][x] in ('temeria', 'sodden', 'nilfgaard', 'redania') and terrain[y][x] in ('grassland', 'plains') and not hills[y][x] \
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
        labels[rid] = {'col': int(round(seed[0])), 'row': int(round(seed[1]))}
    preset = {
        'id': 'witcher_continent', 'nameKey': 'mapPreset.witcher_continent.name', 'descriptionKey': 'mapPreset.witcher_continent.text',
        'kind': 'world', 'offer': True, 'legend': legend, 'rows': rows, 'front': 0, 'cities': [], 'units': [], 'rivers': rivers,
        'regions': {'ids': [r[0] for r in REGIONS], 'legend': {v: k for k, v in rletters.items()}, 'rows': rrows, 'labels': labels},
        'starts': [{'col': x, 'row': y, 'civ': civ} for civ, (x, y) in STARTS.items()],
        'source': {'generator': 'tools/gen/witcher_map.py', 'size': {'width': W, 'height': H}},
    }
    names = {'mapPreset.witcher_continent.name': 'The Continent',
             'mapPreset.witcher_continent.text': 'The Northern Kingdoms, the Skellige Isles and Nilfgaard beyond the Yaruga, each kingdom starting at its capital.'}
    for rid, nm, _s, _b in REGIONS:
        names[f'region.{rid}.name'] = nm
    return preset, names


if __name__ == '__main__':
    p, _ = build()
    for r in p['rows']:
        print(''.join({'ocean': '~', 'coast': '-', 'lake': 'o', 'mountain': '^'}.get(p['legend'][c]['terrain'], 'n' if p['legend'][c].get('hills') else '.') for c in r))
