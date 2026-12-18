# Historical theatres H6: Medieval Europe, 1066 to 1453 (docs/THEATRES.md 4.2).
# A theatre mod on base-ancient and earth-maps, as a historical setup in 1066. Re-runnable:
#   python3 tools/gen/theatre-medieval-europe.py
#
# Eleven civs start with their cities, borders, armies, techs, faiths and wars as they stood in
# 1066, among eleven minor powers, on the Europe map. Armies can embark (tuning.embark), so the
# year's two invasions of England can be played. Sources and the changes made to the first draft
# are in docs/theatres/medieval-europe-sources.md; balance reasoning in docs/DECISIONS.md.
# City positions come from tools/gen/theatre-medieval-europe.cities.json (snapped to the map).
# Every sentence is original wording in British English (no em or en dashes).
import json, os, collections
M = 'rules/theatre-medieval-europe/'
for d in ('text', 'art', 'skin', 'ai'):
    os.makedirs(M + d, exist_ok=True)
OD = collections.OrderedDict
text = {}
def T(k, v):
    text[k] = v
    return k
def dump(name, ctype, entries):
    lines = ['{', f'  "contentType": "{ctype}",', '  "entries": [', ',\n'.join('    ' + json.dumps(e, ensure_ascii=False) for e in entries), '  ]', '}', '']
    open(M + name, 'w').write('\n'.join(lines))
CITIES = json.load(open('tools/gen/theatre-medieval-europe.cities.json'))
THEATRE = 'medieval_europe'

# ---------- Unique units ----------
# On paper: each unique is the unit it replaces plus one edge worth roughly 10 to 15 per cent,
# at a cost to match (see docs/DECISIONS.md, H6).
U = []
def unit(uid, civ, name, desc, cls, era, strength, replaces, cost, moves=2, requires=None, abilities=None, tags=None, ranged=None, rng=None, domain='land', upkeep=None, sight=2):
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
    e['sight'] = sight
    e['sprite'] = f'unit.{uid}'
    U.append(e)
vs = lambda cls, amount: OD(effect='combatBonus', amount=amount, vs={'class': cls})
when = lambda amount, w: OD(effect='combatBonus', amount=amount, when=w)
vcity = lambda amount: OD(effect='combatBonus', amount=amount, vs={'city': True})
IRON = {'tech': 'metal_casting', 'resource': 'iron'}
KNIGHT = {'tech': 'stirrups', 'resource': 'horses'}
HORSE = {'tech': 'horseback_riding', 'resource': 'horses'}

# England
unit('longbowman', 'england', 'Longbowman', 'Archers with the tall yew bow, trained from boyhood: they shoot further and harder than any other archers of the age.',
     'ranged', 'medieval', 20, 'archer', 160, ranged=38, rng=2, requires={'tech': 'machinery'})
unit('huscarl', 'england', 'Huscarl', 'The professional household warriors of the English kings, fighting on foot with the great two-handed axe. +5 when defending.',
     'melee', 'medieval', 46, 'man_at_arms', 220, requires=IRON, abilities=[when(5, 'defending')], upkeep=2)
unit('hobelar', 'england', 'Hobelar', 'Lightly armed riders on small horses who rode to battle and fought on foot: fast, cheap, and needing no great horses.',
     'cavalry', 'medieval', 34, 'horseman', 75, moves=5, requires={'tech': 'horseback_riding'}, tags=['mounted'])
# France
unit('chevalier', 'france', 'Chevalier', 'The heavy armoured knights of France, whose charge was the most feared in Christendom.',
     'cavalry', 'medieval', 52, 'knight', 260, moves=4, requires=KNIGHT, tags=['mounted'], upkeep=3)
unit('sergeant', 'france', 'Sergeant', 'Spearmen raised by the communes of the royal towns, as at Bouvines: cheaper than pikemen and just as steady. +10 against cavalry.',
     'anti_cavalry', 'medieval', 41, 'pikeman', 170, requires={'tech': 'feudalism'}, abilities=[vs('cavalry', 10)])
unit('royal_trebuchet', 'france', 'Royal trebuchet', 'The great counterweight engines of the French kings, which battered down Château Gaillard. +10 against cities.',
     'siege', 'medieval', 35, 'trebuchet', 230, ranged=45, rng=2, requires={'tech': 'military_engineering'}, abilities=[vcity(10)], tags=['siege'])
# Holy Roman Empire
unit('imperial_knight', 'hre', 'Imperial knight', 'Knights of the empire, many of them ministeriales, unfree knights in the emperor\'s service. +5 when defending.',
     'cavalry', 'medieval', 48, 'knight', 240, moves=4, requires=KNIGHT, abilities=[when(5, 'defending')], tags=['mounted'], upkeep=3)
unit('teutonic_knight', 'hre', 'Teutonic knight', 'Brothers of the crusading order founded in 1190, fighting on foot in heavy mail. +5 when attacking.',
     'melee', 'medieval', 47, 'man_at_arms', 230, requires=IRON, abilities=[when(5, 'attacking')], upkeep=2)
unit('hanseatic_cog', 'hre', 'Hanseatic cog', 'The broad, high sided ship of the German trading towns: sturdy, slow, and hard to board.',
     'naval_melee', 'medieval', 34, 'trireme', 100, moves=3, requires={'tech': 'shipbuilding'}, domain='sea')
# Byzantium
unit('varangian_guard', 'byzantium', 'Varangian Guard', 'The emperor\'s Norse and English axemen, the most loyal soldiers in Constantinople. +5 when defending.',
     'melee', 'medieval', 48, 'man_at_arms', 240, requires=IRON, abilities=[when(5, 'defending')], upkeep=2)
