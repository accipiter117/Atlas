#!/usr/bin/env python3
"""Builds the shooter's maps in fps/rules/maps/ (and the list in index.json).

Fair on paper: only the western half of each map is drawn here; the eastern
half is the same ground turned half a circle round the centre, so both sides
have exactly the same routes, cover and distances. The Legion's spawn (L)
becomes the Coalition's (K) on the turned half, and point A becomes point C.

Run:  python3 tools/fps-make-maps.py
"""
import json
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'fps', 'rules', 'maps')

# Heights in metres. Anything 0.5 m or taller blocks movement; bullets and
# sight use the real height, so low cover (1 m) hides crouching soldiers;
# tank traps (0.6 m) only hide soldiers lying prone.
LEGEND = {
    ".": {"h": 0, "kind": "ground"},
    ",": {"h": 0, "kind": "road"},
    "P": {"h": 0, "kind": "pad"},
    "L": {"h": 0, "kind": "spawn", "team": 0},
    "K": {"h": 0, "kind": "spawn", "team": 1},
    "#": {"h": 3.2, "kind": "prefab"},
    "H": {"h": 3.4, "kind": "hab"},
    "F": {"h": 6.5, "kind": "hall"},
    "T": {"h": 7, "kind": "silo"},
    "O": {"h": 3.6, "kind": "dome"},
    "C": {"h": 2.6, "kind": "container"},
    "R": {"h": 2.4, "kind": "ruin"},
    "B": {"h": 2.2, "kind": "bunker"},
    "U": {"h": 14, "kind": "mast"},
    "c": {"h": 1.0, "kind": "crate"},
    "s": {"h": 0.9, "kind": "solar"},
    "=": {"h": 1.0, "kind": "barrier"},
    "p": {"h": 1.1, "kind": "pipe"},
    "b": {"h": 1.0, "kind": "sandbag"},
    "x": {"h": 0.6, "kind": "tanktrap"},
    "r": {"h": 0.8, "kind": "rubble"},
    "f": {"h": 0, "kind": "floor"},
}

COLONY = [
    "........................",
    ".OO......ss.ss.......T..",
    ".OO......ss.ss..........",
    "..............c....CC...",
    "..ffff..................",
    "..ffff......c...c...#...",
    "..ffff....OO........#.c.",
    "..ffff....OO....c...#...",
    "...............c........",
    ",,,,,,,,,,,,,,,,,,,,,,,,",
    "........................",
    "..====.....c....ffff....",
    "................ffff....",
    ".CC......fff....ffff..c.",
    ".CC......fff............",
    "=........fff..T.........",
    "=...................PPPP",
    "=LLL..=...cc........PcPP",
    "=LLL..........###...PPPP",
    ",LLL,,,CC,,,,,,,,,,,PPPP",
    ",LLL,,,CC,,,,,,,,,,,PPPP",
    "=LLL..........###...PPPP",
    "=LLL..=...cc........PPcP",
    "=...................PPPP",
    "=........fff..T.........",
    ".CC......fff............",
    ".CC......fff....ffff..c.",
    "................ffff....",
    "..====.....c....ffff....",
    "........................",
    ",,,,,,,,,,,,,,,,,,,,,,,,",
    "...............c........",
    "..ffff....OO....c...#...",
    "..ffff....OO........#.c.",
    "..ffff......c...c...#...",
    "..ffff..................",
    "..............c....CC...",
    ".OO......ss.ss..........",
    ".OO......ss.ss.......T..",
    "........................",
]

REFINERY = [
    "........................",
    ".FFFF....TT....pppp.pp..",
    ".FFFF....TT.............",
    ".FFFF...........CC..c...",
    ".........,,,,,,,,,,,,,,,",
    "..pppp.p.,....c.........",
    ".........,..fffff...TT..",
    "..ccffff.,..fffff...TT..",
    "..C.ffff.,..fffff.......",
    "..C.ffff.,.........c....",
    ".........,,,,,,,,,,,,,,,",
    "...TT.......pp.pp.p.....",
    "...TT...............CC..",
    "..........c.....c.......",
    ".FFF...CC...............",
    ".FFF...CC....pppp.p.....",
    "=..........c............",
    "=LLL..=..............c..",
    "=LLL.......ffff.........",
    ",LLL,,,CC,,ffff,,,,,,,,,",
    ",LLL,,,CC,,ffff,,,,,,,,,",
    "=LLL.......ffff.........",
    "=LLL..=...............c.",
    "=..........c............",
    ".FFF...CC....p.pppp.....",
    ".FFF...CC...............",
    "..........c.....c.......",
    "...TT...............CC..",
    "...TT.......pp.p.pp.....",
    ".........,,,,,,,,,,,,,,,",
    "..C.ffff.,.........c....",
    "..C.ffff.,..fffff.......",
    "..ccffff.,..fffff...TT..",
    ".........,..fffff...TT..",
    "..pppp.p.,....c.........",
    ".........,,,,,,,,,,,,,,,",
    ".FFFF...........CC..c...",
    ".FFFF....TT.............",
    ".FFFF....TT....pppp.pp..",
    "........................",
]

