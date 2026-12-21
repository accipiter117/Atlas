#!/usr/bin/env python3
# Atlas leader models for the Sprite Forge (December 2026, Matthew: leader headshots in the Sprite
# Forge style, brief "Atlas: leader models for the Sprite Forge"). One model per leader on the
# `ruler` template, drawn three times as big as a unit (size hd) and with only the idle animation,
# because they exist for portraits: tools/gen/leader-portraits.mjs crops the head and shoulders
# from the south-facing idle frame.
#
#   python3 tools/gen/forge-leaders.py            write forge/voxel/models/atlas-leader-<id>.json
#   node tools/gen/forge-voxel.mjs --only <id>    render each (or see the loop in the brief)
#
# Each leader is built from period pieces: a face (skin, eyes, brows, nose, mouth), a hair style,
# a beard, headgear (laurels, diadems, the nemes, a crenellated crown, the mianguan, nasal helms,
# kamelaukia...) and an upper body (toga, cuirass, hanfu collar, broad collar, torc, mail, loros...),
# with the robe, sleeves and hidden legs from the ruler parts library. Every leader carries the
# owner's colour (the accent letters e to i, the template's team mask) on a sash, belt, cloak, collar
# band or gems. Original designs after the dress of each period, not copies of any artwork. MIT.
import json, math, os

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(REPO, 'forge', 'voxel', 'models')

# Letters: skin 0-4, clothA 5-9, clothB # $ % & *, metal + = ? @ ^, leather ~ a b c d,
# accent (team) e f g h i, coat j k l m n, trim (hair) o p r t v, K ink.
SKIN, SKIN_D, SKIN_L = '2', '1', '3'
HAIR, HAIR_L, HAIR_D = 'r', 't', 'p'
A, A_D = '7', '6'
B_, B_D = '%', '$'
MET, MET_D, MET_L = '?', '=', '@'
LEA = 'b'
TEAM = 'g'
COAT, COAT_L, COAT_D = 'l', 'm', 'k'


def E(cx, cy, cz, rx, ry, rz, c, clip=None):
    s = {'ell': [round(cx, 3), round(cy, 3), round(cz, 3), round(rx, 3), round(ry, 3), round(rz, 3)], 'c': c}
    if clip: s['clip'] = clip
    return s


def R(x0, y0, z0, x1, y1, z1, r, c, clip=None):
    s = {'rod': [round(v, 3) for v in (x0, y0, z0, x1, y1, z1)], 'r': round(r, 3), 'c': c}
    if clip: s['clip'] = clip
    return s


def BX(x0, y0, z0, x1, y1, z1, c, r=0.3):
    return {'rbox': [round(v, 3) for v in (x0, y0, z0, x1, y1, z1)], 'r': r, 'c': c}


def mirror(shapes):
    """The same shapes on the figure's other side (y mirrored about 0.5)."""
    out = []
    for s in shapes:
        t = json.loads(json.dumps(s))
        if 'ell' in t: t['ell'][1] = round(1 - t['ell'][1], 3)
        if 'rod' in t: t['rod'][1] = round(1 - t['rod'][1], 3); t['rod'][4] = round(1 - t['rod'][4], 3)
        if 'rbox' in t:
            y0, y1 = t['rbox'][1], t['rbox'][4]
            t['rbox'][1], t['rbox'][4] = round(1 - y1, 3), round(1 - y0, 3)
        if 'clip' in t and 'y' in t['clip']:
            lo, hi = t['clip']['y']; t['clip']['y'] = [round(1 - hi, 3), round(1 - lo, 3)]
        out.append(t)
    return out


def both(shapes):
    return shapes + mirror(shapes)


def ring(cx, cy, cz, rx, ry, n, fn, start=0, sweep=360):
    """Points round a ring (in the head's plan view), handed to fn(x, y, z, angle)."""
    out = []
    for k in range(n):
        a = math.radians(start + sweep * k / (n if sweep >= 360 else max(1, n - 1)))
        out += fn(cx + rx * math.cos(a), cy + ry * math.sin(a), cz, a)
    return out


HEAD_C = (1, 0.5, 36.6)
HEAD_K = 1.3            # heads drawn larger than life, as portraits want
HEAD_PIVOT = (1, 0.5, 33.4)  # scaled about the chin, so the head stays on the neck


def scaled(shapes, k=HEAD_K, pivot=HEAD_PIVOT):
    """Shapes scaled by k about pivot (centres, ends, corners, radii and clip ranges)."""
    px, py, pz = pivot
    P = lambda x, y, z: [round(px + (x - px) * k, 3), round(py + (y - py) * k, 3), round(pz + (z - pz) * k, 3)]
    out = []
    for s in shapes:
        t = dict(s)
        if 'ell' in s:
            x, y, z, rx, ry, rz = s['ell']; t['ell'] = P(x, y, z) + [round(rx * k, 3), round(ry * k, 3), round(rz * k, 3)]
        if 'rod' in s:
            t['rod'] = P(*s['rod'][:3]) + P(*s['rod'][3:]); t['r'] = round(s['r'] * k, 3)
        if 'rbox' in s:
            t['rbox'] = P(*s['rbox'][:3]) + P(*s['rbox'][3:]); t['r'] = round(s['r'] * k, 3)
        if 'clip' in s:
            piv = {'x': px, 'y': py, 'z': pz}
            t['clip'] = {a: [round(piv[a] + (lo - piv[a]) * k, 3), round(piv[a] + (hi - piv[a]) * k, 3)] for a, (lo, hi) in s['clip'].items()}
        out.append(t)
    return out

# ---------------------------------------------------------------- faces, hair and beards

def face(o):
    fem = o.get('female')
    w = 0.94 if fem else 1.0
    s = [R(0.5, 0.5, 32.3, 0.6, 0.5, 34.6, 1.1 if fem else 1.24, SKIN),
         E(1, 0.5, 36.6, 3.2 * w, 3.06 * w, 3.0, SKIN)]
    if not fem:
        s.append(E(2.4, 0.5, 34.6, 1.9, 2.5, 1.3, SKIN))  # a firmer jaw
    s += hair(o.get('hair', 'crop'), fem)
    s += both([E(0.9, -2.35, 36.9, 0.55, 0.35, 0.8, SKIN)])
    s += both([E(3.72, -0.72, 37.2, 0.5, 0.55 if fem else 0.52, 0.48 if fem else 0.44, 'K')])
    if o.get('kohl'):
        s += both([R(3.6, -1.6, 37.25, 3.75, 0.2, 37.25, 0.25, 'K')])
    brow = o.get('brows', HAIR)
    s += both([R(3.6, -1.45, 38.1, 3.62, -0.05, 38.18 if not o.get('stern') else 37.95, 0.36 if fem else 0.42, brow)])
    s += [R(3.95, 0.5, 37.3, 4.35 if not o.get('bignose') else 4.65, 0.5, 36.15, 0.36, SKIN)]
    s += beard(o.get('beard', 'none'), o.get('beardc') or HAIR)
    s += [R(4.1, -0.15, 35.45, 4.1, 1.15, 35.45, 0.28, 'K' if fem else SKIN_D)] if o.get('beard', 'none') not in ('full', 'long', 'square', 'forked') else []
    if o.get('lips'):
        s += [R(4.12, 0.0, 35.4, 4.12, 1.0, 35.4, 0.3, o['lips'])]
    return s


