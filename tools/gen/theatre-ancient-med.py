# Historical theatres H5: the Ancient Mediterranean, 600 BC to 30 BC (docs/THEATRES.md 4.1).
# A theatre mod on base-ancient and earth-maps. Re-runnable:
#   python3 tools/gen/theatre-ancient-med.py
#
# Eight civs found their first cities at their true start locations: Rome, Carthage, Greece,
# Macedon, Persia, Egypt, the Gauls and the Scythians, each with a leader, a trait, three
# unique units and three period goals, among eleven minor powers. Sources and the changes made
# to the first draft are in docs/theatres/ancient-med-sources.md and docs/DECISIONS.md.
# Every sentence is original wording in British English (no em or en dashes).
import json, os, collections
M = 'rules/theatre-ancient-med/'
for d in ('text', 'art', 'skin'):
    os.makedirs(M + d, exist_ok=True)
OD = collections.OrderedDict
text = {}
def T(k, v):
    text[k] = v
    return k
def dump(name, ctype, entries):
    lines = ['{', f'  "contentType": "{ctype}",', '  "entries": [', ',\n'.join('    ' + json.dumps(e, ensure_ascii=False) for e in entries), '  ]', '}', '']
    open(M + name, 'w').write('\n'.join(lines))

THEATRE = 'ancient_mediterranean'

# ---------- Unique units ----------
# (id, civ, name, text, class, era, strength, extra, replaces, art)
# extra: ranged, range, moves, cost, requires, abilities, tags.
U = []
def unit(uid, civ, name, desc, cls, era, strength, replaces, cost, moves=2, requires=None, abilities=None, tags=None, ranged=None, rng=None, domain='land', upkeep=None):
    e = OD(id=uid, nameKey=T(f'unit.{uid}.name', name), descriptionKey=T(f'unit.{uid}.text', desc), **{'class': cls}, era=era, strength=strength)
    if ranged is not None:
        e['rangedStrength'] = ranged
        e['range'] = rng
    e['moves'] = moves
    e['cost'] = cost
    if upkeep is not None:
        e['upkeep'] = upkeep
    req = OD(faction=civ)
    req.update(requires or {})
    e['requires'] = req
    e['replaces'] = replaces
    if abilities:
        e['abilities'] = abilities
    e['tags'] = tags or (['ship'] if domain == 'sea' else ['infantry'])
    e['domain'] = domain
    e['sight'] = 2
    e['sprite'] = f'unit.{uid}'
    U.append(e)
vs = lambda cls, amount, when=None: OD([('effect', 'combatBonus'), ('amount', amount), ('vs', {'class': cls})] + ([('when', when)] if when else []))
when = lambda amount, w: OD(effect='combatBonus', amount=amount, when=w)

# Rome
unit('triarii', 'rome', 'Triarii', 'Rome\'s oldest and steadiest legionaries, kept in the third line with their spears: the last ones to give ground. +10 against cavalry, +5 when defending.',
     'anti_cavalry', 'ancient', 29, 'spearman', 70, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10), when(5, 'defending')])
# Carthage
unit('war_elephant', 'carthage', 'War elephant', 'North African forest elephants with a tower on their backs. Horses shy away from them: +10 against cavalry. Slower than horsemen.',
     'cavalry', 'classical', 40, 'horseman', 100, moves=3, requires={'tech': 'horseback_riding'}, abilities=[vs('cavalry', 10)], tags=['mounted'], upkeep=2)
unit('sacred_band', 'carthage', 'Sacred Band', 'An elite corps of wealthy Carthaginian citizens with spear and heavy shield, the pride of the city in the 4th century BC. +10 against cavalry, +5 when defending.',
     'anti_cavalry', 'ancient', 30, 'spearman', 80, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10), when(5, 'defending')], upkeep=2)
unit('numidian_cavalry', 'carthage', 'Numidian cavalry', 'Light horsemen from the uplands of North Africa, riding without bridles and throwing javelins: fast scouts that can fight.',
     'recon', 'ancient', 20, 'scout', 40, moves=4, tags=['mounted'])
# Greece
unit('peltast', 'greece', 'Peltast', 'Light infantry with a crescent wicker shield and a bundle of javelins: quick to close, quick to get away.',
     'ranged', 'ancient', 12, 'slinger', 45, moves=3, ranged=19, rng=1)
