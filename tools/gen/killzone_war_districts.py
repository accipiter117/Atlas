# Districts D5 (docs/DISTRICTS.md 6.2): the Extrasolar War's nine districts and its six faction
# unique districts, built from the same engine as base-ancient's. Imported by killzone-war.py.
#
# The war replaced every ancient tech, which removed base-ancient's districts with them; these
# take their place with the war's techs. Religion's districts are left out (the war has none).
# Housing comes back (it was off until now): bases on barren worlds rely on a Hydroponics bay.

ADJ_DISTRICT = lambda y: {'yield': y, 'amount': 0.5, 'from': {'anyDistrict': True}}


def adj(y, amount, **frm):
    return {'yield': y, 'amount': amount, 'from': frm}


# id, kind, cost, tech, extra, name, text
DISTRICTS = [
    ('garrison', 'specialty', 54, 'combat_engineering', {'placement': {'notNextToCentre': True}, 'garrisonBonus': 5, 'shoots': True},
     'Garrison', 'A fortified camp. Units in it defend at +5 and it shoots like a base. Holds the barracks, vehicle depot, armoury, field academy and med centre. It can not sit next to the base centre.'),
    ('research_complex', 'specialty', 54, 'encrypted_comms', {'adjacency': [adj('science', 1, improvement='comms_relay'), adj('science', 2, district='power_station'), ADJ_DISTRICT('science')]},
     'Research complex', 'Labs and signals. +1 research per comms relay next to it, +2 next to a Power station, +0.5 per district. Holds the comms centre.'),
    ('industrial_sector', 'specialty', 54, 'deep_core_extraction', {'adjacency': [adj('production', 2, district='power_station'), adj('production', 2, resourceClass='strategic'), adj('production', 1, improvement='mine'), ADJ_DISTRICT('production')]},
     'Industrial sector', 'Foundries and refineries. +2 industry next to a Power station and per petrusite or fuel deposit, +1 per mine, +0.5 per district. Holds the factory, refinery and fuel depot.'),
    ('supply_yard', 'specialty', 54, 'logistics_networks', {'adjacency': [adj('gold', 2, district='landing_pad'), adj('gold', 1, improvement='supply_depot'), adj('gold', 1, improvement='command_post'), ADJ_DISTRICT('gold')]},
     'Supply yard', 'Depots and convoys. +2 credits next to a Landing pad, +1 per supply depot or command post next to it, +0.5 per district. Holds the logistics hub.'),
    ('landing_pad', 'specialty', 54, 'orbital_drop', {'placement': {'flat': True}, 'adjacency': [adj('gold', 2, district='city_centre'), adj('gold', 1, improvement='landing_bay'), adj('gold', 1, improvement='anti_air_battery'), ADJ_DISTRICT('gold')]},
     'Landing pad', 'Flat ground for dropships. +2 credits next to the base centre, +1 per landing bay or anti-air battery next to it, +0.5 per district. Holds the dropship pad.'),
    ('propaganda_ministry', 'specialty', 54, 'propaganda_broadcasts', {'adjacency': [adj('faith', 2, district='command_centre'), adj('faith', 1, district='garrison'), ADJ_DISTRICT('faith')]},
     'Propaganda ministry', 'Studios and loudspeakers. +2 propaganda next to the Command centre, +1 next to a Garrison, +0.5 per district. Holds the propaganda office.'),
    ('command_centre', 'specialty', 30, 'officer_academies', {'boostAdjacent': 1, 'onePerEmpire': True},
     'Command centre', 'The war room, once per faction. Every specialty district next to it gets +1 of its own yield.'),
    ('power_station', 'exempt', 36, 'deep_core_extraction', {'placement': {'nextToCentre': True}},
     'Power station', 'Powers the districts round it (+2 to a Research complex or Industrial sector next to it). Holds the power plant. Does not count towards the limit.'),
    ('hydroponics_bay', 'exempt', 36, 'hydroponics', {'yields': {'food': 3}, 'housing': 2},
     'Hydroponics bay', 'Grow-tanks under glass: +3 rations and +2 housing, so a base on a barren world can feed itself. Does not count towards the limit.'),
]

# D6: the code-drawn prop each district uses on the map.
PROPS = {'garrison': 'encampment', 'research_complex': 'campus', 'industrial_sector': 'industrial_zone', 'supply_yard': 'commercial_hub', 'landing_pad': 'landing_pad', 'propaganda_ministry': 'theatre_square', 'command_centre': 'government_plaza', 'power_station': 'power', 'hydroponics_bay': 'greenhouse'}

# Where each war building lives (the rest stay in the base centre: the headquarters, the war
# exchange every base starts with, the bunker complex, and the shipyard and orbital gun, which
# stations must still be able to build on their cramped maps).
HOMES = {
    'barracks': 'garrison', 'vehicle_depot': 'garrison', 'armoury': 'garrison', 'field_academy': 'garrison', 'med_centre': 'garrison',
    'comms_centre': 'research_complex',
    'factory': 'industrial_sector', 'petrusite_refinery': 'industrial_sector', 'fuel_depot': 'industrial_sector',
    'logistics_hub': 'supply_yard',
    'dropship_pad': 'landing_pad',
    'propaganda_office': 'propaganda_ministry',
    'power_plant': 'power_station',
}

