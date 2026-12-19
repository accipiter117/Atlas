# Atlas map art for the Sprite Forge 3D: districts, improvements, resources, features and hills.
# The brief is the project doc "Atlas map art plan" (claude/atlas-map-art-plan.md).
# Everything is drawn here in code from simple shapes, so it is all original art.
#
# Run: python3 tools/gen/forge-map-art.py [ids...]   (writes forge/voxel/models/<id>.json)
# then: node tools/gen/forge-voxel-fit.mjs <list.json>  and  node tools/gen/forge-voxel.mjs --only <ids>
# The script prints the ids it wrote and leaves their list in /tmp/map-art-ids.json.

import json, math, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
MODELS = os.path.join(ROOT, 'forge', 'voxel', 'models')
LICENCE = 'Original art by the owner of Atlas, MIT'
CREDITS = 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode, in code from simple shapes; original designs, not copies of any game or artwork'
OUT = {}


def model(id, name, text, template, shapes, colours, fit, sway=None, team=None, yaw=30, idle=None, spots=None, extra=None, stretch=None):
    if stretch:
        k = stretch[2]
        shapes = [zs(x, k) for x in shapes]; sway = [zs(x, k) for x in (sway or [])] or None
        extra = {b: [zs(x, k) for x in v] for b, v in (extra or {}).items()}
    m = {'format': 'sprite-forge-voxel/2', 'licence': LICENCE, 'credits': CREDITS, 'id': id, 'name': name, 'text': text,
         'template': template, 'pack': 'ww1-france', 'parts': {}, 'extra': [{'bone': 'base', 'shapes': shapes}],
         'colours': colours, 'style': {'detail': 1, 'smooth': True, 'ao': True, 'edges': 'ink', 'cast': True},
         'yaw': yaw, 'fit': fit}
    if sway: m['extra'].append({'bone': 'sway', 'shapes': sway})
    for b, s in (extra or {}).items(): m['extra'].append({'bone': b, 'shapes': s})
    if team: m['team'] = team
    if template == 'piece' or idle: m['timelines'] = {'walk': {'name': 'Still', 'frames': 1, 'keys': [{'root': [0, 0, 0], 'bones': {}}]}}
    if idle: m.setdefault('timelines', {})['idle'] = idle
    if spots: m['spots'] = spots
    OUT[id] = m


def zs(s, k):
    # Stretch a shape upwards by k (buildings read better a little taller than true scale on the map).
    s = json.loads(json.dumps(s))
    if 'cut' in s: s['cut'] = zs(s['cut'], k); return s
    if 'box' in s: b = s['box']; b[2] *= k; b[5] *= k
    if 'rbox' in s: b = s['rbox']; b[2] *= k; b[5] *= k
    if 'rod' in s: b = s['rod']; b[2] *= k; b[5] *= k
    if 'ell' in s: b = s['ell']; b[2] *= k; b[5] *= k
    if 'at' in s: s['at'][2] *= k
    if 'clip' in s and 'z' in s['clip']: s['clip']['z'] = [v * k for v in s['clip']['z']]
    return s


def flag_idle(bone='sway'):
    # A banner stirring: the sway bone rocks a little either way.
    a = [0, 6, 10, 6, 0, -6, -10, -6]
    return {'name': 'Idle: the banner stirs in the wind', 'frames': 8, 'keys': [{'root': [0, 0, 0], 'bones': {bone: [0, 0, v]}} for v in a]}


# ---------------- Shape helpers (x east, y north, z up; the camera looks from the south, a little east) ----------------
def box(x0, y0, z0, x1, y1, z1, c): return {'box': [x0, y0, z0, x1, y1, z1], 'c': c}
def rbx(x0, y0, z0, x1, y1, z1, c, r=0.3): return {'rbox': [x0, y0, z0, x1, y1, z1], 'r': r, 'c': c}
def rod(a, b, r, c): return {'rod': [*a, *b], 'r': r, 'c': c}
def ell(cx, cy, cz, rx, ry, rz, c, clip=None):
    s = {'ell': [cx, cy, cz, rx, ry, rz], 'c': c}
    if clip: s['clip'] = clip
    return s


def gable_x(x0, x1, y0, y1, z, c, eave=1):
    # A pitched roof with its ridge running east to west: steps narrowing in y, an eave overhang.
    out = []; w = (y1 - y0) / 2; k = 0
    yc = (y0 + y1) / 2
    while w - k >= 0:
        out.append(box(x0 - eave, yc - (w - k) - (eave if k == 0 else 0), z + k * 0.5, x1 + eave, yc + (w - k) + (eave if k == 0 else 0), z + k * 0.5, c))
        k += 1
    return out


def gable_y(x0, x1, y0, y1, z, c, eave=1):
    # A pitched roof with its ridge running north to south, so the gable end faces the viewer.
    out = []; w = (x1 - x0) / 2; k = 0
    xc = (x0 + x1) / 2
    while w - k >= 0:
        out.append(box(xc - (w - k) - (eave if k == 0 else 0), y0 - eave, z + k * 0.5, xc + (w - k) + (eave if k == 0 else 0), y1 + eave, z + k * 0.5, c))
        k += 1
    return out


def colonnade_x(x0, x1, y, z0, z1, step, c='3', r=0.45):
    out = []; x = x0
    while x <= x1 + 0.01:
        out.append(rod((x, y, z0), (x, y, z1), r, c)); x += step
    return out


def cypress(x, y, h=7, c='l'):
    return [rod((x, y, 0), (x, y, 1), 0.35, 'b'), ell(x, y, 1 + h / 2, 0.9, 0.9, h / 2, c)]


def olive(x, y, s=1.0):
    return [rod((x, y, 0), (x + 0.4 * s, y, 2.2 * s), 0.4 * s, 'b'), ell(x + 0.3 * s, y, 3.2 * s, 2.0 * s, 1.7 * s, 1.3 * s, 'k'), ell(x - 0.6 * s, y + 0.5, 3.6 * s, 1.2 * s, 1.1 * s, 0.9 * s, 'l')]


def banner(x, y, h, c='g'):
    # A pole on the base and a cloth in the owner's colour on the sway bone (so it stirs).
    return [rod((x, y, 0), (x, y, h + 0.5), 0.25, 'b')], [box(x + 0.3, y, h - 2.5, x + 2.6, y, h, c), box(x + 2.6, y, h - 2.0, x + 3.0, y, h - 0.5, c)]


# ---------------- Mediterranean district colours ----------------
# skin: whitewash and lime plaster; clothA: terracotta roof tiles; clothB: dressed limestone;
# metal: bronze; leather: timber and shade; accent: the owner's colour; coat: paving and beaten earth; trim: cypress and olive green.
MED = {'skin': '#ece4d2', 'clothA': '#b0502e', 'clothB': '#b8a27a', 'metal': '#b88a3a', 'leather': '#5a3c24',
       'accent': '#b03028', 'coat': '#4e6a34', 'trim': '#3e6fb2'}
MED_TRIM_DOME = '#5f9a82'


def yard(x0, y0, x1, y1, c='l'):
    return [box(x0, y0, 0, x1, y1, 0, c)]


def portico_s(x0, x1, y, z0, z1, step=2.2):
    # A row of columns on the south face with a shaded back wall a step behind, so the columns read.
    out = [box(x0, y + 1, z0, x1, y + 1, z1, 'a')]
    x = x0 + 0.5
    while x <= x1 - 0.4: out.append(rod((x, y, z0), (x, y, z1), 0.5, '4')); x += step
    out.append(box(x0 - 0.3, y - 0.4, z1, x1 + 0.3, y + 1, z1 + 0.6, '3'))   # entablature
    return out


def temple_front(x0, x1, y0, y1, h, roof='7'):
    # A temple-fronted hall: steps, a portico on the south end, walls, a pediment facing the viewer.
    out = [box(x0 - 0.5, y0 - 1, 0, x1 + 0.5, y1, 0.6, '%'), box(x0, y0 + 2, 1, x1, y1, h, '2')]
    out += portico_s(x0 + 0.2, x1 - 0.2, y0, 1, h)
    out += gable_y(x0 - 0.3, x1 + 0.3, y0 - 0.5, y1, h + 0.7, roof, eave=0)
    out += [box(x0, y0 - 0.6, h + 0.7, x1, y0 - 0.6, h + 1.2, '3')]
    return out


def tholos(cx, cy, r, h, roof='7', col='4'):
    # A small round pavilion: a stepped base, a ring of columns, a cone roof.
    out = [ell(cx, cy, 0.4, r + 1, r + 1, 0.8, '%', {'z': [0, 1]})]
    for k in range(8):
        a = math.radians(45 * k + 22.5)
        out.append(rod((cx + r * math.cos(a), cy + r * math.sin(a), 1), (cx + r * math.cos(a), cy + r * math.sin(a), h), 0.5, col))
    out += [rod((cx, cy, 1), (cx, cy, h), r - 1.6, 'a'), ell(cx, cy, h + 0.2, r + 0.6, r + 0.6, 0.6, '3')]
    out += [{'rod': [cx, cy, h + 0.5, cx, cy, h + 3.2], 'r': r + 0.4, 'c': roof, 'clip': {'z': [h + 0.5, h + 1.2]}}]
    out += [ell(cx, cy, h + 1.2, r + 0.3, r + 0.3, 2.0, roof, {'z': [h + 1.2, h + 4]})]
    return out


def temple_south(x0, x1, y0, y1, h, cols, roof='7'):
    # A temple-fronted hall facing south (the viewer): steps, thick columns before a shaded porch, a pediment.
    out = [box(x0 - 1, y0 - 1.5, 0, x1 + 1, y1, 0.8, '#'), box(x0, y0 + 2, 1, x1, y1, h, '2'), box(x0 + 0.4, y0 + 1.4, 1, x1 - 0.4, y0 + 1.4, h, 'a')]
    out += [rod((x, y0, 1), (x, y0, h), 0.75, '4') for x in cols]
    out += [box(x0 - 0.3, y0 - 0.6, h, x1 + 0.3, y1, h + 0.8, '3')] + gable_y(x0 - 0.3, x1 + 0.3, y0 - 0.6, y1, h + 0.9, roof, eave=0)
    # the pediment: a stone triangle on the front of the roof, with a dark tympanum inside it
    w = (x1 - x0) / 2 + 0.3; xc = (x0 + x1) / 2; k = 0
    while w - k > 0:
        out.append(box(xc - (w - k), y0 - 0.9, h + 0.9 + k * 0.5, xc + (w - k), y0 - 0.9, h + 0.9 + k * 0.5, '3' if (k == 0 or w - k < 1.2) else '%'))
        k += 1
    return out


def ring_v(cx, cy, cz, r, c, t=0.45):
    # A vertical ring facing the viewer (in the x-z plane).
    return [{'ell': [cx, cy, cz, r, r, r], 'c': c, 'clip': {'y': [cy - t, cy + t]}}, {'cut': {'ell': [cx, cy, cz, r - 1.1, r - 1.1, r - 1.1], 'c': c, 'clip': {'y': [cy - 1, cy + 1]}}}]


def ring_h(cx, cy, cz, r, c, t=0.45):
    # A flat ring (in the x-y plane).
    return [{'ell': [cx, cy, cz, r, r, r], 'c': c, 'clip': {'z': [cz - t, cz + t]}}, {'cut': {'ell': [cx, cy, cz, r - 0.9, r - 0.9, r - 0.9], 'c': c, 'clip': {'z': [cz - 1, cz + 1]}}}]


def armillary(cx, cy, z, r):
    # A big bronze armillary sphere on a stone plinth: the sign of the campus, readable at map size.
    out = [box(cx - 1.4, cy - 1.4, 0, cx + 1.4, cy + 1.4, z - r - 0.6, '3'), rod((cx, cy, z - r - 0.6), (cx, cy, z - r + 0.4), 0.5, '?')]
    out += ring_v(cx, cy, z, r, '?', 0.6) + ring_h(cx, cy, z, r, '^', 0.4) + [rod((cx, cy, z - r), (cx, cy, z + r + 0.6), 0.3, '?'), ell(cx, cy, z, 0.8, 0.8, 0.8, 'r')]
    return out


def awning(x0, x1, y, h, c='r'):
    # A scholars' awning: posts and a sloping blue cloth, with a low bench and scrolls under it.
    out = [rod((x0, y - 1.5, 0), (x0, y - 1.5, h - 0.6), 0.25, 'b'), rod((x1, y - 1.5, 0), (x1, y - 1.5, h - 0.6), 0.25, 'b')]
    out += [box(x0 - 0.4, y - 2, h - 0.6, x1 + 0.4, y - 1, h - 0.4, c), box(x0 - 0.4, y - 1, h - 0.2, x1 + 0.4, y + 1, h, c)]
    out += [box(x0 + 0.5, y - 0.4, 0, x1 - 0.5, y + 0.6, 1.2, 'a'), box(x0 + 0.8, y - 0.2, 1.3, x0 + 1.6, y + 0.4, 1.8, '3'), box(x1 - 1.6, y - 0.2, 1.3, x1 - 0.8, y + 0.4, 1.8, '3')]
    return out


def med_campus(stage):
    s = []; sw = []
    # 0: a paved square round a great bronze armillary sphere, with a blue scholars' awning over a bench of scrolls.
    s += [box(-12, -8, 0, 12, 8, 0, '$'), box(-12, -8, 0, 12, -8, 0, '#')]
    s += armillary(-6, -4, 6, 3.4)
    s += awning(3, 9, -4.5, 4.5)
    s += cypress(-11, 7, 8) + cypress(11, 7, 8)
    pole, cloth = banner(11, -7.3, 10); s += pole; sw += cloth
    if stage >= 1:
        # 1: the library, a temple-fronted hall at the back under a blue glazed roof.
        s += temple_south(-3, 6, 2, 8, 6.5, (-1.9, 0.8, 3.5, 5.0), roof='7')
    if stage >= 2:
        # 2: a school to the west, a long colonnade under a blue roof.
        s += [box(-12, 1, 0, -5, 7, 0.6, '#'), box(-12, 3, 1, -5, 7, 4.2, '2'), box(-11.6, 2.4, 1, -5.4, 2.4, 4.2, 'a')]
        s += [rod((x, 1.4, 1), (x, 1.4, 4.2), 0.55, '4') for x in (-11.2, -9.4, -7.6, -5.8)]
        s += [box(-12.3, 1, 4.2, -4.7, 7.3, 4.8, '3')] + gable_x(-12.3, -4.7, 1, 7.3, 4.9, '7', eave=0)
    if stage >= 3:
        # 3: an observatory: a round tower, a blue dome with its shutter open and a brass telescope pointing at the sky.
        X, Y = 9.4, 4.2
        s += [box(X - 2.6, Y - 2.6, 0, X + 2.6, Y + 2.6, 0.8, '#'), rod((X, Y, 0), (X, Y, 12.5), 2.4, '2')]
        s += [box(X - 0.6, Y - 2.5, 5, X + 0.6, Y - 2.5, 7, 'a'), box(X - 0.6, Y - 2.5, 9, X + 0.6, Y - 2.5, 11, 'a')]
        s += [ell(X, Y, 12.5, 2.9, 2.9, 0.7, '#'), ell(X, Y, 13, 2.7, 2.7, 2.9, '#', {'z': [13, 16.3]})]
        s += [{'cut': box(X - 0.6, Y - 3, 13.6, X + 0.6, Y, 16.5, 'r')}, box(X - 0.5, Y + 0.2, 13.4, X + 0.5, Y + 0.2, 15.6, 'a')]
        s += [rod((X, Y - 0.8, 14.4), (X + 2.6, Y - 3.4, 19.2), 0.7, '^'), rod((X + 1.9, Y - 2.8, 18), (X + 2.9, Y - 3.7, 19.8), 0.9, '?')]
    return s, sw


# ---------------- Northern European districts ----------------
# skin: lime plaster; clothA: thatch; clothB: grey stone; metal: bronze; leather: dark oak timber;
# accent: the owner's colour; coat: planting green; trim: the district's own colour (campus: blue slate).
NORTH = {'skin': '#e6dcc4', 'clothA': '#a8904e', 'clothB': '#a8987c', 'metal': '#b88a3a', 'leather': '#4a3220',
         'accent': '#b03028', 'coat': '#3e5a30', 'trim': '#4a6aa0'}


def steep_x(x0, x1, y0, y1, z, c, eave=0.6):
    # A steep northern roof, ridge east to west: each step climbs a whole voxel.
    out = []; w = (y1 - y0) / 2; k = 0; yc = (y0 + y1) / 2
    while w - k * 0.6 >= 0:
        ww = w - k * 0.6
        out.append(box(x0 - eave, yc - ww - (eave if k == 0 else 0), z + k, x1 + eave, yc + ww + (eave if k == 0 else 0), z + k, c)); k += 1
    return out


def steep_y(x0, x1, y0, y1, z, c, eave=0.6):
    # A steep roof with its gable end to the viewer.
    out = []; w = (x1 - x0) / 2; k = 0; xc = (x0 + x1) / 2
    while w - k * 0.85 >= 0:
        ww = w - k * 0.85
        out.append(box(xc - ww - (eave if k == 0 else 0), y0 - eave, z + k * 0.85, xc + ww + (eave if k == 0 else 0), y1 + eave, z + k * 0.85, c)); k += 1
    return out


def timber_front(x0, x1, y, z0, z1):
    # Dark oak posts and a rail across a plastered front: the timber-framed look.
    out = [box(x0, y - 0.2, z0, x0, y - 0.2, z1, 'a'), box(x1, y - 0.2, z0, x1, y - 0.2, z1, 'a'), box(x0, y - 0.2, (z0 + z1) / 2, x1, y - 0.2, (z0 + z1) / 2, 'a')]
    x = x0 + 2
    while x < x1 - 0.5: out.append(box(x, y - 0.2, z0, x, y - 0.2, z1, 'a')); x += 2
    return out


def north_campus(stage):
    s = []; sw = []
    # 0: a cobbled yard round the armillary sphere, a blue awning over the scholars' bench, pines.
    s += [box(-12, -8, 0, 12, 8, 0, '$'), box(-12, -8, 0, 12, -8, 0, '#')]
    s += armillary(-6, -4, 6, 3.4) + awning(3, 9, -4.5, 4.5)
    s += cypress(-11, 7, 8) + cypress(11, 7, 7)
    pole, cloth = banner(11, -7.3, 10); s += pole; sw += cloth
    if stage >= 1:
        # 1: a stone library hall with a steep blue slate roof, its gable to the yard, tall arched windows.
        x0, x1, y0, y1, h = -3, 6, 2, 8, 6
        s += [box(x0, y0, 0, x1, y1, h, '%')]
        s += [box(x, y0 - 0.1, 1.5, x + 0.8, y0 - 0.1, 4.5, 'a') for x in (-1.6, 1.1, 3.8)] + [box(x + 0.2, y0 - 0.1, 4.6, x + 0.6, y0 - 0.1, 5, 'a') for x in (-1.6, 1.1, 3.8)]
        s += steep_y(x0, x1, y0, y1, h + 0.5, '#')
        s += [box(1, y0 - 0.1, h + 2.5, 2, y0 - 0.1, h + 3.5, 'a')]
    if stage >= 2:
        # 2: a timber-framed college range to the west, plaster and dark oak under a blue roof.
        s += [box(-12, 1, 0, -6, 7, 4.2, '2')] + timber_front(-12, -6, 1, 0, 4.2) + [box(-9.6, 0.9, 0, -8.4, 0.9, 2.2, 'a')]
        s += steep_y(-12, -6, 1, 7, 4.6, '7') + timber_front(-11, -7, 0.4, 5, 6.5)
    if stage >= 3:
        # 3: a square stone observatory tower with a blue dome, its shutter open and a telescope out.
        X, Y = 9.4, 4.2
        s += [box(X - 2.3, Y - 2.3, 0, X + 2.3, Y + 2.3, 12, '%'), box(X - 2.5, Y - 2.5, 12, X + 2.5, Y + 2.5, 12.8, '#')]
        s += [box(X - 0.5, Y - 2.4, 5, X + 0.5, Y - 2.4, 7, 'a'), box(X - 0.5, Y - 2.4, 9, X + 0.5, Y - 2.4, 11, 'a')]
        s += [ell(X, Y, 13, 2.5, 2.5, 2.8, '#', {'z': [13, 16.3]}), {'cut': box(X - 0.6, Y - 3, 13.6, X + 0.6, Y, 16.5, '#')}, box(X - 0.5, Y + 0.2, 13.4, X + 0.5, Y + 0.2, 15.6, 'a')]
        s += [rod((X, Y - 0.8, 14.4), (X + 2.6, Y - 3.4, 19.2), 0.7, '^'), rod((X + 1.9, Y - 2.8, 18), (X + 2.9, Y - 3.7, 19.8), 0.9, '?')]
    return s, sw


# ---------------- Asian districts ----------------
# skin: pale plaster; clothA: red lacquered posts; clothB: grey stone and brick; metal: bronze; leather: dark wood;
# accent: the owner's colour; coat: planting green; trim: the district's own colour (campus: blue glazed tiles).
ASIA = {'skin': '#e8dcc0', 'clothA': '#a8302a', 'clothB': '#8e8c88', 'metal': '#b88a3a', 'leather': '#3e2a1c',
        'accent': '#b03028', 'coat': '#4e6a34', 'trim': '#3e6fb2'}


def eaves_roof(x0, x1, y0, y1, z, c, layers=3):
    # A hipped roof with upturned eaves: a dark eave line, wide eaves lifting at the corners,
    # narrowing steps, then a ridge with raised ends.
    out = [box(x0 - 1.2, y0 - 1.2, z, x1 + 1.2, y1 + 1.2, z, 'a')]
    out.append(box(x0 - 1.2, y0 - 1.2, z + 0.5, x1 + 1.2, y1 + 1.2, z + 0.5, c))
    for cx, sx in ((x0 - 1.2, -1), (x1 + 1.2, 1)):
        out.append(rod((cx, y0 - 1.2, z + 0.6), (cx + sx * 0.8, y0 - 1.6, z + 1.8), 0.45, c))
    for k in range(1, layers + 1):
        dx = k * 1.1; dy = min(k * 1.0, (y1 - y0) / 2 - 0.3)
        out.append(box(x0 - 0.8 + dx, y0 - 0.8 + dy, z + 0.5 + k * 0.9, x1 + 0.8 - dx, y1 + 0.8 - dy, z + 0.5 + k * 0.9, c))
    rz = z + 0.5 + layers * 0.9 + 0.7; yc = (y0 + y1) / 2
    out += [rod((x0 + layers * 1.1 - 0.4, yc, rz), (x1 - layers * 1.1 + 0.4, yc, rz), 0.45, 'a'),
            rod((x0 + layers * 1.1 - 0.4, yc, rz), (x0 + layers * 1.1 - 0.9, yc, rz + 1.2), 0.4, 'a'),
            rod((x1 - layers * 1.1 + 0.4, yc, rz), (x1 - layers * 1.1 + 0.9, yc, rz + 1.2), 0.4, 'a')]
    return out


def hall_asian(x0, x1, y0, y1, h, roof='#'):
    # A timber hall on a stone platform: red posts along the front, dark lattice walls, a blue glazed roof.
    out = [box(x0 - 1, y0 - 1.5, 0, x1 + 1, y1 + 0.5, 1, '%'), box(x0, y0 + 1, 1, x1, y1, h, '2')]
    x = x0
    while x <= x1 + 0.01: out.append(rod((x, y0, 1), (x, y0, h), 0.55, '7')); x += (x1 - x0) / 3
    bay = (x1 - x0) / 3
    for k in range(3):
        bx = x0 + bay * k
        out.append(box(bx + bay * 0.3, y0 + 0.9, 1, bx + bay * 0.7, y0 + 0.9, h * 0.62, 'a'))           # a door or a lattice window per bay
        out.append(box(bx + bay * 0.25, y0 + 0.9, h * 0.62 + 0.6, bx + bay * 0.75, y0 + 0.9, h - 1.2, 'a'))
    out.append(box(x0, y0 - 0.2, h - 0.6, x1, y0 + 1, h, '7'))
    out += eaves_roof(x0, x1, y0, y1, h + 0.3, roof)
    return out