unit('kataphraktos', 'byzantium', 'Kataphraktos', 'Armoured lancers on armoured horses: slower than knights but harder to stop.',
     'cavalry', 'medieval', 51, 'knight', 240, moves=3, requires=KNIGHT, tags=['mounted'], upkeep=3)
unit('dromon', 'byzantium', 'Dromon', 'The Byzantine war galley with its siphon of Greek fire, which burned enemy ships on the water. +10 against warships.',
     'naval_melee', 'classical', 32, 'trireme', 110, moves=3, requires={'tech': 'shipbuilding'}, abilities=[vs('naval_melee', 10)], domain='sea')
# Norway
unit('longship', 'norway', 'Longship', 'The shallow, fast ships of the Norse, rowed or sailed, which could land a warband on any beach.',
     'naval_melee', 'classical', 30, 'trireme', 80, moves=5, requires={'tech': 'sailing'}, domain='sea')
unit('hirdman', 'norway', 'Hirdman', 'A warrior of the king\'s hird, his sworn household. +5 when attacking.',
     'melee', 'classical', 37, 'swordsman', 100, requires={'tech': 'iron_working', 'resource': 'iron'}, abilities=[when(5, 'attacking')], upkeep=2)
unit('leidang', 'norway', 'Leidang levy', 'Freemen raised district by district for the king\'s ships: plentiful and cheap.',
     'anti_cavalry', 'classical', 26, 'spearman', 50, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10)])
# Scotland
unit('schiltron', 'scotland', 'Schiltron', 'A hedgehog of Scots pikemen, as at Falkirk and Bannockburn, that cavalry could not break. +15 against cavalry.',
     'anti_cavalry', 'medieval', 43, 'pikeman', 200, requires={'tech': 'feudalism'}, abilities=[vs('cavalry', 15)])
unit('galloglass', 'scotland', 'Galloglass', 'Heavily armed mercenaries from the Isles with axe and mail. +5 when attacking.',
     'melee', 'medieval', 47, 'man_at_arms', 225, requires=IRON, abilities=[when(5, 'attacking')], upkeep=2)
unit('border_reiver', 'scotland', 'Border reiver', 'Light riders of the Borders who raided and were gone before an army could catch them. +5 when attacking.',
     'cavalry', 'medieval', 33, 'horseman', 75, moves=5, requires={'tech': 'horseback_riding'}, abilities=[when(5, 'attacking')], tags=['mounted'])
# Castile and León
unit('jinete', 'castile', 'Jinete', 'Light horsemen with javelins, who learned to fight as the Moors did: the fastest riders in Iberia.',
     'cavalry', 'classical', 36, 'horseman', 85, moves=5, requires=HORSE, tags=['mounted'])
unit('knight_of_santiago', 'castile', 'Knight of Santiago', 'A brother of the military order of Saint James, sworn to the frontier. +5 when attacking.',
     'cavalry', 'medieval', 48, 'knight', 240, moves=4, requires=KNIGHT, abilities=[when(5, 'attacking')], tags=['mounted'], upkeep=3)
unit('concejo_militia', 'castile', 'Concejo militia', 'The militia of the frontier towns, defending what their charters gave them. +10 against cavalry, +5 when defending.',
     'anti_cavalry', 'medieval', 39, 'pikeman', 170, requires={'tech': 'feudalism'}, abilities=[vs('cavalry', 10), when(5, 'defending')])
# Hungary
unit('black_army', 'hungary', 'Black Army', 'The paid standing army of the Hungarian crown: drilled, well armed and always ready. +5 when attacking and defending.',
     'melee', 'medieval', 46, 'man_at_arms', 245, requires=IRON, abilities=[when(5, 'attacking'), when(5, 'defending')], upkeep=2)
unit('magyar_horse_archer', 'hungary', 'Magyar horse archer', 'Mounted archers in the steppe tradition of the first Magyars, shooting from the saddle.',
     'cavalry', 'classical', 20, 'archer', 100, moves=4, ranged=28, rng=2, requires={'tech': 'horseback_riding'}, tags=['mounted'])
unit('hussar', 'hungary', 'Hussar', 'Light lancers who raided and struck the flanks: lighter than knights, and faster.',
     'cavalry', 'medieval', 45, 'knight', 220, moves=5, requires=KNIGHT, tags=['mounted'], upkeep=2)
# Kievan Rus'
unit('druzhina', 'rus', 'Druzhina', 'The prince\'s armoured retinue, first Varangians, then Rus\' nobles, bred to fight the steppe riders. +10 against cavalry.',
     'cavalry', 'medieval', 48, 'knight', 240, moves=4, requires=KNIGHT, abilities=[vs('cavalry', 10)], tags=['mounted'], upkeep=3)
unit('black_hoods', 'rus', 'Black Hoods', 'Turkic riders who served the princes of Kiev on the steppe edge: scouts who can fight.',
     'recon', 'classical', 18, 'scout', 45, moves=4, tags=['mounted'])
unit('ushkuinik', 'rus', 'Ushkuinik', 'River raiders of Novgorod in light boats, quick to strike along any coast.',
     'naval_melee', 'classical', 28, 'trireme', 70, moves=4, requires={'tech': 'sailing'}, domain='sea')
# Seljuks
unit('ghulam', 'seljuks', 'Ghulam', 'The sultan\'s household horsemen, armoured archers bought young and raised to arms: they shoot and then charge.',
     'cavalry', 'medieval', 42, 'knight', 250, moves=4, ranged=36, rng=1, requires=KNIGHT, tags=['mounted'], upkeep=3)
unit('turkmen_raider', 'seljuks', 'Turkmen raider', 'Tribal horse archers of the Turkmen, who raided ahead of the sultan\'s army. +5 when attacking.',
     'cavalry', 'classical', 35, 'horseman', 80, moves=5, requires=HORSE, abilities=[when(5, 'attacking')], tags=['mounted'])
