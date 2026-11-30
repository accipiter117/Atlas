"""Writes rules/killzone-war: Killzone: Extrasolar War (docs/KILLZONE.md, phase K2).

Eight worlds on placeholder maps (drawn here from a fixed seed, so the output never
changes unless this script does), the eleven lanes between them, the ships, the starting
fleets and the Balanced war scenario. Real maps and art come in K4 and K7.

Run: python3 tools/gen/killzone-war.py
"""
import json
import os
import random
import sys

# Balance switches for the base-taking work (each measured over 100 games, docs/AI_TUNING.md).
TRANSPORT_CAPACITY = int(os.environ.get('KW_TRANSPORT_CAPACITY', '2'))
ALL_TRANSPORTS = os.environ.get('KW_ALL_TRANSPORTS', '1') == '1'
SIEGE_ATTRITION = int(os.environ.get('KW_SIEGE_ATTRITION', '25'))
HOLD_BASES = int(os.environ.get('KW_HOLD_BASES', '6'))
BASE_LOST = int(os.environ.get('KW_BASE_LOST', '0'))
# Where both sides' war support starts (base tuning warSupport.start is 60).
SUPPORT_START = int(os.environ.get('KW_SUPPORT_START', '60'))
# Ardent Platform's garrison fights harder for the Helghast (theatre homeDefence; 0 is off).
ARDENT_DEFENCE = int(os.environ.get('KW_ARDENT_DEFENCE', '0'))
# Helghan's defenders fight harder for the Helghast, as Vekta's do for the ISA (0 is off).
HELGHAN_DEFENCE = int(os.environ.get('KW_HELGHAN_DEFENCE', '0'))
# K9: developed home worlds (bigger bases, starting buildings, worked mines and extractors); 0 is
# the old start. The moons' bases also grow by one.
DEVELOPED = int(os.environ.get('KW_DEVELOPED', '1'))
CAP_POP = 6 if DEVELOPED else 4
BASE_POP = 4 if DEVELOPED else 3
MOON_POP = 3 if DEVELOPED else 2


def around(rows, c, r):
    """K9: a home base's own hexes (left, right, above, below are always its neighbours): a worked
    mine and two worked farms when developed, a salvage field beside it and an ore seam two hexes out."""
    for (dc, dr, ch) in [(-1, 0, 'M' if DEVELOPED else 'O'), (1, 0, 'H' if DEVELOPED else ','), (0, -1, 'H' if DEVELOPED else ','), (0, 1, 'S'), (-2, 0, 'O')]:
        cc, rr = c + dc, r + dr
        # Never over petrusite or fuel already placed there.
        if 0 <= rr < len(rows) and 0 <= cc < len(rows[0]) and land_at(rows, cc, rr) and rows[rr][cc] not in 'PUEX':
            row = list(rows[rr])
            row[cc] = ch
            rows[rr] = ''.join(row)


def dev(*buildings):
    """A home-world base's starting buildings: barracks and its own industry (none undeveloped)."""
    return {'buildings': ['barracks', 'war_exchange', *[b for b in buildings if b != 'war_exchange']]} if DEVELOPED else {}
# War weariness: support lost a round per base a side is behind (0 is off).
WEARINESS = int(os.environ.get('KW_WEARINESS', '3'))
WEARINESS_MAX = int(os.environ.get('KW_WEARINESS_MAX', '6'))
# War support a side loses when the enemy lands on its home world (base tuning is 10).
HOME_LANDING = int(os.environ.get('KW_HOME_LANDING', '10'))


sys.path.insert(0, os.path.dirname(__file__))
import killzone_war_k4 as k4mod  # noqa: E402
import killzone_war_districts as kwd  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'rules', 'killzone-war')
LEGEND = {
    '.': {'terrain': 'grassland'}, ',': {'terrain': 'plains'}, ':': {'terrain': 'desert'}, ';': {'terrain': 'tundra'},
    'h': {'terrain': 'plains', 'hills': True}, 'g': {'terrain': 'grassland', 'hills': True}, 'd': {'terrain': 'desert', 'hills': True},
    't': {'terrain': 'tundra', 'hills': True}, 'f': {'terrain': 'grassland', 'feature': 'forest'}, 'F': {'terrain': 'plains', 'feature': 'forest'},
    'm': {'terrain': 'plains', 'feature': 'marsh'}, '^': {'terrain': 'mountain'}, '~': {'terrain': 'coast'}, 'o': {'terrain': 'ocean'}, 'l': {'terrain': 'lake'},
    'P': {'terrain': 'desert', 'resource': 'petrusite'}, 'U': {'terrain': 'plains', 'resource': 'fuel'},
    # K9: income. Ore seams and salvage fields; capitals = the same already worked (a colony's
    # mines, extractors and yards at the start of the war).
    'O': {'terrain': 'plains', 'resource': 'ore'}, 'S': {'terrain': 'plains', 'resource': 'salvage'},
    'M': {'terrain': 'plains', 'resource': 'ore', 'improvement': 'mine'}, 'Y': {'terrain': 'plains', 'resource': 'salvage', 'improvement': 'salvage_yard'},
    'E': {'terrain': 'desert', 'resource': 'petrusite', 'improvement': 'extractor'}, 'H': {'terrain': 'grassland', 'improvement': 'farm'}, 'X': {'terrain': 'plains', 'resource': 'fuel', 'improvement': 'extractor'},
}


