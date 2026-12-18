# Historical theatres H7: East Asia, 300 BC to AD 220 (docs/THEATRES.md 4.3).
# A theatre mod on base-ancient and earth-maps, as a historical setup in 300 BC. Re-runnable:
#   python3 tools/gen/theatre-east-asia.py
#
# The seven Warring States, the steppe peoples, Gojoseon and the Yayoi of Japan start with their
# cities, borders, armies and wars as they stood about 300 BC, among eight minor powers, on the
# East Asia map. The unification rule: the first civ to hold more than half of each of the seven
# heartland regions becomes an empire, with a new name and a free policy slot. Sources and the
# changes made to the first draft are in docs/theatres/east-asia-sources.md; balance reasoning
# in docs/DECISIONS.md. City positions come from tools/gen/theatre-east-asia.cities.json
# (snapped to the map from tools/gen/theatre-east-asia.places.json).
# Every sentence is original wording in British English (no em or en dashes).
import json, os, collections
M = 'rules/theatre-east-asia/'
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
CITIES = json.load(open('tools/gen/theatre-east-asia.cities.json'))
THEATRE = 'east_asia'

# ---------- Unique units ----------
# On paper: each unique is the unit it replaces plus one edge worth roughly 10 to 15 per cent,
# at a cost to match, or the same unit made cheaper (see docs/DECISIONS.md, H7).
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
IRON = {'tech': 'iron_working', 'resource': 'iron'}
HORSE = {'tech': 'horseback_riding', 'resource': 'horses'}
CHARIOT = {'tech': 'wheel', 'resource': 'horses'}

# Qin
unit('qin_crossbowman', 'qin', 'Qin crossbowman', 'The kneeling and standing crossbowmen who guard the front of the terracotta army: drilled to shoot in ranks. +5 when defending.',
     'ranged', 'classical', 18, 'archer', 70, ranged=29, rng=2, requires={'tech': 'archery'}, abilities=[when(5, 'defending')])
unit('qin_halberdier', 'qin', 'Qin halberdier', 'Conscripts with the dagger axe, promoted by the heads they took under Shang Yang\'s laws. +5 when attacking.',
     'anti_cavalry', 'ancient', 26, 'spearman', 65, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10), when(5, 'attacking')])
unit('qin_cavalry', 'qin', 'Qin cavalry', 'Light horsemen of the Qin armies, who rode round the flanks while the infantry held. +5 when attacking.',
     'cavalry', 'classical', 37, 'horseman', 85, moves=4, requires=HORSE, abilities=[when(5, 'attacking')], tags=['mounted'])
# Zhao
unit('zhao_horse_archer', 'zhao', 'Zhao horse archer', 'Riders in Hu trousers shooting from the saddle, after King Wuling\'s reform of 307 BC.',
     'cavalry', 'classical', 20, 'archer', 85, moves=4, ranged=26, rng=2, requires={'tech': 'horseback_riding'}, tags=['mounted'])
unit('zhao_halberdier', 'zhao', 'Zhao halberdier', 'The halberd men who held Handan\'s walls. +5 when defending.',
     'anti_cavalry', 'ancient', 26, 'spearman', 65, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10), when(5, 'defending')])
unit('yanmen_garrison', 'zhao', 'Yanmen garrison', 'Border troops of the Yanmen and Dai commanderies, posted to stop the steppe raiders. +10 against cavalry.',
     'melee', 'classical', 35, 'swordsman', 95, requires=IRON, abilities=[vs('cavalry', 10)])
# Chu
unit('chu_chariot', 'chu', 'Chu war chariot', 'The great chariots of the southern kingdom, still the pride of its nobles. +5 when attacking.',
     'cavalry', 'ancient', 30, 'chariot', 70, moves=3, requires=CHARIOT, abilities=[when(5, 'attacking')], tags=['mounted'])
unit('chu_armoured_infantry', 'chu', 'Chu armoured infantry', 'Swordsmen in lacquered leather from the largest state of the age: cheaper than any rival\'s, and many of them.',
     'melee', 'classical', 34, 'swordsman', 75, requires=IRON)
unit('yangtze_warboat', 'chu', 'Yangtze war boat', 'River and lake boats of the Chu fleets, quick along the great river and its lakes.',
     'naval_melee', 'ancient', 25, 'trireme', 65, moves=4, requires={'tech': 'sailing'}, domain='sea')
# Qi
unit('jiji', 'qi', 'Jiji', 'The skilled strikers of Qi, paid by the head they took: deadly, and costly to keep. +5 when attacking.',
     'melee', 'classical', 38, 'swordsman', 100, requires=IRON, abilities=[when(5, 'attacking')], upkeep=2)
unit('qi_crossbowman', 'qi', 'Qi crossbowman', 'Qi\'s crossbows won the first battle they are known in, at Maling in 341 BC.',
     'ranged', 'classical', 17, 'archer', 65, ranged=29, rng=2, requires={'tech': 'archery'})
unit('fire_ox', 'qi', 'Fire oxen', 'Oxen with blades on their horns and burning reeds on their tails, as Tian Dan loosed on the Yan camp at Jimo. +15 when attacking.',
     'cavalry', 'ancient', 26, 'chariot', 65, moves=3, requires={'tech': 'wheel'}, abilities=[when(15, 'attacking')], tags=['mounted'])