def hair(style, fem=False):
    cap = [E(0.6, 0.5, 37.3, 3.42, 3.28, 2.75, HAIR, {'z': [38.35, 42]}),
           E(0.2, 0.5, 36.8, 3.15, 3.2, 2.7, HAIR, {'x': [-9, 0.6], 'z': [33.6, 42]}),
           E(0.9, 0.5, 37.6, 3.3, 3.3, 1.8, HAIR, {'x': [-9, 2.4], 'z': [36.6, 39]})]
    if style == 'bald':
        return [E(0.2, 0.5, 36.4, 3.15, 3.2, 2.0, HAIR, {'x': [-9, 0.4], 'z': [34.4, 37.4]})]
    if style == 'crop':
        return cap
    if style == 'fringe':  # the Roman cut, combed forward
        return cap + [R(3.35, y, 39.1, 3.85, y + 0.15, 38.55, 0.42, HAIR) for y in (-1.9, -0.9, 0.1, 1.1, 2.1, 3.0)]
    if style == 'curly':
        bumps = ring(0.8, 0.5, 39.3, 2.7, 2.6, 9, lambda x, y, z, a: [E(x, y, z, 0.95, 0.95, 0.85, HAIR_L if math.cos(a) > 0.3 else HAIR)])
        bumps += ring(0.6, 0.5, 40.4, 1.5, 1.5, 5, lambda x, y, z, a: [E(x, y, z, 0.9, 0.9, 0.8, HAIR)])
        return cap + bumps + [E(3.0, y, 38.7, 0.8, 0.75, 0.7, HAIR_L) for y in (-1.6, -0.2, 1.2, 2.6)]
    if style == 'tousled':  # swept up from the brow
        return cap + [E(2.9, 0.1, 39.5, 1.3, 1.2, 1.1, HAIR_L), E(2.6, 1.3, 39.7, 1.1, 1.1, 1.0, HAIR), E(1.6, -1.3, 40.0, 1.3, 1.2, 1.0, HAIR)] + \
            both([R(0.8, -2.4, 38.2, -0.6, -3.1, 34.0, 0.95, HAIR)])
    if style in ('long', 'braids', 'straight', 'parted'):
        s = cap + [E(-0.7, 0.5, 34.6, 2.4, 3.45, 4.4, HAIR, {'x': [-9, 1.0], 'z': [29.0, 40]})]
        s += both([R(1.6, -2.55, 37.6, 0.5, -3.1, 31.2, 0.95, HAIR)])
        if style == 'braids':
            s += both([R(2.3, -2.75, 34.8, 2.9, -2.9, 26.2, 0.68, HAIR_L), E(2.9, -2.9, 26.0, 0.6, 0.6, 0.7, MET)])
        if style == 'straight':  # a heavy fringe
            s += [E(1.3, 0.5, 38.4, 3.1, 3.1, 1.2, HAIR, {'x': [2.4, 9], 'z': [38.25, 41]})]
        if style == 'parted':
            s += [R(3.0, 0.5, 39.7, 1.0, 0.5, 40.4, 0.22, HAIR_D)]
        return s
    if style == 'wig':  # the Egyptian bob, flat on top
        return [E(0.8, 0.5, 36.4, 3.7, 3.65, 3.4, HAIR, {'x': [-9, 2.75], 'z': [32.6, 39.6]}),
                E(0.9, 0.5, 37.3, 3.5, 3.42, 2.4, HAIR, {'z': [38.45, 39.6]})] + \
            [E(0.8, 0.5, z, 3.82, 3.72, 0.22, MET, {'x': [-9, 2.75], 'z': [z - 0.25, z + 0.25]}) for z in (33.8, 35.2)]
    if style == 'topknot':
        return cap + [E(0.4, 0.5, 40.8, 1.2, 1.2, 1.1, HAIR), R(0.4, -1.2, 40.8, 0.4, 2.2, 40.8, 0.2, MET)]
    if style == 'spiked':  # limed and swept back, the Celtic warrior's look
        return cap + [R(1.4 + 0.9 * math.cos(a), 0.5 + 2.3 * math.sin(a), 38.9, -0.9 + 1.4 * math.cos(a), 0.5 + 3.1 * math.sin(a), 39.9, 0.6, HAIR_D if k % 2 else HAIR)
                      for k, a in enumerate([math.radians(d) for d in (-80, -45, -15, 15, 45, 80, 150, 210)])]
    if style == 'norman':  # shaved high at the back
        return [E(0.9, 0.5, 37.5, 3.35, 3.24, 2.55, HAIR, {'z': [38.4, 42]})]
    return cap


def beard(style, c):
    m = R(4.12, -1.0, 35.78, 4.12, 2.0, 35.78, 0.46, c)
    if style == 'none':
        return []
    if style == 'stubble':
        return [E(2.6, 0.5, 34.7, 1.95, 3.0, 1.55, SKIN_D, {'x': [2.3, 9], 'z': [33, 35.4]})]
    if style == 'short':
        return [BX(2.4, -1.65, 33.1, 4.25, 2.65, 35.3, c, 0.6), E(3.3, 0.5, 33.6, 1.3, 2.1, 1.0, c), m]
    if style == 'full':
        return [BX(2.2, -1.75, 31.6, 4.4, 2.75, 35.3, c, 0.8), E(3.2, 0.5, 32.0, 1.4, 2.2, 1.2, c), m,
                E(3.95, 0.5, 34.5, 0.4, 1.9, 0.45, HAIR_D if c == HAIR else c)]
    if style == 'long':
        return [BX(2.2, -1.6, 30.4, 4.4, 2.6, 35.3, c, 0.8), E(3.1, 0.5, 30.2, 1.3, 1.8, 1.4, c), m,
                R(4.3, 0.5, 34.5, 4.2, 0.5, 30.6, 0.3, HAIR_D if c == HAIR else c)]
    if style == 'square':  # curled in rows, the Persian king's beard
        return [BX(2.3, -1.85, 29.4, 4.5, 2.85, 35.3, c, 0.5), m] + \
            [R(4.55, -1.75, z, 4.55, 2.75, z, 0.38, HAIR_L if c == HAIR else c) for z in (30.0, 31.2, 32.4, 33.6)]
    if style == 'forked':
        return [BX(2.2, -1.5, 31.8, 4.4, 2.5, 35.3, c, 0.8), m,
                E(3.4, -0.55, 30.8, 0.9, 0.85, 1.5, c), E(3.4, 1.55, 30.8, 0.9, 0.85, 1.5, c)]
    if style == 'goatee':  # thin drooping moustache and a chin tuft
        return both([R(4.2, -0.3, 35.75, 4.05, -1.3, 34.4, 0.3, c)]) + [R(4.05, 0.5, 34.2, 3.8, 0.5, 31.6, 0.45, c)]
    if style == 'moustache':
        return [m]
    if style == 'gaul':  # long and drooping past the chin
        return both([R(4.3, -0.2, 35.75, 4.15, -1.55, 34.5, 0.5, c), R(4.15, -1.55, 34.5, 3.9, -1.8, 32.2, 0.42, c)])
    if style == 'wide':  # long moustaches swept out
        return both([R(4.3, -0.2, 35.75, 3.7, -3.0, 35.9, 0.5, c), R(3.7, -3.0, 35.9, 3.2, -4.1, 35.1, 0.4, c)]) + [E(3.2, 0.5, 33.9, 0.9, 1.3, 0.8, c)]
    if style == 'false':  # the plaited royal beard
        return [R(3.9, 0.5, 34.0, 3.75, 0.5, 30.6, 0.62, B_)] + [E(3.85, 0.5, z, 0.66, 0.66, 0.2, MET) for z in (31.4, 32.4, 33.4)]
    return []


# ---------------------------------------------------------------- headgear

def band(z=38.45, c=MET, h=0.45, grow=0.0):
    return [E(0.85, 0.5, z, 3.42 + grow, 3.3 + grow, h, c, {'z': [z - h, z + h]})]


def points(n, z, h, c, tip=None, r=0.38, start=-90, sweep=180):
    def one(x, y, z0, a):
        s = [R(x, y, z0, x, y, z0 + h, r, c)]
        if tip == 'ball': s.append(E(x, y, z0 + h, r + 0.08, r + 0.08, r + 0.08, c))
        if tip == 'fleur':
            s += [E(x, y, z0 + h + 0.3, 0.38, 0.38, 0.55, c), E(x, y - 0.6, z0 + h - 0.1, 0.3, 0.45, 0.35, c), E(x, y + 0.6, z0 + h - 0.1, 0.3, 0.45, 0.35, c)]
        if tip == 'trefoil':
            s += [E(x, y, z0 + h + 0.2, 0.42, 0.42, 0.42, c), E(x, y - 0.45, z0 + h - 0.2, 0.35, 0.35, 0.35, c), E(x, y + 0.45, z0 + h - 0.2, 0.35, 0.35, 0.35, c)]
        return s
    return ring(0.9, 0.5, z, 3.3, 3.2, n, one, start, sweep)


def gems(z, c=B_, n=3):
    return [E(4.18, y, z, 0.3, 0.32, 0.32, c) for y in ([0.5] if n == 1 else [-0.7, 0.5, 1.7][:n])]


def hg_laurel():
    def leaf(x, y, z, a):
        return [E(x, y, z + 0.25 * math.cos(a), 0.72, 0.72, 0.42, COAT_L if math.cos(a) > 0 else COAT, None),
                E(x + 0.25 * math.cos(a + 0.9), y + 0.25 * math.sin(a + 0.9), z + 0.55, 0.5, 0.5, 0.35, COAT, None)]
    return ring(0.85, 0.5, 38.45, 3.35, 3.25, 15, leaf, 200, 320) + [R(-2.3, 0.2, 38.1, -3.1, -0.6, 35.0, 0.3, TEAM), R(-2.3, 0.8, 38.1, -3.1, 1.6, 35.2, 0.3, TEAM)]


def hg_diadem(c='n', ribbons=True, z=38.5):
    s = band(z, c, 0.4)
    if ribbons:
        s += [R(-2.3, 0.1, z, -3.2, -0.6, 32.4, 0.32, c), R(-2.3, 0.9, z, -3.2, 1.7, 32.8, 0.32, c)]
    return s