unit('naffatun', 'seljuks', 'Naffatun', 'Engineers who hurled naphtha at walls and siege engines. +10 against cities.',
     'siege', 'medieval', 30, 'trebuchet', 200, ranged=42, rng=2, requires={'tech': 'military_engineering'}, abilities=[vcity(10)], tags=['siege'])
# Poland
unit('polish_knight', 'poland', 'Polish knight', 'The armoured nobility of Poland, the rycerstwo. +5 when attacking.',
     'cavalry', 'medieval', 48, 'knight', 245, moves=4, requires=KNIGHT, abilities=[when(5, 'attacking')], tags=['mounted'], upkeep=3)
unit('pavise_crossbowman', 'poland', 'Pavise crossbowman', 'Crossbowmen behind a great standing shield, who could hold their ground against knights. +5 when defending.',
     'ranged', 'medieval', 24, 'archer', 160, ranged=34, rng=2, requires={'tech': 'machinery'}, abilities=[when(5, 'defending')])
unit('lithuanian_horse', 'poland', 'Lithuanian light horse', 'Riders from the forests of Lithuania, Poland\'s partner after 1385: they see far and move fast.',
     'recon', 'medieval', 20, 'scout', 45, moves=4, tags=['mounted'], sight=3)
dump('units.json', 'units', U)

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
E = lambda **k: OD(**k)
cost = lambda target, amount: E(effect='costPercent', target=target, amount=amount)
yb = lambda y, amount, scope=None: E(effect='yieldBonus', **{'yield': y}, amount=amount, **({'scope': scope} if scope else {}))
leader('william', 'england', 'William the Conqueror', ('conquerors_grip', 'The Conqueror\'s Grip', 'Melee units cost 15% less.', [cost('melee', -15)]),
       ('claims_across_the_sea', 'Claims Across the Sea', 'Admires a strong army; cannot abide a rival settling near his lands.', 'largeArmy', 'settledNear'), 'builder_conqueror', B(1.3, 0.8, 0.9, 0.8, 1.1))
leader('philip_augustus', 'france', 'Philip Augustus', ('bouvines', 'Bouvines', 'Cavalry units cost 15% less.', [cost('cavalry', -15)]),
       ('the_royal_domain', 'The Royal Domain', 'Likes rulers who keep the peace with him; hates foreign soldiers in France.', 'peace', 'invaders'), 'builder_conqueror', B(1.2, 0.9, 1.0, 0.9, 1.1))
leader('barbarossa', 'hre', 'Frederick Barbarossa', ('crusading_emperor', 'Crusading Emperor', 'Units heal 10 more each turn.', [E(effect='healBonus', amount=10)]),
       ('honor_imperii', 'Honour of the Empire', 'Respects a great empire; scorns rulers with few cities.', 'largeEmpire', 'fewCities'), 'conqueror', B(1.3, 0.9, 1.0, 0.9, 1.0))
leader('alexios', 'byzantium', 'Alexios I Komnenos', ('komnenian_diplomacy', 'Komnenian Diplomacy', '+3 gold in the capital.', [yb('gold', 3, 'capital')]),
       ('trust_no_latin', 'Trust No Latin', 'Likes rulers with many friends; despises surprise attacks.', 'manyFriends', 'surpriseWar'), 'trader', B(0.9, 1.0, 1.1, 1.1, 1.3))
leader('harald', 'norway', 'Harald Hardrada', ('raider_king', 'Raider King', 'Melee units cost 15% less.', [cost('melee', -15)]),
       ('the_english_crown', 'The English Crown', 'Respects a strong army; looks down on rulers with no fleet.', 'largeArmy', 'noNavy'), 'conqueror', B(1.5, 0.7, 0.7, 0.6, 1.0))
leader('robert_bruce', 'scotland', 'Robert the Bruce', ('bannockburn', 'Bannockburn', 'Anti-cavalry units cost 20% less.', [cost('anti_cavalry', -20)]),
       ('scotland_free', 'A Free Scotland', 'Likes rulers who keep the peace; hates foreign soldiers in his lands.', 'peace', 'invaders'), 'builder_conqueror', B(1.1, 0.9, 1.0, 0.9, 1.1))
leader('alfonso_vi', 'castile', 'Alfonso VI', ('emperor_of_all_spain', 'Emperor of All Spain', 'Cavalry units cost 15% less.', [cost('cavalry', -15)]),
       ('the_reconquest', 'The Reconquest', 'Respects a great empire; hates rulers who raze cities.', 'largeEmpire', 'razing'), 'conqueror', B(1.3, 0.8, 0.9, 1.0, 1.0))
leader('ladislaus', 'hungary', 'Ladislaus I', ('holy_king', 'The Holy King', '+2 faith and +2 production in the capital.', [yb('faith', 2, 'capital'), yb('production', 2, 'capital')]),
       ('defender_of_the_realm', 'Defender of the Realm', 'Likes rulers who keep their word; hates foreign soldiers in his lands.', 'keptPromises', 'invaders'), 'builder_conqueror', B(1.1, 0.9, 1.0, 1.1, 1.1))
leader('vladimir_monomakh', 'rus', 'Vladimir Monomakh', ('unifier_of_the_princes', 'Unifier of the Princes', 'Cities grow 10% faster.', [E(effect='growthPercent', amount=10)]),
       ('the_steppe_edge', 'The Steppe Edge', 'Respects a strong army; looks down on those with a weak one.', 'largeArmy', 'weakArmy'), 'builder', B(1.0, 1.0, 1.0, 1.0, 1.2))
