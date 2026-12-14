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
}

COLONY = [
    "........................",
    ".OO......ss.ss.......T..",
    ".OO......ss.ss..........",
    "..............c....CC...",
    "..####..................",
    "..#..#......c...c...#...",
    "..#.......OO........#.c.",
    "..####....OO....c...#...",
    "...............c........",
    ",,,,,,,,,,,,,,,,,,,,,,,,",
    "........................",
    "..====.....c.....###....",
    "................c..#....",
    ".CC......###.......#..c.",
    ".CC......#..............",
    "=........#....T.........",
    "=...................PPPP",
    "=LLL..=...cc........PcPP",
    "=LLL..........###...PPPP",
    ",LLL,,,CC,,,,,,,,,,,PPPP",
    ",LLL,,,CC,,,,,,,,,,,PPPP",
    "=LLL..........###...PPPP",
    "=LLL..=...cc........PPcP",
    "=...................PPPP",
    "=........#....T.........",
    ".CC......#..............",
    ".CC......###.......#..c.",
    "................c..#....",
    "..====.....c.....###....",
    "........................",
    ",,,,,,,,,,,,,,,,,,,,,,,,",
    "...............c........",
    "..####....OO....c...#...",
    "..#.......OO........#.c.",
    "..#..#......c...c...#...",
    "..####..................",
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
    ".........,..FFFFF...TT..",
    "..cc.....,..FFFFF...TT..",
    "..C......,..FFFFF.......",
    "..C......,.........c....",
    ".........,,,,,,,,,,,,,,,",
    "...TT.......pp.pp.p.....",
    "...TT...............CC..",
    "..........c.....c.......",
    ".FFF...CC...............",
    ".FFF...CC....pppp.p.....",
    "=..........c............",
    "=LLL..=..............c..",
    "=LLL.......FFFF.........",
    ",LLL,,,CC,,FFFF,,,,,,,,,",
    ",LLL,,,CC,,FFFF,,,,,,,,,",
    "=LLL.......FFFF.........",
    "=LLL..=...............c.",
    "=..........c............",
    ".FFF...CC....p.pppp.....",
    ".FFF...CC...............",
    "..........c.....c.......",
    "...TT...............CC..",
    "...TT.......pp.p.pp.....",
    ".........,,,,,,,,,,,,,,,",
    "..C......,.........c....",
    "..C......,..FFFFF.......",
    "..cc.....,..FFFFF...TT..",
    ".........,..FFFFF...TT..",
    "..pppp.p.,....c.........",
    ".........,,,,,,,,,,,,,,,",
    ".FFFF...........CC..c...",
    ".FFFF....TT.............",
    ".FFFF....TT....pppp.pp..",
    "........................",
]

OUTPOST_TOP = [
    "........................",
    ".RRR.r..HH....bbb...U...",
    ".R....r.HH.........r....",
    ".R..xx......RRRR.r......",
    "......r.....R...........",
    "..bbb.......R..B....xx..",
    "........rr.......r......",
    "..RRR..........bb.....r.",
    "..R...x..HH.............",
    "..R......HH...r....RR...",
    ",,,,,,,,,,,,,,,,,,,R,,,,",
    "........b.....xx.......r",
    "..HH..........r....B....",
    "..HH....RRR.............",
    "........R..b........bb..",
    "=.......R......r........",
]
OUTPOST_MID = [
    "=..........x..........r.",
    "=LLL..=..........bb...B.",
    "=LLL.....RR.............",
    ",LLL,,,bb,,,,,,,,,,,,,,,",
    ",LLL,,,bb,,,,,,,,,,,,,,,",
    "=LLL.....RR.............",
    "=LLL..=..........bb.....",
    "=..........x...........r",
]
OUTPOST = OUTPOST_TOP + OUTPOST_MID + list(reversed(OUTPOST_TOP))

