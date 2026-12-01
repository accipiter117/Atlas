"""Writes rules/killzone-war: Killzone: Extrasolar War (docs/KILLZONE.md, phase K2).

Eight worlds on placeholder maps (drawn here from a fixed seed, so the output never
changes unless this script does), the eleven lanes between them, the ships, the starting
fleets and the Balanced war scenario. Real maps and art come in K4 and K7.

Run: python3 tools/gen/killzone-war.py
"""
import json
import os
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
import killzone_war_terrain as kt  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'rules', 'killzone-war')
def hyd(d=None):
    """D5: a base that would start out starving starts with a Hydroponics bay already built."""
    d = dict(d or {})
    d['buildings'] = [*d.get('buildings', []), kwd.HYDROPONICS_START]
    return d


# Theatre rules (docs/KILLZONE.md 3.4).
# K11: a station's vehicles keep to its hangar decks (every other deck is terrain with
# noVehicles), so the station itself no longer bars them.
STATION = {'objective': 'reactor'}
HELGHAST_CIVS = ['helghast', 'stahl', 'helghast_navy']
THEATRE = {
    # K11: blizzards over the polar ice some turns: shorter sight, a move less, frostbite.
    'vekta': {'homeDefence': {'side': 0, 'amount': 2}, 'blizzard': {'every': 4, 'offset': 2, 'terrain': kt.POLAR, 'sight': -1, 'moves': -1, 'damage': 5}},
    'helghan': {**({'homeDefence': {'side': 1, 'amount': HELGHAN_DEFENCE}} if HELGHAN_DEFENCE else {}), 'storm': {'every': 4, 'offset': 1, 'sight': -1, 'blocksOrbit': True},
                'toxic': {'damage': 5, 'terrain': kt.TOXIC, 'immune': ['helghast']},
                'blizzard': {'every': 3, 'offset': 0, 'terrain': kt.POLAR, 'sight': -1, 'moves': -1, 'damage': 5}},
    'halcyon': {'lowGravity': {'moves': 1, 'tag': 'jump'}},
    # K11: Morrow's thin air: -2 in a fight and 10 less healing for anyone not raised on Helghan.
    'morrow': {'lowGravity': {'moves': 1, 'tag': 'jump'}, 'thinAir': {'strength': -2, 'heal': 10, 'immune': HELGHAST_CIVS}},
    'bastion': STATION, 'ardent': {**STATION, **({'homeDefence': {'side': 1, 'amount': ARDENT_DEFENCE}} if ARDENT_DEFENCE else {})}, 'midway': STATION,
}

# K11: the war's new sites. Worth holding, never needed to take the world (key: false).
NEW_SITES = [
    ('oil_rig', 'Oil rig', 'An offshore rig pumping fuel and credits; out at sea, it is taken from orbit.', 'site.refinery', [{'effect': 'yieldBonus', 'yield': 'gold', 'amount': 2}, {'effect': 'yieldBonus', 'yield': 'production', 'amount': 1}]),
    ('arms_works', 'Arms works', 'Stahl Arms\' proving grounds and factories: industry for whoever holds them.', 'site.power_plant', [{'effect': 'yieldBonus', 'yield': 'production', 'amount': 2}]),
    ('industrial_refinery', 'Refinery', 'A petrusite refinery: credits and industry for whoever holds it.', 'site.refinery', [{'effect': 'yieldBonus', 'yield': 'gold', 'amount': 2}, {'effect': 'yieldBonus', 'yield': 'production', 'amount': 1}]),
]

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


PLANETS = os.path.join(os.path.dirname(__file__), '..', '..', 'maps', 'planets')


