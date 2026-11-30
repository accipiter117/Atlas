# Districts D4 (docs/DISTRICTS.md 5): each theatre's period wonders (with Civ VI's placement rules)
# and the unique districts, buildings and improvements of its civs. Imported by the theatre
# generators (tools/gen/theatre-*.py); returns the files to add to the mod.
#
# Balance on paper: a period wonder is worth about what a base wonder of its era is (4 to 6 yield
# points for 250 to 300 production in the Classical era, 6 to 8 for about 400 in the Medieval);
# a unique building is its base building plus one edge.
import collections
OD = collections.OrderedDict

def wonder(T, wid, name, desc, era, cost, placement, **kw):
    e = OD(id=wid, nameKey=T(f'wonder.{wid}.name', name), descriptionKey=T(f'wonder.{wid}.text', desc), era=era, cost=cost, icon=f'wonder.{wid}', placement=placement)
    e.update(kw)
    return e

THEATRES = {
    'ancient': dict(
        wonders=lambda T: [
            wonder(T, 'colosseum', 'Colosseum', 'The great amphitheatre: +2 culture and +2 amenities here. Flat land next to an Entertainment Complex.', 'classical', 300,
                   OD(flat=True, nextToDistrict='entertainment_complex'), yields=OD(culture=2), amenities=2),
            wonder(T, 'petra', 'Petra', 'The rose-red city carved in the rock: +2 food, +2 gold and +1 production. Desert, not hills.', 'classical', 280,
                   OD(terrain=['desert'], flat=True), yields=OD(food=2, gold=2, production=1)),
            wonder(T, 'mausoleum', 'Mausoleum at Halicarnassus', 'A king\'s tomb by the harbour: +2 gold and +2 faith. On the coast next to a Harbour.', 'classical', 260,
                   OD(terrain=['coast'], water=True, shore=True, nextToDistrict='harbour'), yields=OD(gold=2, faith=2)),
        ],
        buildings=lambda T: [OD(id='basilikoi_paides', nameKey=T('building.basilikoi_paides.name', 'Basilikoi Paides'), descriptionKey=T('building.basilikoi_paides.text', 'Macedon\'s royal pages\' school, in place of the Barracks: +1 production, +2 science and +1 housing.'),
                                era='ancient', cost=90, district='encampment', upkeep=1, icon='building.basilikoi_paides', requires=OD(tech='bronze_working', faction='macedon'), replaces='barracks', yields=OD(production=1, science=2), housing=1)],
        improvements=lambda T: [OD(id='kurgan', nameKey=T('improvement.kurgan.name', 'Kurgan'), descriptionKey=T('improvement.kurgan.text', 'A Scythian burial mound on open land: +1 faith and +1 gold.'),
                                   yields=OD(faith=1, gold=1), validTerrain=['grassland', 'plains', 'desert', 'tundra'], charges=1, requires=OD(faction='scythia'))],
        uniques={'macedon': dict(uniqueBuildings=['basilikoi_paides']), 'scythia': dict(uniqueImprovements=['kurgan'])},
    ),
    'medieval': dict(
        wonders=lambda T: [
            wonder(T, 'hagia_sophia', 'Hagia Sophia', 'The great church of Constantinople: +4 faith and +2 culture. Flat land next to a Holy Site.', 'medieval', 420,
                   OD(flat=True, nextToDistrict='holy_site'), yields=OD(faith=4, culture=2)),
            wonder(T, 'mont_saint_michel', 'Mont Saint-Michel', 'The abbey on its tidal island: +3 faith and +3 culture. On floodplains or marsh.', 'medieval', 400,
                   OD(feature=['floodplain', 'marsh']), yields=OD(faith=3, culture=3)),
            wonder(T, 'alhambra', 'Alhambra', 'The red fortress-palace: a free military policy slot and +2 amenities here. Hills next to an Encampment.', 'medieval', 450,
                   OD(hills=True, nextToDistrict='encampment'), amenities=2, effects=[OD(effect='freePolicySlot', slot='military', amount=1, scope='everyCity')]),
        ],
        buildings=lambda T: [
            OD(id='stave_church', nameKey=T('building.stave_church.name', 'Stave church'), descriptionKey=T('building.stave_church.text', 'Norway\'s timber church, in place of the Temple: +3 faith and +2 production.'),
               era='medieval', cost=110, district='holy_site', upkeep=1, icon='building.stave_church', requires=OD(tech='astrology', faction='norway'), replaces='temple', yields=OD(faith=3, production=2)),
            OD(id='thermal_bath', nameKey=T('building.thermal_bath.name', 'Thermal bath'), descriptionKey=T('building.thermal_bath.text', 'Hungary\'s spa, in place of the Arena: +3 amenities and +2 production.'),
               era='medieval', cost=130, district='entertainment_complex', upkeep=2, icon='building.thermal_bath', requires=OD(faction='hungary'), replaces='arena', amenities=3, yields=OD(production=2)),
        ],
        districts=lambda T: [OD(id='hippodrome', nameKey=T('district.hippodrome.name', 'Hippodrome'), descriptionKey=T('district.hippodrome.text', 'Byzantium\'s Entertainment Complex: half the cost, +1 amenity and +2 production.'),
                                kind='specialty', cost=27, requires=OD(faction='byzantium', civic='games_recreation'), replaces='entertainment_complex', amenities=1, yields=OD(production=2), icon='district.hippodrome')],
        uniques={'norway': dict(uniqueBuildings=['stave_church']), 'hungary': dict(uniqueBuildings=['thermal_bath']), 'byzantium': dict(uniqueDistricts=['hippodrome'])},
    ),
    'east_asia': dict(
        wonders=lambda T: [
            wonder(T, 'terracotta_army', 'Terracotta Army', 'The emperor\'s clay legions: units heal 10 more each turn, and +2 culture. Grassland or plains next to an Encampment with a Barracks or Stable.', 'classical', 320,
                   OD(terrain=['grassland', 'plains'], nextToDistrict='encampment', districtBuilding=['barracks', 'stable']), yields=OD(culture=2), effects=[OD(effect='healBonus', amount=10, scope='everyCity')]),
            wonder(T, 'forbidden_city', 'Forbidden City', 'The palace of the Son of Heaven: a free wildcard policy slot and +3 culture. Flat land next to the city centre.', 'medieval', 450,
                   OD(flat=True, nextToDistrict='city_centre'), yields=OD(culture=3), effects=[OD(effect='freePolicySlot', slot='wildcard', amount=1, scope='everyCity')]),
            wonder(T, 'kotoku_in', 'Kotoku-in', 'The temple of the Great Buddha: +4 faith and +1 amenity here. Next to a Holy Site.', 'medieval', 380,
                   OD(nextToDistrict='holy_site'), yields=OD(faith=4), amenities=1),
        ],
        uniques={},
    ),
}

def add_theatre_districts(which, T, dump, F):
    """Write the theatre's wonders and uniques; set its civs' unique lists in F; return the files."""
    t = THEATRES[which]
    files = []
    for kind, ctype in (('districts', 'districts'), ('buildings', 'buildings'), ('improvements', 'improvements'), ('wonders', 'wonders')):
        if kind in t:
            dump(f'{kind}.json', ctype, t[kind](T))
            files.append(f'{kind}.json')
    for f in F:
        target = f['set'] if f.get('op') == 'change' else f
        for k, v in t['uniques'].get(f['id'], {}).items(): target[k] = v
    return files
