# Districts D1 (docs/DISTRICTS.md): base-ancient's districts, and every building moved into its
# district. Edits the base-ancient JSON in place and is safe to run again:
#   python3 tools/gen/base-ancient-districts.py
#
# Values follow Civ VI with Gathering Storm (docs/DISTRICTS.md sections 1 to 3), with Atlas's own
# names for terrain (woods are the 'forest' feature). The cost multiplier is tuning
# districts.costScale (4, so up to 5x: decided before D1). Unique districts cost half.
# Every sentence is original wording in British English (no em or en dashes).
import json, collections
OD = collections.OrderedDict
R = 'rules/base-ancient/'
def load(f): return json.load(open(R + f), object_pairs_hook=OD)
def dump(f, ctype, entries):
    lines = ['{', f'  "contentType": "{ctype}",', '  "entries": [', ',\n'.join('    ' + json.dumps(e, ensure_ascii=False) for e in entries), '  ]', '}', '']
    open(R + f, 'w').write('\n'.join(lines))
text = load('text/en-GB.json')
T = text['strings']
def say(k, v):
    T[k] = v
    return k

# ---------- Districts ----------
adj = lambda y, amount, per=1, **frm: OD(**{'yield': y}, amount=amount, **({'per': per} if per != 1 else {}), **{'from': OD(**frm)})
D = []
def district(did, name, desc, kind='specialty', cost=54, era='ancient', requires=None, placement=None, adjacency=None, gp=None, **extra):
    e = OD(id=did, nameKey=say(f'district.{did}.name', name), descriptionKey=say(f'district.{did}.text', desc), era=era, kind=kind, cost=cost)
    if requires: e['requires'] = OD(requires)
    if placement: e['placement'] = OD(placement)
    if adjacency: e['adjacency'] = adjacency
    if gp: e['greatPeople'] = OD(gp)
    e.update(extra)
    e['icon'] = f'district.{did}'
    D.append(e)
DIST = lambda y: adj(y, 0.5, anyDistrict=True)
district('city_centre', 'City centre', 'The heart of the city, holding its palace, monument, granary, mill and walls.', kind='centre', cost=0)
district('campus', 'Campus', 'A quarter of scholars. +1 science per adjacent Mountain, +2 per Reef, +1 per two Jungle, +0.5 per district.',
         requires={'tech': 'writing'}, adjacency=[adj('science', 1, terrain='mountain'), adj('science', 2, feature='reef'), adj('science', 1, 2, feature='jungle'), DIST('science')], gp={'scientist': 1})
district('holy_site', 'Holy Site', 'A sacred precinct. +1 faith per adjacent Mountain, +1 per two Woods, +0.5 per district.',
         requires={'tech': 'astrology'}, adjacency=[adj('faith', 1, terrain='mountain'), adj('faith', 1, 2, feature='forest'), DIST('faith')], gp={'prophet': 1})
district('encampment', 'Encampment', 'A walled military camp. It can not sit next to the city centre.',
         requires={'tech': 'bronze_working'}, placement={'notNextToCentre': True}, gp={'general': 1})
district('commercial_hub', 'Commercial Hub', 'A market quarter. +2 gold beside a river, +2 next to a Harbour, +0.5 per district.',
         requires={'tech': 'currency'}, adjacency=[adj('gold', 2, river=True), adj('gold', 2, district='harbour'), DIST('gold')], gp={'merchant': 1})
district('harbour', 'Harbour', 'Docks on the coast or a lake beside land. +2 gold next to the city centre, +1 per sea resource, +0.5 per district.',
         requires={'tech': 'celestial_navigation'}, placement={'water': True}, adjacency=[adj('gold', 2, district='city_centre'), adj('gold', 1, seaResource=True), DIST('gold')], gp={'admiral': 1})