OUTPOST_TOP = [
    "........................",
    ".RRR.r..ff....bbb...U...",
    ".R....r.ff.........r....",
    ".R..xx......RRRR.r......",
    "......r.....R...........",
    "..bbb.......R..B....xx..",
    "........rr.......r......",
    "..RRR..........bb.....r.",
    "..R...x..ff.............",
    "..R......ff...r....RR...",
    ",,,,,,,,,,,,,,,,,,,R,,,,",
    "........b.....xx.......r",
    "..ff..........r....B....",
    "..ff....RRR.............",
    "....ffffR..b........bb..",
    "=...ffffR......r........",
]
OUTPOST_MID = [
    "=...ffff...x..........r.",
    "=LLL..=..........bb...B.",
    "=LLL.....RR.............",
    ",LLL,,,bb,,,,,,,,,,,,,,,",
    ",LLL,,,bb,,,,,,,,,,,,,,,",
    "=LLL.....RR.............",
    "=LLL..=..........bb.....",
    "=...ffff...x...........r",
]
OUTPOST = OUTPOST_TOP + OUTPOST_MID + list(reversed(OUTPOST_TOP))

# Lantern Row: a neon colony district at night. Tower blocks along the edges, one-storey
# blocks whose roofs are joined by railed skywalks (outside stairs and ladders up), a
# two-storey block over point A, market stalls along the side streets and round the plaza
# where point B stands. Only the top half of the western half is drawn here; the bottom half
# is its mirror (as on the colony), and the east comes from turning the whole half round.
LANTERN_TOP = [
    "FFFF....FFFFF....FFFF...",
    "FFFF....FFFFF....FFFF...",
    "FFFF....FFFFF....FFFF...",
    "...c.c......c.c.....c...",
    ".ffff..CC........ffff.c.",
    ".ffff..CC...c.c..ffff...",
    ".ffff............ffff...",
    "..........FFF...........",
    "..c.c.c...FFF....c...c..",
    ",,,,,,,,,,,,,,,,,,,,,,,,",
    "..c.c..........c.c...c..",
    "......ffff..............",
    ".FF...ffff....=.....CC..",
    ".FF...ffff..........CC..",
    ".FF.................c...",
    "=..........c.....ffff...",
    "=..........c.....ffff...",
    "=LLL..=..........ffff...",
    "=LLL......CC.....c...c..",
    ",LLL,,,,,,CC,,,,,,,,,,,,",
]
LANTERN = LANTERN_TOP + list(reversed(LANTERN_TOP))

W_TILES, H_TILES, TILE = 48, 40, 2


def rot_tile(c, r):
    return W_TILES - 1 - c, H_TILES - 1 - r


def rotate_wall(e):
    if e["side"] == "w":
        c, r = W_TILES - e["c"], H_TILES - 1 - e["r"]
    else:
        c, r = W_TILES - 1 - e["c"], H_TILES - e["r"]
    out = dict(e, c=c, r=r)
    return out


def rotate_deck(d):
    c, r = rot_tile(d["c"], d["r"])
    out = dict(d, c=c, r=r)
    if d.get("axis"):
        out["y"], out["y2"] = d.get("y2", d["y"]), d["y"]
    return out


def rotate_ladder(l):
    c, r = rot_tile(l["c"], l["r"])
    return dict(l, c=c, r=r, dir={"n": "s", "s": "n", "e": "w", "w": "e"}[l["dir"]])