MAPS = [
    {
        "id": "colony", "nameKey": "map.colony", "west": COLONY,
        "points": [{"id": "A", "x": 48, "z": 13, "r": 5}, {"id": "B", "x": 48, "z": 40, "r": 6}],
        "theme": {
            "sky": "#d8a47c", "skyTop": "#8fa6c0", "fog": [70, 230], "ground": "#b07a52", "groundSpeck": "#5a3420",
            "road": "rgba(70,58,48,0.55)", "rock": "#8a5a3c", "rockDark": "#5e3a26", "peak": "#c79a78",
            "sun": {"colour": "#fff1dc", "intensity": 0.85, "dir": [-40, 70, -30]},
            "hemi": {"sky": "#ffe3c4", "ground": "#6b4a33", "intensity": 0.75}, "lamps": False, "haze": "#e8b48a"
        },
    },
    {
        "id": "refinery", "nameKey": "map.refinery", "west": REFINERY,
        "points": [{"id": "A", "x": 31, "z": 25, "r": 5}, {"id": "B", "x": 48, "z": 40, "r": 6}],
        "theme": {
            "sky": "#e7906a", "skyTop": "#3b3a5c", "fog": [55, 200], "ground": "#6f665a", "groundSpeck": "#2e2a26",
            "road": "rgba(30,28,26,0.6)", "rock": "#5d4a44", "rockDark": "#3a2c2a", "peak": "#7d5f58",
            "sun": {"colour": "#ffb27a", "intensity": 0.9, "dir": [-80, 22, 10]},
            "hemi": {"sky": "#ffc9a8", "ground": "#3b3330", "intensity": 0.6}, "lamps": True, "haze": "#d9805e"
        },
    },
    {
        "id": "outpost", "nameKey": "map.outpost", "west": OUTPOST,
        "points": [{"id": "A", "x": 24, "z": 14, "r": 5}, {"id": "B", "x": 48, "z": 40, "r": 6}],
        "theme": {
            "sky": "#a3aba2", "skyTop": "#6f7c88", "fog": [45, 170], "ground": "#7c7860", "groundSpeck": "#3d3a2c",
            "road": "rgba(50,50,44,0.5)", "rock": "#646659", "rockDark": "#3e4038", "peak": "#d7dad6",
            "sun": {"colour": "#e6ecf0", "intensity": 0.55, "dir": [-30, 80, -40]},
            "hemi": {"sky": "#dfe6ea", "ground": "#4c4a3c", "intensity": 0.85}, "lamps": False, "haze": "#b5bcb4"
        },
    },
]


def build(m):
    west = m["west"]
    h = len(west)
    assert h == 40, f'{m["id"]}: {h} rows'
    for i, row in enumerate(west):
        assert len(row) == 24, f'{m["id"]} row {i} is {len(row)} long'
        for ch in row:
            assert ch in LEGEND, f'{m["id"]} row {i}: unknown {ch}'
    rows = []
    for r in range(h):
        east = ''.join({'L': 'K'}.get(ch, ch) for ch in reversed(west[h - 1 - r]))
        rows.append(west[r] + east)
    w, tile = 48, 2
    points = []
    for p in m["points"]:
        points.append(p)
    a = m["points"][0]
    points.append({"id": "C", "x": w * tile - a["x"], "z": h * tile - a["z"], "r": a["r"]})
    for p in points:
        c, r = int(p["x"] // tile), int(p["z"] // tile)
        assert LEGEND[rows[r][c]]["h"] < 0.5, f'{m["id"]}: point {p["id"]} is inside {rows[r][c]}'
    used = sorted({ch for row in rows for ch in row})
    legend = {ch: LEGEND[ch] for ch in used}
    path = os.path.join(OUT, m["id"] + '.json')
    with open(path, 'w') as fh:
        fh.write('{\n')
        fh.write(f'  "nameKey": {json.dumps(m["nameKey"])},\n  "tile": {tile},\n')
        fh.write(f'  "theme": {json.dumps(m["theme"])},\n  "grid": [\n')
        fh.write(',\n'.join('    ' + json.dumps(r) for r in rows))
        fh.write('\n  ],\n')
        fh.write(f'  "legend": {json.dumps(legend)},\n')
        fh.write(f'  "points": {json.dumps(points)}\n}}\n')
    print(f'{m["id"]}: {w} x {h} tiles, points {[(p["id"], p["x"], p["z"]) for p in points]}')


def main():
    os.makedirs(OUT, exist_ok=True)
    for m in MAPS:
        build(m)
    with open(os.path.join(OUT, 'index.json'), 'w') as fh:
        json.dump({"order": [m["id"] for m in MAPS]}, fh, indent=2)
        fh.write('\n')


if __name__ == '__main__':
    main()