unit('athenian_trireme', 'greece', 'Athenian trireme', 'The fast, well rowed warship of the Athenian navy, built to ram. +5 when attacking.',
     'naval_melee', 'ancient', 28, 'trireme', 70, moves=4, requires={'tech': 'sailing'}, abilities=[when(5, 'attacking')], domain='sea')
# Macedon
unit('sarissa_phalanx', 'macedon', 'Sarissa phalanx', 'Macedonian pikemen with the sarissa, a pike of five to six metres held in both hands: a wall of points. +15 against cavalry.',
     'anti_cavalry', 'classical', 31, 'spearman', 80, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 15)])
unit('hypaspist', 'macedon', 'Hypaspist', 'The shield bearers: elite Macedonian foot with spear and round shield, quicker than the phalanx, who joined it to the cavalry. +5 when attacking.',
     'melee', 'classical', 37, 'swordsman', 95, requires={'tech': 'iron_working', 'resource': 'iron'}, abilities=[when(5, 'attacking')], upkeep=2)
unit('companion_cavalry', 'macedon', 'Companion cavalry', 'The king\'s own heavy horsemen, who charged in a wedge at the decisive moment. +5 when attacking.',
     'cavalry', 'classical', 39, 'horseman', 95, moves=4, requires={'tech': 'horseback_riding', 'resource': 'horses'}, abilities=[when(5, 'attacking')], tags=['mounted'], upkeep=2)
# Persia (with the Immortals of the base game)
unit('scythed_chariot', 'persia', 'Scythed chariot', 'A heavy chariot with blades on its wheels, made to break a line of infantry. +8 when attacking.',
     'cavalry', 'ancient', 31, 'chariot', 75, moves=3, requires={'tech': 'wheel', 'resource': 'horses'}, abilities=[when(8, 'attacking')], tags=['mounted'])
unit('takabara', 'persia', 'Takabara', 'Persian light infantry with a wicker crescent shield and short spears, often recruited across the empire. Tougher than slingers: +5 when defending.',
     'ranged', 'ancient', 12, 'slinger', 40, ranged=16, rng=1, abilities=[when(5, 'defending')])
# Egypt: the army of the Saite kings around 600 BC (the base game's New Kingdom chariots are left out).
unit('machimoi', 'egypt', 'Machimoi', 'Egypt\'s hereditary warrior class, given land in return for service: plentiful and cheap.',
     'melee', 'ancient', 22, 'warrior', 35)
unit('carian_mercenary', 'egypt', 'Carian mercenary', 'The bronze armoured Ionian and Carian hoplites the Saite pharaohs hired and settled in the Delta. +10 against cavalry.',
     'anti_cavalry', 'ancient', 28, 'spearman', 70, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10)])
unit('nile_war_galley', 'egypt', 'Nile war galley', 'A war galley of the Nile and the Delta: cheap, sturdy and quick to build.',
     'naval_melee', 'ancient', 26, 'trireme', 55, moves=3, requires={'tech': 'sailing'}, domain='sea')
# Gauls (with the Gaesatae of the base game)
unit('gallic_horseman', 'gaul', 'Gallic horseman', 'The mounted nobles of Gaul, whose horsemanship Rome came to hire for itself. +5 when attacking.',
     'cavalry', 'classical', 37, 'horseman', 85, moves=4, requires={'tech': 'horseback_riding', 'resource': 'horses'}, abilities=[when(5, 'attacking')], tags=['mounted'])
unit('soldurii', 'gaul', 'Soldurii', 'Sworn companions of a Gallic chief, bound to share his fortune and never to outlive him: they do not give ground. +7 when defending.',
     'melee', 'classical', 37, 'swordsman', 95, requires={'tech': 'iron_working', 'resource': 'iron'}, abilities=[when(7, 'defending')], upkeep=2)
# Scythians
unit('horse_archer', 'scythia', 'Scythian horse archer', 'Mounted archers of the steppe who shot from the saddle and never stood still long enough to be caught.',
     'cavalry', 'ancient', 18, 'archer', 75, moves=4, ranged=24, rng=2, requires={'tech': 'archery'}, tags=['mounted'])
