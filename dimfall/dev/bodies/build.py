"""Builds the page for bodies: the character creator, the crowd, and the bodies that are not a man in a coat. It uses the game's own files.
python3 dev/bodies/build.py [out folder]"""
import os, shutil, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/bodies'; tmp = out + '/.shop'
os.makedirs(out, exist_ok=True); subprocess.run([sys.executable, os.path.join(here, '..', 'workshop', 'build.py'), tmp], check=True)
for n in ['game.js', 'stage.js', 'three.min.js']: shutil.move(os.path.join(tmp, n), os.path.join(out, n))
shutil.rmtree(tmp)
for n in ['index.html', 'bodies.js']: shutil.copy(os.path.join(here, n), out)
print(sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024, 'KB')
