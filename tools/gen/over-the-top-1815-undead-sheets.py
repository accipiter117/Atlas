#!/usr/bin/env python3
# Game sheets for the undead French and British in Over the Top: 1815 (December 2026).
#
#   python3 tools/gen/over-the-top-1815-undead-sheets.py
#
# Builds the battle's lighter sheets (see tools/gen/over-the-top-1815-sprites.md) for every undead
# unit the game could use: standard size, only the battle's animations, 8-frame animations doubled
# (a loop to 16 frames, a one-shot to 15, with its key frames and effects moved to match and its
# speed scaled so it lasts as long as before). Each sheet is laid out like the living one it stands
# in for and saved as lossless WebP in over-the-top-1815/sprites/undead/, with its layout in
# over-the-top-1815/undead-meta.js (window.UNDEAD_META, same format as meta.js). The game does not
# load them yet. Scratch models are written as zz-ott-* and removed again; the Forge's sheet index
# is put back as it was.
import copy, json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
FV = os.path.join(REPO, 'forge', 'voxel')
GAME = os.path.join(REPO, 'over-the-top-1815')

# game key: (undead model, living key it stands in for)
SHEETS = {
    'fr_line_ud': ('napoleonic-french-line-undead', 'fr_line'),
    'fr_line_ud_flank': ('napoleonic-french-line-undead-flank', 'fr_line'),
    'fr_line_ud_bandage': ('napoleonic-french-line-undead-bandage', 'fr_line'),
    'fr_line_ud_fresh': ('napoleonic-french-line-undead-fresh', 'fr_line'),
    'fr_line_ud_cap': ('napoleonic-french-line-undead-cap', 'fr_line'),
    'fr_line_ud_bones': ('napoleonic-french-line-undead-bones', 'fr_line'),
    'fr_gren_ud': ('napoleonic-french-grenadier-undead', 'fr_gren'),
    'fr_guard_ud': ('napoleonic-french-old-guard-undead', 'fr_guard'),
    'fr_volt_ud': ('napoleonic-french-voltigeur-undead', 'fr_volt'),
    'fr_off_ud': ('napoleonic-french-officer-undead', 'fr_off'),
    'fr_cav_ud': ('napoleonic-french-cuirassier-undead', 'fr_cav'),
    'fr_hus_ud': ('napoleonic-french-hussar-undead', 'fr_hus'),
    'fr_gun_ud': ('napoleonic-french-8pdr-undead', 'fr_gun'),
    'fr_ram_ud': ('napoleonic-french-gunner-rammer-undead', 'fr_ram'),
    'fr_lin_ud': ('napoleonic-french-gunner-linstock-undead', 'fr_lin'),
    'gb_line_ud': ('napoleonic-british-line-undead', 'gb_line'),
    'gb_line_ud_flank': ('napoleonic-british-line-undead-flank', 'gb_line'),
    'gb_line_ud_bandage': ('napoleonic-british-line-undead-bandage', 'gb_line'),
    'gb_line_ud_fresh': ('napoleonic-british-line-undead-fresh', 'gb_line'),
    'gb_line_ud_cap': ('napoleonic-british-line-undead-cap', 'gb_line'),
    'gb_line_ud_bones': ('napoleonic-british-line-undead-bones', 'gb_line'),
    'gb_high_ud': ('napoleonic-british-highlander-undead', 'gb_high'),
    'gb_rifle_ud': ('napoleonic-british-rifleman-undead', 'gb_rifle'),
    'gb_light_ud': ('napoleonic-british-light-undead', 'gb_light'),
    'gb_off_ud': ('napoleonic-british-officer-undead', 'gb_off'),
    'gb_cav_ud': ('napoleonic-british-heavy-dragoon-undead', 'gb_cav'),
    'gb_lcav_ud': ('napoleonic-british-light-dragoon-undead', 'gb_lcav'),
    'gb_gun_ud': ('napoleonic-british-9pdr-undead', 'gb_gun'),
    'gb_ram_ud': ('napoleonic-british-gunner-rammer-undead', 'gb_ram'),
    'gb_lin_ud': ('napoleonic-british-gunner-linstock-undead', 'gb_lin'),
}


def load(p):
    return json.load(open(p, encoding='utf8'))


def doubled(t, ms):
    """An animation of 8 frames or fewer at twice the frames, lasting as long as before."""
    t = copy.deepcopy(t)
    f = t['frames']
    if f > 8:
        return t, ms
    loop = t.get('loop', True) is not False
    f2 = 2 * f if loop else 2 * f - 1
    t['frames'] = f2
    if t.get('at'):
        t['at'] = [a * 2 for a in t['at']]
    if t.get('fx'):
        t['fx'] = {str(int(k) * 2): v for k, v in t['fx'].items()}
    return t, round(ms * f / f2)