unit('noble_lancer', 'scythia', 'Scythian noble', 'A Scythian lord in scale armour on an armoured horse, with lance and sword. +5 when attacking.',
     'cavalry', 'classical', 39, 'horseman', 90, moves=4, requires={'tech': 'horseback_riding', 'resource': 'horses'}, abilities=[when(5, 'attacking')], tags=['mounted'], upkeep=2)
unit('scythian_axeman', 'scythia', 'Scythian axeman', 'Steppe warriors on foot with the sagaris, a light battle axe for piercing helmets and armour. +5 when attacking.',
     'melee', 'ancient', 23, 'warrior', 45, abilities=[when(5, 'attacking')])

units = list(U)
# The base game's own uniques, given to their theatre owners.
units.append(OD(op='change', id='quinquereme', set=OD(nameKey=T('unit.corvus_quinquereme.name', 'Corvus quinquereme'), descriptionKey=T('unit.corvus_quinquereme.text', 'A heavy Roman warship with the corvus, a boarding bridge with a spike that turned a sea battle into a land battle: +10 against warships.'), requires=OD(faction='rome', tech='sailing'), abilities=[vs('naval_melee', 10)])))
# Egypt's base unique (the New Kingdom maryannu) has no place in 600 BC.
units.append(OD(op='remove', id='maryannu', cascade=True))
dump('units.json', 'units', units)

# ---------- AI ----------
# Sleeping settlers and builders look again each turn in this theatre (economy.wakeCivilians):
# 13 of 20 against the old way here, but 8 of 20 in the base game, so only here (docs/AI_TUNING.md).
base_ai = {e['id']: e for e in json.load(open('rules/base-ancient/ai/weights.json'))['entries']}
econ = OD(base_ai['economy']['weights'])
econ['wakeCivilians'] = 1
os.makedirs(M + 'ai', exist_ok=True)
dump('ai/weights.json', 'aiWeights', [OD(op='change', id='economy', set=OD(weights=econ))])
# H6: armies can take to the sea (with Sailing), so the islands are no longer out of reach.
open(M + 'tuning.json', 'w').write(json.dumps(OD(contentType='tuning', set={'embark': OD(tech='sailing', waters=['coast'], strength=8)}), indent=2) + '\n')

# ---------- Leaders ----------
L = []
def leader(lid, civ, name, trait, agenda, personality, bias):
    tid, tname, ttext, tfx = trait
    aid, aname, atext, likes, hates = agenda
    L.append(OD(id=lid, faction=civ, nameKey=T(f'leader.{lid}.name', name),
                trait=OD(id=tid, nameKey=T(f'trait.{tid}.name', tname), descriptionKey=T(f'trait.{tid}.text', ttext), effects=tfx),
                agenda=OD(id=aid, nameKey=T(f'agenda.{aid}.name', aname), descriptionKey=T(f'agenda.{aid}.text', atext), likes=likes, hates=hates, weight=6),
                portrait=f'leader.{lid}', ai=OD(personality=personality, victoryBias=bias)))
B = lambda c, s, cu, r, sc: OD(conquest=c, science=s, culture=cu, religious=r, score=sc)
leader('caesar', 'rome', 'Julius Caesar', ('veni_vidi_vici', 'Veni, Vidi, Vici', 'Melee units cost 15% less.', [OD(effect='costPercent', target='melee', amount=-15)]),
       ('clementia', 'Clemency', 'Respects rivals who keep the peace with him; despises those who raze cities.', 'peace', 'razing'), 'builder_conqueror', B(1.4, 0.8, 1.0, 0.7, 1.1))
leader('hannibal', 'carthage', 'Hannibal Barca', ('over_the_alps', 'Over the Alps', 'Cavalry units have +1 movement.', [OD(effect='moveBonus', amount=1, **{'class': 'cavalry'})]),
       ('oath_of_hamilcar', 'The Oath of Hamilcar', 'Admires a strong army; cannot forgive those who march into his lands.', 'largeArmy', 'invaders'), 'conqueror', B(1.4, 0.8, 0.8, 0.6, 1.0))
