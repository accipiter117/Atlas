#!/usr/bin/env python3
# The French army of 1815 for the Sprite Forge (December 2026, Matthew: expand the French to match
# the British, with their own uniques). Adds the French parts to the shared Napoleonic libraries
# (forge/voxel/parts/line-infantry, line-cavalry, field-gun, gun-limber) and writes 13 unit models,
# each copied from its British counterpart (so it keeps the same animations) with French parts,
# colours and text.
#
#   python3 tools/gen/napoleonic-french.py
#   node tools/gen/forge-voxel.mjs --only napoleonic-french-<unit>     (for each unit)
#
# British unit                 French unit
#   line infantryman             line fusilier (already made)
#   grenadier                    line grenadier: red plume, cords and epaulettes
#   light infantryman            chasseur of light infantry: all-blue coat, green plume and epaulettes
#   Highlander                   Old Guard grenadier: bearskin with the brass eagle plate
#   rifleman                     voltigeur: yellow collar and plume, yellow epaulettes
#   line officer                 line officer (already made)
#   sapper and miner             sapeur: bearskin, full beard, white apron, an axe on his back
#   heavy dragoon                cuirassier: steel helmet and breastplate
#   light dragoon                chasseur a cheval: green, red facings, shako
#   hussar                       hussar: sky blue, white cords
#   9-pounder (+ limbered)       Gribeauval 8-pounder, olive green split trail (+ limbered, train driver)
#   gunners, horse artilleryman  foot and horse artillery
#
# Each new part is derived from the nearest existing one (copied, then shapes changed or added).
# Original designs after the uniforms of 1815, not copies of any artwork. MIT.
import copy, json, os

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
PARTS = os.path.join(REPO, 'forge', 'voxel', 'parts')
MODELS = os.path.join(REPO, 'forge', 'voxel', 'models')


def load(name):
    p = os.path.join(PARTS, name + '.json')
    text = open(p, encoding='utf8').read()
    d = json.loads(text)
    ascii_ = json.dumps(d, indent=1, ensure_ascii=False) + '\n' != text
    return d, p, ascii_


def save(lib):
    d, p, ascii_ = lib
    with open(p, 'w', encoding='utf8') as f:
        f.write(json.dumps(d, indent=1, ensure_ascii=ascii_) + '\n')


def E(cx, cy, cz, rx, ry, rz, c, clip=None):
    s = {'ell': [cx, cy, cz, rx, ry, rz], 'c': c}
    if clip: s['clip'] = clip
    return s


def R(x0, y0, z0, x1, y1, z1, r, c):
    return {'rod': [x0, y0, z0, x1, y1, z1], 'r': r, 'c': c}


def BX(x0, y0, z0, x1, y1, z1, c, r=0.3):
    return {'rbox': [x0, y0, z0, x1, y1, z1], 'r': r, 'c': c}


def part(name, text, pieces):
    return {'name': name, 'text': text, 'pieces': pieces}


def derive(src, name, text, edit):
    """A copy of src with a new name and text; edit(shapes_by_bone) changes it in place."""
    p = copy.deepcopy(src)
    p['name'] = name
    p['text'] = text
    edit({pc['bone']: pc['shapes'] for pc in p['pieces']}, p)
    return p


def translate(shapes, dx, dy, dz):
    out = []
    for s in copy.deepcopy(shapes):
        for k in ('ell', 'rod', 'rbox'):
            if k in s:
                v = s[k]
                v[0] += dx; v[1] += dy; v[2] += dz
                if k != 'ell':
                    v[3] += dx; v[4] += dy; v[5] += dz
        if 'clip' in s:
            for a, d in (('x', dx), ('y', dy), ('z', dz)):
                if a in s['clip']:
                    s['clip'][a] = [s['clip'][a][0] + d, s['clip'][a][1] + d]
        out.append(s)
    return out


def r3(v):
    return round(v, 3)