def asian_campus(stage):
    s = []; sw = []
    # 0: a stone-paved court round a bronze armillary on a raised base, a blue awning over the scholars' bench, pines.
    s += [box(-12, -8, 0, 12, 8, 0, '$'), box(-12, -8, 0, 12, -8, 0, '#')]
    s += armillary(-6, -4, 6, 3.4) + awning(3, 9, -4.5, 4.5)
    s += cypress(-11, 7, 7) + cypress(11, 7, 7)
    pole, cloth = banner(11, -7.3, 10); s += pole; sw += cloth
    if stage >= 1:
        # 1: the library hall: red posts, a platform and a blue glazed roof with upturned eaves.
        s += hall_asian(-3, 6, 2, 7.5, 6)
    if stage >= 2:
        # 2: an academy hall to the west, lower, with its own blue roof.
        s += hall_asian(-12, -6.5, 1.5, 6.5, 4.4)
    if stage >= 3:
        # 3: an observatory platform: a tall stepped brick terrace with bronze instruments and a small pavilion on top.
        X, Y = 9.4, 4.2
        s += [box(X - 2.8, Y - 2.8, 0, X + 2.8, Y + 2.8, 9, '%'), box(X - 3, Y - 3, 9, X + 3, Y + 3, 9.7, '#')]
        s += [box(X - 3, Y - 3, 10, X - 2.6, Y + 3, 10.6, '#'), box(X + 2.6, Y - 3, 10, X + 3, Y + 3, 10.6, '#'), box(X - 3, Y - 3, 10, X + 3, Y - 2.6, 10.6, '#')]
        s += [box(X - 0.6, Y - 2.9, 1, X + 0.6, Y - 2.9, 3, 'a')]
        s += ring_v(X - 1, Y - 0.5, 12.5, 1.9, '?', 0.5) + [rod((X - 1, Y - 0.5, 10.5), (X - 1, Y - 0.5, 14.6), 0.25, '?')]
        s += [rod((X + 1.4, Y + 0.5, 10), (X + 1.4, Y + 0.5, 12.5), 0.3, '7'), rod((X + 1.4, Y + 0.5, 12.3), (X + 3.2, Y - 1.4, 15.2), 0.55, '^')]
    return s, sw


def cut_ring(cx, cy, cz, r):
    return {'cut': ell(cx, cy, cz, r - 0.5, r - 0.5, r - 0.5, '?')}


# ---------------- Whole-hex districts ----------------
# A district fills its hex: a hex-shaped ground plate seen from the map's camera (30 degrees down, so the plate is
# twice as deep as it looks), edged by a low wall, with paths, lawns and planting, and the district's buildings
# standing in it. The plate's centre is the hex centre. Buildings added as the district grows take their place inside.
HW = 12.5                      # half the hex's width in voxels (the fit scales the plate to the hex)
HR = HW * 2 / math.sqrt(3)     # the hex's corner radius
HY = 2 * HR                    # depth to the top and bottom points, doubled for the camera's tilt


def hex_half(y):
    # Half-width of the plate at depth y (pointy-topped hex, stretched in depth).
    ay = abs(y)
    return HW if ay <= HR else max(0, HW * (HY - ay) / (HY - HR))


def plate(ground, edge):
    out = []
    y = -HY
    while y <= HY:
        w = hex_half(y)
        if w > 0.4: out.append(box(-w, y, 0, w, y + 1, 0, ground))
        y += 1
    # a low kerb round the edge
    y = -HY
    while y <= HY:
        w = hex_half(y)
        if w > 0.4:
            out += [box(-w, y, 0.5, -w + 0.8, y + 1, 1.0, edge), box(w - 0.8, y, 0.5, w, y + 1, 1.0, edge)]
        y += 1
    for k in range(int(HR * 0.0), int(HW) + 1):
        pass
    return out


def path_y(x, y0, y1, c, w=1.2): return [box(x - w, y0, 0.3, x + w, y1, 0.3, c)]
def path_x(x0, x1, y, c, w=1.2): return [box(x0, y - w, 0.3, x1, y + w, 0.3, c)]


def blue_banner(x, y, h=9):
    # A tall pole with a long blue banner: the campus's own sign, stirring on the sway bone.
    pole = [rod((x, y, 0), (x, y, h + 0.4), 0.28, 'b'), ell(x, y, h + 0.6, 0.45, 0.45, 0.45, '?')]
    cloth = [box(x + 0.35, y, h - 4.2, x + 1.9, y, h - 0.2, 'r'), box(x + 0.35, y, h - 4.9, x + 1.1, y, h - 4.2, 'r')]
    return pole, cloth


def hang(x0, x1, y, z0, z1):
    # A blue cloth hung on a building's front.
    return [box(x0, y, z0, x1, y, z1, 'r')]


def tree_row(xs, y, fn):
    out = []
    for x in xs: out += fn(x, y)
    return out


def campus_hex(culture, stage):
    s = []; sw = []
    pave, lawn, edge = '$', 'm', '#'
    s += plate(lawn, edge)
    # the square in front of the hall, a path from the front point, gravel round the observatory
    s += [box(-8, -13, 0.3, 8, 8, 0.3, pave)] + path_y(0, -HY + 2, -13, pave)
    # planting: cypresses or pines behind, low shrubs on the front lawns so nothing hides the square
    tf = (lambda x, y: cypress(x, y, 8)) if culture != 'asian' else (lambda x, y: pine(x, y))
    s += tree_row((-5.5, 5.5), 20, tf) + tree_row((-10.5, 10.5), 9, tf)
    s += [ell(x, y, 0.9, 1.4, 1.4, 1.0, 'k') for x, y in ((-8, -16), (-6, -20), (7, -17), (5, -21), (-9.5, -4), (9.5, -9))]
    # 0: the armillary sphere at the front of the square, blue banners on tall poles where the library will stand.
    s += armillary(-4.5, -9, 5.5, 2.8)
    for bx, by in ((-6.5, 7.5), (6.5, 7.5)):
        p, c = blue_banner(bx, by, 10); s += p; sw += c
    p, c = banner(1.6, -HY + 4, 8); s += p; sw += c
    if stage >= 1:
        # 1: the library at the back of the square, hung with blue cloths.
        if culture == 'mediterranean':
            s += temple_south(-5, 5, 9, 17, 7, (-3.9, -1.3, 1.3, 3.9), roof='7') + hang(-2.4, -2.0, 8.9, 3, 6.4) + hang(2.0, 2.4, 8.9, 3, 6.4)
        elif culture == 'northern':
            s += [box(-5, 9, 0, 5, 17, 6.5, '%')] + [box(x, 8.9, 1.5, x + 0.8, 8.9, 4.8, 'a') for x in (-3.4, -0.4, 2.6)]
            s += steep_y(-5, 5, 9, 17, 7, 'c') + hang(-1.9, -1.1, 8.8, 2, 6) + hang(1.1, 1.9, 8.8, 2, 6)
        else:
            s += hall_asian(-5, 5, 9, 16, 6) + hang(-1.4, -0.6, 8.8, 2.2, 5.2) + hang(0.6, 1.4, 8.8, 2.2, 5.2)
    if stage >= 2:
        # 2: a second hall to the west of the square.
        if culture == 'mediterranean':
            s += temple_south(-12, -7, 0, 6, 4.5, (-11.4, -9.5, -7.6), roof='7')
        elif culture == 'northern':
            s += [box(-12, 0, 0, -7, 6, 4.4, '2')] + timber_front(-12, -7, 0, 0, 4.4) + steep_y(-12, -7, 0, 6, 4.8, '7')
        else:
            s += hall_asian(-11.5, -7, 0.5, 5.5, 4.2)
        s += [box(-12, -6.5, 0.3, -7, -1, 0.3, pave)] + blue_cloth_post(-9.5, -3)
    if stage >= 3:
        # 3: the observatory to the east, a telescope out of its dome (the Asian set has a brick terrace of instruments).
        X, Y = 9, 2.5
        if culture == 'asian':
            s += [box(X - 2.8, Y - 2.8, 0, X + 2.8, Y + 2.8, 9, '%'), box(X - 3, Y - 3, 9, X + 3, Y + 3, 9.7, '#')]
            s += [box(X - 0.6, Y - 2.9, 1, X + 0.6, Y - 2.9, 3, 'a')] + ring_v(X - 1, Y - 0.5, 12.5, 1.9, '?', 0.5)
            s += [rod((X - 1, Y - 0.5, 10.5), (X - 1, Y - 0.5, 14.6), 0.25, '?'), rod((X + 1.4, Y + 0.5, 10), (X + 1.4, Y + 0.5, 12.5), 0.3, '7'), rod((X + 1.4, Y + 0.5, 12.3), (X + 3.2, Y - 1.4, 15.2), 0.55, '^')]
            s += [box(X - 2.6, Y - 3.1, 6, X - 1.8, Y - 3.1, 8.6, 'r'), box(X + 1.8, Y - 3.1, 6, X + 2.6, Y - 3.1, 8.6, 'r')]
        else:
            tower = '%' if culture == 'northern' else '2'
            s += [rod((X, Y, 0), (X, Y, 12), 2.3, tower)] if culture == 'mediterranean' else [box(X - 2.2, Y - 2.2, 0, X + 2.2, Y + 2.2, 12, tower)]
            s += [box(X - 0.5, Y - 2.4, 5, X + 0.5, Y - 2.4, 7, 'a'), box(X - 0.5, Y - 2.4, 9, X + 0.5, Y - 2.4, 11, 'a')]
            s += [ell(X, Y, 12, 2.8, 2.8, 0.7, '#'), ell(X, Y, 12.5, 2.5, 2.5, 2.8, '=', {'z': [12.5, 15.8]})]
            s += [{'cut': box(X - 0.6, Y - 3, 13.1, X + 0.6, Y, 16, '=')}, box(X - 0.5, Y + 0.2, 12.9, X + 0.5, Y + 0.2, 15.1, 'a')]
            s += [rod((X, Y - 0.8, 13.9), (X - 2.6, Y - 3.4, 18.7), 0.7, '^'), rod((X - 1.9, Y - 2.8, 17.5), (X - 2.9, Y - 3.7, 19.3), 0.9, '?')]
            s += hang(X - 1.6, X - 0.9, Y - 2.6, 1.5, 4.5) + hang(X + 0.9, X + 1.6, Y - 2.6, 1.5, 4.5)
    return s, sw


def blue_cloth_post(x, y):
    # A short post with a blue pennant, marking a doorway.
    return [rod((x, y, 0), (x, y, 4.5), 0.25, 'b'), box(x + 0.3, y, 2.6, x + 1.6, y, 4.3, 'r')]


def pine(x, y, h=7):
    return [rod((x, y, 0), (x, y, 2), 0.35, 'b'), ell(x, y, 3, 2.0, 2.0, 1.2, 'k'), ell(x, y, 4.6, 1.5, 1.5, 1.0, 'l'), ell(x + 0.3, y, 5.9, 1.0, 1.0, 0.8, 'l')]


# ---------------- Commercial Hub and Encampment (whole hex) ----------------
def hex_edge(step=1.3, skip=None):
    # Points round the plate's rim (front point is y = -HY), for fences and palisades.
    cs = [(0, -HY), (HW, -HR), (HW, HR), (0, HY), (-HW, HR), (-HW, -HR), (0, -HY)]
    pts = []
    for (ax, ay), (bx, by) in zip(cs, cs[1:]):
        n = max(1, int(math.hypot(bx - ax, (by - ay) / 2) / step))
        for i in range(n):
            x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n
            if skip and skip(x, y): continue
            pts.append((x * 0.93, y * 0.95))
    return pts


def stall(x, y, w=4, d=3, h=3.2):
    # A market stall: a timber frame, a striped saffron and white canopy, a counter heaped with goods.
    out = [rod((x + dx, y + dy, 0), (x + dx, y + dy, h), 0.22, 'b') for dx in (-w / 2, w / 2) for dy in (-d / 2, d / 2)]
    k = 0; xx = x - w / 2 - 0.4
    while xx < x + w / 2 + 0.4:
        c = 'r' if k % 2 == 0 else '1'
        out += [box(xx, y - d / 2 - 0.6, h, min(xx + 0.8, x + w / 2 + 0.4), y + d / 2 + 0.2, h + 0.7 + 0.3 * (k % 2 == 0), c)]
        xx += 0.8; k += 1
    out += [box(x - w / 2, y - d / 2, 0, x + w / 2, y - d / 2 + 1, 1.3, 'b')]
    out += [ell(x - w / 2 + 0.8 + i * 1.2, y - d / 2 + 0.5, 1.7, 0.5, 0.5, 0.45, g) for i, g in enumerate(('7', 'k', '?', '7')) if x - w / 2 + 0.8 + i * 1.2 < x + w / 2]
    return out