leader('alexander', 'macedon', 'Alexander the Great', ('undefeated', 'Undefeated', 'Units heal 10 more each turn, and units cost 10% less.', [OD(effect='healBonus', amount=10), OD(effect='costPercent', target='units', amount=-10)]),
       ('lord_of_asia', 'Lord of Asia', 'Respects a strong army; envies any ruler with a greater empire than his.', 'largeArmy', 'largeEmpire'), 'conqueror', B(1.6, 0.8, 0.8, 0.6, 0.9))
leader('cleopatra', 'egypt', 'Cleopatra', ('queen_of_the_nile', 'Queen of the Nile', '+3 gold and +1 amenity in the capital.', [OD(effect='yieldBonus', **{'yield': 'gold'}, amount=3, scope='capital'), OD(effect='amenityBonus', amount=1, scope='capital')]),
       ('ptolemaic_alliances', 'Ptolemaic Alliances', 'Likes rulers with many friends; looks down on those with a weak army.', 'manyFriends', 'weakArmy'), 'trader', B(0.8, 1.0, 1.2, 0.9, 1.3))
leader('vercingetorix', 'gaul', 'Vercingetorix', ('gergovia', 'Gergovia', 'Units heal 10 more each turn and melee units cost 10% less.', [OD(effect='healBonus', amount=10), OD(effect='costPercent', target='melee', amount=-10)]),
       ('free_gaul', 'A Free Gaul', 'Likes rulers who keep the peace; hates foreign soldiers in his lands.', 'peace', 'invaders'), 'conqueror', B(1.3, 0.7, 0.9, 0.9, 1.0))
leader('ateas', 'scythia', 'Ateas', ('lord_of_the_steppe', 'Lord of the Steppe', 'Cavalry units have +1 movement and +1 sight.', [OD(effect='moveBonus', amount=1, **{'class': 'cavalry'}), OD(effect='sightBonus', amount=1, **{'class': 'cavalry'})]),
       ('nomad_honour', 'Nomad\'s Honour', 'Respects rulers who keep their word; dislikes anyone who settles close to his herds.', 'keptPromises', 'settledNear'), 'explorer', B(1.3, 0.6, 0.8, 0.8, 1.0))
dump('leaders.json', 'leaders', L)

# ---------- Civs ----------
F = []
# The base civs in the theatre: their theatre leader and three uniques (base uniques they keep: legionary, hoplite, immortal, gaesatae).
for civ, ldr, uu in [('rome', 'caesar', ['legionary', 'triarii', 'quinquereme']), ('carthage', 'hannibal', ['war_elephant', 'sacred_band', 'numidian_cavalry']),
                     ('greece', 'pericles', ['hoplite', 'peltast', 'athenian_trireme']), ('persia', 'cyrus', ['immortal', 'scythed_chariot', 'takabara']),
                     ('egypt', 'cleopatra', ['machimoi', 'carian_mercenary', 'nile_war_galley']), ('gaul', 'vercingetorix', ['gaesatae', 'gallic_horseman', 'soldurii'])]:
    F.append(OD(op='change', id=civ, set=OD(leaders=[ldr], uniqueUnits=uu, cityNames=f'amed_{civ}')))
def civ(cid, name, adj, colours, trait, uu, bias):
    tid, tname, ttext, tfx = trait
    F.append(OD(id=cid, nameKey=T(f'faction.{cid}.name', name), adjectiveKey=T(f'faction.{cid}.adj', adj), colours=OD(primary=colours[0], secondary=colours[1]),
                leaders=[{'macedon': 'alexander', 'scythia': 'ateas'}[cid]], startBias=bias,
                trait=OD(id=tid, nameKey=T(f'trait.{tid}.name', tname), descriptionKey=T(f'trait.{tid}.text', ttext), effects=tfx),
                uniqueUnits=uu, uniqueBuildings=[], cityNames=f'amed_{cid}', tags=['historical', 'theatre']))
civ('macedon', 'Macedon', 'Macedonian', ('#7a2a6b', '#e9c46a'), ('hammer_and_anvil', 'Hammer and Anvil', 'Anti-cavalry units cost 20% less, and cavalry units cost 10% less.', [OD(effect='costPercent', target='anti_cavalry', amount=-20), OD(effect='costPercent', target='cavalry', amount=-10)]),
    ['sarissa_phalanx', 'hypaspist', 'companion_cavalry'], OD(terrain=['plains', 'grassland'], avoid=['desert']))
