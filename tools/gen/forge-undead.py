#!/usr/bin/env python3
# Undead soldiers for the Sprite Forge (December 2026, Matthew: undead French for Over the Top: 1815,
# skeleton soldiers half rotted in tattered uniforms; they play exactly like the living, so only the
# art changes). Starts with one French line fusilier: forge/voxel/models/napoleonic-french-line-undead.json.
#
#   python3 tools/gen/forge-undead.py
#   node tools/gen/forge-voxel.mjs --only napoleonic-french-line-undead
#
# Reusable pieces, written into the line-infantry parts library:
#   head      skull                  a skull with dark sockets and a faint glint, a gap-toothed jaw,
#                                    scraps of dried skin and wisps of hair (fits any uniform)
#   <slot>    <living part>-undead   the living part rotted: rot_sleeves (one forearm bare bone, bony
#                                    hands, rags at the cuffs), rot_coat (rents with ribs behind them,
#                                    torn lapels, rags at the hem, old blood and grave dirt), rot_legs
#                                    (one shin rotted down to the bone), rot_pack (split, cracked straps)
#                                    and rot_shako (dented and sagging, on its own bone so it can roll
#                                    off in death). Each takes any living part with the same bones, so an
#                                    undead British line, gunner or rider is the same calls on their parts.
# The undead movement (undead_timelines) is the template's own animations with the same frames and
# lengths, given a head tilt, a lurch, stiff knees, a right arm that hangs instead of swinging, and a
# new death that collapses into a heap of bones and rags while the shako rolls away.
#
# Variants (later) swap parts and colours only; the timelines are shared. Original art, MIT.
import copy, json, math, os

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
PARTS = os.path.join(REPO, 'forge', 'voxel', 'parts', 'line-infantry.json')
TEMPLATE = os.path.join(REPO, 'forge', 'voxel', 'templates', 'line-infantry.json')
MODELS = os.path.join(REPO, 'forge', 'voxel', 'models')

BONE, BONE_D, BONE_L = '2', '1', '3'   # the skin role, coloured as old bone
FLESH, FLESH_L = 't', 'p'              # rotten flesh: the trim role, a putrid olive (also the grave mud)
FLESH_WET = 'v'
HAIR = 'a'
CAVITY = 'K'
GLINT = '*'                            # clothB's palest step: a faint cold glint
RAG = '6'                              # clothA one step darker: tattered coat cloth
MUD = 'r'                              # trim role: grave dirt and mud
BLOOD = 'e'                            # accent's darkest step: old blood


def E(cx, cy, cz, rx, ry, rz, c=None, clip=None):
    s = {'ell': [r3(cx), r3(cy), r3(cz), r3(rx), r3(ry), r3(rz)]}
    if c: s['c'] = c
    if clip: s['clip'] = clip
    return s


def R(x0, y0, z0, x1, y1, z1, r, c=None):
    s = {'rod': [r3(x0), r3(y0), r3(z0), r3(x1), r3(y1), r3(z1)], 'r': r3(r)}
    if c: s['c'] = c
    return s


def BX(x0, y0, z0, x1, y1, z1, c, r=0.3):
    return {'rbox': [r3(x0), r3(y0), r3(z0), r3(x1), r3(y1), r3(z1)], 'r': r, 'c': c}


def CUT(shape):
    return {'cut': shape}


def r3(v):
    return round(v, 3)


def side_y(y_right, side):
    """A y on the right (negative y) mirrored to the left when side is 'L' (the body is centred on y = 0.5)."""
    return y_right if side == 'R' else 1 - y_right


# ------------------------------------------------------------------ the skull

def skull(jaw=True, flesh=1.0, hair=True):
    """A skull for any uniform. flesh 0 is bare bone, 1 scraps of dried skin, 2 a fresher corpse."""
    s = [R(0.5, 0.5, 32.0, 0.6, 0.5, 34.6, 0.62, BONE)]
    s += [E(0.55, 0.5, z, 0.9, 0.9, 0.28, BONE_D) for z in (32.5, 33.4, 34.2)]
    s += [E(0.9, 0.5, 37.4, 2.75, 2.55, 2.75, BONE), E(2.4, 0.5, 37.0, 1.4, 2.2, 1.9, BONE_L),                       # the cranium
          E(2.55, 0.5, 35.4, 1.35, 1.65, 1.05, BONE),                     # upper jaw
          E(2.55, -1.15, 36.05, 0.75, 0.62, 0.52, BONE_L), E(2.55, 2.15, 36.05, 0.75, 0.62, 0.52, BONE_L),  # cheekbones
          E(2.1, -1.7, 37.5, 0.55, 0.32, 0.75, BONE_D), E(2.1, 2.7, 37.5, 0.55, 0.32, 0.75, BONE_D)]       # sunken temples
    s += [E(3.45, -0.55, 36.95, 0.42, 0.5, 0.46, CAVITY), E(3.45, 1.55, 36.95, 0.42, 0.5, 0.46, CAVITY),  # sockets
          E(3.68, -0.5, 36.9, 0.13, 0.15, 0.13, GLINT), E(3.68, 1.5, 36.9, 0.13, 0.15, 0.13, GLINT),
          R(3.35, -1.15, 37.65, 3.4, 2.15, 37.65, 0.28, BONE_L),           # brow ridge
          E(3.6, 0.5, 35.95, 0.2, 0.22, 0.34, CAVITY)]                   # nasal hole
    s += [R(3.2, -0.55, 34.95, 3.2, 1.55, 34.95, 0.2, CAVITY)]            # the mouth's dark line
    s += [E(3.42, y, 35.15, 0.2, 0.17, 0.28, BONE_L) for y in (-0.45, 0.0, 1.0, 1.45)]  # upper teeth, one gone
    if jaw:
        s += [BX(1.4, -1.25, 33.55, 3.15, 2.25, 34.35, BONE, 0.45), E(3.0, 0.5, 33.85, 0.62, 1.0, 0.48, BONE)]
        s += [E(3.35, y, 34.6, 0.19, 0.17, 0.26, BONE_L) for y in (-0.25, 0.25, 1.25)]  # lower teeth
    if flesh >= 1:
        s += [E(1.7, -1.85, 38.4, 1.1, 0.55, 0.95, FLESH), E(2.45, 2.55, 35.7, 0.55, 0.32, 0.75, FLESH),
              E(-0.6, 0.5, 38.9, 1.8, 2.0, 1.0, FLESH, {'x': [-9, 0.6]})]
    if flesh >= 2:
        s += [E(2.4, -1.4, 35.3, 0.8, 0.5, 0.7, FLESH_L), E(2.4, 2.4, 35.3, 0.8, 0.5, 0.7, FLESH_L), E(0.4, 0.5, 39.6, 2.2, 2.1, 0.7, FLESH)]
    if hair:
        s += [R(-0.8, -1.0, 38.4, -1.9, -1.5, 34.6, 0.22, HAIR), R(-0.6, 1.9, 38.6, -1.8, 2.6, 35.0, 0.2, HAIR),
              R(0.2, 2.5, 38.8, -0.1, 3.1, 35.8, 0.18, HAIR), R(-1.4, 0.4, 38.9, -2.4, 0.1, 35.4, 0.2, HAIR)]
    return [{'bone': 'head', 'shapes': s}]


# ------------------------------------------------------------------ rotting living parts

def bony_hand(side):
    """A bony hand on handR or handL: a small palm, long thin fingers, a thumb (the living hand's place)."""
    y = side_y(-5.9, side)
    d = -1 if side == 'R' else 1
    s = [E(0.8, y, 18.2, 0.42, 0.32, 0.55, BONE)]
    s += [R(1.05, y + d * f, 17.8, 1.55, y + d * f * 1.1, 16.6, 0.13, BONE) for f in (-0.3, -0.1, 0.1, 0.3)]
    s += [R(1.2, y - d * 0.45, 18.3, 1.75, y - d * 0.5, 17.6, 0.14, BONE)]
    return s