# Wei
unit('wu_zu', 'wei', 'Wu Zu', 'The picked armoured infantry of Wei, chosen by test: they marched a hundred li in a day with armour, crossbow and three days\' food.',
     'melee', 'classical', 37, 'swordsman', 110, moves=3, requires=IRON, upkeep=2)
unit('wei_chariot', 'wei', 'Wei chariot', 'Chariots of the central plain, where the ground is flat and open. +5 when defending.',
     'cavalry', 'ancient', 29, 'chariot', 65, moves=3, requires=CHARIOT, abilities=[when(5, 'defending')], tags=['mounted'])
unit('dyke_engineer', 'wei', 'Dyke engineers', 'Engineers of the Yellow River plain who knew how to turn water against walls. +10 against cities.',
     'siege', 'classical', 23, 'catapult', 125, ranged=35, rng=2, requires={'tech': 'mathematics'}, abilities=[vcity(10)], tags=['siege'])
# Hann
unit('hann_crossbowman', 'hann', 'Hann crossbowman', 'The strongest crossbows of the age were said to come from Hann. They shoot harder than any other.',
     'ranged', 'classical', 17, 'archer', 75, ranged=32, rng=2, requires={'tech': 'archery'})
unit('hann_swordsman', 'hann', 'Hann swordsman', 'Hann\'s iron swords from the forges of the Yingchuan valley. +5 when attacking.',
     'melee', 'classical', 36, 'swordsman', 95, requires=IRON, abilities=[when(5, 'attacking')])
unit('shangdang_scout', 'hann', 'Shangdang scout', 'Hill men of the Shangdang uplands, who watched the passes for Qin\'s armies.',
     'recon', 'ancient', 14, 'scout', 35, moves=3, sight=3)
# Yan
unit('yan_border_cavalry', 'yan', 'Yan border cavalry', 'Riders of the northern marches, who drove the Donghu back a thousand li. +10 against cavalry.',
     'cavalry', 'classical', 36, 'horseman', 85, moves=4, requires=HORSE, abilities=[vs('cavalry', 10)], tags=['mounted'])
unit('wall_garrison', 'yan', 'Liaodong wall garrison', 'Spearmen of the long northern wall, which ended at Xiangping: cheap to keep. +5 when defending.',
     'anti_cavalry', 'ancient', 25, 'spearman', 55, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10), when(5, 'defending')])
unit('yue_yi_assault', 'yan', 'Yue Yi\'s assault troops', 'The shock infantry that followed Yue Yi into Linzi in 284 BC. +10 against cities.',
     'melee', 'classical', 35, 'swordsman', 100, requires=IRON, abilities=[vcity(10)])
# Xiongnu
unit('steppe_horse_archer', 'xiongnu', 'Steppe horse archer', 'Every man of the steppe was a mounted archer, raised on horseback from boyhood. Needs no horses resource.',
     'cavalry', 'classical', 18, 'archer', 80, moves=4, ranged=25, rng=2, requires={'tech': 'horseback_riding'}, tags=['mounted'])
unit('noble_lancer', 'xiongnu', 'Noble lancer', 'The armoured riders of the chanyu\'s own clans, who charged once the archers had done their work.',
     'cavalry', 'classical', 40, 'horseman', 95, moves=4, requires=HORSE, tags=['mounted'], upkeep=2)
unit('steppe_raider', 'xiongnu', 'Steppe raider', 'Bands that struck the border towns and were gone before an army came. +5 when attacking.',
     'recon', 'ancient', 18, 'scout', 45, moves=4, abilities=[when(5, 'attacking')], tags=['mounted'])
# Gojoseon
unit('bronze_dagger_warrior', 'gojoseon', 'Bronze dagger warrior', 'Warriors with the slender bronze dagger of the Korean peninsula, the mark of Gojoseon\'s lords.',
     'melee', 'ancient', 23, 'warrior', 45)
unit('yemaek_archer', 'gojoseon', 'Yemaek archer', 'Archers of the Ye and Maek peoples, famed for their bows. +5 when defending.',
     'ranged', 'ancient', 16, 'archer', 60, ranged=25, rng=2, requires={'tech': 'archery'}, abilities=[when(5, 'defending')])
unit('hillfort_militia', 'gojoseon', 'Hill fort militia', 'Spearmen of the walled hills round Wanggeom. +5 when defending.',
     'anti_cavalry', 'ancient', 25, 'spearman', 55, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10), when(5, 'defending')])
# Wa (the Yayoi)
unit('bronze_spearman', 'wa', 'Bronze spearman', 'Yayoi warriors with the broad bronze spear, a weapon and a sign of rank.',
     'anti_cavalry', 'ancient', 27, 'spearman', 60, requires={'tech': 'bronze_working'}, abilities=[vs('cavalry', 10)])
unit('moat_guard', 'wa', 'Moated village guard', 'Defenders of the double moats and palisades of villages like Yoshinogari. +10 when defending.',
     'melee', 'ancient', 20, 'warrior', 45, abilities=[when(10, 'defending')])
