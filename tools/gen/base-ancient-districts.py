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
    'commercial_hub': ['market', 'bank', 'mint', 'caravanserai', 'guildhall', 'pairidaeza'],
    'harbour': ['lighthouse'],
    'theatre_square': ['amphitheatre', 'acropolis'],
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
        u['buildings'] = [b for b in u.get('buildings', []) if b not in GONE]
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

# The mod lists districts.json before the buildings that sit in them.
mod = load('mod.json')
if 'districts.json' not in mod['files']:
    mod['files'].insert(mod['files'].index('buildings.json'), 'districts.json')
open(R + 'mod.json', 'w').write(json.dumps(mod, indent=2, ensure_ascii=False) + '\n')
for k in [k for k in T if k.startswith('building.') and k.split('.')[1] in GONE]: del T[k]
open(R + 'text/en-GB.json', 'w').write(json.dumps(text, indent=2, ensure_ascii=False) + '\n')
print('districts', len(D), 'buildings', len(B))