# ------------------------------------------------------------------ infantry

def infantry():
    lib = load('line-infantry')
    P = lib[0]['parts']

    # Shakos: the 1812 shako with a tall plume and cords in the company colour.
    def shako(plume, cords, band=None):
        def edit(b, p):
            s = b['head']
            s[:] = [x for x in s if not (x.get('c') == 'h' and x.get('ell', [0])[0] == 3.35)]  # the pompom
            if band:
                s.append(R(0.9, 0.5, 42.82, 0.9, 0.5, 43.18, 2.99, band))
            s += [R(3.3, 0.5, 43.2, 3.2, 0.5, 44.0, 0.22, plume), E(3.2, 0.5, 45.3, 0.36, 0.4, 1.5, plume), E(3.12, 0.5, 47.0, 0.28, 0.32, 0.8, plume)]
            if cords:
                s += [R(3.72, -1.9, 39.7, 3.88, 0.5, 39.2, 0.15, cords), R(3.88, 0.5, 39.2, 3.72, 2.9, 39.7, 0.15, cords),
                      R(3.7, -1.9, 39.7, 3.2, -2.6, 37.9, 0.13, cords), E(3.1, -2.7, 37.5, 0.3, 0.3, 0.5, cords)]
        return edit
    base = P['headgear']['shako-1812']
    P['headgear']['shako-1812-red'] = derive(base, 'French shako, red plume', 'The 1812 shako of a grenadier or gunner: a tall red plume and red cords.', shako('h', 'g'))
    P['headgear']['shako-1812-green'] = derive(base, 'French shako, green plume', 'The 1812 shako of a light infantry chasseur: a tall green plume and white cords.', shako('r', 'k'))
    P['headgear']['shako-1812-yellow'] = derive(base, 'French shako, yellow plume', 'The 1812 shako of a voltigeur: a tall yellow plume and yellow cords.', shako('r', 'r'))

    # Bearskins: the Guard grenadier's (brass eagle plate, red plume, white cords) and the sapeur's (no plate).
    def bearskin(plate):
        s = [R(0.9, 0.5, 38.4, 0.9, 0.5, 40.0, 2.9, 'a')]
        for k, z in enumerate((40.0, 41.4, 42.8, 44.2)):
            rr = 3.15 - 0.08 * k
            s.append(E(0.8, 0.5, z, rr, rr - 0.1, 1.0, 'a'))
        s += [E(0.6, 0.5, 45.3, 2.85, 2.75, 1.0, 'a'), E(0.3, 0.5, 45.9, 2.2, 2.1, 0.7, 'a')]
        s += [E(1.6 + 0.9 * (k % 2), -1.6 + 1.05 * k, 42.6 + 0.7 * (k % 3), 1.0, 0.9, 1.1, 'a') for k in range(5)]
        s += [E(-1.8, 0.5, 45.2, 0.4, 1.0, 1.0, 'g'), R(-1.85, -0.5, 45.2, -1.85, 1.5, 45.2, 0.16, 'k'), R(-1.85, 0.5, 44.2, -1.85, 0.5, 46.2, 0.16, 'k')]
        s += [R(0.5, 3.35, 41.0, 0.4, 3.4, 45.6, 0.45, 'h'), E(0.4, 3.45, 46.2, 0.55, 0.55, 0.75, 'h')]
        s += [R(3.3, -1.9, 41.2, 3.6, 0.5, 40.4, 0.16, 'k'), R(3.6, 0.5, 40.4, 3.3, 2.9, 41.2, 0.16, 'k'), R(3.2, -2.1, 41.2, 2.6, -2.6, 38.4, 0.14, 'k'), E(2.5, -2.7, 38.0, 0.32, 0.32, 0.5, 'k')]
        s += [E(3.25, -1.95, 39.0, 0.3, 0.32, 0.32, 'R'), E(3.25, 2.95, 39.0, 0.3, 0.32, 0.32, 'R'), R(3.15, -1.8, 39.0, 2.5, -2.3, 36.4, 0.24, 'R'), R(3.15, 2.8, 39.0, 2.5, 3.3, 36.4, 0.24, 'R')]
        if plate:
            s += [BX(3.45, -0.9, 39.4, 3.95, 1.9, 42.4, 'R', 0.25), E(3.98, 0.5, 41.0, 0.12, 0.75, 0.85, 'T'), E(3.98, 0.5, 39.9, 0.12, 0.35, 0.3, 'P')]
        return [{'bone': 'head', 'shapes': [{k: (list(map(r3, v)) if isinstance(v, list) else v) for k, v in x.items()} for x in s]}]
    P['headgear']['bearskin-guard'] = part('Guard bearskin', 'The bearskin of a grenadier of the Old Guard: tall black fur, the brass plate with the eagle, a red plume, white cords and a red patch with a white cross on top.', bearskin(True))
    P['headgear']['bearskin-sapeur'] = part('Sapeur bearskin', 'The sapeur\'s bearskin: black fur, a red plume, white cords, no plate.', bearskin(False))

    # Epaulettes on the French sleeves.
    def epaulettes(c):
        def edit(b, p):
            for bone, side in (('armR', -1), ('armL', 1)):
                y0 = 0.5 + side * 5.0
                b[bone] += [E(-0.1, r3(y0 + side * 0.5), 30.75, 1.45, 1.0, 0.42, c), E(-0.1, r3(y0 + side * 1.15), 30.3, 1.35, 0.55, 0.62, c)]
                b[bone] += [R(x, r3(y0 + side * 1.45), 30.0, x, r3(y0 + side * 1.55), 28.5, 0.17, c) for x in (-1.05, -0.35, 0.35, 1.05)]
        return edit
    sf = P['arms']['sleeves-french']
    P['arms']['sleeves-french-epaulettes-red'] = derive(sf, 'French sleeves, red epaulettes', 'Blue sleeves with red cuffs and the fringed red epaulettes of grenadiers, the Guard, sapeurs and gunners.', epaulettes('g'))
    P['arms']['sleeves-french-epaulettes-trim'] = derive(sf, 'French sleeves, coloured epaulettes', 'Blue sleeves with red cuffs and fringed epaulettes in the unit\'s second colour (green for chasseurs, yellow for voltigeurs).', epaulettes('r'))

    # Coats from the habit-veste.
    hv = P['body']['habit-veste']

    def voltigeur(b, p):
        for s in b['chest']:
            if s.get('c') == 'g' and (s.get('rod', [0, 0, 0])[2] == 31.1 or s.get('ell', [0, 0, 0])[2] == 31.7):
                s['c'] = 'r'
    P['body']['habit-voltigeur'] = derive(hv, 'Voltigeur habit-veste', 'The habit-veste of a voltigeur: as the fusilier\'s, with the yellow collar of the light company.', voltigeur)

    def blue_lapels(piping):
        def edit(b, p):
            for s in b['chest']:
                if s.get('c') == 'k' and 'ell' in s and s.get('clip', {}).get('x') == [2.2, 9]:
                    s['c'] = '7'
                elif s.get('c') == 'k' and 'rod' in s and s.get('r') == 0.34:
                    s['c'] = piping; s['r'] = 0.2
        return edit
    P['body']['habit-chasseur'] = derive(hv, 'Chasseur habit-veste', 'The light infantry habit-veste: blue lapels piped white, the red collar, a blue waistcoat.', blue_lapels('k'))
    P['body']['habit-artillerie'] = derive(hv, 'Artillery habit-veste', 'The foot artillery habit-veste: blue lapels piped red, the red collar.', blue_lapels('g'))

    # The sapeur's beard, and his apron with an axe slung across his back.
    def beard(b, p):
        b['head'] += [BX(2.1, -1.7, 32.2, 4.1, 2.7, 35.3, 'a', 0.8), E(3.0, 0.5, 32.4, 1.3, 2.0, 1.2, 'a'), R(4.05, -0.6, 35.45, 4.05, 1.6, 35.45, 0.36, 'a')]
    P['head']['face-sapeur'] = derive(P['head']['face-french'], 'Sapeur face', 'A weathered face with the full beard every sapeur had to wear.', beard)

    def apron(b, p):
        b['chest'] += [BX(3.35, -2.2, 19.6, 3.95, 3.2, 27.6, 'k', 0.3), R(3.6, -2.0, 27.6, 1.5, -3.3, 31.2, 0.2, 'k'), R(3.6, 3.0, 27.6, 1.5, 4.3, 31.2, 0.2, 'k'),
                       R(-7.0, -3.4, 17.6, -7.1, 4.4, 33.4, 0.32, 'c'), BX(-7.5, 3.2, 30.4, -6.8, 5.9, 33.4, '?', 0.25), E(-7.15, 3.0, 31.9, 0.4, 0.5, 0.9, '=')]
        if 'pelvis' in b:
            b['pelvis'] += [BX(2.7, -2.3, 12.0, 3.35, 3.3, 19.8, 'k', 0.3)]
        else:
            p['pieces'].append({'bone': 'pelvis', 'shapes': [BX(2.7, -2.3, 12.0, 3.35, 3.3, 19.8, 'k', 0.3)]})
    P['kit']['apron-sapeur'] = derive(P['kit']['pack-french'], 'Sapeur kit', 'The calfskin knapsack, a white leather apron from chest to knee, and the felling axe slung across his back.', apron)
    save(lib)