# faction, id, replaces, extra, name, text. Half the cost; each keeps its tech.
UNIQUES = [
    ('stahl', 'stahl_foundry', 'industrial_sector', {'yields': {'production': 2}, 'effects': [{'effect': 'costPercent', 'target': 'arc_trooper', 'amount': -20}, {'effect': 'costPercent', 'target': 'arc_artillery', 'amount': -20}]},
     'Stahl Foundry', 'Stahl Arms\' Industrial sector: half the cost, +2 industry, and arc troopers and arc artillery cost 20% less in this base.'),
    ('helghast_navy', 'orlock_yards', 'landing_pad', {'placement': {}, 'yields': {'production': 2}, 'effects': [{'effect': 'costPercent', 'target': 'ship', 'amount': -20}]},
     'Orlock Yards', 'The Navy\'s Landing pad: half the cost, any ground (not only flat), +2 industry, and ships cost 20% less in this base.'),
    ('helghast', 'propaganda_spire', 'propaganda_ministry', {'yields': {'faith': 2}},
     'Propaganda spire', 'The Army\'s Propaganda ministry: half the cost and +2 propaganda, so war support recovers faster.'),
    ('isa', 'combined_arms_depot', 'garrison', {'effects': [{'effect': 'costPercent', 'target': 'vehicle', 'amount': -15}, {'effect': 'costPercent', 'target': 'infantry', 'amount': -10}]},
     'Combined arms depot', 'Strategic Command\'s Garrison: half the cost; vehicles cost 15% less and infantry 10% less in this base.'),
    ('home_guard', 'militia_barracks', 'garrison', {'effects': [{'effect': 'costPercent', 'target': 'militia', 'amount': -50}, {'effect': 'workSpeed', 'percent': 25}]},
     'Militia barracks', 'The Home Guard\'s Garrison: half the cost; militia cost half in this base, and engineers finish war works 25% faster.'),
    ('isa_fleet', 'orbital_uplink', 'landing_pad', {'effects': [{'effect': 'extraStrikes', 'amount': 1}], 'yields': {'science': 2}},
     'Orbital uplink', 'The Fleet\'s Landing pad: half the cost, +2 research, and each cruiser may strike once more a turn.'),
]

# The war's housing: alien worlds have little fresh water, so the numbers sit a little higher
# than the ancient world's and the Hydroponics bay and Logistics hub do the rest.
HOUSING = {'freshWater': 6, 'coastal': 5, 'dry': 4, 'aqueductFresh': 0, 'aqueductDry': 0, 'radius': 3,
           'improvements': {'farm': 0.5}, 'growth': [[2, 1], [1, 0.5], [-4, 0.25]]}
BUILDING_HOUSING = {'palace': 1, 'logistics_hub': 1, 'med_centre': 1}

# Bases that would start out starving get a Hydroponics bay already built (Helghan's three, and
# the outposts on Halcyon and Morrow).
HYDROPONICS_START = 'hydroponics_bay'


def districts(names):
    names['advice.housing'] = '{city} is close to its housing limit, so it will grow slowly. Build a Hydroponics bay, a logistics hub or a med centre.'
    out = [{'op': 'remove', 'where': {'id': {'notIn': ['city_centre']}}, 'cascade': True}]
    for (did, kind, cost, tech, extra, name, text) in DISTRICTS:
        out.append({'id': did, 'nameKey': f'district.{did}.name', 'descriptionKey': f'district.{did}.text', 'era': 'ancient', 'kind': kind, 'cost': cost,
                    'requires': {'tech': tech}, **extra, 'prop': PROPS[did], 'icon': f'district.{did}'})
        names[f'district.{did}.name'] = name
        names[f'district.{did}.text'] = text
    base = {d[0]: d for d in DISTRICTS}
    for (fid, did, rep, extra, name, text) in UNIQUES:
        b = base[rep]
        e = {'id': did, 'nameKey': f'district.{did}.name', 'descriptionKey': f'district.{did}.text', 'era': 'ancient', 'kind': b[1], 'cost': b[2] // 2,
             'requires': {'faction': fid, 'tech': b[3]}, 'replaces': rep, 'prop': PROPS[rep], **{k: v for k, v in b[4].items()}}
        for k, v in extra.items():
            if k == 'placement' and not v:
                e.pop('placement', None)
            else:
                e[k] = v
        e['icon'] = f'district.{did}'
        out.append(e)
        names[f'district.{did}.name'] = name
        names[f'district.{did}.text'] = text
    return out


def patch(files):
    """Put the war's buildings in their districts and give each faction its unique district."""
    for e in files['buildings.json'][1]:
        bid = e.get('id')
        if bid in HOMES:
            e['district'] = HOMES[bid]
        if bid in BUILDING_HOUSING and 'op' not in e:
            e['housing'] = BUILDING_HOUSING[bid]
    by_faction = {u[0]: u[1] for u in UNIQUES}
    for e in files['factions.json'][1]:
        if e.get('id') in by_faction:
            (e['set'] if e.get('op') == 'change' else e)['uniqueDistricts'] = [by_faction[e['id']]]