def rot_sleeves(src, bare='R'):
    """Bony hands on both arms; the `bare` forearm rotted to its two bones with a ragged sleeve at the elbow; rags at the other cuff."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        b = pc['bone']
        side = b[-1]
        if b.startswith('hand'):
            pc['shapes'] = bony_hand(side)
        elif b.startswith('fore') and side in bare:
            y0, y1 = side_y(-5.6, side), side_y(-5.852, side)
            pc['shapes'] = [R(0.3, y0, 24.2, 0.3, y0, 22.7, 1.0, '7'),     # the sleeve's torn end
                            R(0.4, y0 + 0.25, 23.6, 0.64, y1 + 0.25, 19.3, 0.32, BONE), R(0.25, y0 - 0.25, 23.6, 0.55, y1 - 0.25, 19.3, 0.24, BONE),
                            E(0.62, y1, 19.4, 0.45, 0.42, 0.35, BONE_L)]
            pc['shapes'] += [R(0.3 + dx, y0 + dy, 22.9, 0.35 + dx, y0 + dy * 1.2, 21.2 - k * 0.5, 0.22, RAG) for k, (dx, dy) in enumerate(((0.8, 0.4), (-0.7, -0.5), (0.2, 0.9)))]
        elif b.startswith('fore'):
            y1 = side_y(-5.852, side)
            pc['shapes'] += [R(0.64 + dx, y1 + dy, 19.6, 0.7 + dx, y1 + dy, 18.0 - k * 0.4, 0.2, RAG) for k, (dx, dy) in enumerate(((0.9, 0.3), (-0.8, -0.4), (0.1, 0.95)))]
            pc['shapes'] += [E(0.9, y1, 21.0, 0.6, 0.5, 0.6, BLOOD)]
        elif b.startswith('arm'):
            y = side_y(-5.3, side)
            pc['shapes'] += [CUT(E(1.15, y, 27.0, 0.55, 0.6, 0.9)), E(0.75, y, 27.0, 0.4, 0.45, 0.7, BONE_D)]  # a hole worn through at the elbow
    p['name'] = src['name'] + ' (undead)'
    p['text'] = 'Rotted: bony hands, the ' + {'R': 'right', 'L': 'left'}.get(bare, 'both') + ' forearm worn to its two bones with the sleeve torn off at the elbow, rags at the other cuff, old blood. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def rot_coat(src):
    """Rents with ribs behind them, torn lapels, rags at the hem and tails, old blood and grave dirt."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        s = pc['shapes']
        if pc['bone'] == 'chest':
            # A rent over the ribs (left breast) and a smaller one low on the right side.
            for (cx, cy, cz, rx, ry, rz) in ((3.4, 1.9, 25.4, 1.3, 1.25, 2.3), (2.6, -3.6, 22.6, 0.9, 0.9, 1.4)):
                s += [CUT(E(cx + 0.3, cy, cz, rx, ry, rz)), E(cx - 1.0, cy, cz, rx * 0.9, ry, rz * 0.95, CAVITY)]
            s += [R(2.55, 0.9, z, 2.95, 2.95, z - 0.35, 0.27, BONE) for z in (24.0, 25.2, 26.4)]
            s += [R(1.8, -4.1, 22.0, 2.3, -3.0, 21.8, 0.24, BONE), R(1.8, -4.1, 23.1, 2.3, -3.0, 22.9, 0.24, BONE)]
            s += [CUT(E(3.75, 2.7, 28.4, 0.55, 0.7, 0.8)), CUT(E(3.7, -1.9, 22.6, 0.5, 0.6, 0.7))]  # lapels torn
            s += [E(3.55, -1.0, 24.4, 0.35, 0.95, 1.5, BLOOD, {'x': [3.25, 9]}), E(3.4, -0.3, 21.4, 0.3, 0.7, 0.6, BLOOD, {'x': [3.1, 9]})]
            s += [E(0.1, 0.5, 19.6, 3.35, 4.75, 1.0, MUD, {'z': [18.6, 19.4], 'x': [1.8, 9]})]
            s += [R(x, y, 18.8, x + 0.1, y + 0.1, 18.8 - L, 0.26, RAG) for x, y, L in ((2.9, -2.2, 2.4), (3.1, -0.6, 1.6), (3.0, 1.6, 2.8), (2.5, 3.6, 1.8), (1.6, -3.6, 2.2))]
        if pc['bone'] == 'pelvis':
            s += [R(-3.2, y, 13.4, -3.25, y + 0.15, 13.4 - L, 0.26, RAG) for y, L in ((-1.6, 2.0), (-0.4, 2.8), (1.3, 1.6), (2.5, 2.4))]
            s += [CUT(E(-3.3, 2.2, 15.2, 0.5, 0.6, 0.8)), E(-3.1, -1.2, 16.4, 0.4, 0.8, 1.0, MUD, {'x': [-9, -3.1]})]
    p['name'] = src['name'] + ' (undead)'
    p['text'] = 'Rotted: rents with ribs showing through, lapels torn, rags at the hem and tails, old blood and grave dirt. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def rot_legs(src, bare='R'):
    """The `bare` shin rotted down to the bone where the gaiter has gone; mud on both feet."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        b = pc['bone']
        if not b.startswith('shin'):
            continue
        side = b[-1]
        y = side_y(-1.7, side)
        if side in bare:
            keep = [x for x in pc['shapes'] if ('rbox' in x and x['rbox'][2] <= 0.05) or ('ell' in x and x['ell'][2] < 1.0) or ('rod' in x and x['rod'][2] < 1.5 and x['rod'][5] < 1.5)]
            pc['shapes'] = keep + [
                R(0.8, y, 9.4, 0.75, y, 7.6, 1.05, 'a'),                    # what is left of the gaiter top
                R(0.9, y + 0.2, 7.8, 0.85, y + 0.2, 1.4, 0.48, BONE), R(0.6, y - 0.35, 7.8, 0.6, y - 0.3, 1.6, 0.3, BONE),
                E(0.9, y, 1.5, 0.6, 0.6, 0.45, BONE_L)]
            pc['shapes'] += [R(0.8 + dx, y + dy, 7.7, 0.85 + dx, y + dy, 6.0 - k * 0.6, 0.24, 'a') for k, (dx, dy) in enumerate(((0.9, 0.3), (-0.8, -0.4), (0.2, 0.95)))]
        pc['shapes'] += [E(1.0, y, 0.7, 1.9, 1.05, 0.75, MUD, {'z': [0, 1.5]})]
    for pc in p['pieces']:
        if pc['bone'].startswith('thigh'):
            side = pc['bone'][-1]
            pc['shapes'] += [E(1.3, side_y(-1.55, side), 11.0, 0.5, 0.7, 1.2, MUD, {'x': [1.1, 9]})]
    p['name'] = src['name'] + ' (undead)'
    p['text'] = 'Rotted: the ' + {'R': 'right', 'L': 'left'}.get(bare, 'both') + ' gaiter gone below the knee and the shin bare bone, grave mud on the feet and knees. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def dull_canteen(p):
    """The light blue canteen is drawn in a fixed colour (X) that no colour role fades; the dead carry it a dull grey."""
    for pc in p['pieces']:
        for x in pc['shapes']:
            if x.get('c') == 'X':
                x['c'] = '#'
    return p


def rot_pack(src):
    p = dull_canteen(copy.deepcopy(src))
    for pc in p['pieces']:
        if pc['bone'] == 'chest':
            pc['shapes'] += [CUT(R(-6.9, 0.1, 27.6, -6.9, 1.7, 22.6, 0.55)), R(-6.5, 0.15, 27.3, -6.5, 1.65, 22.9, 0.35, CAVITY),
                             E(-2.8, -2.1, 29.9, 0.3, 0.3, 0.3, 'a'), E(-2.95, 3.1, 29.6, 0.3, 0.3, 0.3, 'a'), E(-4.95, -0.2, 30.2, 0.8, 0.9, 1.0, MUD)]
    p['name'] = src['name'] + ' (undead)'
    p['text'] = 'Rotted: the knapsack split down the flap, the straps cracked, the greatcoat roll caked in mud. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def rot_shako(src):
    """Dented and sagging, on its own bone (`shako`, a child of the head) so the death can roll it away."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        pc['bone'] = 'shako'
        s = pc['shapes']
        s[:] = [x for x in s if x.get('c') != 'h']  # the pompom long gone
        s += [CUT(E(1.9, -1.4, 43.9, 1.9, 1.5, 1.35)), CUT(E(-1.3, 2.0, 43.7, 1.1, 1.0, 0.9)), E(1.5, -1.1, 42.6, 1.2, 1.0, 0.45, 'a', {'z': [42.2, 42.9]}),
              CUT(E(2.9, 2.9, 39.3, 0.4, 0.5, 0.3)), E(3.86, 0.5, 42.7, 0.12, 0.3, 0.3, BLOOD), R(-1.6, -1.4, 40.2, -2.2, -1.8, 38.0, 0.18, 'a')]
    p['name'] = src['name'] + ' (undead)'
    p['text'] = 'Rotted: dented and sagging, the pompom gone, the eagle plate tarnished green (the snow role), moth holes. Drawn on the `shako` bone, which an undead model adds under the head, so it can roll away when he falls. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


# ------------------------------------------------------------------ undead movement

LOOPS = {'idle', 'attention', 'march', 'march-port', 'walk', 'run', 'crawl'}
HANGING = {'march', 'march-port', 'walk', 'attention'}
DEATHS = {'death', 'death-back', 'death-kneel'}


def add(pose, bone, d):
    """Adds turns (and shifts) d to a bone's pose."""
    cur = list(pose.get(bone, [0, 0, 0]))
    while len(cur) < len(d):
        cur.append(0 if len(cur) < 6 else 1)
    for i, v in enumerate(d):
        cur[i] = r3(cur[i] * v) if i >= 6 else r3(cur[i] + v)   # turns and shifts add, scales multiply
    pose[bone] = cur


def scale(pose, bone, axis, k):
    if bone in pose:
        pose[bone] = list(pose[bone])
        pose[bone][axis] = r3(pose[bone][axis] * k)