unit('sea_canoe', 'wa', 'Sea canoe', 'Large dugout canoes with planked sides that crossed the strait to Korea.',
     'naval_melee', 'ancient', 22, 'trireme', 50, moves=4, requires={'tech': 'sailing'}, domain='sea')
dump('units.json', 'units', U)

# ---------- Leaders ----------
# Leaders are the defining figure of each power across the whole period, as in Medieval Europe;
# where that figure lived after 300 BC (Ying Zheng, Modu, Jun, Himiko) it is said in the sources doc.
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
leader('ying_zheng', 'qin', 'Ying Zheng', ('standardiser', 'The Standardiser', '+2 production in the capital, and unit upkeep is 15% lower (one measure, one coin, one axle width).', [yb('production', 2, 'capital'), E(effect='upkeepPercent', target='units', amount=-15)]),
       ('all_under_heaven', 'All Under Heaven', 'Admires a strong army; cannot abide a rival settling near his lands.', 'largeArmy', 'settledNear'), 'conqueror', B(1.4, 0.9, 0.8, 0.6, 1.0))
leader('wuling', 'zhao', 'King Wuling', ('hu_clothing', 'Hu Clothing', 'Cavalry units cost 15% less.', [cost('cavalry', -15)]),
       ('frontier_king', 'Frontier King', 'Respects a strong army; looks down on those with a weak one.', 'largeArmy', 'weakArmy'), 'conqueror', B(1.3, 0.9, 0.9, 0.7, 1.0))
leader('huai', 'chu', 'King Huai', ('vast_realm', 'Vast Realm', 'Cities grow 10% faster.', [E(effect='growthPercent', amount=10)]),
       ('betrayed_by_qin', 'Betrayed by Qin', 'Likes rulers who keep their word; despises surprise attacks.', 'keptPromises', 'surpriseWar'), 'builder_conqueror', B(1.1, 0.9, 1.0, 0.9, 1.1))
leader('min_of_qi', 'qi', 'King Min', ('jixia_patronage', 'Jixia Patronage', '+2 science and +2 gold in the capital (the scholars of the Jixia Academy).', [yb('science', 2, 'capital'), yb('gold', 2, 'capital')]),
       ('hegemon_of_the_east', 'Hegemon of the East', 'Respects a great empire; scorns rulers with few cities.', 'largeEmpire', 'fewCities'), 'trader', B(1.0, 1.1, 1.0, 0.9, 1.2))
leader('xiang_of_wei', 'wei', 'King Xiang of Wei', ('wuzu_drill', 'Wu Zu Drill', 'Melee units cost 15% less.', [cost('melee', -15)]),
       ('shifting_alliances', 'Shifting Alliances', 'Likes rulers with many friends; hates foreign soldiers in his lands.', 'manyFriends', 'invaders'), 'builder_conqueror', B(1.2, 1.0, 0.9, 0.8, 1.1))
leader('xiang_of_hann', 'hann', 'King Xiang of Hann', ('royal_title', 'The Royal Title', 'Walls cost 50% less, and +2 gold in the capital.', [cost('walls', -50), yb('gold', 2, 'capital')]),
       ('survivor', 'The Survivor', 'Likes rulers who keep the peace with him; hates foreign soldiers in his lands.', 'peace', 'invaders'), 'builder', B(0.9, 1.1, 1.1, 1.0, 1.3))
leader('zhao_of_yan', 'yan', 'King Zhao of Yan', ('golden_terrace', 'The Golden Terrace', 'Units heal 10 more each turn, and +1 culture in every city (the talent he gathered).', [E(effect='healBonus', amount=10), yb('culture', 1)]),
       ('revenge_on_qi', 'Revenge on Qi', 'Likes rulers who keep their word; cannot abide a rival settling near his lands.', 'keptPromises', 'settledNear'), 'builder_conqueror', B(1.2, 0.9, 1.0, 0.8, 1.1))
leader('modu', 'xiongnu', 'Modu Chanyu', ('ten_thousand_riders', 'Ten Thousand Riders', 'Cavalry units have +1 movement.', [E(effect='moveBonus', amount=1, **{'class': 'cavalry'})]),
       ('tribute_or_war', 'Tribute or War', 'Respects a strong army; looks down on those with a weak one.', 'largeArmy', 'weakArmy'), 'conqueror', B(1.6, 0.6, 0.7, 0.6, 1.0))
leader('jun', 'gojoseon', 'King Jun', ('bronze_dagger_lords', 'Bronze Dagger Lords', '+1 production in every city.', [yb('production', 1)]),
       ('wary_of_exiles', 'Wary of Exiles', 'Likes rulers who keep the peace with him; dislikes anyone settling close to him.', 'peace', 'settledNear'), 'builder', B(0.9, 1.0, 1.1, 1.0, 1.3))
leader('himiko', 'wa', 'Himiko', ('shaman_queen', 'Shaman Queen', '+2 faith and +2 culture in the capital.', [yb('faith', 2, 'capital'), yb('culture', 2, 'capital')]),
       ('seal_of_the_emperor', 'Seal of the Emperor', 'Admires a great empire; looks down on rulers with no fleet.', 'largeEmpire', 'noNavy'), 'builder', B(0.8, 1.0, 1.2, 1.2, 1.2))