def hg_corinthian():  # pushed up onto the head, crest and all
    return [E(0.3, 0.5, 39.9, 3.15, 3.05, 2.25, MET, {'z': [38.7, 43]}),
            BX(2.1, -2.4, 40.0, 3.7, 3.4, 41.6, MET, 0.5),
            E(3.55, -0.9, 40.9, 0.28, 0.6, 0.35, 'K'), E(3.55, 1.9, 40.9, 0.28, 0.6, 0.35, 'K'),
            R(3.75, 0.5, 40.6, 4.05, 0.5, 39.4, 0.38, MET),
            E(-0.2, 0.5, 42.2, 3.5, 0.65, 1.6, B_, {'z': [41.6, 45]}), E(-3.0, 0.5, 40.6, 0.9, 0.6, 2.0, B_)]


def hg_nemes():
    stripes = lambda shape: [shape] + [dict(shape, c=B_, clip=dict(shape.get('clip', {}), z=[z, z + 0.28])) for z in [30.0 + 0.95 * k for k in range(14)]]
    s = []
    s += stripes(E(0.6, 0.5, 37.3, 3.75, 3.7, 3.25, MET, {'x': [-9, 2.85], 'z': [33.2, 42]}))
    s += stripes(E(0.8, 0.5, 37.8, 3.6, 3.5, 2.6, MET, {'z': [38.6, 42]}))
    for y0 in (-3.55, 3.55):
        s += stripes(BX(1.2, y0 - 0.65 + 0.5, 29.6, 2.6, y0 + 0.65 + 0.5, 36.2, MET, 0.5))
    s += [E(-0.6, 0.5, 34.6, 2.3, 3.0, 2.6, MET, {'x': [-9, 0], 'z': [31.0, 36]})]
    s += band(38.55, MET, 0.32, 0.2)
    s += [R(4.25, 0.5, 38.4, 4.5, 0.5, 39.9, 0.32, MET), E(4.55, 0.5, 40.0, 0.38, 0.35, 0.38, MET), E(4.35, 0.5, 38.5, 0.3, 0.3, 0.3, TEAM)]
    return s


def hg_queen_egypt():
    return band(38.45, MET, 0.4, 0.35) + [R(4.3, 0.5, 38.4, 4.55, 0.5, 39.8, 0.3, MET), E(4.6, 0.5, 39.9, 0.38, 0.35, 0.38, MET), E(4.32, 0.5, 38.5, 0.3, 0.3, 0.3, TEAM)] + \
        both([E(4.15, -1.6, 38.5, 0.32, 0.32, 0.32, TEAM)])


def hg_kidaris():  # a tall crenellated crown
    s = [E(0.85, 0.5, z, 3.2, 3.1, 0.6, MET, {'z': [z - 0.6, z + 0.6]}) for z in (38.6, 39.6, 40.6, 41.4)]
    s += ring(0.85, 0.5, 42.0, 3.05, 2.95, 12, lambda x, y, z, a: [BX(x - 0.38, y - 0.38, z, x + 0.38, y + 0.38, z + 0.8, MET, 0.2)] if int(round(math.degrees(a))) % 60 == 0 else [])
    s += [E(0.85, 0.5, 39.5, 3.25, 3.15, 0.25, TEAM, {'z': [39.25, 39.75]})] + gems(40.6, B_, 3)
    return s


def hg_veil():
    return [E(-0.3, 0.5, 37.4, 3.75, 3.75, 3.45, COAT, {'x': [-9, 1.3], 'z': [29.5, 41.8]}),
            E(0.6, 0.5, 38.5, 3.55, 3.45, 2.4, COAT, {'x': [-9, 2.6], 'z': [38.9, 42]})] + hg_diadem(MET, False, 38.55) + gems(38.6, TEAM, 1) + \
        points(5, 38.8, 0.8, MET, 'ball', 0.32)


def hg_bronze_helmet():  # a bowl helmet with a knob, plume and cheek guards
    return [E(0.85, 0.5, 38.3, 3.6, 3.5, 2.9, MET, {'z': [37.9, 42]}), E(0.85, 0.5, 38.0, 3.75, 3.65, 0.35, MET_D, {'z': [37.6, 38.3]}),
            R(0.85, 0.5, 41.0, 0.85, 0.5, 41.9, 0.5, MET), E(0.4, 0.5, 42.9, 1.9, 0.6, 1.4, B_), E(-1.0, 0.5, 42.3, 1.2, 0.55, 1.2, B_)] + \
        both([BX(2.3, -2.95, 34.4, 3.75, -2.45, 37.9, MET, 0.5)])


def hg_celtic_helmet():
    return [E(0.85, 0.5, 38.5, 3.55, 3.45, 2.8, MET, {'z': [38.0, 42]}), E(0.85, 0.5, 38.1, 3.75, 3.65, 0.35, MET_D, {'z': [37.8, 38.4]}),
            R(0.85, 0.5, 41.1, 0.85, 0.5, 42.6, 0.4, MET), E(0.85, 0.5, 43.0, 0.75, 0.75, 0.75, TEAM),
            E(0.85, 0.5, 39.6, 3.62, 3.52, 0.3, TEAM, {'z': [39.3, 39.9]})] + \
        both([R(0.9, -2.9, 40.0, 0.7, -4.4, 42.4, 0.4, MET), E(0.7, -4.5, 42.6, 0.45, 0.45, 0.45, MET)])


def hg_torc_band():  # a plain band across the brow (Boudica)
    return band(38.55, MET, 0.32, 0.2) + gems(38.6, TEAM, 1)


def hg_scythian():
    s = [E(0.6, 0.5, 37.4, 3.75, 3.65, 3.45, B_, {'x': [-9, 2.9], 'z': [32.0, 42]}),
         E(0.8, 0.5, 38.0, 3.6, 3.5, 2.6, B_, {'z': [38.55, 42]})]
    s += [E(0.4 - 0.5 * k, 0.5, 40.8 + 0.8 * k, 2.6 - 0.45 * k, 2.5 - 0.45 * k, 1.0, B_) for k in range(5)]
    s += [E(-1.6, 0.5, 44.6, 0.5, 0.5, 0.5, B_D)]
    s += band(38.6, MET, 0.3, 0.25) + both([R(2.0, -3.0, 36.6, 2.4, -3.3, 31.6, 0.7, B_)])
    return s


def hg_eagle_crown():
    return [E(0.7, 0.5, 38.4, 3.75, 3.65, 2.4, COAT, {'z': [37.7, 41.4]})] + band(38.4, MET, 0.4, 0.4) + \
        [E(0.6, 0.5, 41.5, 1.3, 0.65, 0.75, MET), E(1.9, 0.5, 42.1, 0.55, 0.45, 0.5, MET), R(2.3, 0.5, 42.0, 2.75, 0.5, 41.8, 0.22, MET_D),
         R(0.5, 0.0, 41.8, -0.4, -2.1, 43.2, 0.45, MET), R(0.5, 1.0, 41.8, -0.4, 3.1, 43.2, 0.45, MET), E(-0.8, 0.5, 41.4, 0.9, 0.5, 0.35, MET)] + gems(38.45, TEAM, 3)


def hg_mianguan(tassel):
    s = [E(0.7, 0.5, 38.9, 2.9, 2.3, 1.6, '#', {'z': [38.3, 41]}),
         R(0.7, 0.5, 39.8, 0.7, 0.5, 41.4, 0.6, '#'),
         BX(-2.9, -2.8, 41.3, 4.7, 3.8, 41.85, '#', 0.15), BX(-2.8, -2.7, 41.8, 4.6, 3.7, 41.95, B_, 0.05),
         R(0.7, -3.6, 39.6, 0.7, 4.6, 39.6, 0.22, MET)]
    for y in (-2.3, -1.4, -0.5, 0.5, 1.5, 2.4, 3.3):
        s += [R(4.6, y, 41.2, 4.6, y, 39.7, 0.18, tassel)] + [E(4.6, y, z, 0.26, 0.26, 0.26, tassel) for z in (40.6, 39.7)]
        s += [R(-2.8, y, 41.2, -2.8, y, 38.6, 0.18, tassel)]
    return s