def undead_timelines(template, timelines=None, hang=True):
    """The undead movement over a unit's own animations (the template's unless given): the same frames
    and lengths with a lolling head, a lurch, stiff knees and, if hang, a right arm that hangs on the march."""
    tl = copy.deepcopy(timelines or template['timelines'])
    for name, t in tl.items():
        if name in DEATHS:
            continue
        n = len(t['keys'])
        for k, key in enumerate(t['keys']):
            b = key.setdefault('bones', {})
            add(b, 'head', [10, -3, 5])             # the head lolls to one side, chin up so the skull shows
            add(b, 'shako', [6, -24, 0, -0.9, 0, 0.7])             # and the sagging shako sits askew
            if name in LOOPS:
                ph = 2 * math.pi * k / max(1, n)
                add(b, 'chest', [r3(4.5 * math.sin(ph)), 3, 0])     # a lurch from side to side, a stoop
                key['root'] = [r3(v) for v in (key.get('root', [0, 0, 0])[0], key.get('root', [0, 0, 0])[1] + 0.3 * math.sin(ph), key.get('root', [0, 0, 0])[2])]
                for leg in ('shinL', 'shinR'):
                    scale(b, leg, 1, 0.75)             # stiff knees
            if hang and name in HANGING:
                scale(b, 'armR', 1, 0.3)               # the right arm hardly swings
                add(b, 'armR', [-6, 4, 0])             # and hangs a little out and forward
                if 'foreR' in b:
                    b['foreR'] = [r3(v * 0.2) if i < 3 else v for i, v in enumerate(b['foreR'])]
    # The deaths: he folds at the knees and collapses into a heap of bones and rags; the shako rolls away.
    base = (timelines or template['timelines'])['death']
    for name in DEATHS:
        t = copy.deepcopy(base)
        t['name'] = 'Death (undead): the knees fold, he collapses into a heap of bones and rags and the shako rolls away'
        back = -1 if name == 'death-back' else 1
        heap = [
            ({}, [0, 0, 0], (0, 0, 0, 0, 0, 0)),
            ({'chest': [0, -6, 0], 'head': [10, -8, 8]}, [0, 0, 0], (0, 0, 0, 0, 0, 0)),
            ({'thighL': [0, -24, 0], 'thighR': [0, -26, 0], 'shinL': [0, 46, 0], 'shinR': [0, 44, 0], 'chest': [6, 12 * back, 0], 'head': [16, 16, 10],
              'armL': [12, -10, 0], 'armR': [-12, -10, 0]}, [0, 0, -2.6], (0, 4, 10, 0.4, 0, -0.4)),
            ({'thighL': [8, -44, 0, 0, 0, 0, 1, 1, 0.92], 'thighR': [-8, -46, 0, 0, 0, 0, 1, 1, 0.92], 'shinL': [0, 88, 0], 'shinR': [0, 86, 0], 'pelvis': [0, 8 * back, 0],
              'chest': [10, 24 * back, 0, 0, 0, 0, 1, 1, 0.86], 'head': [22, 26, 14, 0, 0, -0.6], 'armL': [26, -16, 0], 'armR': [-26, -16, 0]}, [0, 0, -6.2], (0, 22, 14, 1.4, 0.6, -2.2)),
            ({'thighL': [34, -40, 0, 0, 0, 0, 1, 1, 0.8], 'thighR': [-34, -42, 0, 0, 0, 0, 1, 1, 0.8], 'shinL': [0, 70, 0], 'shinR': [0, 72, 0], 'pelvis': [0, 18 * back, 0],
              'chest': [16, 44 * back, 0, 0, 0, 0, 1, 1, 0.7], 'head': [34, 30, 18, 0.8, 0, -1.8], 'armL': [52, -30, 0, 0, 1.0, -1.0], 'armR': [-52, -30, 0, 0, -1.0, -1.0]}, [-0.8 * back, 0, -10.0], (0, 55, 30, 3.4, 1.6, -6.4)),
            ({'thighL': [40, -30, 0, 0, 0.6, 0, 1, 1, 0.82], 'thighR': [-40, -32, 0, 0, -0.6, 0, 1, 1, 0.82], 'shinL': [0, 58, 0], 'shinR': [0, 62, 0], 'pelvis': [0, 40 * back, 0],
              'chest': [18, 50 * back, 0, 0, 0, 0, 1, 1, 0.66], 'head': [44, 26, 26, 1.4, 0.4, -2.6], 'armL': [70, -70, 0, 0, 1.6, -1.2], 'armR': [-70, -70, 0, 0, -1.6, -1.2]}, [-1.2 * back, 0, -11.4], (0, 80, 40, 4.8, 2.4, -9.0)),
        ]
        # Then what is left topples forward onto the pile and the bones spill along the ground.
        flat = {'thighL': [24, -6, 0, 0, 0.9, 0, 1, 1, 0.85], 'thighR': [-24, 4, 0, 0, -0.9, 0, 1, 1, 0.85], 'shinL': [0, 22, 0], 'shinR': [0, 34, 0], 'pelvis': [0, 84 * back, 0],
                'chest': [14, 12 * back, 0, 0, 0, 0, 1, 1, 0.7], 'head': [60, -10 * back, 40, 2.2, 0.8, -1.0], 'armL': [40, -150 * back, -10, 0, 1.6, 0], 'armR': [-40, -140 * back, 20, 0, -1.6, 0]}
        heap += [(flat, [-3.6 * back, 0, -11.8], sh) for sh in ((0, 170, 80, 7.8, 3.6, -12.2), (0, 245, 95, 9.0, 4.2, -12.3), (0, 270, 100, 9.6, 4.4, -12.3), (0, 270, 100, 9.6, 4.4, -12.3))]
        for k, key in enumerate(t['keys']):
            poses, root, sh = heap[k]
            b = key['bones']
            for bone in ('chest', 'head', 'pelvis', 'thighL', 'thighR', 'shinL', 'shinR', 'armL', 'armR'):
                b[bone] = [0, 0, 0, 0, 0, 0]
            for bone, d in poses.items():
                add(b, bone, d)
            add(b, 'head', [10, -3, 5])
            b['shako'] = [6 + sh[0], -5 + sh[1], sh[2], sh[3], sh[4] * back, sh[5]]
            key['root'] = [r3(v) for v in root]
        t['fx'] = {'1': ['hit'], '5': ['dust:0'], '9': ['dust:1']}
        tl[name] = t
    return tl


# ------------------------------------------------------------------ write

UNDEAD_COLOURS = {
    'skin': '#e8e2d0',         # bone, white so it reads clearly at game size
    'clothA': '#252d45',       # faded navy
    'clothB': '#76705e',       # trousers gone grey with grime
    'coat': '#9e9170',         # white lapels and belts yellowed
    'accent': '#5c1c19',       # red cuffs and collar darkened (and old blood)
    'leather': ['#0b0a09', '#161412', '#24201b', '#4e3826', '#644a33'],  # cracked black leather; dried skin browns
    'metal': '#6e4630',        # rust
    'snow': '#3a5646',         # brass and bronze gone a dull, dark green
    'trim': '#5c5e34',         # rotten flesh, a putrid olive (and the grave mud)
}


def skeleton_coat(src):
    """The coat hanging open on a bare ribcage: sternum, five pairs of ribs and the spine behind them, plus the rents, rags and stains of rot_coat."""
    p = rot_coat(src)
    for pc in p['pieces']:
        if pc['bone'] != 'chest':
            continue
        s = pc['shapes']
        s += [CUT(E(3.9, 0.5, 25.6, 2.5, 3.0, 4.9)), E(1.3, 0.5, 25.6, 0.9, 2.9, 4.7, CAVITY)]          # the front of the coat torn away
        s += [R(0.9, 0.5, 19.8, 0.9, 0.5, 30.6, 0.55, BONE_D)]                                              # the spine behind
        s += [R(2.95, 0.5, 23.2, 3.1, 0.5, 29.2, 0.26, BONE_D)]                                             # sternum
        s += [E(1.9, 0.5, 25.6, 1.0, 2.8, 4.6, CAVITY)]                                                     # dark right behind the ribs
        for k, z in enumerate((29.0, 26.8, 24.6, 22.6)):
            w = 2.8 - 0.15 * k
            for d in (-1, 1):
                y1, y2 = 0.5 + d * w * 0.55, 0.5 + d * w
                s += [R(3.15, 0.5, z, 3.0, y1, z - 0.25, 0.3, BONE_L), R(3.0, y1, z - 0.25, 2.5, y2, z - 0.55, 0.3, BONE)]
        s += [E(2.5, 0.5, 20.6, 0.5, 1.6, 0.6, BONE_D)]                                                     # floating ribs and gut gone, a shadow of the pelvis rim
    p['name'] = src['name'] + ' (skeleton)'
    p['text'] = 'The coat torn open on a bare ribcage: sternum, ribs and spine, with rags, old blood and grave dirt. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def femur(src, side='L'):
    """Trousers torn open on one thigh, the thigh bone showing (adds to a rotted legs part)."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        if pc['bone'] == 'thigh' + side:
            y = side_y(-1.45, side)
            pc['shapes'] += [CUT(E(1.6, y, 13.2, 1.0, 1.0, 2.6)), E(0.6, y, 13.2, 0.4, 0.7, 2.3, CAVITY),
                             R(0.95, y, 16.2, 1.05, y, 10.2, 0.42, BONE), E(1.05, y, 10.3, 0.55, 0.6, 0.5, BONE_L)]
            pc['shapes'] += [R(1.5 + dx, y + dy, 11.0, 1.6 + dx, y + dy, 9.6 - k * 0.5, 0.22, '#') for k, (dx, dy) in enumerate(((0.2, 0.7), (-0.4, -0.6), (0.3, 0.1)))]
    p['name'] = src['name'].replace('(undead)', '(skeleton)')
    p['text'] = 'Both shins bare bone and the ' + ('left' if side == 'L' else 'right') + ' trouser leg torn open on the thigh bone. Made by tools/gen/forge-undead.py.'
    return p


def skeleton_pack(src):
    """The rotted knapsack with its crossbelts rotted through over the chest, so an open ribcage shows."""
    p = rot_pack(src)
    for pc in p['pieces']:
        if pc['bone'] == 'chest':
            # A cut here would take the ribs too (they share the chest bone), so the belts are trimmed instead.
            for sh in pc['shapes']:
                if sh.get('c') == 'k' and ('rod' in sh or 'ell' in sh):
                    clip = dict(sh.get('clip') or {})
                    x0, x1 = clip.get('x', [-9, 9])
                    clip['x'] = [x0, min(x1, 2.0)]
                    sh['clip'] = clip
            pc['shapes'] += [E(2.4, -1.9, 29.6, 0.3, 0.35, 0.5, 'a'), E(2.4, 2.9, 21.8, 0.3, 0.35, 0.5, 'a')]
    p['name'] = src['name'] + ' (skeleton)'
    p['text'] = 'Split knapsack, the crossbelts rotted through over the chest so a bare ribcage shows, frayed ends left. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


# ------------------------------------------------------------------ more skeleton: variants

def skeleton_shako(src):
    """The rotted shako with the eagle plate, chinscales and cockade gone, so nothing bright sits over the skull."""
    p = rot_shako(src)
    for pc in p['pieces']:
        pc['shapes'] = [x for x in pc['shapes'] if x.get('c') not in ('R', 'T', 'P') and not (x.get('c') in ('7', 'k', 'g', 'e') and 'ell' in x and x['ell'][2] > 42)]
        pc['shapes'] += [CUT(E(3.6, 0.5, 40.6, 0.5, 1.1, 1.2)), E(3.2, 0.5, 40.6, 0.3, 0.9, 1.0, 'a')]   # where the plate was torn off
    p['name'] = src['name'] + ' (skeleton)'
    p['text'] = 'Dented and sagging, the eagle plate, chinscales and cockade all gone. Drawn on the `shako` bone so it rolls away when he falls. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def bandage():
    """A filthy bandage wound round a bare skull, one end hanging, an old bloodstain (on the head bone, so it stays on in death)."""
    s = [E(0.9, 0.5, 39.1, 2.95, 2.85, 0.9, '$', {'z': [38.6, 39.6]}),
         R(0.9, -2.0, 39.7, 1.0, 2.9, 40.5, 0.5, '$'), E(3.4, 1.2, 39.1, 0.35, 0.8, 0.5, BLOOD),
         R(-1.8, -0.4, 38.8, -2.6, -0.9, 36.4, 0.32, '$'), R(-1.8, 0.2, 38.8, -2.4, 0.4, 35.6, 0.28, '#')]
    return [{'bone': 'head', 'shapes': s}]


def bare_upper_arms(src, sides):
    """The sleeve torn off at the shoulder on `sides`: a ragged stub and the upper arm bone (use with rot_sleeves for the forearm)."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        b = pc['bone']
        if b.startswith('arm') and b[-1] in sides:
            side = b[-1]
            y0, y1 = side_y(-5.0, side), side_y(-5.6, side)
            pc['shapes'] = [E(0.0, y0, 30.2, 1.2, 1.1, 0.9, '7', {'z': [29.6, 99]}),
                            R(0.1, y0 + (0.35 if side == 'L' else -0.35), 29.4, 0.3, y1 + (0.35 if side == 'L' else -0.35), 24.8, 0.55, BONE), E(0.32, y1, 24.4, 0.65, 0.6, 0.55, BONE_L)]
            pc['shapes'] += [R(dx, y0 + dy, 29.3, dx * 1.1, y0 + dy * 1.1, 27.8 - k * 0.4, 0.22, RAG) for k, (dx, dy) in enumerate(((0.9, 0.2), (-0.8, -0.3), (0.2, 0.9) if side == 'L' else (0.2, -0.9)))]
    p['name'] = p['name'] + ' and upper arm'
    p['text'] = p['text'] + ' The ' + {'R': 'right', 'L': 'left'}.get(sides, 'both') + ' sleeve torn off at the shoulder, the upper arm bone bare.'
    return p


