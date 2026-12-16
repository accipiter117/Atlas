#!/usr/bin/env python3
"""Builds Halvard Valley, the first large Frontier Strike map, as a grey box.

Reads the agreed plan in docs/fps/halvard/layout.json (metres from the north-west
corner of the playable area, x east, z south) and writes fps/rules/maps/halvard.json.

Grey box means the shape of the battle, not the dressing: the ground (ridges,
plateaus, the quarry pit, the river and reservoir, the dam), roads, plain blocks
for buildings, bridges, cover round the points, and both modes' points, bases and
battle areas. Art and detail come in a later stage once the shape plays well.

The world is the playable 800 x 500 m plus a 100 m band all round (1000 x 700 m),
on 4 m tiles so route planning stays quick. The band is out of bounds in Conquest;
Breakthrough opens the western and eastern bands for the two bases.

Unlike the small maps, Halvard is not a mirror image: fairness comes from matching
distances and the kind of ground each side has near it (docs/fps/PLAN-LARGE-BATTLES.md).

Run:  python3 tools/fps-make-halvard.py
"""
import json
import math
import os
import random

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LAYOUT = os.path.join(ROOT, 'docs', 'fps', 'halvard', 'layout.json')
OUT = os.path.join(ROOT, 'fps', 'rules', 'maps', 'halvard.json')

TILE = 4
DAM_TOP = 3.0
WATER_LEVEL = -1.0
# Deep water blocks walking unless your feet are this far above its bed (so bridges work).
LEGEND = {
    ".": {"h": 0, "kind": "ground"},
    ",": {"h": 0, "kind": "road"},
    "~": {"h": 0, "kind": "water"},
    "_": {"h": 0, "kind": "ford"},
    "f": {"h": 0, "kind": "floor"},
    "P": {"h": 0, "kind": "pad"},
    "o": {"h": 1.3, "kind": "boulder"},
    "#": {"h": 3.2, "kind": "prefab"},
    "H": {"h": 3.4, "kind": "hab"},
    "F": {"h": 6.5, "kind": "hall"},
    "T": {"h": 7, "kind": "silo"},
    "O": {"h": 3.6, "kind": "dome"},
    "C": {"h": 2.6, "kind": "container"},
    "R": {"h": 2.4, "kind": "ruin"},
    "B": {"h": 2.2, "kind": "bunker"},
    "U": {"h": 14, "kind": "mast"},
    "=": {"h": 1.0, "kind": "barrier"},
    "b": {"h": 1.0, "kind": "sandbag"},
    "c": {"h": 1.0, "kind": "crate"},
    "x": {"h": 0.6, "kind": "tanktrap"},
    "r": {"h": 0.8, "kind": "rubble"},
}

THEME = {
    "sky": "#b9c4c8", "skyTop": "#5f7f9e", "fog": [160, 720], "ground": "#7d7a5c", "groundSpeck": "#3c3a2a",
    "road": "rgba(48,46,42,0.6)", "rock": "#6c6a5c", "rockDark": "#45443a", "peak": "#d9dcd8",
    "sun": {"colour": "#fff2dc", "intensity": 0.85, "dir": [-50, 70, -30]},
    "hemi": {"sky": "#e3ecf0", "ground": "#4d4a38", "intensity": 0.8}, "lamps": False, "haze": "#c3ccd0",
    "tufts": 0.5, "tuft": "#6b7448", "water": "#3f6f86", "fence": "#d9e2e6",
    "patches": ["#6c7646", "#8e8160", "#64634f", "#77804f"], "scrub": ["#5d6a3c", "#6e7445", "#7a6f48"]
}


def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def seg_dist(px, pz, path):
    """Distance from each point to a polyline, and the distance along it at the nearest spot."""
    best = np.full(px.shape, 1e9)
    along = np.zeros(px.shape)
    run = 0.0
    for (ax, az), (bx, bz) in zip(path, path[1:]):
        dx, dz = bx - ax, bz - az
        L2 = dx * dx + dz * dz
        t = np.clip(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1)
        d = np.hypot(px - (ax + t * dx), pz - (az + t * dz))
        closer = d < best
        best = np.where(closer, d, best)
        along = np.where(closer, run + t * math.sqrt(L2), along)
        run += math.sqrt(L2)
    return best, along


def inside_poly(px, pz, poly):
    inside = np.zeros(px.shape, dtype=bool)
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[(i + 1) % n]
        cond = ((az > pz) != (bz > pz))
        xcross = ax + (pz - az) * (bx - ax) / ((bz - az) if bz != az else 1e-9)
        inside ^= cond & (px < xcross)
    return inside


def poly_dist(px, pz, poly):
    return seg_dist(px, pz, poly + [poly[0]])[0]


def vnoise(x, z, scale, seed):
    """Smooth value noise between -1 and 1 at a feature size of `scale` metres (fixed seed)."""
    r = np.random.RandomState(seed)
    lat = r.uniform(-1, 1, (64, 64))
    fx, fz = x / scale + 7.3, z / scale + 3.1
    ix, iz = np.floor(fx).astype(int), np.floor(fz).astype(int)
    u, v = smooth(fx - ix), smooth(fz - iz)
    a = lat[iz % 64, ix % 64]; b = lat[iz % 64, (ix + 1) % 64]
    c = lat[(iz + 1) % 64, ix % 64]; d = lat[(iz + 1) % 64, (ix + 1) % 64]
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v