civ('scythia', 'The Scythians', 'Scythian', ('#b5651d', '#2f2a24'), ('people_of_the_horse', 'People of the Horse', 'Cavalry units cost 25% less, and every city gains +1 food.', [OD(effect='costPercent', target='cavalry', amount=-25), OD(effect='yieldBonus', **{'yield': 'food'}, amount=1)]),
    ['horse_archer', 'noble_lancer', 'scythian_axeman'], OD(terrain=['plains', 'grassland'], avoid=['desert', 'tundra']))
# H8: the look of each civ's cities (src/render/art/cityArt.js), by who founded them.
CITY_STYLE = {'gaul': 'northern', 'scythia': 'steppe'}
for f_ in F:
    (f_['set'] if f_.get('op') == 'change' else f_)['cityStyle'] = CITY_STYLE.get(f_['id'], 'mediterranean')
# Unit art (claude/atlas-unit-sprites-plan.md): the culture look of the two civs new to this theatre (the others keep base-ancient's).
LOOK = {'macedon': ('mediterranean', 'orthodox'), 'scythia': ('steppe', None)}
for f_ in F:
    if f_['id'] in LOOK:
        f_['look'] = LOOK[f_['id']][0]
        if LOOK[f_['id']][1]:
            f_['lookLater'] = OD(look=LOOK[f_['id']][1], **{'from': 'medieval'})
# Districts D4: the period's wonders and the civs' unique districts, buildings and improvements.
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from theatre_districts import add_theatre_districts
D4_FILES = add_theatre_districts('ancient', T, dump, F)
dump('factions.json', 'factions', F)

# ---------- City names ----------
N = OD(
    rome=['Roma', 'Ostia', 'Antium', 'Cumae', 'Neapolis', 'Capua', 'Tarentum', 'Brundisium', 'Ariminum', 'Arretium', 'Ravenna', 'Mediolanum', 'Verona', 'Aquileia', 'Placentia', 'Cremona'],
    carthage=['Qart-hadasht', 'Utica', 'Hippo', 'Hadrumetum', 'Leptis', 'Thapsus', 'Gades', 'Carthago Nova', 'Motya', 'Panormus', 'Lilybaeum', 'Caralis', 'Nora', 'Malaca', 'Ebusus', 'Tharros'],
    greece=['Athens', 'Corinth', 'Argos', 'Thebes', 'Megara', 'Delphi', 'Chalcis', 'Eretria', 'Miletus', 'Ephesus', 'Samos', 'Naxos', 'Byzantion', 'Taras', 'Cyrene', 'Neapolis'],
    macedon=['Pella', 'Aigai', 'Dion', 'Pydna', 'Amphipolis', 'Thessalonike', 'Philippi', 'Edessa', 'Beroea', 'Stagira', 'Olynthos', 'Methone', 'Kassandreia', 'Alexandria', 'Seleucia', 'Antioch'],
    persia=['Pasargadae', 'Persepolis', 'Susa', 'Ecbatana', 'Babylon', 'Anshan', 'Sardis', 'Gordion', 'Damascus', 'Arbela', 'Rhagae', 'Hecatompylos', 'Bactra', 'Opis', 'Tarsus', 'Ctesiphon'],
    egypt=['Memphis', 'Sais', 'Thebes', 'Heliopolis', 'Bubastis', 'Tanis', 'Naukratis', 'Pelusium', 'Abydos', 'Hermopolis', 'Elephantine', 'Edfu', 'Buto', 'Mendes', 'Alexandria', 'Canopus'],
    gaul=['Bibracte', 'Alesia', 'Gergovia', 'Avaricum', 'Cenabum', 'Lutetia', 'Lugdunum', 'Vesontio', 'Durocortorum', 'Samarobriva', 'Burdigala', 'Tolosa', 'Uxellodunum', 'Agedincum', 'Noviodunum', 'Mediolanum Santonum'],
    scythia=['Gelonus', 'Kamenskoe', 'Neapolis Scythica', 'Bilsk', 'Gerrhus', 'Exampaeus', 'Belsk', 'Elizavetovka', 'Olbia', 'Tyras', 'Tanais', 'Kerkinitis', 'Myrmekion', 'Nymphaion', 'Pantikapaion', 'Theodosia'],
)
dump('cityNames.json', 'cityNames', [OD(id=f'amed_{k}', names=v, tags=['theatre']) for k, v in N.items()])