leader('alp_arslan', 'seljuks', 'Alp Arslan', ('manzikert', 'Manzikert', 'Cavalry units cost 15% less.', [cost('cavalry', -15)]),
       ('tribute_and_borders', 'Tribute and Borders', 'Likes rulers who keep their word; dislikes anyone settling close to him.', 'keptPromises', 'settledNear'), 'conqueror', B(1.4, 0.8, 0.8, 1.1, 1.0))
leader('casimir', 'poland', 'Casimir the Great', ('poland_in_stone', 'Poland in Stone', 'Walls and castles cost 50% less.', [cost('walls', -50), cost('castle', -50)]),
       ('the_peacemaker', 'The Peacemaker', 'Likes rulers who keep the peace with him; despises surprise attacks.', 'peace', 'surpriseWar'), 'builder', B(0.9, 1.1, 1.1, 1.0, 1.3))
dump('leaders.json', 'leaders', L)

# ---------- Civs ----------
F = []
def civ(cid, name, adj, colours, ldr, trait, uu, bias):
    tid, tname, ttext, tfx = trait
    F.append(OD(id=cid, nameKey=T(f'faction.{cid}.name', name), adjectiveKey=T(f'faction.{cid}.adj', adj), colours=OD(primary=colours[0], secondary=colours[1]),
                leaders=[ldr], startBias=bias, trait=OD(id=tid, nameKey=T(f'trait.{tid}.name', tname), descriptionKey=T(f'trait.{tid}.text', ttext), effects=tfx),
                uniqueUnits=uu, uniqueBuildings=[], cityNames=f'mede_{cid}', tags=['historical', 'theatre']))
G_ = OD(terrain=['grassland', 'plains'], avoid=['desert'])
civ('england', 'England', 'English', ('#b22234', '#f2e6c9'), 'william', ('domesday', 'Domesday', '+1 gold in every city: the king knows what every manor is worth.', [yb('gold', 1)]), ['longbowman', 'huscarl', 'hobelar'], G_)
civ('france', 'France', 'French', ('#2b4c9b', '#e8c95a'), 'philip_augustus', ('royal_domain', 'The Royal Domain', '+2 production in the capital, and courthouses cost 50% less.', [yb('production', 2, 'capital'), cost('courthouse', -50)]), ['chevalier', 'sergeant', 'royal_trebuchet'], G_)
civ('hre', 'The Holy Roman Empire', 'Imperial', ('#d9b310', '#1b1b1b'), 'barbarossa', ('imperial_diets', 'Imperial Diets', '+1 culture in every city.', [yb('culture', 1)]), ['imperial_knight', 'teutonic_knight', 'hanseatic_cog'], G_)
civ('byzantium', 'Byzantium', 'Byzantine', ('#6b2a7a', '#e2c46a'), 'alexios', ('theme_system', 'The Theme System', 'Unit upkeep is 25% lower.', [E(effect='upkeepPercent', target='units', amount=-25)]), ['varangian_guard', 'kataphraktos', 'dromon'], G_)
civ('norway', 'Norway', 'Norwegian', ('#4a6e8c', '#f0f0f0'), 'harald', ('sea_kings', 'Sea Kings', 'Ships have +1 movement, and harbours cost 50% less.', [E(effect='moveBonus', amount=1, domain='sea'), cost('harbour', -50)]), ['longship', 'hirdman', 'leidang'], OD(terrain=['grassland', 'tundra'], avoid=['desert']))
civ('scotland', 'Scotland', 'Scottish', ('#1f4f8f', '#ffffff'), 'robert_bruce', ('highland_clans', 'The Highland Clans', 'Units heal 10 more each turn, and +1 food in every city.', [E(effect='healBonus', amount=10), yb('food', 1)]), ['schiltron', 'galloglass', 'border_reiver'], G_)
civ('castile', 'Castile and León', 'Castilian', ('#c8102e', '#f4d35e'), 'alfonso_vi', ('parias', 'Parias', 'Trade routes to other civs bring +3 gold (the tribute of the taifas).', [E(effect='tradeRouteYield', **{'yield': 'gold'}, amount=3, kind='foreign')]), ['jinete', 'knight_of_santiago', 'concejo_militia'], OD(terrain=['plains', 'grassland'], avoid=['tundra']))
civ('hungary', 'Hungary', 'Hungarian', ('#3c7a3c', '#d43f3a'), 'ladislaus', ('steppe_heritage', 'Steppe Heritage', 'Cavalry units cost 20% less.', [cost('cavalry', -20)]), ['black_army', 'magyar_horse_archer', 'hussar'], OD(terrain=['plains', 'grassland'], avoid=['tundra']))
civ('rus', 'Kievan Rus\'', 'Rus\'', ('#a0522d', '#f2e2b0'), 'vladimir_monomakh', ('route_to_the_greeks', 'The Route to the Greeks', 'Trade routes bring +2 gold, at home and abroad.', [E(effect='tradeRouteYield', **{'yield': 'gold'}, amount=2)]), ['druzhina', 'black_hoods', 'ushkuinik'], G_)
civ('seljuks', 'The Seljuk Turks', 'Seljuk', ('#1f7a6b', '#e8d8a8'), 'alp_arslan', ('turkmen_tribes', 'The Turkmen Tribes', 'Cavalry units have +1 movement.', [E(effect='moveBonus', amount=1, **{'class': 'cavalry'})]), ['ghulam', 'turkmen_raider', 'naffatun'], OD(terrain=['plains', 'desert'], avoid=['tundra']))
civ('poland', 'Poland', 'Polish', ('#dc143c', '#f5f5f5'), 'casimir', ('piast_crown', 'The Piast Crown', '+1 production in every city.', [yb('production', 1)]), ['polish_knight', 'pavise_crossbowman', 'lithuanian_horse'], G_)
# H8: the look of each civ's cities (src/render/art/cityArt.js), by who founded them.
CITY_STYLE = {'byzantium': 'mediterranean', 'castile': 'mediterranean', 'seljuks': 'mediterranean'}
for f_ in F:
    f_['cityStyle'] = CITY_STYLE.get(f_['id'], 'northern')