def building(c0, r0, w, d, sides, storeys=1, roof=True, stairs=None, ladder=None):
    """Edge walls, floors and roofs for a building. sides: dict n/e/s/w of strings
    (one letter per tile along that side, west to east or north to south):
    W wall, D door, O window, P breakable boarded window, . nothing."""
    types1 = {"W": "wall", "D": "door", "O": "window", "P": "plank"}
    types2 = {"W": "wall2", "D": "doorwin2", "O": "winwin2", "P": "window2", "U": "window2"}
    types = types1 if storeys == 1 else types2
    walls, decks, ladders = [], [], []
    for side, text in sides.items():
        n = w if side in "ns" else d
        assert len(text) == n, f"building side {side} needs {n} letters"
        for i, ch in enumerate(text):
            if ch == ".":
                continue
            t = types[ch]
            if side == "n":
                walls.append({"c": c0 + i, "r": r0, "side": "n", "type": t})
            elif side == "s":
                walls.append({"c": c0 + i, "r": r0 + d, "side": "n", "type": t})
            elif side == "w":
                walls.append({"c": c0, "r": r0 + i, "side": "w", "type": t})
            else:
                walls.append({"c": c0 + w, "r": r0 + i, "side": "w", "type": t})
    stair_tiles = set()
    if stairs:
        # stairs: (c, r) of the lower ramp; it climbs southwards over two tiles to the upper floor.
        sc, sr = stairs
        decks.append({"c": sc, "r": sr, "y": 0, "y2": 1.6, "axis": "z"})
        decks.append({"c": sc, "r": sr + 1, "y": 1.6, "y2": 3.2, "axis": "z"})
        stair_tiles = {(sc, sr), (sc, sr + 1)}
    for r in range(r0, r0 + d):
        for c in range(c0, c0 + w):
            if storeys == 2 and (c, r) not in stair_tiles:
                decks.append({"c": c, "r": r, "y": 3.2})
            if roof:
                decks.append({"c": c, "r": r, "y": 3.2 * storeys})
    if ladder:
        ladders.append({"c": ladder[0], "r": ladder[1], "dir": ladder[2]})
    return walls, decks, ladders


def cone(x, z, cx, cz, rad, hgt):
    d = ((x - cx) ** 2 + (z - cz) ** 2) ** 0.5
    return max(0.0, hgt * (1 - d / rad)) if d < rad else 0.0


def crater(x, z, cx, cz, rad, depth):
    d = ((x - cx) ** 2 + (z - cz) ** 2) ** 0.5
    if d < rad:
        return -depth * (1 - (d / rad) ** 2) + 0.4 * (d / rad) ** 4
    if d < rad + 1:
        return 0.4 * (1 - (d - rad))
    return 0.0


def flat(x, z):
    return 0.0


def colony_ground(x, z):
    return crater(x, z, 15, 3, 1.6, 1.2) + crater(x, z, 21, 11.5, 1.4, 1.0) + cone(x, z, 4, 33, 4, 1.5)


def refinery_ground(x, z):
    return crater(x, z, 20, 13, 1.5, 1.2) + crater(x, z, 6, 27, 1.5, 1.0) + cone(x, z, 18, 36, 4.5, 1.5)


def trench(x, z, lines, depth, half=0.9):
    """Slit trenches along polylines (tile corner units): deep along the line, sloping out over a tile."""
    best = 99.0
    for (ax, az), (bx, bz) in zip(lines, lines[1:]):
        dx, dz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
        best = min(best, ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2) ** 0.5)
    if best <= half:
        return -depth
    if best <= half + 1:
        return -depth * (half + 1 - best)
    return 0.0


def outpost_ground(x, z):
    h = (crater(x, z, 5.5, 6.5, 1.8, 1.4) + crater(x, z, 17.5, 3.5, 1.5, 1.2)
         + cone(x, z, 21, 7, 4, 1.5))
    # Two zigzag trench lines: one guarding point A, one across the middle field.
    t = min(trench(x, z, [(9, 5), (11, 7), (14, 7), (16, 9)], 1.3), trench(x, z, [(13, 15), (16, 14), (19, 15), (22, 14)], 1.3))
    return min(h, t) if t < 0 else h


def ridge_ground(x, z):
    """x, z are corner positions in tiles on the western half (x 0 to 24)."""
    h = cone(x, z, 3, 4, 5.5, 3.5) + crater(x, z, 8, 31, 2.5, 1.6) + crater(x, z, 18, 34, 1.6, 1.2) + crater(x, z, 15, 3, 1.6, 1.2)
    # The tunnel: a trench under the road, three tiles wide and flat along the middle.
    if x in (11, 12) and 15 <= z <= 25:
        h = -2.0 if 16 <= z <= 24 else -1.0
    # The ravine down the middle, with a ramp into it in the north west.
    if x >= 23:
        h = -5.0
    elif 1 <= z <= 5 and x >= 19:
        h = {19: -1.0, 20: -2.0, 21: -3.0, 22: -4.0}[int(x)]
    return h


RANGE_BLOCKS = [
    "........................",
] * 12 + [
    "========================",
    "........................",
    "....b...................",
    "....b...................",
    "=LLLb...................",
    "=LLLb...................",
    "=LLLb...................",
    "=LLLb...................",
    "....b...................",
    "....b...................",
    "........................",
    "========================",
] + [
    "........................",
] * 16