def hg_guan(kind):
    s = []
    if kind == 'tall':  # a tall cap leaning back, as worn in the south
        s += [E(0.6, 0.5, 39.0, 2.4, 2.0, 1.4, '#', {'z': [38.6, 41]}), BX(-1.6, -0.6, 39.2, 1.6, 1.6, 44.4, '#', 0.6),
              BX(1.3, -0.5, 40.2, 1.75, 1.5, 43.9, B_, 0.2), R(0.6, -3.2, 39.6, 0.6, 4.2, 39.6, 0.22, MET)]
    if kind == 'board':  # a cap with a raised front board
        s += [E(0.7, 0.5, 39.2, 2.6, 2.2, 1.4, '#', {'z': [38.6, 41]}), BX(1.4, -1.4, 38.9, 2.1, 2.4, 42.2, '#', 0.4),
              R(0.4, -3.3, 39.8, 0.4, 4.3, 39.8, 0.22, MET), E(2.15, 0.5, 40.6, 0.3, 0.55, 0.55, TEAM)]
    if kind == 'jade':  # a gold cap set with jade discs
        s += [E(0.7, 0.5, 39.1, 2.8, 2.5, 1.7, MET, {'z': [38.5, 41.2]}), R(0.7, 0.5, 40.4, 0.7, 0.5, 42.0, 0.5, MET)] + \
            [E(0.7 + 2.85 * math.cos(math.radians(a)), 0.5 + 2.55 * math.sin(math.radians(a)), 39.4, 0.45, 0.45, 0.45, COAT) for a in (-50, 0, 50)] + \
            [E(0.7, 0.5, 42.3, 0.7, 0.7, 0.4, COAT), R(0.7, -3.3, 39.6, 0.7, 4.3, 39.6, 0.22, MET)]
    if kind == 'round':  # a low rounded cap and a pin
        s += [E(0.7, 0.5, 39.4, 2.7, 2.4, 1.9, '#', {'z': [38.6, 42]}), E(0.7, 0.5, 39.2, 2.75, 2.45, 0.3, TEAM, {'z': [38.9, 39.5]}),
              R(0.7, -3.4, 40.0, 0.7, 4.4, 40.0, 0.25, MET)]
    if kind == 'wings':  # a cap with two stiff side wings
        s += [E(0.7, 0.5, 39.2, 2.7, 2.3, 1.7, '#', {'z': [38.6, 41.4]}), R(0.2, -1.8, 40.2, -0.6, -4.6, 41.4, 0.42, '#'), R(0.2, 2.8, 40.2, -0.6, 5.6, 41.4, 0.42, '#'),
              R(0.7, 0.5, 40.4, 0.7, 0.5, 41.8, 0.5, '#'), E(0.7, 0.5, 42.0, 0.55, 0.55, 0.55, TEAM)]
    if kind == 'fur':  # the horseman's fur cap with pheasant feathers
        s += [E(0.7, 0.5, 38.8, 3.75, 3.65, 2.6, COAT, {'z': [37.8, 42]}), E(4.15, 0.5, 39.2, 0.35, 0.7, 0.7, MET), E(4.25, 0.5, 39.2, 0.25, 0.35, 0.35, TEAM),
              R(-0.4, -0.6, 41.2, -2.2, -2.2, 46.6, 0.42, B_), R(-0.4, 1.6, 41.2, -2.2, 3.2, 46.6, 0.42, B_),
              R(-1.6, -1.6, 44.6, -2.3, -2.3, 46.8, 0.3, B_D), R(-1.6, 2.6, 44.6, -2.3, 3.3, 46.8, 0.3, B_D)]
    return s


def hg_topknot_circlet():  # a bronze band with little forked prongs
    return band(38.5, MET, 0.38, 0.2) + points(5, 38.8, 1.0, MET, 'ball', 0.3) + gems(38.5, TEAM, 1)


def hg_himiko():
    return band(38.5, MET, 0.34, 0.25) + [E(4.2, y, 38.6, 0.3, 0.32, 0.42, COAT) for y in (-1.4, 0.5, 2.4)] + \
        both([R(1.0, -3.0, 38.4, 1.4, -3.4, 35.2, 0.22, MET), E(1.4, -3.45, 34.9, 0.4, 0.3, 0.55, COAT)]) + [E(4.25, 0.5, 39.05, 0.3, 0.3, 0.3, TEAM)]


def hg_nasal():
    s = [E(0.85, 0.5, 35.6, 3.75, 3.65, 3.95, MET_D, {'x': [-9, 2.6], 'z': [31.4, 38.5]}),
         E(2.6, 0.5, 33.2, 1.9, 3.1, 1.6, MET_D, {'x': [2.4, 9], 'z': [31.4, 34.45]})]
    s += [E(0.85, 0.5, 38.4, 3.55, 3.45, 2.6, MET, {'z': [37.7, 41]})]
    s += [E(0.75 - 0.1 * k, 0.5, 40.6 + 0.65 * k, 2.6 - 0.62 * k, 2.5 - 0.6 * k, 0.8, MET) for k in range(4)]
    s += [E(0.85, 0.5, 38.0, 3.62, 3.52, 0.3, TEAM, {'z': [37.7, 38.3]}), BX(4.05, 0.2, 35.9, 4.55, 0.8, 38.6, MET, 0.15)]
    return s


def hg_fleurs(n=5, tip='fleur', h=0.9, arch=False, cross=False, pend=False, gemc=B_):
    s = band(38.55, MET, 0.5, 0.15) + points(n, 39.0, h, MET, tip) + gems(38.55, gemc, 3)
    if arch:
        s += [R(4.25, 0.5, 39.6, 0.9, 0.5, 42.6, 0.38, MET), R(0.9, 0.5, 42.6, -2.4, 0.5, 39.6, 0.38, MET), E(0.9, 0.5, 42.0, 2.9, 2.8, 1.8, B_, {'z': [40.0, 43]})]
    if cross:
        top = 43.6 if arch else 41.4
        s += [R(0.9, 0.5, top - 1.2, 0.9, 0.5, top + 0.8, 0.3, MET), R(0.9, -0.2, top + 0.1, 0.9, 1.2, top + 0.1, 0.28, MET)]
    if pend:
        s += both([R(1.6, -2.75, 38.2, 1.7, -3.0, 34.6, 0.22, MET), E(1.7, -3.0, 34.3, 0.38, 0.32, 0.45, gemc)])
    return s


def hg_imperial():  # an eight-plate crown with a single arch and a cross
    s = [E(0.85, 0.5, 39.2, 3.45, 3.35, 1.0, MET, {'z': [38.3, 40.1]})]
    s += ring(0.85, 0.5, 39.2, 3.46, 3.36, 8, lambda x, y, z, a: [E(x, y, z, 0.35, 0.35, 0.35, B_ if int(math.degrees(a) / 45) % 2 else TEAM)], 0)
    s += points(8, 39.9, 0.7, MET, 'ball', 0.3, -90, 180)
    s += [R(3.9, 0.5, 40.0, 0.85, 0.5, 42.4, 0.35, MET), R(0.85, 0.5, 42.4, -2.1, 0.5, 40.0, 0.35, MET),
          R(4.1, 0.5, 40.4, 4.1, 0.5, 42.0, 0.3, MET), R(4.1, -0.15, 41.4, 4.1, 1.15, 41.4, 0.28, MET)]
    return s


def hg_coif_crown():
    return hg_nasal()[:2] + [E(0.85, 0.5, 38.0, 3.55, 3.45, 2.5, MET_D, {'z': [37.6, 41]})] + band(38.8, MET, 0.42, 0.3) + points(5, 39.2, 0.7, MET, 'trefoil', 0.3) + gems(38.8, TEAM, 1)


def hg_kamelaukion():
    s = [E(0.85, 0.5, 39.2, 3.5, 3.4, 2.8, MET, {'z': [38.0, 42.2]}), E(0.85, 0.5, 38.4, 3.6, 3.5, 0.5, MET_L, {'z': [37.9, 38.9]})]
    s += ring(0.85, 0.5, 39.7, 3.48, 3.38, 7, lambda x, y, z, a: [E(x, y, z, 0.38, 0.38, 0.38, B_)], -90, 180)
    s += [E(4.28, 0.5, 40.6, 0.4, 0.45, 0.45, TEAM)]
    s += [R(0.85, 0.5, 41.6, 0.85, 0.5, 43.4, 0.3, MET), R(0.85, -0.2, 42.8, 0.85, 1.2, 42.8, 0.28, MET)]
    s += both([R(2.4, -2.75, 38.3, 2.5, -3.0, 34.2, 0.24, 'n'), E(2.5, -3.0, 35.8, 0.34, 0.34, 0.34, 'n'), E(2.5, -3.0, 34.6, 0.4, 0.4, 0.4, 'n')])
    return s


def hg_monomakh():
    s = [E(0.85, 0.5, 39.6, 3.2, 3.1, 2.9, MET, {'z': [38.8, 43]})]
    s += [R(0.85 + 3.0 * math.cos(math.radians(a)), 0.5 + 2.9 * math.sin(math.radians(a)), 39.2, 0.85 + 1.0 * math.cos(math.radians(a)), 0.5 + 1.0 * math.sin(math.radians(a)), 42.3, 0.22, MET_L) for a in (-60, -20, 20, 60, 180)]
    s += [E(0.85, 0.5, 38.8, 3.75, 3.65, 1.0, COAT, {'z': [37.8, 39.8]})] + gems(39.9, B_, 3) + [E(4.0, 0.5, 41.0, 0.32, 0.32, 0.32, TEAM)]
    s += [R(0.85, 0.5, 42.4, 0.85, 0.5, 44.0, 0.28, MET), R(0.85, -0.15, 43.4, 0.85, 1.15, 43.4, 0.26, MET), E(0.85, 0.5, 42.5, 0.55, 0.55, 0.45, 'n')]
    return s


