"""Draw the Halvard Valley plan (docs/fps/halvard/layout.json) as top-down images.

Stage 1 of the large map build: paper maps Matthew can mark up. Three images:
  halvard-terrain.png       the valley: heights, water, roads, places, the out-of-bounds band
  halvard-conquest.png      Conquest east against west: bases, points, flank routes, small layout
  halvard-breakthrough.png  Breakthrough south against north: sectors, points, bases, push
A grid every 100 m (columns 1 to 8, rows 1 to 5) gives each square a name for notes.

Needs pycairo and numpy (dev only).  Run: python3 tools/fps-halvard-plan.py
"""

import json
import math
import os

import cairo
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'docs', 'fps', 'halvard')
L = json.load(open(os.path.join(OUT, 'layout.json')))

PW, PD, BAND = L['playable']['width'], L['playable']['depth'], L['band']
S = 1.6                      # pixels per metre
MARGIN_TOP, MARGIN_SIDE, LEGEND = 70, 30, 150
W = int((PW + 2 * BAND) * S) + 2 * MARGIN_SIDE
H = int((PD + 2 * BAND) * S) + MARGIN_TOP + LEGEND
LEGION, COALITION = (0.70, 0.15, 0.17), (0.18, 0.44, 0.72)


def px(x, z):
    """World metres to image pixels."""
    return MARGIN_SIDE + (x + BAND) * S, MARGIN_TOP + (z + BAND) * S


# ----- heights ---------------------------------------------------------------

def seg_dist(X, Z, path):
    """Distance from every grid point to a polyline."""
    d = np.full(X.shape, 1e9)
    for (ax, az), (bx, bz) in zip(path, path[1:]):
        vx, vz = bx - ax, bz - az
        t = np.clip(((X - ax) * vx + (Z - az) * vz) / (vx * vx + vz * vz), 0, 1)
        d = np.minimum(d, np.hypot(X - (ax + t * vx), Z - (az + t * vz)))
    return d


def bell(d, r):
    """1 at the centre, 0 at r, smooth between."""
    return np.where(d < r, 0.5 + 0.5 * np.cos(np.pi * np.clip(d / r, 0, 1)), 0.0)


def heights(X, Z):
    t = L['terrain']
    h = np.zeros(X.shape)
    for r in t['ridges']:
        h += r['height'] * bell(seg_dist(X, Z, r['path']), r['width'] / 2)
    for b in t['bumps']:
        h += b['height'] * bell(np.hypot(X - b['at'][0], Z - b['at'][1]), b['radius'])
    for p in t['pits']:
        h -= p['depth'] * bell(np.hypot(X - p['at'][0], Z - p['at'][1]), p['radius'])
    # Gentle rolls so hills are not perfect circles (fixed sine waves, the same every time).
    roll = (np.sin(X / 37 + Z / 53) + np.sin(X / 23 - Z / 31 + 1.7) * 0.7 + np.sin(Z / 19 + 0.4) * 0.4)
    h += roll * (0.6 + 0.12 * np.clip(h, 0, 20))
    rv = t['river']
    d = seg_dist(X, Z, rv['path'])
    fx, fz = rv['ford']['at']
    ford = bell(np.hypot(X - fx, Z - fz), rv['ford']['length'])
    bed = -rv['depth'] * (1 - ford) - rv['ford']['depth'] * ford
    half = rv['width'] / 2
    k = np.clip((d - half) / rv['bank'], 0, 1)
    k = k * k * (3 - 2 * k)
    h = np.where(d < half + rv['bank'], bed * (1 - k) + h * k, h)
    return h, d < half


def in_poly(X, Z, poly):
    inside = np.zeros(X.shape, bool)
    n = len(poly)
    for i in range(n):
        x1, z1 = poly[i]
        x2, z2 = poly[(i + 1) % n]
        cond = ((z1 > Z) != (z2 > Z)) & (X < (x2 - x1) * (Z - z1) / (z2 - z1 + 1e-9) + x1)
        inside ^= cond
    return inside