# ---------- Minor powers ----------
MINORS = [
    ('syracuse', 'Syracuse', 'cultural', '#b98ad1', (34, 22), 'Syracusae', 3, ['spearman', 'archer', 'trireme'], 'The greatest of the Greek cities of Sicily, rich from grain and trade, ruled by a line of powerful tyrants.'),
    ('massalia', 'Massalia', 'mercantile', '#4fa3a5', (22, 9), 'Massalia', 2, ['spearman', 'archer'], 'A Greek colony at the mouth of the Rhone, trading wine and tin with the Gauls and a long friend of Rome.'),
    ('etruscans', 'The Etruscans', 'religious', '#c2593a', (28, 7), 'Velzna', 2, ['spearman', 'archer'], 'The league of Etruscan cities north of the Tiber, whose arts, augury and kings shaped early Rome.'),
    ('sparta', 'Sparta', 'militaristic', '#a63a2b', (44, 22), 'Sparta', 2, ['spearman', 'spearman'], 'The warrior city of Laconia, whose citizens did nothing but train for war.'),
    ('tyre', 'Tyre', 'mercantile', '#9c2f6b', (61, 29), 'Tyre', 2, ['spearman', 'archer'], 'The Phoenician mother city on its island fortress, mistress of the purple dye trade and founder of Carthage.'),
    ('rhodes', 'Rhodes', 'maritime', '#3b8ec0', (52, 22), 'Rhodos', 2, ['spearman', 'trireme'], 'A merchant island off Caria whose navy kept the eastern sea free of pirates.'),
    ('judea', 'Judea', 'religious', '#d9c36a', (61, 32), 'Jerusalem', 1, ['spearman'], 'A small kingdom in the hills around its temple at Jerusalem.'),
    ('armenia', 'Armenia', 'mercantile', '#8e6c3a', (72, 19), 'Tushpa', 2, ['spearman', 'horseman'], 'A highland kingdom between the empires, rich in horses and on the trade roads to the east.'),
    ('thrace', 'Thrace', 'militaristic', '#5f7d3a', (47, 12), 'Seuthopolis', 2, ['spearman', 'slinger'], 'The warlike tribes north of the Aegean, famed as light infantry and as mercenaries.'),
    ('numidia', 'Numidia', 'militaristic', '#c98a3b', (22, 23), 'Cirta', 2, ['horseman', 'spearman'], 'The horse peoples of the African uplands. Under Masinissa their cavalry decided the battle of Zama.'),
    ('celtiberians', 'The Celtiberians', 'militaristic', '#6d5a8c', (10, 12), 'Numantia', 2, ['swordsman', 'spearman'], 'The hill peoples of central Hispania, whose sword Rome copied and whose Numantia held out for twenty years.'),
]
GIFTS = {'sparta': ('spearman', 15), 'thrace': ('slinger', 12), 'numidia': ('horseman', 10), 'celtiberians': ('swordsman', 18)}
minors = []
for mid, name, mtype, colour, (c, r), city, size, units_, desc in MINORS:
    e = OD(id=mid, nameKey=T(f'minor.{mid}.name', name), descriptionKey=T(f'minor.{mid}.text', desc), type=mtype, colour=colour,
           cities=[OD(col=c, row=r, name=city, size=size, capital=True)], units=units_, techs=['bronze_working', 'archery'])
    if mid in GIFTS:
        e['gift'] = OD(unit=GIFTS[mid][0], every=GIFTS[mid][1])
    minors.append(e)
MINOR_STYLE = {'celtiberians': 'northern', 'thrace': 'northern', 'armenia': 'mediterranean', 'numidia': 'mediterranean'}
for m_ in minors:
    m_['cityStyle'] = MINOR_STYLE.get(m_['id'], 'mediterranean')
dump('minors.json', 'minors', minors)