def amphorae(x, y, n=3):
    # A cluster of terracotta jars.
    out = []
    for i in range(n):
        ax, ay = x + (i % 2) * 1.1, y + (i // 2) * 1.0
        out += [ell(ax, ay, 1.0, 0.55, 0.55, 1.0, '6'), rod((ax, ay, 1.8), (ax, ay, 2.4), 0.25, '6')]
    return out


def sacks(x, y): return [ell(x, y, 0.6, 0.8, 0.7, 0.6, '%'), ell(x + 1.1, y + 0.2, 0.6, 0.7, 0.7, 0.6, '%'), ell(x + 0.5, y + 0.1, 1.4, 0.6, 0.6, 0.5, '&')]


def crates(x, y): return [box(x, y, 0, x + 1.4, y + 1.4, 1.3, 'c'), box(x + 1.5, y, 0, x + 2.7, y + 1.2, 1.1, 'b'), box(x + 0.3, y + 0.2, 1.3, x + 1.3, y + 1.2, 2.2, 'c')]


def scales(cx, cy):
    # The hub's sign: a great bronze balance on a low stone plinth, one pan heavy with gold coin.
    out = [box(cx - 1.4, cy - 1.4, 0, cx + 1.4, cy + 1.4, 1.2, '#'), box(cx - 0.6, cy - 0.6, 1.2, cx + 0.6, cy + 0.6, 9.6, '?'), ell(cx, cy, 10.2, 1.1, 1.1, 1.1, '^')]
    out += [rod((cx - 4.4, cy, 9.9), (cx + 4.4, cy, 8.5), 0.8, '?')]
    for px, pz in ((-4.2, 9.8), (4.2, 8.6)):
        out += [rod((cx + px, cy, pz), (cx + px - 1.1, cy, pz - 3.4), 0.4, '+'), rod((cx + px, cy, pz), (cx + px + 1.1, cy, pz - 3.4), 0.4, '+')]
        out += [ell(cx + px, cy, pz - 3.6, 1.7, 1.7, 0.6, '?', {'z': [pz - 4.2, pz - 3.4]})]
    out += [ell(cx + 4.2, cy, 5.2, 1.1, 1.1, 0.6, 'r'), ell(cx + 4.0, cy, 5.7, 0.6, 0.6, 0.4, 't')]
    return out


def cart(x, y):
    return [box(x, y, 1, x + 3.4, y + 1.8, 1.8, 'c'), box(x, y, 1.8, x + 3.4, y + 0.3, 2.5, 'd'), box(x, y + 1.5, 1.8, x + 3.4, y + 1.8, 2.5, 'd'),
            rod((x + 1.2, y - 0.2, 1), (x + 1.2, y + 2.0, 1), 0.9, 'a'), rod((x + 3.4, y + 0.9, 1.2), (x + 5.4, y + 0.9, 0.6), 0.18, 'b')] + sacks(x + 0.7, y + 0.6)


def med_commerce(stage):
    s = []; sw = []
    s += plate('m', '#')
    s += [box(-10, -14, 0.3, 10, 9, 0.3, '$')] + path_y(0, -HY + 2, -14, '$', 1.6) + path_x(-HW + 1, -10, -3, '$') + path_x(10, HW - 1, -3, '$')
    s += [ell(x, y, 0.9, 1.4, 1.4, 1.0, 'k') for x, y in ((-7, -18), (7, -19), (-4, -23), (4, -23))] + olive(-10, 6) + olive(10.5, 8) + olive(-5, 21) + olive(5, 21)
    # 0: the open market: stalls round the great scales, jars, sacks and crates, a cart at the gate
    s += scales(0, -4)
    s += stall(-6.5, -9) + stall(6.5, -9) + stall(-6.5, 1) + stall(6.5, 1)
    s += amphorae(-9.5, -13) + amphorae(8.5, -13.5, 4) + sacks(-2.5, -12.5) + crates(2.5, -13)
    s += cart(-5, -20)
    p, c = banner(1.8, -HY + 4, 6); s += p; sw += c
    if stage >= 1:
        # 1: a stoa across the back: a tiled colonnade with shopfronts behind, saffron cloths at the doors
        s += [box(-9, 10, 0, 9, 14, 4.6, '2'), box(-9, 10, 0, 9, 10, 0.8, '#')]
        s += [box(x, 10.9, 0.8, x + 1.4, 10.9, 3.6, 'a') for x in (-7.6, -4.6, -1.6, 1.4, 4.4)] + [box(x, 10.8, 3.6, x + 1.4, 10.8, 4.3, 'r') for x in (-7.6, -1.6, 4.4)]
        s += [rod((x, 9.3, 0.8), (x, 9.3, 4.6), 0.55, '4') for x in (-8.6, -6.1, -3.6, -1.1, 1.4, 3.9, 6.4, 8.6)]
        s += [box(-9.5, 8.6, 4.6, 9.5, 14.4, 5.1, '3')] + gable_x(-9.5, 9.5, 8.6, 14.4, 5.2, '7', eave=0)
    if stage >= 2:
        # 2: a warehouse to the west, wide doors open on stacked jars, a hoist on its gable
        s += [box(-HW + 1.2, -3, 0, -8.5, 6.5, 5, '2'), box(-10.6, -3.1, 0.3, -9.0, -3.1, 3.6, 'a')] + gable_y(-HW + 0.8, -8.1, -3.4, 6.9, 5.1, '7')
        s += amphorae(-11.6, -6.5, 4) + [rod((-9.6, -3.4, 5.4), (-9.6, -5.4, 5.4), 0.25, 'b'), rod((-9.6, -5.3, 5.4), (-9.6, -5.3, 3.4), 0.1, '+')]
    if stage >= 3:
        # 3: a round market hall (a macellum) to the east, gilded finial, saffron cloths between its columns
        s += [box(7, -2.5, 0, 13, 6.5, 0.7, '#')] + tholos(10.2, 2, 2.9, 6.5, roof='7')
        s += [box(8.4, -0.9, 1.5, 9.2, -0.9, 4.6, 'r'), box(11.2, -0.9, 1.5, 12.0, -0.9, 4.6, 'r'), ell(10.2, 2, 11.7, 0.6, 0.6, 0.9, '^')]
    return s, sw


def palisade(pts, h=3.6):
    return [rod((x, y, 0), (x, y, h + (0.5 if i % 2 else 0)), 0.42, 'b') for i, (x, y) in enumerate(pts)] + [ell(x, y, h + 0.9 + (0.5 if i % 2 else 0), 0.3, 0.3, 0.5, 'c') for i, (x, y) in enumerate(pts)]


def tent(x, y, w=3, d=3.4, h=2.8):
    # A leather ridge tent, flap open to the front.
    out = []
    k = 0
    while k < h:
        hw = w / 2 * (1 - k / h)
        out.append(box(x - hw, y - d / 2, k, x + hw, y + d / 2, k + 0.5, 'b' if k < h * 0.5 else 'c'))
        k += 0.5
    out += [box(x - 0.4, y - d / 2 - 0.05, 0, x + 0.4, y - d / 2 - 0.05, 1.4, 'a'), rod((x, y - d / 2 - 0.4, 0), (x, y - d / 2 - 0.4, h + 0.4), 0.15, 'a')]
    return out


def standard(x, y, h=10):
    # The legion's standard: a pole with a bronze wreath and crossbar, a cloth in the owner's colour on the sway bone.
    pole = [box(x - 0.5, y - 0.5, 0, x + 0.5, y + 0.5, h, 'b'), ring_v(x, y, h + 0.8, 0.9, '?', 0.3)[0], ell(x, y, h + 1.9, 0.5, 0.5, 0.6, '^'), box(x - 2.0, y - 0.4, h - 1.4, x + 2.0, y + 0.4, h - 0.8, '?')]
    pole += [ell(x, y, h - 3 - i * 1.4, 0.7, 0.4, 0.5, '?') for i in range(3)]
    cloth = [box(x - 1.8, y, h - 4.4, x + 1.8, y, h - 1.2, 'g'), box(x - 1.8, y, h - 5, x - 1.2, y, h - 4.4, 'g'), box(x + 1.2, y, h - 5, x + 1.8, y, h - 4.4, 'g')]
    return pole, cloth


def spear_rack(x, y):
    out = [box(x, y, 1.8, x + 3.2, y + 0.3, 2.2, 'b'), rod((x, y, 0), (x, y, 2.2), 0.2, 'b'), rod((x + 3.2, y, 0), (x + 3.2, y, 2.2), 0.2, 'b')]
    out += [rod((x + 0.5 + i * 0.7, y + 0.2, 0), (x + 0.5 + i * 0.7, y + 0.2, 5), 0.12, 'b') for i in range(4)] + [ell(x + 0.5 + i * 0.7, y + 0.2, 5.3, 0.15, 0.15, 0.45, '=') for i in range(4)]
    out += [ell(x + 0.9, y - 0.3, 1.2, 1.0, 0.3, 1.3, 'g'), ell(x + 2.4, y - 0.3, 1.2, 1.0, 0.3, 1.3, 'g'), ell(x + 0.9, y - 0.55, 1.2, 0.3, 0.1, 0.3, '?'), ell(x + 2.4, y - 0.55, 1.2, 0.3, 0.1, 0.3, '?')]
    return out


def tower(x, y, h=8, stone=False):
    c = '3' if stone else 'b'
    if stone:
        out = [box(x - 1.8, y - 1.8, 0, x + 1.8, y + 1.8, h, '3'), box(x - 0.4, y - 1.85, h - 3, x + 0.4, y - 1.85, h - 1.6, 'a')]
        out += [box(x - 2.1, y - 2.1, h, x + 2.1, y + 2.1, h + 0.6, '2')] + [box(x + dx - 0.4, y - 2.1, h + 0.6, x + dx + 0.4, y - 1.4, h + 1.6, '2') for dx in (-1.6, 0, 1.6)]
        return out
    out = [rod((x + dx, y + dy, 0), (x + dx, y + dy, h), 0.3, c) for dx in (-1.4, 1.4) for dy in (-1.4, 1.4)]
    out += [rod((x - 1.4, y - 1.4, 1), (x + 1.4, y - 1.4, h - 1.5), 0.15, 'a'), box(x - 1.9, y - 1.9, h - 0.5, x + 1.9, y + 1.9, h + 1.4, 'c'), box(x - 1.8, y - 1.9, h + 1.4, x + 1.8, y - 1.6, h + 2.0, 'c')]
    out += gable_y(x - 2.1, x + 2.1, y - 2.1, y + 2.1, h + 2.1, '7', eave=0)
    return out


def med_camp(stage):
    s = []; sw = []
    s += plate('m', 'a')
    back = lambda x, y: y < -2      # the palisade rings only the back half; the front is a low bank, so nothing is hidden
    s += [box(-HW + 1.5, -HR + 2, 0.3, HW - 1.5, HR + 3, 0.3, '$')] + path_y(0, -HY + 2, 12, '$', 1.4)
    front = [(x, y) for x, y in hex_edge(1.3) if y < -2 and abs(x) > 2.4]
    s += [box(x - 0.8, y - 0.8, 0, x + 0.8, y + 0.8, 1.1, 'a') for x, y in front]
    wall = [(x, y) for x, y in hex_edge(1.25) if y >= -2]
    if stage >= 3:
        s += [box(x - 0.8, y - 0.8, 0, x + 0.8, y + 0.8, 4.0, '3') for x, y in wall] + [box(x - 0.5, y - 0.5, 4.0, x + 0.5, y + 0.5, 5.0, '3') for i, (x, y) in enumerate(wall) if i % 2 == 0]
    else:
        s += palisade(wall)
    # 0: rows of leather tents, the standard before them, a spear rack and training posts, a cook fire
    rows = (2, 8) if stage < 2 else (2,)
    for ty in rows:
        for tx in (-7.5, -3.2, 3.2, 7.5): s += tent(tx, ty, 3.4, 3.6, 3.2)
    s += spear_rack(-9.5, -9.5) + [rod((x, -13, 0), (x, -13, 3.6), 0.5, 'b') for x in (5, 7.5, 10)] + [ell(x, -13, 3.9, 0.55, 0.55, 0.5, 'c') for x in (5, 7.5, 10)]
    s += [ell(3.4, -7, 0.4, 1.3, 1.3, 0.4, '#'), ell(3.4, -7, 0.9, 0.6, 0.6, 0.9, 'r'), ell(3.4, -7, 1.4, 0.3, 0.3, 0.6, 'v')]
    p, c = standard(0, -5, 10); s += p; sw += c
    if stage >= 1:
        # 1: timber watchtowers at the back corners, one flying the owner's banner
        if stage < 3:
            s += tower(-HW + 2.4, HR - 0.5, 8) + tower(HW - 2.4, HR - 0.5, 8)
            p2, c2 = banner(HW - 2.4, HR - 0.5, 13.5); s += p2; sw += c2
    if stage >= 2:
        # 2: barrack blocks take the place of the back row of tents: whitewashed, tiled, doors along the front
        s += [box(-10, 8, 0, -2.5, 13, 3.6, '2'), box(2.5, 8, 0, 10, 13, 3.6, '2')]
        s += [box(x, 7.95, 0.4, x + 0.9, 7.95, 2.4, 'a') for x in (-9, -7, -5, 3.5, 5.5, 7.5)]
        s += gable_x(-10.4, -2.1, 7.6, 13.4, 3.7, '7') + gable_x(2.1, 10.4, 7.6, 13.4, 3.7, '7')
    if stage >= 3:
        # 3: the palisade becomes a stone wall with stone towers, and a headquarters with a pediment stands at the head of the camp
        s += tower(-HW + 2.4, HR - 0.5, 9, True) + tower(HW - 2.4, HR - 0.5, 9, True)
        p2, c2 = banner(HW - 2.4, HR - 0.5, 14); s += p2; sw += c2
        s += temple_south(-3.2, 3.2, 15, 21, 5.5, (-2.2, 0, 2.2), roof='7')
    return s, sw


# ---------------- District designs, second pass ----------------
# A district is a compact cluster standing on the tile, not a plate over it: the terrain shows round it, and the open
# ground beside it is where later buildings go. Stage 0 must say what the district is by its silhouette alone.
FLOOR_OUT = {}
STILL = {'name': 'Still', 'frames': 1, 'keys': [{'root': [0, 0, 0], 'bones': {}}]}
HI = 4  # voxels per model unit for districts, drawn one screen pixel each (an exact pixel per voxel keeps edges clean)
# 4 pixels per unit against the map's 1.241, so the map draws these sheets at 1.241 / 4 = 0.31 of their size.
FIXED = {'scale': 4.0, 'frame': {'w': 190, 'h': 200, 'ox': 95, 'oy': 122}}


def patch(cx, cy, rx, ry, c, z=0.25):
    # An irregular patch of paving or beaten earth: a rounded blob of boxes, so it never reads as a tile.
    out = []
    y = -ry
    while y <= ry:
        w = rx * math.sqrt(max(0, 1 - (y / ry) ** 2)) + (0.8 if int(y) % 3 == 0 else 0) - (0.6 if int(y) % 5 == 2 else 0)
        if w > 0.5: out.append(box(cx - w, cy + y, 0, cx + w, cy + y + 1, z, c))
        y += 1
    return out


def canopy(x0, x1, y0, y1, hi, lo, face, c1, c2, band=0.9):
    # A striped cloth canopy on four poles, sloping down towards 'face' ('s', 'e' or 'w'), stripes across the slope.
    out = [rod((x, y, 0), (x, y, hi if (face == 's' and y == y1) or (face == 'e' and x == x0) or (face == 'w' and x == x1) else lo), 0.3, 'b')
           for x in (x0, x1) for y in (y0, y1)]
    if face == 's':
        n = max(1, int((y1 - y0) / 0.8)); k = 0
        for i in range(n):
            ya, yb = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
            z = lo + (hi - lo) * i / n
            out.append(box(x0 - 0.4, ya - 0.3, z, x1 + 0.4, yb, z + 0.5, c1 if 0 else c1))
        xx = x0 - 0.4
        while xx < x1 + 0.4:
            if k % 2:
                for i in range(n):
                    ya, yb = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
                    z = lo + (hi - lo) * i / n
                    out.append(box(xx, ya - 0.3, z + 0.05, min(xx + band, x1 + 0.4), yb, z + 0.55, c2))
            xx += band; k += 1
        out += [box(xx2, y0 - 0.6, lo - 0.7, min(xx2 + band, x1 + 0.4), y0 - 0.3, lo + 0.3, c1 if j % 2 == 0 else c2) for j, xx2 in enumerate([x0 - 0.4 + band * q for q in range(int((x1 - x0 + 0.8) / band))])]
    else:
        n = max(1, int((x1 - x0) / 0.8))
        for i in range(n):
            xa, xb = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            t = i / n if face == 'w' else 1 - i / n
            z = lo + (hi - lo) * t
            yy = y0 - 0.4; k = 0
            while yy < y1 + 0.4:
                out.append(box(xa, yy, z, xb, min(yy + band, y1 + 0.4), z + 0.5, c1 if k % 2 == 0 else c2))
                yy += band; k += 1
    return out


def counter(x0, x1, y, goods):
    out = [box(x0, y, 0, x1, y + 1.1, 1.3, 'b')]
    xx = x0 + 0.5
    for g in goods:
        if xx > x1 - 0.3: break
        out.append(ell(xx, y + 0.55, 1.7, 0.5, 0.5, 0.45, g)); xx += 1.0
    return out


def mule(x, y, face=1):
    # A small brown mule in harness, facing east (face 1) or west (-1).
    f = face
    out = [ell(x, y, 2.2, 1.6, 0.7, 0.8, 'a')] + [rod((x + dx, y + dy, 0), (x + dx, y + dy, 1.8), 0.28, 'a') for dx in (-1.1, 1.1) for dy in (-0.4, 0.4)]
    out += [rod((x + 1.3 * f, y, 2.4), (x + 2.2 * f, y, 3.3), 0.45, 'a'), ell(x + 2.5 * f, y, 3.2, 0.7, 0.4, 0.45, 'a'), ell(x + 2.1 * f, y, 4.0, 0.15, 0.15, 0.45, 'a')]
    return out


def bolts(x, y):
    # Rolls of dyed cloth on a trestle.
    return [box(x, y, 0, x + 2.6, y + 1.2, 1.0, 'b')] + [rod((x + 0.2, y + 0.3 + i * 0.4, 1.3 + (i % 2) * 0.5), (x + 2.4, y + 0.3 + i * 0.4, 1.3 + (i % 2) * 0.5), 0.35, c) for i, c in enumerate(('7', 'r', '1'))]


def treadwheel_crane(x, y):
    # A Roman treadwheel crane: a big wooden wheel on a trestle, a long jib leaning out over it with a bale on the rope.
    out = ring_v(x, y, 4.0, 3.4, 'c', 0.7) + [rod((x - 3.2, y, 4.0), (x + 3.2, y, 4.0), 0.3, 'c'), rod((x, y, 0.8), (x, y, 7.2), 0.3, 'c')]
    out += [box(x - 0.5, y - 1.2, 0, x + 0.5, y - 0.6, 4.4, 'b'), box(x - 0.5, y + 0.6, 0, x + 0.5, y + 1.2, 4.4, 'b')]
    out += [rod((x - 1.2, y, 0.5), (x + 4.2, y, 13.0), 0.55, 'c'), rod((x - 2.4, y, 0), (x - 1.2, y, 0.5), 0.5, 'b')]
    out += [rod((x + 4.2, y, 13.0), (x + 4.2, y, 7.6), 0.15, '+'), box(x + 3.3, y - 0.8, 6.0, x + 5.1, y + 0.8, 7.6, '%')]
    return out


# ---- High-detail pieces (drawn at style detail 3: shapes down to a third of a unit show) ----
def q3(v): return round(v * HI) / HI     # snap to the voxel grid, so stripes have clean edges


def awning(x0, x1, y0, y1, hi, lo, c1, c2, band=0.5):
    # A striped cloth awning on four slim poles: a flat canopy (stripes running back from the front) and a deep
    # scalloped valance hanging along the front. Snapped to the voxel grid so every stripe has straight edges.
    x0, x1, y0, y1, hi = q3(x0), q3(x1), q3(y0), q3(y1), q3(hi)
    out = [rod((x, y, 0), (x, y, hi), 0.2, 'b') for x in (x0, x1) for y in (y0, y1)]
    nb = max(2, round((x1 - x0) / band)); bw = q3((x1 - x0) / nb)
    for k in range(nb):
        xa = x0 + k * bw; xb = x1 if k == nb - 1 else xa + bw; c = c2 if k % 2 == 1 else c1
        out.append(box(xa, y0, hi, xb, y1, hi + 0.5, c))
        out.append(box(xa, y0 - 0.25, hi - 0.75, xb, y0, hi + 0.5, c))
    return out


def heap(x0, x1, y, z, colours):
    # Fruit and vegetables heaped on a counter: rows of small rounds, the back row a little higher.
    out = []
    for r, dy in enumerate((0.25, 0.75)):
        xx = x0 + 0.3 + r * 0.2; k = r
        while xx < x1 - 0.2:
            out.append(ell(xx, y + dy, z + 0.25 + r * 0.25, 0.28, 0.28, 0.26, colours[k % len(colours)]))
            xx += 0.55; k += 1
    return out


def stall_body(x0, x1, y, goods):
    # A trestle counter with a cloth front, heaped with goods.
    return [rbx(x0, y, 0, x1, y + 1.1, 1.2, 'c', 0.25)] + heap(x0, x1, y, 1.2, goods)


def person(x, y, tunic, face=0, k=1.3):
    # A townsperson: legs, a tunic, arms, a head with dark hair.
    return [rod((x - 0.2 * k, y, 0), (x - 0.2 * k, y, 0.75 * k), 0.15 * k, 'a'), rod((x + 0.2 * k, y, 0), (x + 0.2 * k, y, 0.75 * k), 0.15 * k, 'a'),
            ell(x, y, 1.15 * k, 0.4 * k, 0.28 * k, 0.55 * k, tunic), rod((x - 0.44 * k, y, 1.45 * k), (x - 0.55 * k, y - 0.2, 0.85 * k), 0.12 * k, '2'),
            rod((x + 0.44 * k, y, 1.45 * k), (x + 0.55 * k, y - 0.2, 0.85 * k), 0.12 * k, '2'), ell(x, y, 1.95 * k, 0.26 * k, 0.26 * k, 0.28 * k, '2'), ell(x, y + 0.06, 2.12 * k, 0.26 * k, 0.24 * k, 0.14 * k, 'a')]


def basket(x, y, fill):
    return [{'ell': [x, y, 0.45, 0.6, 0.6, 0.5], 'c': 'c', 'clip': {'z': [0, 0.8]}}, ell(x, y, 0.8, 0.5, 0.5, 0.18, fill), ell(x - 0.15, y, 0.95, 0.2, 0.2, 0.15, fill)]


def jar(x, y, h=1.6, c='6'):
    return [ell(x, y, h * 0.45, 0.42, 0.42, h * 0.45, c), rod((x, y, h * 0.8), (x, y, h * 1.05), 0.17, c), ring_v(x, y, h * 0.82, 0.32, c, 0.08)[0]]


def crate(x, y, w=1.3, h=1.0, c='c'):
    out = [rbx(x, y, 0, x + w, y + w * 0.9, h, c, 0.15)]
    out += [box(x - 0.03, y - 0.03, h * 0.3, x + w + 0.03, y - 0.03, h * 0.36, 'b'), box(x - 0.03, y - 0.03, h * 0.7, x + w + 0.03, y - 0.03, h * 0.76, 'b')]
    return out


def wheel(x, y, z, r, c='c'):
    # A spoked wooden wheel facing the viewer (in the x-z plane), with a dark iron tyre and a hub.
    out = ring_v(x, y, z, r, 'a', 0.3)
    out += [rod((x - r * 0.8, y, z), (x + r * 0.8, y, z), 0.12, c), rod((x, y, z - r * 0.8), (x, y, z + r * 0.8), 0.12, c),
            rod((x - r * 0.57, y, z - r * 0.57), (x + r * 0.57, y, z + r * 0.57), 0.12, c), rod((x - r * 0.57, y, z + r * 0.57), (x + r * 0.57, y, z - r * 0.57), 0.12, c)]
    out += [ell(x, y - 0.1, z, 0.32, 0.32, 0.32, 'b')]
    return out


def covered_wagon(x, y, cover='1', band='7'):
    # A trader's wagon side on: plank bed, a big arched canvas cover with dark hoops and a coloured band, two spoked
    # wheels, a shaft. The arched cover and the wheels are the silhouette.
    L = 6.4
    out = [box(x, y, 1.4, x + L, y + 2.4, 2.0, 'b'), box(x, y - 0.05, 2.0, x + L, y + 2.4, 2.4, 'c')]
    out += [{'rod': [x - 1, y + 1.2, 2.4, x + L + 1, y + 1.2, 2.4], 'r': 1.9, 'c': cover, 'clip': {'z': [2.4, 5], 'x': [x + 0.2, x + L - 0.2]}}]
    out += [{'rod': [x - 1, y + 1.2, 2.4, x + L + 1, y + 1.2, 2.4], 'r': 1.4, 'c': 'a', 'clip': {'z': [2.4, 4], 'x': [x + 0.1, x + 0.4]}}]
    for hx in (x + 1.6, x + L - 1.6):
        out.append({'rod': [x - 1, y + 1.2, 2.4, x + L + 1, y + 1.2, 2.4], 'r': 1.97, 'c': 'b', 'clip': {'z': [2.4, 5], 'x': [hx - 0.15, hx + 0.15]}})
    out += wheel(x + 1.3, y - 0.2, 1.3, 1.3) + wheel(x + L - 1.3, y - 0.2, 1.3, 1.3)
    out += [rod((x + L, y + 1.2, 1.6), (x + L + 2.6, y + 1.2, 1.0), 0.16, 'c'), rod((x + L + 2.6, y + 0.4, 1.0), (x + L + 2.6, y + 2.0, 1.0), 0.16, 'c')]
    return out


def jar_pyramid(x, y, r=0.62, gap=1.55, L=2.6):
    # Amphorae laid on their sides in a stack on a timber rack, necks out towards the viewer: four, three, two.
    out = [box(x - 1.0, y - 0.3, 0, x + 3 * gap + 1.0, y + L + 0.3, 0.3, 'b'), box(x - 1.0, y - 0.3, 0, x - 0.8, y + L + 0.3, 2.0, 'b'), box(x + 3 * gap + 0.8, y - 0.3, 0, x + 3 * gap + 1.0, y + L + 0.3, 2.0, 'b')]
    for row, n in enumerate((4, 3, 2)):
        z = 0.3 + r + row * r * 1.85
        for i in range(n):
            jx = x + i * gap + row * gap / 2
            out += [ell(jx, y + L / 2, z, r, L / 2, r, '7' if (i + row) % 2 else '8'), rod((jx, y, z), (jx, y - 0.6, z), 0.24, '6'), ell(jx, y - 0.66, z, 0.34, 0.14, 0.34, '5'),
                    ell(jx, y - 0.72, z, 0.16, 0.08, 0.16, 'a')]
    return out


def money_table(x, y):
    # A money-changer's bench with tall stacks of gold and silver coin, and beside it an open strongbox heaped with gold.
    out = [rbx(x, y, 0, x + 3.4, y + 1.6, 1.3, 'c', 0.25), rbx(x - 0.1, y - 0.1, 0.5, x + 3.5, y + 0.4, 1.35, 'g', 0.2)]
    for dx, dy, h, c in ((0.5, 0.5, 1.0, '?'), (1.1, 0.9, 1.4, '?'), (1.7, 0.5, 0.8, '='), (2.3, 0.9, 1.1, '?'), (2.9, 0.5, 0.6, '=')):
        out.append(rod((x + dx, y + dy, 1.3), (x + dx, y + dy, 1.3 + h), 0.3, c))
    cx, cy = x + 4.0, y
    out += [rbx(cx, cy, 0, cx + 2.2, cy + 1.6, 1.4, 'b', 0.25), rbx(cx - 0.08, cy - 0.08, 0.5, cx + 2.28, cy + 1.68, 0.75, '+', 0.1), box(cx + 1.0, cy - 0.1, 0.6, cx + 1.2, cy - 0.1, 1.1, '?')]
    out += [rbx(cx, cy + 1.5, 1.4, cx + 2.2, cy + 1.85, 3.0, 'b', 0.15)]
    out += [ell(cx + 1.1, cy + 0.8, 1.45, 1.0, 0.75, 0.45, '?'), ell(cx + 0.7, cy + 0.6, 1.75, 0.3, 0.3, 0.2, '^'), ell(cx + 1.5, cy + 0.9, 1.8, 0.3, 0.3, 0.2, '^')]
    return out


def bales(x, y):
    # Bales of cloth tied with cord, a dyed bolt laid over the top.
    out = [box(x, y, 0, x + 1.8, y + 1.4, 1.2, '%'), box(x + 1.9, y + 0.2, 0, x + 3.5, y + 1.5, 1.1, '1'), box(x + 0.6, y + 0.3, 1.2, x + 2.6, y + 1.3, 2.1, '%')]
    out += [box(x + 0.85, y - 0.03, 0, x + 1.0, y - 0.03, 1.2, 'a'), box(x + 2.65, y + 0.17, 0, x + 2.8, y + 0.17, 1.1, 'a'), box(x + 1.55, y + 0.27, 1.2, x + 1.7, y + 0.27, 2.1, 'a')]
    out += [rod((x + 0.4, y + 0.0, 2.4), (x + 2.9, y + 0.0, 2.4), 0.32, 'r')]
    return out


def spice_cones(x0, x1, y, z):
    # Heaped cones of spice and dye on a counter.
    out = []; xx = x0 + 0.45; k = 0
    for c in ('r', '7', 'l', '?', '6', 'r'):
        if xx > x1 - 0.3: break
        out += [ell(xx, y + 0.55, z + 0.15, 0.4, 0.4, 0.2, 'c'), ell(xx, y + 0.55, z + 0.35, 0.32, 0.32, 0.35, c), ell(xx, y + 0.55, z + 0.7, 0.16, 0.16, 0.2, c)]
        xx += 0.8; k += 1
    return out


def grain_sack(x, y, k=1.5):
    # A full hessian sack standing up: a fat body, a pinched neck bound with a thick dark cord, a flared tuft above.
    return [ell(x, y, 0.75 * k, 0.62 * k, 0.55 * k, 0.75 * k, 'c'), rod((x, y, 1.3 * k), (x, y, 1.75 * k), 0.2 * k, 'c'),
            ell(x, y, 1.5 * k, 0.3 * k, 0.3 * k, 0.12 * k, 'a'), ell(x, y, 1.9 * k, 0.36 * k, 0.32 * k, 0.18 * k, 'd'),
            ell(x - 0.15 * k, y, 2.05 * k, 0.16 * k, 0.16 * k, 0.12 * k, 'd')]


def sack_heap(x, y):
    # Grain sacks heaped by the way in, with an open one showing the grain and a wooden measure.
    out = grain_sack(x, y) + grain_sack(x + 1.9, y + 0.4) + grain_sack(x + 0.9, y + 1.5, 1.3)

    return out


def track(pts, w=0.85, c='$'):
    # A winding beaten track through points (x, y): small round patches laid along the line, never a straight bar.
    out = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(bx - ax, by - ay) / 0.8))
        for i in range(n + 1):
            t = i / n; x = ax + (bx - ax) * t; y = ay + (by - ay) * t
            out.append({'ell': [x, y, 0, w, w * 0.9, 0.3], 'c': c, 'clip': {'z': [0, 0.25]}})
    return out


def hub_med_v2(stage):
    s = []; sw = []
    # 0: a trading place spread over the whole tile, the ground showing between: the merchant's stall in the owner's
    # colour in the middle, a spice stall to the west, a rack of amphorae to the east, and towards the front a covered
    # trader's wagon, a money-changer's bench with its strongbox and a heap of tied grain sacks. A winding track comes
    # in at the front and branches off to each. The back of the tile is left open for the buildings to come.
    for cx, cy, rx, ry in ((0, 4.6, 4.0, 2.4), (-10, -7.2, 3.0, 2.2), (8.6, -2.4, 4.2, 2.4), (-7.8, -14.2, 4.6, 2.4), (1.0, -20.5, 4.4, 2.2), (8.4, -13.0, 2.8, 2.2)):
        s += patch(cx, cy, rx, ry, '$')
    s += track([(0.5, -26), (1.6, -23), (0.4, -19), (-1.2, -14), (-0.4, -8), (0.8, -3), (0, 2.5)])
    s += track([(-0.8, -12), (-4.0, -12.8)], 0.7) + track([(-0.6, -9), (-4, -8.4), (-7.2, -7.6)], 0.7) + track([(0.2, -6), (3.4, -4.6), (5.2, -3.4)], 0.7) + track([(-0.4, -15.5), (3.4, -14.6), (6.4, -13.6)], 0.7)
    s += awning(q3(-2.75), q3(-2.75) + 5.5, 4.0, 6.5, 3.6, 3.6, 'g', '1') + stall_body(-2.4, 2.4, 3.9, ('r', '7', 'l', '?', 'r'))
    s += awning(q3(-11.7), q3(-11.7) + 3.5, -8.0, -6.0, 3.0, 3.0, 'r', '1') + [rbx(-11.4, -8.1, 0, -8.5, -7.0, 1.1, 'c', 0.2)] + spice_cones(-11.4, -8.5, -8.1, 1.1)
    s += jar_pyramid(5.8, -3.8)
    s += covered_wagon(-11.2, -15.2)
    s += money_table(-2.6, -21.4)
    s += sack_heap(6.8, -14.0)
    if stage >= 1:
        # 1: a two-storey stoa across the back of the tile: a colonnade of shops under a tiled roof, saffron cloths at the doors
        D = 8.0
        s += [box(-6.5, 5 + D, 0, 6.5, 9 + D, 7.0, '2'), box(-7, 4.2 + D, 0, 7, 9.4 + D, 0.6, '#')]
        s += [box(x, 4.95 + D, 4.2, x + 1.0, 4.95 + D, 5.8, 'a') for x in (-5.4, -3.0, -0.6, 1.8, 4.2)] + [box(x, 4.85 + D, 3.4, x + 1.4, 4.85 + D, 4.2, 'r') for x in (-5.6, -0.8, 4.0)]
        s += [rod((x, 4.5 + D, 0.6), (x, 4.5 + D, 3.4), 0.4, '4') for x in (-6.4, -4.3, -2.2, -0.1, 2.0, 4.1, 6.2)] + [box(-7, 4.0 + D, 3.4, 7, 4.6 + D, 3.9, '3')]
        s += [rod((x, 4.6 + D, 3.9), (x, 4.6 + D, 7.0), 0.32, '4') for x in (-6.4, -4.3, -2.2, -0.1, 2.0, 4.1, 6.2)]
        s += [box(-7, 4.0 + D, 7.0, 7, 9.6 + D, 7.5, '3')] + gable_x(-7, 7, 4.0 + D, 9.6 + D, 7.6, '7', eave=0) + track([(0, 6.5), (0.6, 9.5), (0, 12)])
    if stage >= 2:
        # 2: a warehouse to the west, behind the spice stall, with a treadwheel crane beside it hoisting a bale
        s += patch(-9.4, 0.2, 3.4, 2.6, '$') + [box(-12.2, 1, 0, -7.8, 6, 4.4, '2'), box(-11.0, 0.95, 0.3, -9.0, 0.95, 3.3, 'a')] + gable_x(-12.6, -7.4, 0.6, 6.4, 4.5, '7')
        s += patch(-9.6, 9.6, 2.6, 2.0, '$') + treadwheel_crane(-10.4, 9.6) + track([(-0.6, -1), (-4, -1.4), (-8, -1.2)], 0.8)
    if stage >= 3:
        # 3: a round market hall (a macellum) to the east, behind the amphorae, saffron cloths hung between its columns
        s += patch(9.6, 6.4, 3, 3.2, '$', 0.6) + tholos(9.6, 6.4, 2.6, 6, roof='7')
        s += [box(8.3, 3.8, 1.5, 9.0, 3.8, 4.4, 'r'), box(10.2, 3.8, 1.5, 10.9, 3.8, 4.4, 'r'), ell(9.6, 6.4, 10.4, 0.6, 0.6, 0.9, '?')]
    return s, sw