def flank_coat(src, side='R'):
    """The coat closed but torn open down one flank, ribs seen from the side."""
    p = rot_coat(src)
    for pc in p['pieces']:
        if pc['bone'] != 'chest':
            continue
        y = side_y(-4.3, side)
        yy = side_y(-3.9, side)
        pc['shapes'] += [CUT(E(0.8, y, 24.6, 2.4, 1.5, 4.0)), E(0.6, side_y(-2.6, side), 24.6, 2.0, 0.9, 3.7, CAVITY)]
        pc['shapes'] += [R(2.2, yy, z, -1.6, yy, z - 0.7, 0.3, BONE_L) for z in (27.6, 25.6, 23.6)]
        pc['shapes'] += [R(x, side_y(-4.2, side), 21.0, x, side_y(-4.4, side), 19.4 - k * 0.5, 0.24, RAG) for k, x in enumerate((1.8, 0.4, -1.0))]
    p['name'] = src['name'] + ' (flank torn)'
    p['text'] = 'The coat torn open down the ' + ('right' if side == 'R' else 'left') + ' flank, ribs seen from the side, rags, old blood and grave dirt. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def rot(bone, x, y, z, rx, ry, rz):
    rx, ry, rz = rx * 1.4, ry * 1.4, rz * 1.4
    """A patch of rotten flesh clinging to a bone: putrid olive with a darker core and a wet glint (a model extra)."""
    return {'bone': bone, 'shapes': [E(x, y, z, rx, ry, rz, FLESH), E(x + 0.1, y, z - rz * 0.2, rx * 0.6, ry * 0.55, rz * 0.5, FLESH_L), E(x + 0.2, y + ry * 0.3, z + rz * 0.35, rx * 0.3, ry * 0.25, rz * 0.2, FLESH_WET)]}


def legs_bare(src):
    """Trousers rotted off the thighs (a rag or two left at the hips) and both shins bare: the legs all bone."""
    p = rot_legs(src, 'RL')
    for pc in p['pieces']:
        if pc['bone'].startswith('thigh'):
            side = pc['bone'][-1]
            y = side_y(-1.45, side)
            pc['shapes'] = [E(0.5, y, 16.6, 1.6, 1.5, 0.9, '%', {'z': [16.0, 99]}),
                            R(0.8, y, 16.4, 0.95, y, 10.4, 0.55, BONE), E(0.95, y, 10.2, 0.7, 0.75, 0.6, BONE_L)]
            pc['shapes'] += [R(0.6 + dx, y + dy, 16.0, 0.65 + dx, y + dy, 14.6 - k * 0.6, 0.24, '%') for k, (dx, dy) in enumerate(((1.0, 0.4), (-0.9, -0.5), (0.2, -0.9 if side == 'R' else 0.9)))]
    p['name'] = src['name'] + ' (bare bones)'
    p['text'] = 'The trousers rotted off the thighs, rags at the hips, both legs bare bone. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def main():
    text = open(PARTS, encoding='utf8').read()
    lib = json.loads(text)
    P = lib['parts']
    P['head']['skull'] = {'name': 'Skull', 'text': 'A skull for any undead soldier: dark sockets with a faint cold glint, a gap-toothed jaw, scraps of dried skin and wisps of hair. Made by tools/gen/forge-undead.py.', 'pieces': skull()}
    P['head']['skull-bare'] = {'name': 'Skull, bare', 'text': 'A bare skull, no skin or hair left. Made by tools/gen/forge-undead.py.', 'pieces': skull(flesh=0, hair=False)}
    P['head']['skull-jawless'] = {'name': 'Skull, jaw gone', 'text': 'A skull whose lower jaw has fallen away. Made by tools/gen/forge-undead.py.', 'pieces': skull(jaw=False)}
    P['head']['skull-fresh'] = {'name': 'Skull, fresh', 'text': 'A fresher corpse: more dried skin left on the skull. Made by tools/gen/forge-undead.py.', 'pieces': skull(flesh=2)}
    P['arms']['sleeves-french-undead'] = rot_sleeves(P['arms']['sleeves-french'], 'R')
    P['arms']['sleeves-french-undead-left'] = rot_sleeves(P['arms']['sleeves-french'], 'L')
    P['body']['habit-veste-undead'] = rot_coat(P['body']['habit-veste'])
    P['kit']['pack-french-skeleton'] = skeleton_pack(P['kit']['pack-french'])
    P['body']['habit-veste-skeleton'] = skeleton_coat(P['body']['habit-veste'])
    P['arms']['sleeves-french-skeleton'] = rot_sleeves(P['arms']['sleeves-french'], 'RL')
    P['legs']['trousers-white-gaiters-skeleton'] = femur(rot_legs(P['legs']['trousers-white-gaiters'], 'RL'), 'L')
    P['legs']['trousers-white-gaiters-undead'] = rot_legs(P['legs']['trousers-white-gaiters'], 'R')
    P['kit']['pack-french-undead'] = rot_pack(P['kit']['pack-french'])
    P['headgear']['shako-1812-undead'] = rot_shako(P['headgear']['shako-1812'])
    P['head']['skull-jawless-rot'] = {'name': 'Skull, jaw gone, rotting', 'text': 'A skull whose lower jaw has fallen away, a few patches of putrid flesh left. Made by tools/gen/forge-undead.py.', 'pieces': skull(jaw=False, flesh=1, hair=False)}
    P['headgear']['shako-1812-skeleton'] = skeleton_shako(P['headgear']['shako-1812'])
    P['headgear']['bandage-undead'] = {'name': 'Bandage (undead)', 'text': 'A filthy bandage round a bare skull, one end hanging, an old bloodstain. Made by tools/gen/forge-undead.py.', 'pieces': bandage()}
    P['body']['habit-veste-flank-R'] = flank_coat(P['body']['habit-veste'], 'R')
    P['arms']['sleeves-french-bare-left'] = bare_upper_arms(rot_sleeves(P['arms']['sleeves-french'], 'L'), 'L')
    P['arms']['sleeves-french-bare-both'] = bare_upper_arms(rot_sleeves(P['arms']['sleeves-french'], 'RL'), 'RL')
    P['legs']['trousers-white-gaiters-femurs'] = femur(femur(rot_legs(P['legs']['trousers-white-gaiters'], ''), 'L'), 'R')
    P['legs']['trousers-white-gaiters-bones'] = legs_bare(P['legs']['trousers-white-gaiters'])
    P['legs']['trousers-white-gaiters-undead-left'] = rot_legs(P['legs']['trousers-white-gaiters'], 'L')
    P['head']['skull-bearded'] = {'name': 'Skull, bearded', 'text': 'A skull with a ragged beard still hanging from the jaw (an undead sapeur). Made by tools/gen/forge-undead.py.', 'pieces': skull_bearded()}
    P['head']['skull-fresh'] = {'name': 'Skull, fresh', 'text': 'A fresher corpse: patches of putrid flesh and wisps of hair still on the skull. Made by tools/gen/forge-undead.py.', 'pieces': skull(flesh=2)}
    P['headgear']['forage-cap-undead'] = {'name': 'Forage cap (undead)', 'text': 'A bonnet de police, its flamme folded over and tassel hanging, torn and bloodied. On the shako bone so it falls off in death. Made by tools/gen/forge-undead.py.', 'pieces': forage_cap()}
    P['weapon']['musket-broken'] = broken_bayonet(P['weapon']['musket'])
    P['kit']['pack-french-skeleton-noroll'] = no_roll(P['kit']['pack-french-skeleton'])
    P['kit']['pack-french-undead-noroll'] = no_roll(P['kit']['pack-french-undead'])

    living = json.load(open(os.path.join(MODELS, 'napoleonic-french-line.json'), encoding='utf8'))
    template = json.load(open(TEMPLATE, encoding='utf8'))
    army_models = army(P, template, lambda tl, hang: undead_timelines(template, tl, hang))
    army_models += line_variants(P, template, 'british')
    army_models += army(P, template, lambda tl, hang: undead_timelines(template, tl, hang), 'british', FOOT_BRITISH)
    ascii_ = json.dumps(json.loads(text), indent=1, ensure_ascii=False) + '\n' != text
    with open(PARTS, 'w', encoding='utf8') as f:
        f.write(json.dumps(lib, indent=1, ensure_ascii=ascii_) + '\n')
    for m in army_models + cavalry_and_guns() + cavalry_and_guns('british', CAV_FLESH_BRITISH, '9pdr'):
        with open(os.path.join(MODELS, m['id'] + '.json'), 'w', encoding='utf8') as f:
            f.write(json.dumps(m, indent=1, ensure_ascii=False) + '\n')
        print(m['id'])
    timelines = undead_timelines(template)
    base = {'weapon': 'musket', 'kit': 'pack-french-skeleton', 'headgear': 'shako-1812-skeleton'}
    # Each variant swaps parts, colours and patches of rotten flesh (extra pieces); the animation is shared.
    variants = [
        ('napoleonic-french-line-undead', 'French line fusilier (undead)',
         'The coat hangs open on a bare ribcage and spine; both forearms and both shins are bone, the left thigh bone shows through torn trousers; a bare skull under a dented shako stripped of its plate; rotten flesh on the right thigh and left shoulder.',
         {'legs': 'trousers-white-gaiters-skeleton', 'body': 'habit-veste-skeleton', 'arms': 'sleeves-french-skeleton', 'head': 'skull-bare'},
         [rot('thighR', 1.75, -1.6, 13.4, 0.45, 0.8, 1.2), rot('armL', 0.5, 7.0, 28.6, 0.55, 0.45, 0.9), rot('chest', 2.7, -2.2, 23.0, 0.45, 0.6, 0.8), rot('head', 2.2, -1.6, 35.4, 0.4, 0.4, 0.6)]),
        ('napoleonic-french-line-undead-flank', 'French line fusilier (undead, torn flank)',
         'The coat still buttoned but torn open down his right flank, ribs seen from the side; the left sleeve gone at the shoulder, the whole arm bone; the jaw fallen away; rotten flesh at the neck and on the left shin; a bare left shin bone.',
         {'legs': 'trousers-white-gaiters-undead-left', 'body': 'habit-veste-flank-R', 'arms': 'sleeves-french-bare-left', 'head': 'skull-jawless-rot', 'kit': 'pack-french-undead', 'weapon': 'musket-broken'},
         [rot('head', 0.9, -0.9, 33.4, 0.7, 0.55, 0.8), rot('chest', 2.8, -2.6, 22.4, 0.45, 0.6, 0.7), rot('armL', 0.4, 5.6, 26.6, 0.4, 0.45, 0.9)]),
        ('napoleonic-french-line-undead-bandage', 'French line fusilier (undead, bandaged)',
         'Bareheaded, a filthy bandage round his skull; the coat open on the ribcage; the right forearm bone; both trouser legs torn open on the thigh bones above his gaiters; rotten flesh hanging on the ribs and the right hand.',
         {'legs': 'trousers-white-gaiters-femurs', 'body': 'habit-veste-skeleton', 'arms': 'sleeves-french-undead', 'head': 'skull-bare', 'headgear': 'bandage-undead'},
         [rot('chest', 3.15, 1.6, 25.2, 0.4, 0.75, 1.0), rot('foreR', 0.85, -5.8, 21.4, 0.5, 0.5, 0.8)]),
        ('napoleonic-french-line-undead-fresh', 'French line fusilier (undead, fresh)',
         'The freshest of the dead: rotten flesh still on his face and hands, the coat closed with only a few rents, one forearm and one shin down to the bone.',
         {'legs': 'trousers-white-gaiters-undead', 'body': 'habit-veste-undead', 'arms': 'sleeves-french-undead', 'head': 'skull-fresh', 'kit': 'pack-french-undead'},
         [rot('head', 0.9, -0.9, 33.4, 0.7, 0.55, 0.8), rot('handL', 0.9, 6.9, 18.2, 0.5, 0.4, 0.6), rot('thighL', 1.7, 2.4, 13.6, 0.45, 0.7, 1.1), rot('chest', 3.3, 2.0, 23.0, 0.35, 0.6, 0.8)]),
        ('napoleonic-french-line-undead-cap', 'French line fusilier (undead, forage cap)',
         'In his bloodied forage cap, the coat open on the ribs, the left sleeve gone at the shoulder, thigh bones through his trousers, his greatcoat roll lost and his bayonet snapped off short.',
         {'legs': 'trousers-white-gaiters-femurs', 'body': 'habit-veste-skeleton', 'arms': 'sleeves-french-bare-left', 'head': 'skull-bare', 'headgear': 'forage-cap-undead', 'kit': 'pack-french-skeleton-noroll', 'weapon': 'musket-broken'},
         [rot('thighR', 1.75, -1.6, 13.4, 0.45, 0.8, 1.2), rot('head', 2.2, 2.2, 35.4, 0.4, 0.4, 0.6)]),
        ('napoleonic-french-line-undead-bones', 'French line fusilier (undead, bare bones)',
         'Nearly all bone: both sleeves gone at the shoulder, the coat open on the ribcage, both thigh bones and both shins bare, a bare skull under a crushed shako; one last scrap of rotten flesh on the hip.',
         {'legs': 'trousers-white-gaiters-bones', 'body': 'habit-veste-skeleton', 'arms': 'sleeves-french-bare-both', 'head': 'skull-bare', 'kit': 'pack-french-skeleton-noroll'},
         [rot('pelvis', 1.9, 2.9, 15.8, 0.45, 0.6, 0.8), rot('thighR', 1.3, -1.45, 12.0, 0.35, 0.5, 0.8)]),
    ]
    for vid, name, look, parts, extra in variants:
        m = copy.deepcopy(living)
        m.update({
            'id': vid, 'name': name,
            'credits': 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original design, an undead fusilier after the uniforms of 1815',
            'text': 'An undead French line fusilier of 1815, more skeleton than corpse, in his faded, torn uniform with a rusty musket. ' + look + ' He moves like the living with a lurch, a hanging head and a limp right arm, and collapses into a heap of bones and rags.',
            'parts': {**base, **parts},
            'colours': UNDEAD_COLOURS,
            'bones': [{'id': 'shako', 'parent': 'head', 'joint': [0.9, 0.5, 39]}],
            'extra': extra,
            'timelines': timelines,
        })
        with open(os.path.join(MODELS, vid + '.json'), 'w', encoding='utf8') as f:
            f.write(json.dumps(m, indent=1, ensure_ascii=False) + '\n')
        print(vid)