class World:
    """K11: a world's map from the generator (maps/planets/<id>.json, built by
    tools/gen/earth-map.mjs from its recipe and Matthew's editor overrides), as a grid of cells
    to place bases, armies, worked mines and sites on, then packed back into a preset."""

    def __init__(self, pid):
        with open(os.path.join(PLANETS, f'{pid}.json')) as f:
            src = json.load(f)
        self.name, self.text, self.src = src['name'], src['text'], src['preset']
        self.cells = [[dict(self.src['legend'][ch]) for ch in row] for row in self.src['rows']]
        self.h, self.w = len(self.cells), len(self.cells[0])
        self.markers = self.src['source'].get('markers', [])

    def copy(self):
        other = object.__new__(World)
        other.__dict__.update(self.__dict__)
        other.cells = [[dict(c) for c in row] for row in self.cells]
        return other

    def terr(self, c, r):
        return kt.BY_ID.get(self.cells[r][c]['terrain'])

    def standable(self, c, r):
        t = self.terr(c, r)
        return t is not None and not t.get('water') and not t.get('impassable') and not t.get('noCity') and self.cells[r][c]['terrain'] not in ('mountain',)

    def nearest(self, c, r, used=(), ok=None):
        ok = ok or self.standable
        for d in range(0, 30):
            for rr in range(max(0, r - d), min(self.h, r + d + 1)):
                for cc in range(max(0, c - d), min(self.w, c + d + 1)):
                    if (cc, rr) not in used and ok(cc, rr):
                        return cc, rr
        raise ValueError('no room')

    def neighbours(self, c, r):
        odd = r & 1
        dirs = [(1, 0), (-1, 0), (0 if not odd else 1, -1), (-1 if not odd else 0, -1), (0 if not odd else 1, 1), (-1 if not odd else 0, 1)]
        return [(c + dc, r + dr) for (dc, dr) in dirs if 0 <= c + dc < self.w and 0 <= r + dr < self.h]

    def marker(self, kind):
        return [m for m in self.markers if m['kind'] == kind]

    def find(self, terrain):
        return [(c, r) for r in range(self.h) for c in range(self.w) if self.cells[r][c]['terrain'] == terrain]

    def pack(self):
        legend, keys, rows = {}, {}, []
        pool = [chr(x) for x in range(33, 127) if chr(x) not in '"\\'] + [chr(x) for x in range(0xc0, 0x250)]
        for row in self.cells:
            out = ''
            for cell in row:
                k = json.dumps(cell, sort_keys=True)
                if k not in keys:
                    keys[k] = pool[len(keys)]
                    legend[keys[k]] = cell
                out += keys[k]
            rows.append(out)
        return legend, rows


def develop(world, c, r, farm_terrain, extract=None):
    """K9 on K11's maps: a home base's own hexes: a worked mine on an ore seam, two worked farms
    (on ground that can be farmed), a salvage field and an ore seam to develop, and, when given,
    a worked extractor (petrusite on Helghan, fuel on Vekta)."""
    spots = [p for p in world.neighbours(c, r) if world.standable(*p)]
    jobs = [('ore', 'mine' if DEVELOPED else None), ('farm', None), ('farm', None), ('salvage', None)]
    if extract:
        jobs.insert(0, (extract, 'extractor' if DEVELOPED else None))
    for (cc, rr), (what, imp) in zip(spots, jobs):
        cell = world.cells[rr][cc]
        cell.pop('feature', None)
        if what == 'farm':
            if not DEVELOPED:
                continue
            if cell['terrain'] not in kt.FARMABLE:
                cell['terrain'] = farm_terrain
            cell['improvement'] = 'farm'
            cell.pop('resource', None)
        else:
            cell['resource'] = what
            if imp:
                cell['improvement'] = imp
            else:
                cell.pop('improvement', None)


def bases(world, specs, side):
    """Bases from the editor's city markers, matched by owner: [(civ, extra)] -> preset cities."""
    out, used = [], set()
    for civ, extra in specs:
        m = next(x for x in world.marker('city') if x.get('owner') == civ)
        c, r = world.nearest(m['col'], m['row'], used)
        used.add((c, r))
        # Names come from each faction's own list (Pyrrhus, Stahl Foundry, Orlock Yards); the
        # marker's name is the editor's label.
        out.append({'side': side, 'col': c, 'row': r, 'civ': civ, **extra})
    return out