def scratch(key, mid, anims):
    m = load(os.path.join(FV, 'models', mid + '.json'))
    tpl = load(os.path.join(FV, 'templates', m['template'] + '.json'))
    tl = {**tpl['timelines'], **(m.get('timelines') or {})}
    speeds = {**tpl.get('speeds', {}), **(m.get('speeds') or {})}
    m['timelines'], m['speeds'] = {}, {}
    for a in anims:
        m['timelines'][a], m['speeds'][a] = doubled(tl[a], speeds.get(a, 120))
    m.update({'id': 'zz-ott-' + key.replace('_', '-'), 'size': 'standard', 'hd': False, 'anims': anims})
    with open(os.path.join(FV, 'models', m['id'] + '.json'), 'w', encoding='utf8') as f:
        json.dump(m, f)
    return m['id']


def pack(key, sid, living):
    sh = load(os.path.join(FV, 'sheets', sid + '.json'))
    im = Image.open(os.path.join(FV, 'sheets', sh['image'])).convert('RGBA')
    rows = living['rows']
    blocks, meta, y = [], {}, 0
    for a, la in living['anims'].items():
        s = sh['anims'][a]
        w, h = s['frame']['w'], s['frame']['h']
        cols = s.get('cols')
        ncol = (max(cols) + 1) if cols else s['length']
        block = Image.new('RGBA', (ncol * w, len(rows) * h))
        for r, d in enumerate(rows):
            sr = sh['directions'].index(d)
            block.paste(im.crop((0, s['y'] + sr * h, ncol * w, s['y'] + (sr + 1) * h)), (0, r * h))
        meta[a] = {'ms': s['ms'], 'n': s['length'], 'loop': s['loop'], 'y': y, 'w': w, 'h': h, 'ox': s['origin']['x'], 'oy': s['origin']['y'], 'cols': cols}
        if (s['ms'], s['length'], s['loop']) != (la['ms'], la['n'], la['loop']):
            sys.exit(f'{key} {a}: {s["ms"]} ms x {s["length"]} does not match the living {la["ms"]} ms x {la["n"]}')
        blocks.append(block)
        y += block.height
    W = max(b.width for b in blocks)
    out = Image.new('RGBA', (W, y))
    yy = 0
    for b in blocks:
        out.paste(b, (0, yy)); yy += b.height
    os.makedirs(os.path.join(GAME, 'sprites', 'undead'), exist_ok=True)
    out.save(os.path.join(GAME, 'sprites', 'undead', key + '.webp'), 'WEBP', lossless=True, quality=100, method=6)
    return {'rows': rows, 'mirror': living.get('mirror', {}), 'anims': meta, 'size': [W, y], 'credits': sh.get('credits', '')}


def main():
    only = sys.argv[1:] or list(SHEETS)
    living = json.loads(open(os.path.join(GAME, 'meta.js'), encoding='utf8').read().split('=', 1)[1].rstrip().rstrip(';'))
    index = os.path.join(FV, 'sheets', 'index.json')
    keep = open(index, encoding='utf8').read()
    ids = {k: scratch(k, SHEETS[k][0], list(living[SHEETS[k][1]]['anims'])) for k in only}
    try:
        def render(sid):
            subprocess.run(['node', os.path.join(REPO, 'tools', 'gen', 'forge-voxel.mjs'), '--only', sid], cwd=REPO, check=True, capture_output=True)
        with ThreadPoolExecutor(2) as ex:
            list(ex.map(render, ids.values()))
        metaf = os.path.join(GAME, 'undead-meta.js')
        meta = json.loads(open(metaf, encoding='utf8').read().split('=', 1)[1].rstrip().rstrip(';')) if os.path.exists(metaf) else {}
        for k, sid in ids.items():
            meta[k] = pack(k, sid, living[SHEETS[k][1]])
            print(k, meta[k]['size'])
        with open(metaf, 'w', encoding='utf8') as f:
            f.write('// Undead French sheets for Over the Top: 1815, made by tools/gen/over-the-top-1815-undead-sheets.py. Not loaded by the game yet.\n')
            f.write('window.UNDEAD_META=' + json.dumps({k: meta[k] for k in sorted(meta)}) + ';\n')
    finally:
        for sid in ids.values():
            for p in (os.path.join(FV, 'models', sid + '.json'), os.path.join(FV, 'sheets', sid + '.json'), os.path.join(FV, 'sheets', sid + '.png')):
                if os.path.exists(p):
                    os.remove(p)
            shutil.rmtree(os.path.join(FV, 'sheets', 'hd', sid), ignore_errors=True)
            if os.path.exists(os.path.join(FV, 'sheets', 'hd', sid + '.json')):
                os.remove(os.path.join(FV, 'sheets', 'hd', sid + '.json'))
        with open(index, 'w', encoding='utf8') as f:
            f.write(keep)


if __name__ == '__main__':
    main()