RIDGE_BLOCKS = [
    "........................",
    "...........c............",
    "..........c.............",
    "........................",
    ".......C.......r........",
    ".......C...........c....",
    "..................bb....",
    "...b....................",
    "...b................=...",
    ".....ffff...............",
    ".....ffff.......c.......",
    ".....ffff...............",
    ".....ffff....fff........",
    ".............fff...c....",
    "..cc.........fff........",
    "..............x.........",
    "=.......................",
    "=LLL..=............HH...",
    "=LLL...............HH...",
    ",LLL,,,,,,,,,,,,,,,,,,,,",
    ",LLL,,,,,,,,,,,,,,,,,,,,",
    "=LLL..=.................",
    "=LLL................bb..",
    "=.......................",
    ".............fff........",
    "......C......fff........",
    "......C......fff..c.....",
    "...c.........fff........",
    "........................",
    "..bb.................=..",
    ".............c..........",
    "........................",
    "....C...........x.......",
    "....C...................",
    "...........HH...........",
    "...........HH....c......",
    "........................",
    "...c.............bb.....",
    "........................",
    "........................",
]


def ridge_extras():
    walls, decks, ladders = [], [], []
    # House: one storey, roof reached by a ladder on its west wall.
    for part, out in zip(building(5, 9, 4, 4, {"n": "OWWO", "s": "WDOW", "w": "OWWO", "e": "WODW"}, ladder=(4, 10, "e")), (walls, decks, ladders)):
        out += part
    # Tower: two storeys, stairs inside, upper windows looking over the ravine.
    for part, out in zip(building(13, 24, 3, 4, {"n": "OWD", "s": "OOW", "w": "OWWD", "e": "UUWU"}, storeys=2, stairs=(15, 25)), (walls, decks, ladders)):
        out += part
    # The shed by point A: roofless, boarded windows that can be shot or blown open.
    for part, out in zip(building(13, 12, 3, 3, {"n": "PWP", "s": "WDW", "w": "PWW", "e": "WPD"}, roof=False), (walls, decks, ladders)):
        out += part
    # Bridge over the ravine (the eastern half comes from turning this round), with railings.
    for c in (21, 22, 23):
        for r in (19, 20):
            decks.append({"c": c, "r": r, "y": 0})
        walls.append({"c": c, "r": 19, "side": "n", "type": "rail", "y": 0})
        walls.append({"c": c, "r": 21, "side": "n", "type": "rail", "y": 0})
    # The road crosses the trench on a deck: a crouch-height tunnel underneath.
    for c in (10, 11, 12):
        for r in (19, 20):
            decks.append({"c": c, "r": r, "y": 0})
    # Ladders onto the habs and containers.
    ladders += [{"c": 18, "r": 17, "dir": "e"}, {"c": 10, "r": 34, "dir": "e"}, {"c": 8, "r": 4, "dir": "w"}]
    # Fences across the southern field (breakable).
    for c in range(2, 7):
        walls.append({"c": c, "r": 29, "side": "n", "type": "fence"})
    return walls, decks, ladders


def mirrored(c0, r0, w, d, sides, storeys=1, roof=True, stairs=None, ladder=None):
    """The same building flipped north to south within the western half (for the second of a
    matching pair; the eastern half still comes from turning the whole western half round)."""
    r1 = H_TILES - r0 - d
    flip = {"n": sides["s"], "s": sides["n"], "w": sides["w"][::-1], "e": sides["e"][::-1]}
    st = (stairs[0], H_TILES - 2 - stairs[1]) if stairs else None
    ld = (ladder[0], H_TILES - 1 - ladder[1], {"n": "s", "s": "n"}.get(ladder[2], ladder[2])) if ladder else None
    return building(c0, r1, w, d, flip, storeys, roof, st, ld)


def pair(c0, r0, w, d, sides, **kw):
    """A building and its north to south mirror, as matching parts lists."""
    a, b = building(c0, r0, w, d, sides, **kw), mirrored(c0, r0, w, d, sides, **kw)
    return a[0] + b[0], a[1] + b[1], a[2] + b[2]


def add(parts, into):
    for part, out in zip(parts, into):
        out += part