# Unit art (claude/atlas-unit-sprites-plan.md): which culture look's shared unit sheets each civ wears.
LOOK = {'byzantium': 'orthodox', 'rus': 'orthodox', 'norway': 'norse', 'seljuks': 'islamic'}
for f_ in F:
    f_['look'] = LOOK.get(f_['id'], 'latin')
# Districts D4: the period's wonders and the civs' unique districts, buildings and improvements.
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from theatre_districts import add_theatre_districts
D4_FILES = add_theatre_districts('medieval', T, dump, F)
dump('factions.json', 'factions', F)

# ---------- City names (for cities founded in play; the 1066 cities are named in the setup) ----------
N = OD(
    england=['Canterbury', 'Norwich', 'Bristol', 'Exeter', 'Chester', 'Durham', 'Oxford', 'Southampton', 'Carlisle', 'Calais', 'Bordeaux', 'Bayonne'],
    france=['Tours', 'Bourges', 'Amiens', 'Chartres', 'Lyon', 'Toulouse', 'Bordeaux', 'Poitiers', 'Troyes', 'Arras', 'Caen', 'Marseille'],
    hre=['Mainz', 'Trier', 'Aachen', 'Magdeburg', 'Regensburg', 'Augsburg', 'Nuremberg', 'Frankfurt', 'Lübeck', 'Hamburg', 'Vienna', 'Bremen'],
    byzantium=['Adrianople', 'Trebizond', 'Smyrna', 'Ephesus', 'Philadelphia', 'Dyrrachium', 'Corinth', 'Athens', 'Attaleia', 'Sinope', 'Caesarea', 'Iconium'],
    norway=['Bergen', 'Stavanger', 'Hamar', 'Tønsberg', 'Kirkjubøur', 'Reykjavík', 'Lerwick', 'Stornoway', 'Kaupang', 'Sarpsborg', 'Skien', 'Bodø'],
    scotland=['Perth', 'Dunfermline', 'St Andrews', 'Aberdeen', 'Stirling', 'Inverness', 'Dundee', 'Glasgow', 'Elgin', 'Roxburgh', 'Berwick', 'Ayr'],
    castile=['Ávila', 'Segovia', 'Salamanca', 'Valladolid', 'Oviedo', 'Lugo', 'Soria', 'Toledo', 'Cuenca', 'Córdoba', 'Jaén', 'Murcia'],
    hungary=['Veszprém', 'Győr', 'Buda', 'Eger', 'Nitra', 'Kolozsvár', 'Szeged', 'Zagreb', 'Pozsony', 'Várad', 'Temesvár', 'Kassa'],
    rus=['Pereyaslavl', 'Smolensk', 'Rostov', 'Suzdal', 'Vladimir', 'Galich', 'Turov', 'Pskov', 'Ryazan', 'Murom', 'Vladimir-Volynsky', 'Tmutarakan'],
    seljuks=['Rayy', 'Tabriz', 'Erzurum', 'Konya', 'Kayseri', 'Sivas', 'Malatya', 'Aleppo', 'Damascus', 'Edessa', 'Diyarbakır', 'Ahlat'],
    poland=['Poznań', 'Płock', 'Sandomierz', 'Łęczyca', 'Kalisz', 'Lublin', 'Opole', 'Gdańsk', 'Toruń', 'Lwów', 'Przemyśl', 'Wiślica'],
)
dump('cityNames.json', 'cityNames', [OD(id=f'mede_{k}', names=v, tags=['theatre']) for k, v in N.items()])

# ---------- Minor powers ----------
MINORS = [
    ('venice', 'Venice', 'mercantile', '#3b7fb5', ['man_at_arms', 'trireme'], 'The lagoon republic of the doges, growing rich on the trade of Constantinople.'),
    ('genoa', 'Genoa', 'maritime', '#c0392b', ['spearman', 'trireme'], 'A rising sea commune on the Ligurian coast, at war with Pisa over Sardinia.'),
    ('papal_states', 'The Papal States', 'religious', '#e8d8a0', ['spearman', 'archer'], 'The lands of the Pope round Rome, the heart of the Latin Church.'),
    ('normans', 'The Normans of Apulia', 'militaristic', '#8e4b2c', ['horseman', 'swordsman'], 'Robert Guiscard\'s adventurers, carving out a duchy in southern Italy and crossing to Sicily.'),
    ('aragon', 'Aragon', 'militaristic', '#e3a21a', ['spearman', 'swordsman'], 'A small Pyrenean kingdom, fighting the taifa of Zaragoza from the mountains.'),
    ('taifas', 'The Taifas of al-Andalus', 'mercantile', '#2e8b57', ['spearman', 'archer', 'horseman'], 'The rich and learned Muslim kingdoms of Iberia, which paid tribute to Castile for peace.'),
    ('bohemia', 'Bohemia', 'militaristic', '#9b3b3b', ['spearman', 'horseman'], 'The duchy of the Přemyslids, loyal allies of the emperor.'),
    ('pomeranians', 'The Pomeranians', 'mercantile', '#7a8c5a', ['spearman', 'archer'], 'Pagan Slavs of the Baltic coast with trading towns at Szczecin and Kołobrzeg.'),
    ('irish', 'The Irish Kingdoms', 'maritime', '#2e7d32', ['spearman', 'archer'], 'The kingdoms of Ireland, led by Leinster and the Norse town of Dublin with its fleet.'),
    ('welsh', 'The Welsh Kingdoms', 'militaristic', '#b8860b', ['archer', 'spearman'], 'Gwynedd and Powys in the hills of Wales, home of the longbow.'),
    ('fatimids', 'Fatimid Jerusalem', 'religious', '#5a9e6f', ['spearman', 'archer'], 'Jerusalem under the Fatimid caliphs of Egypt, holy to Christians, Jews and Muslims alike.'),
]
GIFTS = {'normans': ('horseman', 12), 'aragon': ('spearman', 15), 'bohemia': ('horseman', 15), 'welsh': ('archer', 12)}
minors = []
for mid, name, mtype, colour, units_, desc in MINORS:
    e = OD(id=mid, nameKey=T(f'minor.{mid}.name', name), descriptionKey=T(f'minor.{mid}.text', desc), type=mtype, colour=colour,
           cities=[OD(col=c['col'], row=c['row'], name=c['name'], size=c['size'], **({'capital': True} if c.get('capital') else {}), **({'buildings': ['walls', 'granary']} if c['size'] >= 4 else {})) for c in CITIES[mid]], units=units_)
    if mid in GIFTS:
        e['gift'] = OD(unit=GIFTS[mid][0], every=GIFTS[mid][1])
    minors.append(e)