# ---------------- Commercial Hub, third pass: one bold building per plot ----------------
# Each stage adds one chunky, readable building on its own plot round a small paved plaza; roads link the plots; props
# are a few accents only. Plots: front (stage 0), west (1), east (2), back (3).
def plot(cx, cy, w, d, c='$', edge='#'):
    # A paved building plot with a low kerb.
    return [rbx(cx - w / 2, cy - d / 2, 0, cx + w / 2, cy + d / 2, 0.35, c, 0.2), rbx(cx - w / 2 - 0.3, cy - d / 2 - 0.3, 0, cx + w / 2 + 0.3, cy + d / 2 + 0.3, 0.2, edge, 0.2)]


def road(pts, w=1.3): return track(pts, w, '%')


def tile_roof_x(x0, x1, y0, y1, z, c='7', rise=2.6):
    # A ridged tiled roof, ridge along x, with tile courses and dark ridge tiles: chunky and readable.
    out = []; n = 6
    for i in range(n):
        f = i / n; ya, yb = y0 + (y1 - y0) / 2 * f, y1 - (y1 - y0) / 2 * f
        out.append(rbx(x0 - 0.4, ya - 0.4, z + rise * f, x1 + 0.4, yb + 0.4, z + rise * (f + 1 / n) + 0.15, c if i % 2 == 0 else '6', 0.12))
    out.append(rod((x0 - 0.4, (y0 + y1) / 2, z + rise + 0.1), (x1 + 0.4, (y0 + y1) / 2, z + rise + 0.1), 0.35, '5'))
    return out


def trading_house(cx, cy):
    # Stage 0: a plastered trading house with a tiled roof, a deep striped awning in the owner's colour over a counter
    # of goods, shuttered windows above, crates, amphorae and a handcart beside it.
    x0, x1, y0, y1 = cx - 4, cx + 4, cy - 1.5, cy + 3.5
    out = [rbx(x0, y0, 0, x1, y1, 5.0, '2', 0.2), rbx(x0 - 0.2, y0 - 0.2, 0, x1 + 0.2, y1 + 0.2, 0.6, '3', 0.15)]
    out += [box(cx - 3.0, y0 - 0.05, 3.2, cx - 1.6, y0 - 0.05, 4.4, 'a'), box(cx + 1.6, y0 - 0.05, 3.2, cx + 3.0, y0 - 0.05, 4.4, 'a')]
    out += [box(cx - 3.4, y0 - 0.12, 3.1, cx - 3.0, y0 - 0.12, 4.5, 'l'), box(cx - 1.6, y0 - 0.12, 3.1, cx - 1.2, y0 - 0.12, 4.5, 'l'), box(cx + 1.2, y0 - 0.12, 3.1, cx + 1.6, y0 - 0.12, 4.5, 'l'), box(cx + 3.0, y0 - 0.12, 3.1, cx + 3.4, y0 - 0.12, 4.5, 'l')]
    out += [box(cx - 3.2, y0 - 0.05, 0.6, cx + 3.2, y0 - 0.05, 2.6, 'a')]
    out += tile_roof_x(x0, x1, y0, y1, 5.0)
    out += awning(q3(cx - 4.0), q3(cx - 4.0) + 8.0, y0 - 2.6, y0 - 0.2, 2.9, 2.9, 'g', '1')
    out += stall_body(cx - 3.6, cx + 3.6, y0 - 2.2, ('r', '7', 'l', '?', 'r', '7', 'l'))
    out += crate(x1 + 0.6, y0 - 0.6) + crate(x1 + 0.9, y0 + 0.9, 1.0, 0.8, 'b') + jar(x0 - 0.9, y0 - 0.4, 1.7) + jar(x0 - 0.9, y0 + 0.8, 1.4)
    return out


def treasury(cx, cy):
    # Stage 1: a stone treasury on a stepped base, four columns, bronze doors and a pediment with a gilded coin disc.
    x0, x1, y0, y1 = cx - 3.6, cx + 3.6, cy - 2.5, cy + 3.0
    out = [rbx(x0 - 0.8, y0 - 1.6, 0, x1 + 0.8, y1 + 0.6, 0.6, '3', 0.15), rbx(x0 - 0.4, y0 - 1.0, 0.6, x1 + 0.4, y1 + 0.3, 1.2, '3', 0.15)]
    out += [rbx(x0, y0 + 0.8, 1.2, x1, y1, 6.4, '3', 0.2), box(cx - 1.0, y0 + 0.75, 1.2, cx + 1.0, y0 + 0.75, 4.2, '='), box(cx - 0.05, y0 + 0.7, 1.2, cx + 0.05, y0 + 0.7, 4.2, '+')]
    out += [rod((x, y0 - 0.2, 1.2), (x, y0 - 0.2, 6.2), 0.55, '4') for x in (x0 + 0.6, cx - 1.6, cx + 1.6, x1 - 0.6)]
    out += [rbx(x0 - 0.3, y0 - 0.8, 6.2, x1 + 0.3, y1 + 0.3, 7.0, '4', 0.15)]
    w = (x1 - x0) / 2 + 0.3; k = 0
    while w - k * 0.75 > 0.3:
        out.append(box(cx - (w - k * 0.75), y0 - 0.8, 7.0 + k * 0.45, cx + (w - k * 0.75), y1 + 0.3, 7.45 + k * 0.45, '3' if k % 2 == 0 else '4'))
        k += 1
    out += [{'rod': [cx, y0 - 0.85, 8.4, cx, y0 - 1.05, 8.4], 'r': 0.85, 'c': '?'}, {'rod': [cx, y0 - 1.0, 8.4, cx, y0 - 1.15, 8.4], 'r': 0.45, 'c': '^'}]
    out += [ell(x0 - 0.1, y0 - 0.6, 7.4, 0.35, 0.35, 0.5, '?'), ell(x1 + 0.1, y0 - 0.6, 7.4, 0.35, 0.35, 0.5, '?'), ell(cx, y0 - 0.5, 7.0 + k * 0.45 + 0.4, 0.35, 0.35, 0.55, '?')]
    return out


def warehouse(cx, cy):
    # Stage 2: a long warehouse with two big arched doors, a tiled roof, a hoist beam over the doors, goods at the door.
    x0, x1, y0, y1 = cx - 4, cx + 4, cy - 2, cy + 3
    out = [rbx(x0, y0, 0, x1, y1, 4.2, '2', 0.2), rbx(x0 - 0.2, y0 - 0.2, 0, x1 + 0.2, y1 + 0.2, 0.5, '#', 0.15)]
    for dx in (-2.0, 2.0):
        out += [box(cx + dx - 1.2, y0 - 0.05, 0.5, cx + dx + 1.2, y0 - 0.05, 2.6, 'a'), {'rod': [cx + dx, y0 - 0.05, 2.6, cx + dx, y0 - 0.06, 2.6], 'r': 1.2, 'c': 'a', 'clip': {'z': [2.6, 4]}}]
        out += [box(cx + dx - 1.35, y0 - 0.12, 0.5, cx + dx - 1.15, y0 - 0.12, 3.6, '3'), box(cx + dx + 1.15, y0 - 0.12, 0.5, cx + dx + 1.35, y0 - 0.12, 3.6, '3')]
    out += tile_roof_x(x0, x1, y0, y1, 4.2, rise=2.2)
    out += [rod((cx, y0 + 0.5, 5.6), (cx, y0 - 1.6, 5.6), 0.22, 'b'), rod((cx, y0 - 1.5, 5.6), (cx, y0 - 1.5, 3.6), 0.07, '+'), rbx(cx - 0.6, y0 - 2.1, 2.4, cx + 0.6, y0 - 0.9, 3.6, '%', 0.2)]
    out += grain_sack(x0 + 0.8, y0 - 1.0, 1.1) + grain_sack(x0 + 1.9, y0 - 1.3, 1.0) + crate(x1 - 2.2, y0 - 1.8) + crate(x1 - 1.9, y0 - 1.6, 1.0, 0.8, 'b')
    return out


def exchange(cx, cy):
    # Stage 3: a grand round exchange hall: a colonnaded drum on a stepped base, a tiled cone roof and a gilded finial,
    # banners in the owner's colour either side of the door.
    r = 3.6
    out = [{'rod': [cx, cy, 0, cx, cy, 0.6], 'r': r + 1.4, 'c': '3'}, {'rod': [cx, cy, 0.6, cx, cy, 1.2], 'r': r + 0.8, 'c': '3'}]
    out += [{'rod': [cx, cy, 1.2, cx, cy, 6.6], 'r': r - 0.8, 'c': '2'}]
    for i in range(12):
        a = math.radians(i * 30 - 90)
        if math.sin(a) > 0.55: continue
        out.append(rod((cx + r * math.cos(a), cy + r * math.sin(a), 1.2), (cx + r * math.cos(a), cy + r * math.sin(a), 6.4), 0.42, '4'))
    out += [{'rod': [cx, cy, 6.4, cx, cy, 7.1], 'r': r + 0.4, 'c': '3'}]
    for i in range(6):
        out.append({'rod': [cx, cy, 7.1 + i * 0.6, cx, cy, 7.75 + i * 0.6], 'r': (r + 0.5) * (1 - i / 6.3), 'c': '7' if i % 2 == 0 else '6'})
    out += [rod((cx, cy, 10.6), (cx, cy, 11.6), 0.3, '?'), ell(cx, cy, 11.9, 0.55, 0.55, 0.55, '^')]
    out += [box(cx - 0.9, cy - r + 0.75, 1.2, cx + 0.9, cy - r + 0.75, 4.0, '=')]
    for bx in (cx - 2.2, cx + 2.2):
        out += [box(bx - 0.4, cy - r - 0.2, 3.4, bx + 0.4, cy - r - 0.2, 6.0, 'g')]
    return out


# ---- Clean building parts: true pitched roofs and pediments from half-space cuts, cones from frustums ----
def half(shape, *planes):
    shape = dict(shape); shape['half'] = [list(p) for p in planes]; return shape


def roof_x(x0, x1, y0, y1, z, rise, c='7', band='6', over=0.5):
    # A pitched roof with its ridge along x, tile courses in two tones, a dark ridge.
    x0, x1, y0, y1 = x0 - over, x1 + over, y0 - over, y1 + over
    h = (y1 - y0) / 2; ym = (y0 + y1) / 2
    pf = (0, y0, z, 0, -rise, h); pb = (0, y1, z, 0, rise, h)
    out = []; n = 5
    for i in range(n):
        za, zb = z + rise * i / n, z + rise * (i + 1) / n
        out.append(half({'box': [x0, y0, za, x1, y1, zb + 0.01], 'c': c if i % 2 == 0 else band}, pf, pb))
    out.append(rod((x0, ym, z + rise), (x1, ym, z + rise), 0.3, '5'))
    return out


def roof_y(x0, x1, y0, y1, z, rise, c='7', band='6', over=0.5):
    # A pitched roof with its ridge running back (along y): a gable end faces the front.
    x0, x1, y0, y1 = x0 - over, x1 + over, y0 - over, y1 + over
    w = (x1 - x0) / 2; xm = (x0 + x1) / 2
    pl = (x0, 0, z, -rise, 0, w); pr = (x1, 0, z, rise, 0, w)
    out = []; n = 5
    for i in range(n):
        za, zb = z + rise * i / n, z + rise * (i + 1) / n
        out.append(half({'box': [x0, y0, za, x1, y1, zb + 0.01], 'c': c if i % 2 == 0 else band}, pl, pr))
    out.append(rod((xm, y0, z + rise), (xm, y1, z + rise), 0.3, '5'))
    return out


def pediment(x0, x1, y, z, rise, c='4', inner='1'):
    # A triangular pediment on a front, with a shaded tympanum inset.
    w = (x1 - x0) / 2; xm = (x0 + x1) / 2
    out = [half({'box': [x0, y - 0.5, z, x1, y, z + rise], 'c': c}, (x0, 0, z, -rise, 0, w), (x1, 0, z, rise, 0, w))]
    out.append(half({'box': [x0 + 0.7, y - 0.55, z + 0.35, x1 - 0.7, y - 0.45, z + rise - 0.4], 'c': inner}, (x0 + 0.7, 0, z + 0.35, -rise, 0, w), (x1 - 0.7, 0, z + 0.35, rise, 0, w)))
    return out


def shutters(x, y, z, c='l'):
    # A window with open green shutters, set in a front facing -y.
    return [box(x - 0.45, y - 0.05, z, x + 0.45, y - 0.05, z + 1.2, 'a'), box(x - 0.95, y - 0.1, z, x - 0.5, y - 0.1, z + 1.2, c), box(x + 0.5, y - 0.1, z, x + 0.95, y - 0.1, z + 1.2, c)]


def trading_house(cx, cy):
    # Stage 0: a whitewashed trading house with a tiled roof, green shutters, a deep striped awning in the owner's colour
    # over a counter heaped with goods; crates and amphorae by the side.
    x0, x1, y0, y1 = cx - 2.8, cx + 2.8, cy, cy + 3.4
    out = [rbx(x0, y0, 0, x1, y1, 3.6, '2', 0.15), box(x0 - 0.1, y0 - 0.1, 0, x1 + 0.1, y1 + 0.1, 0.5, '3')]
    out += [box(cx - 0.6, y0 - 0.06, 0.5, cx + 0.6, y0 - 0.06, 2.4, 'a')] + shutters(cx - 1.8, y0, 2.2) + shutters(cx + 1.8, y0, 2.2)
    out += roof_x(x0, x1, y0, y1, 3.6, 1.6)
    out += awning(q3(cx - 3.0), q3(cx - 3.0) + 6.0, y0 - 2.2, y0 - 0.2, 2.1, 2.1, 'g', '1')
    out += stall_body(cx - 2.7, cx + 2.7, y0 - 1.9, ('r', '7', 'l', '?', 'r', '7'))
    out += crate(x1 + 0.4, y0 + 0.2) + crate(x1 + 0.7, y0 + 1.6, 1.0, 0.8, 'b') + jar(x0 - 0.7, y0 + 0.4, 1.6) + jar(x0 - 0.8, y0 + 1.6, 1.3)
    return out


def treasury(cx, cy):
    # Stage 1: a stone treasury on a stepped base: four white columns before a shaded porch and bronze doors, a pediment
    # with a gilded coin, a tiled roof running back, gilded finials.
    x0, x1, y0, y1 = cx - 2.8, cx + 2.8, cy - 2.4, cy + 3.0
    out = [box(x0 - 0.9, y0 - 1.4, 0, x1 + 0.9, y1 + 0.6, 0.5, '3'), box(x0 - 0.45, y0 - 0.9, 0.5, x1 + 0.45, y1 + 0.3, 1.0, '3')]
    out += [box(x0 + 0.3, y0 + 1.2, 1.0, x1 - 0.3, y1, 5.0, '$'), box(x0 + 0.3, y0 + 0.4, 1.0, x1 - 0.3, y0 + 1.2, 5.0, 'a')]
    out += [box(cx - 0.8, y0 + 0.35, 1.0, cx + 0.8, y0 + 0.35, 3.6, '=')]
    out += [rod((x, y0 - 0.2, 1.0), (x, y0 - 0.2, 5.0), 0.42, '4') for x in (x0 + 0.3, cx - 0.95, cx + 0.95, x1 - 0.3)]
    out += [box(x0 - 0.3, y0 - 0.7, 5.0, x1 + 0.3, y1 + 0.3, 5.6, '4')]
    out += pediment(x0 - 0.3, x1 + 0.3, y0 - 0.25, 5.6, 1.7, '4', '$') + roof_y(x0 - 0.3, x1 + 0.3, y0 - 0.2, y1 + 0.3, 5.6, 1.7, over=0.15)
    out += [{'rod': [cx, y0 - 0.8, 6.25, cx, y0 - 0.95, 6.25], 'r': 0.5, 'c': '?'}]
    out += [ell(x0 - 0.2, y0 - 0.5, 5.9, 0.28, 0.28, 0.35, '?'), ell(x1 + 0.2, y0 - 0.5, 5.9, 0.28, 0.28, 0.35, '?'), ell(cx, y0 - 0.5, 7.5, 0.3, 0.3, 0.4, '?')]
    return out


def warehouse(cx, cy):
    # Stage 2: a long stone warehouse under a tiled roof, one big plank door with a hoist beam over it, a row of small
    # high windows, sacks and crates at the door.
    x0, x1, y0, y1 = cx - 3.4, cx + 3.4, cy, cy + 4.2
    out = [rbx(x0, y0, 0, x1, y1, 3.8, '%', 0.15), box(x0 - 0.1, y0 - 0.1, 0, x1 + 0.1, y1 + 0.1, 0.5, '#')]
    out += [box(cx - 1.2, y0 - 0.06, 0.5, cx + 1.2, y0 - 0.06, 3.0, 'c')] + [box(cx + dx, y0 - 0.1, 0.5, cx + dx + 0.12, y0 - 0.1, 3.0, 'a') for dx in (-0.65, -0.06, 0.53)]
    out += [box(x, y0 - 0.06, 2.6, x + 0.55, y0 - 0.06, 3.2, 'a') for x in (x0 + 0.6, x0 + 1.5, x1 - 2.05, x1 - 1.15)]
    out += roof_x(x0, x1, y0, y1, 3.8, 1.8)
    out += [rod((cx, y0 + 0.4, 4.8), (cx, y0 - 1.4, 4.8), 0.2, 'b'), rod((cx, y0 - 1.3, 4.8), (cx, y0 - 1.3, 3.2), 0.07, '+'), rbx(cx - 0.55, y0 - 1.85, 2.2, cx + 0.55, y0 - 0.75, 3.2, 'd', 0.25)]
    out += grain_sack(x0 + 0.7, y0 - 0.9, 1.0) + grain_sack(x0 + 1.7, y0 - 1.2, 0.9) + crate(x1 - 1.6, y0 - 1.6) + crate(x1 - 1.3, y0 - 1.4, 0.9, 0.7, 'b')
    return out


def exchange(cx, cy):
    # Stage 3: a grand round exchange hall: a ring of white columns round a cream drum on a stepped base, a tiled cone
    # roof with a gilded finial, bronze doors, cloths in the owner's colour hung either side of the door.
    r = 3.0
    out = [{'frustum': [cx, cy, 0, 0.5, r + 1.3, r + 1.3, r + 1.3, r + 1.3], 'c': '3'}, {'frustum': [cx, cy, 0.5, 1.0, r + 0.8, r + 0.8, r + 0.8, r + 0.8], 'c': '3'}]
    out += [{'frustum': [cx, cy, 1.0, 5.4, r - 0.6, r - 0.6, r - 0.6, r - 0.6], 'c': '1'}]
    for i in range(16):
        a = math.radians(i * 22.5)
        px, py = cx + r * math.cos(a), cy + r * math.sin(a)
        if py > cy + 1.2: continue
        out.append(rod((px, py, 1.0), (px, py, 5.3), 0.32, '4'))
    out += [{'frustum': [cx, cy, 5.3, 5.9, r + 0.4, r + 0.4, r + 0.4, r + 0.4], 'c': '4'}]
    for i in range(5):
        z0 = 5.9 + i * 0.6
        out.append({'frustum': [cx, cy, z0, z0 + 0.62, (r + 0.6) * (1 - i / 5), (r + 0.6) * (1 - i / 5), (r + 0.6) * (1 - (i + 1) / 5) + 0.15, (r + 0.6) * (1 - (i + 1) / 5) + 0.15], 'c': '7' if i % 2 == 0 else '6'})
    out += [rod((cx, cy, 8.9), (cx, cy, 9.8), 0.22, '?'), ell(cx, cy, 10.1, 0.42, 0.42, 0.42, '^')]
    out += [box(cx - 0.7, cy - r + 0.55, 1.0, cx + 0.7, cy - r + 0.55, 3.4, '=')]
    out += [box(bx - 0.35, cy - r - 0.1, 2.6, bx + 0.35, cy - r - 0.1, 4.8, 'g') for bx in (cx - 1.6, cx + 1.6)]
    return out


HUB_YAW = 35


def P(x, y, sign=1):
    # Where to put something in model space so that, seen with the model turned by HUB_YAW, it lands at (x, y) on the tile.
    a = math.radians(HUB_YAW) * sign
    return (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))


def stoa(cx, cy):
    # A two-storey stoa of shops: white columns below and above, dark shop doors with saffron cloths, a tiled roof.
    x0, x1, y0, y1 = cx - 3.8, cx + 3.8, cy, cy + 3.6
    out = [box(x0 - 0.4, y0 - 1.2, 0, x1 + 0.4, y1 + 0.3, 0.5, '3'), rbx(x0, y0, 0.5, x1, y1, 6.4, '$', 0.15)]
    out += [box(x, y0 - 0.06, 0.5, x + 1.0, y0 - 0.06, 2.6, 'a') for x in (x0 + 0.5, cx - 0.5, x1 - 1.5)] + [box(x, y0 - 0.1, 2.2, x + 1.0, y0 - 0.1, 2.8, 'r') for x in (x0 + 0.5, cx - 0.5, x1 - 1.5)]
    out += [box(x, y0 - 0.06, 4.0, x + 0.7, y0 - 0.06, 5.3, 'a') for x in (x0 + 0.7, cx - 1.6, cx + 0.9, x1 - 1.4)]
    cols = [x0 + 0.2 + i * (x1 - x0 - 0.4) / 5 for i in range(6)]
    out += [rod((x, y0 - 0.8, 0.5), (x, y0 - 0.8, 3.3), 0.32, '4') for x in cols] + [box(x0 - 0.2, y0 - 1.2, 3.3, x1 + 0.2, y0 + 0.1, 3.8, '4')]
    out += [rod((x, y0 - 0.8, 3.8), (x, y0 - 0.8, 6.4), 0.26, '4') for x in cols]
    out += roof_x(x0 - 0.2, x1 + 0.2, y0 - 1.2, y1, 6.4, 1.8)
    return out


def hub_med(stage, sign=1):
    s = []; sw = []
    Q = lambda x, y: P(x, y, sign)
    # A paved plaza in the middle, roads out to each plot and in from the tile's front; a few cypresses between.
    s += patch(*Q(0, -1), 5.8, 5.2, '%')
    s += road([Q(0, -26), Q(0, -22)], 1.1) + road([Q(0, -7), Q(0, -13)], 1.1) + road([Q(-4.8, -1), Q(-6.5, -1)], 1.1) + road([Q(4.8, -1), Q(6.5, -1)], 1.1) + road([Q(0, 3.6), Q(0, 6.5)], 1.1)
    for x, y in ((-6.4, 8.4), (8.4, 8.6), (-9.6, -9.0)): s += cypress(*Q(x, y), 6)
    # 0: the trading house at the front, and the market round the edges of the plaza, each piece in its own spot:
    # the money-changer's bench front left, grain sacks front right, a spice stall and a rack of amphorae at the back;
    # the covered wagon pulled up on the grass to the west.
    px, py = Q(0, -17.0); s += plot(px, py + 0.4, 8.0, 7.0) + trading_house(px, py)
    x, y = Q(-3.0, 2.6); s += awning(q3(x - 1.75), q3(x - 1.75) + 3.5, y - 1.0, y + 1.0, 2.7, 2.7, 'r', '1') + [rbx(x - 1.45, y - 1.1, 0, x + 1.45, y - 0.0, 1.1, 'c', 0.2)] + spice_cones(x - 1.45, x + 1.45, y - 1.1, 1.1)
    x, y = Q(3.2, 1.8); s += jar_pyramid(x - 1.6, y - 0.8, 0.5, 1.2, 2.0)
    x, y = Q(-3.6, -6.2); s += money_table(x - 3.0, y - 0.8)
    x, y = Q(-6.8, -15.0); s += grain_sack(x, y, 1.3) + grain_sack(x + 1.6, y + 0.3, 1.2) + grain_sack(x + 0.7, y + 1.4, 1.1)
    x, y = Q(7.6, -13.4); s += covered_wagon(x - 3.2, y)
    # 1: a two-storey stoa of shops on the west plot
    if stage >= 1: px, py = Q(-8.8, -1.6); s += plot(px, py + 1.4, 9.0, 7.4) + stoa(px, py)
    # 2: a warehouse on the east plot, a treadwheel crane behind it hoisting a bale
    if stage >= 2:
        px, py = Q(8.6, -1.6); s += plot(px, py + 1.4, 8.0, 7.0) + warehouse(px, py)
        x, y = Q(5.4, 7.6); s += treadwheel_crane(x, y)
    # 3: the round exchange hall at the back
    if stage >= 3: px, py = Q(0, 13); s += plot(px, py, 9.4, 9.0) + exchange(px, py)
    return s, sw