def colony_extras():
    walls, decks, ladders = [], [], []
    # The landing platform: the pad raised 2.4 m on legs, stairs up from the road on both sides
    # (the eastern half comes from turning this round), railings round the edge. Point B stands on it.
    for c in range(20, 24):
        for r in range(17, 23):
            decks.append({"c": c, "r": r, "y": 2.4})
        walls.append({"c": c, "r": 17, "side": "n", "type": "rail", "y": 2.4})
        walls.append({"c": c, "r": 23, "side": "n", "type": "rail", "y": 2.4})
    for r in (17, 18, 21, 22):
        walls.append({"c": 20, "r": r, "side": "w", "type": "rail", "y": 2.4})
    for r in (19, 20):
        decks.append({"c": 18, "r": r, "y": 0, "y2": 1.2, "axis": "x"})
        decks.append({"c": 19, "r": r, "y": 1.2, "y2": 2.4, "axis": "x"})
    # The colony operations blocks (a matching pair): two storeys, stairs inside, windows on both floors.
    add(pair(16, 11, 4, 3, {"n": "OWOW", "s": "WDWO", "w": "DWO", "e": "OWO"}, storeys=2, stairs=(17, 11)), (walls, decks, ladders))
    # The prefab barracks in the corners (once solid walls): enterable, with a ladder up the side to the roof.
    add(pair(2, 4, 4, 4, {"n": "WOOW", "s": "WODW", "w": "WOOW", "e": "OWDW"}, ladder=(1, 5, "e")), (walls, decks, ladders))
    # The site offices by the platform (once solid): a room with a door towards the middle.
    add(pair(9, 13, 3, 3, {"n": "WOW", "s": "ODW", "w": "WOW", "e": "DWO"}), (walls, decks, ladders))
    # Ladders: onto a container and up the fuel tank (a risky perch: 7 m).
    ladders += [{"c": 18, "r": 3, "dir": "e"}, {"c": 20, "r": 1, "dir": "e"}]
    return walls, decks, ladders


def refinery_extras():
    walls, decks, ladders = [], [], []
    # A catwalk over the plant at 3.6 m, railed both sides, with ladders at each end.
    for c in range(9, 19):
        decks.append({"c": c, "r": 13, "y": 3.6})
        walls.append({"c": c, "r": 13, "side": "n", "type": "rail", "y": 3.6})
        walls.append({"c": c, "r": 14, "side": "n", "type": "rail", "y": 3.6})
    ladders += [{"c": 8, "r": 13, "dir": "e"}, {"c": 19, "r": 13, "dir": "w"}]
    # The pump houses by the road (a matching pair): one storey, a door onto the road, a ladder to the roof.
    add(pair(4, 7, 4, 3, {"n": "WOOW", "s": "WDOW", "w": "OWW", "e": "WDW"}, ladder=(8, 8, "w")), (walls, decks, ladders))
    # The process halls (once solid): two storeys, stairs inside, upper windows over the yard.
    add(pair(12, 6, 5, 3, {"n": "WUWUW", "s": "WDWDW", "w": "WDW", "e": "UWD"}, storeys=2, stairs=(13, 6)), (walls, decks, ladders))
    # The central warehouse astride the road: doors at both ends so the road runs through it,
    # stairs to a gallery with windows over the approaches.
    add(building(11, 18, 4, 4, {"n": "WUUW", "s": "WUUW", "w": "WDWW", "e": "WWDW"}, storeys=2, stairs=(14, 18)), (walls, decks, ladders))
    # A loading dock against the north hall, with a ramp down to the yard.
    for c in range(5, 9):
        for r in (1, 2):
            decks.append({"c": c, "r": r, "y": 1.2})
        decks.append({"c": c, "r": 3, "y": 1.2, "y2": 0, "axis": "z"})
    ladders += [{"c": 6, "r": 14, "dir": "e"}, {"c": 15, "r": 3, "dir": "e"}]
    return walls, decks, ladders


def outpost_extras():
    walls, decks, ladders = [], [], []
    # A watchtower by point A's approach: a platform 4.5 m up with railings and a ladder.
    decks.append({"c": 17, "r": 12, "y": 4.5})
    walls += [{"c": 17, "r": 12, "side": "n", "type": "rail", "y": 4.5},
              {"c": 17, "r": 12, "side": "w", "type": "rail", "y": 4.5},
              {"c": 18, "r": 12, "side": "w", "type": "rail", "y": 4.5}]
    ladders.append({"c": 17, "r": 13, "dir": "n"})
    # The forward command bunkers (a matching pair): firing slits, a door to the trenches, roof by ladder.
    add(pair(4, 14, 4, 3, {"n": "OWWO", "s": "WDDW", "w": "WWW", "e": "ODO"}, ladder=(3, 15, "e")), (walls, decks, ladders))
    # The habs (once solid): small rooms with a door and windows, in matching pairs.
    add(pair(8, 1, 2, 2, {"n": "OW", "s": "DO", "w": "WO", "e": "OW"}), (walls, decks, ladders))
    add(pair(9, 8, 2, 2, {"n": "WO", "s": "OD", "w": "OW", "e": "DW"}), (walls, decks, ladders))
    add(pair(2, 12, 2, 2, {"n": "OW", "s": "WD", "w": "WO", "e": "DW"}), (walls, decks, ladders))
    ladders += [{"c": 7, "r": 1, "dir": "e"}, {"c": 11, "r": 4, "dir": "e"}]
    # Fences of salvaged sheet across the middle field (breakable).
    for c in range(14, 19):
        walls.append({"c": c, "r": 17, "side": "n", "type": "fence"})
    return walls, decks, ladders