district('theatre_square', 'Theatre Square', 'A quarter of theatres and halls. +2 culture per adjacent wonder, +2 next to an Entertainment Complex, +0.5 per district.',
         requires={'tech': 'drama_poetry'}, adjacency=[adj('culture', 2, wonder=True), adj('culture', 2, district='entertainment_complex'), DIST('culture')], gp={'writer': 1})
district('entertainment_complex', 'Entertainment Complex', 'Games and spectacles for the people.',
         requires={'civic': 'games_recreation'})
district('industrial_zone', 'Industrial Zone', 'Workshops and yards. +2 production next to an Aqueduct, +1 per Quarry, +1 per strategic resource, +0.5 per Mine, +0.5 per district.',
         requires={'tech': 'apprenticeship'}, adjacency=[adj('production', 2, district='aqueduct'), adj('production', 1, improvement='quarry'), adj('production', 1, resourceClass='strategic'), adj('production', 0.5, improvement='mine'), DIST('production')], gp={'engineer': 1})
district('government_plaza', 'Government Plaza', 'The seat of government, one per empire. Every specialty district next to it gets +1 of its own yield.',
         kind='empire', cost=30, requires={'civic': 'state_workforce'}, boostAdjacent=1)
district('preserve', 'Preserve', 'Land kept wild and sacred. Its buildings and appeal arrive with later phases.',
         requires={'civic': 'mysticism'})
district('aqueduct', 'Aqueduct', 'Fresh water for the city: it must sit next to the city centre and to a river, lake, oasis or Mountain. Cities grow 25% faster (housing arrives in D2).',
         kind='exempt', cost=36, requires={'tech': 'engineering'}, placement={'nextToCentre': True, 'nextToAny': ['river', 'lake', 'oasis', 'mountain']},
         effects=[OD(effect='growthPercent', amount=25)])
# Unique districts (docs/DISTRICTS.md 5.2): half the cost, no tech or population needed.
district('bath', 'Bath', 'Rome\'s Aqueduct: half the cost, cities grow 25% faster and +1 amenity.', kind='exempt', cost=18,
         requires={'faction': 'rome'}, replaces='aqueduct', placement={'nextToCentre': True, 'nextToAny': ['river', 'lake', 'oasis', 'mountain']},
         effects=[OD(effect='growthPercent', amount=25)], amenities=1)
district('cothon', 'Cothon', 'Carthage\'s Harbour: half the cost; ships and settlers are a third cheaper in this city.', cost=27,
         requires={'faction': 'carthage'}, replaces='harbour', placement={'water': True},
         adjacency=[adj('gold', 2, district='city_centre'), adj('gold', 1, seaResource=True), DIST('gold')], gp={'admiral': 1},
         effects=[OD(effect='costPercent', target='seaUnits', amount=-33), OD(effect='costPercent', target='settler', amount=-33)])
dump('districts.json', 'districts', D)

# ---------- Buildings into districts ----------
HOME = {
    'campus': ['library', 'university', 'observatory', 'scriptorium', 'examination_hall'],
    'holy_site': ['shrine', 'temple'],
    'encampment': ['barracks', 'stable', 'forge', 'watchtower'],
    'commercial_hub': ['market', 'bank', 'mint', 'caravanserai', 'guildhall'],
    'harbour': ['lighthouse', 'dockyard'],
    'theatre_square': ['amphitheatre'],
    'diplomatic_quarter': ['consulate', 'chancery'],
    'entertainment_complex': ['arena'],
    'industrial_zone': ['workshop', 'sawmill'],
}
where = {b: d for d, bs in HOME.items() for b in bs}
GONE = {'aqueduct', 'harbour', 'bath', 'cothon'}  # now districts
B = [b for b in load('buildings.json')['entries'] if b['id'] not in GONE]
for b in B:
    b.pop('district', None)
    if b['id'] in where:
        items = list(b.items())
        b.clear()
        for k, v in items:
            b[k] = v
            if k == 'cost': b['district'] = where[b['id']]
    # The Lighthouse sits in the Harbour now, so it needs no coast check of its own.
    if b['id'] == 'lighthouse' and 'requires' in b: b['requires'].pop('nearTerrain', None)
