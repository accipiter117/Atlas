#!/usr/bin/env python3
"""The map of what fits where:  python3 dimfall/dev/roadmap.py OUT/solids.json OUT/fits.json MAP.png   (fits.json comes from drive.py)"""
import json, sys
from PIL import Image, ImageDraw, ImageFont
from drive import solids, OFF, NAME
K = 5; X0, Z0 = -65, -50; W, H = 390*K, 390*K; PAD = 210
def font(n, b=0):
    try: return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if b else ''}.ttf", n)
    except OSError: return ImageFont.load_default()
def main(s, f, out):
    im = Image.new('RGB', (W+40, H+PAD), '#14150f'); d = ImageDraw.Draw(im); P = lambda x, z: (20+(x-X0)*K, PAD-20+(z-Z0)*K)
    for x0, z0, x1, z1, a, b, bar in solids(json.load(open(s))):
        if b < .5 or a > 1.5 or bar and b > 5: continue
        x0, x1 = max(x0, -65), min(x1, 325); z0, z1 = max(z0, -50), min(z1, 340)
        if x1 > x0 and z1 > z0: d.rectangle([*P(x0, z0), *P(x1, z1)], fill='#27434d' if bar else '#4a4b42' if b > 1.7 else '#35362f')
    BIG, SMALL = {'Speeder', 'Hoverbike', 'Crawler'}, {'Delivery wheel', 'Two-legged walker'}; COL = {'all': '#e9b44c', 'nowalk': '#5fb8c9', 'small': '#d9695f', 'foot': '#8d8f84'}
    for line, kind, ok, w in sorted(json.load(open(f)), key=lambda q: ['path', 'street', 'main'].index(q[1])):
        ok = set(ok); c = 'all' if len(ok) == 6 else 'nowalk' if BIG <= ok else 'small' if SMALL <= ok else 'foot'; d.line([P(*p) for p in line], fill=COL[c], width={'main': 20, 'street': 11, 'path': 5}[kind], joint='curve')
    for k, (ox, oz) in OFF.items():
        t = NAME[k]; F = font(24, 1); w = d.textlength(t, F); x, y = P(ox, oz + (-46 if oz == 0 else -62)); d.rectangle([x-w/2-8, y-3, x+w/2+8, y+31], fill='#14150f'); d.text((x-w/2, y), t, fill='#f2efe2', font=F)
    d.text((20, 18), 'What fits where', fill='#f2efe2', font=font(40, 1)); x = 20
    for c, t in (('all', 'All six machines'), ('nowalk', 'All but the four-legged walker'), ('small', 'Small ones only'), ('foot', 'On foot')):
        d.line([(x, 100), (x+50, 100)], fill=COL[c], width=14); d.text((x+62, 86), t, fill='#f2efe2', font=font(24)); x += 100 + d.textlength(t, font(24))
    d.text((20, 128), 'Thick: main road.  Medium: street.  Thin: lantern path.  Blue-grey: water.', fill='#b9b7a8', font=font(24)); im.save(out)
if __name__ == '__main__': main(*sys.argv[1:])