# ------------------------------------------------------------------ cavalry

def cavalry():
    lib = load('line-cavalry')
    P = lib[0]['parts']

    def cuir_helmet(b, p):
        s = b['head']
        for x in s[:2]:
            x['c'] = '?'
        s[2]['c'] = 'a'  # a black leather peak
        s += [R(-1.6, 3.45, 60.2, -1.7, 3.55, 64.2, 0.42, 'h'), E(-1.7, 3.6, 64.8, 0.5, 0.5, 0.75, 'h'), E(-1.4, 0.5, 58.4, 3.12, 3.02, 0.45, 'R', {'z': [58.0, 58.85]})]
    P['headgear']['cuirassier-helmet'] = derive(P['headgear']['heavy-helmet'], 'Cuirassier helmet', 'The cuirassier\'s helmet: a steel skull, a black fur turban, a brass comb with a black horsehair mane, a red plume at the side.', cuir_helmet)

    def cuirass(b, p):
        s = b['chest']
        s[:] = [x for x in s if x.get('c') != 'R']  # the dragoon's lace loops lie under the cuirass
        s += [E(-2.2, 0.5, 45.6, 3.78, 5.25, 6.0, '?', {'z': [40.6, 51.0]}), E(-2.2, 0.5, 45.6, 3.82, 5.3, 6.05, '=', {'z': [40.4, 40.9]}),
              E(-0.4, 0.5, 46.4, 1.8, 3.8, 3.6, '@', {'x': [0.6, 9], 'z': [44, 50]})]
        s += [E(-2.2 + 3.7 * c, 0.5 + 5.1 * d, 50.4, 0.22, 0.22, 0.22, 'R') for c, d in ((0.55, -0.8), (0.8, -0.5), (0.9, 0.0), (0.8, 0.5), (0.55, 0.8))]
        s += [R(-4.8, -3.6, 51.3, 0.2, -3.1, 50.7, 0.38, 'R'), R(-4.8, 4.6, 51.3, 0.2, 4.1, 50.7, 0.38, 'R')]
    P['body']['cuirass'] = derive(P['body']['coatee-heavy-dragoon'], 'Cuirass', 'The cuirassier\'s blue coat with a red collar under the steel breastplate, its brass rivets and brass-scaled shoulder straps.', cuirass)

    def cav_shako(plume, tip, cords):
        def edit(b, p):
            s = b['head']
            for x in s:
                if x.get('c') == 'k' and 'rod' in x and x['rod'][2] == 63.6:
                    x['c'] = plume; x['rod'][5] = 66.8; x['r'] = 0.55
                elif x.get('c') == 'r':
                    x['c'] = tip; x['ell'][2] = 67.4
                elif x.get('c') == 'k':
                    x['c'] = cords
        return edit
    bs = P['headgear']['bell-shako']
    P['headgear']['shako-chasseur-cheval'] = derive(bs, 'Chasseur a cheval shako', 'The French light cavalry shako: black with a brass plate, a tall green plume tipped red, white cords.', cav_shako('r', 'h', 'k'))
    P['headgear']['shako-hussar-french'] = derive(bs, 'French hussar shako', 'The French hussar shako: black with a brass plate, a tall black plume tipped red, white cords.', cav_shako('a', 'h', 'k'))
    save(lib)
    return bs