dump('leaders.json', 'leaders', L)

# ---------- Civs ----------
F = []
def civ(cid, name, adj, colours, ldr, trait, uu, bias):
    tid, tname, ttext, tfx = trait
    F.append(OD(id=cid, nameKey=T(f'faction.{cid}.name', name), adjectiveKey=T(f'faction.{cid}.adj', adj), colours=OD(primary=colours[0], secondary=colours[1]),
                leaders=[ldr], startBias=bias, trait=OD(id=tid, nameKey=T(f'trait.{tid}.name', tname), descriptionKey=T(f'trait.{tid}.text', ttext), effects=tfx),
                uniqueUnits=uu, uniqueBuildings=[], cityNames=f'easia_{cid}', tags=['historical', 'theatre']))
G_ = OD(terrain=['grassland', 'plains'], avoid=['desert'])
civ('qin', 'Qin', 'Qin', ('#1b1b1b', '#c0392b'), 'ying_zheng', ('shang_yang_laws', 'The Laws of Shang Yang', '+1 production in every city.', [yb('production', 1)]), ['qin_crossbowman', 'qin_halberdier', 'qin_cavalry'], G_)
civ('zhao', 'Zhao', 'Zhao', ('#2e6b3a', '#e8d8a0'), 'wuling', ('northern_commanderies', 'The Northern Commanderies', 'Units heal 10 more each turn.', [E(effect='healBonus', amount=10)]), ['zhao_horse_archer', 'zhao_halberdier', 'yanmen_garrison'], G_)
civ('chu', 'Chu', 'Chu', ('#8e2b8e', '#f2d16b'), 'huai', ('land_of_rivers', 'Land of Rivers', '+1 food in every city.', [yb('food', 1)]), ['chu_chariot', 'chu_armoured_infantry', 'yangtze_warboat'], OD(terrain=['grassland'], avoid=['desert']))
civ('qi', 'Qi', 'Qi', ('#1f5f9f', '#f0e6c8'), 'min_of_qi', ('salt_and_iron', 'Salt and Iron', '+1 gold in every city.', [yb('gold', 1)]), ['jiji', 'qi_crossbowman', 'fire_ox'], G_)
civ('wei', 'Wei', 'Wei', ('#c87f0a', '#2b2b2b'), 'xiang_of_wei', ('li_kui_reforms', 'The Reforms of Li Kui', '+1 food and +1 science in the capital.', [yb('food', 1, 'capital'), yb('science', 1, 'capital')]), ['wu_zu', 'wei_chariot', 'dyke_engineer'], G_)
civ('hann', 'Hann', 'Hann', ('#b33a3a', '#e0e0e0'), 'xiang_of_hann', ('forges_of_yingchuan', 'The Forges of Yingchuan', 'Ranged units cost 20% less.', [cost('ranged', -20)]), ['hann_crossbowman', 'hann_swordsman', 'shangdang_scout'], G_)
civ('yan', 'Yan', 'Yan', ('#3f8fb0', '#f5f0dc'), 'zhao_of_yan', ('the_northern_wall', 'The Northern Wall', 'Walls cost 50% less.', [cost('walls', -50)]), ['yan_border_cavalry', 'wall_garrison', 'yue_yi_assault'], G_)
civ('xiongnu', 'The Xiongnu', 'Xiongnu', ('#8b5a2b', '#e8c873'), 'modu', ('the_horse_peoples', 'The Horse Peoples', 'Cavalry units cost 20% less.', [cost('cavalry', -20)]), ['steppe_horse_archer', 'noble_lancer', 'steppe_raider'], OD(terrain=['plains'], avoid=['tundra']))
civ('gojoseon', 'Gojoseon', 'Gojoseon', ('#4a7a9a', '#f2f2f2'), 'jun', ('dangun_legend', 'The Legend of Dangun', '+1 culture in every city.', [yb('culture', 1)]), ['bronze_dagger_warrior', 'yemaek_archer', 'hillfort_militia'], G_)
civ('wa', 'Wa', 'Wa', ('#c94f7c', '#fff6e8'), 'himiko', ('wet_rice', 'Wet Rice', '+1 food in every city, and harbours cost 50% less.', [yb('food', 1), cost('harbour', -50)]), ['bronze_spearman', 'moat_guard', 'sea_canoe'], G_)
# H8: the look of each civ's cities (src/render/art/cityArt.js), by who founded them.
CITY_STYLE = {'xiongnu': 'steppe'}
for f_ in F:
    f_['cityStyle'] = CITY_STYLE.get(f_['id'], 'east_asian')
# Unit art (claude/atlas-unit-sprites-plan.md): which culture look's shared unit sheets each civ wears.
LOOK = {'xiongnu': 'steppe', 'gojoseon': 'east_sea', 'wa': 'east_sea'}
for f_ in F:
    f_['look'] = LOOK.get(f_['id'], 'chinese')
# Districts D4: the period's wonders and the civs' unique districts, buildings and improvements.
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from theatre_districts import add_theatre_districts
D4_FILES = add_theatre_districts('east_asia', T, dump, F)
dump('factions.json', 'factions', F)