def hg_norse():
    s = [E(0.85, 0.5, 38.4, 3.6, 3.5, 2.9, MET, {'z': [37.6, 42]}), R(4.0, 0.5, 38.2, 0.85, 0.5, 41.4, 0.38, MET_L),
         R(4.15, -1.85, 38.05, 4.15, 2.85, 38.05, 0.38, MET), R(4.45, 0.5, 38.1, 4.55, 0.5, 35.9, 0.4, MET)]
    s += both([R(4.1, -1.85, 38.0, 4.1, -1.85, 36.6, 0.3, MET), R(4.1, -1.85, 36.5, 4.3, -0.15, 36.3, 0.3, MET)])
    s += [E(0.85, 0.5, 37.9, 3.66, 3.56, 0.3, TEAM, {'z': [37.6, 38.2]})]
    return s


def hg_sharbush():
    return [E(0.85, 0.5, 38.6, 3.75, 3.65, 1.2, COAT, {'z': [37.6, 39.8]}),
            E(0.8, 0.5, 40.2, 2.95, 2.85, 1.9, B_), E(0.6, 0.5, 41.7, 2.1, 2.0, 1.5, B_), E(0.4, 0.5, 43.0, 1.1, 1.1, 1.0, B_), E(0.3, 0.5, 43.9, 0.5, 0.5, 0.5, MET),
            E(3.55, 0.5, 40.3, 0.42, 0.55, 0.6, MET), E(3.7, 0.5, 40.3, 0.3, 0.32, 0.32, TEAM), R(3.4, 0.5, 40.8, 2.9, 0.2, 43.2, 0.25, 'n')]


def hg_pericles():
    return hg_corinthian()


HEADGEAR = {
    'laurel': hg_laurel, 'diadem': lambda: hg_diadem('n'), 'corinthian': hg_corinthian, 'nemes': hg_nemes, 'queen_egypt': hg_queen_egypt,
    'kidaris': hg_kidaris, 'veil': hg_veil, 'bronze_helmet': hg_bronze_helmet, 'celtic_helmet': hg_celtic_helmet, 'brow_band': hg_torc_band,
    'scythian': hg_scythian, 'eagle_crown': hg_eagle_crown, 'mian_red': lambda: hg_mianguan('e'), 'mian_jade': lambda: hg_mianguan(COAT),
    'guan_tall': lambda: hg_guan('tall'), 'guan_board': lambda: hg_guan('board'), 'guan_jade': lambda: hg_guan('jade'), 'guan_round': lambda: hg_guan('round'),
    'guan_wings': lambda: hg_guan('wings'), 'guan_fur': lambda: hg_guan('fur'), 'bronze_prongs': hg_topknot_circlet, 'himiko': hg_himiko, 'nasal': hg_nasal,
    'fleur': lambda: hg_fleurs(5, 'fleur'), 'imperial': hg_imperial, 'coif_crown': hg_coif_crown, 'castile': lambda: hg_fleurs(5, 'trefoil', 0.8),
    'pendant_crown': lambda: hg_fleurs(5, 'ball', 0.7, False, True, True), 'arched_fleur': lambda: hg_fleurs(5, 'fleur', 1.0, True, True),
    'kamelaukion': hg_kamelaukion, 'monomakh': hg_monomakh, 'norse': hg_norse, 'sharbush': hg_sharbush, 'none': lambda: [],
}

# ---------------------------------------------------------------- bodies

def torso(c=A, heavy=False):
    k = 1.08 if heavy else 1.0
    return [E(0, 0.5, 25, 4.2 * k, 5.7 * k, 7, c), E(0, 0.5, 17.6, 3.3 * k, 4.6 * k, 2.6, c), E(0.2, 0.5, 29.6, 3.7 * k, 6.0 * k, 2.4, c)]


def b_toga():
    return [R(1.3, 4.9, 31.0, 4.1, -2.6, 20.0, 2.05, COAT), E(0.2, 4.9, 30.2, 2.5, 2.2, 1.7, COAT),
            R(3.0, 3.4, 31.2, 5.0, -3.4, 20.6, 0.55, TEAM), R(3.4, 5.2, 28.0, 3.9, 3.4, 18.0, 1.0, COAT_D)]


def b_cuirass(c=MET):
    return [E(0, 0.5, 25, 4.35, 5.8, 7, c, {'z': [19, 31]}), E(0.2, 0.5, 29.6, 3.8, 6.1, 2.5, c), both([E(3.0, -1.1, 27.6, 1.5, 2.0, 1.5, MET_L)])[0], both([E(3.0, -1.1, 27.6, 1.5, 2.0, 1.5, MET_L)])[1],
            E(0, 0.5, 19.6, 4.45, 5.9, 0.5, LEA, {'z': [19.1, 20.1]})] + \
        [R(3.6, y, 19.2, 3.9, y, 16.2, 0.45, LEA) for y in (-3, -1.6, -0.2, 1.2, 2.6, 4)] + \
        [E(0.3, 4.8, 30.2, 2.6, 2.3, 1.9, TEAM), R(1.4, 5.8, 30.0, -2.6, 6.4, 20.0, 1.0, TEAM), E(1.6, 4.9, 30.5, 0.6, 0.6, 0.6, MET_L)]


def b_chiton():
    return [R(1.4, 4.8, 31.0, 4.0, -2.0, 20.5, 1.7, COAT), E(0.3, 4.8, 30.2, 2.4, 2.1, 1.7, COAT), R(3.2, 3.3, 31.0, 4.9, -2.9, 21.0, 0.45, TEAM)]


def b_sash():
    return [R(3.3, -3.8, 30.6, 4.4, 3.6, 19.8, 0.85, TEAM)]


def b_belt(c=TEAM):
    return [E(0.2, 0.5, 20.3, 4.4, 5.85, 1.0, c, {'z': [19.5, 21.1]})]


def b_vneck(c=B_):
    return both([R(2.6, -2.8, 31.2, 4.0, 0.5, 26.8, 0.55, c)])


def b_cross_collar():
    return [R(2.2, 4.4, 31.4, 4.2, -2.4, 23.4, 0.95, B_), R(2.2, -3.3, 31.4, 4.0, 1.2, 26.4, 0.85, B_)] + \
        [E(0.2, 0.5, 20.6, 4.55, 6.0, 1.3, TEAM, {'z': [19.5, 21.8]}), R(4.4, 0.5, 20.0, 4.6, 0.5, 15.6, 0.55, TEAM)]


def b_usekh():
    return [E(1.0, 0.5, 30.8, 4.15, 5.6, 2.5, MET, {'z': [28.6, 32.0]}),
            E(1.0, 0.5, 30.8, 4.18, 5.63, 2.53, TEAM, {'z': [29.6, 30.2]}),
            E(1.0, 0.5, 30.8, 4.18, 5.63, 2.53, B_, {'z': [30.7, 31.2]})] + \
        [E(1.0 + 4.1 * math.cos(a), 0.5 + 5.5 * math.sin(a), 28.6, 0.3, 0.3, 0.38, MET_L) for a in [math.radians(d) for d in range(-75, 80, 25)]]


def b_torc():
    s = ring(0.6, 0.5, 31.9, 1.9, 2.1, 9, lambda x, y, z, a: [E(x, y, z, 0.5, 0.5, 0.45, MET)], 180 - 150, 300)
    return s + [E(2.4, -0.4, 31.6, 0.6, 0.6, 0.6, MET_L), E(2.4, 1.4, 31.6, 0.6, 0.6, 0.6, MET_L)]


def b_plaid():
    s = [E(0.2, 0.5, 30.0, 4.6, 6.5, 2.6, B_, {'z': [28.8, 33]})]
    s += [E(0.2, 0.5, 30.0, 4.65, 6.55, 2.65, B_D, {'z': [z, z + 0.35]}) for z in (29.2, 30.4, 31.6)]
    s += [E(2.6, -3.2, 30.4, 0.8, 0.8, 0.8, MET), E(2.75, -3.2, 30.4, 0.5, 0.5, 0.5, TEAM)]
    return s


def b_fur(ermine=False):
    s = [E(0.2, 0.5, 30.2, 4.6, 6.6, 2.4, COAT, {'z': [29.0, 33]})]
    if ermine:
        s += [E(0.2 + 4.55 * math.cos(math.radians(a)), 0.5 + 6.5 * math.sin(math.radians(a)), z, 0.22, 0.22, 0.35, 'K')
              for a in range(-80, 90, 32) for z in (29.6, 31.0)]
    return s


def b_cape():
    return [E(-3.4, 0.5, 22.5, 1.5, 6.3, 9.0, TEAM, {'z': [12, 31.5]})]


def b_mail(surcoat=True):
    s = [E(0, 0.5, 25, 4.25, 5.75, 7, MET_D), E(0.2, 0.5, 29.6, 3.75, 6.05, 2.45, MET_D)]
    s += [E(0, 0.5, 25, 4.28, 5.78, 7.02, MET, {'z': [z, z + 0.3]}) for z in (21, 23, 25, 27, 29)]
    if surcoat:
        s += [E(0, 0.5, 23.5, 4.4, 5.6, 6.4, A, {'z': [16, 28.6]}), E(0, 0.5, 23.5, 4.45, 5.65, 6.45, TEAM, {'z': [27.9, 28.6]})]
    return s