def guns(bell_shako):
    g = load('field-gun')
    trail = copy.deepcopy(g[0]['parts']['gun']['block-trail'])
    for pc in trail['pieces']:
        if pc['bone'] != 'trail':
            continue
        s = pc['shapes']
        # Keep the axle, cheeks and fittings; replace the single block trail and its chest with two brackets.
        s[:] = [x for x in s if not ('rod' in x and x['c'] == '7' and x['rod'][1] == 0 and x['rod'][4] == 0 and x['rod'][0] <= -6)
                and not ('rbox' in x and x['rbox'][0] in (-22, -22.1))]
        for side in (-1, 1):
            s += [R(-5, r3(side * 2.8), 13.2, -40, r3(side * 1.6), 3.6, 0.95, '7'), R(-40, r3(side * 1.6), 3.6, -45.5, r3(side * 0.8), 1.9, 0.9, '7')]
        s += [BX(-21, -2.4, 8.6, -19, 2.4, 9.8, '7', 0.3), BX(-33, -2.0, 5.4, -31, 2.0, 6.6, '7', 0.3), BX(-12, -2.7, 11.0, -10, 2.7, 12.2, '7', 0.3),
              R(-46, -1.4, 1.9, -46, 1.4, 1.9, 0.8, 'a')]
    trail['name'] = 'Gribeauval 8-pounder'
    trail['text'] = 'A Gribeauval 8-pounder: a bronze barrel on an olive green carriage whose trail is two long brackets joined by transoms, iron-shod, between two spoked wheels.'
    g[0]['parts']['gun']['gribeauval'] = trail
    save(g)

    lim = load('gun-limber')
    s = translate(bell_shako['pieces'][0]['shapes'], 40.0, 9.6, -0.2)
    for x in s:
        if x.get('c') == 'k' and 'rod' in x and abs(x['rod'][2] - 63.4) < 0.5:
            x['c'] = 'a'
        elif x.get('c') == 'r':
            x['c'] = 'h'
    lim[0]['parts']['headgear']['shako-train'] = {'name': 'Train shako', 'text': 'The shako of the artillery train driver: black with a brass plate, a short plume and white cords.',
                                                  'pieces': [{'bone': 'head', 'shapes': s}]}
    save(lim)