# ---------------- Strategic-map icons: one chunky building per stage ----------------
# On the strategic map a district is one bold building sitting on the painted terrain, with a strong outline and a
# shadow; each upgrade swaps the icon for the next building. scl() blows a piece up to icon size.
def scl(sh, k):
    sh = json.loads(json.dumps(sh))
    for key in ('box', 'rbox', 'ell', 'rod', 'frustum'):
        if key in sh: sh[key] = [v * k for v in sh[key]]
    if 'box' in sh: sh['box'] = [q3(v) for v in sh['box']]   # keep box edges (stripes) on the voxel grid
    if 'r' in sh: sh['r'] *= k
    if 'half' in sh: sh['half'] = [[px * k, py * k, pz * k, nx, ny, nz] for px, py, pz, nx, ny, nz in sh['half']]
    if 'clip' in sh: sh['clip'] = {a: [v * k for v in b] for a, b in sh['clip'].items()}
    if 'cut' in sh: sh['cut'] = scl(sh['cut'], k)
    return sh


def icon_stall():
    # Stage 0: a single market stall: a striped awning in the owner's colour over a counter heaped with goods,
    # amphorae and a crate beside it.
    out = awning(q3(-2.5), q3(-2.5) + 5.0, -1.2, 1.2, 3.2, 3.2, 'g', '1') + stall_body(-2.2, 2.2, -1.3, ('r', '7', 'l', '?', 'r'))
    out += jar(-3.2, -0.6, 1.6) + jar(-3.4, 0.6, 1.3) + crate(2.7, -0.8, 1.2, 1.0)
    return out


ICON_K = 1.9


def hub_icon(stage):
    if stage == 0: return [scl(x, ICON_K * 1.25) for x in icon_stall()], []
    elif stage == 1: parts = trading_house(0, -1.6)
    elif stage == 2: parts = treasury(0, 0)
    else: parts = exchange(0, 0)
    return [scl(x, ICON_K) for x in parts], []


def mv(sh, dx, dy):
    # Move a shape across the ground (by whole voxels, so box edges stay on the grid).
    dx, dy = q3(dx), q3(dy)
    sh = json.loads(json.dumps(sh))
    for key, idx in (('box', (0, 3)), ('rbox', (0, 3)), ('rod', (0, 3)), ('ell', (0,)), ('frustum', (0,))):
        if key in sh:
            for i in idx: sh[key][i] += dx; sh[key][i + 1] += dy
    if 'half' in sh: sh['half'] = [[px + dx, py + dy, pz, nx, ny, nz] for px, py, pz, nx, ny, nz in sh['half']]
    if 'clip' in sh:
        if 'x' in sh['clip']: sh['clip']['x'] = [v + dx for v in sh['clip']['x']]
        if 'y' in sh['clip']: sh['clip']['y'] = [v + dy for v in sh['clip']['y']]
    if 'cut' in sh: sh['cut'] = mv(sh['cut'], dx, dy)
    return sh


def exact_box(sh):
    # A plain box fills a whole extra unit past its far corner at high detail; a sharp-cornered rbox is measured exactly,
    # so thin posts, beams and rails come out as thin as drawn.
    if 'box' in sh:
        sh = dict(sh); b = sh.pop('box'); sh['rbox'] = [min(b[0], b[3]), min(b[1], b[4]), min(b[2], b[5]), max(b[0], b[3]), max(b[1], b[4]), max(b[2], b[5])]; sh['r'] = 0
        if sh['rbox'][5] - sh['rbox'][2] < 0.25: sh['rbox'][5] = sh['rbox'][2] + 0.25
        if sh['rbox'][3] - sh['rbox'][0] < 0.25: sh['rbox'][3] = sh['rbox'][0] + 0.25
        if sh['rbox'][4] - sh['rbox'][1] < 0.25: sh['rbox'][4] = sh['rbox'][1] + 0.25
    if 'cut' in sh: sh = dict(sh); sh['cut'] = exact_box(sh['cut'])
    return sh


def place(parts, k, at):
    # A building drawn at icon scale k, stood at a tile position (turned for the view).
    x, y = P(*at)
    return [exact_box(mv(scl(p, k), x, y)) for p in parts]


def blob(cx, cy, r, seed):
    # A softly irregular round outline (radius per angle), so pads never look like stamped circles.
    return [r * (1 + 0.07 * math.sin(a * 3 + seed) + 0.05 * math.sin(a * 5 + seed * 2.3)) for a in [i * math.pi / 12 for i in range(24)]]


def inside(x, y, cx, cy, rs):
    a = math.atan2(y - cy, x - cx) % (2 * math.pi); i = a / (math.pi / 12)
    r = rs[int(i) % 24] * (1 - i % 1) + rs[(int(i) + 1) % 24] * (i % 1)
    return math.hypot(x - cx, y - cy) <= r


def ground(pads, tracks, paved, cell=1.0):
    # The district's floor. pads: [(x, y, r, seed)] round areas; tracks: [((x0, y0), (x1, y1), w)]; paved(i, kind): whether
    # that pad or track is paved yet. Earth is beaten brown with darker specks; paving is grey setts in two tones on a
    # dark bed. Laid on a grid so setts line up, with the terrain left showing round the outside and in the gaps.
    out = []
    shapes = [('pad', i, (x, y, blob(x, y, r, sd))) for i, (x, y, r, sd) in enumerate(pads)] + [('track', i, t) for i, t in enumerate(tracks)]
    xs = [p[0] for p in pads]; ys = [p[1] for p in pads]
    for gx in range(int(min(xs) - 9), int(max(xs) + 9)):
        for gy in range(int(min(ys) - 9), int(max(ys) + 9)):
            x, y = gx + 0.5, gy + 0.5; hit = None
            for kind, i, d in shapes:
                if kind == 'pad' and inside(x, y, d[0], d[1], d[2]): hit = (kind, i); break
                if kind == 'track':
                    (ax, ay), (bx, by), w = d
                    t = max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
                    if math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) <= w + 0.3 * math.sin(gx * 1.7 + gy): hit = (kind, i); break
            if not hit: continue
            tx, ty = P(x, y, -1)   # back to tile coordinates: keep a clear margin inside the hex edge
            if abs(ty) > HY - 4.5 or abs(tx) > hex_half(ty) - 2.2: continue
            h = (gx * 73856093 ^ gy * 19349663) & 1023
            rim = not any(inside_any(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) if False else False
            if paved(*hit):
                out.append(box(gx, gy, 0, gx + 1, gy + 1, 0.12, '#'))
                out.append(box(gx + 0.12, gy + 0.12, 0.12, gx + 0.88, gy + 0.88, 0.3, '%' if (gx + gy) % 2 == 0 else ('$' if h % 3 else '&')))
            else:
                out.append(box(gx, gy, 0, gx + 1, gy + 1, 0.25, 'b'))
                if h % 23 == 0: out.append(ell(gx + 0.5, gy + 0.5, 0.3, 0.3, 0.3, 0.2, '%'))
    return out


def floor(paved_frac, seed=7, rx=10.8, ry=21.0, cell=1.0):
    # The district's floor: one rough round area over most of the hex, broken into pixels that thin out towards its edge
    # so it fades into the terrain (the hex edge stays clear). Light beaten earth; from the middle outwards, stone paving
    # covers paved_frac of it (0 none, 1 all), its own edge breaking up into the earth the same way.
    def rnd(i, j, k=0):
        h = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791) ^ seed * 2654435761
        h = (h ^ (h >> 13)) * 1274126177 & 0xffffffff
        return (h & 0xffff) / 65535
    out = []
    lim = int(max(rx, ry) / cell) + 4
    for i in range(-lim, lim):
        for j in range(-lim, lim):
            x, y = (i + 0.5) * cell, (j + 0.5) * cell
            tx, ty = P(x, y, -1)
            a = math.atan2(ty / ry, tx / rx)
            wob = 1 + 0.07 * math.sin(3 * a + seed) + 0.05 * math.sin(5 * a + 2 * seed)
            d = math.hypot(tx / rx, ty / ry) / wob
            if d > 1: continue
            dens = 0.8 if d < 0.55 else 0.8 * (1 - (d - 0.55) / 0.45) ** 1.2
            if rnd(i, j) > dens: continue
            pv = paved_frac > 0 and (d < paved_frac - 0.12 or (d < paved_frac + 0.08 and rnd(i, j, 1) < (paved_frac + 0.08 - d) / 0.2))
            if pv:
                si, sj = int(math.floor(x)), int(math.floor(y))   # setts a unit square, in two tones
                out.append(box(x - cell / 2, y - cell / 2, 0, x + cell / 2, y + cell / 2, 0.15, '%' if (si + sj) % 2 == 0 else '$'))
            else:
                out.append(box(x - cell / 2, y - cell / 2, 0, x + cell / 2, y + cell / 2, 0.1, 'd' if rnd(i, j, 2) > 0.18 else 'c'))
    return out


def hub_multi(stage):
    # Strategic-map look with several buildings: each stage adds one chunky building on its own spot, the terrain showing
    # between them, no paving and few props. 0: market stall at the front; 1: trading house to the west; 2: treasury to
    # the east; 3: the round exchange hall at the back.
    s = []   # the floor is painted into the sheet afterwards (tools/gen/forge-map-floor.py)
    s += place(icon_stall(), 1.75, (0, -17))
    for at in ((-9.4, -13.0), (9.8, -12.5), (-8.6, 13.0)): s += place(cypress(0, 0, 6), 1.1, at)
    if stage >= 1: s += place(trading_house(0, -1.6), 1.4, (-7.8, -1.5))
    if stage >= 2: s += place(treasury(0, 0), 1.33, (7.8, 1.2))
    if stage >= 3: s += place(exchange(0, 0), 1.33, (-0.6, 14.5))
    return s, []


# ---------------- Encampment (Mediterranean), strategic-map style ----------------
def ridge_tent(cx, cy, w=2.6, d=3.2, h=2.4, c='c', dark='a'):
    # A leather ridge tent, ridge running back, the open flap at the front showing the dark inside.
    out = [half({'box': [cx - w / 2, cy - d / 2, 0, cx + w / 2, cy + d / 2, h], 'c': c}, (cx - w / 2, 0, 0, -h, 0, w / 2), (cx + w / 2, 0, 0, h, 0, w / 2))]
    out += [half({'box': [cx - w / 2 + 0.5, cy - d / 2 - 0.05, 0, cx + w / 2 - 0.5, cy - d / 2 + 0.05, h - 0.7], 'c': dark}, (cx - w / 2 + 0.5, 0, 0, -h, 0, w / 2 - 0.5), (cx + w / 2 - 0.5, 0, 0, h, 0, w / 2 - 0.5))]
    out += [rod((cx, cy - d / 2 - 0.2, 0), (cx, cy - d / 2 - 0.2, h + 0.4), 0.12, 'b'), rod((cx, cy - d / 2, h), (cx, cy + d / 2, h), 0.14, dark)]
    return out


def stake(x, y, h):
    # A sharpened palisade stake.
    return [{'frustum': [x, y, 0, h - 0.6, 0.26, 0.26, 0.26, 0.26], 'c': 'b'}, {'frustum': [x, y, h - 0.6, h, 0.26, 0.26, 0.05, 0.05], 'c': 'c'}]


def flag(x, y, h, c='g'):
    # A pole with a square flag in the owner's colour and a bronze cap (no crossbar).
    return [rod((x, y, 0), (x, y, h), 0.12, 'b'), ell(x, y, h + 0.15, 0.16, 0.16, 0.16, '?'), box(x + 0.1, y - 0.06, h - 1.2, x + 1.4, y + 0.06, h - 0.2, c), box(x + 1.4, y - 0.06, h - 0.9, x + 1.8, y + 0.06, h - 0.5, c)]


def bell_tent(cx, cy, r=1.5, h=3.4, c='1', band='7'):
    # A conical canvas tent: a short wall, a cone, a coloured band round the base of the cone, a dark doorway at the front.
    out = [{'frustum': [cx, cy, 0, 0.7, r, r, r, r], 'c': c}, {'frustum': [cx, cy, 0.7, h, r + 0.15, r + 0.15, 0.1, 0.1], 'c': c},
           {'frustum': [cx, cy, 0.7, 1.05, r + 0.2, r + 0.2, r - 0.05, r - 0.05], 'c': band}]
    out += [half({'box': [cx - 0.5, cy - r - 0.1, 0, cx + 0.5, cy - r + 0.4, 1.4], 'c': 'a'}, (cx - 0.5, 0, 0, -1.4, 0, 0.5), (cx + 0.5, 0, 0, 1.4, 0, 0.5))]
    out += [rod((cx, cy, h - 0.2), (cx, cy, h + 0.5), 0.1, 'b')]
    return out


def camp_core():
    # Stage 0: a marching camp. Two pale conical tents (one flying the owner's pennant), a row of sharpened stakes behind
    # them, a spear rack with round shields in front and a cook fire.
    out = []
    for i in range(7):
        out += stake(-3.6 + i * 1.2, 3.4 + (0.25 if i % 2 else 0), 2.2 + (i % 2) * 0.35)
    out += bell_tent(-1.6, 0.6) + bell_tent(1.7, 1.0)
    out += [rod((1.7, 1.0, 3.6), (1.7, 1.0, 5.6), 0.09, 'b'), box(1.75, 0.97, 4.9, 2.75, 1.03, 5.5, 'g'), box(2.75, 0.97, 4.9, 3.25, 1.03, 5.1, 'g'), box(2.75, 0.97, 5.3, 3.25, 1.03, 5.5, 'g')]
    out += [box(-3.9, -2.4, 1.3, -1.7, -2.2, 1.5, 'b'), rod((-3.8, -2.3, 0), (-3.8, -2.3, 1.5), 0.12, 'b'), rod((-1.8, -2.3, 0), (-1.8, -2.3, 1.5), 0.12, 'b')]
    out += [rod((x, -2.15, 0), (x, -2.15, 3.2), 0.08, 'b') for x in (-3.4, -2.8, -2.2)] + [ell(x, -2.15, 3.35, 0.08, 0.08, 0.22, '=') for x in (-3.4, -2.8, -2.2)]
    out += [{'rod': [x, -2.55, 0.65, x, -2.42, 0.65], 'r': 0.45, 'c': 'g'} for x in (-3.3, -2.2)] + [ell(x, -2.6, 0.65, 0.13, 0.07, 0.13, '?') for x in (-3.3, -2.2)]
    out += [ell(1.4, -2.2, 0.18, 0.7, 0.7, 0.18, '%'), ell(1.4, -2.2, 0.42, 0.32, 0.32, 0.32, 'r'), ell(1.4, -2.2, 0.75, 0.16, 0.16, 0.28, 't')]
    return out


def barracks(cx, cy):
    # Stage 1: a long whitewashed barrack block under a tiled roof, doors along the front, round shields in the owner's
    # colour hung between them.
    x0, x1, y0, y1 = cx - 3.6, cx + 3.6, cy, cy + 3.0
    out = [rbx(x0, y0, 0, x1, y1, 3.0, '2', 0.15), box(x0 - 0.1, y0 - 0.1, 0, x1 + 0.1, y1 + 0.1, 0.4, '3')]
    out += [box(x, y0 - 0.06, 0.4, x + 0.8, y0 - 0.06, 2.0, 'a') for x in (x0 + 0.5, cx - 0.4, x1 - 1.3)]
    out += [{'rod': [x, y0 - 0.1, 2.2, x, y0 - 0.25, 2.2], 'r': 0.55, 'c': 'g'} for x in (cx - 1.8, cx + 1.8)] + [ell(x, y0 - 0.28, 2.2, 0.16, 0.08, 0.16, '?') for x in (cx - 1.8, cx + 1.8)]
    out += roof_x(x0, x1, y0, y1, 3.0, 1.4)
    return out


def smithy(cx, cy):
    # Stage 2: a stone smithy with an open front glowing from the hearth, a tall stone chimney, an anvil and a quench tub.
    x0, x1, y0, y1 = cx - 2.6, cx + 2.6, cy, cy + 3.2
    out = [rbx(x0, y0, 0, x1, y1, 3.0, '$', 0.15), box(cx - 1.4, y0 - 0.06, 0.2, cx + 1.4, y0 - 0.06, 2.2, 'a'), box(cx - 0.9, y0 - 0.1, 0.3, cx + 0.2, y0 - 0.1, 1.0, 'r'), box(cx - 0.6, y0 - 0.12, 0.4, cx - 0.1, y0 - 0.12, 0.8, 't')]
    out += roof_x(x0, x1, y0, y1, 3.0, 1.3)
    out += [rbx(x1 - 1.4, y1 - 1.6, 0, x1 - 0.2, y1 - 0.4, 6.4, '%', 0.12), box(x1 - 1.5, y1 - 1.7, 6.4, x1 - 0.1, y1 - 0.3, 6.8, '#'), box(x1 - 1.1, y1 - 1.3, 6.7, x1 - 0.5, y1 - 0.7, 6.9, 'a')]
    out += [box(cx + 1.0, y0 - 1.6, 0, cx + 1.6, y0 - 1.1, 0.8, 'b'), box(cx + 0.6, y0 - 1.7, 0.8, cx + 2.0, y0 - 1.0, 1.2, '=')]
    out += [{'rod': [cx - 1.6, y0 - 1.3, 0, cx - 1.6, y0 - 1.3, 0.9], 'r': 0.55, 'c': 'c'}, ell(cx - 1.6, y0 - 1.3, 0.85, 0.42, 0.42, 0.08, '#')]
    return out


def pyramid(cx, cy, w, z, h, c='7', band='6'):
    # A four-sided pyramid roof of tiles, two tones in courses.
    x0, x1, y0, y1 = cx - w, cx + w, cy - w, cy + w
    planes = ((x0, 0, z, -h, 0, w), (x1, 0, z, h, 0, w), (0, y0, z, 0, -h, w), (0, y1, z, 0, h, w))
    out = []; n = 4
    for i in range(n):
        out.append(half({'box': [x0, y0, z + h * i / n, x1, y1, z + h * (i + 1) / n + 0.01], 'c': c if i % 2 == 0 else band}, *planes))
    return out


def watchtower(cx, cy):
    # Stage 3: a Roman timber watchtower: a stone footing, a tall shaft of dark timber framed by pale corner posts and
    # cross beams, a projecting lookout gallery with a stout railing, a whitewashed lookout room, a steep pyramid tiled
    # roof and a pennant in the owner's colour.
    w = 1.3
    out = [rbx(cx - 1.7, cy - 1.7, 0, cx + 1.7, cy + 1.7, 1.6, '$', 0.12), box(cx - 0.4, cy - 1.75, 0.1, cx + 0.4, cy - 1.75, 1.4, 'a')]
    out += [box(cx - w, cy - w, 1.6, cx + w, cy + w, 6.8, '2')]
    for dx in (-w, w):
        for dy in (-w, w): out.append(box(cx + dx - 0.3, cy + dy - 0.3, 1.6, cx + dx + 0.3, cy + dy + 0.3, 6.8, '~'))
    for z in (3.3, 5.0):
        out.append(box(cx - w - 0.15, cy - w - 0.15, z, cx + w + 0.15, cy + w + 0.15, z + 0.4, '~'))
    g = 2.2
    out += [box(cx - g, cy - g, 6.8, cx + g, cy + g, 7.3, '~')]
    for (x0, y0, x1, y1) in ((-g, -g, g, -g + 0.3), (g - 0.3, -g, g, g), (-g, g - 0.3, g, g), (-g, -g, -g + 0.3, g)):
        out.append(box(cx + x0, cy + y0, 7.3, cx + x1, cy + y1, 8.0, 'a'))
    out += [box(cx - 1.0, cy - 1.0, 7.3, cx + 1.0, cy + 1.0, 9.0, '2'), box(cx - 0.4, cy - 1.05, 7.9, cx + 0.4, cy - 1.05, 8.7, '~')]
    out += [box(cx + dx - 0.2, cy + dy - 0.2, 7.3, cx + dx + 0.2, cy + dy + 0.2, 9.0, '~') for dx in (-1.0, 1.0) for dy in (-1.0, 1.0)]
    out += pyramid(cx, cy, 1.8, 9.0, 2.6)
    out += [rod((cx, cy, 11.4), (cx, cy, 13.2), 0.12, 'a'), box(cx + 0.1, cy - 0.05, 12.4, cx + 1.1, cy + 0.05, 13.1, 'g')]
    return out


def camp_multi(stage):
    s = []
    s += place(camp_core(), 1.7, (0, -15.5))
    for at in ((-9.6, -12.5), (9.8, -12.0)): s += place(cypress(0, 0, 6), 1.1, at)
    if stage >= 1: s += place(barracks(0, -1.5), 1.4, (-7.6, -1.5))
    if stage >= 2: s += place(smithy(0, -1.6), 1.4, (7.8, 0.6))
    if stage >= 3: s += place(watchtower(0, 0), 1.35, (-0.6, 14.0))
    return s, []


# ---------------- The rest of the Mediterranean districts (strategic-map style) ----------------
# Every building is drawn in its own frame, centred on the origin and facing the viewer (-y), then stood on its spot by
# place(). Spots: S0 the front, S1 the west, S2 the east, S3 the back.
S0, S1, S2, S3 = (0, -17), (-7.8, -1.5), (7.8, 1.2), (-0.6, 14)


def temple(w=2.8, d=5.4, n=4, h=4.2, roof='7'):
    # A temple on a stepped base: a row of white columns before a shaded porch, a pediment, a tiled roof running back.
    x0, x1, y0, y1 = -w, w, -d / 2, d / 2
    out = [box(x0 - 0.9, y0 - 1.4, 0, x1 + 0.9, y1 + 0.6, 0.5, '3'), box(x0 - 0.45, y0 - 0.9, 0.5, x1 + 0.45, y1 + 0.3, 1.0, '3')]
    out += [box(x0 + 0.3, y0 + 1.2, 1.0, x1 - 0.3, y1, h + 1.0, '$'), box(x0 + 0.3, y0 + 0.4, 1.0, x1 - 0.3, y0 + 1.2, h + 1.0, 'a'), box(-0.7, y0 + 0.35, 1.0, 0.7, y0 + 0.35, h * 0.7 + 1.0, '=')]
    out += [rod((x0 + 0.3 + i * (x1 - x0 - 0.6) / (n - 1), y0 - 0.2, 1.0), (x0 + 0.3 + i * (x1 - x0 - 0.6) / (n - 1), y0 - 0.2, h + 1.0), 0.4, '4') for i in range(n)]
    out += [box(x0 - 0.3, y0 - 0.7, h + 1.0, x1 + 0.3, y1 + 0.3, h + 1.6, '4')]
    out += pediment(x0 - 0.3, x1 + 0.3, y0 - 0.25, h + 1.6, 1.7, '4', '$') + roof_y(x0 - 0.3, x1 + 0.3, y0 - 0.2, y1 + 0.3, h + 1.6, 1.7, roof, over=0.15)
    out += [ell(x0 - 0.2, y0 - 0.5, h + 1.9, 0.28, 0.28, 0.35, '?'), ell(x1 + 0.2, y0 - 0.5, h + 1.9, 0.28, 0.28, 0.35, '?'), ell(0, y0 - 0.5, h + 3.5, 0.3, 0.3, 0.4, '?')]
    return out


def hall(w=3.4, d=3.2, h=3.2, wall='2', roof='7', cols=0, door=True):
    # A simple whitewashed hall under a tiled roof, ridge along x, with an optional colonnade along the front.
    out = [rbx(-w, 0, 0, w, d, h, wall, 0.12), box(-w - 0.1, -0.1, 0, w + 0.1, d + 0.1, 0.4, '3')]
    if door: out.append(box(-0.6, -0.06, 0.4, 0.6, -0.06, 2.2, 'a'))
    if cols:
        out += [rod((-w + 0.3 + i * (2 * w - 0.6) / (cols - 1), -1.0, 0.4), (-w + 0.3 + i * (2 * w - 0.6) / (cols - 1), -1.0, h), 0.3, '4') for i in range(cols)]
        out += [box(-w - 0.2, -1.4, 0, w + 0.2, 0, 0.4, '3'), box(-w - 0.2, -1.4, h, w + 0.2, 0.1, h + 0.4, '4')]
    out += roof_x(-w, w, -1.4 if cols else 0, d, h + (0.4 if cols else 0), 1.5, roof)
    return out