# ------------------------------------------------------------------ the whole undead French army
#
# Every French unit gets an undead twin built from its own living parts, so each keeps its
# uniform, kit and weapon. The infantry undead parts above are drawn in the foot soldier's space;
# a cavalryman's rider and a limber driver are the same body moved (shift), so the same rotting
# is used on them by moving their parts back to foot space, rotting them and moving them on again.

import colorsys

CAV = (-2.4, 0.0, 20.2)          # foot soldier to cavalry rider
DRIVER = (37.6, 9.6, 20.2)       # foot soldier to limber driver
NEAR, OFF = (40.0, 9.6, 0.0), (40.0, -9.6, 0.0)   # cavalry horse to the limber's near and off horses
CAV_LIB = os.path.join(REPO, 'forge', 'voxel', 'parts', 'line-cavalry.json')
GUN_LIB = os.path.join(REPO, 'forge', 'voxel', 'parts', 'field-gun.json')
LIMBER_LIB = os.path.join(REPO, 'forge', 'voxel', 'parts', 'gun-limber.json')


def shift_shape(s, d):
    s = copy.deepcopy(s)
    dx, dy, dz = d
    if 'cut' in s:
        s['cut'] = shift_shape(s['cut'], d)
    if 'and' in s:
        s['and'] = [shift_shape(x, d) for x in s['and']]
    for k in ('ell', 'at'):
        if k in s:
            s[k][0] = r3(s[k][0] + dx); s[k][1] = r3(s[k][1] + dy); s[k][2] = r3(s[k][2] + dz)
    for k in ('rod', 'rbox', 'box'):
        if k in s:
            for i, v in enumerate((dx, dy, dz, dx, dy, dz)):
                s[k][i] = r3(s[k][i] + v)
    if 'frustum' in s:
        f = s['frustum']; f[0] = r3(f[0] + dx); f[1] = r3(f[1] + dy); f[2] = r3(f[2] + dz); f[3] = r3(f[3] + dz)
    if 'clip' in s:
        s['clip'] = {a: [r3(lo + v), r3(hi + v)] for a, (lo, hi), v in ((a, s['clip'][a], {'x': dx, 'y': dy, 'z': dz}[a]) for a in s['clip'])}
    if 'half' in s:
        hs = s['half'] if isinstance(s['half'][0], list) else [s['half']]
        hs = [[r3(h[0] + dx), r3(h[1] + dy), r3(h[2] + dz)] + h[3:] for h in hs]
        s['half'] = hs if isinstance(s['half'][0], list) else hs[0]
    return s


def shift_pieces(pieces, d):
    return [{**pc, 'shapes': [shift_shape(x, d) for x in pc['shapes']]} for pc in pieces]


def shift_part(p, d):
    p = copy.deepcopy(p)
    p['pieces'] = shift_pieces(p['pieces'], d)
    return p


def moved(fn, part, d, *args):
    """Rots a part drawn somewhere else (a rider, a driver) with a foot-soldier function."""
    back = shift_part(part, tuple(-v for v in d))
    return shift_part(fn(back, *args), d)