def put(rows, c, r, ch):
    """Set one map letter (resources next to a base, so its borders take them in)."""
    cc, rr = nearest_land(rows, c, r)
    row = list(rows[rr])
    row[cc] = ch
    rows[rr] = ''.join(row)


def blob(w, h, rng, land, sea='o', edge='~', fill=0.62, scatter=()):
    """A landmass: an ellipse with a ragged edge, coast around it, ocean beyond; scatter = [(char, share)]."""
    rows = []
    cx, cy = (w - 1) / 2, (h - 1) / 2
    for r in range(h):
        row = ''
        for c in range(w):
            dx, dy = (c - cx) / (w / 2), (r - cy) / (h / 2)
            d = (dx * dx + dy * dy) ** 0.5 + rng.uniform(-0.08, 0.08)
            if d < fill + 0.18:
                ch = land
                for k, share in scatter:
                    if rng.random() < share:
                        ch = k
                        break
            elif d < fill + 0.3:
                ch = edge
            else:
                ch = sea
            row += ch
        rows.append(row)
    return rows


def decks(w, h, rng):
    """A station: decks of plains with bulkheads (mountains) and a few openings."""
    rows = []
    for r in range(h):
        row = ''
        for c in range(w):
            wall = r in (0, h - 1) or c in (0, w - 1) or (c % 5 == 0 and r % 4 != 2 and rng.random() < 0.8)
            row += '^' if wall else ','
        rows.append(row)
    return rows


def rocks(w, h, rng):
    """An asteroid colony: rocks of desert and hills in the void, linked here and there."""
    rows = [['o'] * w for _ in range(h)]
    centres = [(3, 3), (9, 2), (14, 4), (4, 8), (10, 8), (15, 9)]
    for (cc, rr) in centres:
        for r in range(h):
            for c in range(w):
                if abs(c - cc) + abs(r - rr) <= 2 + rng.randint(0, 1):
                    rows[r][c] = rng.choice(':::d')
    for r in range(h):
        if rng.random() < 0.5:
            for c in range(w):
                if rows[r][c] == 'o' and 0 < c < w - 1 and rows[r][c - 1] != 'o':
                    rows[r][c] = '~'
    return [''.join(x) for x in rows]


def land_at(rows, c, r):
    return rows[r][c] not in 'o~l^'


def nearest_land(rows, c, r):
    for d in range(0, 20):
        for rr in range(max(0, r - d), min(len(rows), r + d + 1)):
            for cc in range(max(0, c - d), min(len(rows[0]), c + d + 1)):
                if land_at(rows, cc, rr):
                    return cc, rr
    raise ValueError('no land')


def hyd(d=None):
    """D5: a base that would start out starving starts with a Hydroponics bay already built."""
    d = dict(d or {})
    d['buildings'] = [*d.get('buildings', []), kwd.HYDROPONICS_START]
    return d


def place(rows, spots, side, extra=None):
    out = []
    used = set()
    for (c, r, *rest) in spots:
        cc, rr = nearest_land(rows, c, r)
        while (cc, rr) in used:
            cc, rr = nearest_land(rows, cc + 1, rr)
        used.add((cc, rr))
        e = {'side': side, 'col': cc, 'row': rr}
        if rest:
            e.update(rest[0])
        if extra:
            e.update(extra)
        out.append(e)
    return out