dump('buildings.json', 'buildings', B)

# The science victory's three projects are built in a Campus (decided before D1).
W = load('wonders.json')['entries']
for w in W:
    if w['id'] in ('great_observatory', 'atlas_of_the_world', 'voyage_beyond'): w['district'] = 'campus'
dump('wonders.json', 'wonders', W)

# Factions: Rome and Carthage's unique buildings became unique districts.
F = load('factions.json')['entries']
for f in F:
    ub = [b for b in f.get('uniqueBuildings', []) if b not in GONE]
    ud = [b for b in f.get('uniqueBuildings', []) if b in ('bath', 'cothon')]
    if ud:
        f['uniqueBuildings'] = ub
        f['uniqueDistricts'] = ud
dump('factions.json', 'factions', F)

# Techs and civics: what they unlock, for the tree.
UNLOCK = {}
for d in D:
    r = d.get('requires', {})
    if 'faction' in r: continue
    if 'tech' in r: UNLOCK.setdefault(('techs.json', r['tech']), []).append(d['id'])
    if 'civic' in r: UNLOCK.setdefault(('civics.json', r['civic']), []).append(d['id'])
for f, ctype in (('techs.json', 'techs'), ('civics.json', 'civics')):
    E = load(f)['entries']
    for e in E:
        u = e.setdefault('unlocks', OD())
        u['buildings'] = [b for b in u.get('buildings', []) if b not in GONE and b not in ('acropolis', 'oppidum', 'pairidaeza')]
        if not u['buildings']: u.pop('buildings')
        ds = UNLOCK.get((f, e['id']))
        if ds: u['districts'] = ds
        else: u.pop('districts', None)
        if not u: e.pop('unlocks')
    dump(f, ctype, E)

# Tuning: the district limit and cost curve.
tun = load('tuning.json')
vals = tun.get('values', tun)
vals['districts'] = OD(radius=3, limit=OD(base=1, every=3), costScale=4, discount=0.4, empireDiscount=0.25, clears=['forest', 'jungle', 'marsh'])
open(R + 'tuning.json', 'w').write(json.dumps(tun, indent=2, ensure_ascii=False) + '\n')

# ---------- D2: housing, appeal and the sea (docs/DISTRICTS.md 4) ----------
vals['housing'] = OD(freshWater=5, coastal=3, dry=2, aqueductFresh=2, aqueductDry=6, radius=3,
                     improvements=OD(farm=0.5, pasture=0.5, plantation=0.5, camp=0.5, fishing_boats=0.5, fishery=0.5),
                     growth=[[2, 1], [1, 0.5], [-4, 0.25]])
vals['appeal'] = OD(terrain=OD(mountain=1), water=1, feature=OD(forest=1, marsh=-1, floodplain=-1, jungle=-1),
                    improvement=OD(mine=-1, quarry=-1), district=OD(holy_site=1, theatre_square=1, preserve=1, industrial_zone=-1, encampment=-1), wonder=1,
                    bands=[[4, 'breathtaking'], [2, 'charming'], [-1, 'average'], [-3, 'uninviting']])
vals['builderEmbark'] = OD(tech='sailing', waters=['coast', 'lake'])
open(R + 'tuning.json', 'w').write(json.dumps(tun, indent=2, ensure_ascii=False) + '\n')
# Housing on buildings (Civ VI values).
HOUSING = {'granary': 2, 'palace': 1, 'barracks': 1, 'stable': 1, 'university': 1, 'lighthouse': 1}
B = load('buildings.json')['entries']
for b in B:
    if b['id'] in HOUSING: b['housing'] = HOUSING[b['id']]