# ------------------------------------------------------------------ the units

FR = {'skin': '#dfb898', 'clothA': '#1e2c5a', 'clothB': '#e6e2d6', 'coat': '#ece8de', 'accent': '#b0262a',
      'leather': ['#0e0d0d', '#1c1a1b', '#2e2a28', '#8a6a44', '#a88660'], 'metal': '#8f969c', 'snow': '#c9a23a', 'trim': '#2a5a2e'}
BLUE, GREEN, OLIVE = '#1e2c5a', '#2a4a30', '#55623a'

UNITS = [
    ('grenadier', 'grenadier', 'French line grenadier', 'A grenadier of the French line, 1815: the habit-veste with red epaulettes, the shako with a tall red plume and red cords, white trousers and black gaiters, the knapsack and the Charleville musket.',
     {'legs': 'trousers-white-gaiters', 'body': 'habit-veste', 'kit': 'pack-french', 'arms': 'sleeves-french-epaulettes-red', 'head': 'face-french', 'headgear': 'shako-1812-red', 'weapon': 'musket'}, {}),
    ('chasseur', 'light', 'French light infantry chasseur', 'A chasseur of the French light infantry, 1815: an all-blue habit-veste with white-piped blue lapels and a red collar, green epaulettes, blue trousers and gaiters, the shako with a tall green plume, and the musket.',
     {'legs': 'trousers-white-gaiters', 'body': 'habit-chasseur', 'kit': 'pack-french', 'arms': 'sleeves-french-epaulettes-trim', 'head': 'face-french', 'headgear': 'shako-1812-green', 'weapon': 'musket'}, {'clothB': BLUE}),
    ('old-guard', 'highlander', 'Old Guard grenadier', 'A grenadier of the Old Guard, 1815, the Emperor\'s veterans: the tall bearskin with its brass eagle plate, red plume and white cords, the habit with white lapels and red epaulettes, white breeches and gaiters, a moustached grognard\'s face.',
     {'legs': 'trousers-white-gaiters', 'body': 'habit-veste', 'kit': 'pack-french', 'arms': 'sleeves-french-epaulettes-red', 'head': 'face-french', 'headgear': 'bearskin-guard', 'weapon': 'musket'}, {}),
    ('voltigeur', 'rifleman', 'French voltigeur', 'A voltigeur of the French line, 1815, the skirmishers of each battalion: the habit-veste with a yellow collar, yellow epaulettes, the shako with a tall yellow plume and cords, and the musket.',
     {'legs': 'trousers-white-gaiters', 'body': 'habit-voltigeur', 'kit': 'pack-french', 'arms': 'sleeves-french-epaulettes-trim', 'head': 'face-french', 'headgear': 'shako-1812-yellow', 'weapon': 'musket'}, {'trim': '#d4b032'}),
    ('sapeur', 'sapper', 'French sapeur', 'A regimental sapeur, 1815: the bearskin with a red plume, the full beard every sapeur wore, red epaulettes, a white leather apron, the felling axe slung across his back, and his musket.',
     {'legs': 'trousers-white-gaiters', 'body': 'habit-veste', 'kit': 'apron-sapeur', 'arms': 'sleeves-french-epaulettes-red', 'head': 'face-sapeur', 'headgear': 'bearskin-sapeur', 'weapon': 'musket'}, {}),
    ('cuirassier', 'heavy-dragoon', 'French cuirassier', 'A French cuirassier, 1815: the steel helmet with a brass comb, black mane and red plume, the steel breastplate over a blue coat with a red collar, white breeches and tall boots, the long straight sword, on a heavy horse.',
     None, {'metal': '#b8bec4'}),
    ('chasseur-a-cheval', 'light-dragoon', 'French chasseur a cheval', 'A French chasseur a cheval, 1815: the green coat with red facings, green breeches and hussar boots, the shako with a tall green plume tipped red, the light cavalry sabre and a sheepskin over the saddle.',
     None, {'clothA': GREEN, 'clothB': GREEN}),
    ('hussar', 'hussar', 'French hussar', 'A French hussar, 1815: the sky blue dolman corded across the chest in white, the fur-trimmed pelisse on the left shoulder, sky blue breeches, the shako with a tall black plume tipped red, the curved sabre.',
     None, {'clothA': '#6f9ccc', 'clothB': '#6f9ccc', 'accent': '#ece8de', 'trim': '#b0262a'}),
    ('8pdr', '9pdr', 'French 8-pounder', 'A French Gribeauval 8-pounder of 1815, unlimbered: a bronze barrel on an olive green carriage with its split trail of two brackets, black ironwork, between two spoked wheels.',
     {'gun': 'gribeauval'}, {'clothA': OLIVE}),
    ('8pdr-limbered', '9pdr-limbered', 'French 8-pounder, limbered', 'A French 8-pounder on the move: the olive green limber and the gun hooked on behind, drawn by a pair of bays, a driver of the artillery train in an iron grey coat and shako on the near horse.',
     None, {'trim': OLIVE, 'clothA': '#5c6470', 'clothB': '#5c6470', 'accent': BLUE}),
    ('gunner-linstock', 'gunner-linstock', 'French gunner, linstock', 'A gunner of the French foot artillery, 1815, with the linstock: the blue habit-veste with blue lapels piped red, red epaulettes, the shako with a red plume and cords, blue trousers and gaiters.',
     {'legs': 'trousers-white-gaiters', 'body': 'habit-artillerie', 'kit': 'gunner-kit', 'arms': 'sleeves-french-epaulettes-red', 'head': 'face-french', 'headgear': 'shako-1812-red', 'weapon': 'linstock'}, {'clothB': BLUE}),
    ('gunner-rammer', 'gunner-rammer', 'French gunner, sponge and rammer', 'A gunner of the French foot artillery, 1815, with the sponge and rammer: the blue habit-veste with blue lapels piped red, red epaulettes, the shako with a red plume and cords. He sponges the bore, rams the round home, and puts his shoulder to a wheel.',
     {'legs': 'trousers-white-gaiters', 'body': 'habit-artillerie', 'kit': 'gunner-kit', 'arms': 'sleeves-french-epaulettes-red', 'head': 'face-french', 'headgear': 'shako-1812-red', 'weapon': 'rammer'}, {'clothB': BLUE}),
    ('horse-gunner', 'horse-gunner', 'French horse artilleryman', 'A gunner of the French horse artillery, 1815, dismounted at the gun: a dark blue jacket corded in red in the hussar fashion, blue overalls, the shako with a red plume, and the linstock.',
     {'legs': 'overalls-grey-foot', 'body': 'jacket-rha', 'kit': 'gunner-kit', 'arms': 'sleeves-rha', 'head': 'face-french', 'headgear': 'shako-1812-red', 'weapon': 'linstock'}, {'clothB': BLUE, 'trim': '#b0262a'}),
]

