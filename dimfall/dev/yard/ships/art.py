#!/usr/bin/env python3
"""Lettering and dirt for each hull (art/liv_*.webp) and the rooms painted behind the windows (art/rooms.webp).  python3 ships/art.py [tug diver yacht lander rooms]
Drawn in metres. Right and left: x is how far along as you read it, y is the height. Top: x is from bow to stern, y from left to right."""
import sys, os, io, base64
from PIL import Image
from playwright.sync_api import sync_playwright
H = os.path.dirname(os.path.abspath(__file__)); OUT = H + '/../art/'
LIB = open(H + '/art.js').read(); want = sys.argv[1:] or ['rooms', 'tug', 'diver', 'yacht', 'lander']
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(); g.on('pageerror', lambda e: print('ERROR', e)); g.set_content('<canvas id=c></canvas>'); g.add_script_tag(content=LIB)
    for n in want:
        u = g.evaluate('async n=>{await document.fonts.ready;return draw(n)}', n)
        if not u: print(n, 'not drawn'); continue
        im = Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))); f = OUT + ('rooms' if n == 'rooms' else 'liv_' + n) + '.webp'; (im.convert('RGB') if n == 'rooms' else im).save(f, quality=84 if n == 'rooms' else 80, method=6, **({} if n == 'rooms' else dict(alpha_quality=70, exact=False))); print(n, im.size, os.path.getsize(f) // 1024, 'KB'); bg = Image.new('RGB', im.size, (120, 112, 100)); bg.paste(im, (0, 0), im if im.mode == 'RGBA' else None); bg.save(f'/tmp/dimfall/art_{n}.jpg')
    b.close()