def fade(hexc, sat=0.6, val=0.72, warm=0.0):
    r, g, b = (int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    h = (h + warm) % 1
    r, g, b = colorsys.hsv_to_rgb(h, s * sat, v * val)
    return '#%02x%02x%02x' % tuple(round(x * 255) for x in (r, g, b))


def undead_colours_of(c, hide=False):
    """An undead unit's colours worked out from the living: faded, grimy cloth, white bone, rust,
    verdigris brass and putrid flesh; with hide, the leather ramp becomes a dead horse's grey-brown."""
    out = dict(c)
    out['skin'] = UNDEAD_COLOURS['skin']
    for k in ('clothA', 'clothB'):
        out[k] = fade(c[k])
    out['coat'] = fade(c['coat'], 0.9, 0.68, -0.02) if c['coat'].lower() > '#c' else fade(c['coat'])
    out['accent'] = fade(c['accent'], 0.75, 0.55)
    out['metal'] = UNDEAD_COLOURS['metal']
    out['snow'] = UNDEAD_COLOURS['snow']
    out['trim'] = UNDEAD_COLOURS['trim']
    lt = c['leather']
    out['leather'] = ['#0b0a09', '#171412', '#272220', '#4d463b', '#625849'] if hide else [fade(x, 0.7, 0.85) for x in lt]
    return out


# --- foot: generic rotting of any line-infantry unit's parts

def skull_bearded():
    s = skull(flesh=1, hair=False)
    s[0]['shapes'] += [R(2.6 + dx, 0.5 + dy, 34.6, 2.2 + dx * 1.3, 0.5 + dy * 1.4, 31.0 - abs(dy) * 0.6, 0.38, HAIR) for dx, dy in ((0.4, -1.3), (0.6, -0.5), (0.7, 0.5), (0.6, 1.5), (0.4, 2.3))]
    return s


def headgear_rot(src, bone='shako', strip=True, dent=True):
    """Any hat or helmet rotted: on its own bone (to roll off) or left on the head; plates stripped or tarnished; moth holes."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        if bone:
            pc['bone'] = bone
        s = pc['shapes']
        if strip:
            s[:] = [x for x in s if x.get('c') not in ('R', 'T', 'P', 'h')]
        if dent:
            s += [CUT(E(1.9, -1.4, 43.9, 1.6, 1.3, 1.1)), CUT(E(-1.3, 2.0, 43.6, 0.9, 0.8, 0.8))]
        s += [CUT(E(2.9, 2.9, 39.6, 0.4, 0.5, 0.3)), CUT(E(-2.4, -1.6, 41.4, 0.5, 0.5, 0.6))]
    p['name'] = src['name'] + ' (undead)'
    p['text'] = 'Rotted: ' + ('its brass and plumes gone, ' if strip else 'the brass gone green, ') + 'dented and moth-eaten. Made from "' + src['name'] + '" by tools/gen/forge-undead.py.'
    return p


def has_pack(part):
    return any(x.get('c') == '$' for pc in part['pieces'] for x in pc['shapes'])


def no_roll(src):
    """The knapsack with its greatcoat roll lost."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        pc['shapes'] = [x for x in pc['shapes'] if x.get('c') != '$']
    p['name'] = src['name'] + ', roll lost'
    p['text'] = src['text'] + ' The greatcoat roll is lost.'
    return p


def broken_bayonet(src):
    """The musket with its bayonet snapped off short (fixed and in the hand)."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        if pc['bone'] == 'bayo':
            pc['shapes'] = [x for x in pc['shapes'] if not ('rod' in x and x['rod'][2] >= 40)]
            pc['shapes'] = [({**x, 'rod': x['rod'][:5] + [39.2]} if 'rod' in x and x['rod'][5] > 39.2 else x) for x in pc['shapes']]
            pc['shapes'] += [R(2.55, -7.45, 39.0, 2.7, -7.45, 39.7, 0.12, '?')]
        if pc['bone'] == 'bayH':
            pc['shapes'] = [x for x in pc['shapes'] if not ('rod' in x and x['rod'][2] >= 23.4)]
            pc['shapes'] += [R(1.0, -5.9, 23.3, 1.15, -5.9, 24.0, 0.12, '?')]
    p['name'] = src['name'] + ', bayonet broken'
    p['text'] = src['text'] + ' The bayonet snapped off short.'
    return p


def forage_cap():
    """A bonnet de police: a cloth cap with a piped band and its flamme folded over, tassel hanging (on the shako bone)."""
    # bands are clipped ellipsoids: a rod this thick would end in balls as wide as the cap
    s = [E(0.9, 0.5, 39.2, 2.9, 2.8, 1.2, '6', {'z': [38.5, 39.8]}),
         E(0.9, 0.5, 39.9, 3.0, 2.9, 0.5, 'g', {'z': [39.75, 40.05]}),
         E(0.6, 0.5, 40.6, 2.5, 2.45, 1.0, '7'), R(2.4, 0.5, 41.0, -1.8, -1.4, 40.4, 0.9, '7'),
         R(-1.8, -1.4, 40.4, -2.6, -2.2, 38.6, 0.5, '6'), E(-2.7, -2.3, 38.2, 0.35, 0.35, 0.45, 'g'),
         CUT(E(2.4, 2.2, 39.2, 0.4, 0.5, 0.4)), E(3.5, 0.5, 39.2, 0.15, 0.7, 0.5, BLOOD)]
    return [{'bone': 'shako', 'shapes': s}]


def rot_kit(src):
    return skeleton_pack(src) if has_pack(src) else dull_canteen(copy.deepcopy(src))


def uid_of(living):
    return living['id'].replace('napoleonic-french-', '').replace('napoleonic-', '')


def foot_parts(P, living, plan):
    """Undead parts for one foot unit from its own living parts. plan picks how far gone he is:
    'ribs' (coat open, both forearms and shins bone), 'flank', 'half' (rents, one bony arm and shin),
    'bones' (sleeves and trousers gone)."""
    lp = living['parts']
    uid = uid_of(living)
    out = {}
    body = P['body'][lp['body']]
    out['body'] = ({'ribs': skeleton_coat, 'bones': skeleton_coat, 'half': rot_coat}.get(plan) or (lambda b: flank_coat(b, 'R')))(body)
    arms = P['arms'][lp['arms']]
    out['arms'] = {'ribs': lambda a: rot_sleeves(a, 'RL'), 'half': lambda a: rot_sleeves(a, 'R'),
                   'bones': lambda a: bare_upper_arms(rot_sleeves(a, 'RL'), 'RL'), 'flank': lambda a: bare_upper_arms(rot_sleeves(a, 'L'), 'L')}[plan](arms)
    legs = P['legs'][lp['legs']]
    out['legs'] = {'ribs': lambda l: femur(rot_legs(l, 'RL'), 'L'), 'half': lambda l: rot_legs(l, 'R'),
                   'bones': legs_bare, 'flank': lambda l: rot_legs(l, 'L')}[plan](legs)
    if 'kit' in lp:
        out['kit'] = rot_kit(P['kit'][lp['kit']])
    if 'headgear' in lp:
        hg = P['headgear'][lp['headgear']]
        out['headgear'] = skeleton_shako(hg) if lp['headgear'].startswith('shako') else headgear_rot(hg, 'shako', strip=True, dent=False)
    names = {}
    for slot, part in out.items():
        pid = lp[slot] + '-undead-' + uid
        P[slot][pid] = part
        names[slot] = pid
    names['head'] = 'skull-bearded' if lp['head'] == 'face-sapeur' else ('skull-jawless-rot' if plan == 'flank' else 'skull-bare')
    for slot in lp:
        names.setdefault(slot, lp[slot])
    return names


FOOT = {  # unit: (plan, rotting flesh)
    'grenadier': ('ribs', [rot('thighL', 1.7, 2.4, 13.6, 0.45, 0.7, 1.1), rot('head', 2.2, 2.2, 35.4, 0.4, 0.4, 0.6)]),
    'old-guard': ('half', [rot('chest', 3.2, 1.6, 25.6, 0.4, 0.6, 0.9), rot('armL', 0.6, 6.8, 27.6, 0.45, 0.45, 0.8)]),
    'voltigeur': ('flank', [rot('head', 0.9, -0.9, 33.4, 0.7, 0.55, 0.8), rot('thighR', 1.7, -1.5, 13.0, 0.4, 0.6, 1.0)]),
    'chasseur': ('bones', [rot('pelvis', 1.9, 2.9, 15.8, 0.45, 0.6, 0.8)]),
    'sapeur': ('half', [rot('chest', 2.8, -2.6, 22.4, 0.45, 0.6, 0.7), rot('armL', 0.4, 6.8, 28.0, 0.45, 0.45, 0.8)]),
    'officer': ('ribs', [rot('head', 2.2, -1.6, 35.4, 0.4, 0.4, 0.6), rot('thighR', 1.7, -1.5, 13.0, 0.4, 0.6, 1.0)]),
    'gunner-linstock': ('half', [rot('chest', 3.2, 1.6, 25.6, 0.4, 0.6, 0.9), rot('head', 0.9, -0.9, 33.4, 0.6, 0.5, 0.7)]),
    'gunner-rammer': ('ribs', [rot('thighL', 1.7, 2.4, 13.6, 0.45, 0.7, 1.1)]),
    'horse-gunner': ('flank', [rot('armR', 0.6, -5.8, 27.6, 0.45, 0.45, 0.8)]),
}


# --- cavalry: horses

def horse_rot(base, shapes):
    """One bone of a horse rotted, in the cavalry horse's space: ribs through the barrel, a skull for
    a head, lower legs bare bone, a thin mane and a ragged tail."""
    s = copy.deepcopy(shapes)
    if base == 'hChest':
        for side in (1, -1):
            s += [CUT(E(3.5, side * 8.6, 26.0, 6.8, 2.4, 5.2)), E(3.5, side * 6.4, 26.0, 6.6, 1.0, 5.0, CAVITY)]
            s += [R(x, side * 7.7, 31.6, x + 0.6, side * 7.5, 20.6, 0.5, BONE_L) for x in (-1.6, 0.8, 3.2, 5.6, 8.0)]
        s += [E(-2.0, 0.0, 34.0, 4.5, 0.9, 0.9, BONE_D)]
    if base == 'hHips':
        for side in (1, -1):
            s += [CUT(E(-15.6, side * 7.4, 30.6, 2.6, 1.6, 2.2)), E(-15.6, side * 6.6, 30.6, 2.1, 1.0, 1.8, BONE)]
        s += [E(-6.0, 0.0, 34.6, 4.0, 0.8, 0.8, BONE_D)]
    if base == 'hHead':
        keep = [x for x in s if x.get('c') == 'b']
        s = [E(19.8, 0.0, 43.0, 4.4, 3.4, 3.9, BONE), R(20.7, 0.0, 42.3, 27.6, 0.0, 38.6, 2.1, BONE), E(27.5, 0.0, 38.4, 1.6, 1.9, 1.3, BONE_L),
             E(23.9, 2.6, 44.2, 1.3, 0.9, 1.3, CAVITY), E(23.9, -2.6, 44.2, 1.3, 0.9, 1.3, CAVITY),
             E(24.6, 2.9, 44.3, 0.25, 0.2, 0.25, GLINT), E(24.6, -2.9, 44.3, 0.25, 0.2, 0.25, GLINT),
             R(25.6, 0.0, 41.4, 27.9, 0.0, 39.8, 0.55, CAVITY),
             R(22.6, 1.7, 39.3, 28.3, 1.2, 36.9, 0.3, CAVITY), R(22.6, -1.7, 39.3, 28.3, -1.2, 36.9, 0.3, CAVITY),
             R(23.2, -1.4, 38.4, 28.6, -0.9, 36.2, 0.5, BONE), R(23.2, 1.4, 38.4, 28.6, 0.9, 36.2, 0.5, BONE)]
        s += [E(x, 0.0, 37.4 + (x - 22) * -0.3, 0.3, 1.2, 0.35, BONE_L) for x in (24.2, 25.6, 27.0)] + keep
        s += [E(20.6, 3.0, 41.2, 1.1, 0.6, 1.2, FLESH)]
    if base == 'hNeck':
        s = [({**x, 'r': r3(x['r'] * 0.55)} if x.get('c') == 'a' and 'r' in x else x) for x in s]
        s += [CUT(E(14.0, 4.2, 34.4, 2.4, 1.2, 2.6)), E(14.0, 2.8, 34.4, 2.1, 0.8, 2.3, CAVITY)]
        s += [E(10.8 + k * 1.8, 0.0, 33.0 + k * 2.4, 0.9, 0.8, 0.8, BONE_L) for k in range(4)]
        s += [E(12.2, -3.6, 33.0, 1.4, 0.7, 1.6, FLESH), E(12.4, -3.9, 32.8, 0.7, 0.4, 0.8, FLESH_L)]
    if base in ('legFL2', 'legFR2', 'legBL2', 'legBR2'):
        main = next((x for x in s if 'rod' in x and x.get('c') == 'c'), None) or next((x for x in s if 'rod' in x), None)
        if not main:
            return s
        x0, y0, z0, x1, y1, z1 = main['rod']
        s = [x for x in s if x.get('c') == '~'] + [R(x0, y0, z0, x1, y1, z1 + 0.6, 0.72, BONE), E(x0, y0, z0, 1.1, 1.0, 1.0, BONE_L),
                                                     E(x1, y1, z1 + 0.7, 0.9, 0.9, 0.7, BONE_L)]
    if base in ('legFL', 'legFR', 'legBL', 'legBR'):
        main = next((x for x in s if 'rod' in x), None)
        if not main:
            return s
        x0, y0, z0, x1, y1, z1 = main['rod']
        side = 1 if y0 > 0 else -1
        s += [CUT(E(x1 + 1.0, y1 + side * 1.6, z1 + 3.6, 1.6, 1.2, 2.6)), R(x1 + 0.3, y1 + side * 0.6, z1 + 6.0, x1, y1 + side * 0.6, z1 + 0.6, 0.75, BONE)]
    if base == 'hTail':
        s = [R(-19.8, 0.0, 28.8, -23.8, 0.0, 18.4, 0.7, 'a'), R(-21.0, 0.6, 26.0, -24.2, 1.2, 12.4, 0.3, 'a'), R(-21.0, -0.5, 26.0, -25.0, -0.9, 13.6, 0.28, 'a'),
             R(-19.8, 0.0, 29.0, -21.4, 0.0, 26.0, 0.6, BONE_D)]
    return s


def horse_part(src, d=(0, 0, 0)):
    """A horse part rotted; d moves it from where the cavalry horse stands (the limber's team)."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        b = pc['bone']
        base = b[1:] if b[0] in 'no' and b[1:2] in ('h', 'l') else b
        dd = d if b == base else (NEAR if b[0] == 'n' else OFF)
        pc['shapes'] = shift_pieces([{'bone': b, 'shapes': horse_rot(base, shift_pieces([pc], tuple(-v for v in dd))[0]['shapes'])}], dd)[0]['shapes']
    p['name'] = src.get('name', '') + ' (undead)'
    p['text'] = 'A dead horse still on its feet: ribs through the hide, a skull for a head with dark sockets and teeth, lower legs bare bone, the mane thin and the tail in rags. Made by tools/gen/forge-undead.py.'
    return p


def rider_parts(L, living, d, plan='ribs'):
    """Undead parts for a rider or driver whose body is the foot soldier's moved by d."""
    lp = living['parts']
    uid = uid_of(living)
    names = {}
    for slot in lp:
        if slot not in ('body', 'arms', 'legs', 'head', 'headgear'):
            continue
        src = L['parts'][slot][lp[slot]]
        if slot == 'body':
            part = moved(skeleton_coat if plan == 'ribs' else rot_coat, src, d)
        elif slot == 'arms':
            part = moved(rot_sleeves, src, d, 'RL' if plan == 'ribs' else 'R')
        elif slot == 'legs':
            part = moved(femur, src, d, 'L')
        elif slot == 'head':
            part = {'name': 'Skull (rider)', 'text': 'The foot soldier\'s bare skull, moved to sit on a rider. Made by tools/gen/forge-undead.py.', 'pieces': shift_pieces(skull(flesh=0, hair=False), d)}
        else:
            part = headgear_rot(src, None, strip=lp[slot].startswith('shako'), dent=False)
            part = shift_part(part, (0, 0, 0))
        pid = lp[slot] + '-undead-' + uid
        L['parts'][slot][pid] = part
        names[slot] = pid
    return names


def gun_rot(src):
    """A gun left out in the grave field: mud on the wheels and trail, moss and rot, spokes gone."""
    p = copy.deepcopy(src)
    for pc in p['pieces']:
        b = pc['bone']
        if 'wheel' in b:
            j = {'wheelL': (0, 10), 'wheelR': (0, -10), 'lwheelL': (0, 10), 'lwheelR': (0, -10), 'gwheelL': (-56, -10), 'gwheelR': (-56, 10)}.get(b)
            if j:
                x, y = j
                pc['shapes'] += [CUT(E(x + 5.0, y, 18.0, 1.4, 1.4, 1.6)), CUT(E(x - 4.0, y, 9.0, 1.2, 1.4, 1.4)), E(x, y, 1.5, 4.5, 1.2, 1.5, MUD, {'z': [0, 2.6]})]
    p['name'] = src['name'] + ' (undead)'
    p['text'] = src.get('text', '') + ' Rotted: rusted, mud-caked wheels with spokes gone, faded and grimy. Made by tools/gen/forge-undead.py.'
    return p


CAV_FLESH = {
    'cuirassier': [rot('thighL', -0.7, 2.4, 33.8, 0.45, 0.7, 1.1)],
    'chasseur-a-cheval': [rot('head', -1.5, -0.9, 53.6, 0.6, 0.5, 0.7)],
    'hussar': [rot('chest', 0.8, 1.6, 45.8, 0.4, 0.6, 0.9)],
}


def army(P, template, timelines_for, nation='french', foot=None):
    """Writes the undead twin of every foot unit of a nation. P is the line-infantry library (already loaded and saved by the caller)."""
    written = []
    for unit, (plan, flesh) in (foot or FOOT).items():
        living = json.load(open(os.path.join(MODELS, 'napoleonic-' + nation + '-' + unit + '.json'), encoding='utf8'))
        parts = foot_parts(P, living, plan)
        m = copy.deepcopy(living)
        merged = {**template['timelines'], **(living.get('timelines') or {})}
        m.update({'id': living['id'] + '-undead', 'name': living['name'] + ' (undead)',
                  'credits': 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original design, undead after the uniforms of 1815',
                  'text': 'Undead: ' + living['name'] + ' of 1815, more skeleton than corpse, in his faded, torn uniform, with patches of rotten flesh. He moves like the living with a lurch and a hanging head, and collapses into a heap of bones and rags.',
                  'parts': parts, 'colours': undead_colours_of(living['colours']),
                  'bones': [{'id': 'shako', 'parent': 'head', 'joint': [0.9, 0.5, 39]}],
                  'extra': flesh, 'timelines': timelines_for(merged, 'weapon' in living['parts'] and living['parts'].get('weapon') == 'musket')})
        written.append(m)
    return written


def cavalry_and_guns(nation='french', flesh=None, gun='8pdr'):
    written = []
    flesh = flesh or CAV_FLESH
    L = json.load(open(CAV_LIB, encoding='utf8'))
    for unit in flesh:
        living = json.load(open(os.path.join(MODELS, 'napoleonic-' + nation + '-' + unit + '.json'), encoding='utf8'))
        lp = living['parts']
        names = rider_parts(L, living, CAV)
        for slot in ('horse-legs', 'horse-body', 'horse-tail', 'horse-head'):
            pid = lp[slot] + '-undead'
            L['parts'][slot][pid] = horse_part(L['parts'][slot][lp[slot]])
            names[slot] = pid
        for slot in lp:
            names.setdefault(slot, lp[slot])
        m = copy.deepcopy(living)
        m.update({'id': living['id'] + '-undead', 'name': living['name'] + ' (undead)',
                  'credits': 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original design, undead after the uniforms of 1815',
                  'text': 'Undead: ' + living['name'] + ' of 1815, a skeleton rider in a faded, torn uniform on a dead horse with its ribs through the hide, a skull for a head and bare bone legs.',
                  'parts': names, 'colours': undead_colours_of(living['colours'], hide=True), 'extra': flesh[unit]})
        written.append(m)
    write_lib(CAV_LIB, L)

    G = json.load(open(GUN_LIB, encoding='utf8'))
    living = json.load(open(os.path.join(MODELS, 'napoleonic-' + nation + '-' + gun + '.json'), encoding='utf8'))
    G['parts']['gun'][living['parts']['gun'] + '-undead'] = gun_rot(G['parts']['gun'][living['parts']['gun']])
    write_lib(GUN_LIB, G)
    m = copy.deepcopy(living)
    m.update({'id': living['id'] + '-undead', 'name': living['name'] + ' (undead)', 'parts': {'gun': living['parts']['gun'] + '-undead'},
              'credits': 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original design, undead after the guns of 1815',
              'text': 'Undead: ' + living['name'] + ', rusted and mud-caked, its paint faded, spokes gone from its wheels.',
              'colours': undead_colours_of(living['colours'])})
    written.append(m)

    Lm = json.load(open(LIMBER_LIB, encoding='utf8'))
    living = json.load(open(os.path.join(MODELS, 'napoleonic-' + nation + '-' + gun + '-limbered.json'), encoding='utf8'))
    lp = living['parts']
    names = rider_parts(Lm, living, DRIVER, 'half')
    Lm['parts']['team'][lp['team'] + '-undead'] = horse_part(Lm['parts']['team'][lp['team']])
    Lm['parts']['carriage'][lp['carriage'] + '-undead'] = gun_rot(Lm['parts']['carriage'][lp['carriage']])
    names['team'] = lp['team'] + '-undead'
    names['carriage'] = lp['carriage'] + '-undead'
    write_lib(LIMBER_LIB, Lm)
    m = copy.deepcopy(living)
    m.update({'id': living['id'] + '-undead', 'name': living['name'] + ' (undead)', 'parts': names,
              'credits': 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original design, undead after the guns of 1815',
              'text': 'Undead: ' + living['name'] + ', a rusted gun and limber drawn by two dead horses, ribs through their hides and skulls for heads, with a skeleton driver.',
              'colours': undead_colours_of(living['colours'], hide=True)})
    written.append(m)
    return written


# ------------------------------------------------------------------ the undead British (December 2026, Matthew: "the exact same, but for the British")

FOOT_BRITISH = {  # unit: (plan, rotting flesh); the line has its six variants below
    'grenadier': ('ribs', [rot('thighL', 1.7, 2.4, 13.6, 0.45, 0.7, 1.1), rot('head', 2.2, 2.2, 35.4, 0.4, 0.4, 0.6)]),
    'light': ('flank', [rot('head', 0.9, -0.9, 33.4, 0.7, 0.55, 0.8), rot('thighR', 1.7, -1.5, 13.0, 0.4, 0.6, 1.0)]),
    'highlander': ('half', [rot('chest', 3.2, 1.6, 25.6, 0.4, 0.6, 0.9), rot('thighL', 1.6, 2.4, 12.6, 0.4, 0.6, 1.0)]),
    'rifleman': ('bones', [rot('pelvis', 1.9, 2.9, 15.8, 0.45, 0.6, 0.8)]),
    'sapper': ('half', [rot('chest', 2.8, -2.6, 22.4, 0.45, 0.6, 0.7), rot('armL', 0.4, 6.8, 28.0, 0.45, 0.45, 0.8)]),
    'officer': ('ribs', [rot('head', 2.2, -1.6, 35.4, 0.4, 0.4, 0.6), rot('thighR', 1.7, -1.5, 13.0, 0.4, 0.6, 1.0)]),
    'gunner-linstock': ('half', [rot('chest', 3.2, 1.6, 25.6, 0.4, 0.6, 0.9), rot('head', 0.9, -0.9, 33.4, 0.6, 0.5, 0.7)]),
    'gunner-rammer': ('ribs', [rot('thighL', 1.7, 2.4, 13.6, 0.45, 0.7, 1.1)]),
    'horse-gunner': ('flank', [rot('armR', 0.6, -5.8, 27.6, 0.45, 0.45, 0.8)]),
}
CAV_FLESH_BRITISH = {
    'heavy-dragoon': [rot('thighL', -0.7, 2.4, 33.8, 0.45, 0.7, 1.1)],
    'light-dragoon': [rot('head', -1.5, -0.9, 53.6, 0.6, 0.5, 0.7)],
    'hussar': [rot('chest', 0.8, 1.6, 45.8, 0.4, 0.6, 0.9)],
}


def line_variants(P, template, nation, base_kit_noroll=True):
    """The six undead line variants of a nation, made from its own line soldier's parts, as for the French:
    ribcage, torn flank, bandaged, fresh, forage cap and bare bones."""
    living = json.load(open(os.path.join(MODELS, 'napoleonic-' + nation + '-line.json'), encoding='utf8'))
    lp = living['parts']
    body, arms, legs, kit, hat = (lp[k] for k in ('body', 'arms', 'legs', 'kit', 'headgear'))
    B, A, L, K = P['body'][body], P['arms'][arms], P['legs'][legs], P['kit'][kit]
    P['body'][body + '-undead'] = rot_coat(B)
    P['body'][body + '-skeleton'] = skeleton_coat(B)
    P['body'][body + '-flank-R'] = flank_coat(B, 'R')
    P['arms'][arms + '-undead'] = rot_sleeves(A, 'R')
    P['arms'][arms + '-skeleton'] = rot_sleeves(A, 'RL')
    P['arms'][arms + '-bare-left'] = bare_upper_arms(rot_sleeves(A, 'L'), 'L')
    P['arms'][arms + '-bare-both'] = bare_upper_arms(rot_sleeves(A, 'RL'), 'RL')
    P['legs'][legs + '-undead'] = rot_legs(L, 'R')
    P['legs'][legs + '-undead-left'] = rot_legs(L, 'L')
    P['legs'][legs + '-skeleton'] = femur(rot_legs(L, 'RL'), 'L')
    P['legs'][legs + '-femurs'] = femur(femur(rot_legs(L, ''), 'L'), 'R')
    P['legs'][legs + '-bones'] = legs_bare(L)
    P['kit'][kit + '-undead'] = rot_pack(K)
    P['kit'][kit + '-skeleton'] = skeleton_pack(K)
    noroll = has_pack(K)
    if noroll:
        P['kit'][kit + '-skeleton-noroll'] = no_roll(P['kit'][kit + '-skeleton'])
    P['headgear'][hat + '-skeleton'] = skeleton_shako(P['headgear'][hat])
    sk, nr = kit + '-skeleton', kit + ('-skeleton-noroll' if noroll else '-skeleton')
    who = living['name'].split(' (')[0]
    variants = [
        ('', '', 'The coat hangs open on a bare ribcage and spine; both forearms and both shins are bone, the left thigh bone shows through torn trousers; a bare skull under a dented shako stripped of its plate; rotten flesh on the right thigh and left shoulder.',
         {'legs': legs + '-skeleton', 'body': body + '-skeleton', 'arms': arms + '-skeleton', 'head': 'skull-bare'},
         [rot('thighR', 1.75, -1.6, 13.4, 0.45, 0.8, 1.2), rot('armL', 0.5, 7.0, 28.6, 0.55, 0.45, 0.9), rot('chest', 2.7, -2.2, 23.0, 0.45, 0.6, 0.8), rot('head', 2.2, -1.6, 35.4, 0.4, 0.4, 0.6)]),
        ('-flank', 'torn flank', 'The coat still buttoned but torn open down his right flank, ribs seen from the side; the left sleeve gone at the shoulder, the whole arm bone; the jaw fallen away; a broken bayonet; rotten flesh at the neck and side.',
         {'legs': legs + '-undead-left', 'body': body + '-flank-R', 'arms': arms + '-bare-left', 'head': 'skull-jawless-rot', 'kit': kit + '-undead', 'weapon': 'musket-broken'},
         [rot('head', 0.9, -0.9, 33.4, 0.7, 0.55, 0.8), rot('chest', 2.8, -2.6, 22.4, 0.45, 0.6, 0.7), rot('armL', 0.4, 5.6, 26.6, 0.4, 0.45, 0.9)]),
        ('-bandage', 'bandaged', 'Bareheaded, a filthy bandage round his skull; the coat open on the ribcage; the right forearm bone; both trouser legs torn open on the thigh bones; rotten flesh on the ribs and the right hand.',
         {'legs': legs + '-femurs', 'body': body + '-skeleton', 'arms': arms + '-undead', 'head': 'skull-bare', 'headgear': 'bandage-undead'},
         [rot('chest', 3.15, 1.6, 25.2, 0.4, 0.75, 1.0), rot('foreR', 0.85, -5.8, 21.4, 0.5, 0.5, 0.8)]),
        ('-fresh', 'fresh', 'The freshest of the dead: rotten flesh still on his face and hands, the coat closed with only a few rents, one forearm and one shin down to the bone.',
         {'legs': legs + '-undead', 'body': body + '-undead', 'arms': arms + '-undead', 'head': 'skull-fresh', 'kit': kit + '-undead'},
         [rot('head', 0.9, -0.9, 33.4, 0.7, 0.55, 0.8), rot('handL', 0.9, 6.9, 18.2, 0.5, 0.4, 0.6), rot('thighL', 1.7, 2.4, 13.6, 0.45, 0.7, 1.1), rot('chest', 3.3, 2.0, 23.0, 0.35, 0.6, 0.8)]),
        ('-cap', 'forage cap', 'In his bloodied forage cap, the coat open on the ribs, the left sleeve gone at the shoulder, thigh bones through his trousers, his greatcoat roll lost and his bayonet snapped off short.',
         {'legs': legs + '-femurs', 'body': body + '-skeleton', 'arms': arms + '-bare-left', 'head': 'skull-bare', 'headgear': 'forage-cap-undead', 'kit': nr, 'weapon': 'musket-broken'},
         [rot('thighR', 1.75, -1.6, 13.4, 0.45, 0.8, 1.2), rot('head', 2.2, 2.2, 35.4, 0.4, 0.4, 0.6)]),
        ('-bones', 'bare bones', 'Nearly all bone: both sleeves gone at the shoulder, the coat open on the ribcage, trousers rotted off the thighs, a bare skull under a crushed shako; one last scrap of rotten flesh on the hip.',
         {'legs': legs + '-bones', 'body': body + '-skeleton', 'arms': arms + '-bare-both', 'head': 'skull-bare', 'kit': nr},
         [rot('pelvis', 1.9, 2.9, 15.8, 0.45, 0.6, 0.8), rot('thighR', 1.3, -1.45, 12.0, 0.35, 0.5, 0.8)]),
    ]
    out = []
    timelines = undead_timelines(template)
    for suffix, tag, look, parts, extra in variants:
        m = copy.deepcopy(living)
        m.update({
            'id': living['id'] + '-undead' + suffix, 'name': who + ' (undead' + (', ' + tag if tag else '') + ')',
            'credits': 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original design, undead after the uniforms of 1815',
            'text': 'An undead ' + who + ' of 1815, more skeleton than corpse, in his faded, torn uniform with a rusty musket. ' + look + ' He moves like the living with a lurch, a hanging head and a limp right arm, and collapses into a heap of bones and rags.',
            'parts': {**lp, 'kit': sk, 'headgear': hat + '-skeleton', **parts},
            'colours': undead_colours_of(living['colours']),
            'bones': [{'id': 'shako', 'parent': 'head', 'joint': [0.9, 0.5, 39]}],
            'extra': extra, 'timelines': timelines,
        })
        out.append(m)
    return out


def write_lib(path, lib):
    text = open(path, encoding='utf8').read()
    ascii_ = json.dumps(json.loads(text), indent=1, ensure_ascii=False) + '\n' != text
    with open(path, 'w', encoding='utf8') as f:
        f.write(json.dumps(lib, indent=1, ensure_ascii=ascii_) + '\n')


if __name__ == '__main__':
    main()