MINOR_STYLE = {'venice': 'mediterranean', 'genoa': 'mediterranean', 'papal_states': 'mediterranean', 'normans': 'mediterranean', 'aragon': 'mediterranean', 'taifas': 'mediterranean', 'fatimids': 'mediterranean'}
for m_ in minors:
    m_['cityStyle'] = MINOR_STYLE.get(m_['id'], 'northern')
dump('minors.json', 'minors', minors)

# ---------- Faiths ----------
# The base game's invented faiths give way to the three founded before 1066.
rel = [OD(op='remove', id=r) for r in ['solar_way', 'starward_faith', 'grove_circle', 'flame_covenant', 'river_church', 'path_of_stone', 'sky_lodge', 'sea_communion']]
rel += [OD(id='catholic', nameKey=T('religion.catholic.name', 'The Latin Church'), colour='#e8c95a'),
        OD(id='orthodox', nameKey=T('religion.orthodox.name', 'The Orthodox Church'), colour='#7a4fb5'),
        OD(id='islam', nameKey=T('religion.islam.name', 'Islam'), colour='#2e8b57')]
dump('religions.json', 'religions', rel)

# ---------- Period goals ----------
# On paper: a homeland goal (2, often with an early bonus), a middle goal (2) and a hard goal (3);
# the strongest starting powers have the stiffest hard goals (docs/DECISIONS.md, H6).
GL = []
def goal(gid, civ_, points, cond, words, early=None):
    e = OD(id=gid, civ=civ_, points=points, condition=cond, textKey=T(f'goal.{gid}', words))
    if early:
        e['earlyBonus'] = OD(beforeYear=early[0], points=early[1])
    GL.append(e)