# The Shipyard (new, in the Harbour): its Harbour's adjacency again as production, and +1
# production on every unimproved coast tile the city works.
# Its id is 'dockyard' (the Extrasolar War has a 'shipyard' of its own); it is called the Shipyard.
B = [b for b in B if b['id'] != 'shipyard']
if not any(b['id'] == 'dockyard' for b in B):
    B.append(OD(id='dockyard', nameKey=say('building.dockyard.name', 'Shipyard'),
                descriptionKey=say('building.dockyard.text', 'Slipways and timber yards. Production equal to the Harbour\'s adjacency, and +1 production on every unimproved coast tile the city works.'),
                era='classical', cost=150, district='harbour', upkeep=1, icon='building.dockyard', requires=OD(tech='shipbuilding'),
                districtAdjacencyAs='production', perWorkedTile=OD(terrain='coast', unimproved=True, yields=OD(production=1))))
dump('buildings.json', 'buildings', B)
# The Aqueduct and Bath give housing now (housingOf reads the Aqueduct), not faster growth.
D = load('districts.json')['entries']
for d in D:
    if d['id'] in ('aqueduct', 'bath'):
        d.pop('effects', None)
        d['descriptionKey'] = say(f"district.{d['id']}.text", 'Fresh water for the city: next to the city centre and to a river, lake, oasis or Mountain. +2 housing with fresh water, or up to 6 housing from water without it.' if d['id'] == 'aqueduct'
                                  else 'Rome\'s Aqueduct: half the cost, the Aqueduct\'s housing, +2 more housing and +1 amenity.')
    if d['id'] == 'bath': d['housing'] = 2
dump('districts.json', 'districts', D)
# The Fishery (new; for everyone, unlike Civ VI's governor-only one).
I = load('improvements.json')['entries']
if not any(i['id'] == 'fishery' for i in I):
    I.append(OD(id='fishery', nameKey=say('improvement.fishery.name', 'Fishery'), descriptionKey=say('improvement.fishery.text', 'Nets and fish traps on the coast beside land and a sea resource: +1 food, and +1 food for each sea resource next to it.'),
                yields=OD(food=1), validTerrain=['coast', 'lake'], water=True, nextToSeaResource=True, bonusPerSeaResource=OD(food=1), charges=1, requires=OD(tech='sailing')))
dump('improvements.json', 'improvements', I)
# Advice: a city two below its housing cap.
ADV = json.load(open(R + 'ui/advice.json'), object_pairs_hook=OD)
if not any(e['id'] == 'housing' for e in ADV['entries']):
    ADV['entries'].append(OD(id='housing', priority=55, condition='cityNearHousing', textKey=say('advice.housing', '{city} is close to its housing limit, so it will grow slowly. Build a granary, an Aqueduct or farms.'), actionKey='advice.do', action='openCity'))
open(R + 'ui/advice.json', 'w').write(json.dumps(ADV, indent=2, ensure_ascii=False) + '\n')

# ---------- D3: wonders on tiles (docs/DISTRICTS.md 5.1; Civ VI's placement rules) ----------
PLACE = {
    'pyramids': OD(terrain=['desert']),
    'hanging_gardens': OD(river=True),
    'colossus': OD(water=True, nextToDistrict='harbour'),
    'great_library': OD(flat=True, nextToDistrict='campus', districtBuilding=['library']),
    'temple_of_artemis': OD(nextToImprovement='camp'),
    'stonehenge': OD(flat=True, nextToResource='stone'),
    'oracle': OD(hills=True),
    'great_lighthouse': OD(water=True, nextToDistrict='harbour', districtBuilding=['lighthouse']),
}
W = load('wonders.json')['entries']
for w in W:
    if w['id'] in PLACE:
        w['placement'] = PLACE[w['id']]
        # The tile rule says where it goes now; the old city-level coast check is not needed.
        if 'requires' in w: w['requires'].pop('nearTerrain', None)
dump('wonders.json', 'wonders', W)

