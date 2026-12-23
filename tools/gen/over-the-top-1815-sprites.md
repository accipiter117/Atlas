# Rebuilding the Over the Top: 1815 sprites

The battle uses lighter sheets than the Forge's own: standard size (not hd), only the animations
it plays, and 8-frame animations doubled to 16 frames (one-shots with `at` and `fx` frame numbers
doubled, `speeds` scaled so each animation lasts as long as before).

1. In a scratch copy of the repo, trim `forge/voxel/templates/line-infantry.json`,
   `line-cavalry.json` and `field-gun.json` to: idle, march, walk, run, fire, fire-kneel, reload,
   bayonet, command, sword-slash, load, ram, sponge, fire-gun, death, death-back (infantry);
   idle, trot, gallop, charge, sword-slash, death-fall (cavalry); idle, walk, fire, death (guns).
   Double the frames as above. Set each model used to `"size": "standard", "hd": false` and trim
   its own `anims` and `timelines` the same way.
2. Render: `node tools/gen/forge-voxel.mjs --only <ids>` (about 25 seconds a unit). British:
   line, highlander, rifleman, officer, heavy-dragoon, 9pdr, gunner-rammer, gunner-linstock.
   French: line, grenadier, old-guard, voltigeur, officer, cuirassier, 8pdr, gunner-rammer,
   gunner-linstock.
3. Pack: crop each sheet to the animations listed in `over-the-top-1815/meta.js`, save as lossless
   WebP to `over-the-top-1815/sprites/<key>.webp` and rewrite `meta.js` with the new offsets.

## The undead French

`python3 tools/gen/over-the-top-1815-undead-sheets.py [key ...]` does all three steps for the undead
French (after `python3 tools/gen/forge-undead.py` has written their models). It checks each
animation's frames and speed against the living sheet it stands in for, writes the sheets to
`over-the-top-1815/sprites/undead/<key>.webp` and their layout to `over-the-top-1815/undead-meta.js`
(`window.UNDEAD_META`, keys such as `fr_line_ud`, `fr_line_ud_bones`, `fr_cav_ud`).