# ---------- City names (for cities founded in play; the 300 BC cities are named in the setup) ----------
N = OD(
    qin=['Yueyang', 'Lantian', 'Shanggui', 'Didao', 'Langzhong', 'Jiangzhou', 'Yan', 'Fuling', 'Yuyang', 'Xianyang Gong', 'Lishan', 'Jiuyuan'],
    zhao=['Wu\'an', 'Lin', 'Xingtai', 'Bairen', 'Dongwu', 'Juyang', 'Yanmen', 'Pingyi', 'Zhongmou', 'Wuyuan', 'Lishi', 'Guangping'],
    chu=['Ruyin', 'Shou', 'Jiangling', 'Linxiang', 'Qianzhong', 'Yiling', 'Xiangyang', 'Juchao', 'Guangling', 'Lanling', 'Wuchang', 'Yuzhang'],
    qi=['Gaomi', 'Pingyin', 'Liaocheng', 'Jibei', 'Zhucheng', 'Bohai', 'Licheng', 'Dongping', 'Yexian', 'Huangxian', 'Pingyuan', 'Lecheng'],
    wei=['Puyang', 'Wenxian', 'Shanyang', 'Huaiqing', 'Puban', 'Fenyin', 'Chengao', 'Yangwu', 'Suanzao', 'Waihuang', 'Dingtao', 'Ji\'an'],
    hann=['Yiyang', 'Ruzhou', 'Wuyang', 'Fangcheng', 'Duanshi', 'Pingyang', 'Zhangzi', 'Yewang', 'Hejian', 'Huanyuan', 'Chengju', 'Jiaxian'],
    yan=['Yuyang', 'Youbeiping', 'Shanggu', 'Liaoxi', 'Zhuojun', 'Dongyuan', 'Wuzhong', 'Lingzhi', 'Jicheng', 'Tushan', 'Wuyang', 'Juyong'],
    xiongnu=['Longcheng', 'Dailin', 'Fanyang Camp', 'Yin Shan', 'Tuqi Camp', 'Luntai', 'Jushi', 'Kelan', 'Xiutu', 'Hunye', 'Qilian', 'Juyan'],
    gojoseon=['Hwangju', 'Haeju', 'Pyeongsan', 'Anak', 'Gaema', 'Hamheung', 'Okjeo', 'Jangnyeon', 'Seohae', 'Bupyeong', 'Hanam', 'Bukcheong'],
    wa=['Ito', 'Matsura', 'Izumo', 'Kibi', 'Tsukushi', 'Tsushima', 'Iki', 'Kawachi', 'Harima', 'Tanba', 'Ki', 'Owari'],
)
dump('cityNames.json', 'cityNames', [OD(id=f'easia_{k}', names=v, tags=['theatre']) for k, v in N.items()])

# ---------- Minor powers ----------
MINORS = [
    ('zhongshan', 'Zhongshan', 'militaristic', '#6d8a3a', ['swordsman', 'chariot'], 'A rich small kingdom of Di origin, squeezed by Zhao: its king fled in 301 BC and Lingshou fell in 296.'),
    ('song', 'Song', 'mercantile', '#b5893b', ['spearman', 'archer'], 'An old and wealthy state on the plain, whose conquest by Qi in 286 BC alarmed every court.'),
    ('lu', 'Lu', 'cultural', '#9b6fb0', ['spearman', 'archer'], 'The small state of Confucius at Qufu, keeper of the old rites of Zhou.'),
    ('zhou', 'The Zhou Royal Domain', 'religious', '#d9c36a', ['spearman', 'archer'], 'All that is left of the Zhou kings: Luoyang and its temples, honoured by all and obeyed by none.'),
    ('yue', 'The Yue Peoples', 'maritime', '#2e8b8b', ['spearman', 'trireme'], 'Boat peoples of the south-east coast and the far south, scattered after Chu broke the old Yue kingdom.'),
    ('dian', 'Dian', 'mercantile', '#c9a227', ['spearman', 'horseman'], 'A Bronze Age kingdom on Lake Dian in Yunnan, rich in bronze and in cowrie shells.'),
    ('yemaek', 'The Yemaek', 'militaristic', '#7a5c3c', ['archer', 'horseman'], 'Farming and herding peoples of Manchuria, from whom Buyeo will grow.'),
    ('qiang', 'The Qiang', 'militaristic', '#8a7a5a', ['horseman', 'archer'], 'Herders of the Tibetan edge, a trouble to every Chinese dynasty for four hundred years.'),
]
GIFTS = {'zhongshan': ('swordsman', 15), 'yemaek': ('archer', 12), 'qiang': ('horseman', 12)}
minors = []
for mid, name, mtype, colour, units_, desc in MINORS:
    e = OD(id=mid, nameKey=T(f'minor.{mid}.name', name), descriptionKey=T(f'minor.{mid}.text', desc), type=mtype, colour=colour,
           cities=[OD(col=c['col'], row=c['row'], name=c['name'], size=c['size'], **({'capital': True} if c.get('capital') else {})) for c in CITIES[mid]], units=units_)
    if mid in GIFTS:
        e['gift'] = OD(unit=GIFTS[mid][0], every=GIFTS[mid][1])
    minors.append(e)