def skywalk(c, r0, r1, y, walls, decks):
    """A railed walkway one tile wide running north to south at height y, over rows r0 to r1."""
    for r in range(r0, r1 + 1):
        decks.append({"c": c, "r": r, "y": y})
        walls.append({"c": c, "r": r, "side": "w", "type": "rail", "y": y})
        walls.append({"c": c + 1, "r": r, "side": "w", "type": "rail", "y": y})


def lantern_extras():
    walls, decks, ladders = [], [], []
    # The corner shophouses (a matching pair): one storey, a flat roof you can stand on, a ladder up.
    add(pair(1, 4, 4, 3, {"n": "WDOW", "s": "WODW", "w": "WOW", "e": "ODW"}, ladder=(5, 4, "w")), (walls, decks, ladders))
    # The street-corner blocks (a matching pair) with outside stairs up their west side to the roof.
    add(pair(17, 4, 4, 3, {"n": "WOOW", "s": "WDOW", "w": "OWO", "e": "WDW"}), (walls, decks, ladders))
    for r in (5, 34):
        decks.append({"c": 15, "r": r, "y": 0, "y2": 1.6, "axis": "x"})
        decks.append({"c": 16, "r": r, "y": 1.6, "y2": 3.2, "axis": "x"})
    # The plaza blocks (a matching pair) facing point B, doors onto the plaza.
    add(pair(17, 15, 4, 3, {"n": "WOOW", "s": "WDDW", "w": "WDW", "e": "OWO"}), (walls, decks, ladders))
    # Skywalks at roof height: over the side street from the corner block to the plaza block,
    # and over the plaza between the two plaza blocks (high ground above point B, and exposed).
    skywalk(19, 7, 14, 3.2, walls, decks)
    skywalk(19, 25, 32, 3.2, walls, decks)
    skywalk(19, 18, 21, 3.2, walls, decks)
    # The stairwell block over point A (a matching pair): two storeys, stairs inside, windows both floors.
    add(pair(6, 11, 4, 3, {"n": "WOWO", "s": "ODWO", "w": "DWO", "e": "OWO"}, storeys=2, stairs=(7, 11)), (walls, decks, ladders))
    # Ladders: onto a kiosk (container) and onto the roof of the plaza block from the street.
    ladders += [{"c": 9, "r": 5, "dir": "w"}, {"c": 21, "r": 16, "dir": "w"}]
    return walls, decks, ladders