def b_kaftan():
    return [R(2.4, 4.4, 31.0, 4.3, -2.0, 18.0, 0.7, B_), R(2.6, 4.2, 30.0, 4.3, -1.7, 18.4, 0.35, MET)] + b_belt() + \
        [E(0.3, 0.5, 30.6, 4.3, 6.2, 1.6, COAT, {'z': [29.8, 32.6]})]


def b_loros():
    s = [E(0.8, 0.5, 30.4, 4.2, 5.9, 1.4, MET, {'z': [29.2, 31.8]}), BX(3.55, -0.5, 18.6, 4.55, 1.5, 29.6, MET, 0.3)]
    s += [E(4.55, 0.5, z, 0.36, 0.42, 0.42, B_ if k % 2 else TEAM) for k, z in enumerate((20.0, 22.0, 24.0, 26.0, 28.0))]
    s += ring(0.8, 0.5, 30.4, 4.15, 5.85, 7, lambda x, y, z, a: [E(x, y, z, 0.32, 0.32, 0.32, TEAM)], -80, 160)
    return s


def b_pectoral():
    return [E(3.2, 0.5, 28.6, 1.8, 4.2, 2.2, MET, {'z': [27.4, 31], 'x': [2.6, 9]}), E(3.3, 0.5, 28.6, 1.85, 4.25, 2.25, TEAM, {'z': [28.3, 28.8], 'x': [2.6, 9]})]


def b_magatama():
    return ring(0.8, 0.5, 30.6, 3.7, 4.4, 9, lambda x, y, z, a: [E(x, y, z - 1.2 * math.cos(a), 0.4, 0.32, 0.55, COAT if int(math.degrees(a)) % 3 else TEAM)], -90, 180)


def b_mirror():
    return [E(4.3, 0.5, 25.2, 0.5, 1.5, 1.5, MET), E(4.6, 0.5, 25.2, 0.3, 1.0, 1.0, MET_L), R(4.2, -0.6, 26.8, 3.0, -1.6, 30.8, 0.2, TEAM), R(4.2, 1.6, 26.8, 3.0, 2.6, 30.8, 0.2, TEAM)]


def b_lamellar():
    return [E(0, 0.5, 24.5, 4.35, 5.85, 6.6, LEA, {'z': [18, 30.6]})] + [E(0, 0.5, 24.5, 4.4, 5.9, 6.65, MET, {'z': [z, z + 0.3]}) for z in (19.4, 20.8, 22.2, 23.6, 25.0, 26.4, 27.8, 29.2)] + b_belt()


def b_clasps():
    """The owner's colour at the shoulders, where every portrait shows it: two round clasps."""
    return both([E(1.7, -3.7, 30.9, 0.75, 0.75, 0.75, MET), E(2.2, -3.7, 30.9, 0.5, 0.55, 0.55, TEAM)])


def b_collar_edge():
    return [R(2.75, 4.4, 31.5, 4.6, -2.4, 23.4, 0.38, TEAM)]


def b_wide_collar(c=B_):
    return [E(0.6, 0.5, 30.4, 3.6, 5.2, 1.6, c, {'z': [29.6, 32]})]


BODY = {
    # Every body shows the owner's colour above the chest (sash, cloak, clasps, collar edge, collar band
    # or beads), because the portrait ends there.
    'toga': lambda: torso() + b_toga(),
    'cuirass': lambda: torso() + b_cuirass() + b_clasps(),
    'cuirass_gold': lambda: torso() + b_cuirass(MET),
    'chiton': lambda: torso() + b_chiton() + b_clasps(),
    'robe_sash': lambda: torso() + b_vneck() + b_sash(),
    'usekh': lambda: torso() + b_belt() + b_usekh(),
    'kandys': lambda: torso() + b_vneck(MET) + b_belt() + b_cape() + b_clasps(),
    'purple_veil': lambda: torso() + b_vneck(MET) + b_sash(),
    'celtic': lambda: torso() + b_belt() + b_plaid() + b_torc(),
    'celtic_torc': lambda: torso() + b_belt() + b_torc() + b_cape() + b_clasps(),
    'scythian': lambda: torso(heavy=True) + b_kaftan() + b_pectoral(),
    'steppe': lambda: torso(heavy=True) + b_lamellar() + b_fur() + b_clasps(),
    'hanfu': lambda: torso() + b_cross_collar() + b_collar_edge(),
    'hanfu_fur': lambda: torso() + b_lamellar() + b_fur() + b_clasps(),
    'korea': lambda: torso() + b_cross_collar() + b_collar_edge() + b_mirror(),
    'wa': lambda: torso() + b_wide_collar(COAT) + b_magatama() + b_belt(),
    'mail': lambda: torso() + b_mail() + b_cape() + b_clasps(),
    'fleur_robe': lambda: torso() + b_fur(True) + b_sash(),
    'imperial_robe': lambda: torso() + b_vneck(MET) + b_fur() + b_sash(),
    'mail_royal': lambda: torso() + b_mail() + b_fur() + b_clasps(),
    'robe_cape': lambda: torso() + b_vneck() + b_belt() + b_cape() + b_clasps(),
    'ermine': lambda: torso() + b_fur(True) + b_belt() + b_clasps(),
    'loros': lambda: torso() + b_loros(),
    'rus': lambda: torso() + b_kaftan() + b_fur() + b_clasps(),
    'norse': lambda: torso() + b_mail(False) + b_belt() + b_fur() + b_cape() + b_clasps(),
    'seljuk': lambda: torso() + b_kaftan() + b_clasps(),
}

# ---------------------------------------------------------------- the leaders

SK = {'med': '#c48a64', 'nile': '#a46a42', 'persia': '#b57a52', 'celt': '#e0a98a', 'steppe': '#bf8a5c', 'chinese': '#d6a676',
      'east': '#d8aa80', 'latin': '#dca286', 'byz': '#c99270', 'norse': '#e4b096', 'islamic': '#b88058'}
HAIRC = {'black': '#2a221e', 'dark': '#3e2a1e', 'brown': '#5a3a24', 'grey': '#8c8780', 'white': '#c9c4bc', 'red': '#9a3e1e', 'ginger': '#b0582a',
         'blond': '#c79a52', 'fair': '#d2b070', 'auburn': '#7a3a22', 'gold': '#a8762a', 'tawny': '#8a6228'}

L = []


def leader(lid, name, civ, text, skin, hairc, *, hair='crop', beard='none', beardc=None, headgear='none', body='robe_sash', cloth, cloth2, metal='#c9a23a',
           coat='#e6e0d0', leather='#5a3a22', female=False, arms='temeria', skirt='nilfgaard', stretch=(1, 1, 1.04), **face_extra):
    L.append(dict(locals()))


# Mediterranean
leader('trajan', 'Trajan', 'Rome', 'In his fifties, a soldier emperor: the Roman fringe combed forward, clean-shaven, a laurel wreath, a gilded cuirass with a cloak pinned at the shoulder.', 'med', 'grey',
       hair='fringe', headgear='laurel', body='cuirass_gold', cloth='#8a2a22', cloth2='#c9a23a', coat='#4a7a32', stern=True)
leader('caesar', 'Julius Caesar', 'Rome', 'Lean and high-browed, the hair thin and combed forward, a gold laurel wreath, a toga over a red tunic with a stripe in the owner\'s colour.', 'med', 'brown',
       hair='fringe', headgear='laurel', body='toga', cloth='#8a2a22', cloth2='#c9a23a', coat='#a88a30', bignose=True)
leader('pericles', 'Pericles', 'Greece', 'The Athenian statesman: a full curled beard, a bronze crested helmet pushed up on his head, a white himation over a blue chiton.', 'med', 'dark',
       hair='curly', beard='full', headgear='corinthian', body='chiton', cloth='#3a5a8a', cloth2='#8a2a22', metal='#b98a3a', coat='#e8e2d4')
leader('alexander', 'Alexander the Great', 'Macedon', 'Young and clean-shaven, tousled hair swept up from the brow, a white royal diadem with its ribbons, a gold cuirass and a cloak.', 'med', 'fair',
       hair='tousled', headgear='diadem', body='cuirass_gold', cloth='#6a2a5a', cloth2='#c9a23a', coat='#f0ece0')
leader('dido', 'Dido', 'Carthage', 'The founding queen of Carthage: long dark curls, a gold diadem with small points and a pale veil, a purple robe edged in gold.', 'med', 'black',
       hair='long', headgear='veil', body='purple_veil', cloth='#5a1e52', cloth2='#c9a23a', coat='#e4d8c0', female=True, lips='1', stretch=(0.95, 0.95, 1.0))
leader('hannibal', 'Hannibal Barca', 'Carthage', 'The general: a curled black beard, a bronze helmet with cheek guards and a red plume, a bronze cuirass and a cloak.', 'med', 'black',
       hair='curly', beard='full', headgear='bronze_helmet', body='cuirass', cloth='#5a1e52', cloth2='#a82a22', metal='#a8783a', stern=True)
