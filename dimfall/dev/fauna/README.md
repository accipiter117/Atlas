# Creatures
Sculpted here, in Python, and baked to two files the game loads.
- `kit.py`: the clay. Shapes that melt together, bones, skin painting, thinning, unwrapping.
- `hunters.py`, `rooted.py`, `small.py`: one function for each creature. `all.py` lists them by the game's names.
- `python3 dev/fauna/pack.py [names]` cuts them again (all, or only those named) and writes `art/fauna.webp` and `art/faunadata.js`.
- `python3 dev/fauna/look.py husk` shows one sculpture standing still. `python3 dev/fauna/pose.py "husk:run@1.5/30,8,3"` shows it moving, from the workshop's own code.
- Needs: numpy, scipy, scikit-image, xatlas, pyfqmr, pillow, playwright.
- Movement is in `faunapose.js`. The bone names there are the ones given in the sculptures.
- The night nurse is not one of these. Her look is settled: leave her alone.