def preset(pid, rows, start, cities, units, sites=()):
    return {'id': pid, 'nameKey': f'mapPreset.{pid}.name', 'descriptionKey': f'mapPreset.{pid}.text', 'legend': LEGEND, 'rows': rows,
            'front': len(rows[0]) // 2, 'start': start, 'cities': cities, 'units': units, 'sites': list(sites)}


# Theatre rules (docs/KILLZONE.md 3.4).
STATION = {'noVehicles': True, 'objective': 'reactor'}
THEATRE = {
    'vekta': {'homeDefence': {'side': 0, 'amount': 2}},
    'helghan': {**({'homeDefence': {'side': 1, 'amount': HELGHAN_DEFENCE}} if HELGHAN_DEFENCE else {}), 'storm': {'every': 4, 'offset': 1, 'sight': -1, 'blocksOrbit': True}, 'toxic': {'damage': 5, 'terrain': ['desert'], 'immune': ['helghast']}},
    'halcyon': {'lowGravity': {'moves': 1, 'tag': 'jump'}},
    'morrow': {'lowGravity': {'moves': 1, 'tag': 'jump'}},
    'bastion': STATION, 'ardent': {**STATION, **({'homeDefence': {'side': 1, 'amount': ARDENT_DEFENCE}} if ARDENT_DEFENCE else {})}, 'midway': STATION,
}

# War infrastructure (docs/KILLZONE.md 3.2): engineers build these wherever their side holds the ground.
FEATURES = ['forest', 'jungle', 'marsh', 'floodplain', 'oasis']
WORKS = [
    ('trench', 2, 4, {'zoc': True}, 'Trench line', '+4 defence, and a zone of control even when empty: the enemy stops when it comes next to it.'),
    ('wire', 1, 0, {'stopsEntry': True}, 'Sandbags and razor wire', 'An enemy that walks in loses the rest of its moves.'),
    ('mg_nest', 2, 2, {'freeShot': 15}, 'Machine gun nest', '+2 defence, and a free shot at the first enemy that stops beside it each turn.'),
    ('bunker', 4, 8, {'strikeArmour': 50}, 'Bunker', '+8 defence; the garrison takes half damage from orbital strikes and artillery.'),
    ('artillery_battery', 3, 0, {'bombard': {'strength': 45, 'range': 3, 'crew': True}}, 'Artillery battery', 'With one of your units standing in it, shells the nearest enemy within 3 hexes each turn.'),
    ('anti_air_battery', 3, 0, {'antiAir': 2}, 'Anti-air battery', 'No enemy drop zone or orbital strike within 2 hexes.'),
    ('arc_tower', 3, 0, {'arcDamage': 15, 'faction': 'helghast'}, 'Arc tower', 'Helghast only, and needs petrusite: arcs hit every enemy beside it each turn.'),
    ('minefield', 1, 0, {'hidden': True, 'mineDamage': 35}, 'Minefield', 'Hidden from the enemy; the first of them to walk in sets it off.'),
    ('landing_bay', 4, 0, {'landingBay': True, 'supply': 2}, 'Landing bay', 'Army groups land here from orbit without dropships; supplies 2 hexes.'),
    ('supply_depot', 3, 0, {'supply': 3}, 'Supply depot', 'Supplies every hex your side holds within 3.'),
    ('command_post', 4, 0, {'supply': 3, 'deploy': True}, 'Forward command post', 'Supplies every hex your side holds within 3, and units your bases buy can be sent straight here.'),
    ('field_hospital', 2, 0, {'heal': 20}, 'Field hospital', 'Your units here heal 20 more each turn.'),
    ('comms_relay', 2, 0, {'reveal': 2, 'sight': 4}, 'Comms relay', 'Your side sees 4 hexes round it, and enemy minefields within 2.'),
]


def main():
    rng = random.Random(1201)
    presets = []
    # Vekta: temperate fields and forests, ISA home.
    v = blob(36, 24, rng, '.', scatter=[('f', 0.16), (',', 0.18), ('g', 0.08), ('l', 0.02)])
    put(v, 11, 10, 'X' if DEVELOPED else 'U')
    put(v, 21, 15, 'X' if DEVELOPED else 'U')
    # K9: income round every base: a worked mine, an ore seam and a salvage field to develop.
    for (c, r) in [(12, 11), (22, 7), (20, 16)]:
        around(v, c, r)
    for (c, r, ch) in [(17, 11, 'S'), (26, 12, 'O')]:
        put(v, c, r, ch)
    presets.append(preset('kw_vekta', v, 'side0',
                          place(v, [(12, 11, {'pop': CAP_POP, 'civ': 'isa', **dev('war_exchange')}), (22, 7, {'pop': BASE_POP, 'civ': 'home_guard', **dev('fuel_depot')}), (20, 16, {'pop': BASE_POP, 'civ': 'isa_fleet', **dev('war_exchange')})], 0),
                          place(v, [(13, 11, {'type': 'rifle_squad', 'civ': 'isa'}), (21, 7, {'type': 'home_guard_militia', 'civ': 'home_guard'}), (19, 16, {'type': 'rifle_squad', 'civ': 'isa_fleet'}),
                                    (12, 12, {'type': 'combat_engineers', 'civ': 'isa'}), (22, 8, {'type': 'rifle_squad', 'civ': 'home_guard'}), (20, 17, {'type': 'recon_team', 'civ': 'isa_fleet'})], 0)))
    # Helghan: ash plains, dust and storms, Helghast home.
    hgl = blob(36, 24, rng, ':', scatter=[(';', 0.2), ('d', 0.12), ('t', 0.06), ('^', 0.05), (',', 0.1)])
    put(hgl, 24, 11, 'E' if DEVELOPED else 'P')
    put(hgl, 12, 7, 'E' if DEVELOPED else 'P')
    put(hgl, 16, 16, 'E' if DEVELOPED else 'P')
    # K9: Helghan was a colony before the war: its bases start with mines worked, more seams and
    # wreck fields to develop round them.
    for (c, r) in [(23, 12), (13, 7), (15, 17)]:
        around(hgl, c, r)
    for (c, r, ch) in [(19, 11, 'S'), (9, 12, 'O')]:
        put(hgl, c, r, ch)
    presets.append(preset('kw_helghan', hgl, 'side1',
                          place(hgl, [(23, 12, {'pop': CAP_POP, 'civ': 'helghast', **hyd(dev('war_exchange'))}), (13, 7, {'pop': BASE_POP, 'civ': 'stahl', **hyd(dev('petrusite_refinery'))}), (15, 17, {'pop': BASE_POP, 'civ': 'helghast_navy', **hyd(dev('war_exchange'))})], 1),
                          place(hgl, [(22, 12, {'type': 'assault_trooper', 'civ': 'helghast'}), (14, 7, {'type': 'assault_trooper', 'civ': 'stahl'}), (16, 17, {'type': 'assault_trooper', 'civ': 'helghast_navy'}),
                                    (23, 13, {'type': 'pioneer_squad', 'civ': 'helghast'}), (13, 8, {'type': 'pioneer_squad', 'civ': 'stahl'}), (15, 18, {'type': 'scout_sniper', 'civ': 'helghast_navy'})], 1)))
    # Halcyon: a grey moon of craters, ISA mining outposts.
    hal = blob(24, 18, rng, ';', sea='o', edge='o', fill=0.7, scatter=[('t', 0.25), (':', 0.1)])
    put(hal, 11, 9, 'U')
    for (c, r, ch) in [(13, 8, 'O'), (11, 11, 'S'), (17, 6, 'O'), (7, 12, 'S')]:
        put(hal, c, r, ch)
    presets.append(preset('kw_halcyon', hal, 'side0', place(hal, [(12, 9, {'pop': MOON_POP, 'civ': 'home_guard', **hyd()})], 0), place(hal, [(13, 9, {'type': 'rifle_squad', 'civ': 'home_guard'})], 0)))
    # Morrow: penal mines on thin-aired plains, Helghast labour camps.
    mor = blob(24, 18, rng, ',', sea='o', edge='o', fill=0.7, scatter=[('h', 0.2), (':', 0.12), ('^', 0.04)])
    for (c, r, ch) in [(12, 8, 'O'), (10, 10, 'S'), (16, 12, 'O'), (6, 6, 'S')]:
        put(mor, c, r, ch)
    presets.append(preset('kw_morrow', mor, 'side1', place(mor, [(11, 9, {'pop': MOON_POP, 'civ': 'helghast', **hyd()})], 1), place(mor, [(12, 9, {'type': 'assault_trooper', 'civ': 'helghast'})], 1)))
    # Bastion Station and Ardent Platform: decks.
    # K4b scenarios: other starting ownership for some worlds.
    vi = list(v)
    presets.append({**preset('kw_vekta_invaded', vi, 'front',
                             place(vi, [(12, 11, {'pop': 4, 'civ': 'isa'}), (22, 7, {'pop': 3, 'civ': 'home_guard'}), (20, 16, {'pop': 3, 'civ': 'isa_fleet'})], 0),
                             place(vi, [(13, 11, {'type': 'rifle_squad', 'civ': 'isa'}), (21, 7, {'type': 'home_guard_militia', 'civ': 'home_guard'}), (19, 16, {'type': 'rifle_squad', 'civ': 'isa_fleet'}),
                                        (12, 12, {'type': 'combat_engineers', 'civ': 'isa'}), (22, 8, {'type': 'rifle_squad', 'civ': 'home_guard'})], 0)
                             + place(vi, [(30, 9, {'type': 'assault_trooper', 'civ': 'helghast_navy'}), (31, 11, {'type': 'assault_trooper', 'civ': 'helghast_navy'}), (30, 13, {'type': 'helghast_heavy', 'civ': 'helghast'}),
                                          (31, 14, {'type': 'assault_trooper', 'civ': 'helghast'})], 1)), 'front': 26})
    hal_h = list(hal)
    presets.append(preset('kw_halcyon_held', hal_h, 'side1', place(hal_h, [(12, 9, {'pop': MOON_POP, 'civ': 'helghast_navy', **hyd()})], 1), place(hal_h, [(13, 9, {'type': 'assault_trooper', 'civ': 'helghast_navy'})], 1)))

    def reactor(rows, c, r):
        cc, rr = nearest_land(rows, c, r)
        return [{'site': 'reactor', 'col': cc, 'row': rr}]
    bas = decks(16, 12, rng)
    presets.append(preset('kw_bastion', bas, 'side0', place(bas, [(7, 6, {'pop': 1, 'civ': 'isa_fleet'})], 0), place(bas, [(8, 6, {'type': 'rifle_squad', 'civ': 'isa_fleet'})], 0), reactor(bas, 11, 5)))
    ard = decks(16, 12, rng)
    presets.append(preset('kw_ardent', ard, 'side1', place(ard, [(8, 6, {'pop': 1, 'civ': 'helghast_navy'})], 1), place(ard, [(9, 6, {'type': 'assault_trooper', 'civ': 'helghast_navy'})], 1), reactor(ard, 4, 5)))
    # Midway Relay: neutral decks round a reactor. Kerberos Belt: neutral rocks with a refinery to claim.
    mid = decks(14, 10, rng)
    presets.append(preset('kw_midway', mid, 'neutral', [], [], reactor(mid, 7, 5)))
    mid_i = decks(14, 10, random.Random(77))
    presets.append(preset('kw_midway_isa', mid_i, 'side0', [], place(mid_i, [(6, 5, {'type': 'rifle_squad', 'civ': 'isa_fleet'})], 0), reactor(mid_i, 7, 5)))
    mor_i = list(mor)
    presets.append(preset('kw_morrow_isa', mor_i, 'side0', place(mor_i, [(11, 9, {'pop': MOON_POP, 'civ': 'isa', **hyd()})], 0), place(mor_i, [(12, 9, {'type': 'rifle_squad', 'civ': 'isa'})], 0)))
    ker = rocks(18, 12, rng)
    for (c, r) in [(3, 3), (9, 2), (14, 4), (4, 8)]:
        put(ker, c, r, 'P')
    for (c, r, ch) in [(7, 6, 'O'), (12, 9, 'S'), (15, 8, 'O')]:
        put(ker, c, r, ch)
    kc, kr = nearest_land(ker, 10, 8)
    presets.append(preset('kw_kerberos', ker, 'neutral', [], [], [{'site': 'refinery', 'col': kc, 'row': kr}]))

    worlds = [
        ('vekta', 'homeworld', 0, 'kw_vekta', True, [{'side': 0, 'faction': 'isa_fleet', 'ships': ['isa_cruiser', 'isa_destroyer', 'isa_intruder', 'isa_transport']}]),
        ('helghan', 'homeworld', 1, 'kw_helghan', False, [{'side': 1, 'faction': 'helghast_navy', 'ships': ['helghast_cruiser', 'helghast_destroyer', 'helghast_dropship', 'helghast_transport']}]),
        ('halcyon', 'moon', 2, 'kw_halcyon', False, []),
        ('morrow', 'moon', 3, 'kw_morrow', False, []),
        ('bastion', 'station', 4, 'kw_bastion', False, [{'side': 0, 'faction': 'isa_fleet', 'ships': ['isa_destroyer']}]),
        ('ardent', 'station', 5, 'kw_ardent', False, [{'side': 1, 'faction': 'helghast_navy', 'ships': ['helghast_destroyer']}]),
        ('midway', 'station', 6, 'kw_midway', False, []),
        ('kerberos', 'asteroid', 7, 'kw_kerberos', False, []),
    ]
    pos = {'vekta': (9, 50), 'bastion': (28, 26), 'halcyon': (28, 74), 'midway': (50, 22), 'kerberos': (50, 78), 'ardent': (72, 26), 'morrow': (72, 74), 'helghan': (91, 50)}
    world_entries = []
    for wid, kind, order, pre, start, fleets in worlds:
        e = {'id': wid, 'nameKey': f'world.{wid}.name', 'descriptionKey': f'world.{wid}.text', 'kind': kind, 'order': order, 'map': {'preset': pre}, 'pos': {'x': pos[wid][0], 'y': pos[wid][1]}}
        if start:
            e['start'] = True
        # Every faction ships its own army (a transport and a dropship at home), when switched on.
        if ALL_TRANSPORTS and wid == 'vekta':
            fleets = fleets + [{'side': 0, 'faction': c, 'ships': ['isa_transport', 'isa_intruder']} for c in ('isa', 'home_guard')]
        if ALL_TRANSPORTS and wid == 'helghan':
            fleets = fleets + [{'side': 1, 'faction': c, 'ships': ['helghast_transport', 'helghast_dropship']} for c in ('helghast', 'stahl')]
        if fleets:
            e['fleets'] = fleets
        if wid in THEATRE:
            e['theatre'] = THEATRE[wid]
        # K7: each world's own look (Vekta keeps the base greens).
        ART = {'helghan': {'tint': '#7a3b22', 'land': 0.55, 'water': 0.45}, 'halcyon': {'tint': '#a3a5a8', 'land': 0.85, 'water': 0.6},
               'morrow': {'tint': '#8c8780', 'land': 0.85, 'water': 0.6}, 'kerberos': {'tint': '#6e5d4c', 'land': 0.7, 'water': 0.6},
               'bastion': {'tint': '#5f6b78', 'land': 0.8, 'water': 0.7}, 'ardent': {'tint': '#6d5f5a', 'land': 0.8, 'water': 0.7}, 'midway': {'tint': '#626a6f', 'land': 0.8, 'water': 0.7}}
        if wid in ART:
            e['art'] = ART[wid]
        if wid == 'vekta':
            e['homeOf'] = 0
        if wid == 'helghan':
            e['homeOf'] = 1
        world_entries.append(e)
    lanes = [('vekta', 'bastion'), ('vekta', 'halcyon'), ('bastion', 'halcyon'), ('helghan', 'ardent'), ('helghan', 'morrow'), ('ardent', 'morrow'),
             ('bastion', 'midway'), ('ardent', 'midway'), ('halcyon', 'kerberos'), ('morrow', 'kerberos')]
    lane_entries = [{'id': f'{a}_{b}', 'from': a, 'to': b, 'turns': 1} for a, b in lanes]
    lane_entries.append({'id': 'vekta_helghan', 'from': 'vekta', 'to': 'helghan', 'turns': 3, 'heavyOnly': True})

    classes = [
        {'id': 'capital_ship', 'nameKey': 'unitClass.capital_ship.name', 'domain': 'space', 'combat': 'none'},
        {'id': 'escort', 'nameKey': 'unitClass.escort.name', 'domain': 'space', 'combat': 'none'},
        {'id': 'dropship', 'nameKey': 'unitClass.dropship.name', 'domain': 'space', 'combat': 'none'},
        {'id': 'transport', 'nameKey': 'unitClass.transport.name', 'domain': 'space', 'combat': 'none'},
    ]
    ships = []
    for side, prefix, drop in [('isa', 'isa', 'isa_intruder'), ('helghast', 'helghast', 'helghast_dropship')]:
        ships += [
            {'id': f'{prefix}_cruiser', 'cls': 'capital_ship', 'strength': 60, 'cost': 320, 'space': {'capacity': 3, 'bombard': True, 'heavy': True, 'builtAt': ['homeworld', 'station']}},
            {'id': f'{prefix}_destroyer', 'cls': 'escort', 'strength': 30, 'cost': 90, 'space': {'capacity': 0, 'builtAt': ['homeworld', 'station']}},
            {'id': drop, 'cls': 'dropship', 'strength': 0, 'cost': 120, 'space': {'capacity': 1, 'lands': True, 'builtAt': ['homeworld', 'station']}},
            {'id': f'{prefix}_transport', 'cls': 'transport', 'strength': 0, 'cost': 100, 'space': {'capacity': TRANSPORT_CAPACITY, 'builtAt': ['homeworld', 'station']}},
        ]
        for s in ships[-4:]:
            s['faction'] = side
    improvement_entries = []
    for wid_, turns, defence, war, name, text in WORKS:
        e = {'id': wid_, 'nameKey': f'improvement.{wid_}.name', 'descriptionKey': f'improvement.{wid_}.text', 'turns': turns, 'charges': 1,
             'validTerrain': ['grassland', 'plains', 'desert', 'tundra', 'snow'], 'validFeatures': FEATURES, 'war': war}
        if defence:
            e['defence'] = defence
        if k4mod.WORK_TECH.get(wid_):
            e['requires'] = {'tech': k4mod.WORK_TECH[wid_]}
        if wid_ == 'arc_tower':
            e['requires'] = {**e.get('requires', {}), 'resource': 'petrusite'}
        improvement_entries.append(e)
    # K4: the extractor works petrusite and fuel (inside a base's borders, so the base can use it).
    improvement_entries.append({'id': 'extractor', 'nameKey': 'improvement.extractor.name', 'descriptionKey': 'improvement.extractor.text', 'turns': 3, 'charges': 1,
                                'needsResource': True, 'yields': {'production': 1}, 'requires': {'tech': 'deep_core_extraction'}})
    # K9: mines on ore and salvage yards on salvage fields: no research needed, inside your borders.
    improvement_entries.append({'id': 'mine', 'nameKey': 'improvement.mine.name', 'descriptionKey': 'improvement.mine.text', 'turns': 3, 'charges': 1, 'needsResource': True, 'yields': {'production': 1}})
    improvement_entries.append({'id': 'salvage_yard', 'nameKey': 'improvement.salvage_yard.name', 'descriptionKey': 'improvement.salvage_yard.text', 'turns': 2, 'charges': 1, 'needsResource': True, 'yields': {'gold': 1}})
    improvement_entries.insert(0, k4mod.wipe(keep=['farm']))
    unit_entries = [{'id': s['id'], 'nameKey': f"unit.{s['id']}.name", 'descriptionKey': f"unit.{s['id']}.text", 'class': s['cls'], 'domain': 'space', 'strength': s['strength'],
                     'moves': 1, 'cost': s['cost'], 'upkeep': 2, 'requires': {'faction': s['faction']}, 'space': s['space'], 'tags': ['ship', 'dropship'] if s['cls'] == 'dropship' else ['ship']} for s in ships]

    names = {
        'world.vekta.name': 'Vekta', 'world.vekta.text': 'The ISA home world: temperate fields, cities and coast.',
        'world.helghan.name': 'Helghan', 'world.helghan.text': 'The Helghast home world: ash plains, storms and refineries.',
        'world.halcyon.name': 'Halcyon', 'world.halcyon.text': 'A low-gravity moon of craters, with ISA mining outposts.',
        'world.morrow.name': 'Morrow', 'world.morrow.text': 'A moon of penal mines and thin air, worked by Helghast labour camps.',
        'world.bastion.name': 'Bastion Station', 'world.bastion.text': 'The ISA orbital dock that builds and repairs ships and guards Vekta.',
        'world.ardent.name': 'Ardent Platform', 'world.ardent.text': 'The Helghast arc defence station guarding Helghan.',
        'world.midway.name': 'Midway Relay', 'world.midway.text': 'A neutral deep-space station: the chokepoint of the war.',
        'world.kerberos.name': 'Kerberos Belt', 'world.kerberos.text': 'A neutral asteroid colony, rich in fuel ore, waiting to be claimed.',
        'scenario.balanced_war.name': 'Balanced war', 'scenario.balanced_war.text': 'Each side holds its home world, a moon and a station; Midway and Kerberos wait in between.',
        'unitClass.capital_ship.name': 'Capital ship', 'unitClass.escort.name': 'Escort', 'unitClass.dropship.name': 'Dropship', 'unitClass.transport.name': 'Transport',
        'unit.isa_cruiser.name': 'ISA cruiser', 'unit.isa_cruiser.text': 'A slow, powerful warship. Carries three army groups and can strike the ground from orbit.',
        'unit.isa_destroyer.name': 'ISA destroyer', 'unit.isa_destroyer.text': 'An escort that fights other ships.',
        'unit.isa_intruder.name': 'Intruder wing', 'unit.isa_intruder.text': 'Dropships that land an army group anywhere enemy anti-air does not cover.',
        'unit.isa_transport.name': 'ISA transport', 'unit.isa_transport.text': 'Carries two army groups between worlds but cannot fight.',
        'unit.helghast_cruiser.name': 'Helghast cruiser', 'unit.helghast_cruiser.text': 'A slow, powerful warship. Carries three army groups and can strike the ground from orbit.',
        'unit.helghast_destroyer.name': 'Helghast destroyer', 'unit.helghast_destroyer.text': 'An escort that fights other ships.',
        'unit.helghast_dropship.name': 'Helghast dropships', 'unit.helghast_dropship.text': 'Dropships that land an army group anywhere enemy anti-air does not cover.',
        'unit.helghast_transport.name': 'Helghast transport', 'unit.helghast_transport.text': 'Carries two army groups between worlds but cannot fight.',
    }
    for p in presets:
        wid = p['id'][3:].split('_')[0]
        names[f"mapPreset.{p['id']}.name"] = names[f'world.{wid}.name'] + ' (placeholder)'
        names[f"mapPreset.{p['id']}.text"] = 'This world\'s map: generated from a fixed seed by tools/gen/killzone-war.py.'
        names[f"mapPreset.{p['id']}.name"] = names[f'world.{wid}.name']

    for wid_, turns, defence, war, name, text in WORKS:
        names[f'improvement.{wid_}.name'] = name
        names[f'improvement.{wid_}.text'] = text
    names['improvement.extractor.name'] = 'Extractor'
    names['improvement.extractor.text'] = 'Works petrusite or fuel inside a base\'s borders, so the base can use it. +2 industry and +1 credits on the hex.'
    names['improvement.mine.name'] = 'Mine'
    names['improvement.mine.text'] = 'Works an ore seam: +2 industry and +1 credits on the hex.'
    names['improvement.salvage_yard.name'] = 'Salvage yard'
    names['improvement.salvage_yard.text'] = 'Strips a salvage field and sells it on: +3 credits on the hex.'
    k4files, k4art = k4mod.k4({}, None, names)
    kwd.patch(k4files)
    k4files['districts.json'] = ('districts', kwd.districts(names))
    k4units = k4files.pop('units.json')[1]
    # Units: clear the ancient ones (keeping the ships), add the ships, then the war's own and the ships' requirements.
    unit_entries = [k4units[0]] + unit_entries + k4units[1:]
    names.update(k4mod.ERA_NAMES)
    names.update(k4mod.YIELD_NAMES)
    names['site.reactor.name'] = 'Reactor'
    names['site.reactor.text'] = 'The heart of a station: whoever holds it holds the station.'
    os.makedirs(os.path.join(ROOT, 'text'), exist_ok=True)

    def write(name, content_type, entries):
        os.makedirs(os.path.dirname(os.path.join(ROOT, name)), exist_ok=True)
        with open(os.path.join(ROOT, name), 'w') as f:
            f.write('{\n  "contentType": "%s",\n  "entries": [\n%s\n  ]\n}\n' % (content_type, ',\n'.join('    ' + json.dumps(e) for e in entries)))

    write('mapPresets.json', 'mapPresets', presets)
    write('worlds.json', 'worlds', world_entries)
    write('lanes.json', 'lanes', lane_entries)
    write('unitClasses.json', 'unitClasses', classes)
    write('units.json', 'units', unit_entries)
    for fname, (ctype, entries) in k4files.items():
        write(fname, ctype, entries)
    write('improvements.json', 'improvements', improvement_entries)
    write('sites.json', 'sites', [{'id': 'reactor', 'nameKey': 'site.reactor.name', 'descriptionKey': 'site.reactor.text', 'icon': 'site.power_plant', 'effects': [{'effect': 'yieldBonus', 'yield': 'production', 'amount': 1}]}])
    with open(os.path.join(ROOT, 'tuning.json'), 'w') as f:
        f.write(json.dumps({'contentType': 'tuning', 'set': {'supply.enabled': True, 'warSupport.enabled': True, 'warSupport.gloryBattle': 5, 'warSupport.gloryCity': 10, 'warSupport.gloryCapital': 25, 'warSupport.gloryWorld': 15, 'warSupport.propagandaPer': 40, 'warSupport.propagandaMax': 1, 'victory.turnLimits': {'online': 80, 'quick': 80, 'standard': 120, 'epic': 200, 'marathon': 200}, 'setup.maxAis': 5, 'space.loadRange': 3, 'space.strikeCity': 40, 'space.landingBattles': True, 'space.orbitSight': True, 'battle.killzone.secondSide': ['helghast', 'stahl', 'helghast_navy'], 'battle.killzone.vehicleTank': True, 'battle.killzone.worldMaps': {'station': 'city'},
        'battle.killzone.works': {'trench': {'fortified': True}, 'bunker': {'fortified': True, 'opBonus': 1}, 'wire': {'fortified': True, 'opBonus': 1}, 'mg_nest': {'opBonus': 1}, 'arc_tower': {'opBonus': 1}, 'minefield': {'opBonus': 1}, 'artillery_battery': {'artillery': True}, 'command_post': {'supportOpBonus': 1}}, 'supply.siteRange': 3, 'supply.attrition': 5, 'supply.surrenderTurns': 5, 'supply.dropRadius': 3, 'warSupport.sharedSight': True, 'amenities.citizensPerAmenity': 4 if DEVELOPED else 2, 'warSupport.armsPetrusiteShare': 50, 'combat.raidDamage': 30, 'supply.siegeAttrition': SIEGE_ATTRITION, 'warSupport.holdBases': HOLD_BASES, 'warSupport.baseLost': BASE_LOST, 'warSupport.start': SUPPORT_START, 'warSupport.weariness': WEARINESS, 'warSupport.wearinessMax': WEARINESS_MAX, 'warSupport.homeLanding': HOME_LANDING,
                                                             'raiders.units': [{'fromTurn': 0, 'unit': 'scout_sniper'}], 'housing': kwd.HOUSING}}, indent=2) + '\n')
    write('scenarios.json', 'scenarios', [
        {'id': 'balanced_war', 'nameKey': 'scenario.balanced_war.name', 'descriptionKey': 'scenario.balanced_war.text', 'default': True, 'presets': {}},
        {'id': 'invasion_of_vekta', 'nameKey': 'scenario.invasion_of_vekta.name', 'descriptionKey': 'scenario.invasion_of_vekta.text', 'presets': {'vekta': 'kw_vekta_invaded', 'halcyon': 'kw_halcyon_held'}},
        {'id': 'road_to_helghan', 'nameKey': 'scenario.road_to_helghan.name', 'descriptionKey': 'scenario.road_to_helghan.text', 'presets': {'midway': 'kw_midway_isa', 'morrow': 'kw_morrow_isa'}},
    ])
    names['scenario.invasion_of_vekta.name'] = 'The invasion of Vekta'
    names['scenario.invasion_of_vekta.text'] = 'The Helghast hold Halcyon and have already landed on Vekta\'s eastern shore.'
    names['scenario.road_to_helghan.name'] = 'The road to Helghan'
    names['scenario.road_to_helghan.text'] = 'The ISA hold Midway Relay and the moon of Morrow: Helghan is next.'
    with open(os.path.join(ROOT, 'text', 'en-GB.json'), 'w') as f:
        f.write(json.dumps({'contentType': 'text', 'strings': names}, indent=2, ensure_ascii=False) + '\n')
    # The star map's planets are drawn in code; these are their colours, by art id, through the skin.
    os.makedirs(os.path.join(ROOT, 'skin'), exist_ok=True)
    with open(os.path.join(ROOT, 'skin', 'skin.json'), 'w') as f:
        f.write(json.dumps({'contentType': 'skin', 'values': {'placeholders': {'world': {
            'vekta': '#4f8a5b', 'helghan': '#9a4a2c', 'halcyon': '#9a9a94', 'morrow': '#7d6a58',
            'bastion': '#8fa3b8', 'ardent': '#b0653a', 'midway': '#a8a49a', 'kerberos': '#8a7a62', 'space': '#0b0e17', 'lane': '#5a6478'}},
            # K4: every unit of every faction wears its side's sprite.
            'art': k4art}}, indent=2) + '\n')
    manifest = {
        'id': 'killzone-war', 'name': 'Killzone: Extrasolar War', 'version': '0.1.0', 'type': 'conversion', 'engine': '>=0.1.0',
        'description': 'The Killzone war across eight worlds: move fleets on a star map, take orbit, land armies and fight a front on every world. Six splinter factions, the war\'s own units, bases, projects, research and doctrines (Killzone Extrasolar War, phases K2 to K4).',
        'dependsOn': ['base-ancient'], 'loadAfter': [], 'incompatibleWith': [], 'options': [],
        # Order matters. First the war's foundation (core/: the ISA and Helghast, their leaders and
        # names, no religions, the front-line and battle settings, the look; once Killzone: The Front,
        # folded in when that mod was retired), then the ancient trees go (cascading what needs them),
        # then the war's own content.
        'files': ['core/factions.json', 'core/leaders.json', 'core/cityNames.json', 'core/sites.json', 'core/religions.json', 'core/victories.json',
                  'core/tuning.json', 'core/text/en-GB.json', 'core/skin.json', 'tuning.json', 'sites.json', 'techs.json', 'civics.json', 'governments.json', 'policies.json', 'improvements.json', 'resources.json',
                  'districts.json', 'buildings.json', 'wonders.json', 'unitClasses.json', 'units.json', 'beliefs.json', 'victories.json', 'ai/weights.json', 'factions.json', 'leaders.json', 'cityNames.json',
                  'mapPresets.json', 'worlds.json', 'lanes.json', 'scenarios.json', 'text/en-GB.json', 'skin/skin.json'],
        'credits': 'Original Atlas content, MIT licence. Fan work: setting names belong to their owners; no text, art or code is taken from the games.',
    }
    with open(os.path.join(ROOT, 'mod.json'), 'w') as f:
        f.write(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