# Nile and Persia
leader('hatshepsut', 'Hatshepsut', 'Egypt', 'The female pharaoh in full regalia: the striped nemes with the cobra at the brow, the plaited false beard, a broad jewelled collar.', 'nile', 'black',
       hair='bald', beard='false', headgear='nemes', body='usekh', cloth='#e8e0c8', cloth2='#2a4a9a', metal='#d4a838', female=True, kohl=True, stretch=(0.96, 0.96, 1.04))
leader('cleopatra', 'Cleopatra', 'Egypt', 'The last queen of Egypt: a black bob wig banded with gold, a gold diadem with the cobra, kohl-lined eyes, a broad collar over white linen.', 'nile', 'black',
       hair='wig', headgear='queen_egypt', body='usekh', cloth='#ece4d0', cloth2='#2a6a6a', metal='#d4a838', female=True, kohl=True, lips='1', stretch=(0.94, 0.94, 1.0))
leader('cyrus', 'Cyrus', 'Persia', 'The Great King: a long square beard curled in rows, a tall crenellated gold crown, a purple robe with a gold neck and a cloak.', 'persia', 'black',
       hair='curly', beard='square', headgear='kidaris', body='kandys', cloth='#4a2a6a', cloth2='#c9a23a', metal='#d4a838', bignose=True)
# Celtic
leader('ambiorix', 'Ambiorix', 'Gaul', 'A Belgic war chief: limed hair swept back in spikes, long drooping moustaches, a gold torc and a checked cloak.', 'celt', 'tawny',
       hair='spiked', beard='gaul', body='celtic', cloth='#5a6a3a', cloth2='#8a3a2a', metal='#c9a23a')
leader('vercingetorix', 'Vercingetorix', 'Gaul', 'The Arvernian king: long hair and long moustaches, a bronze helmet with little wings of bronze and a knob in his colours, a torc and a cloak.', 'celt', 'auburn',
       hair='long', beard='gaul', headgear='celtic_helmet', body='celtic_torc', cloth='#3a5a6a', cloth2='#8a3a2a', metal='#b98a3a')
leader('boudica', 'Boudica', 'Britons', 'The Iceni queen: a mass of red hair in two long braids, a gold band at the brow, a great gold torc and a checked cloak.', 'celt', 'red',
       hair='braids', headgear='brow_band', body='celtic', cloth='#3a6a4a', cloth2='#8a5a2a', metal='#c9a23a', female=True, stretch=(0.96, 0.96, 1.02))
# Steppe
leader('ateas', 'Ateas', 'Scythians', 'The old Scythian king: a long grey beard, the pointed felt hood with its long flaps, a gold pectoral over a horseman\'s coat.', 'steppe', 'grey',
       hair='long', beard='long', headgear='scythian', body='scythian', cloth='#8a5a2a', cloth2='#5a2a3a', metal='#d4a838', coat='#8a5a3a', stern=True)
leader('modu', 'Modu Chanyu', 'Xiongnu', 'The Xiongnu chanyu: a fur cap ringed in gold with a gold eagle on top, long moustaches, lamellar armour and a fur collar.', 'steppe', 'black',
       hair='long', beard='wide', headgear='eagle_crown', body='steppe', cloth='#6a4a2a', cloth2='#3a3a3a', metal='#d4a838', coat='#6a4a32', leather='#5a3a22', stern=True)
# Chinese
leader('emperor_wu', 'Emperor Wu', 'Han', 'The Han emperor: the flat-topped mianguan with strings of beads at front and back, a thin moustache and chin tuft, a yellow robe with a black crossed collar.', 'chinese', 'black',
       hair='topknot', beard='goatee', headgear='mian_jade', body='hanfu', cloth='#b8902a', cloth2='#1e1e22', metal='#c9a23a', coat='#5a9a6a', arms='church', skirt='church')
leader('ying_zheng', 'Ying Zheng', 'Qin', 'The First Emperor: a stern face, the mianguan with strings of beads in his colour, a black robe of the water virtue edged in red.', 'chinese', 'black',
       hair='topknot', beard='goatee', headgear='mian_red', body='hanfu', cloth='#1e1e24', cloth2='#8a2a22', metal='#c9a23a', arms='church', skirt='church', stern=True)
leader('wuling', 'King Wuling', 'Zhao', 'The king who dressed his army as horsemen: a fur cap with two pheasant tail feathers, lamellar armour and a fur collar instead of court robes.', 'chinese', 'black',
       hair='topknot', beard='goatee', headgear='guan_fur', body='hanfu_fur', cloth='#6a4a2a', cloth2='#3a6a4a', metal='#c9a23a', coat='#7a5a3a')
leader('huai', 'King Huai', 'Chu', 'A king of Chu in the southern style: a tall cap leaning back, a long thin beard, a red robe with a black crossed collar.', 'chinese', 'black',
       hair='topknot', beard='long', headgear='guan_tall', body='hanfu', cloth='#9a2a22', cloth2='#1e1e22', metal='#c9a23a', arms='church', skirt='church')
leader('min_of_qi', 'King Min', 'Qi', 'The proud king of Qi: a gold cap set with jade discs, a short beard, a deep blue robe with a gold collar.', 'chinese', 'black',
       hair='topknot', beard='short', headgear='guan_jade', body='hanfu', cloth='#2a3a6a', cloth2='#c9a23a', metal='#d4a838', coat='#5aa07a', arms='church', skirt='church')
leader('xiang_of_wei', 'King Xiang of Wei', 'Wei', 'A king of Wei: a black cap with a raised front board and a pin, a moustache and chin tuft, a green robe with a dark collar.', 'chinese', 'black',
       hair='topknot', beard='goatee', headgear='guan_board', body='hanfu', cloth='#3a6a4a', cloth2='#1e2a22', metal='#c9a23a', arms='church', skirt='church')
leader('xiang_of_hann', 'King Xiang of Hann', 'Hann', 'A king of Hann: a low rounded cap banded in his colour, clean-shaven, a brown robe with a pale collar.', 'chinese', 'black',
       hair='topknot', beard='stubble', headgear='guan_round', body='hanfu', cloth='#6a4a2a', cloth2='#d8ccb0', metal='#c9a23a', arms='church', skirt='church')
leader('zhao_of_yan', 'King Zhao of Yan', 'Yan', 'The king of Yan in the cold north east: a black cap with two stiff side wings, a full beard, a grey-blue robe over a fur collar.', 'chinese', 'black',
       hair='topknot', beard='full', headgear='guan_wings', body='hanfu', cloth='#4a5a6a', cloth2='#1e1e22', metal='#c9a23a', arms='church', skirt='church')
# East Sea
leader('jun', 'King Jun', 'Gojoseon', 'The last king of Gojoseon: hair in a topknot, a bronze band with small forked prongs, a short beard, a white robe and a bronze mirror on his chest.', 'east', 'black',
       hair='topknot', beard='short', headgear='bronze_prongs', body='korea', cloth='#e4ddcc', cloth2='#3a4a6a', metal='#b98a3a')
leader('himiko', 'Himiko', 'Wa', 'The shaman queen of Wa: long straight black hair with a heavy fringe, a gold band with jade beads, a jade bead necklace over a white robe.', 'east', 'black',
       hair='straight', headgear='himiko', body='wa', cloth='#ece6d8', cloth2='#8a2a22', metal='#c9a23a', coat='#3a8a5a', female=True, lips='1', stretch=(0.94, 0.94, 1.0))
# Latin
leader('william', 'William the Conqueror', 'England', 'The Norman duke-king: clean-shaven, a conical nasal helmet over a mail coif, a mail hauberk under a surcoat, a cloak.', 'latin', 'brown',
       hair='norman', headgear='nasal', body='mail', cloth='#8a2a22', cloth2='#c9a23a', metal='#a8a8a8', stern=True)
leader('philip_augustus', 'Philip Augustus', 'France', 'The Capetian king: a short beard, a gold crown with fleurs, a blue robe and an ermine collar.', 'latin', 'brown',
       hair='long', beard='short', headgear='fleur', body='fleur_robe', cloth='#2a3a8a', cloth2='#c9a23a', metal='#d4a838', coat='#f0ece4')
leader('barbarossa', 'Frederick Barbarossa', 'Holy Roman Empire', 'The red-bearded emperor: a full red beard, an eight-plated crown with a single arch and a cross, a robe with a gold neck and a fur mantle.', 'latin', 'red',
       hair='long', beard='full', headgear='imperial', body='imperial_robe', cloth='#6a1e2a', cloth2='#c9a23a', metal='#d4a838', coat='#8a6a4a')
leader('robert_bruce', 'Robert the Bruce', 'Scotland', 'The king of Scots in harness: a short beard, a gold circlet over his mail coif, a mail hauberk under a surcoat, a fur collar.', 'latin', 'brown',
       hair='crop', beard='short', headgear='coif_crown', body='mail_royal', cloth='#2a4a8a', cloth2='#c9a23a', metal='#a8a8a8', coat='#7a5a3a', stern=True)