# ---------- D4: every district and the unique districts (docs/DISTRICTS.md 2, 3, 5.2) ----------
# Checked against Civ VI Gathering Storm sources (docs/DISTRICTS.md, "Sources and checks").
vals['districts']['pillageGold'] = 25
vals['districts']['repairShare'] = 0.25
D = load('districts.json')['entries']
byId = {d['id']: d for d in D}
# The Government Plaza is a specialty district (it counts towards the limit), once per empire.
gp = byId['government_plaza']
gp['kind'] = 'specialty'
gp['onePerEmpire'] = True
# The Encampment: a unit in it defends at +5 and it shoots like a walled city.
byId['encampment']['garrisonBonus'] = 5
byId['encampment']['shoots'] = True
def add_district(did, name, desc, **kw):
    if did in byId: D.remove(byId[did])
    e = OD(id=did, nameKey=say(f'district.{did}.name', name), descriptionKey=say(f'district.{did}.text', desc))
    e.update(kw)
    e['icon'] = f'district.{did}'
    D.append(e)
    byId[did] = e
add_district('diplomatic_quarter', 'Diplomatic Quarter', 'Embassies and envoys, one per empire. Its Consulate lets you keep one more spy.',
             era='classical', kind='specialty', cost=30, onePerEmpire=True, requires=OD(tech='mathematics'))
# Later districts, stored for when a ruleset reaches their eras (docs/DISTRICTS.md 2.2 and 2.3).
for did, name, desc, kind, cost, extra in [
    ('dam', 'Dam', 'Built on the city\'s own river floodplain: +3 housing and flood protection.', 'exempt', 81, OD(housing=3)),
    ('canal', 'Canal', 'Joins two bodies of water, or water to the city centre, so ships pass through.', 'exempt', 81, OD()),
    ('neighbourhood', 'Neighbourhood', 'Homes for a growing city: +2 to +6 housing by appeal.', 'exempt', 54, OD()),
    ('spaceport', 'Spaceport', 'Flat land; hosts the science victory\'s projects.', 'exempt', 1800, OD()),
    ('aerodrome', 'Aerodrome', 'Flat land; builds and bases aircraft.', 'specialty', 54, OD()),
    ('water_park', 'Water Park', 'On the coast; amenities like the Entertainment Complex.', 'specialty', 54, OD()),
]:
    add_district(did, name, desc, kind=kind, cost=cost, inactive=True, **extra)
# Unique districts (docs/DISTRICTS.md 5.2).
add_district('acropolis', 'Acropolis', 'Greece\'s Theatre Square: must be on hills; +1 culture for each district next to it (not +0.5); half the cost.',
             kind='specialty', cost=27, requires=OD(faction='greece', tech='drama_poetry'), replaces='theatre_square', placement=OD(hills=True),
             adjacency=[adj('culture', 2, wonder=True), adj('culture', 2, district='entertainment_complex'), adj('culture', 1, anyDistrict=True)], greatPeople=OD(writer=1))
add_district('oppidum', 'Oppidum', 'Gaul\'s Industrial Zone: earlier (Iron Working), defended like an Encampment and shoots; not next to the city centre; +2 production per Quarry and per strategic resource next to it; half the cost.',
             kind='specialty', cost=27, requires=OD(faction='gaul', tech='iron_working'), replaces='industrial_zone', placement=OD(notNextToCentre=True),
             adjacency=[adj('production', 2, district='aqueduct'), adj('production', 2, improvement='quarry'), adj('production', 2, resourceClass='strategic'), adj('production', 0.5, improvement='mine'), DIST('production')],
             garrisonBonus=5, shoots=True, greatPeople=OD(engineer=1))