def banner_pole(x, y, h, c='g'):
    # A tall pole with a long hanging banner (no crossbar).
    return [rod((x, y, 0), (x, y, h), 0.12, 'b'), ell(x, y, h + 0.15, 0.16, 0.16, 0.16, '?'), box(x + 0.12, y - 0.05, h - 2.6, x + 0.9, y + 0.05, h - 0.2, c)]


def boat(x, y, L=4.0, sail='1', c='b'):
    # A small boat side on (along x): a hull with a raised stern, a mast and a square sail.
    out = [half({'box': [x - L / 2, y - 0.8, 0.3, x + L / 2, y + 0.8, 1.2], 'c': c}, (x - L / 2, 0, 0.3, -0.9, 0, 0.6), (x + L / 2, 0, 0.3, 0.9, 0, 0.6))]
    out += [box(x - L / 2 + 0.3, y - 0.6, 1.1, x + L / 2 - 0.3, y + 0.6, 1.2, 'a'), rod((x + L / 2 - 0.4, y, 1.0), (x + L / 2 + 0.3, y, 2.0), 0.18, c)]
    out += [rod((x, y, 1.1), (x, y, 4.6), 0.1, 'a'), box(x - 1.1, y - 0.05, 2.2, x + 1.1, y + 0.05, 4.2, sail), rod((x - 1.2, y, 4.2), (x + 1.2, y, 4.2), 0.08, 'a')]
    return out


def water(rx, ry, cx=0, cy=0):
    # A patch of water (for jetties and inner harbours): flat blue with a lighter fleck or two.
    return [{'frustum': [cx, cy, 0, 0.25, rx, ry, rx, ry], 'c': 'r'}, ell(cx - rx * 0.3, cy - ry * 0.2, 0.28, rx * 0.15, 0.1, 0.03, 'v'), ell(cx + rx * 0.25, cy + ry * 0.3, 0.28, rx * 0.12, 0.1, 0.03, 'v')]


# Campus
def campus_school():
    out = []
    for i in range(7):
        a = math.radians(20 + i * 23.3); out.append(rbx(3.0 * math.cos(a) - 0.6, 1.0 + 2.2 * math.sin(a) - 0.4, 0, 3.0 * math.cos(a) + 0.6, 1.0 + 2.2 * math.sin(a) + 0.4, 0.8, '3', 0.15))
    out += [box(-0.9, -1.2, 0, 0.9, 0.6, 1.2, '3')] + armillary(0, -0.3, 3.0, 1.5)
    out += [{'frustum': [x, -1.6, 0, 1.0, 0.45, 0.45, 0.45, 0.45], 'c': 'c'} for x in (-2.4, 2.4)] + [ell(x + dx, -1.6, 1.15, 0.12, 0.12, 0.3, '1') for x in (-2.4, 2.4) for dx in (-0.15, 0.15)]
    out += banner_pole(-3.6, 1.6, 5.0, 'r') + banner_pole(3.4, 1.8, 5.0, 'r')
    return out


def library():
    out = hall(3.4, 3.2, 3.4, cols=5)
    out += [box(x, -1.05, 1.6, x + 0.5, -1.05, 3.0, 'r') for x in (-2.4, -0.25, 1.9)]
    return out


def observatory():
    out = [{'frustum': [0, 0, 0, 6.5, 1.8, 1.8, 1.6, 1.6], 'c': '2'}, box(-0.4, -1.85, 0.2, 0.4, -1.85, 1.8, 'a'), box(-0.3, -1.75, 3.6, 0.3, -1.75, 4.6, 'a')]
    out += [{'frustum': [0, 0, 6.5, 6.9, 2.0, 2.0, 2.0, 2.0], 'c': '4'}, {'ell': [0, 0, 6.9, 1.8, 1.8, 1.8], 'c': '#', 'clip': {'z': [6.9, 9]}}]
    out += [{'cut': {'box': [-0.3, -2, 7.2, 0.3, 0.2, 9], 'c': '#'}}, rod((0, -0.4, 7.6), (0, -2.6, 9.4), 0.3, '?'), box(-0.5, -1.9, 6.9, 0.5, -1.9, 7.4, 'r')]
    return out


def campus(stage):
    s = place(campus_school(), 1.6, S0)
    if stage >= 1: s += place(library(), 1.3, S1)
    if stage >= 2: s += place(stoa(0, -1.5), 1.2, S2)
    if stage >= 3: s += place(observatory(), 1.35, S3)
    for at in ((-9.6, -13), (9.6, -12.5)): s += place(cypress(0, 0, 6), 1.1, at)
    return s


# Holy Site
def grove():
    out = [box(-1.0, -0.6, 0, 1.0, 0.6, 1.2, '3'), box(-1.2, -0.8, 1.2, 1.2, 0.8, 1.45, '4')]
    out += [ell(0, 0, 1.75, 0.5, 0.4, 0.35, 'r'), ell(0, 0, 2.2, 0.3, 0.25, 0.4, 't'), ell(0.1, 0, 2.6, 0.12, 0.12, 0.25, 'v')]
    out += [rod((x, 1.6, 0), (x, 1.6, 3.4), 0.3, '4') for x in (-2.0, 2.0)] + [box(-2.4, 1.3, 3.4, 2.4, 1.9, 3.8, '4')]
    out += cypress(-3.4, 0.4, 7) + cypress(3.4, 0.6, 7) + cypress(0, 3.4, 8)
    return out


def shrine():
    r = 1.8
    out = [{'frustum': [0, 0, 0, 0.6, r + 0.9, r + 0.9, r + 0.9, r + 0.9], 'c': '3'}, {'frustum': [0, 0, 0.6, 3.8, r - 0.5, r - 0.5, r - 0.5, r - 0.5], 'c': '$'}]
    for i in range(10):
        a = math.radians(i * 36)
        if math.sin(a) > 0.6: continue
        out.append(rod((r * math.cos(a), r * math.sin(a), 0.6), (r * math.cos(a), r * math.sin(a), 3.8), 0.24, '4'))
    out += [{'frustum': [0, 0, 3.8, 4.2, r + 0.3, r + 0.3, r + 0.3, r + 0.3], 'c': '4'}, {'frustum': [0, 0, 4.2, 6.2, r + 0.5, r + 0.5, 0.15, 0.15], 'c': '7'}, ell(0, 0, 6.4, 0.3, 0.3, 0.35, '?')]
    out += [box(-0.5, -r + 0.45, 0.6, 0.5, -r + 0.45, 2.6, '=')]
    return out


def holy_site(stage):
    s = place(grove(), 1.4, S0)
    if stage >= 1: s += place(shrine(), 1.4, S1 if stage < 2 else (-8.2, 0))
    if stage >= 2: s += place(temple(3.4, 6.0, 6, 4.4), 1.25, (3.2, 9))
    return s


# Harbour (a water piece: no floor, the sea shows round it)
def jetty():
    out = [box(-4.2, 0.6, 0.5, 2.8, 1.8, 0.9, 'c')] + [rod((x, y, 0), (x, y, 0.9), 0.18, 'a') for x in (-3.8, -1.6, 0.6, 2.6) for y in (0.7, 1.7)]
    out += boat(0.6, -1.4) + [crate(-3.6, 0.9, 0.9, 0.7), jar(-1.8, 1.2, 1.2)][0] + jar(-1.8, 1.2, 1.2)
    out += [rod((2.6, 1.2, 0.9), (2.6, 1.2, 3.6), 0.1, 'b'), box(2.7, 1.15, 2.6, 3.7, 1.25, 3.5, 'g')]
    return out


def lighthouse():
    out = [rbx(-2.0, -2.0, 0, 2.0, 2.0, 1.4, '$', 0.2), {'frustum': [0, 0, 1.4, 7.0, 1.4, 1.4, 1.1, 1.1], 'c': '2'}, box(-0.3, -1.42, 2.2, 0.3, -1.42, 3.0, 'a'), box(-0.3, -1.3, 4.5, 0.3, -1.3, 5.2, 'a')]
    out += [{'frustum': [0, 0, 7.0, 7.4, 1.6, 1.6, 1.6, 1.6], 'c': '3'}, {'frustum': [0, 0, 7.4, 8.6, 0.9, 0.9, 0.9, 0.9], 'c': '4'}, ell(0, 0, 8.0, 0.7, 0.7, 0.55, 't'), ell(0, 0, 8.1, 0.4, 0.4, 0.4, 'v')]
    out += [{'frustum': [0, 0, 8.6, 9.6, 1.1, 1.1, 0.1, 0.1], 'c': '7'}]
    return out


def shipyard():
    out = [box(-3.4, -1.4, 0, 3.4, 1.6, 0.5, 'c')] + [rod((x, -1.6, 0.4), (x, 1.8, 0.4), 0.18, 'a') for x in (-2.8, -1.4, 0, 1.4, 2.8)]
    hull = boat(0, 0.1, 5.6, '1', 'c'); out += [sh for sh in hull if not (('box' in sh and sh['box'][5] > 2) or ('rod' in sh and sh['rod'][5] > 3))]
    out += [rod((x, -1.4, 0.5), (x - 0.4, -0.8, 1.6), 0.12, 'b') for x in (-2, 0, 2)] + [rod((x, 1.6, 0.5), (x - 0.4, 1.0, 1.6), 0.12, 'b') for x in (-2, 0, 2)]
    out += [box(-5.0, 2.4, 0, -3.6, 3.4, 0.9, 'b'), box(-5.0, 2.4, 0.9, -3.8, 3.2, 1.6, 'c')] + [rod((3.6, 2.8, 0.2 + i * 0.35), (5.6, 2.8, 0.2 + i * 0.35), 0.17, 'b') for i in range(3)]
    return out


def harbour(stage):
    s = place(jetty(), 2.0, (0, -13))
    if stage >= 1: s += place(lighthouse(), 1.6, (-6.6, 5))
    if stage >= 2: s += place(shipyard(), 1.5, (4.6, 9))
    return s


# Theatre Square
def stage_platform():
    out = [box(-3.2, -0.6, 0, 3.2, 1.8, 1.2, 'c'), box(-3.4, -0.8, 1.2, 3.4, 2.0, 1.4, 'b'), box(-3.2, 1.8, 1.4, 3.2, 2.2, 4.6, '2')]
    out += [box(-2.8, 1.75, 1.4, -1.4, 1.75, 4.2, 'g'), box(1.4, 1.75, 1.4, 2.8, 1.75, 4.2, 'g'), box(-1.0, 1.75, 1.4, 1.0, 1.75, 3.4, 'a')]
    out += [ell(-0.6, 1.7, 3.9, 0.35, 0.1, 0.42, '?'), ell(0.6, 1.7, 3.9, 0.35, 0.1, 0.42, '1')]
    out += roof_x(-3.4, 3.4, 1.6, 2.4, 4.6, 0.8)
    out += [box(-2.8 + i * 1.6, -3.4, 0, -1.8 + i * 1.6, -2.8, 0.6, 'c') for i in range(4)]
    return out


def theatre():
    R, H = 6.0, 3.6
    out = [{'frustum': [0, 0, 0, H, R, R, R, R], 'c': '$', 'clip': {'y': [-0.6, R]}}]
    for k, (r, z) in enumerate(((5.2, 3.0), (4.4, 2.4), (3.6, 1.8), (2.8, 1.2))):
        out.append({'cut': {'frustum': [0, 0, z, H + 1, r, r, r, r], 'c': '$', 'clip': {'y': [-0.6, R]}}})
    out += [{'cut': {'frustum': [0, 0, 0.3, H + 1, 2.2, 2.2, 2.2, 2.2], 'c': '3'}}, {'frustum': [0, 0, 0, 0.3, 2.2, 2.2, 2.2, 2.2], 'c': '%'}]
    for k, (r, z) in enumerate(((5.2, 3.0), (4.4, 2.4), (3.6, 1.8), (2.8, 1.2))):
        out.append({'frustum': [0, 0, z - 0.12, z, r + 0.02, r + 0.02, r + 0.02, r + 0.02], 'c': '4', 'clip': {'y': [-0.6, R]}})
    out += [box(-4.2, -2.8, 0, 4.2, -1.6, 3.2, '2'), box(-4.4, -3.0, 3.2, 4.4, -1.4, 3.6, '4')] + [box(x - 0.4, -2.85, 0.3, x + 0.4, -2.85, 2.0, 'a') for x in (-2.4, 0, 2.4)]
    out += [rod((x, -3.2, 0), (x, -3.2, 3.2), 0.22, '4') for x in (-3.6, -1.2, 1.2, 3.6)]
    return out


def theatre_square(stage):
    s = place(stage_platform(), 1.5, (0, -14))
    if stage >= 1: s += place(theatre(), 1.25, (-1, 10))
    for at in ((-9.6, -12), (9.8, -11), (-9, 3)): s += place(cypress(0, 0, 6), 1.1, at)
    return s


# Entertainment Complex
def games_field():
    out = []
    for i in range(36):
        a = math.radians(i * 10); x, y = 4.6 * math.cos(a), 2.6 * math.sin(a)
        out.append(box(x - 0.45, y - 0.45, 0, x + 0.45, y + 0.45, 0.12, '$'))
    out += [{'frustum': [x, 0, 0, 1.6, 0.35, 0.35, 0.1, 0.1], 'c': '4'} for x in (-3.0, 3.0)] + [box(-3.0, -0.1, 0, 3.0, 0.1, 0.4, '3')]
    out += [{'frustum': [0, 3.8, 0, 0.15, 1.2, 1.0, 1.2, 1.0], 'c': '%'}] + [rod((x, 4.0, 0), (x, 4.0, 2.4), 0.12, 'b') for x in (-1.6, 1.6)] + [box(-1.6, 3.95, 1.9, 1.6, 4.05, 2.4, 'g')]
    out += [box(-5.6, -4.4 + i * 0.6, i * 0.45, -3.0, -3.8 + i * 0.6, 0.45 + i * 0.45, 'c') for i in range(3)]
    return out


def arena():
    rx, ry, H = 5.6, 4.2, 4.6
    out = [{'frustum': [0, 0, 0, H, rx, ry, rx, ry], 'c': '3'}, {'cut': {'frustum': [0, 0, 1.0, H + 1, rx - 1.2, ry - 1.2, rx - 1.2, ry - 1.2], 'c': '3'}}]
    out += [{'frustum': [0, 0, 0.6, 1.0, rx - 1.2, ry - 1.2, rx - 1.2, ry - 1.2], 'c': '%'}]
    for k in range(2):
        z0 = 0.6 + k * 2.0
        for i in range(14):
            a = math.radians(200 + i * 10.5)
            x, y = rx * 1.01 * math.cos(a), ry * 1.01 * math.sin(a)
            out.append(rbx(x - 0.28, y - 0.15, z0, x + 0.28, y + 0.15, z0 + 1.3, 'a', 0))
    out += [{'frustum': [0, 0, H, H + 0.35, rx + 0.15, ry + 0.15, rx + 0.15, ry + 0.15], 'c': '4', 'clip': {'y': [-ry - 1, 0.5]}}]
    out += banner_pole(-3.6, -2.6, H + 2.4) + banner_pole(3.4, -2.8, H + 2.4)
    return out


def entertainment(stage):
    s = place(games_field(), 2.0, (0, -12))
    if stage >= 1: s += place(arena(), 1.35, (0, 11))
    for at in ((-9.8, -10), (9.8, -9)): s += place(cypress(0, 0, 6), 1.1, at)
    return s