leader('alfonso_vi', 'Alfonso VI', 'Castile and León', 'The emperor of all Spain: a dark full beard, a gold crown with trefoil points, a red robe and a cloak.', 'latin', 'dark',
       hair='long', beard='full', headgear='castile', body='robe_cape', cloth='#8a2a22', cloth2='#c9a23a', metal='#d4a838')
leader('ladislaus', 'Ladislaus I', 'Hungary', 'The knight-king of Hungary: a long forked beard, a crown with a cross and jewelled pendants at the temples, a red robe with a fur mantle.', 'latin', 'brown',
       hair='long', beard='forked', headgear='pendant_crown', body='imperial_robe', cloth='#8a2a22', cloth2='#3a6a3a', metal='#d4a838', coat='#7a5a3a')
leader('casimir', 'Casimir the Great', 'Poland', 'The builder king: long curled hair and a long beard, an arched crown of fleurs with a cross, an ermine mantle over a red robe.', 'latin', 'brown',
       hair='long', beard='long', headgear='arched_fleur', body='ermine', cloth='#8a2a2a', cloth2='#c9a23a', metal='#d4a838', coat='#f0ece4')
# Orthodox
leader('alexios', 'Alexios I Komnenos', 'Byzantium', 'The emperor: a long dark beard, a domed jewelled crown with strings of pearls at the temples, the gold loros set with stones over a purple robe.', 'byz', 'dark',
       hair='long', beard='long', headgear='kamelaukion', body='loros', cloth='#4a1e5a', cloth2='#a82a22', metal='#d4a838', coat='#f2eee6', arms='church', skirt='church')
leader('vladimir_monomakh', 'Vladimir Monomakh', 'Kievan Rus\'', 'The grand prince of Kiev: a long grey-brown beard, a gold cap with a fur rim and a cross, a red kaftan edged in gold with a fur collar.', 'latin', 'brown',
       hair='long', beard='long', headgear='monomakh', body='rus', cloth='#8a2a22', cloth2='#c9a23a', metal='#d4a838', coat='#6a4a32')
# Norse
leader('harald', 'Harald Hardrada', 'Norway', 'The last great viking king: long fair hair and beard, a round helmet with a spectacle guard, mail under a fur collar, a cloak.', 'norse', 'gold',
       hair='long', beard='full', headgear='norse', body='norse', cloth='#3a4a6a', cloth2='#8a2a22', metal='#9a9aa0', coat='#7a6248', stern=True)
# Islamic
leader('alp_arslan', 'Alp Arslan', 'Seljuk Turks', 'The Seljuk sultan: his famous long moustaches swept out, a tall pointed cap with a fur brim and a plume, a kaftan edged in gold.', 'islamic', 'black',
       hair='crop', beard='wide', headgear='sharbush', body='seljuk', cloth='#2a5a4a', cloth2='#8a2a22', metal='#d4a838', coat='#6a4a32', stern=True)


# Envoys (December 2026): one figure per region for city-state faces, plainer than the rulers (no
# crowns), named atlas-envoy-<look>; tools/gen/leader-portraits.mjs uses them for every city-state of that look.
ENVOY = set()


def envoy(look, name, text, skin, hairc, **kw):
    leader(look, name, 'City-state envoy', text, skin, hairc, **kw)
    ENVOY.add(look)


envoy('mediterranean', 'Mediterranean envoy', 'A city magistrate: short curled hair and beard, a white chiton with a blue cloak pinned at the shoulders.', 'med', 'dark',
      hair='curly', beard='short', body='chiton', cloth='#e8e2d4', cloth2='#3a5a8a', metal='#b98a3a')
envoy('nile_persia', 'Nile and Persian envoy', 'A court scribe: a dark curled beard, a plain cap band, a long robe with a gold neck and a cloak.', 'persia', 'black',
      hair='curly', beard='square', headgear='brow_band', body='kandys', cloth='#6a4a2a', cloth2='#c9a23a', metal='#c9a23a')
envoy('celtic', 'Celtic envoy', 'A tribal elder: long hair and moustaches, a bronze torc and a checked cloak.', 'celt', 'ginger',
      hair='long', beard='gaul', body='celtic', cloth='#5a6a3a', cloth2='#8a3a2a', metal='#b98a3a')
envoy('chinese', 'Chinese envoy', 'A scholar official: a small black cap, a thin moustache and tuft, a blue robe with a black crossed collar.', 'chinese', 'black',
      hair='topknot', beard='goatee', headgear='guan_round', body='hanfu', cloth='#2a4a6a', cloth2='#1e1e22', metal='#c9a23a', arms='church', skirt='church')
envoy('east_sea', 'East Sea envoy', 'A village elder: hair in a topknot, a short beard, a white robe and a bronze mirror on his chest.', 'east', 'black',
      hair='topknot', beard='short', body='korea', cloth='#e4ddcc', cloth2='#5a4a3a', metal='#b98a3a')
envoy('steppe', 'Steppe envoy', 'A horseman of the steppe: long moustaches, lamellar armour and a fur collar.', 'steppe', 'black',
      hair='long', beard='wide', body='steppe', cloth='#6a4a2a', cloth2='#3a3a3a', metal='#9a9aa0', coat='#6a4a32')
envoy('latin', 'Latin envoy', 'A merchant burgher: a short beard, a red robe with a dark cloak.', 'latin', 'brown',
      hair='crop', beard='short', body='robe_cape', cloth='#8a3a2a', cloth2='#3a3a4a', metal='#a8a8a8')
envoy('orthodox', 'Orthodox envoy', 'A city notable: a long dark beard, a kaftan edged in gold with a fur collar.', 'byz', 'dark',
      hair='long', beard='long', body='rus', cloth='#3a4a6a', cloth2='#c9a23a', metal='#c9a23a', coat='#6a4a32')
envoy('norse', 'Norse envoy', 'A jarl\'s man: long fair hair and beard, mail under a fur collar and a cloak.', 'norse', 'blond',
      hair='long', beard='full', body='norse', cloth='#5a4a3a', cloth2='#3a5a6a', metal='#9a9aa0', coat='#7a6248')
envoy('islamic', 'Islamic envoy', 'A city qadi: a full dark beard, a kaftan edged in gold over a green robe.', 'islamic', 'black',
      hair='crop', beard='full', body='seljuk', cloth='#2a5a3a', cloth2='#c9a23a', metal='#c9a23a', coat='#e8e2d4')


def model(d):
    lid = d['lid']
    mid = ('atlas-envoy-' if lid in ENVOY else 'atlas-leader-') + lid.replace('_', '-')
    fs = face(dict(d, **d.get('face_extra', {})))
    head = {'name': 'Face', 'text': d['text'], 'pieces': [{'bone': 'head', 'shapes': fs[:1] + scaled(fs[1:])}]}
    hg = {'name': 'Headgear', 'text': d['headgear'], 'pieces': [{'bone': 'head', 'shapes': scaled(HEADGEAR[d['headgear']]())}]}
    body_shapes = BODY[d['body']]()
    cape = [s for s in body_shapes if 'ell' in s and s['ell'][0] < -3 and s['ell'][2] < 24]
    chest = [s for s in body_shapes if s not in cape]
    pieces = [{'bone': 'chest', 'shapes': chest}] + ([{'bone': 'cape', 'shapes': cape}] if cape else [])
    body = {'name': 'Upper body', 'text': d['body'], 'pieces': pieces}
    hairc = HAIRC[d['hairc']]
    return mid, {
        'format': 'sprite-forge-voxel/2',
        'licence': 'Original art by the owner of Atlas, MIT',
        'credits': 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original design after the dress of the period, not a likeness of any artwork',
        'id': mid, 'name': f"{d['name']} ({d['civ']})", 'template': 'ruler', 'pack': 'medieval', 'text': d['text'],
        'parts': {'legs': 'under', 'boots': 'hidden', 'skirt': d['skirt'], 'body': 'leader', 'head': 'leader', 'headgear': 'leader', 'arms': d['arms']},
        'ownParts': {'body': {'leader': body}, 'head': {'leader': head}, 'headgear': {'leader': hg}},
        'colours': {'skin': SK[d['skin']], 'clothA': d['cloth'], 'clothB': d['cloth2'], 'metal': d['metal'], 'leather': d['leather'],
                    'accent': '#a8322a', 'coat': d['coat'], 'trim': hairc},
        'team': 'accent', 'size': 'hd', 'style': 'rendered', 'anims': ['idle'], 'stretch': list(d['stretch']),
    }


if __name__ == '__main__':
    import sys
    only = set(sys.argv[1:])
    ids = []
    for d in L:
        mid, m = model(d)
        if only and d['lid'] not in only and mid not in only:
            continue
        with open(os.path.join(OUT, mid + '.json'), 'w') as f:
            json.dump(m, f, separators=(',', ':'))
            f.write('\n')
        ids.append(mid)
    print(' '.join(ids))