CAV_PARTS = {
    'cuirassier': {'headgear': 'cuirassier-helmet', 'body': 'cuirass'},
    'chasseur-a-cheval': {'headgear': 'shako-chasseur-cheval', 'legs': 'breeches-boots'},
    'hussar': {'headgear': 'shako-hussar-french', 'legs': 'breeches-boots'},
    '8pdr-limbered': {'headgear': 'shako-train'},
}


def units():
    ids = []
    for fid, bid, name, text, parts, colours in UNITS:
        m = json.load(open(os.path.join(MODELS, f'napoleonic-british-{bid}.json'), encoding='utf8'))
        m['id'] = f'napoleonic-french-{fid}'
        m['name'] = name
        m['text'] = text
        m['pack'] = 'ww1-france'
        m['credits'] = 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original designs after the uniforms of 1815'
        if parts is not None:
            m['parts'] = parts
        else:
            m['parts'] = dict(m['parts'], **CAV_PARTS.get(fid, {}))
        m['colours'] = dict(FR, **colours)
        with open(os.path.join(MODELS, m['id'] + '.json'), 'w', encoding='utf8') as f:
            f.write(json.dumps(m, indent=1, ensure_ascii=False) + '\n')
        ids.append(m['id'])
    return ids


if __name__ == '__main__':
    infantry()
    bs = cavalry()
    guns(bs)
    print(' '.join(units()))