dump('districts.json', 'districts', D)
open(R + 'tuning.json', 'w').write(json.dumps(tun, indent=2, ensure_ascii=False) + '\n')
# The Acropolis and Oppidum buildings became districts; the Pairidaeza becomes Persia's improvement.
GONE4 = {'acropolis', 'oppidum', 'pairidaeza'}
B = [b for b in load('buildings.json')['entries'] if b['id'] not in GONE4]
# The Diplomatic Quarter's buildings.
for bid, name, desc, cost, extra in [
    ('consulate', 'Consulate', 'Envoys abroad: you may keep one more spy.', 120, OD(effects=[OD(effect='spyCapacity', amount=1, scope='everyCity')])),
    ('chancery', 'Chancery', 'The foreign office: +2 gold and +1 science.', 160, OD(yields=OD(gold=2, science=1))),
]:
    if not any(b['id'] == bid for b in B):
        B.append(OD(id=bid, nameKey=say(f'building.{bid}.name', name), descriptionKey=say(f'building.{bid}.text', desc), era='classical', cost=cost, district='diplomatic_quarter', upkeep=1, icon=f'building.{bid}',
                    requires=OD(tech='mathematics', **({'buildings': ['consulate']} if bid == 'chancery' else {})), **extra))
dump('buildings.json', 'buildings', B)
I = load('improvements.json')['entries']
if not any(i['id'] == 'pairidaeza' for i in I):
    I.append(OD(id='pairidaeza', nameKey=say('improvement.pairidaeza.name', 'Pairidaeza'), descriptionKey=say('improvement.pairidaeza.text', 'Persia\'s walled garden, built by builders: +2 gold and +1 culture.'),
                yields=OD(gold=2, culture=1), validTerrain=['grassland', 'plains', 'desert'], charges=1, requires=OD(tech='currency', faction='persia')))
dump('improvements.json', 'improvements', I)
F = load('factions.json')['entries']
for f in F:
    ub = f.get('uniqueBuildings', [])
    moved = [b for b in ub if b in ('acropolis', 'oppidum')]
    if moved:
        f['uniqueBuildings'] = [b for b in ub if b not in GONE4]
        f['uniqueDistricts'] = list(dict.fromkeys(f.get('uniqueDistricts', []) + moved))
    if 'pairidaeza' in ub:
        f['uniqueBuildings'] = [b for b in ub if b != 'pairidaeza']
        f['uniqueImprovements'] = ['pairidaeza']
dump('factions.json', 'factions', F)
for k in [k for k in T if k.startswith('building.') and k.split('.')[1] in GONE4]: del T[k]
# Wonder placement, corrected against Civ VI: no hills for the Pyramids; the shore for the Colossus and Great Lighthouse.
W = load('wonders.json')['entries']
for w in W:
    p = w.get('placement')
    if not p: continue
    if w['id'] == 'pyramids': p['flat'] = True
    if w['id'] in ('colossus', 'great_lighthouse'):
        p.pop('water', None)
        w['placement'] = OD(terrain=['coast'], water=True, shore=True, **{k: v for k, v in p.items() if k not in ('terrain', 'water', 'shore')})
dump('wonders.json', 'wonders', W)
# Techs list what they unlock (the Diplomatic Quarter and the uniques' techs are shown on their civs).
E = load('techs.json')['entries']
for e in E:
    if e['id'] == 'mathematics':
        u = e.setdefault('unlocks', OD())
        if 'diplomatic_quarter' not in u.get('districts', []): u['districts'] = u.get('districts', []) + ['diplomatic_quarter']
dump('techs.json', 'techs', E)

# The mod lists districts.json before the buildings that sit in them.
mod = load('mod.json')
if 'districts.json' not in mod['files']:
    mod['files'].insert(mod['files'].index('buildings.json'), 'districts.json')
open(R + 'mod.json', 'w').write(json.dumps(mod, indent=2, ensure_ascii=False) + '\n')
for k in [k for k in T if k.startswith('building.') and k.split('.')[1] in GONE]: del T[k]
open(R + 'text/en-GB.json', 'w').write(json.dumps(text, indent=2, ensure_ascii=False) + '\n')
print('districts', len(D), 'buildings', len(B))
