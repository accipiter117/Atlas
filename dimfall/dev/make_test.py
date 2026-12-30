#!/usr/bin/env python3
"""Make the test build from this folder:  python3 dimfall/dev/make_test.py /tmp/dimfall_test
Same game, but its title says so and its saves are kept apart (BUILD_TAG). Leaves out dev/, notes/ and the README."""
import os, shutil, sys
G = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = sys.argv[1]; shutil.rmtree(out, ignore_errors=True)
shutil.copytree(G, out, ignore=shutil.ignore_patterns("dev", "notes", "README.md", "blades.js", "__pycache__")); p = out + "/index.html"; h = open(p).read()
for a, b in [("<title>Dimfall</title>", "<title>Dimfall test version</title>"), ('<button class="go" id="cont" hidden>', '<p class="tag">Test version. Its saves are kept apart from the main game.</p><button class="go" id="cont" hidden>'), ('<script src="vendor/three.min.js"></script>', '<script>window.BUILD_TAG = "-test";</script><script src="vendor/three.min.js"></script>')]:
    assert h.count(a) == 1, a; h = h.replace(a, b)
open(p, "w").write(h); print(out, sum(len(f) for _, _, f in os.walk(out)), "files")