# ---------- Period goals ----------
G = []
def goal(gid, civ_, points, cond, words, early=None):
    e = OD(id=gid, civ=civ_, points=points, condition=cond, textKey=T(f'goal.{gid}', words))
    if early:
        e['earlyBonus'] = OD(beforeYear=early[0], points=early[1])
    G.append(e)
# Each civ: a home goal it can reach on foot, then two harder ones. Islands (Sicily, Sardinia,
# Corsica, Crete, Cyprus, the Balearics) cannot be reached without carrying troops by sea, which
# the engine does not have yet, so no goal needs one (docs/DECISIONS.md, H5).
goal('amed_rome_italia', 'rome', 2, {'holdRegion': 'italia'}, 'Hold most of Italia.', (-264, 1))
goal('amed_rome_carthage', 'rome', 3, {'anyOf': [{'civGone': 'carthage'}, {'holdCity': {'capitalOf': 'carthage'}}]}, 'Carthage no longer exists, or its capital is Roman.', (-146, 1))
goal('amed_rome_provinces', 'rome', 2, {'holdRegions': 2, 'except': ['italia']}, 'Hold two regions beyond Italia.')
goal('amed_carthage_africa', 'carthage', 2, {'holdRegion': 'africa'}, 'Hold most of Africa, the Carthaginian homeland.', (-264, 1))
goal('amed_carthage_trade', 'carthage', 1, {'tradeRoutes': 4}, 'Run four trade routes at once.')
goal('amed_carthage_roma', 'carthage', 3, {'holdCity': {'capitalOf': 'rome'}}, 'Take Rome\'s capital.', (-200, 1))
goal('amed_greece_hellas', 'greece', 2, {'holdRegion': 'hellas'}, 'Hold most of Hellas.', (-404, 1))
goal('amed_greece_colonies', 'greece', 2, {'citiesFounded': 4, 'coastal': True}, 'Found four coastal colonies or cleruchies.')
goal('amed_greece_wonders', 'greece', 2, {'wonderBuilt': 2}, 'Build two wonders.')
goal('amed_macedon_home', 'macedon', 2, {'holdRegion': 'macedonia', 'share': 0.4}, 'Hold two fifths of Macedonia.', (-336, 1))
goal('amed_macedon_persia', 'macedon', 3, {'holdCity': {'capitalOf': 'persia'}}, 'Take the Persian capital.', (-330, 1))
goal('amed_macedon_hellas', 'macedon', 2, {'holdRegion': 'hellas'}, 'Hold most of Hellas.')
goal('amed_persia_home', 'persia', 2, {'allOf': [{'holdRegion': 'persis', 'share': 0.2}, {'holdRegion': 'media', 'share': 0.33}]}, 'Hold the Persian homeland: a fifth of Persis (mostly desert) and a third of Media.', (-380, 1))
goal('amed_persia_babylon', 'persia', 3, {'holdRegion': 'mesopotamia', 'share': 0.4}, 'Hold two fifths of Mesopotamia (Cyrus took Babylon in 539 BC).', (-400, 1))
goal('amed_persia_road', 'persia', 2, {'roadLink': {'from': 'capital', 'toRegion': 'asia'}}, 'The Royal Road from Susa to Sardis: join your capital by road to a city of yours in western Anatolia (Asia).')
goal('amed_egypt_lands', 'egypt', 3, {'allOf': [{'holdRegion': 'aegyptus'}, {'holdRegion': 'levant'}]}, 'Hold most of Aegyptus and of the Levant.', (-525, 1))
goal('amed_egypt_gold', 'egypt', 2, {'goldAtEnd': 'most'}, 'Have the most gold in the theatre at the end.')
goal('amed_egypt_never', 'egypt', 1, {'neverLost': ['Memphis', 'Sais']}, 'Never lose Memphis or Sais.')
goal('amed_gaul_gallia', 'gaul', 2, {'holdRegion': 'gallia', 'share': 0.9}, 'Hold nine tenths of Gallia.')
goal('amed_gaul_roma', 'gaul', 3, {'holdCity': {'capitalOf': 'rome'}}, 'Sack Rome\'s capital.', (-386, 1))
goal('amed_gaul_alps', 'gaul', 1, {'holdRegion': 'alpes'}, 'Hold the Alpine passes (most of the Alpes).')
goal('amed_scythia_steppe', 'scythia', 2, {'holdRegion': 'scythia', 'share': 0.75}, 'Hold three quarters of the Pontic steppe (Scythia).')
goal('amed_scythia_plunder', 'scythia', 3, {'plunder': 3}, 'Take three cities from your enemies.')
goal('amed_scythia_never', 'scythia', 1, {'neverLost': 'battles', 'region': 'scythia'}, 'Never lose a battle on the Pontic steppe.')
dump('goals.json', 'goals', G)