def relief_surface():
    """The ground coloured by height with light from the north-west."""
    w, d = int((PW + 2 * BAND) * S), int((PD + 2 * BAND) * S)
    xs = (np.arange(w) + 0.5) / S - BAND
    zs = (np.arange(d) + 0.5) / S - BAND
    X, Z = np.meshgrid(xs, zs)
    h, river = heights(X, Z)
    gz, gx = np.gradient(h, 1 / S)
    shade = np.clip(0.82 + (-gx * 0.6 - gz * 0.6) * 0.09, 0.45, 1.25)
    lo, hi = np.array([214, 178, 128]), np.array([150, 118, 88])
    t = np.clip(h / 28, 0, 1)[..., None]
    rgb = lo * (1 - t) + hi * t
    low = np.clip(-h / 6, 0, 1)[..., None]
    rgb = rgb * (1 - low) + np.array([170, 138, 98]) * low
    rgb *= shade[..., None]
    # Contours every 2 m, a little darker every 10 m.
    c2 = np.abs((h / 2) - np.round(h / 2)) < 0.05
    c10 = np.abs((h / 10) - np.round(h / 10)) < 0.03
    rgb[c2] *= 0.93
    rgb[c10 & (h > 1)] *= 0.85
    water = river | in_poly(X, Z, L['terrain']['reservoir']['polygon'])
    rgb[water] = np.array([92, 140, 176])
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    argb = np.zeros((d, w, 4), np.uint8)
    argb[..., 0], argb[..., 1], argb[..., 2], argb[..., 3] = rgb[..., 2], rgb[..., 1], rgb[..., 0], 255
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, d)
    buf = np.ndarray(shape=(d, surf.get_stride() // 4, 4), dtype=np.uint8, buffer=surf.get_data())
    buf[:, :w] = argb
    surf.mark_dirty()
    return surf


# ----- drawing helpers ---------------------------------------------------------

def line(c, path, width_m, rgb, alpha=1.0, dash=None, width_px=None):
    c.save()
    c.set_source_rgba(*rgb, alpha)
    c.set_line_width(width_px if width_px else width_m * S)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    if dash:
        c.set_dash(dash)
    c.move_to(*px(*path[0]))
    for p in path[1:]:
        c.line_to(*px(*p))
    c.stroke()
    c.restore()


def rect(c, x, z, w, d, fill=None, stroke=None, lw=1.2, rot=0):
    c.save()
    cx, cz = px(x + w / 2, z + d / 2)
    c.translate(cx, cz)
    c.rotate(rot)
    c.rectangle(-w * S / 2, -d * S / 2, w * S, d * S)
    if fill:
        c.set_source_rgba(*fill)
        c.fill_preserve() if stroke else c.fill()
    if stroke:
        c.set_source_rgba(*stroke)
        c.set_line_width(lw)
        c.stroke()
    c.restore()


def circle(c, x, z, r, fill=None, stroke=None, lw=1.2):
    c.save()
    c.new_path()
    c.arc(*px(x, z), r * S, 0, 2 * math.pi)
    if fill:
        c.set_source_rgba(*fill)
        c.fill_preserve() if stroke else c.fill()
    if stroke:
        c.set_source_rgba(*stroke)
        c.set_line_width(lw)
        c.stroke()
    c.restore()


def text(c, s, x, y, size=13, rgb=(0.12, 0.1, 0.08), bold=False, anchor='left', halo=True):
    c.save()
    c.select_font_face('Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(size)
    ext = c.text_extents(s)
    if anchor == 'middle':
        x -= ext.width / 2 + ext.x_bearing
    elif anchor == 'right':
        x -= ext.width + ext.x_bearing
    if halo:
        c.move_to(x, y)
        c.text_path(s)
        c.set_source_rgba(1, 0.97, 0.9, 0.85)
        c.set_line_width(3.5)
        c.stroke()
    c.move_to(x, y)
    c.set_source_rgb(*rgb)
    c.show_text(s)
    c.restore()


def label_at(c, s, x, z, size=13, bold=True, dz=0, rgb=(0.12, 0.1, 0.08)):
    X, Y = px(x, z)
    text(c, s, X, Y + dz * S, size=size, bold=bold, anchor='middle', rgb=rgb)


BUILD = (0.42, 0.40, 0.38, 1)
BUILD_EDGE = (0.2, 0.19, 0.18, 1)
WALL = (0.25, 0.24, 0.23, 1)


def place(c, p):
    x, z, w, d = p['rect']
    k = p['kind']
    if k == 'hq':
        col = LEGION if p['team'] == 0 else COALITION
        rect(c, x, z, w, d, fill=(*col, 0.10), stroke=(*col, 1), lw=4)
        gaps = {'north': (x + w / 2, z), 'south': (x + w / 2, z + d), 'east': (x + w, z + d / 2), 'west': (x, z + d / 2)}
        for e in p['exits']:
            gx, gz = gaps[e]
            circle(c, gx, gz, 6, fill=(0.95, 0.92, 0.85, 1))
        if p['team'] == 0:
            for i in range(3):
                rect(c, x + 12, z + 15 + i * 35, 40, 18, fill=BUILD, stroke=BUILD_EDGE)
            rect(c, x + 62, z + 40, 34, 50, fill=BUILD, stroke=BUILD_EDGE)
        else:
            for i in range(2):
                circle(c, x + 35, z + 35 + i * 60, 18, fill=(0.55, 0.55, 0.55, 1), stroke=BUILD_EDGE)
            rect(c, x + 65, z + 15, 34, 40, fill=BUILD, stroke=BUILD_EDGE)
            rect(c, x + 65, z + 75, 34, 40, fill=BUILD, stroke=BUILD_EDGE)
    elif k == 'quarry':
        for i, r in enumerate([40, 30, 20]):
            circle(c, 160, 120, r, stroke=(0.35, 0.28, 0.2, 0.8), lw=1.5)
        for i in range(3):
            rect(c, x + 95 + i * 14, z + 75, 11, 22, fill=BUILD, stroke=BUILD_EDGE)
        line(c, [[200, 125], [235, 105]], 2, (0.3, 0.3, 0.3))
        rect(c, x + 118, z + 15, 18, 12, fill=BUILD, stroke=BUILD_EDGE)
    elif k == 'uplink':
        rect(c, x + 15, z + 15, w - 30, d - 30, stroke=WALL, lw=2.5)
        circle(c, 625, 135, 5, fill=(0.2, 0.2, 0.2, 1))
        line(c, [[612, 135], [638, 135]], 1, (0.2, 0.2, 0.2), width_px=2)
        line(c, [[625, 122], [625, 148]], 1, (0.2, 0.2, 0.2), width_px=2)
        for dx, dz in [(30, 25), (80, 25), (30, 55), (85, 60)]:
            rect(c, x + dx, z + dz, 16, 12, fill=BUILD, stroke=BUILD_EDGE)
        circle(c, x + 100, z + 30, 7, fill=(0.6, 0.6, 0.62, 1), stroke=BUILD_EDGE)
    elif k == 'farms':
        for i in range(5):
            rect(c, x + 10 + i * 24, z + 10, 14, 55, fill=(0.72, 0.85, 0.8, 1), stroke=(0.3, 0.45, 0.42, 1))
        for i in range(3):
            circle(c, x + 25 + i * 30, z + 77, 5, fill=(0.6, 0.6, 0.62, 1), stroke=BUILD_EDGE)
    elif k == 'refinery':
        for i in range(3):
            for j in range(2):
                circle(c, x + 20 + i * 26, z + 22 + j * 30, 10, fill=(0.66, 0.66, 0.68, 1), stroke=BUILD_EDGE)
        rect(c, x + 90, z + 8, 38, 30, fill=BUILD, stroke=BUILD_EDGE)
        rect(c, x + 90, z + 50, 38, 30, fill=BUILD, stroke=BUILD_EDGE)
        line(c, [[x + 10, z + 80], [x + 130, z + 80]], 1, (0.3, 0.3, 0.3), width_px=2)
        line(c, [[x + 85, z + 10], [x + 85, z + 80]], 1, (0.3, 0.3, 0.3), width_px=2)
        for i in range(2):
            circle(c, x + 60 + i * 12, z + 84, 2.5, fill=(0.15, 0.15, 0.15, 1))
    elif k == 'dam':
        rect(c, x, z + 4, w, 10, fill=(0.62, 0.6, 0.57, 1), stroke=WALL, lw=2)
        rect(c, x - 20, z - 6, 22, 22, fill=BUILD, stroke=BUILD_EDGE)
        rect(c, x + w - 2, z - 6, 20, 18, fill=BUILD, stroke=BUILD_EDGE)
        for i in range(4):
            rect(c, x + 40 + i * 13, z + 14, 7, 7, fill=(0.75, 0.85, 0.95, 1))
    elif k == 'town':
        streets = [(x + 15, z + 10), (x + 70, z + 10), (x + 125, z + 10), (x + 150, z + 10)]
        for bx in [x + 8, x + 40, x + 72, x + 128, x + 160]:
            for bz in [z + 10, z + 40, z + 85, z + 110]:
                if abs(bx + 14 - 400) < 24:
                    continue
                if abs(bz + 10 - 255) < 10:
                    continue
                rect(c, bx, bz, 26, 18, fill=BUILD, stroke=BUILD_EDGE)
        circle(c, 450, 225, 6, fill=(0.55, 0.55, 0.6, 1), stroke=BUILD_EDGE, lw=2)
        line(c, [[385, 255], [415, 255]], 11, (0.5, 0.48, 0.45))
        _ = streets
    elif k == 'railyard':
        for dz in [-6, 6]:
            line(c, [[x, 445 + dz], [x + 70, 445 + dz]], 1, (0.25, 0.25, 0.25), width_px=2)
            line(c, [[x + 110, 445 + dz], [x + w, 445 + dz]], 1, (0.25, 0.25, 0.25), width_px=2)
        rect(c, x + 5, z + 5, 40, 18, fill=BUILD, stroke=BUILD_EDGE)
        rect(c, x + w - 45, z + 5, 40, 18, fill=BUILD, stroke=BUILD_EDGE)
        for i in range(4):
            rect(c, x + 8 + i * 15, 437, 12, 5, fill=(0.5, 0.3, 0.2, 1))
            rect(c, x + w - 68 + i * 15, 453, 12, 5, fill=(0.3, 0.35, 0.45, 1))
    elif k == 'wreck':
        rect(c, x, z, w, d, fill=(0.35, 0.33, 0.32, 1), stroke=(0.15, 0.15, 0.15, 1), rot=0.35 if x < 400 else -0.35)
        circle(c, x + (8 if x < 400 else w - 8), z + d + 6, 6, fill=(0.3, 0.28, 0.27, 0.8))


def outcrops(c):
    for x, z, r in L['outcrops']:
        c.save()
        pts = []
        for i in range(7):
            a = i / 7 * 2 * math.pi
            rr = r * (0.75 + 0.25 * math.sin(i * 2.3 + x))
            pts.append(px(x + math.cos(a) * rr, z + math.sin(a) * rr * 0.8))
        c.move_to(*pts[0])
        for p in pts[1:]:
            c.line_to(*p)
        c.close_path()
        c.set_source_rgba(0.5, 0.45, 0.4, 1)
        c.fill_preserve()
        c.set_source_rgba(0.25, 0.22, 0.2, 1)
        c.set_line_width(1)
        c.stroke()
        c.restore()


def roads(c):
    for r in L['roads']:
        k = r['kind']
        if k == 'road':
            line(c, r['path'], r['width'] + 2, (0.35, 0.33, 0.3), 0.9)
            line(c, r['path'], r['width'], (0.55, 0.53, 0.5), 1)
            line(c, r['path'], 0.4, (0.9, 0.85, 0.6), 0.9, dash=[10, 10], width_px=1.2)
        elif k == 'track':
            line(c, r['path'], r['width'] + 2, (0.38, 0.27, 0.16), 0.9)
            line(c, r['path'], r['width'], (0.78, 0.63, 0.43), 1)
        elif k == 'trail':
            line(c, r['path'], 2, (0.35, 0.25, 0.15), 0.9, dash=[3, 6], width_px=2.5)
        elif k == 'rail':
            line(c, r['path'], 6, (0.42, 0.38, 0.33), 0.9)
            line(c, r['path'], 1, (0.18, 0.18, 0.18), 1, width_px=2)
            line(c, r['path'], 3.5, (0.18, 0.18, 0.18), 1, dash=[2, 6])


def band(c):
    """The out-of-bounds band: hatched and dimmed, with the perimeter fence along the playable edge."""
    c.save()
    x0, y0 = px(-BAND, -BAND)
    x1, y1 = px(PW + BAND, PD + BAND)
    ix0, iy0 = px(0, 0)
    ix1, iy1 = px(PW, PD)
    c.rectangle(x0, y0, x1 - x0, y1 - y0)
    c.rectangle(ix1, iy0, ix0 - ix1, iy1 - iy0)
    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    c.set_source_rgba(0.25, 0.22, 0.2, 0.42)
    c.fill()
    c.restore()
    c.save()
    c.rectangle(x0, y0, x1 - x0, y1 - y0)
    c.rectangle(ix1, iy0, ix0 - ix1, iy1 - iy0)
    c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    c.clip()
    c.set_source_rgba(0.1, 0.08, 0.07, 0.22)
    c.set_line_width(1.5)
    for i in range(-1200, 2600, 18):
        c.move_to(x0 + i, y0)
        c.line_to(x0 + i + (y1 - y0), y1)
    c.stroke()
    c.restore()
    c.save()
    c.rectangle(ix0, iy0, ix1 - ix0, iy1 - iy0)
    c.set_source_rgba(0.75, 0.12, 0.1, 0.95)
    c.set_line_width(3)
    c.set_dash([14, 6])
    c.stroke()
    c.restore()
    text(c, 'Perimeter fence, minefield signs, sensor pylons', ix0 + 8, iy0 - 8, size=12, rgb=(0.55, 0.08, 0.06))
    text(c, 'Out of bounds: mountains and the land beyond the fence (10 s warning)', x1 - 10, y1 - 10, size=12, rgb=(0.95, 0.92, 0.85), halo=False, anchor='right')


def grid(c):
    for i in range(0, PW + 1, 100):
        X, Y0 = px(i, 0)
        _, Y1 = px(i, PD)
        c.set_source_rgba(0.1, 0.1, 0.1, 0.25)
        c.set_line_width(1)
        c.move_to(X, Y0)
        c.line_to(X, Y1)
        c.stroke()
    for j in range(0, PD + 1, 100):
        X0, Y = px(0, j)
        X1, _ = px(PW, j)
        c.move_to(X0, Y)
        c.line_to(X1, Y)
        c.stroke()
    for i in range(PW // 100):
        X, Y = px(i * 100 + 50, -BAND)
        text(c, f'col {i + 1}', X, Y - 6, size=12, anchor='middle', rgb=(0.2, 0.2, 0.2))
    for j in range(PD // 100):
        X, Y = px(-BAND, j * 100 + 54)
        text(c, f'row {j + 1}', X + 4, Y, size=12, rgb=(0.95, 0.92, 0.85), halo=False)


def base_map(c, labels=True, dim=0.0, skip=()):
    c.set_source_rgb(0.97, 0.95, 0.9)
    c.paint()
    c.set_source_surface(relief, *px(-BAND, -BAND))
    c.paint()
    roads(c)
    outcrops(c)
    for p in L['places']:
        if p['kind'] not in skip:
            place(c, p)
    band(c)
    grid(c)
    if dim:
        x0, y0 = px(-BAND, -BAND)
        x1, y1 = px(PW + BAND, PD + BAND)
        c.rectangle(x0, y0, x1 - x0, y1 - y0)
        c.set_source_rgba(1, 0.98, 0.94, dim)
        c.fill()
    if labels:
        names = {
            'quarry': (175, 80), 'uplink': (620, 90), 'farms': (197, 425), 'refinery': (602, 425), 'dam': (400, 85),
            'town': (400, 188), 'railyard': (400, 475), 'wreck-west': (292, 155), 'wreck-east': (508, 155),
            'legion-hq': (65, 180), 'coalition-hq': (735, 180),
        }
        for p in L['places']:
            if p['id'] in names:
                label_at(c, p['name'], *names[p['id']], size=13)
        label_at(c, 'Reservoir', 400, 50, size=12, bold=False)
        label_at(c, 'North ridge', 160, 20, size=12, bold=False)
        label_at(c, 'Southern plain', 250, 490, size=12, bold=False)
        label_at(c, 'Rail line', 760, 440, size=11, bold=False)


def scale_and_north(c):
    X, Y = px(PW + BAND - 130, PD + BAND + 30)
    c.set_source_rgb(0.15, 0.15, 0.15)
    c.set_line_width(3)
    c.move_to(X, Y)
    c.line_to(X + 100 * S, Y)
    c.stroke()
    for k in range(3):
        c.move_to(X + k * 50 * S, Y - 5)
        c.line_to(X + k * 50 * S, Y + 5)
        c.stroke()
    text(c, '0', X, Y + 20, size=11, anchor='middle', halo=False)
    text(c, '100 m', X + 100 * S, Y + 20, size=11, anchor='middle', halo=False)
    nx, ny = px(PW + BAND - 30, -BAND + 40)
    c.move_to(nx, ny - 22)
    c.line_to(nx - 9, ny + 6)
    c.line_to(nx + 9, ny + 6)
    c.close_path()
    c.set_source_rgb(0.15, 0.15, 0.15)
    c.fill()
    text(c, 'N', nx, ny + 24, size=14, bold=True, anchor='middle', rgb=(0.95, 0.92, 0.85), halo=False)


def legend_box(c, title, lines):
    y0 = H - LEGEND + 18
    text(c, title, MARGIN_SIDE, MARGIN_TOP - 30, size=22, bold=True, halo=False)
    for i, (sw, s) in enumerate(lines):
        col, row = i % 2, i // 2
        X = MARGIN_SIDE + col * (W - 2 * MARGIN_SIDE) / 2
        Y = y0 + row * 24
        if sw:
            sw(c, X + 12, Y - 5)
        text(c, s, X + 32, Y, size=13, halo=False)


def sw_line(rgb, width, dash=None):
    def f(c, x, y):
        c.save()
        c.set_source_rgb(*rgb)
        c.set_line_width(width)
        if dash:
            c.set_dash(dash)
        c.move_to(x - 10, y)
        c.line_to(x + 10, y)
        c.stroke()
        c.restore()
    return f


def sw_box(rgb, alpha=1):
    def f(c, x, y):
        c.rectangle(x - 9, y - 7, 18, 14)
        c.set_source_rgba(*rgb, alpha)
        c.fill()
    return f


def sw_dot(rgb):
    def f(c, x, y):
        c.arc(x, y, 8, 0, 2 * math.pi)
        c.set_source_rgb(*rgb)
        c.fill()
    return f


def point(c, p, col=(0.1, 0.45, 0.38), label=None):
    x, z = p['at']
    circle(c, x, z, p['r'], fill=(*col, 0.18), stroke=(*col, 1), lw=3)
    circle(c, x, z, 9, fill=(*col, 1))
    X, Y = px(x, z)
    text(c, p['id'], X, Y + 5, size=13, bold=True, anchor='middle', rgb=(1, 1, 1), halo=False)
    if label:
        text(c, label, X, Y - p['r'] * S - 8, size=13, bold=True, anchor='middle')


def hq_marker(c, x, z, col, s):
    X, Y = px(x, z)
    c.save()
    c.translate(X, Y)
    c.move_to(0, -16)
    c.line_to(15, 0)
    c.line_to(0, 16)
    c.line_to(-15, 0)
    c.close_path()
    c.set_source_rgb(*col)
    c.fill_preserve()
    c.set_source_rgb(1, 1, 1)
    c.set_line_width(2)
    c.stroke()
    c.restore()
    text(c, s, X, Y + 32, size=13, bold=True, anchor='middle', rgb=col)


def arrow(c, path, rgb, width=4, dash=None):
    line(c, path, 1, rgb, 0.9, dash=dash, width_px=width)
    (ax, az), (bx, bz) = path[-2], path[-1]
    X, Y = px(bx, bz)
    ang = math.atan2((bz - az), (bx - ax))
    c.save()
    c.translate(X, Y)
    c.rotate(ang)
    c.move_to(4, 0)
    c.line_to(-12, -8)
    c.line_to(-12, 8)
    c.close_path()
    c.set_source_rgb(*rgb)
    c.fill()
    c.restore()


def save(surf, name):
    surf.write_to_png(os.path.join(OUT, name))
    print('wrote', name)


# ----- the three sheets -------------------------------------------------------

relief = relief_surface()

# 1. Terrain and places
surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
c = cairo.Context(surf)
base_map(c)
scale_and_north(c)
legend_box(c, 'Halvard Valley: the ground (800 x 500 m playable)', [
    (sw_line((0.55, 0.53, 0.5), 7), 'Road (sealed, for every vehicle)'),
    (sw_line((0.6, 0.45, 0.28), 6), 'Dirt track (buggies, quad bikes, tanks)'),
    (sw_line((0.35, 0.25, 0.15), 2.5, [3, 6]), 'Ridge trail: the northern flank on foot or jetpack'),
    (sw_line((0.18, 0.18, 0.18), 2, [2, 4]), 'Rail line on an embankment (cover across the south)'),
    (sw_box((0.36, 0.55, 0.69)), 'River (wades only at the ford), reservoir behind the dam'),
    (sw_box((0.42, 0.40, 0.38)), 'Buildings (rough footprints; enterable ones come later)'),
    (sw_box((0.5, 0.45, 0.4)), 'Rock outcrops (cover; break long sight lines)'),
    (None, 'Shading and contour lines show height: every 2 m, darker every 10 m. Ridges and plateaus reach 13 to 30 m.'),
])
save(surf, 'halvard-terrain.png')

# 2. Conquest
cq = L['modes']['conquest']
surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
c = cairo.Context(surf)
base_map(c, labels=False, dim=0.35)
sa = cq['small']['area']
rect(c, sa[0], sa[1], sa[2], sa[3], stroke=(0.15, 0.15, 0.15, 0.9), lw=2.5)
text(c, 'Small layout (16 a side and under): this strip, points C D E', *px(sa[0] + 6, sa[1] + 14), size=12)
arrow(c, [[120, 175], [220, 70], [400, 25], [520, 40]], LEGION, 4, dash=[10, 7])
arrow(c, [[680, 325], [580, 420], [400, 465], [280, 455]], COALITION, 4, dash=[10, 7])
text(c, 'Flank over the ridge', *px(150, 75), size=12, bold=True, rgb=LEGION)
text(c, 'Flank along the rail line', *px(560, 470), size=12, bold=True, rgb=COALITION)
for p in cq['points']:
    point(c, p, label=f"{p['id']} {p['name']}")
hq_marker(c, *cq['hq']['0'], LEGION, 'Legion HQ')
hq_marker(c, *cq['hq']['1'], COALITION, 'Coalition HQ')
hq_marker(c, *cq['small']['hq']['0'], LEGION, '')
hq_marker(c, *cq['small']['hq']['1'], COALITION, '')
scale_and_north(c)
edge_gap = round(min(min(p['at'][0], PW - p['at'][0], p['at'][1], PD - p['at'][1]) for p in cq['points']))
dist = []
for p in cq['points']:
    a = math.hypot(p['at'][0] - cq['hq']['0'][0], p['at'][1] - cq['hq']['0'][1])
    b = math.hypot(p['at'][0] - cq['hq']['1'][0], p['at'][1] - cq['hq']['1'][1])
    dist.append(f"{p['id']} {round(a)}/{round(b)}")
legend_box(c, 'Halvard Valley: Conquest, Legion (west) against Coalition (east)', [
    (sw_dot((0.1, 0.45, 0.38)), 'Seven points: A and F high ground, B and G open ground, C D E the river crossings'),
    (sw_dot(LEGION), 'Bases: safe behind a bluff, three exits each; enemies inside get the countdown'),
    (sw_line(LEGION, 4, [10, 7]), f'Flank routes: the edges are quiet, every point at least {edge_gap} m from the fence'),
    (sw_line((0.15, 0.15, 0.15), 2.5), 'Small layout strip, its bases are the two outposts (diamonds without names)'),
    (None, 'Walking distance in a straight line from each base, Legion / Coalition (m):'),
    (None, '   '.join(dist)),
])
save(surf, 'halvard-conquest.png')

# 3. Breakthrough
bt = L['modes']['breakthrough']
surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
c = cairo.Context(surf)
base_map(c, labels=False, dim=0.35, skip=('hq',))
ramp = [(0.75, 0.45, 0.1), (0.65, 0.3, 0.45), (0.25, 0.45, 0.65), (0.2, 0.5, 0.3)]
for i, s in enumerate(bt['sectors']):
    x, z, w, d = s['area']
    inset = i * 4
    c.save()
    c.set_dash([[], [14, 6], [4, 5], [20, 5, 4, 5]][i])
    X0, Y0 = px(x, z)
    c.rectangle(X0 + inset, Y0 + inset, w * S - 2 * inset, d * S - 2 * inset)
    c.set_source_rgba(*ramp[i], 0.95)
    c.set_line_width(3)
    c.stroke()
    c.restore()
    # Name in the frame's lower-left corner for the southern sectors, upper-left for the rest.
    if i < 2:
        text(c, f"Sector {i + 1}: {s['name']}", X0 + inset + 8, Y0 + d * S - inset - 10 - i * 18, size=13, bold=True, rgb=ramp[i])
    else:
        text(c, f"Sector {i + 1}: {s['name']}", X0 + inset + 8, Y0 + inset + 20, size=13, bold=True, rgb=ramp[i])
    for p in s['points']:
        point(c, p, col=ramp[i], label=p['name'])
ah, dh = bt['hq']['attackers'], bt['hq']['defenders']
hq_marker(c, *ah, LEGION, 'Attackers land here (Legion)')
hq_marker(c, *dh, COALITION, 'Defenders\' base (Coalition)')
arrow(c, [[400, 540], [400, 470]], LEGION, 6)
arrow(c, [[400, 395], [400, 300]], LEGION, 6)
arrow(c, [[380, 210], [380, 130]], LEGION, 6)
scale_and_north(c)
legend_box(c, 'Halvard Valley: Breakthrough, the Legion attacks north up the valley', [
    (sw_line(ramp[0], 3), 'Sector 1: rail yard and ford depot (two points)'),
    (sw_line(ramp[1], 3, [14, 6]), 'Sector 2: farms and refinery, 410 m apart: split up or roll them up'),
    (sw_line(ramp[2], 3, [4, 5]), 'Sector 3: the colony town, market square and water tower'),
    (sw_line(ramp[3], 3, [20, 5, 4, 5]), 'Sector 4: quarry, dam and uplink (three points, the last stand)'),
    (sw_dot(LEGION), 'Both bases sit in the out-of-bounds band, which opens for this mode'),
    (None, 'Each coloured frame is that sector\'s play area: it narrows the fight to the front.'),
])
save(surf, 'halvard-breakthrough.png')