def main():
    L = json.load(open(LAYOUT))
    band = L["band"]
    PW, PD = L["playable"]["width"], L["playable"]["depth"]
    WW, WD = PW + 2 * band, PD + 2 * band
    w, h = WW // TILE, WD // TILE
    T = L["terrain"]
    river = T["river"]

    # Smaller ground features so the open land is not flat: shell craters with a lip, low earth
    # berms to crouch behind. Placed by a fixed seed, kept off roads, bases, the town and the river.
    trng = random.Random(4242)
    hq_r = [p["rect"] for p in L["places"] if p["kind"] == "hq"]
    calm_r = hq_r + [p["rect"] for p in L["places"] if p["id"] in ("town", "dam", "railyard")]
    pts = [p["at"] + [p["r"]] for p in L["modes"]["conquest"]["points"]] + [p["at"] + [p["r"]] for s_ in L["modes"]["breakthrough"]["sectors"] for p in s_["points"]]

    def open_spot(x, z, pad):
        if any(x0 - pad <= x <= x0 + rw + pad and z0 - pad <= z <= z0 + rd_ + pad for x0, z0, rw, rd_ in calm_r):
            return False
        if seg_dist(np.array([x]), np.array([z]), river["path"])[0][0] < river["width"] / 2 + river["bank"] + pad:
            return False
        for road in L["roads"]:
            if seg_dist(np.array([x]), np.array([z]), road["path"])[0][0] < road["width"] / 2 + pad:
                return False
        return not any(math.hypot(x - a, z - b) < r * 0.4 for a, b, r in pts)
    craters, berms = [], []
    while len(craters) < 70:
        x, z = trng.uniform(10, PW - 10), trng.uniform(20, PD + 10)
        if open_spot(x, z, 6):
            craters.append((x, z, trng.uniform(3, 7), trng.uniform(0.7, 1.4)))
    while len(berms) < 22:
        x, z = trng.uniform(20, PW - 20), trng.uniform(40, PD - 5)
        a, ln = trng.uniform(0, math.pi), trng.uniform(18, 36)
        ex, ez = math.cos(a) * ln / 2, math.sin(a) * ln / 2
        if open_spot(x - ex, z - ez, 8) and open_spot(x + ex, z + ez, 8) and open_spot(x, z, 8):
            berms.append(([[x - ex, z - ez], [x + ex, z + ez]], trng.uniform(1.3, 1.8)))

    def calm_mask(lx, lz):
        """1 out in the country, falling to 0 in the bases and low in the town and yards."""
        m = np.ones(lx.shape)
        for x0, z0, rw, rd_ in hq_r:
            dx = np.maximum(np.maximum(x0 - lx, lx - x0 - rw), 0)
            dz = np.maximum(np.maximum(z0 - lz, lz - z0 - rd_), 0)
            m = np.minimum(m, smooth(np.hypot(dx, dz) / 25))
        for x0, z0, rw, rd_ in calm_r[len(hq_r):]:
            dx = np.maximum(np.maximum(x0 - lx, lx - x0 - rw), 0)
            dz = np.maximum(np.maximum(z0 - lz, lz - z0 - rd_), 0)
            m = np.minimum(m, 0.25 + 0.75 * smooth(np.hypot(dx, dz) / 20))
        for road in L["roads"]:
            if road["kind"] in ("road", "rail"):
                d, _ = seg_dist(lx, lz, road["path"])
                m = np.minimum(m, 0.35 + 0.65 * smooth((d - road["width"] / 2) / 10))
        return m

    def ground_at(lx, lz):
        """Height at layout coordinates (arrays)."""
        # Gently rolling land everywhere (calmer in the bases, the town and along the roads).
        hgt = (1.7 * vnoise(lx, lz, 70, 11) + 0.6 * vnoise(lx, lz, 24, 12)) * calm_mask(lx, lz)
        for x, z, r_, dp in craters:
            d = np.hypot(lx - x, lz - z)
            hgt += -dp * smooth(1 - d / r_) + 0.35 * dp * np.exp(-((d - r_) / (r_ * 0.3)) ** 2)
        for path, bh in berms:
            d, _ = seg_dist(lx, lz, path)
            hgt += bh * smooth(1 - d / 4.5)
        for b in T["bumps"]:
            d = np.hypot(lx - b["at"][0], lz - b["at"][1])
            hgt += b["height"] * 0.5 * (1 + np.cos(np.pi * np.clip(d / b["radius"], 0, 1)))
        ridge = np.zeros(lx.shape)
        for rd in T["ridges"]:
            d, _ = seg_dist(lx, lz, rd["path"])
            half = rd["width"] / 2
            ridge = np.maximum(ridge, rd["height"] * 0.5 * (1 + np.cos(np.pi * np.clip(d / half, 0, 1))))
        hgt += ridge
        # The far south rises out of the valley, so the edge reads as land going on, not a cliff.
        hgt += 9 * smooth((lz - PD - 15) / 80)
        for p in T["pits"]:
            d = np.hypot(lx - p["at"][0], lz - p["at"][1])
            # A flat floor and steep (still climbable) sides 16 m wide.
            hgt -= p["depth"] * smooth((p["radius"] - d) / 16)
        # Rock outcrops: rounded rocky hills, steep near the top, ringed by boulders (placed later).
        for ox, oz, orad in L["outcrops"]:
            d = np.hypot(lx - ox, lz - oz)
            hgt += orad * 0.5 * smooth((orad * 1.2 - d) / (orad * 0.9))
        # The reservoir: a basin four metres down with gentle shores.
        res = T["reservoir"]["polygon"]
        ins = inside_poly(lx, lz, res)
        dres = poly_dist(lx, lz, res)
        hgt = np.where(ins, np.minimum(hgt, -4 * smooth(dres / 6)), np.where(dres < 10, hgt * smooth(dres / 10) - 0.3 * (1 - smooth(dres / 10)), hgt))
        # The river: a channel three metres down with gentle banks; shallow at the ford.
        d, along = seg_dist(lx, lz, river["path"])
        ford = river["ford"]
        fd = np.hypot(lx - ford["at"][0], lz - ford["at"][1])
        depth = np.where(fd < ford["length"] / 2, ford["depth"], river["depth"])
        half = river["width"] / 2
        bank = river["bank"]
        chan = -depth
        k = smooth((d - half) / bank)
        hgt = np.where(d < half, chan, np.where(d < half + bank, chan * (1 - k) + hgt * k, hgt))
        # The dam: a causeway carrying the north road, level at one metre, over everything else.
        dx0, dz0, dw, dd = next(p["rect"] for p in L["places"] if p["id"] == "dam")
        on_dam = (lx >= dx0) & (lx <= dx0 + dw) & (lz >= dz0) & (lz <= dz0 + dd)
        # Its crest stands DAM_TOP above the valley floor, with ramps at each end for the road.
        ramp = smooth(np.minimum(lx - dx0, dx0 + dw - lx) / 26)
        hgt = np.where(on_dam, np.maximum(DAM_TOP * ramp, np.where(ramp < 1, hgt * (1 - ramp), 0)), hgt)
        return hgt

    # Corner heights.
    jj, ii = np.mgrid[0:h + 1, 0:w + 1]
    cx_l = ii * TILE - band
    cz_l = jj * TILE - band
    ground = ground_at(cx_l.astype(float), cz_l.astype(float))

    # Tile centres in layout coordinates.
    rr, cc = np.mgrid[0:h, 0:w]
    tx = (cc + 0.5) * TILE - band
    tz = (rr + 0.5) * TILE - band
    grid = np.full((h, w), '.', dtype='<U1')

    # Roads (drawn on the floor; vehicles later).
    for road in L["roads"]:
        if road["kind"] == "trail":
            continue
        d, _ = seg_dist(tx, tz, road["path"])
        grid[d <= road["width"] / 2 + 0.5] = ','

    # Water: the river channel (not the ford, not under the dam) and the reservoir.
    rd, _ = seg_dist(tx, tz, river["path"])
    ford = river["ford"]
    fdist = np.hypot(tx - ford["at"][0], tz - ford["at"][1])
    dx0, dz0, dw, dd = next(p["rect"] for p in L["places"] if p["id"] == "dam")
    on_dam = (tx >= dx0 - 2) & (tx <= dx0 + dw + 2) & (tz >= dz0 - 2) & (tz <= dz0 + dd + 2)
    chan = rd < river["width"] / 2 - 1.5
    grid[chan & (fdist < ford["length"] / 2) & ~on_dam] = '_'
    grid[chan & (fdist >= ford["length"] / 2) & ~on_dam] = '~'
    res_in = inside_poly(tx, tz, T["reservoir"]["polygon"]) & (poly_dist(tx, tz, T["reservoir"]["polygon"]) > 3)
    grid[res_in & ~on_dam] = '~'
    water = (grid == '~')

    rng = random.Random(20261215)
    blocks = {}  # (c, r) -> char

    def tile_of(lx, lz):
        return int((lx + band) // TILE), int((lz + band) // TILE)

    def free(c, r):
        return 0 <= c < w and 0 <= r < h and grid[r, c] in '.,' and (c, r) not in blocks

    def pave(lx, lz, wt, dt, ch='P'):
        """Flat landing pads or concrete (no height): marked on the ground, still open to walk."""
        c0, r0 = tile_of(lx, lz)
        for r in range(r0, r0 + dt):
            for c in range(c0, c0 + wt):
                if free(c, r):
                    blocks[(c, r)] = ch

    def put(lx, lz, wt, dt, ch, force=False):
        """A block of wt x dt tiles with its north-west tile at layout (lx, lz)."""
        c0, r0 = tile_of(lx, lz)
        cells = [(c, r) for r in range(r0, r0 + dt) for c in range(c0, c0 + wt)]
        if not force and not all(free(c, r) for c, r in cells):
            return False
        for c, r in cells:
            blocks[(c, r)] = ch
        return True

    points_all = {}
    for p in L["modes"]["conquest"]["points"]:
        points_all[p["id"]] = (p["at"][0], p["at"][1], p["r"])
    for s in L["modes"]["breakthrough"]["sectors"]:
        for p in s["points"]:
            points_all[p["id"]] = (p["at"][0], p["at"][1], p["r"])

    def near_point(lx, lz, pad=0.0):
        """Inside a point's ring (kept clear for capturing, with cover only at the edge)."""
        return any(math.hypot(lx - x, lz - z) < r * 0.45 + pad for x, z, r in points_all.values())

    def put_clear(lx, lz, wt, dt, ch):
        if near_point(lx + wt * TILE / 2, lz + dt * TILE / 2, wt * TILE / 2):
            return False
        return put(lx, lz, wt, dt, ch)

    hq_rects = {p["team"]: p["rect"] for p in L["places"] if p["kind"] == "hq"}

    # Bases: a ring of prefabs and containers round an open yard, gaps on the sides that face the valley.
    for team, (x0, z0, rw, rd_) in hq_rects.items():
        for i in range(0, int(rw), 12):
            for zz in (z0, z0 + rd_ - 8):
                if abs((x0 + i) - (x0 + rw / 2)) < 18:
                    continue
                put(x0 + i, zz, 2, 2, 'C' if (i // 12) % 2 else '#')
        for j in range(0, int(rd_), 12):
            xx = x0 if team == 0 else x0 + rw - 8
            if abs((z0 + j) - (z0 + rd_ / 2)) < 18:
                continue
            put(xx, z0 + j, 2, 2, 'H')
        # A command hall in the back corner and some crates.
        put(x0 + (6 if team == 0 else rw - 30), z0 + 16, 6, 4, 'F')

    # The Coalition spaceport: landing pads either side of the yard, hangars at the back, a
    # beacon mast facing the valley. The Legion garrison: a bunker line and tank traps facing east.
    for lx, lz in [(722, 196), (722, 284)]:
        pave(lx, lz, 4, 4)
    for lx, lz, wt, dt, ch in [(752, 286, 6, 3, 'F'), (700, 286, 2, 2, 'T'), (700, 196, 2, 2, 'T'), (706, 264, 1, 1, 'U')]:
        put(lx, lz, wt, dt, ch)
    for lz in (200, 222, 276, 298):
        put(124, lz, 2, 1, 'B')
    for lz in range(190, 315, 8):
        if abs(lz - 250) > 20:
            put(136, lz, 1, 1, 'x')

    # Breakthrough's landing zones beyond the fences: pads under the attackers' landing site, and
    # the defenders' fall-back base with pads and two hangars behind the spaceport.
    bt_hq = L["modes"]["breakthrough"]["hq"]
    for (hx, hz) in (bt_hq["attackers"], bt_hq["defenders"]):
        pave(hx - 24, hz - 16, 12, 8)
    for lx, lz, wt, dt, ch in [(-80, 214, 3, 1, 'C'), (-80, 280, 3, 1, 'C'), (-40, 214, 3, 1, 'C'), (-40, 280, 3, 1, 'C'),
                               (866, 196, 5, 4, 'F'), (866, 288, 5, 4, 'F'), (836, 214, 2, 2, 'T')]:
        put(lx, lz, wt, dt, ch)

    # Quarry: sheds on the rim, containers and spoil heaps (rubble) on the way down.
    qx, qz, qw, qd = next(p["rect"] for p in L["places"] if p["id"] == "quarry")
    for lx, lz, wt, dt, ch in [(118, 84, 4, 3, 'H'), (210, 86, 3, 2, 'F'), (232, 160, 2, 4, 'C'), (126, 168, 4, 2, '#'), (200, 176, 2, 2, 'C'), (140, 150, 2, 2, 'C')]:
        put_clear(lx, lz, wt, dt, ch)
    for _ in range(40):
        a = rng.random() * math.tau
        d = 44 + rng.random() * 30
        put_clear(160 + math.cos(a) * d, 120 + math.sin(a) * d, 1, 1, rng.choice('rrcb'))

    # Uplink station: the mast, two halls, a bunker line along the ridge.
    for lx, lz, wt, dt, ch in [(644, 108, 2, 2, 'U'), (580, 100, 5, 3, 'F'), (660, 160, 4, 3, 'H'), (590, 165, 3, 2, '#'), (566, 130, 2, 2, 'C'), (672, 124, 2, 2, 'C')]:
        put_clear(lx, lz, wt, dt, ch)
    for i in range(6):
        put_clear(575 + i * 18, 186, 2, 1, 'B')

    # Hydroponic farms: rows of domes with lanes between, so the point is a maze of short sightlines.
    fx, fz, fw, fd_ = next(p["rect"] for p in L["places"] if p["id"] == "farms")
    for i in range(5):
        for j in range(3):
            put_clear(fx + 6 + i * 26, fz + 6 + j * 28, 3, 3, 'O')

    # Refinery: silos, halls and pipe runs.
    for i in range(4):
        put_clear(545 + i * 30, 330, 2, 2, 'T')
    for lx, lz, wt, dt, ch in [(560, 390, 6, 4, 'F'), (630, 385, 5, 4, 'F'), (650, 340, 3, 3, 'H'), (540, 365, 2, 4, 'C')]:
        put_clear(lx, lz, wt, dt, ch)

    # Buildings you can go into: walls with doors and windows on the tile edges, a floor, a roof,
    # and for two storeys an upper floor reached by a stair ramp. Placed now (reserving their
    # tiles), levelled and given walls and decks once the ground is final.
    houses = []

    def house(lx, lz, wt, dt, storeys=1, clear=True):
        c0, r0 = tile_of(lx, lz)
        cells = [(c, r) for r in range(r0, r0 + dt) for c in range(c0, c0 + wt)]
        if not all(free(c, r) for c, r in cells):
            return False
        if clear and near_point(lx + wt * TILE / 2, lz + dt * TILE / 2, max(wt, dt) * TILE / 2):
            return False
        # Not across a steep slope (a river bank): the floor would stand on stilts or in the ground.
        hs = [ground[r][c] for c, r in cells] + [ground[r + 1][c + 1] for c, r in cells]
        if max(hs) - min(hs) > 1.5:
            return False
        if storeys == 2 and dt < 3:
            storeys = 1
        for cr in cells:
            blocks[cr] = 'f'
        houses.append({"c0": c0, "r0": r0, "w": wt, "d": dt, "storeys": storeys})
        return True

    # Colony town on both banks: a street grid of one and two storey buildings you can enter; the
    # main road and the market square stay open. The water tower (a silo) stands just off point X1.
    tx0, tz0, tw, td = next(p["rect"] for p in L["places"] if p["id"] == "town")
    for bx in range(int(tx0), int(tx0 + tw), 20):
        for bz in range(int(tz0), int(tz0 + td), 20):
            if abs(bz + 6 - 255) < 16:
                continue  # the main road
            two = rng.random() < 0.45
            wt, dt = rng.choice([(3, 3), (3, 3), (4, 3)]) if two else rng.choice([(3, 2), (2, 3), (3, 3)])
            if not house(bx + 2, bz + 2, wt, dt, 2 if two else 1):
                put_clear(bx + 2, bz + 2, 2, 2, rng.choice('H#'))
    put(470, 206, 2, 2, 'T')
    # Cover in the streets: crates, barriers and sandbags by the buildings.
    for _ in range(70):
        lx, lz = rng.uniform(tx0, tx0 + tw), rng.uniform(tz0, tz0 + td)
        if abs(lz - 255) < 8:
            continue
        put_clear(lx, lz, 1, 1, rng.choice('cc=b'))
    # Key buildings by the points: a station by the rail yard, the depot office by the ford, the
    # uplink control block, the quarry office, and each base's command block.
    for lx, lz, wt, dt, st in [(300, 430, 4, 3, 2), (488, 380, 3, 3, 2), (600, 160, 4, 3, 2), (205, 170, 3, 3, 2), (20, 280, 4, 3, 2), (746, 200, 4, 3, 2)]:
        house(lx, lz, wt, dt, st, clear=False)

    # Rail yard (west bank): rows of containers. Ford depot (east bank): a long shed and stacks.
    for i in range(5):
        for j in range(2):
            put_clear(312 + i * 14, 400 + j * 26, 2, 1, 'C')
    for lx, lz, wt, dt, ch in [(476, 400, 2, 5, 'F'), (440, 430, 3, 1, 'C'), (484, 432, 2, 1, 'C')]:
        put_clear(lx, lz, wt, dt, ch)

    # Crashed ships: a long line of wreckage.
    for wid in ("wreck-west", "wreck-east"):
        x0, z0, rw, rd_ = next(p["rect"] for p in L["places"] if p["id"] == wid)
        for i in range(0, int(rw), 4):
            put(x0 + i, z0 + 6 + (2 if i % 8 else 0), 1, 2, 'R')

    # Forward outposts: the bases for small Conquest (16 a side and under), a ring of containers
    # and bunkers round an open yard on the main road.
    small = L["modes"]["conquest"]["small"]
    for t in ("0", "1"):
        hx, hz = small["hq"][t]
        face = 1 if t == "0" else -1
        for lx, lz, wt, dt, ch in [(-28, -26, 3, 1, 'C'), (16, -26, 3, 1, 'C'), (-28, 22, 3, 1, 'C'), (16, 22, 3, 1, 'C'), (-34 * face - (8 if face < 0 else 0), -12, 2, 2, 'B'), (-34 * face - (8 if face < 0 else 0), 8, 2, 2, 'B')]:
            put(hx + lx, hz + lz, wt, dt, ch)

    # Cover round every point: sandbags, barriers and crates at the ring's edge.
    for pid, (px, pz, pr) in points_all.items():
        for k in range(9):
            a = k / 9 * math.tau + rng.random() * 0.4
            d = pr * (0.55 + rng.random() * 0.35)
            ch = rng.choice('bb=c')
            if rng.random() < 0.5:
                put(px + math.cos(a) * d, pz + math.sin(a) * d, 2, 1, ch)
            else:
                put(px + math.cos(a) * d, pz + math.sin(a) * d, 1, 2, ch)

    # Boulders (real cover, 1.3 m): rings round the rocky hills and small clusters in the open.
    for ox, oz, orad in L["outcrops"]:
        for k in range(int(orad * 0.8)):
            a = rng.uniform(0, math.tau)
            d = orad * rng.uniform(0.9, 1.5)
            x, z = ox + math.cos(a) * d, oz + math.sin(a) * d
            if not near_point(x, z, 4):
                put(x, z, 1, 1, 'o')
    for _ in range(55):
        x, z = rng.uniform(20, PW - 20), rng.uniform(30, PD - 10)
        if near_point(x, z, 8) or not open_spot(x, z, 4):
            continue
        for k in range(rng.randint(2, 4)):
            put(x + rng.uniform(-7, 7), z + rng.uniform(-7, 7), 1, 1, 'o')

    # Scattered cover along the flanks and the open southern plain (tank traps, rubble, sandbags).
    for _ in range(260):
        lx = rng.uniform(20, PW - 20)
        lz = rng.uniform(30, PD - 10)
        if near_point(lx, lz, 6):
            continue
        if any(x0 - 6 <= lx <= x0 + rw + 6 and z0 - 6 <= lz <= z0 + rd_ + 6 for x0, z0, rw, rd_ in hq_rects.values()):
            continue
        if any(abs(lx - hx) < 30 and abs(lz - hz) < 22 for hx, hz in small["hq"].values()):
            continue
        put(lx, lz, 1, 1, rng.choice('xxrbc'))

    # The dam's crest is concrete.
    for r in range(h):
        for c in range(w):
            lx, lz = (c + 0.5) * TILE - band, (r + 0.5) * TILE - band
            if dx0 + 20 <= lx <= dx0 + dw - 20 and dz0 <= lz <= dz0 + dd and (c, r) not in blocks and grid[r, c] in '.,':
                grid[r, c] = 'f'
    for (c, r), ch in blocks.items():
        grid[r, c] = ch

    # Level the ground under every block so it sits flat.
    in_house = {(c, r) for hs in houses for r in range(hs["r0"], hs["r0"] + hs["d"]) for c in range(hs["c0"], hs["c0"] + hs["w"])}
    for (c, r), ch in blocks.items():
        # Low cover (crates, sandbags, boulders, pads) follows the ground; tall blocks stand level.
        if (c, r) in in_house or LEGEND[ch]["h"] < 1.5:
            continue
        avg = (ground[r, c] + ground[r, c + 1] + ground[r + 1, c] + ground[r + 1, c + 1]) / 4
        ground[r, c] = ground[r, c + 1] = ground[r + 1, c] = ground[r + 1, c + 1] = avg
    # A building's whole floor at one level.
    for hs in houses:
        sl = ground[hs["r0"]:hs["r0"] + hs["d"] + 1, hs["c0"]:hs["c0"] + hs["w"] + 1]
        hs["level"] = round(float(sl.mean()) * 20) / 20
        ground[hs["r0"]:hs["r0"] + hs["d"] + 1, hs["c0"]:hs["c0"] + hs["w"] + 1] = hs["level"]

    # Bridges: decks from bank top to bank top where the main road and the rail line cross the river.
    decks, walls = [], []

    def bridge(path_z, width, y):
        rows = sorted({tile_of(0, z)[1] for z in np.arange(path_z - width / 2 + 0.5, path_z + width / 2, 1.0)})
        cols = []
        for c in range(w):
            lx = (c + 0.5) * TILE - band
            if abs(lx - 400) > 60:
                continue
            low = any(min(ground[r, c], ground[r, c + 1], ground[r + 1, c], ground[r + 1, c + 1]) < y - 0.35 for r in rows)
            if low:
                cols.append(c)
        cols = list(range(min(cols), max(cols) + 1))
        for c in cols:
            for r in rows:
                decks.append({"c": c, "r": r, "y": y})
            walls.append({"c": c, "r": rows[0], "side": "n", "type": "rail", "y": y})
            walls.append({"c": c, "r": rows[-1] + 1, "side": "n", "type": "rail", "y": y})
        return cols, rows

    # Walls, floors and roofs of the buildings. Every side has a door in the middle and windows
    # or plain wall in turn elsewhere; two storeys have windows upstairs all round.
    # House types: a door and windows of normal size in the middle of each 4 m edge.
    one = {"W": "wall", "D": "houseDoor", "O": "houseWindow"}
    two_ = {"W": "houseWindow2", "D": "houseDoor2", "O": "houseWinWin2"}
    for hs in houses:
        c0, r0, wt, dt, st, lv = hs["c0"], hs["r0"], hs["w"], hs["d"], hs["storeys"], hs["level"]
        types = one if st == 1 else two_
        def side(n, k):
            pat = ['O' if (i + k) % 2 else 'W' for i in range(n)]
            pat[n // 2] = 'D'
            return pat
        for k, (sd, n) in enumerate([("n", wt), ("s", wt), ("w", dt), ("e", dt)]):
            for i, ch in enumerate(side(n, k)):
                t = types[ch]
                if sd == "n":
                    walls.append({"c": c0 + i, "r": r0, "side": "n", "type": t})
                elif sd == "s":
                    walls.append({"c": c0 + i, "r": r0 + dt, "side": "n", "type": t})
                elif sd == "w":
                    walls.append({"c": c0, "r": r0 + i, "side": "w", "type": t})
                else:
                    walls.append({"c": c0 + wt, "r": r0 + i, "side": "w", "type": t})
        stair = set()
        if st == 2:
            # A ramp up the west wall, southwards over two tiles, to the upper floor.
            sc = c0 if rng.random() < 0.5 else c0 + wt - 1
            decks.append({"c": sc, "r": r0, "y": lv, "y2": lv + 1.6, "axis": "z"})
            decks.append({"c": sc, "r": r0 + 1, "y": lv + 1.6, "y2": lv + 3.2, "axis": "z"})
            stair = {(sc, r0), (sc, r0 + 1)}
        for r in range(r0, r0 + dt):
            for c in range(c0, c0 + wt):
                if st == 2 and (c, r) not in stair:
                    decks.append({"c": c, "r": r, "y": lv + 3.2})
                decks.append({"c": c, "r": r, "y": lv + 3.2 * st})

    main_cols, main_rows = bridge(255, 12, 0.3)
    rail_cols, rail_rows = bridge(445, 8, 2.5)
    # Roads run onto the bridge decks.
    for c in main_cols:
        for r in main_rows:
            if grid[r, c] == '.':
                grid[r, c] = ','

    # Railings along both edges of the dam's causeway, over the water.
    for c in range(w):
        lx = (c + 0.5) * TILE - band
        if dx0 + 4 <= lx <= dx0 + dw - 4:
            r_n = tile_of(lx, dz0)[1]
            r_s = tile_of(lx, dz0 + dd)[1]
            walls.append({"c": c, "r": r_n, "side": "n", "type": "rail"})
            walls.append({"c": c, "r": r_s + 1, "side": "n", "type": "rail"})

    ground = np.round(ground * 20) / 20

    # Things to look at, too thin to matter for cover or routes (drawn only): warning signs along
    # the inside of the fence, sensor pylons, minefield signs outside it, and the dam's faces.
    decor = []
    fx0, fz0, fx1, fz1 = band, band, band + PW, band + PD

    def dry(x, z):
        c, r = int(x // TILE), int(z // TILE)
        return 0 <= c < w and 0 <= r < h and grid[r, c] not in '~_,'
    for (ax, az, bx, bz, ry) in [(fx0, fz0, fx1, fz0, 0), (fx1, fz0, fx1, fz1, -math.pi / 2), (fx1, fz1, fx0, fz1, math.pi), (fx0, fz1, fx0, fz0, math.pi / 2)]:
        L_ = math.hypot(bx - ax, bz - az)
        nx, nz = -math.sin(ry), math.cos(ry)  # inward
        for i, dist in enumerate(np.arange(30, L_ - 10, 60)):
            x, z = ax + (bx - ax) * dist / L_, az + (bz - az) * dist / L_
            if dry(x + nx * 2, z + nz * 2):
                decor.append({"kind": "sign", "x": round(x + nx * 2, 1), "z": round(z + nz * 2, 1), "ry": round(ry, 3)})
            if dry(x - nx * 6, z - nz * 6) and i % 2 == 0:
                decor.append({"kind": "mineSign", "x": round(x - nx * 6, 1), "z": round(z - nz * 6, 1), "ry": round(ry + math.pi, 3)})
            if i % 2 == 1 and dry(x + nx * 4, z + nz * 4):
                decor.append({"kind": "pylon", "x": round(x + nx * 4, 1), "z": round(z + nz * 4, 1), "ry": round(ry, 3)})
    # Lit places: street lamps along the roads in the town, the bases, the rail yard and depot,
    # on the bridges' approaches and along the dam; a light in every building's rooms; boxes and
    # aerials on the roofs; floodlight towers in the bases; power poles along the open roads.
    lit_rects = [next(p["rect"] for p in L["places"] if p["id"] == pid) for pid in ("town", "railyard", "dam", "refinery", "uplink", "quarry")]
    lit_rects += [r_ for r_ in hq_rects.values()]
    lit_rects += [[hx - 40, hz - 30, 80, 60] for hx, hz in (bt_hq["attackers"], bt_hq["defenders"])]

    def in_lit(lx, lz):
        return any(x0 <= lx <= x0 + rw and z0 <= lz <= z0 + rd_ for x0, z0, rw, rd_ in lit_rects)
    lamps = []
    for r in range(1, h - 1):
        for c in range(1, w - 1):
            if grid[r, c] not in '.P':
                continue
            nb = [(dc, dr) for dc, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)) if grid[r + dr, c + dc] == ',']
            if not nb:
                continue
            x, z = (c + 0.5) * TILE, (r + 0.5) * TILE
            if not in_lit(x - band, z - band) or any(math.hypot(x - a, z - b) < 18 for a, b in lamps):
                continue
            dc, dr = nb[0]
            lamps.append((x, z))
            decor.append({"kind": "lamp", "x": round(x + dc * 1.2, 1), "z": round(z + dr * 1.2, 1), "ry": round(math.atan2(-dc, -dr), 3)})
    for hs in houses:
        cx_, cz_ = (hs["c0"] + hs["w"] / 2) * TILE, (hs["r0"] + hs["d"] / 2) * TILE
        for k in range(hs["storeys"]):
            decor.append({"kind": "roomLight", "x": round(cx_, 1), "z": round(cz_, 1), "y": round(hs["level"] + 1.9 + 3.2 * k, 2)})
        roof = hs["level"] + 3.2 * hs["storeys"]
        for k in range(rng.randint(1, 2)):
            decor.append({"kind": "roofUnit", "x": round(cx_ + rng.uniform(-1.2, 1.2) * (hs["w"] - 1), 1), "z": round(cz_ + rng.uniform(-1.2, 1.2) * (hs["d"] - 1), 1), "y": round(roof, 2), "ry": round(rng.choice((0, math.pi / 2)), 3)})
        if hs["storeys"] == 2 and rng.random() < 0.5:
            decor.append({"kind": "aerial", "x": round(cx_ - (hs["w"] - 1) * TILE / 2 + 1, 1), "z": round(cz_ - (hs["d"] - 1) * TILE / 2 + 1, 1), "y": round(roof, 2)})
    for (x0, z0, rw, rd_) in list(hq_rects.values()):
        for fx, fz in ((x0 + 14, z0 + 14), (x0 + rw - 14, z0 + rd_ - 14)):
            decor.append({"kind": "flood", "x": fx + band, "z": fz + band, "ry": round(math.atan2(-(x0 + rw / 2 - fx), -(z0 + rd_ / 2 - fz)), 3)})
    for hx, hz in (bt_hq["attackers"], bt_hq["defenders"]):
        for fz in (hz - 26, hz + 26):
            decor.append({"kind": "flood", "x": hx + band, "z": fz + band, "ry": round(0 if fz > hz else math.pi, 3)})
    line = 0
    for road in L["roads"]:
        if road["name"] not in ("Main road", "North road", "South track"):
            continue
        line += 1
        path = road["path"]
        run = 0.0
        for (ax, az), (bx, bz) in zip(path, path[1:]):
            seg = math.hypot(bx - ax, bz - az)
            ux, uz = (bx - ax) / seg, (bz - az) / seg
            d = (32 - run % 32) % 32
            while d < seg:
                x, z = ax + ux * d - uz * (road["width"] / 2 + 4), az + uz * d + ux * (road["width"] / 2 + 4)
                c_, r_ = int((x + band) // TILE), int((z + band) // TILE)
                if 0 <= c_ < w and 0 <= r_ < h and grid[r_, c_] == '.' and not in_lit(x, z):
                    decor.append({"kind": "pole", "x": round(x + band, 1), "z": round(z + band, 1), "ry": round(math.atan2(-ux, -uz), 3), "line": line})
                else:
                    line += 1  # a break in the line: no wire across it
                d += 32
            run += seg
    # Low scrub in the open (under 40 cm, too small to hide behind), in loose clumps.
    srng = random.Random(77)
    for _ in range(170):
        x, z = srng.uniform(-80, PW + 80), srng.uniform(-60, PD + 80)
        if not open_spot(x, z, 2):
            continue
        for k in range(srng.randint(3, 7)):
            bx_, bz_ = x + srng.uniform(-9, 9), z + srng.uniform(-9, 9)
            c_, r_ = int((bx_ + band) // TILE), int((bz_ + band) // TILE)
            if 0 <= c_ < w and 0 <= r_ < h and grid[r_, c_] == '.':
                decor.append({"kind": "scrub", "x": round(bx_ + band, 1), "z": round(bz_ + band, 1), "s": round(srng.uniform(0.6, 1.2), 2)})
    decor.append({"kind": "dam", "x0": dx0 + band + 18, "z0": dz0 + band, "x1": dx0 + dw + band - 18, "z1": dz0 + dd + band, "top": DAM_TOP, "base": -4})

    def world(lx, lz):
        return [round(lx + band, 2), round(lz + band, 2)]

    def spawn_grid(at, nx=6, nz=4, gap=8):
        out = []
        for i in range(nx):
            for j in range(nz):
                out.append(world(at[0] + (i - (nx - 1) / 2) * gap, at[1] + (j - (nz - 1) / 2) * gap))
        return out

    def pt(pid, lx, lz, r):
        return {"id": pid, "x": round(lx + band, 2), "z": round(lz + band, 2), "r": r}

    con = L["modes"]["conquest"]
    bt = L["modes"]["breakthrough"]
    layouts = {
        "conquest": {
            "points": [pt(p["id"], p["at"][0], p["at"][1], p["r"]) for p in con["points"]],
            "spawns": {str(t): spawn_grid(con["hq"][str(t)]) for t in (0, 1)},
            "bounds": [band, band, band + PW, band + PD],
            # Fewer players: the central strip with the three river crossings, forward outposts as bases.
            "small": {
                "upTo": 16,
                "points": [pt(p["id"], p["at"][0], p["at"][1], p["r"]) for p in con["points"] if p["id"] in con["small"]["points"]],
                "spawns": {str(t): spawn_grid(con["small"]["hq"][str(t)], 5, 3, 7) for t in (0, 1)},
                "bounds": [con["small"]["area"][0] + band, con["small"]["area"][1] + band, con["small"]["area"][0] + con["small"]["area"][2] + band, con["small"]["area"][1] + con["small"]["area"][3] + band],
            },
        },
        "breakthrough": {
            "points": [pt(p["id"], p["at"][0], p["at"][1], p["r"]) for s in bt["sectors"] for p in s["points"]],
            "spawns": {"0": spawn_grid(bt["hq"]["attackers"]), "1": spawn_grid(bt["hq"]["defenders"])},
            "bounds": [0, band, WW, band + PD],
            "sectors": [{"points": [p["id"] for p in s["points"]], "area": [s["area"][0] + band, s["area"][1] + band, s["area"][0] + s["area"][2] + band, s["area"][1] + s["area"][3] + band]} for s in bt["sectors"]],
        },
    }

    # Checks: points and spawns on open, dry ground.
    def tile_char(x, z):
        return grid[int(z // TILE), int(x // TILE)]
    checks = list(layouts.items()) + [("conquest small", layouts["conquest"]["small"])]
    for mode, lay in checks:
        for p in lay["points"]:
            # A point on a bridge stands on its deck.
            c, r = int(p["x"] // TILE), int(p["z"] // TILE)
            on = [d for d in decks if d["c"] == c and d["r"] == r]
            if on:
                p["y"] = on[0]["y"]
                continue
            assert tile_char(p["x"], p["z"]) in '.,f_P', f'{mode} point {p["id"]} is on {tile_char(p["x"], p["z"])}'
        for t, sps in lay["spawns"].items():
            for x, z in sps:
                assert tile_char(x, z) in '.,fP', f'{mode} spawn {t} at {x},{z} is on {tile_char(x, z)}'

    used = sorted({ch for row in grid for ch in row})
    legend = {ch: LEGEND[ch] for ch in used}
    rows = [''.join(row) for row in grid]
    with open(OUT, 'w') as fh:
        fh.write('{\n')
        fh.write('  "nameKey": "map.halvard",\n  "tile": 4,\n  "large": true,\n  "maxTeamSize": 32,\n')
        fh.write('  "modes": ["conquest", "breakthrough"],\n')
        fh.write(f'  "theme": {json.dumps(THEME)},\n')
        fh.write(f'  "water": {{"level": {WATER_LEVEL}, "clear": 6}},\n')
        fh.write(f'  "fence": {json.dumps([band, band, band + PW, band + PD])},\n')
        fh.write('  "grid": [\n' + ',\n'.join('    ' + json.dumps(r) for r in rows) + '\n  ],\n')
        fh.write('  "ground": [\n' + ',\n'.join('    ' + json.dumps([float(v) if v % 1 else int(v) for v in row], separators=(',', ':')) for row in ground.tolist()) + '\n  ],\n')
        fh.write('  "decks": ' + json.dumps(decks, separators=(',', ':')) + ',\n')
        fh.write('  "walls": ' + json.dumps(walls, separators=(',', ':')) + ',\n')
        fh.write('  "ladders": [],\n')
        fh.write('  "decor": ' + json.dumps(decor, separators=(',', ':')) + ',\n')
        fh.write(f'  "legend": {json.dumps(legend)},\n')
        fh.write('  "points": ' + json.dumps(layouts["conquest"]["points"]) + ',\n')
        fh.write('  "layouts": ' + json.dumps(layouts, separators=(',', ':')) + '\n}\n')
    n_blocks = len(blocks)
    print(f'halvard: {w} x {h} tiles of {TILE} m ({WW} x {WD} m), {n_blocks} block tiles, {int(water.sum())} water tiles, '
          f'{len(houses)} buildings to enter, {len(decks)} decks, {len(walls)} wall edges, {os.path.getsize(OUT) // 1024} KB')


if __name__ == '__main__':
    main()
