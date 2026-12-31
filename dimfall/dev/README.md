# Dimfall: test tools

Python 3 with Playwright and its Chromium, plus Node for one check. Pillow makes the picture sheets.

- `checks.py`: the short standing checks. Run it before any update goes out.
- `run.py NAME`: run a scene from `scenes/` and take its pictures. `stealth`, `walls` and `photo` are there to copy from.
- `closet.py LIST.json [OUT.jpg]`: close pictures of clothes, hats, hair and lights at the mirror, from any side and from above.
- `speed.py FOLDER [FOLDER]`: logic time and draw calls, to compare two versions.
- `make_test.py FOLDER`: make the test build.
- `landmask.py`: rebuild `landmask.js` after buildings move.

## The workshop
`python3 dimfall/dev/workshop/build.py [folder]` gathers every model the game owns on one page: creatures, machines, weapons and items, each made by the game's own code, with their movements, sliders and notes. The night nurse (`nurse.js`, `nursewalk.js`, `nursesound.js` in the game folder) lives there until she is agreed. She is not in `index.html`. To add something, give `entries.js` one more `add({ ... open() { ... } })`.