goal('mede_england_home', 'england', 2, {'holdRegion': 'anglia', 'share': 0.75}, 'Hold three quarters of England.', (1100, 1))
goal('mede_england_france', 'england', 2, {'allOf': [{'holdRegion': 'normannia'}, {'holdRegion': 'aquitania'}]}, 'Hold most of Normandy and of Aquitaine.')
goal('mede_england_war', 'england', 3, {'anyOf': [{'warWon': 'france'}, {'allOf': [{'holdRegion': 'cambria'}, {'holdRegion': 'scotia', 'share': 0.25}]}]}, 'Win a war against France, or hold most of Wales and a quarter of Scotland.')
goal('mede_france_home', 'france', 2, {'allOf': [{'holdRegion': 'francia', 'share': 0.75}, {'holdRegion': 'burgundia'}]}, 'Hold three quarters of Francia and most of Burgundy.', (1200, 1))
goal('mede_france_rouen', 'france', 2, {'holdCity': 'Rouen'}, 'Drive England out: take Rouen.', (1204, 1))
goal('mede_france_crusade', 'france', 3, {'anyOf': [{'holdCity': 'Jerusalem'}, {'holdCity': 'Antioch'}]}, 'Lead a crusade: take Jerusalem or Antioch.')
goal('mede_hre_home', 'hre', 2, {'allOf': [{'holdRegion': 'saxonia'}, {'holdRegion': 'franconia'}, {'holdRegion': 'bavaria'}]}, 'Hold most of Saxony, Franconia and Bavaria.', (1152, 1))
goal('mede_hre_italy', 'hre', 3, {'allOf': [{'holdRegion': 'lombardia', 'share': 0.75}, {'holdCity': 'Rome'}]}, 'Rule Italy: three quarters of Lombardy, and Rome.')
goal('mede_hre_cathedrals', 'hre', 2, {'wonderBuilt': 2}, 'Build two wonders (the great cathedrals of the empire).')
goal('mede_byzantium_home', 'byzantium', 2, {'allOf': [{'holdRegion': 'thracia'}, {'holdRegion': 'macedonia'}, {'holdRegion': 'graecia'}]}, 'Hold most of Thrace, Macedonia and Greece.', (1100, 1))
goal('mede_byzantium_never', 'byzantium', 2, {'neverLost': ['Constantinople']}, 'Never lose Constantinople.')
goal('mede_byzantium_anatolia', 'byzantium', 3, {'allOf': [{'holdRegion': 'anatolia'}, {'holdRegion': 'cappadocia'}]}, 'Hold most of western Anatolia and of Cappadocia.')
goal('mede_norway_home', 'norway', 2, {'holdRegion': 'norvegia', 'share': 0.4}, 'Hold two fifths of Norway (much of it mountain and forest).', (1100, 1))
goal('mede_norway_isles', 'norway', 2, {'holdRegion': 'insulae', 'share': 0.75}, 'Hold three quarters of the Isles (Orkney, Shetland and the Hebrides).')
goal('mede_norway_england', 'norway', 3, {'holdRegion': 'anglia', 'share': 0.2}, 'Hold a fifth of England, as Hardrada meant to.')
goal('mede_scotland_home', 'scotland', 2, {'holdRegion': 'scotia', 'share': 0.75}, 'Hold three quarters of Scotland.', (1124, 1))
goal('mede_scotland_isles', 'scotland', 2, {'holdRegion': 'insulae'}, 'Hold most of the Isles (Norway\'s until 1266).')
goal('mede_scotland_war', 'scotland', 3, {'warWon': 'england'}, 'Win a war against England.')
goal('mede_castile_home', 'castile', 2, {'allOf': [{'holdRegion': 'legio'}, {'holdRegion': 'castella'}]}, 'Hold most of León and Galicia, and of Castile.', (1085, 1))
goal('mede_castile_toledo', 'castile', 2, {'holdCity': 'Toledo'}, 'Take Toledo (Alfonso VI took it in 1085).', (1100, 1))
goal('mede_castile_andalus', 'castile', 3, {'holdRegion': 'al_andalus'}, 'Hold most of al-Andalus.')
goal('mede_hungary_home', 'hungary', 2, {'allOf': [{'holdRegion': 'hungaria'}, {'holdRegion': 'transilvania'}]}, 'Hold the Carpathian basin: most of Hungary and of Transylvania.', (1100, 1))
goal('mede_hungary_croatia', 'hungary', 2, {'holdRegion': 'croatia'}, 'Hold most of Croatia and Dalmatia.', (1102, 1))
goal('mede_hungary_war', 'hungary', 3, {'warWon': 'byzantium'}, 'Win a war against Byzantium.')
goal('mede_rus_home', 'rus', 2, {'neverLost': ['Kiev', 'Novgorod', 'Chernigov']}, 'Never lose Kiev, Novgorod or Chernigov.')
goal('mede_rus_trade', 'rus', 2, {'tradeRouteTo': 'Constantinople'}, 'The route from the Varangians to the Greeks: run a trade route to Constantinople.', (1150, 1))
goal('mede_rus_steppe', 'rus', 3, {'holdRegion': 'cumania'}, 'Hold most of the Pontic steppe.')
goal('mede_seljuks_home', 'seljuks', 2, {'allOf': [{'holdRegion': 'mesopotamia'}, {'holdRegion': 'armenia'}]}, 'Hold most of Mesopotamia and of Armenia.', (1071, 1))
goal('mede_seljuks_byzantium', 'seljuks', 2, {'anyOf': [{'holdCity': 'Nicaea'}, {'holdCity': 'Antioch'}]}, 'After Manzikert: take Nicaea or Antioch.', (1100, 1))
goal('mede_seljuks_jerusalem', 'seljuks', 3, {'holdCity': 'Jerusalem'}, 'Hold Jerusalem.')
goal('mede_poland_home', 'poland', 2, {'neverLost': ['Kraków', 'Gniezno', 'Wrocław']}, 'Never lose Kraków, Gniezno or Wrocław.')
goal('mede_poland_baltic', 'poland', 2, {'holdRegion': 'pomerania'}, 'Reach the Baltic: hold most of Pomerania.', (1124, 1))
goal('mede_poland_ruthenia', 'poland', 3, {'holdRegion': 'galicia_ruthenia'}, 'Hold most of Red Ruthenia.')
dump('goals.json', 'goals', GL)

# ---------- The 1066 setup ----------
UNITS = OD(
    england=[('Winchester', 'huscarl'), ('Winchester', 'huscarl'), ('London', 'archer'), ('Rouen', 'horseman'), ('York', 'spearman')],
    france=[('Paris', 'horseman'), ('Paris', 'spearman'), ('Orléans', 'horseman')],
    hre=[('Goslar', 'horseman'), ('Cologne', 'spearman'), ('Milan', 'swordsman'), ('Speyer', 'horseman')],
    byzantium=[('Constantinople', 'varangian_guard'), ('Constantinople', 'dromon'), ('Nicaea', 'horseman'), ('Antioch', 'spearman'), ('Thessaloniki', 'archer')],
    norway=[('Nidaros', 'hirdman'), ('Nidaros', 'hirdman'), ('Oslo', 'longship'), ('Kirkwall', 'leidang')],
    scotland=[('Scone', 'spearman'), ('Edinburgh', 'spearman'), ('Dumbarton', 'archer')],
    castile=[('León', 'horseman'), ('Burgos', 'spearman'), ('Zamora', 'swordsman')],
    hungary=[('Esztergom', 'magyar_horse_archer'), ('Székesfehérvár', 'horseman'), ('Pécs', 'spearman')],
    rus=[('Kiev', 'horseman'), ('Kiev', 'spearman'), ('Novgorod', 'ushkuinik'), ('Chernigov', 'horseman')],
    seljuks=[('Baghdad', 'turkmen_raider'), ('Ani', 'turkmen_raider'), ('Mosul', 'archer'), ('Baghdad', 'spearman')],
    poland=[('Kraków', 'horseman'), ('Gniezno', 'spearman'), ('Wrocław', 'spearman')],
)
TECHS = OD(england=['feudalism'], france=['stirrups'], hre=['stirrups', 'feudalism'], byzantium=['military_engineering', 'banking'], norway=['apprenticeship'],
           scotland=[], castile=['stirrups'], hungary=['stirrups'], rus=['banking'], seljuks=['stirrups', 'education'], poland=['feudalism'])
