#!/usr/bin/env python3
"""Builds fps/rules/maps/colony.json, the first shooter map (Frontier colony).

Fair on paper: only the western half is drawn here; the eastern half is the
same ground turned half a circle round the landing pad, so both sides have
exactly the same routes, cover and distances to every capture point. The
Legion's spawn (L) becomes the Coalition's (K) on the turned half.

Run:  python3 tools/fps-make-colony.py
"""
import json
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

WEST = [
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


def main():
    h = len(WEST)
    for i, row in enumerate(WEST):
        assert len(row) == 24, f'row {i} is {len(row)} long'
    rows = []
    for r in range(h):
        east = ''.join({'L': 'K'}.get(ch, ch) for ch in reversed(WEST[h - 1 - r]))
        rows.append(WEST[r] + east)
    data = {
        "nameKey": "map.colony",
        "tile": 2,
        "grid": rows,
        "legend": {
            ".": {"h": 0, "kind": "ground"},
            ",": {"h": 0, "kind": "road"},
            "P": {"h": 0, "kind": "pad"},
            "L": {"h": 0, "kind": "spawn", "team": 0},
            "K": {"h": 0, "kind": "spawn", "team": 1},
            "#": {"h": 3.2, "kind": "prefab"},
            "T": {"h": 7, "kind": "silo"},
            "O": {"h": 3.6, "kind": "dome"},
            "C": {"h": 2.6, "kind": "container"},
            "c": {"h": 1.0, "kind": "crate"},
            "s": {"h": 0.9, "kind": "solar"},
            "=": {"h": 1.0, "kind": "barrier"}
        },
        "points": [
            {"id": "A", "x": 48, "z": 13, "r": 5},
            {"id": "B", "x": 48, "z": 40, "r": 6},
            {"id": "C", "x": 48, "z": 67, "r": 5}
        ]
    }
    with open(os.path.join(ROOT, 'fps', 'rules', 'maps', 'colony.json'), 'w') as fh:
        fh.write('{\n')
        fh.write(f'  "nameKey": {json.dumps(data["nameKey"])},\n  "tile": 2,\n  "grid": [\n')
        fh.write(',\n'.join('    ' + json.dumps(r) for r in rows))
        fh.write('\n  ],\n')
        fh.write(f'  "legend": {json.dumps(data["legend"])},\n')
        fh.write(f'  "points": {json.dumps(data["points"])}\n}}\n')
    print(f'colony: {len(rows[0])} x {h} tiles')


if __name__ == '__main__':
    main()