MINOR_STYLE = {'yemaek': 'steppe', 'qiang': 'steppe'}
for m_ in minors:
    m_['cityStyle'] = MINOR_STYLE.get(m_['id'], 'east_asian')
dump('minors.json', 'minors', minors)

# ---------- Faiths and schools ----------
# The base game's invented faiths give way to the teachings of the age. The Ru (the school of
# Confucius) is already taught at Qufu in 300 BC; the others can be founded in play.
rel = [OD(op='remove', id=r) for r in ['solar_way', 'starward_faith', 'grove_circle', 'flame_covenant', 'river_church', 'path_of_stone', 'sky_lodge', 'sea_communion']]
rel += [OD(id='ru', nameKey=T('religion.ru.name', 'The Ru (Confucian) Teaching'), colour='#c0392b'),
        OD(id='dao', nameKey=T('religion.dao.name', 'The Way (Daoism)'), colour='#2c3e50'),
        OD(id='buddhism', nameKey=T('religion.buddhism.name', 'Buddhism'), colour='#e67e22'),
        OD(id='kami', nameKey=T('religion.kami.name', 'The Way of the Kami'), colour='#e84393'),
        OD(id='tengri', nameKey=T('religion.tengri.name', 'Tengri'), colour='#3d7ebf')]
dump('religions.json', 'religions', rel)

# ---------- Period goals ----------
# On paper: a homeland goal (2, usually with an early bonus), a middle goal (2) and a hard goal
# (3). Qin, the strongest start, has the stiffest hard goal: the whole heartland, which is also
# the unification rule. The small and remote powers have hard goals they can reach without
# conquering a Warring State (docs/DECISIONS.md, H7).
GL = []
def goal(gid, civ_, points, cond, words, early=None):
    e = OD(id=gid, civ=civ_, points=points, condition=cond, textKey=T(f'goal.{gid}', words))
    if early:
        e['earlyBonus'] = OD(beforeYear=early[0], points=early[1])
    GL.append(e)
HEARTLAND = ['guanzhong', 'zhao_lands', 'jianghan', 'qi_lands', 'liang', 'yingchuan', 'youyan']
goal('easia_qin_home', 'qin', 2, {'allOf': [{'holdRegion': 'guanzhong'}, {'holdRegion': 'shu'}]}, 'Hold most of Guanzhong and of Ba and Shu.', (-250, 1))
goal('easia_qin_ying', 'qin', 2, {'holdCity': 'Ying'}, 'Take Ying, the capital of Chu (Bai Qi took it in 278 BC).', (-270, 1))
goal('easia_qin_all', 'qin', 3, {'allOf': [{'holdRegion': r} for r in HEARTLAND]}, 'All under heaven: hold most of every one of the seven heartland regions.')
goal('easia_zhao_home', 'zhao', 2, {'neverLost': ['Handan']}, 'Never lose Handan.')
goal('easia_zhao_lingshou', 'zhao', 2, {'allOf': [{'holdCity': 'Lingshou'}, {'holdRegion': 'ordos'}]}, 'Take Lingshou from Zhongshan and hold most of the Ordos.', (-290, 1))
goal('easia_zhao_steppe', 'zhao', 3, {'warWon': 'xiongnu'}, 'Win a war against the Xiongnu.')
goal('easia_chu_home', 'chu', 2, {'allOf': [{'holdRegion': 'jianghan'}, {'neverLost': ['Ying']}]}, 'Hold most of Jianghan and never lose Ying.')
goal('easia_chu_most', 'chu', 2, {'cities': 'most'}, 'The largest state: hold the most cities at the end.')
goal('easia_chu_xianyang', 'chu', 3, {'holdCity': 'Xianyang'}, 'Take Xianyang, the capital of Qin.')
goal('easia_qi_home', 'qi', 2, {'holdRegion': 'qi_lands', 'share': 0.75}, 'Hold three quarters of Shandong.', (-250, 1))
goal('easia_qi_song', 'qi', 2, {'allOf': [{'holdCity': 'Shangqiu'}, {'neverLost': ['Linzi']}]}, 'Take Shangqiu, the capital of Song, and never lose Linzi.', (-286, 1))
goal('easia_qi_academy', 'qi', 3, {'allOf': [{'wonderBuilt': 1}, {'goldAtEnd': 'most'}]}, 'Build a wonder and end with the most gold of any power.')
goal('easia_wei_home', 'wei', 2, {'neverLost': ['Daliang']}, 'Never lose Daliang.')
goal('easia_wei_liang', 'wei', 2, {'allOf': [{'holdRegion': 'liang'}, {'holdCity': 'Anyi'}]}, 'Hold most of Liang, and Anyi.', (-250, 1))
goal('easia_wei_battles', 'wei', 3, {'battlesWon': 30}, 'Win thirty battles.')
goal('easia_hann_home', 'hann', 2, {'neverLost': ['Xinzheng']}, 'Survive: never lose Xinzheng.')
goal('easia_hann_luoyang', 'hann', 2, {'holdCity': 'Luoyang'}, 'Take Luoyang, the city of the Zhou kings.', (-256, 1))
goal('easia_hann_qin', 'hann', 3, {'warWon': 'qin'}, 'Win a war against Qin.')
goal('easia_yan_home', 'yan', 2, {'holdRegion': 'youyan', 'share': 0.75}, 'Hold three quarters of Youyan.', (-280, 1))
goal('easia_yan_liaodong', 'yan', 2, {'holdRegion': 'liaodong'}, 'Hold the new frontier: most of Liaodong, against Gojoseon.')
goal('easia_yan_linzi', 'yan', 3, {'holdCity': 'Linzi'}, 'Revenge on Qi: take Linzi, as Yue Yi did in 284 BC.')
goal('easia_xiongnu_home', 'xiongnu', 2, {'allOf': [{'holdRegion': 'ordos'}, {'holdRegion': 'hetao'}]}, 'Hold most of the Ordos and of the Yin Mountains.', (-250, 1))
goal('easia_xiongnu_raids', 'xiongnu', 2, {'plunder': 3}, 'Raid the settled lands: take three cities.')
goal('easia_xiongnu_battles', 'xiongnu', 3, {'battlesWon': 30}, 'Ten thousand riders: win thirty battles.')
goal('easia_gojoseon_home', 'gojoseon', 2, {'neverLost': ['Wanggeom']}, 'Never lose Wanggeom.')
goal('easia_gojoseon_trade', 'gojoseon', 2, {'tradeRoutes': 3}, 'Trade with the Chinese states: run three trade routes.')
goal('easia_gojoseon_liao', 'gojoseon', 3, {'allOf': [{'holdRegion': 'liaodong'}, {'holdRegion': 'liaoxi'}]}, 'Take back the old lands: hold most of Liaodong and of Liaoxi.')
goal('easia_wa_home', 'wa', 2, {'allOf': [{'holdRegion': 'kyushu', 'share': 0.75}, {'neverLost': ['Yoshinogari']}]}, 'Hold three quarters of Kyushu and never lose Yoshinogari.', (-200, 1))
goal('easia_wa_honshu', 'wa', 2, {'allOf': [{'holdRegion': 'west_honshu'}, {'holdRegion': 'kinai'}]}, 'Spread the rice fields east: hold most of western Honshu and of Kinai.')
goal('easia_wa_korea', 'wa', 3, {'holdRegion': 'jin_korea'}, 'Cross the strait: hold most of southern Korea.')
dump('goals.json', 'goals', GL)