def build(m):
    west = m["west"]
    h = len(west)
    assert h == H_TILES, f'{m["id"]}: {h} rows'
    for i, row in enumerate(west):
        assert len(row) == 24, f'{m["id"]} row {i} is {len(row)} long'
        for ch in row:
            assert ch in LEGEND, f'{m["id"]} row {i}: unknown {ch}'
    rows = []
    for r in range(h):
        east = ''.join({'L': 'K'}.get(ch, ch) for ch in reversed(west[h - 1 - r]))
        rows.append(west[r] + east)
    w, tile = W_TILES, TILE

    # Ground at every corner: the western half from the map's shape, the east by turning it round.
    shape = m.get("ground", flat)
    ground = [[0.0] * (w + 1) for _ in range(h + 1)]
    for j in range(h + 1):
        for i in range(w + 1):
            if i <= 24:
                v = shape(i, j)
                if i == 24:
                    v = max(v, shape(24, h - j)) if v >= 0 else min(v, shape(24, h - j))
            else:
                v = None
            ground[j][i] = v
    for j in range(h + 1):
        for i in range(25, w + 1):
            ground[j][i] = ground[h - j][w - i]
    # Blocks sit on level ground: each block's corners take the block's average height.
    walls, decks, ladders = m.get("extras", lambda: ([], [], []))()
    level = set()
    for r in range(h):
        for c in range(w):
            if LEGEND[rows[r][c]]["h"] > 0 or LEGEND[rows[r][c]]["kind"] in ("spawn", "floor"):
                level.add((c, r))
    footprint = set()
    for d in decks:
        if d.get("y", 0) >= 3:
            footprint.add((d["c"], d["r"]))
    all_decks = decks + [rotate_deck(d) for d in decks]
    for (c, r) in list(level) + [rot_tile(*t) for t in footprint] + list(footprint):
        corners = [(r, c), (r, c + 1), (r + 1, c), (r + 1, c + 1)]
        avg = sum(ground[a][b] for a, b in corners) / 4
        for a, b in corners:
            ground[a][b] = avg
    # Turn the east half round again so flattening keeps both halves identical.
    for j in range(h + 1):
        a, b = ground[j][24], ground[h - j][24]
        ground[j][24] = ground[h - j][24] = (a + b) / 2
        for i in range(25, w + 1):
            ground[j][i] = ground[h - j][w - i]
    ground = [[round(v * 20) / 20 for v in row] for row in ground]

    all_walls = {}
    for e in walls + [rotate_wall(e) for e in walls]:
        all_walls[(e["c"], e["r"], e["side"])] = e
    all_ladders = ladders + [rotate_ladder(l) for l in ladders]
    seen = set()
    decks_out = []
    for d in all_decks:
        key = (d["c"], d["r"], d["y"], d.get("y2"))
        if key not in seen:
            seen.add(key)
            decks_out.append(d)

    points = []
    for p in m["points"]:
        points.append(p)
    a = m["points"][0]
    points.append({"id": "C", "x": w * tile - a["x"], "z": h * tile - a["z"], "r": a["r"], **({"y": a["y"]} if "y" in a else {})})
    for p in points:
        c, r = int(p["x"] // tile), int(p["z"] // tile)
        assert LEGEND[rows[r][c]]["h"] < 0.5, f'{m["id"]}: point {p["id"]} is inside {rows[r][c]}'
    for l in all_ladders:
        assert LEGEND[rows[l["r"]][l["c"]]]["h"] == 0, f'{m["id"]}: ladder at {l} stands in a block'
        dc, dr = {"n": (0, -1), "s": (0, 1), "w": (-1, 0), "e": (1, 0)}[l["dir"]]
        tc, tr = l["c"] + dc, l["r"] + dr
        high = LEGEND[rows[tr][tc]]["h"] >= 2 or any(d["c"] == tc and d["r"] == tr and d["y"] >= 2 for d in all_decks)
        assert high, f'{m["id"]}: ladder at {l} leans on nothing tall'

    used = sorted({ch for row in rows for ch in row})
    legend = {ch: LEGEND[ch] for ch in used}
    path = os.path.join(OUT, m["id"] + '.json')
    with open(path, 'w') as fh:
        fh.write('{\n')
        fh.write(f'  "nameKey": {json.dumps(m["nameKey"])},\n  "tile": {tile},\n')
        fh.write(f'  "theme": {json.dumps(m["theme"])},\n')
        if m.get("conditions"):
            fh.write(f'  "conditions": {json.dumps(m["conditions"])},\n')
        if m.get("practice"):
            fh.write('  "practice": true,\n')
        fh.write('  "grid": [\n')
        fh.write(',\n'.join('    ' + json.dumps(r) for r in rows))
        fh.write('\n  ],\n')
        fh.write('  "ground": [\n' + ',\n'.join('    ' + json.dumps(row, separators=(',', ':')) for row in ground) + '\n  ],\n')
        fh.write('  "decks": ' + json.dumps(decks_out, separators=(',', ':')) + ',\n')
        fh.write('  "walls": ' + json.dumps(sorted(all_walls.values(), key=lambda e: (e["r"], e["c"], e["side"])), separators=(',', ':')) + ',\n')
        fh.write('  "ladders": ' + json.dumps(all_ladders, separators=(',', ':')) + ',\n')
        fh.write(f'  "legend": {json.dumps(legend)},\n')
        fh.write(f'  "points": {json.dumps(points)}\n}}\n')
    print(f'{m["id"]}: {w} x {h} tiles, {len(decks_out)} decks, {len(all_walls)} walls, {len(all_ladders)} ladders, points {[(p["id"], p["x"], p["z"]) for p in points]}')


MAPS = [
    {
        "id": "colony", "nameKey": "map.colony", "west": COLONY, "ground": colony_ground, "extras": colony_extras,
        "points": [{"id": "A", "x": 48, "z": 13, "r": 5}, {"id": "B", "x": 48, "z": 40, "r": 6, "y": 2.4}],
        "theme": {
            "sky": "#d8a47c", "skyTop": "#8fa6c0", "fog": [70, 230], "ground": "#b07a52", "groundSpeck": "#5a3420",
            "road": "rgba(70,58,48,0.55)", "rock": "#8a5a3c", "rockDark": "#5e3a26", "peak": "#c79a78",
            "sun": {"colour": "#fff1dc", "intensity": 0.85, "dir": [-40, 70, -30]},
            "hemi": {"sky": "#ffe3c4", "ground": "#6b4a33", "intensity": 0.75}, "lamps": False, "haze": "#e8b48a"
        },
    },
    {
        "id": "refinery", "nameKey": "map.refinery", "west": REFINERY, "ground": refinery_ground, "extras": refinery_extras,
        "points": [{"id": "A", "x": 31, "z": 25, "r": 5}, {"id": "B", "x": 48, "z": 40, "r": 6}],
        "theme": {
            "sky": "#e7906a", "skyTop": "#3b3a5c", "fog": [55, 200], "ground": "#6f665a", "groundSpeck": "#2e2a26",
            "road": "rgba(30,28,26,0.6)", "rock": "#5d4a44", "rockDark": "#3a2c2a", "peak": "#7d5f58",
            "sun": {"colour": "#ffb27a", "intensity": 0.9, "dir": [-80, 22, 10]},
            "hemi": {"sky": "#ffc9a8", "ground": "#3b3330", "intensity": 0.6}, "lamps": True, "haze": "#d9805e", "tufts": 0.25, "tuft": "#5d5a44"
        },
    },
    {
        "id": "outpost", "nameKey": "map.outpost", "west": OUTPOST, "ground": outpost_ground, "extras": outpost_extras,
        "points": [{"id": "A", "x": 24, "z": 14, "r": 5}, {"id": "B", "x": 48, "z": 40, "r": 6}],
        "theme": {
            "sky": "#a3aba2", "skyTop": "#6f7c88", "fog": [45, 170], "ground": "#7c7860", "groundSpeck": "#3d3a2c",
            "road": "rgba(50,50,44,0.5)", "rock": "#646659", "rockDark": "#3e4038", "peak": "#d7dad6",
            "sun": {"colour": "#e6ecf0", "intensity": 0.55, "dir": [-30, 80, -40]},
            "hemi": {"sky": "#dfe6ea", "ground": "#4c4a3c", "intensity": 0.85}, "lamps": False, "haze": "#b5bcb4", "tufts": 1.4, "tuft": "#66704a"
        },
    },
    {
        "id": "range", "nameKey": "map.range", "west": RANGE_BLOCKS, "practice": True,
        "points": [{"id": "A", "x": 30, "z": 10, "r": 3}, {"id": "B", "x": 48, "z": 40, "r": 3}],
        "theme": {
            "sky": "#d8b08c", "skyTop": "#8fa6c0", "fog": [90, 260], "ground": "#a9875f", "groundSpeck": "#5a4430",
            "road": "rgba(70,58,48,0.55)", "rock": "#8a6a4c", "rockDark": "#5e4632", "peak": "#c7a888",
            "sun": {"colour": "#fff1dc", "intensity": 0.85, "dir": [-40, 70, -30]},
            "hemi": {"sky": "#ffe3c4", "ground": "#6b5233", "intensity": 0.75}, "lamps": False, "haze": "#e8c49a"
        },
    },
    {
        "id": "ridge", "nameKey": "map.ridge", "west": RIDGE_BLOCKS, "ground": ridge_ground, "extras": ridge_extras,
        "points": [{"id": "A", "x": 36, "z": 18, "r": 5}, {"id": "B", "x": 48, "z": 40, "r": 6, "y": 0}],
        "theme": {
            "sky": "#c98f6a", "skyTop": "#4d5a78", "fog": [60, 210], "ground": "#8a6a4e", "groundSpeck": "#3e2c20",
            "road": "rgba(52,44,38,0.55)", "rock": "#735443", "rockDark": "#4a3429", "peak": "#b39380",
            "sun": {"colour": "#ffd6b0", "intensity": 0.8, "dir": [-60, 40, -20]},
            "hemi": {"sky": "#ffd9bd", "ground": "#55402f", "intensity": 0.7}, "lamps": True, "haze": "#d7a07e", "tufts": 0.6, "tuft": "#8a7a48"
        },
    },
    {
        "id": "lantern", "nameKey": "map.lantern", "west": LANTERN, "extras": lantern_extras,
        # Always night: plain night or the rainy night (a map may list the weather it allows).
        "conditions": ["rainNight", "night"],
        "points": [{"id": "A", "x": 31, "z": 23, "r": 5}, {"id": "B", "x": 48, "z": 40, "r": 6}],
        "theme": {
            "sky": "#2a2440", "skyTop": "#0c0a18", "fog": [40, 150], "ground": "#4a4650", "groundSpeck": "#1e1c24",
            "road": "rgba(20,18,26,0.6)", "rock": "#4a4454", "rockDark": "#2a2632", "peak": "#5a5466",
            "sun": {"colour": "#b8a8ff", "intensity": 0.25, "dir": [30, 60, -40]},
            "hemi": {"sky": "#5a4a8a", "ground": "#141218", "intensity": 0.45}, "lamps": True, "haze": "#3a2a50"
        },
    },
]


LARGE = ["halvard"]


def main():
    os.makedirs(OUT, exist_ok=True)
    for m in MAPS:
        build(m)
    with open(os.path.join(OUT, 'index.json'), 'w') as fh:
        # Large maps are made by their own tools (tools/fps-make-halvard.py) and listed after these.
        json.dump({"order": [m["id"] for m in MAPS] + LARGE}, fh, indent=2)
        fh.write('\n')


if __name__ == '__main__':
    main()
