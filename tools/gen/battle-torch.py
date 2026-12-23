#!/usr/bin/env python3
# A flickering torch on a pole, for both battle games: python3 tools/gen/battle-torch.py
# Twelve frames side by side, each 22 by 62 pixels, the foot of the pole at (11, 60). The flame is a small fire
# simulation run on a loop: heat rises from the head of the torch, drifts and cools, and each pixel's heat picks its
# colour. The glow is added by the game, so the sheet itself is crisp pixels only. Original art, MIT.
import math, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
N, W, H = 12, 22, 62
RAMP = [(0.16, (120, 24, 10, 150)), (0.28, (190, 44, 12, 255)), (0.44, (236, 98, 20, 255)), (0.62, (252, 158, 38, 255)), (0.8, (255, 214, 96, 255)), (0.94, (255, 246, 196, 255))]
sheet = Image.new('RGBA', (N * W, H))
for f in range(N):
    p = f / N * 2 * math.pi
    im = Image.new('RGBA', (W, H)); px = im.load()
    for y in range(24, 61):  # the pole: ash wood, lit from the top left
        px[10, y] = (138, 104, 62, 255); px[11, y] = (92, 66, 38, 255)
        if y % 9 == 4: px[10, y] = (112, 82, 48, 255)
    for y in range(18, 25):  # the head: pitch-soaked rag bound with iron
        for x in range(8, 14):
            if (x in (8, 13)) and y in (18, 24): continue
            c = (58, 44, 32) if (x + y) % 3 else (84, 62, 40)
            if y in (20, 23): c = (112, 108, 100) if x < 11 else (70, 68, 64)
            px[x, y] = c + (255,)
    for y in range(0, 21):
        up = (20 - y) / 20  # 0 at the head, 1 at the tip
        sway = math.sin(p + up * 4.2) * 2.6 * up + math.sin(2 * p - up * 7) * 1.1 * up
        for x in range(W):
            d = abs(x + .5 - 11 - sway)
            wide = 4.4 * (1 - up) ** .75 * (1 + .16 * math.sin(p * 2 + up * 9)) + .5
            tall = 1 - up * (1.02 + .16 * math.sin(p + 1) + .08 * math.sin(3 * p))
            heat = (1 - d / wide) * .75 + tall * .5 - .18 if d < wide and tall > 0 else 0
            # a tongue that breaks off and floats up, twice in the loop
            t = (f / N * 2 + .3) % 1; ty, tx = 9 - t * 10, 11 + math.sin(p + 2) * 3
            heat = max(heat, (1 - math.hypot((x + .5 - tx) * 1.1, (y - ty) * .7) / (2.4 * (1 - t) + .2)) * .75)
            col = None
            for lim, c in RAMP:
                if heat > lim: col = c
            if col: px[x, y] = col
    sheet.paste(im, (f * W, 0))
for g in ('not-so-fragile-antiquity', 'over-the-top-1815'):
    sheet.save(os.path.join(ROOT, g, 'sprites', 'torch.webp'), lossless=True)
sheet.resize((N * W * 5, H * 5), 0).save('/tmp/torch.png')
print('torch.webp written')
