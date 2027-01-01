"""Builds the Dimfall workshop: every model the game owns, on one page, from the game's own files.
python3 dev/workshop/build.py [out folder]"""
import json, re, sys, os, shutil
here = os.path.dirname(os.path.abspath(__file__)); game = os.path.dirname(os.path.dirname(here)); out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/workshop'
os.makedirs(out, exist_ok=True)
names = re.findall(r'src="([\w./-]+\.js)(?:\?[^"]*)?"', open(game + '/index.html').read())
skip = {'main.js'}
own = [n for n in names if n not in skip and 'three' not in n]
for n in ['nurse.js', 'nursespill.js', 'nursewalk.js', 'nursesound.js']: # made here first: not in the game until they are agreed
    if n not in own and os.path.exists(os.path.join(game, n)): own.append(n)
# each file keeps a script of its own, because the game's files check for each other as they load
js = 'for (const [n, s] of ' + json.dumps([[n, open(os.path.join(game, n)).read()] for n in own], ensure_ascii=False) + ") { const e = document.createElement('script'); e.textContent = s + '\\n//# sourceURL=' + n; document.head.appendChild(e); }"
open(out + '/game.js', 'w').write(js)
three = [n for n in names if 'three' in n]
for n in three: shutil.copy(os.path.join(game, n), out + '/' + os.path.basename(n))
for n in os.listdir(here):
    if n.endswith(('.js', '.html', '.css')): shutil.copy(os.path.join(here, n), out + '/' + n)
shutil.copytree(os.path.join(game, 'art'), out + '/art', dirs_exist_ok=True) # pictures of the armour
print(len(own), 'files', three, sum(os.path.getsize(out + '/' + f) for f in os.listdir(out) if os.path.isfile(out + '/' + f)) // 1024, 'KB')