# ---------- The 300 BC setup ----------
UNITS = OD(
    qin=[('Xianyang', 'qin_crossbowman'), ('Xianyang', 'qin_halberdier'), ('Yong', 'swordsman'), ('Chengdu', 'spearman'), ('Shangjun', 'horseman')],
    zhao=[('Handan', 'zhao_halberdier'), ('Jinyang', 'zhao_horse_archer'), ('Yunzhong', 'zhao_horse_archer'), ('Dai', 'horseman')],
    chu=[('Ying', 'chu_chariot'), ('Ying', 'chu_armoured_infantry'), ('Chen', 'spearman'), ('Wu', 'yangtze_warboat'), ('Wan', 'spearman')],
    qi=[('Linzi', 'jiji'), ('Linzi', 'qi_crossbowman'), ('Jimo', 'spearman')],
    wei=[('Daliang', 'wu_zu'), ('Anyi', 'spearman'), ('Ye', 'archer')],
    hann=[('Xinzheng', 'hann_crossbowman'), ('Xinzheng', 'spearman'), ('Shangdang', 'archer')],
    yan=[('Ji', 'yan_border_cavalry'), ('Xiadu', 'spearman'), ('Xiangping', 'wall_garrison')],
    xiongnu=[('Linhu', 'steppe_horse_archer'), ('Linhu', 'steppe_horse_archer'), ('Loufan', 'steppe_horse_archer'), ('Loufan', 'steppe_raider')],
    gojoseon=[('Wanggeom', 'bronze_dagger_warrior'), ('Wanggeom', 'archer'), ('Imdun', 'spearman')],
    wa=[('Yoshinogari', 'moat_guard'), ('Na', 'bronze_spearman'), ('Karako', 'warrior')],
)
# Every power knows the ancient techs (the start era is classical). The Warring States add iron,
# coin and the Hundred Schools; the steppe adds riding; Korea and Japan are still in bronze.
WS = ['iron_working', 'currency', 'philosophy']
TECHS = OD(qin=WS + ['horseback_riding', 'engineering'], zhao=WS + ['horseback_riding'], chu=WS + ['shipbuilding'], qi=WS + ['mathematics'],
           wei=WS + ['construction'], hann=WS + ['mathematics'], yan=WS + ['horseback_riding'], xiongnu=['horseback_riding'], gojoseon=[], wa=[])
setup_cities, setup_units = [], []
for cid in N:
    for c in CITIES[cid]:
        setup_cities.append(OD(civ=cid, name=c['name'], col=c['col'], row=c['row'], size=c['size'], **({'capital': True} if c.get('capital') else {}), buildings=(['walls'] if c['size'] >= 4 else [])))
    where = {c['name']: c for c in CITIES[cid]}
    for city, utype in UNITS[cid]:
        setup_units.append(OD(civ=cid, type=utype, col=where[city]['col'], row=where[city]['row']))