def troops(world, cities, wanted, side, taken=None):
    """Armies beside their bases: wanted = [(civ, type)] placed on the nearest free ground."""
    used = set(taken or ()) | {(c['col'], c['row']) for c in cities}
    out = []
    for civ, typ in wanted:
        base = next((c for c in cities if c['civ'] == civ), cities[0] if cities else None)
        c0, r0 = (base['col'], base['row']) if base else (world.w // 2, world.h // 2)
        c, r = world.nearest(c0, r0, used)
        used.add((c, r))
        out.append({'side': side, 'col': c, 'row': r, 'type': typ, 'civ': civ})
    return out


def sites_of(world):
    return [{'site': m['site'], 'col': m['col'], 'row': m['row']} for m in world.marker('site')]


def reactor(world):
    (c, r), = world.find('reactor_core')
    return [{'site': 'reactor', 'col': c, 'row': r}]


NAMES = {}


def preset(pid, world, start, cities, units, sites=(), front=None):
    legend, rows = world.pack()
    e = {'id': pid, 'nameKey': f'mapPreset.{pid}.name', 'descriptionKey': f'mapPreset.{pid}.text', 'legend': legend, 'rows': rows,
         'front': front if front is not None else len(rows[0]) // 2, 'start': start, 'cities': cities, 'units': units, 'sites': list(sites)}
    reg = world.src.get('regions')
    if reg and reg['ids']:
        e['regions'] = reg
        for rid, name in world.src['source']['regionNames'].items():
            NAMES[f'region.{rid}.name'] = name
    NAMES[f'mapPreset.{pid}.name'] = world.name
    NAMES[f'mapPreset.{pid}.text'] = world.text
    return e


def main():
    presets = []
    # Vekta: polar shelves, northern highlands and forests, farmland round Vekta City, a jungle
    # belt on the equator: the ISA home world.
    v = World('kw_vekta')
    for civ, extract in [('isa', 'fuel'), ('home_guard', None), ('isa_fleet', 'fuel')]:
        m = next(x for x in v.marker('city') if x['owner'] == civ)
        develop(v, m['col'], m['row'], 'farmland', extract)
    vc = bases(v, [('isa', {'pop': CAP_POP, **dev('war_exchange')}), ('home_guard', {'pop': BASE_POP, **dev('fuel_depot')}), ('isa_fleet', {'pop': BASE_POP, **dev('war_exchange')})], 0)
    vu = troops(v, vc, [('isa', 'rifle_squad'), ('home_guard', 'home_guard_militia'), ('isa_fleet', 'rifle_squad'), ('isa', 'combat_engineers'), ('home_guard', 'rifle_squad'), ('isa_fleet', 'recon_team')], 0)
    presets.append(preset('kw_vekta', v, 'side0', vc, vu))
    # Helghan: ice caps and iceberg seas, Pyrrhus in the ash plains, the Kaznan jungle on the
    # equator, Stahl Arms in the south-west, the Navy on Providence Bay, oil rigs offshore.
    hg = World('kw_helghan')
    for civ in ('helghast', 'stahl', 'helghast_navy'):
        m = next(x for x in hg.marker('city') if x['owner'] == civ)
        develop(hg, m['col'], m['row'], 'ash_plains', 'petrusite')
    hc = bases(hg, [('helghast', {'pop': CAP_POP, **hyd(dev('war_exchange'))}), ('stahl', {'pop': BASE_POP, **hyd(dev('petrusite_refinery'))}), ('helghast_navy', {'pop': BASE_POP, **hyd(dev('war_exchange'))})], 1)
    hu = troops(hg, hc, [('helghast', 'assault_trooper'), ('stahl', 'assault_trooper'), ('helghast_navy', 'assault_trooper'), ('helghast', 'pioneer_squad'), ('stahl', 'pioneer_squad'), ('helghast_navy', 'scout_sniper')], 1)
    presets.append(preset('kw_helghan', hg, 'side1', hc, hu, sites_of(hg)))
    # The moons: Halcyon's ISA mines and Morrow's penal camps.
    hal = World('kw_halcyon')
    # K11: a moon base melts ice for its rations: ice fields worked round it.
    m = hal.marker('city')[0]
    develop(hal, m['col'], m['row'], 'ice_field')
    halc = bases(hal, [('home_guard', {'pop': MOON_POP, **hyd()})], 0)
    presets.append(preset('kw_halcyon', hal, 'side0', halc, troops(hal, halc, [('home_guard', 'rifle_squad')], 0)))
    mor = World('kw_morrow')
    m = mor.marker('city')[0]
    develop(mor, m['col'], m['row'], 'ice_field')
    morc = bases(mor, [('helghast', {'pop': MOON_POP, **hyd()})], 1)
    presets.append(preset('kw_morrow', mor, 'side1', morc, troops(mor, morc, [('helghast', 'assault_trooper')], 1)))
    # K4b scenarios: other starting ownership for some worlds.
    vi = v.copy()
    vic = bases(vi, [('isa', {'pop': 4}), ('home_guard', {'pop': 3}), ('isa_fleet', {'pop': 3})], 0)
    viu = troops(vi, vic, [('isa', 'rifle_squad'), ('home_guard', 'home_guard_militia'), ('isa_fleet', 'rifle_squad'), ('isa', 'combat_engineers'), ('home_guard', 'rifle_squad')], 0)
    (lm,) = vi.marker('landing')
    land = [(c['col'], c['row']) for c in vic] + [(u['col'], u['row']) for u in viu]
    helg = []
    for civ, typ in [('helghast_navy', 'assault_trooper'), ('helghast_navy', 'assault_trooper'), ('helghast', 'helghast_heavy'), ('helghast', 'assault_trooper')]:
        c, r = vi.nearest(lm['col'], lm['row'], set(land))
        land.append((c, r))
        helg.append({'side': 1, 'col': c, 'row': r, 'type': typ, 'civ': civ})
    # The landing is east of every ISA base: the front starts between them.
    front = max(c['col'] for c in vic) + 4
    presets.append(preset('kw_vekta_invaded', vi, 'front', vic, viu + helg, front=front))
    hal_h = hal.copy()
    hhc = bases(hal_h, [('home_guard', {'pop': MOON_POP, **hyd()})], 1)
    for c in hhc:
        c['civ'] = 'helghast_navy'
    presets.append(preset('kw_halcyon_held', hal_h, 'side1', hhc, troops(hal_h, hhc, [('helghast_navy', 'assault_trooper')], 1)))
    # The stations: rooms round a reactor core, a hangar for vehicles.
    bas = World('kw_bastion')
    basc = bases(bas, [('isa_fleet', {'pop': 1})], 0)
    presets.append(preset('kw_bastion', bas, 'side0', basc, troops(bas, basc, [('isa_fleet', 'rifle_squad')], 0), reactor(bas)))
    ard = World('kw_ardent')
    ardc = bases(ard, [('helghast_navy', {'pop': 1})], 1)
    presets.append(preset('kw_ardent', ard, 'side1', ardc, troops(ard, ardc, [('helghast_navy', 'assault_trooper')], 1), reactor(ard)))
    mid = World('kw_midway')
    presets.append(preset('kw_midway', mid, 'neutral', [], [], reactor(mid)))
    mid_i = mid.copy()
    (rc, rr), = mid_i.find('reactor_core')
    c, r = mid_i.nearest(rc - 2, rr)
    presets.append(preset('kw_midway_isa', mid_i, 'side0', [], [{'side': 0, 'col': c, 'row': r, 'type': 'rifle_squad', 'civ': 'isa_fleet'}], reactor(mid_i)))
    mor_i = mor.copy()
    mic = bases(mor_i, [('helghast', {'pop': MOON_POP, **hyd()})], 0)
    for c in mic:
        c['civ'] = 'isa'
    presets.append(preset('kw_morrow_isa', mor_i, 'side0', mic, troops(mor_i, mic, [('isa', 'rifle_squad')], 0)))
    # Kerberos: neutral rocks with a refinery to claim.
    ker = World('kw_kerberos')
    presets.append(preset('kw_kerberos', ker, 'neutral', [], [], sites_of(ker)))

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
        # K11: every world has ground of its own now (killzone_war_terrain.py), so no tint.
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
             'validTerrain': kt.BUILDABLE, 'validFeatures': FEATURES, 'war': war}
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
    # K11: farms go on the war's own food-giving ground.
    improvement_entries.insert(1, {'op': 'change', 'id': 'farm', 'add': {'validTerrain': kt.FARMABLE}})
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
        names[f"mapPreset.{p['id']}.name"] = names[f'world.{wid}.name']
    names.update({k: v for k, v in NAMES.items() if not k.startswith('mapPreset.')})
    # K11: the war's own ground, and the world texts that describe it (the briefing and Reference).
    terrain_entries = kt.entries(names)
    names.update(kt.WORLD_TEXT)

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
    # K11: the petrusite warhead (docs/KILLZONE.md 5.4): a late Helghast project. Once built, a
    # cruiser holding orbit launches it at a hex; that hex's whole region becomes irradiated
    # wasteland, everyone there is struck hard, bases lose half their people, and the Helghast
    # lose 20 war support and every faction's good opinion. Balance on paper: it costs more than
    # a dreadnought (900 against 700), comes at the end of the tree, can be used once, never on
    # the Helghast's own home world, and the support it costs is a third of a typical lead.
    k4files['wonders.json'][1].append({'id': 'petrusite_warhead', 'nameKey': 'wonder.petrusite_warhead.name', 'descriptionKey': 'wonder.petrusite_warhead.text', 'era': 'medieval', 'cost': 900, 'upkeep': 0,
                                       'icon': 'wonder.arc_cannon_array', 'project': True, 'requires': {'tech': 'arc_weaponry', 'side': 1}, 'builtAt': ['homeworld'],
                                       'warhead': {'terrain': 'irradiated_wasteland', 'strength': 70, 'support': 20}})
    names['wonder.petrusite_warhead.name'] = 'Petrusite warhead'
    names['wonder.petrusite_warhead.text'] = ('One use. A cruiser holding a world\'s orbit drops it on a hex: that whole region becomes irradiated wasteland '
                                              '(10 damage a turn to anyone standing there), every unit in it is struck hard and every base loses half its people. '
                                              'Your side loses 20 war support and every other faction thinks far less of you. Never on your own home world.')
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
    site_entries = [{'id': 'reactor', 'nameKey': 'site.reactor.name', 'descriptionKey': 'site.reactor.text', 'icon': 'site.power_plant', 'effects': [{'effect': 'yieldBonus', 'yield': 'production', 'amount': 1}]}]
    for (sid, sname, stext, icon, fx) in NEW_SITES:
        site_entries.append({'id': sid, 'nameKey': f'site.{sid}.name', 'descriptionKey': f'site.{sid}.text', 'icon': icon, 'key': False, 'effects': fx})
        names[f'site.{sid}.name'] = sname
        names[f'site.{sid}.text'] = stext
    write('sites.json', 'sites', site_entries)
    write('terrain.json', 'terrain', terrain_entries)
    # K11: farms on the war's food-giving ground; and what everyone thinks of a warhead.
    write('diplomacy.json', 'diplomacy', [{'id': 'usedWarhead', 'amount': -20, 'reasonKey': 'opinion.usedWarhead', 'decays': True}])
    names['opinion.usedWarhead'] = 'Detonated a petrusite warhead'
    names['ai.reason.warhead'] = 'A petrusite warhead on the region where the enemy is thickest.'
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
            'bastion': '#8fa3b8', 'ardent': '#b0653a', 'midway': '#a8a49a', 'kerberos': '#8a7a62', 'space': '#0b0e17', 'lane': '#5a6478'},
            # K11: the war's own ground, in the Killzone palettes.
            'terrain': kt.COLOURS},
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
                  'core/tuning.json', 'core/text/en-GB.json', 'core/skin.json', 'tuning.json', 'terrain.json', 'diplomacy.json', 'sites.json', 'techs.json', 'civics.json', 'governments.json', 'policies.json', 'improvements.json', 'resources.json',
                  'districts.json', 'buildings.json', 'wonders.json', 'unitClasses.json', 'units.json', 'beliefs.json', 'victories.json', 'ai/weights.json', 'factions.json', 'leaders.json', 'cityNames.json',
                  'mapPresets.json', 'worlds.json', 'lanes.json', 'scenarios.json', 'text/en-GB.json', 'skin/skin.json'],
        'credits': 'Original Atlas content, MIT licence. Fan work: setting names belong to their owners; no text, art or code is taken from the games.',
    }
    with open(os.path.join(ROOT, 'mod.json'), 'w') as f:
        f.write(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