# Industrial Zone
def kilns():
    out = []
    for x in (-1.6, 1.6):
        out += [{'ell': [x, 0.4, 0, 1.4, 1.4, 2.4], 'c': '6', 'clip': {'z': [0, 2.4]}}, box(x - 0.4, -1.05, 0, x + 0.4, -0.85, 0.9, 'a'), ell(x, -0.9, 0.4, 0.3, 0.1, 0.25, 't'), box(x - 0.2, 0.2, 2.2, x + 0.2, 0.6, 2.7, '#')]
    out += [rod((-4.0 + (i % 3) * 0.1, -1.6 + i * 0.25, 0.25 + (i // 3) * 0.45), (-2.6 + (i % 3) * 0.1, -1.6 + i * 0.25, 0.25 + (i // 3) * 0.45), 0.22, 'c') for i in range(6)]
    out += jar(3.6, -1.4, 1.3) + jar(4.4, -1.0, 1.1) + jar(3.9, -0.4, 1.4)
    return out


def workshop():
    out = hall(3.2, 3.2, 3.0, wall='$') + [box(-2.6, -0.1, 0.4, -1.4, -0.1, 2.0, 'a'), box(-2.4, -0.15, 0.5, -1.6, -0.15, 1.1, 't')]
    out += [rbx(1.6, 1.6, 0, 2.6, 2.6, 6.2, '6', 0.1), box(1.5, 1.5, 6.2, 2.7, 2.7, 6.5, '#')]
    out += crate(-3.6, -1.6, 1.0, 0.8) + jar(2.6, -1.2, 1.4) + jar(3.3, -0.8, 1.2)
    return out


def watermill():
    out = [box(-4.6, -2.8, 0, 4.6, -1.4, 0.3, 'r')] + hall(2.6, 3.0, 3.6, wall='$')
    out += [{'rod': [3.0, -0.4, 2.0, 3.3, -0.4, 2.0], 'r': 2.0, 'c': 'b'}, {'cut': {'rod': [2.9, -0.4, 2.0, 3.4, -0.4, 2.0], 'r': 1.5, 'c': 'b'}}]
    out += [rod((3.15, -0.4 + 1.9 * math.cos(math.radians(a)), 2.0 + 1.9 * math.sin(math.radians(a))), (3.15, -0.4 - 1.9 * math.cos(math.radians(a)), 2.0 - 1.9 * math.sin(math.radians(a))), 0.12, 'c') for a in (0, 45, 90, 135)]
    out += [ell(3.15, -0.4, 2.0, 0.35, 0.35, 0.35, 'a'), box(3.3, -1.0, 2.0, 4.6, 0.2, 2.2, 'c')]
    return out


def industrial(stage):
    s = place(kilns(), 1.5, S0)
    if stage >= 1: s += place(workshop(), 1.3, S1)
    if stage >= 2: s += place(watermill(), 1.25, (4.8, 9))
    return s


# Government Plaza, Preserve, Aqueduct
def government(stage):
    out = [box(-5.0, -3.6, 0, 5.0, 4.0, 1.4, '3')] + [box(-2.4, -3.6 - i * 0.6, 0, 2.4, -3.0 - i * 0.6, 1.4 - (i + 1) * 0.35, '3') for i in range(3)]
    out += [mv(x, 0, -0.6) for x in [dict(sh) for sh in [{'box': [b[0], b[1], b[2] + 1.4, b[3], b[4], b[5] + 1.4], 'c': sh['c']} if 'box' in sh else sh for sh in []]]]
    hallp = hall(4.2, 4.6, 4.0, wall='2', cols=7)
    out += [lift(sh, 1.4) for sh in hallp]
    out += [rod((0, -6.6, 0), (0, -6.6, 3.8), 0.4, '4'), ell(0, -6.6, 4.3, 0.45, 0.45, 0.6, '?'), ell(0, -6.6, 5.0, 0.3, 0.3, 0.3, '?')]
    out += banner_pole(-4.6, -3.2, 7.2) + banner_pole(4.6, -3.2, 7.2)
    s = place(out, 1.3, (0, 0))
    for at in ((-9.8, -12), (9.8, -12), (-9.5, 10), (9.5, 10)): s += place(cypress(0, 0, 6), 1.1, at)
    return s


def lift(sh, dz):
    sh = json.loads(json.dumps(sh))
    for key in ('box', 'rbox', 'rod'):
        if key in sh: sh[key][2] += dz; sh[key][5] += dz
    if 'ell' in sh: sh['ell'][2] += dz
    if 'frustum' in sh: sh['frustum'][2] += dz; sh['frustum'][3] += dz
    if 'half' in sh: sh['half'] = [[a, b, c + dz, d, e, f] for a, b, c, d, e, f in sh['half']]
    if 'clip' in sh and 'z' in sh['clip']: sh['clip']['z'] = [v + dz for v in sh['clip']['z']]
    if 'cut' in sh: sh['cut'] = lift(sh['cut'], dz)
    return sh


def preserve(stage):
    out = [rbx(-2.6, -0.5, 0, -1.6, 0.5, 4.2, '3', 0.1), rbx(1.6, -0.5, 0, 2.6, 0.5, 4.2, '3', 0.1), box(-3.0, -0.7, 4.2, 3.0, 0.7, 5.0, '4')]
    out += [box(-2.0, -0.75, 4.4, 2.0, -0.75, 4.8, '?')]
    s = place(out, 1.4, (0, -12))
    for at, k, kind in (((-7, -8), 1.3, 'o'), ((7, -7), 1.3, 'o'), ((-9, 3), 1.1, 'c'), ((-4, 10), 1.3, 'o'), ((5, 7), 1.2, 'c'), ((9, 1), 1.3, 'o'), ((0, 17), 1.2, 'o'), ((-2, 3), 1.0, 'c')):
        s += place(olive(0, 0, 1.3) if kind == 'o' else cypress(0, 0, 7), k, at)
    s += place([rbx(-0.5, -0.5, 0, 0.5, 0.5, 1.2, '3', 0.1), rod((0, 0, 1.2), (0, 0, 3.0), 0.35, '4'), ell(0, 0, 3.3, 0.35, 0.35, 0.4, '4')], 1.3, (2, -1))
    return s


def aqueduct(stage):
    out = []
    for i in range(6):
        x = -9 + i * 3.4
        out.append(box(x - 0.6, -0.6, 0, x + 0.6, 0.6, 3.6, '$'))
    out += [box(-9.6, -0.7, 3.6, 8.4, 0.7, 5.4, '$'), {'cut': {'box': [-9.6, -0.2, 4.9, 8.4, 0.2, 5.6], 'c': '$'}}, box(-9.6, -0.2, 4.7, 8.4, 0.2, 4.95, 'r')]
    for i in range(5):
        x = -9 + i * 3.4 + 1.7
        out.append({'cut': {'rod': [x, -1, 2.4, x, 1, 2.4], 'r': 1.1, 'c': '$'}}); out.append({'cut': {'box': [x - 1.1, -1, 0, x + 1.1, 1, 2.4], 'c': '$'}})
    out += [{'frustum': [10.2, 0, 0, 4.6, 1.8, 1.8, 1.8, 1.8], 'c': '$'}, {'frustum': [10.2, 0, 4.6, 5.0, 2.0, 2.0, 2.0, 2.0], 'c': '4'}, {'frustum': [10.2, 0, 4.9, 5.05, 1.6, 1.6, 1.6, 1.6], 'c': 'r'}]
    return place(out, 1.22, (0, -2))


# Diplomatic Quarter
def guesthouse():
    out = hall(2.8, 3.0, 2.8)
    for i, c in enumerate(('g', 'r', 'l', '7')):
        out += [rod((-3.4 + i * 2.2, -2.2, 0), (-3.4 + i * 2.2, -2.2, 4.6), 0.1, 'b'), box(-3.3 + i * 2.2, -2.25, 3.5, -2.3 + i * 2.2, -2.15, 4.5, c)]
    return out


def consulate():
    out = [box(-3.6, -1.6, 0, 3.6, 4.0, 0.4, '3'), rbx(-3.4, 1.0, 0.4, 3.4, 4.0, 3.6, '2', 0.12)] + roof_x(-3.4, 3.4, 1.0, 4.0, 3.6, 1.4)
    out += [rbx(-3.4, -1.4, 0.4, -2.4, 1.0, 2.6, '2', 0.1), rbx(2.4, -1.4, 0.4, 3.4, 1.0, 2.6, '2', 0.1)]
    out += [rod((x, -1.2, 0.4), (x, -1.2, 2.4), 0.2, '4') for x in (-1.6, 0, 1.6)] + [box(-2.4, -1.5, 2.4, 2.4, -0.9, 2.7, '4'), ell(0, -0.2, 0.6, 0.6, 0.6, 0.3, 'r')]
    out += [box(-0.6, 0.95, 0.4, 0.6, 0.95, 2.2, '=')] + banner_pole(-4.2, -1.4, 5.6, 'r') + banner_pole(4.2, -1.4, 5.6, 'l')
    return out


def chancery():
    out = hall(3.2, 3.4, 3.8, cols=5) + [box(x, -1.05, 1.6, x + 0.5, -1.05, 3.4, 'g') for x in (-2.2, 1.7)]
    out += [box(-5.0, -4.6, 0, 5.0, -4.2, 1.0, '2'), box(-5.0, -4.6, 0, -4.6, -1.6, 1.0, '2'), box(4.6, -4.6, 0, 5.0, -1.6, 1.0, '2'), {'cut': {'box': [-0.8, -4.7, 0, 0.8, -4.1, 1.1], 'c': '2'}}]
    out += olive(-3.0, -3.0, 0.9) + olive(3.0, -3.0, 0.9)
    return out


def diplomatic(stage):
    s = place(guesthouse(), 1.4, S0)
    if stage >= 1: s += place(consulate(), 1.3, S1)
    if stage >= 2: s += place(chancery(), 1.2, (5.0, 9.5))
    for at in ((-9.6, -12.5), (9.6, -12)): s += place(cypress(0, 0, 6), 1.1, at)
    return s


# Unique districts
def bath(stage):
    out = [box(-5.0, -2.6, 0, 5.0, 3.4, 3.4, '2'), box(-5.2, -2.8, 3.4, 5.2, 3.6, 3.8, '4')]
    out += [{'ell': [x, 0.6, 3.8, r, r, r], 'c': '#', 'clip': {'z': [3.8, 3.8 + r]}} for x, r in ((-2.6, 1.8), (0.4, 2.2), (3.2, 1.6))]
    out += [box(x - 0.5, -2.65, 0.6, x + 0.5, -2.65, 2.6, 'a') for x in (-3.6, -1.2, 1.2, 3.6)] + [box(-0.8, -2.65, 0.3, 0.8, -2.65, 2.8, '=')]
    out += [ell(x, 0.6, 7.0 + dz, 0.6, 0.6, 0.5, '4') for x, dz in ((0.4, 0.4), (-2.6, -0.4), (3.2, -0.6))] + [ell(x + 0.4, 0.6, 7.8 + dz, 0.45, 0.45, 0.4, '4') for x, dz in ((0.4, 0.4), (-2.6, -0.4))]
    s = place(out, 1.25, (1.5, -6))
    arches = []
    for i in range(4):
        x = -4 + i * 2.6; arches.append(box(x - 0.5, -0.5, 0, x + 0.5, 0.5, 3.2, '$'))
    arches += [box(-4.5, -0.6, 3.2, 4.0, 0.6, 4.4, '$'), box(-4.5, -0.2, 4.2, 4.0, 0.2, 4.45, 'r')]
    for i in range(3):
        x = -4 + i * 2.6 + 1.3; arches.append({'cut': {'rod': [x, -1, 2.0, x, 1, 2.0], 'r': 0.8, 'c': '$'}}); arches.append({'cut': {'box': [x - 0.8, -1, 0, x + 0.8, 1, 2.0], 'c': '$'}})
    s += place(arches, 1.2, (-3.5, 12))
    return s


def cothon(stage):
    R = 6.0
    out = [{'frustum': [0, 0, 0, 0.9, R + 1.4, R + 1.4, R + 1.4, R + 1.4], 'c': '3'}, {'cut': {'frustum': [0, 0, 0.2, 2, R, R, R, R], 'c': '3'}}, {'cut': {'box': [-1.2, -R - 2, 0.2, 1.2, -R + 0.5, 2], 'c': '3'}}]
    out += [{'frustum': [0, 0, 0, 0.25, R, R, R, R], 'c': 'r'}, {'frustum': [0, 0, 0, 0.9, 2.0, 2.0, 2.0, 2.0], 'c': '3'}]
    out += [{'frustum': [0, 0, 0.9, 4.6, 1.2, 1.2, 1.0, 1.0], 'c': '2'}, {'frustum': [0, 0, 4.6, 6.2, 1.4, 1.4, 0.1, 0.1], 'c': '7'}, box(0.05, -0.05, 6.1, 1.0, 0.05, 6.8, 'g'), rod((0, 0, 6.0), (0, 0, 7.0), 0.08, 'b')]
    if stage >= 1:
        for i in range(10):
            a = math.radians(30 + i * 12); x, y = (R + 0.6) * math.cos(a), (R + 0.6) * math.sin(a)
            out.append(rbx(x - 0.55, y - 0.55, 0.9, x + 0.55, y + 0.55, 2.4, '2', 0.1)); out.append({'frustum': [x, y, 2.4, 3.1, 0.75, 0.75, 0.1, 0.1], 'c': '7'})
    if stage >= 2:
        for (x, y) in ((-3.2, -2.4), (3.4, -1.8)):
            out += [mv(sh, 0, 0) for sh in boat(x, y, 3.6, '1', 'c')]
    s = place(out, 1.25, (0, -2))
    return s


def acropolis(stage):
    rock = [{'ell': [0, 0, 0, 6.4, 4.8, 4.6], 'c': '%', 'clip': {'z': [0, 3.4]}}, {'ell': [0, 0.4, 0, 5.4, 4.0, 4.6], 'c': '$', 'clip': {'z': [3.0, 3.6]}}]
    rock += [rod((x, y, 0.6), (x + 0.6, y - 0.4, 2.4), 0.5, '#') for x, y in ((-4.0, -2.4), (2.6, -3.2), (4.8, -0.8))]
    wall = []
    for i in range(24):
        a = math.radians(i * 15); x, y = 4.9 * math.cos(a), 0.4 + 3.6 * math.sin(a)
        wall.append(box(x - 0.45, y - 0.45, 3.4, x + 0.45, y + 0.45, 4.4 + (0.35 if i % 2 else 0), '$'))
    tmp = [lift(sh, 3.6) for sh in temple(2.4, 4.6, 6, 3.4)]
    s = place(rock + wall + tmp, 1.15, (0, 4))
    if stage >= 1: s += place(theatre(), 0.85, (-6.5, -13))
    return s


def hippodrome(stage):
    L, W = 9.0, 3.2
    out = []
    for i in range(40):
        t = i / 39
        x = -L + t * 2 * L
        out += [box(x - 0.3, -W, 0, x + 0.3, -W + 1.0, 0.1, '%'), box(x - 0.3, W - 1.0, 0, x + 0.3, W, 0.1, '%')]
    for i in range(12):
        a = math.radians(-90 + i * 15); out.append(box(L + 2.2 * math.cos(a) - 0.4, 2.2 * math.sin(a) * 1.3 - 0.4, 0, L + 2.2 * math.cos(a) + 0.4, 2.2 * math.sin(a) * 1.3 + 0.4, 0.1, '%'))
    out += [box(-L + 1.6, -0.3, 0, L - 1.6, 0.3, 0.6, '3'), {'frustum': [0, 0, 0.6, 5.0, 0.45, 0.45, 0.2, 0.2], 'c': '4'}, {'frustum': [0, 0, 5.0, 5.6, 0.2, 0.2, 0.02, 0.02], 'c': '?'}]
    out += [rod((x, 0, 0.6), (x, 0, 2.6), 0.22, '4') for x in (-5.0, -2.6, 2.6, 5.0)] + [{'frustum': [x, 0, 0.6, 1.6, 0.3, 0.3, 0.05, 0.05], 'c': '?'} for x in (-L + 1.6, L - 1.6)]
    if stage >= 1:
        for side in (-1, 1):
            for k in range(3):
                y0 = side * (W + 0.2 + k * 0.7)
                out.append(box(-L, min(y0, y0 + side * 0.7), 0, L - 0.6, max(y0, y0 + side * 0.7), 0.8 + k * 0.8, '3'))
        out += [box(-L - 1.2, -W - 2.3, 0, -L, W + 2.3, 3.0, '2')] + [box(-L - 1.25, -W + 0.2 + i * 1.3, 0.3, -L - 1.25, -W + 1.0 + i * 1.3, 2.0, 'a') for i in range(5)]
        out += banner_pole(-L - 0.6, -W - 2.6, 5.6) + banner_pole(-L - 0.6, W + 2.6, 5.6)
    return place(out, 1.3, (0, -1))


DISTRICTS_MED = {
    # id: (stage count, builder, colours over MED, floors per stage: paved share or None for no floor)
    'campus': (4, campus, {'trim': '#3a62a8'}, (0, 0.35, 0.62, 1.1)),
    'holy_site': (3, holy_site, {'trim': '#e8a040'}, (0, 0.3, 0.9)),
    'harbour': (3, harbour, {'trim': '#3f78a8'}, (None, None, None)),
    'theatre': (2, theatre_square, {'trim': '#e8a040'}, (0.2, 0.8)),
    'entertainment_complex': (2, entertainment, {'trim': '#e8a040'}, (0, 0.6)),
    'industrial_zone': (3, industrial, {'trim': '#3f78a8'}, (0, 0.2, 0.5)),
    'government': (1, government, {'trim': '#e8a040'}, (1.1,)),
    'preserve': (1, preserve, {'trim': '#e8a040'}, (None,)),
    'aqueduct': (1, aqueduct, {'trim': '#3f78a8'}, (None,)),
    'diplomatic_quarter': (3, diplomatic, {'trim': '#3a62a8'}, (0, 0.4, 0.9)),
    'bath': (1, bath, {'trim': '#3f78a8'}, (0.7,)),
    'cothon': (3, cothon, {'trim': '#3f78a8'}, (None, None, None)),
    'acropolis': (2, acropolis, {'trim': '#e8a040'}, (None, None)),
    'hippodrome': (2, hippodrome, {'trim': '#e8a040'}, (None, 0.3)),
}
UNIQUE_IDS = {'bath', 'cothon', 'acropolis', 'hippodrome'}


def district_id(name, st):
    return f'world-district-{name}-{st}' if name in UNIQUE_IDS else f'world-district-mediterranean-{name}-{st}'


# ---------------- Resources on the tile (strategic-map style) ----------------
# One small object per resource, standing in the middle of the hex (the map places it beside units and districts).
# Drawn at the districts' detail (4 pixels per unit), so the map draws them at the same 1.241 / 4.
RES_K = 2.2   # resource objects are drawn small in their own frame, then grown to about 10 units across (fit 10 to 14 at map size)
RES_FRAME = {'scale': 4.0, 'frame': {'w': 110, 'h': 104, 'ox': 55, 'oy': 70}}
RES_BASE = {'skin': '#ece4d2', 'clothA': '#b0502e', 'clothB': '#a39b88', 'metal': '#d6a83e', 'leather': '#6a4a2c', 'accent': '#b03028', 'coat': '#4f7a34', 'trim': '#3f78a8'}


def quad(x, y, L=2.4, H=1.6, c='b', head=None, f=1, neck=0.6, leg=0.18):
    # A four-legged animal side on, facing east (f 1) or west (-1): body, legs, neck, head, tail.
    head = head or c
    out = [ell(x, y, H + 0.45, L / 2, 0.55, 0.55, c)] + [rod((x + dx, y + dy, 0), (x + dx, y + dy, H + 0.2), leg, c) for dx in (-L * 0.32, L * 0.32) for dy in (-0.25, 0.25)]
    hx = x + f * (L / 2 + 0.25)
    out += [rod((x + f * L * 0.38, y, H + 0.6), (hx, y, H + 0.6 + neck), 0.28, c), ell(hx + f * 0.35, y, H + 0.55 + neck, 0.45, 0.28, 0.3, head)]
    out += [rod((x - f * L / 2, y, H + 0.6), (x - f * (L / 2 + 0.35), y, H - 0.1), 0.08, c)]
    return out


def tuft(x, y, h, c, head=None, n=5, spread=0.5):
    out = []
    for i in range(n):
        a = i / n * 6.28; dx, dy = spread * math.cos(a), spread * math.sin(a) * 0.6
        out.append(rod((x, y, 0), (x + dx, y + dy, h), 0.07, c))
        if head: out.append(ell(x + dx, y + dy, h + 0.15, 0.12, 0.12, 0.28, head))
    return out


def bush(x, y, r, c, dots=None, dc=None):
    out = [ell(x, y, r * 0.8, r, r * 0.9, r * 0.8, c)]
    if dots:
        for i in range(dots):
            a = i * 2.4; out.append(ell(x + r * 0.75 * math.cos(a), y - r * 0.5 + 0.2 * math.sin(a), r * 0.8 + r * 0.45 * math.sin(a * 1.3), 0.16, 0.16, 0.16, dc))
    return out


def tree(x, y, h, crown, c='k', trunk='b', dots=None, dc=None):
    out = [rod((x, y, 0), (x, y, h), 0.22, trunk), ell(x, y, h + crown * 0.4, crown, crown * 0.9, crown * 0.75, c)]
    if dots:
        for i in range(dots):
            a = i * 2.39; out.append(ell(x + crown * 0.85 * math.cos(a), y - crown * 0.6, h + crown * (0.4 + 0.55 * math.sin(a * 1.7)), 0.2, 0.2, 0.2, dc))
    return out


def rocks(x, y, c, n=3, r=1.0):
    return [ell(x + dx, y + dy, r * k * 0.5, r * k, r * k * 0.85, r * k * 0.7, c) for (dx, dy, k) in ((0, 0, 1.0), (1.1, 0.4, 0.7), (-0.9, 0.5, 0.6))[:n]]


def fishes(x, y, n, c, L=1.0, z=0.15):
    out = []
    for i in range(n):
        fx, fy = x + 1.3 * math.cos(i * 2.1), y + 0.9 * math.sin(i * 2.1)
        out += [ell(fx, fy, z, L * 0.5, 0.2, 0.08, c), half({'box': [fx - L * 0.75, fy - 0.25, z - 0.05, fx - L * 0.45, fy + 0.25, z + 0.05], 'c': c}, (fx - L * 0.45, fy, 0, 0.3, -1, 0), (fx - L * 0.45, fy, 0, 0.3, 1, 0))]
    return out


def ripple(x, y, r): return [{'frustum': [x, y, 0, 0.08, r, r * 0.6, r, r * 0.6], 'c': 'v'}, {'cut': {'frustum': [x, y, 0, 0.1, r - 0.25, r * 0.6 - 0.2, r - 0.25, r * 0.6 - 0.2], 'c': 'v'}}]


def shell(x, y, c, r=0.45): return [{'ell': [x, y, 0.1, r, r * 0.8, r * 0.6], 'c': c, 'clip': {'z': [0, r]}}]


RES = {
    # id: (builder, colour overrides)
    'wheat': (lambda: sum([tuft(x, y, 1.9, '?', '@', 6, 0.35) for x, y in ((-1.4, 0), (0, 0.4), (1.4, -0.1), (-0.7, -0.8), (0.8, -0.9))], []), {}),
    'rice': (lambda: [{'frustum': [0, 0, 0, 0.1, 2.6, 1.8, 2.6, 1.8], 'c': 'r'}] + sum([tuft(x, y, 1.4, 'l', 'm', 6, 0.3) for x, y in ((-1.2, 0), (0, 0.5), (1.2, 0), (-0.5, -0.8), (0.7, -0.8))], []), {}),
    'cattle': (lambda: quad(-1.0, 0, c='b', head='~') + [rod((-2.2, 0, 2.7), (-2.6, 0.3, 3.0), 0.06, '4')] + quad(1.6, 1.0, 2.2, 1.5, c='1', head='~', f=-1), {}),
    'sheep': (lambda: sum([[ell(x, y, 0.95, 0.9, 0.6, 0.6, '3')] + [rod((x + dx, y, 0), (x + dx, y, 0.5), 0.1, '~') for dx in (-0.45, 0.45)] + [ell(x + 0.95 * f, y, 1.15, 0.3, 0.22, 0.25, '~')] for x, y, f in ((-1.4, 0, 1), (0.6, 0.6, -1), (1.4, -0.7, 1))], []) + rocks(-0.2, 1.6, '$', 1, 0.6), {}),
    'horses': (lambda: quad(-0.9, 0, 2.6, 1.9, '7', '7', neck=0.9) + [rod((-0.6 + 1.3, 0, 2.9), (-0.6 + 1.6, 0, 3.4), 0.12, '~')] + quad(1.6, 1.2, 2.4, 1.8, '~', '~', -1, 0.9), {'clothA': '#8a4a26'}),
    'camels': (lambda: quad(-0.6, 0, 2.6, 2.0, 'd', neck=1.1) + [ell(-0.6, 0, 3.0, 0.6, 0.45, 0.55, 'd')] + [ell(1.6, 1.2, 0.5, 1.2, 0.5, 0.5, 'd'), ell(1.0, 1.2, 1.1, 0.45, 0.35, 0.45, 'd'), rod((2.6, 1.2, 0.6), (3.0, 1.2, 1.3), 0.22, 'd'), ell(3.2, 1.2, 1.35, 0.35, 0.22, 0.22, 'd')], {'leather': '#a07a44'}),
    'deer': (lambda: quad(-0.8, 0, 2.0, 1.5, 'c', neck=0.8) + [rod((0.5, 0, 3.0), (0.4 + dx, 0, 3.9), 0.06, 'b') for dx in (-0.4, 0.3)] + quad(1.4, 1.0, 1.8, 1.4, 'c', f=-1, neck=0.5) + tree(-2.6, 1.2, 2.4, 1.2), {'leather': '#8a5a34'}),
    'stone': (lambda: rocks(0, 0, '3', 3, 1.3) + rocks(-1.6, -0.6, '$', 1, 0.7), {}),
    'copper': (lambda: rocks(0, 0, '%', 3, 1.4) + [ell(-0.4, -0.9, 0.8, 0.5, 0.15, 0.35, 'l'), ell(0.5, -0.95, 1.0, 0.35, 0.12, 0.3, '7'), ell(1.2, -0.3, 0.6, 0.3, 0.12, 0.2, 'l')], {'coat': '#3f9a7a'}),
    'bananas': (lambda: [rod((0, 0, 0), (0, 0, 2.4), 0.3, 'k')] + [rod((0, 0, 2.3), (1.6 * math.cos(a), 1.0 * math.sin(a), 2.2 + 0.6 * math.sin(a * 2)), 0.35, 'l') for a in (0, 1.3, 2.6, 3.9, 5.2)] + [ell(0.45, -0.3, 1.7, 0.35, 0.3, 0.55, '?')] + [rod((-1.6, 0.8, 0), (-1.6, 0.8, 1.4), 0.2, 'k'), ell(-1.6, 0.8, 1.6, 0.8, 0.5, 0.25, 'l')], {}),
    'dates': (lambda: sum([[rod((x, y, 0), (x + 0.2, y, h), 0.2, 'b')] + [rod((x + 0.2, y, h), (x + 0.2 + 1.3 * math.cos(a), y + 0.8 * math.sin(a), h - 0.6), 0.16, 'l') for a in (0, 1.05, 2.1, 3.15, 4.2, 5.25)] + [ell(x + 0.3, y - 0.2, h - 0.4, 0.3, 0.25, 0.4, '7')] for x, y, h in ((-0.9, 0, 3.6), (1.0, 0.6, 3.0))], []), {}),
    'bamboo': (lambda: sum([[rod((x, y, 0), (x + 0.15, y, h), 0.14, 'l')] + [ell(x + 0.1, y, z, 0.17, 0.17, 0.06, 'k') for z in (1.0, 2.0, 3.0) if z < h] + [ell(x + 0.35, y, h - 0.2, 0.4, 0.15, 0.12, 'm')] for x, y, h in ((-1.0, 0, 3.6), (-0.4, 0.5, 4.0), (0.2, -0.2, 3.4), (0.8, 0.4, 3.9), (1.3, -0.3, 3.0))], []), {}),
    'wine': (lambda: [rod((x, 0, 0), (x, 0, 1.8), 0.1, 'b') for x in (-1.8, 0, 1.8)] + [rod((-1.8, 0, 1.6), (1.8, 0, 1.6), 0.06, 'b')] + sum([[ell(x, 0, 1.6, 0.55, 0.45, 0.4, 'l'), ell(x + 0.2, -0.3, 1.1, 0.25, 0.2, 0.35, '6')] for x in (-1.3, -0.4, 0.5, 1.4)], []), {'clothA': '#5a2a6a'}),
    'silk': (lambda: tree(-0.6, 0, 1.8, 1.3, 'k') + [ell(-0.6 + 1.0 * math.cos(a), -0.9, 2.2 + 0.6 * math.sin(a), 0.2, 0.15, 0.3, '4') for a in (0.3, 1.4, 2.5, 4.0)] + tree(1.5, 0.8, 1.5, 1.0, 'k'), {}),
    'incense': (lambda: [rod((0, 0, 0), (0.3, 0, 1.2), 0.28, 'b'), rod((0.3, 0, 1.2), (-0.6, 0, 2.2), 0.18, 'b'), rod((0.3, 0, 1.2), (1.1, 0, 2.0), 0.18, 'b'), ell(-0.7, 0, 2.4, 0.8, 0.6, 0.4, 'k'), ell(1.2, 0, 2.2, 0.7, 0.5, 0.35, 'k')] + [rod((-1.8, 0.6, 0), (-1.6, 0.6, 1.0), 0.2, 'b'), ell(-1.6, 0.6, 1.2, 0.6, 0.45, 0.3, 'k')], {'coat': '#7a8a52'}),
    'olives': (lambda: tree(-0.8, 0, 1.4, 1.2, 'l', 'b', 6, '~') + tree(1.2, 0.8, 1.2, 1.0, 'l', 'b', 4, '~'), {'coat': '#8a9a72'}),
    'citrus': (lambda: tree(-0.8, 0, 1.3, 1.2, 'k', 'b', 7, '7') + tree(1.2, 0.8, 1.2, 1.0, 'k', 'b', 5, '?'), {'clothA': '#e07a20'}),
    'saffron': (lambda: sum([[rod((x, y, 0), (x, y, 0.6), 0.05, 'l'), ell(x, y, 0.75, 0.22, 0.22, 0.25, '7'), ell(x, y - 0.1, 0.9, 0.06, 0.06, 0.12, '?')] for x, y in [(-1.6 + i * 0.55, (i % 3) * 0.4 - 0.4) for i in range(7)]], []), {'clothA': '#8a5ac0', 'metal': '#d03020'}),
    'cherry': (lambda: tree(-0.8, 0, 1.5, 1.3, '7', 'b', 6, '9') + tree(1.3, 0.8, 1.3, 1.1, '8', 'b', 4, '9'), {'clothA': '#e89ab4'}),
    'honey': (lambda: [{'frustum': [0, 0, 0, 2.2, 0.9, 0.9, 0.75, 0.75], 'c': 'b'}, box(-0.25, -0.9, 0.7, 0.25, -0.9, 1.3, '~')] + [ell(0.6 * math.cos(a), -1.1 + 0.3 * math.sin(a), 1.4 + 0.5 * math.sin(a * 2), 0.1, 0.1, 0.1, '?') for a in range(6)] + [{'frustum': [1.8, 0.4, 0, 1.2, 0.7, 0.7, 0.3, 0.3], 'c': 'd'}], {}),
    'cheese': (lambda: quad(-1.3, 0.2, 2.0, 1.4, '1', '~') + [rbx(0.8, 0.0, 0, 2.6, 1.6, 1.4, '3', 0.15)] + roof_x(0.8, 2.6, 0.0, 1.6, 1.4, 0.7) + [{'frustum': [x, -0.8, 0, 0.45, 0.45, 0.45, 0.45, 0.45], 'c': '?'} for x in (1.0, 1.9)], {}),
    'marble': (lambda: [rbx(-1.4, -0.6, 0, 1.4, 1.0, 2.0, '4', 0.3), rbx(1.0, -0.2, 0, 2.2, 0.9, 1.2, '4', 0.25)] + [rod((-1.2, -0.62, 1.6), (0.2, -0.62, 0.6), 0.05, '$'), rod((0.4, -0.62, 1.8), (1.2, -0.62, 0.9), 0.05, '$')], {}),
    'salt': (lambda: [{'frustum': [0, 0, 0, 0.1, 2.4, 1.6, 2.4, 1.6], 'c': '4'}, {'frustum': [0.5, 0.3, 0.1, 1.4, 0.9, 0.7, 0.1, 0.1], 'c': '4'}, {'frustum': [-1.0, -0.4, 0.1, 0.8, 0.6, 0.5, 0.1, 0.1], 'c': '4'}], {}),
    'silver': (lambda: rocks(0, 0, '#', 3, 1.4) + [rod((-0.6, -0.95, 0.4), (0.3, -0.95, 1.3), 0.07, '^'), rod((0.6, -0.8, 0.5), (1.3, -0.6, 1.0), 0.07, '^')], {'metal': '#b8c0c8', 'clothB': '#5a5650'}),
    'gold_ore': (lambda: [{'frustum': [0, 0, 0, 0.1, 2.6, 1.0, 2.6, 1.0], 'c': 'r'}] + rocks(-1.6, 0.8, '%', 2, 0.6) + rocks(1.5, -0.6, '%', 2, 0.5) + [ell(x, y, 0.15, 0.15, 0.12, 0.1, '^') for x, y in ((-0.6, 0.1), (0.4, -0.2), (0.9, 0.3), (-0.1, -0.4))], {}),
    'jade': (lambda: rocks(0, 0, 'l', 3, 1.3) + [ell(0.3, -0.9, 0.9, 0.3, 0.1, 0.3, 'm')], {'coat': '#3f9a6a'}),
    'iron': (lambda: rocks(0, 0, '6', 3, 1.5) + [ell(-0.4, -1.0, 0.6, 0.6, 0.15, 0.3, '5')], {'clothA': '#8a3e22'}),
    'nitre': (lambda: [{'frustum': [0, 0, 0, 0.1, 2.4, 1.6, 2.4, 1.6], 'c': '3'}] + rocks(0.3, 0.3, '$', 2, 1.0) + [ell(-1.2, -0.4, 0.15, 0.5, 0.3, 0.12, '4')], {}),
    'dyes': (lambda: bush(-1.1, 0, 0.9, 'k', 6, 'r') + bush(0.6, 0.6, 0.9, 'k', 6, '7') + bush(0.8, -0.8, 0.7, 'k', 5, '?'), {'trim': '#3a62c8'}),
    'spices': (lambda: bush(-1.0, 0, 1.0, 'k', 8, '7') + [rod((1.2, 0.4, 0), (1.2, 0.4, 2.4), 0.1, 'b')] + [ell(1.2 + 0.3 * math.cos(z), 0.4, z * 0.8 + 0.4, 0.3, 0.3, 0.25, 'l') for z in (0.5, 1.3, 2.1, 2.7)], {'clothA': '#c02818'}),
    'tea': (lambda: bush(-1.1, 0, 0.9, 'j') + bush(0.6, 0.5, 0.9, 'j') + bush(0.4, -0.7, 0.75, 'j') + bush(1.8, -0.2, 0.6, 'j'), {}),
    'cotton': (lambda: sum([bush(x, y, 0.7, 'k', 5, '4') for x, y in ((-1.2, 0), (0.3, 0.5), (0.5, -0.8), (1.6, 0.1))], []), {}),
    'sugar': (lambda: sum([[rod((x, y, 0), (x + 0.2, y, h), 0.1, 'l'), ell(x + 0.4, y, h - 0.3, 0.45, 0.12, 0.1, 'm')] for x, y, h in [(-1.6 + i * 0.45, (i % 3) * 0.35 - 0.3, 2.8 + (i % 2) * 0.6) for i in range(8)]], []), {}),
    'truffles': (lambda: [rod((-1.0, 0.6, 0), (-1.0, 0.6, 2.2), 0.4, 'b'), ell(-1.0, 0.6, 3.0, 1.4, 1.2, 1.0, 'k')] + [rod((-1.0, 0.6, 0.2), (-1.0 + dx, 0.6 + dy, 0), 0.15, 'b') for dx, dy in ((0.9, -0.3), (-0.8, -0.4))] + quad(1.0, -0.2, 1.6, 0.8, '~', '~', -1, 0.1, 0.16) + [ell(0.0, -0.2, 0.2, 0.15, 0.15, 0.12, 'b')], {}),
    'papyrus': (lambda: [{'frustum': [0, 0, 0, 0.1, 2.2, 1.4, 2.2, 1.4], 'c': 'r'}] + sum([[rod((x, y, 0), (x, y, h), 0.06, 'l'), ell(x, y, h + 0.2, 0.35, 0.35, 0.2, 'm')] for x, y, h in [(-1.3 + i * 0.45, (i % 3) * 0.3 - 0.3, 2.4 + (i % 2) * 0.5) for i in range(7)]], []), {}),
    'furs': (lambda: [box(-1.8, 0.2, 0, -0.2, 0.4, 2.0, 'b'), box(-1.7, 0.15, 0.6, -0.3, 0.15, 1.7, 'c')] + quad(1.0, -0.3, 1.4, 0.7, 'r', 'r', -1, 0.3, 0.12) + [ell(2.0, -0.3, 1.0, 0.6, 0.25, 0.25, 'r')], {'trim': '#c8642a'}),
    'ivory': (lambda: quad(0, 0, 3.2, 2.0, '%', '%', 1, 0.2, 0.45) + [ell(1.9, 0, 3.0, 0.8, 0.7, 0.8, '%'), rod((2.5, 0, 2.6), (2.9, 0, 0.6), 0.22, '%'), rod((2.3, -0.3, 2.3), (2.9, -0.3, 1.6), 0.1, '4'), ell(1.5, -0.6, 3.0, 0.5, 0.1, 0.6, '%')], {'clothB': '#8a8a88'}),
    'fish': (lambda: fishes(0, 0, 5, '$') + ripple(0.4, 0.3, 1.4), {'clothB': '#2a4a5a'}),
    'crabs': (lambda: rocks(0, 0.4, '%', 2, 1.0) + sum([[ell(x, y, 0.3, 0.35, 0.25, 0.15, '7')] + [rod((x + dx, y, 0.3), (x + dx * 1.6, y - 0.3, 0.1), 0.05, '7') for dx in (-0.3, 0.3)] for x, y in ((-0.6, -0.8), (0.9, -0.6))], []), {}),
    'whales': (lambda: [{'ell': [0, 0, 0, 2.8, 1.0, 0.9], 'c': '#', 'clip': {'z': [0, 0.9]}}, {'ell': [2.9, 0, 0.3, 0.6, 0.5, 0.4], 'c': '#', 'clip': {'z': [0, 0.8]}}] + [rod((-0.8, 0, 0.8), (-0.9, 0, 1.6 + i * 0.3), 0.15 + i * 0.05, '4') for i in range(3)] + ripple(0, 0, 3.2), {'clothB': '#3a4a5a'}),
    'turtles': (lambda: sum([[{'ell': [x, y, 0.15, 0.75, 0.6, 0.4], 'c': 'l', 'clip': {'z': [0, 0.6]}}, ell(x + 0.85, y, 0.2, 0.25, 0.2, 0.15, 'k')] + [ell(x + dx, y + dy, 0.12, 0.3, 0.12, 0.05, 'k') for dx, dy in ((0.4, 0.6), (0.4, -0.6), (-0.5, 0.5), (-0.5, -0.5))] for x, y in ((-1.0, 0), (1.0, 0.8))], []), {'coat': '#5a8a4a'}),
    'seals': (lambda: rocks(0, 0.3, '%', 2, 1.3) + [ell(-0.6, -0.4, 1.0, 0.8, 0.35, 0.35, '$'), ell(-1.3, -0.4, 1.3, 0.3, 0.25, 0.25, '$'), ell(0.9, -0.6, 0.4, 0.7, 0.3, 0.3, '$'), ell(1.5, -0.6, 0.7, 0.28, 0.24, 0.24, '$')], {'clothB': '#7a7e80'}),
    'squid': (lambda: sum([[ell(x, y, 0.2, 0.6, 0.3, 0.1, '8')] + [rod((x - 0.5, y + dy, 0.15), (x - 1.4, y + dy * 2, 0.1), 0.05, '8') for dy in (-0.15, 0, 0.15)] for x, y in ((0.2, 0), (1.4, 0.9))], []) + ripple(0.6, 0.4, 2.0), {'clothA': '#d8a0a8'}),
    'salmon': (lambda: rocks(0, 0.8, '%', 2, 0.8) + [{'ell': [0.4, -0.4, 1.5, 0.7, 0.2, 0.28], 'c': '7'}, half({'box': [-0.6, -0.5, 1.2, -0.3, -0.3, 1.9], 'c': '7'}, (-0.3, 0, 1.55, 0.3, 0, -1), (-0.3, 0, 1.55, 0.3, 0, 1))] + fishes(-0.6, 0.2, 2, '7', 0.9) + ripple(0.3, -0.4, 1.2), {'clothA': '#d87a68'}),
    'mussels': (lambda: rocks(0, 0.3, '%', 3, 1.2) + [ell(-0.8 + i * 0.4, -0.7 + (i % 2) * 0.15, 0.2, 0.22, 0.12, 0.15, '~') for i in range(6)], {}),
    'pearls': (lambda: sum([[{'ell': [x, y, 0.1, 0.6, 0.5, 0.3], 'c': '$', 'clip': {'z': [0, 0.3]}}, {'ell': [x, y + 0.25, 0.35, 0.6, 0.15, 0.35], 'c': '$'}, ell(x, y - 0.05, 0.35, 0.2, 0.2, 0.2, '4')] for x, y in ((-0.8, 0), (0.9, 0.5))], []) + ripple(0, 0, 2.0), {}),
    'amber': (lambda: [ell(x, y, 0.1, 0.3, 0.25, 0.15, '%') for x, y in ((-1.5, 0.3), (-0.6, 0.7), (0.4, 0.8), (1.3, 0.4), (0.1, -0.6), (-1.0, -0.6))] + [ell(x, y, 0.25, 0.32, 0.28, 0.25, '?') for x, y in ((-0.4, -0.1), (0.8, -0.2), (-1.2, 0.0), (0.3, 0.3))], {'metal': '#d88a20'}),
    'murex': (lambda: rocks(0, 0.6, '%', 2, 0.8) + sum([[{'frustum': [x, y, 0, 0.6, 0.35, 0.35, 0.05, 0.05], 'c': '7'}] + [rod((x, y, 0.25), (x + 0.4 * math.cos(a), y + 0.3 * math.sin(a), 0.3), 0.05, '7') for a in (0, 2.1, 4.2)] for x, y in ((-0.7, -0.6), (0.5, -0.4), (1.3, -0.8))], []), {'clothA': '#8a3a8a'}),
    'coral': (lambda: sum([[rod((x, y, 0), (x + 0.4 * math.cos(a), y + 0.3 * math.sin(a), 1.4 + 0.3 * k), 0.12, c) for k, a in enumerate((0.3, 1.8, 3.4, 5.0))] for x, y, c in ((-0.9, 0, '7'), (0.6, 0.4, '9'), (1.2, -0.5, '7'))], []) + rocks(0, 0.2, '%', 1, 0.6), {'clothA': '#d84a5a'}),
    'sponges': (lambda: [ell(x, y, r * 0.6, r, r, r * 0.7, '?') for x, y, r in ((-0.8, 0, 0.6), (0.4, 0.4, 0.7), (1.2, -0.4, 0.45))] + [ell(x, y - r * 0.9, r * 0.6, r * 0.3, 0.05, r * 0.3, '+') for x, y, r in ((-0.8, 0, 0.6), (0.4, 0.4, 0.7))], {'metal': '#c8a040'}),
    'caviar': (lambda: [ell(0, 0, 0.2, 2.2, 0.35, 0.2, '$'), half({'box': [-2.9, -0.5, 0.1, -2.1, 0.5, 0.3], 'c': '$'}, (-2.1, 0, 0, 0.8, -1, 0), (-2.1, 0, 0, 0.8, 1, 0)), rod((2.2, 0, 0.2), (2.7, 0, 0.2), 0.12, '$')] + ripple(0, 0, 2.6), {'clothB': '#3a4a52'}),
}


# ---------------- Farms ----------------
FARM = {'coat': '#d2ac48', 'trim': '#6e8f3a', 'leather': '#6a4428', 'clothA': '#7fa23a', 'clothB': '#d4c48c',
        'accent': '#4a6a2a', 'skin': '#ece4d2', 'metal': '#8a8a84'}


def field(x0, y0, x1, y1, kind, along='x'):
    # A field with crop rows running one way (along x or y). kind: wheat (ripe gold), green (young crop),
    # plough (brown furrows), stubble (pale cut straw).
    base = {'wheat': 'k', 'green': '6', 'plough': 'a', 'stubble': '%'}[kind]
    row = {'wheat': 'n', 'green': '8', 'plough': 'c', 'stubble': '*'}[kind]
    h = {'wheat': 1.4, 'green': 0.9, 'plough': 0.6, 'stubble': 0.5}[kind]
    s = [box(x0, y0, 0, x1, y1, 0, base)]
    if along == 'x':
        y = y0 + 0.5
        while y <= y1 - 1: s.append(box(x0, y, 0.5, x1, y + 1, h, row)); y += 3
    else:
        x = x0 + 0.5
        while x <= x1 - 1: s.append(box(x, y0, 0.5, x + 1, y1, h, row)); x += 3
    if kind == 'wheat':
        for k in range(3):
            sx = x0 + (x1 - x0) * (0.25 + 0.25 * k); sy = (y0 + y1) / 2 + (1 if k % 2 else -1.5)
            s += [rod((sx, sy, 0), (sx, sy, 2.8), 0.9, 'n'), ell(sx, sy, 3.0, 0.6, 0.6, 0.6, 'm')]
    return s


def track_x(x0, x1, y): return [box(x0, y - 0.5, 0, x1, y + 0.5, 0, 'l')]
def track_y(x, y0, y1): return [box(x - 0.5, y0, 0, x + 0.5, y1, 0, 'l')]


def hedge_x(x0, x1, y):
    s = [box(x0, y, 0, x1, y, 1.0, 'f')]
    x = x0 + 1.5
    while x < x1: s.append(ell(x, y, 1.4, 0.8, 0.6, 0.7, 'g')); x += 3.5
    return s


def hedge_y(x, y0, y1):
    s = [box(x, y0, 0, x, y1, 1.0, 'f')]
    y = y0 + 1.5
    while y < y1: s.append(ell(x, y, 1.4, 0.6, 0.8, 0.7, 'g')); y += 3.5
    return s


def farm_fields_grassland():
    s = []
    s += field(-16, 1.5, -1.5, 16, 'wheat', 'x') + field(1.5, 1.5, 16, 16, 'green', 'y')
    s += field(-16, -16, -1.5, -1.5, 'plough', 'y') + field(1.5, -16, 16, -1.5, 'wheat', 'y')
    s += track_y(0, -16, 16) + track_x(-16, 16, 0)
    s += hedge_x(-16, 16, 16.5) + hedge_y(-16.5, -16, 16)
    s += [ell(3.5, -3.5, 1.8, 1.6, 1.6, 2.1, 'n'), ell(3.5, -3.5, 3.6, 0.9, 0.9, 0.8, 'm')]           # haystack at the crossing
    s += [rod((13, 13, 0), (13, 13, 2.5), 0.5, 'b'), ell(13, 13, 4.4, 2.3, 2.3, 2.0, 'g')]            # a field tree
    return s


def med_farmhouse():
    # A whitewashed farmhouse facing the viewer: tiled roof, dark door and windows, a barn, a yard wall, olives and a cypress.
    s = [box(-8, -5, 0, 8, 5, 0, '$')]
    s += [box(-8, -5, 1, -2, -5, 2, '%'), box(2, -5, 1, 8, -5, 2, '%'), box(-8, -5, 1, -8, 5, 2, '%'), box(8, -5, 1, 8, 5, 2, '%')]
    s += [box(-6, 0, 1, 2, 4, 6, '2'), box(-3, -0.1, 1, -1.6, -0.1, 3.6, 'a'), box(-5, -0.1, 3.5, -4, -0.1, 4.5, 'a'), box(0, -0.1, 3.5, 1, -0.1, 4.5, 'a')]
    s += gable_x(-6.5, 2.5, -0.6, 4.6, 6.2, '7', eave=0)
    s += [box(3, 1, 1, 7, 4, 4, '%'), box(4.4, 0.9, 1, 5.6, 0.9, 3, 'b')] + gable_x(2.6, 7.4, 0.6, 4.4, 4.2, '7', eave=0)
    s += [ell(4.5, -3, 1.6, 1.6, 1.6, 2.0, 'n')]
    s += olive(-10, 2, 1.0) + cypress(10, 3, 8)
    return s


def build(ids):
    for cul, cols, label in (('mediterranean', MED, 'Mediterranean'), ('northern', NORTH, 'Northern'), ('asian', ASIA, 'Asian')):
        if f'world-district-{cul}-campus-0' in ids:
            for st in (0, 1, 2, 3):
                s, sw = campus_hex(cul, st)
                model(f'world-district-{cul}-campus-{st}', f'Campus ({label}, stage {st})',
                      f'A {label} campus filling its hex: lawns and paths round a square with a great armillary sphere and blue banners; a library, a second hall and an observatory are added as it grows. The flag at the front is in the owner\'s colour.',
                      'scenery', s, {**cols, 'trim': '#3a62a8', 'coat': '#5e7e3c'}, [36, 80], sway=sw, team='accent', idle=flag_idle(), stretch=[1, 1, 1.35], yaw=0)
    if False:
        for st in (0, 1, 2, 3):
            s, sw = med_campus(st)
            model(f'world-district-mediterranean-campus-{st}', f'Campus (Mediterranean, stage {st})',
                  'A Mediterranean campus round a great armillary sphere, with a blue scholars\' awning as the campus sign: a library hall with a pediment, a school colonnade and an observatory tower with a telescope; the banner is in the owner\'s colour.',
                  'scenery', s, MED, [34, 30], sway=sw, team='accent', idle=flag_idle(), stretch=[1, 1, 1.35], yaw=0)
    for cul, fn, cols, label in ():
        if f'world-district-{cul}-campus-0' in ids:
            for st in (0, 1, 2, 3):
                s, sw = fn(st)
                model(f'world-district-{cul}-campus-{st}', f'Campus ({label}, stage {st})',
                      f'A {label} campus round a great armillary sphere, with a blue scholars\' awning as the campus sign: a scholars\' bench, then a library hall, a second college hall and an observatory; the banner is in the owner\'s colour.',
                      'scenery', s, cols, [34, 30], sway=sw, team='accent', idle=flag_idle(), stretch=[1, 1, 1.35], yaw=0)
    if 'world-district-mediterranean-commercial_hub-0' in ids:
        for st in (0, 1, 2, 3):
            s, sw = hub_multi(st)
            model(f'world-district-mediterranean-commercial_hub-{st}', f'Commercial Hub (Mediterranean, stage {st})',
                  'An open-air Mediterranean market: two rows of striped stalls facing across a lane, heaped with fruit, jars, sacks and dyed cloth, a mule cart at the way in, the big stall at the head in the owner\'s colour; a stoa of shops, a warehouse with a treadwheel crane and a round market hall are added as it grows.',
                  'scenery', s, {**MED, 'trim': '#d9a630', 'coat': '#4f7a34', 'clothB': '#a39b88', 'metal': '#d6a83e', 'leather': '#6a4a2c'}, [36, 80], sway=sw or None, team='accent', yaw=35, idle=flag_idle() if sw else STILL)
            OUT[f'world-district-mediterranean-commercial_hub-{st}'].update(json.loads(json.dumps(FIXED)))
            OUT[f'world-district-mediterranean-commercial_hub-{st}']['style'].update({'detail': HI, 'smooth': True, 'edges': 'ink', 'exact': True})
    if False:
        for st in (0, 1, 2, 3):
            s, sw = med_camp(st)
            model(f'world-district-mediterranean-encampment-{st}', f'Encampment (Mediterranean, stage {st})',
                  'A Mediterranean marching camp filling its hex: a ditch and palisade, rows of leather tents, a spear rack, training posts and the standard; a gatehouse, barrack blocks and stone towers with a headquarters are added as it grows. The standard and flags are in the owner\'s colour.',
                  'scenery', s, {**MED, 'trim': '#e8a040', 'coat': '#5e7e3c', 'clothB': '#a08a64', 'leather': '#7a5634'}, [36, 80], sway=sw, team='accent', idle=flag_idle(), stretch=[1, 1, 1.35], yaw=0)
    if 'world-district-mediterranean-encampment-0' in ids:
        for st in (0, 1, 2, 3):
            s, sw = camp_multi(st)
            model(f'world-district-mediterranean-encampment-{st}', f'Encampment (Mediterranean, stage {st})',
                  'A Mediterranean marching camp: an arc of sharpened stakes behind leather tents, a spear rack with shields and the owner\'s flag; a barrack block, a smithy with a tall chimney and a watchtower flying the owner\'s banner are added as it grows.',
                  'scenery', s, {**MED, 'trim': '#e8a040', 'coat': '#4f7a34', 'clothB': '#a39b88', 'metal': '#c9a04a', 'leather': '#6e4a2a'}, [36, 80], team='accent', yaw=35, idle=STILL)
            OUT[f'world-district-mediterranean-encampment-{st}'].update(json.loads(json.dumps(FIXED)))
            OUT[f'world-district-mediterranean-encampment-{st}']['style'].update({'detail': HI, 'smooth': True, 'edges': 'ink', 'exact': True})
    for name, (n, fn, cols, floors) in DISTRICTS_MED.items():
        if district_id(name, 0) in ids or 'all-med' in ids:
            for st in range(n):
                did = district_id(name, st)
                model(did, f'{name.replace("_", " ").title()} (Mediterranean, stage {st})', f'Mediterranean {name.replace("_", " ")}, stage {st}, in the strategic-map style: one chunky building per stage on its own spot.',
                      'scenery', fn(st), {**MED, 'coat': '#4f7a34', 'clothB': '#a39b88', 'metal': '#d6a83e', 'leather': '#6a4a2c', **cols}, [36, 80], team='accent', yaw=35, idle=STILL)
                OUT[did].update(json.loads(json.dumps(FIXED)))
                OUT[did]['style'].update({'detail': HI, 'smooth': True, 'edges': 'ink', 'exact': True})
                FLOOR_OUT[did] = floors[st]
    for rid, (fn, cols) in RES.items():
        if 'all-res' in ids or f'world-res-{rid}' in ids:
            model(f'world-res-{rid}', f'{rid.replace("_", " ").title()} (resource)', f'The {rid.replace("_", " ")} resource as a small object standing on the tile, in the strategic-map style.',
                  'scenery', [exact_box(scl(x, RES_K)) for x in fn()], {**RES_BASE, **cols}, [36, 80], yaw=35, idle=STILL)
            OUT[f'world-res-{rid}'].update(json.loads(json.dumps(RES_FRAME)))
            OUT[f'world-res-{rid}']['style'].update({'detail': HI, 'smooth': True, 'edges': 'ink', 'exact': True})
    if 'world-imp-farm-grassland' in ids:
        model('world-imp-farm-grassland', 'Farm (grassland)', 'Small fields of ripe wheat, young green crop and ploughed furrows, divided by hedges, with a haystack and a field tree.',
              'scenery', farm_fields_grassland(), FARM, [34, 26], yaw=15)
    if 'world-imp-farmhouse-mediterranean' in ids:
        model('world-imp-farmhouse-mediterranean', 'Farmhouse (Mediterranean)', 'A whitewashed farmhouse with a tiled roof and a small barn inside a low stone yard wall, with a haystack, a well, olives and a cypress.',
              'scenery', med_farmhouse(), MED, [18, 15], yaw=0)


def same_scale(models_dir=MODELS):
    # Growth stages of one district share the scale and frame of their fullest stage, so a district
    # grows in place instead of every stage being stretched to the same box. Run after the fit tool.
    groups = {}
    for f in os.listdir(models_dir):
        if f.startswith('world-district-') and f[:-5].rsplit('-', 1)[-1].isdigit():
            groups.setdefault(f[:-5].rsplit('-', 1)[0], []).append(f[:-5])
    for g, ids in groups.items():
        top = max(ids, key=lambda i: int(i.rsplit('-', 1)[1]))
        t = json.load(open(os.path.join(models_dir, top + '.json')))
        for i in ids:
            m = json.load(open(os.path.join(models_dir, i + '.json')))
            if m.get('scale') == t['scale'] and m.get('frame') == t['frame']: continue
            m['scale'] = t['scale']; m['frame'] = t['frame']
            json.dump(m, open(os.path.join(models_dir, i + '.json'), 'w'), indent=1)


if __name__ == '__main__' and sys.argv[1:2] == ['--same-scale']:
    same_scale(); sys.exit(0)

if __name__ == '__main__':
    want = sys.argv[1:] or ['world-district-mediterranean-campus-0', 'world-imp-farm-grassland', 'world-imp-farmhouse-mediterranean']
    build(want)
    for id, m in OUT.items():
        json.dump(m, open(os.path.join(MODELS, id + '.json'), 'w'), indent=1)
    json.dump(list(OUT), open('/tmp/map-art-ids.json', 'w'))
    json.dump(FLOOR_OUT, open('/tmp/map-art-floors.json', 'w'))
    print(' '.join(OUT))
