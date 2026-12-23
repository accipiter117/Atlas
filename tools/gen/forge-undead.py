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


def rot_pack(src):
    p = copy.deepcopy(src)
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


def undead_timelines(template):
    tl = copy.deepcopy(template['timelines'])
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
            if name in HANGING:
                scale(b, 'armR', 1, 0.3)               # the right arm hardly swings
                add(b, 'armR', [-6, 4, 0])             # and hangs a little out and forward
                if 'foreR' in b:
                    b['foreR'] = [r3(v * 0.2) if i < 3 else v for i, v in enumerate(b['foreR'])]
    # The deaths: he folds at the knees and collapses into a heap of bones and rags; the shako rolls away.
    base = template['timelines']['death']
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
            b = key.setdefault('bones', {})
            add(b, 'head', [10, -3, 5])             # the head lolls to one side, chin up so the skull shows
            add(b, 'shako', [6, -24, 0, -0.9, 0, 0.7])             # and the sagging shako sits askew
            if name in LOOPS:
                ph = 2 * math.pi * k / max(1, n)
                add(b, 'chest', [r3(4.5 * math.sin(ph)), 3, 0])     # a lurch from side to side, a stoop
                key['root'] = [r3(v) for v in (key.get('root', [0, 0, 0])[0], key.get('root', [0, 0, 0])[1] + 0.3 * math.sin(ph), key.get('root', [0, 0, 0])[2])]
                for leg in ('shinL', 'shinR'):
                    scale(b, leg, 1, 0.75)             # stiff knees
            if name in HANGING:
                scale(b, 'armR', 1, 0.3)               # the right arm hardly swings
                add(b, 'armR', [-6, 4, 0])             # and hangs a little out and forward
                if 'foreR' in b:
                    b['foreR'] = [r3(v * 0.2) if i < 3 else v for i, v in enumerate(b['foreR'])]
    # The deaths: he folds at the knees and collapses into a heap of bones and rags; the shako rolls away.
    base = template['timelines']['death']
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
    'snow': '#4a7660',         # the brass eagle plate gone green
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
    s = [R(0.9, 0.5, 38.6, 0.9, 0.5, 39.6, 2.95, '$'), CUT(R(0.9, 0.5, 38.4, 0.9, 0.5, 39.8, 2.4)),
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
    ascii_ = json.dumps(json.loads(text), indent=1, ensure_ascii=False) + '\n' != text
    with open(PARTS, 'w', encoding='utf8') as f:
        f.write(json.dumps(lib, indent=1, ensure_ascii=ascii_) + '\n')

    living = json.load(open(os.path.join(MODELS, 'napoleonic-french-line.json'), encoding='utf8'))
    template = json.load(open(TEMPLATE, encoding='utf8'))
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
         {'legs': 'trousers-white-gaiters-undead-left', 'body': 'habit-veste-flank-R', 'arms': 'sleeves-french-bare-left', 'head': 'skull-jawless-rot', 'kit': 'pack-french-undead'},
         [rot('head', 0.9, -0.9, 33.4, 0.7, 0.55, 0.8), rot('chest', 2.8, -2.6, 22.4, 0.45, 0.6, 0.7), rot('armL', 0.4, 5.6, 26.6, 0.4, 0.45, 0.9)]),
        ('napoleonic-french-line-undead-bandage', 'French line fusilier (undead, bandaged)',
         'Bareheaded, a filthy bandage round his skull; the coat open on the ribcage; the right forearm bone; both trouser legs torn open on the thigh bones above his gaiters; rotten flesh hanging on the ribs and the right hand.',
         {'legs': 'trousers-white-gaiters-femurs', 'body': 'habit-veste-skeleton', 'arms': 'sleeves-french-undead', 'head': 'skull-bare', 'headgear': 'bandage-undead'},
         [rot('chest', 3.15, 1.6, 25.2, 0.4, 0.75, 1.0), rot('foreR', 0.85, -5.8, 21.4, 0.5, 0.5, 0.8)]),
        ('napoleonic-french-line-undead-bones', 'French line fusilier (undead, bare bones)',
         'Nearly all bone: both sleeves gone at the shoulder, the coat open on the ribcage, both thigh bones and both shins bare, a bare skull under a crushed shako; one last scrap of rotten flesh on the hip.',
         {'legs': 'trousers-white-gaiters-bones', 'body': 'habit-veste-skeleton', 'arms': 'sleeves-french-bare-both', 'head': 'skull-bare'},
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

if __name__ == '__main__':
    main()