# ---------- The theatre ----------
CIVS = ['rome', 'carthage', 'greece', 'macedon', 'persia', 'egypt', 'gaul', 'scythia']
STARTS = OD(rome=(30, 12), carthage=(27, 23), greece=(44, 18), macedon=(44, 14), persia=(84, 35), egypt=(55, 35), gaul=(19, 3), scythia=(60, 5))
theatre = OD(id=THEATRE, nameKey=T(f'theatre.{THEATRE}.name', 'The Ancient Mediterranean, 600 BC'),
             introKey=T(f'theatre.{THEATRE}.intro', "The Mediterranean in 600 BC is a sea of rivals. Greek colonies dot every coast, Carthage guards the western trade, Egypt's Saite pharaohs look north, and Persia is about to rise in the east. Rome is still a small city of kings by the Tiber. Every power starts where it really began, and the sea is the road between them."),
             descriptionKey=T(f'theatre.{THEATRE}.text', 'Eight peoples of the ancient world found their first cities where history began them, among eleven minor powers. The age of Carthage, Athens, Alexander and Rome, from 600 BC to the death of Cleopatra in 30 BC.'),
             map='earth_mediterranean', dates=OD(start=-600, end=-30, yearsPerTurn=3), eras=OD(**{'from': 'ancient', 'to': 'classical'}),
             civs=CIVS, minors=[m[0] for m in MINORS], startStyle='tsl', starts=OD((k, OD(col=c, row=r)) for k, (c, r) in STARTS.items()),
             domination=OD(regionShare=0.6, turns=10))
dump('theatres.json', 'theatres', [theatre])
dump('victories.json', 'victories', [
    OD(id='historical', nameKey=T('victory.historical.name', 'Historical'), module='historical', enabled=True),
    OD(op='change', id='conquest', set=OD(enabled=False)), OD(op='change', id='science', set=OD(enabled=False)),
    OD(op='change', id='culture', set=OD(enabled=False)), OD(op='change', id='religious', set=OD(enabled=False)), OD(op='change', id='score', set=OD(enabled=False)),
    OD(id='domination', nameKey=T('victory.domination.name', 'Domination'), module='domination', enabled=True, params=OD(regionShare=0.6, turns=10)),
])

open(M + 'text/en-GB.json', 'w').write(json.dumps(OD([('contentType', 'text'), ('strings', text)]), indent=2, ensure_ascii=False) + '\n')
mod = OD(id='theatre-ancient-med', name='The Ancient Mediterranean, 600 BC', version='1.0.0', type='theatre', engine='>=0.1.0',
         description='Historical theatre: Rome, Carthage, Greece, Macedon, Persia, Egypt, the Gauls and the Scythians from 600 BC to 30 BC on the real Mediterranean, with eleven minor powers and three period goals for each civ.',
         dependsOn=['base-ancient', 'earth-maps'], loadAfter=[], incompatibleWith=[], options=[],
         files=['tuning.json', 'cityNames.json', 'units.json', 'ai/weights.json', 'leaders.json', 'factions.json', 'minors.json', 'theatres.json', 'goals.json', 'victories.json'] + D4_FILES + ['text/en-GB.json'] + (['skin/skin.json'] if os.path.exists(M + 'skin/skin.json') else []),
         credits='Original Atlas content, MIT licence. Map geography from Natural Earth (public domain). Unit and leader art composed from the Liberated Pixel Cup sprites (credits in each sprite descriptor) and drawn in code.')
open(M + 'mod.json', 'w').write(json.dumps(mod, indent=2, ensure_ascii=False) + '\n')
print('units', len(U), 'leaders', len(L), 'goals', len(G), 'minors', len(minors), 'text keys', len(text))