# A city of size 4 or more in 1066 has its walls and its granary (H9 playtest pass: big cities
# feed themselves at the start; see docs/DECISIONS.md).
HARBOURS = {'Constantinople'}  # fed by the grain fleets
setup_cities, setup_units = [], []
for cid in N:
    for c in CITIES[cid]:
        setup_cities.append(OD(civ=cid, name=c['name'], col=c['col'], row=c['row'], size=c['size'], **({'capital': True} if c.get('capital') else {}), buildings=(['walls', 'granary'] if c['size'] >= 4 else []) + (['harbour', 'lighthouse'] if c['name'] in HARBOURS else [])))
    where = {c['name']: c for c in CITIES[cid]}
    for city, utype in UNITS[cid]:
        setup_units.append(OD(civ=cid, type=utype, col=where[city]['col'], row=where[city]['row']))
CATHOLIC = ['england', 'france', 'hre', 'norway', 'scotland', 'castile', 'hungary', 'poland', 'venice', 'genoa', 'normans', 'aragon', 'bohemia', 'irish', 'welsh']
setup = OD(cities=setup_cities, units=setup_units, techs=TECHS,
           wars=[['norway', 'england'], ['seljuks', 'byzantium']], alliances=[['poland', 'rus'], ['hungary', 'hre']],
           religions=[OD(religion='catholic', founder='papal_states', holyCity='Rome', beliefs=['monastic_scribes', 'tithe'], followers=CATHOLIC),
                      OD(religion='orthodox', founder='byzantium', holyCity='Constantinople', beliefs=['choral_music', 'church_unity'], followers=['rus']),
                      OD(religion='islam', founder='seljuks', holyCity='Jerusalem', beliefs=['alms_houses', 'pilgrimage'], followers=['taifas', 'fatimids'])])
CIVS = list(N)
theatre = OD(id=THEATRE, nameKey=T(f'theatre.{THEATRE}.name', 'Medieval Europe, 1066'),
             introKey=T(f'theatre.{THEATRE}.intro', '1066 is the year three men claimed the English crown. The Latin West is fragmented into kingdoms bound by the Church, Byzantium holds the road to Asia against the Seljuk Turks, and in the north the last Viking kings still raid by sea. Within thirty years the First Crusade will set out for Jerusalem.'),
             descriptionKey=T(f'theatre.{THEATRE}.text', 'The year of Stamford Bridge and Hastings. Eleven powers of Latin, Orthodox and Muslim Europe start as they stood in 1066, with their cities, armies, faiths and wars, among eleven minor powers. Armies can take to the sea. The game ends in 1453, the year Constantinople fell.'),
             map='earth_europe', dates=OD(start=1066, end=1453, yearsPerTurn=3), eras=OD(**{'from': 'medieval', 'to': 'renaissance'}),
             civs=CIVS, minors=[m[0] for m in MINORS], startStyle='setup', setup=setup, domination=OD(regionShare=0.6, turns=10))
dump('theatres.json', 'theatres', [theatre])
dump('victories.json', 'victories', [
    OD(id='historical', nameKey=T('victory.historical.name', 'Historical'), module='historical', enabled=True),
    OD(op='change', id='conquest', set=OD(enabled=False)), OD(op='change', id='science', set=OD(enabled=False)),
    OD(op='change', id='culture', set=OD(enabled=False)), OD(op='change', id='score', set=OD(enabled=False)),
    OD(op='change', id='religious', set=OD(enabled=True)),
    OD(id='domination', nameKey=T('victory.domination.name', 'Domination'), module='domination', enabled=True, params=OD(regionShare=0.6, turns=10)),
])
# Armies at sea: every civ knows Shipbuilding in 1066, so any of them can embark from the start.
open(M + 'tuning.json', 'w').write(json.dumps(OD(contentType='tuning', set={'embark': OD(tech='shipbuilding', waters=['coast'], strength=10)}), indent=2) + '\n')
# The AI: as in the Ancient Mediterranean, sleeping settlers and builders look again each turn.
base_ai = {e['id']: e for e in json.load(open('rules/base-ancient/ai/weights.json'))['entries']}
econ = OD(base_ai['economy']['weights'])
econ['wakeCivilians'] = 1
dump('ai/weights.json', 'aiWeights', [OD(op='change', id='economy', set=OD(weights=econ))])

text['theatre.medieval_europe.short'] = 'Medieval Europe'
open(M + 'text/en-GB.json', 'w').write(json.dumps(OD([('contentType', 'text'), ('strings', text)]), indent=2, ensure_ascii=False) + '\n')
mod = OD(id='theatre-medieval-europe', name='Medieval Europe, 1066', version='1.0.0', type='theatre', engine='>=0.1.0',
         description='Historical theatre: eleven powers of medieval Europe as they stood in 1066, with their cities, armies, faiths and wars, among eleven minor powers, to 1453. Armies can embark, and the religious victory is on.',
         dependsOn=['base-ancient', 'earth-maps'], loadAfter=[], incompatibleWith=[], options=[],
         files=['tuning.json', 'cityNames.json', 'religions.json', 'units.json', 'ai/weights.json', 'leaders.json', 'factions.json', 'minors.json', 'theatres.json', 'goals.json', 'victories.json'] + D4_FILES + ['text/en-GB.json'] + (['skin/skin.json'] if os.path.exists(M + 'skin/skin.json') else []),
         credits='Original Atlas content, MIT licence. Map geography from Natural Earth (public domain). Unit and leader art composed from the Liberated Pixel Cup sprites (credits in each sprite descriptor) and drawn in code.')
open(M + 'mod.json', 'w').write(json.dumps(mod, indent=2, ensure_ascii=False) + '\n')
print('units', len(U), 'leaders', len(L), 'civs', len(F), 'goals', len(GL), 'minors', len(minors), 'cities', len(setup_cities), 'text keys', len(text))