setup = OD(cities=setup_cities, units=setup_units, techs=TECHS,
           wars=[['qin', 'chu'], ['yan', 'gojoseon'], ['zhao', 'xiongnu']], alliances=[['wei', 'qi'], ['zhao', 'wei']],
           religions=[OD(religion='ru', founder='lu', holyCity='Qufu', beliefs=['monastic_scribes', 'tithe'], followers=['lu', 'qi'])])
CIVS = list(N)
NAMES = OD((c, T(f'empire.{c}', 'The Qin Dynasty' if c == 'qin' else f'Great {name}')) for c, name in [('qin', 'Qin'), ('zhao', 'Zhao'), ('chu', 'Chu'), ('qi', 'Qi'), ('wei', 'Wei'), ('hann', 'Hann'), ('yan', 'Yan'), ('xiongnu', 'Xiongnu'), ('gojoseon', 'Joseon'), ('wa', 'Wa')])
unification = OD(regions=HEARTLAND, nameKey=T('empire.east_asia', 'The Empire'), names=NAMES, effects=[OD(effect='freePolicySlot', slot='wildcard', amount=1)])
theatre = OD(id=THEATRE, nameKey=T(f'theatre.{THEATRE}.name', 'East Asia, 300 BC'),
             introKey=T(f'theatre.{THEATRE}.intro', "About 300 BC, China is divided among seven kingdoms that have fought for two centuries, each with mass armies of iron and crossbows. In the west, Qin's harsh laws have made it the strongest. On the northern steppe the horse peoples gather, Gojoseon holds the north of Korea, and the first rice farmers have crossed to Japan. Whoever unites the seven heartlands will found an empire."),
             descriptionKey=T(f'theatre.{THEATRE}.text', 'The last century of the Warring States. Seven kingdoms of China, the steppe riders, Gojoseon and the Yayoi of Japan start as they stood about 300 BC, among eight minor powers. Whoever first holds all seven heartland regions becomes an empire, with a new name and a free policy slot. The game ends about AD 220, when the Han dynasty fell.'),
             map='earth_east_asia', dates=OD(start=-300, end=220, yearsPerTurn=4), eras=OD(**{'from': 'classical', 'to': 'medieval'}),
             civs=CIVS, minors=[m[0] for m in MINORS], startStyle='setup', setup=setup, domination=OD(regionShare=0.6, turns=10), unification=unification)
dump('theatres.json', 'theatres', [theatre])
dump('victories.json', 'victories', [
    OD(id='historical', nameKey=T('victory.historical.name', 'Historical'), module='historical', enabled=True),
    OD(op='change', id='conquest', set=OD(enabled=False)), OD(op='change', id='science', set=OD(enabled=False)),
    OD(op='change', id='culture', set=OD(enabled=False)), OD(op='change', id='score', set=OD(enabled=False)),
    OD(op='change', id='religious', set=OD(enabled=False)),
    OD(id='domination', nameKey=T('victory.domination.name', 'Domination'), module='domination', enabled=True, params=OD(regionShare=0.6, turns=10)),
])
# Armies at sea: Sailing is an ancient tech every power knows, so the Korea Strait can be crossed from the start.
open(M + 'tuning.json', 'w').write(json.dumps(OD(contentType='tuning', set={'embark': OD(tech='sailing', waters=['coast'], strength=8)}), indent=2) + '\n')
# The AI: as in the other theatres, sleeping settlers and builders look again each turn.
base_ai = {e['id']: e for e in json.load(open('rules/base-ancient/ai/weights.json'))['entries']}
econ = OD(base_ai['economy']['weights'])
econ['wakeCivilians'] = 1
dump('ai/weights.json', 'aiWeights', [OD(op='change', id='economy', set=OD(weights=econ))])

text['theatre.east_asia.short'] = 'East Asia'
open(M + 'text/en-GB.json', 'w').write(json.dumps(OD([('contentType', 'text'), ('strings', text)]), indent=2, ensure_ascii=False) + '\n')
mod = OD(id='theatre-east-asia', name='East Asia, 300 BC', version='1.0.0', type='theatre', engine='>=0.1.0',
         description='Historical theatre: the Warring States, the steppe, Gojoseon and the Yayoi as they stood about 300 BC, among eight minor powers, to AD 220. The first to hold all seven heartland regions becomes an empire.',
         dependsOn=['base-ancient', 'earth-maps'], loadAfter=[], incompatibleWith=[], options=[],
         files=['tuning.json', 'cityNames.json', 'religions.json', 'units.json', 'ai/weights.json', 'leaders.json', 'factions.json', 'minors.json', 'theatres.json', 'goals.json', 'victories.json'] + D4_FILES + ['text/en-GB.json'] + (['skin/skin.json'] if os.path.exists(M + 'skin/skin.json') else []),
         credits='Original Atlas content, MIT licence. Map geography from Natural Earth (public domain). Unit and leader art composed from the Liberated Pixel Cup sprites (credits in each sprite descriptor) and drawn in code.')
open(M + 'mod.json', 'w').write(json.dumps(mod, indent=2, ensure_ascii=False) + '\n')
print('units', len(U), 'leaders', len(L), 'civs', len(F), 'goals', len(GL), 'minors', len(minors), 'cities', len(setup_cities), 'text keys', len(text))
