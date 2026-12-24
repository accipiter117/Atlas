# Frontier Strike: the Decay look (plan)

Matthew's brief (Dec 2026): an alternate version of Frontier Strike that looks like a 1990s console game, in the spirit of the indie RPG Beta Decay (a dark, neon-lit, low-poly world that seems to come off a 1997 disc). Beta Decay is a reference for feel only: nothing of its art, models, textures, logos, names or designs is used. Brief kept in the project as `claude/frontier-strike-decay-look-prompt.md`.

## The rule

The same game with a different look. The rules (`fps/src/sim`), the bots (`fps/src/ai`) and every file in `fps/rules/` except the new `fps/rules/looks/decay.json` are shared, so every gameplay fix lands in both looks. A match replays identically from its seed in either look.

## How the look is chosen

- The main menu has a **Look** switch (Standard, Decay). Switching reloads the page, because the Decay look changes how three.js builds every shader, which can only happen before the first frame.
- `?look=decay` (or `?look=standard`) in the address overrides the saved choice.
- `fps/decay.html` opens the game with the Decay look on, keeping anything else in the address. It is a two line redirect rather than a copy of `index.html`, so the two pages can never drift apart as other work changes the menus.

## What changes, and where

| Part | Where | What |
|---|---|---|
| Look data | `fps/rules/looks/decay.json` | Every Decay number: resolution, snap, warp, texture size, palette, grade, glow, fog, the optional television effect, theme overrides per map and per weather, the 40 m spotting threshold |
| Look code | `fps/src/render/decay.js` | Shader patches (snapping, warped textures), the low resolution picture and its final pass (bloom, grade, palette, dither, scanlines), material changes after a map is built |
| Hooks | `fps/src/main.js` | Loads `decay.json`; picks the look; seven one-line hooks (theme, after the world is built or refreshed, resize, start and end of a frame, menu switch, Settings) |
| Page | `fps/decay.html`, `fps/index.html` | Redirect page; the Look switch on the menu; an "Old television" tick in Settings (Decay only) |
| Words | `fps/rules/text/en-GB.json` | Look, Standard, Decay, Old television |

Stage by stage (each reported to Matthew):

1. **The look** (this stage): render pass only, every map, before and after shots, then stop for Matthew's go.
2. **Soldiers and guns:** thinned Forge soldiers (about 400 to 800 triangles), flat colours or small textures, same skeleton, animations, heights and hit zones; low poly first-person guns with the same wobble and a muzzle flash that lights the fog; faction marks readable at 10 to 40 m (the Legion's crimson armband with the white disc above all).
3. **A new map:** a neon colony district at night from `tools/fps-make-maps.py` (tower blocks, walkways, stairwells, market stalls, signs, rain), west half turned round for the east as every map is; Decay themes for the existing maps. Then stop for Matthew's go.
4. **HUD and menus** in a matching style, our own fonts and design, with every piece of information the current HUD shows.
5. **Speed and phone:** measured on a laptop and an emulated phone; shorter fog or fewer effects on weak devices.
6. **Tests and ship:** `npm run check`, the shooter's tests, a match replayed from its seed in both looks with identical results, shots of every map in `docs/shots/decay/`, CHANGELOG and DECISIONS, merged to main and live.

## Stage 1 design

- **Low resolution:** the world, your gun and the scope view are all drawn into a hidden picture 240 pixels tall (as wide as the screen's shape needs, about 426 on a laptop), then enlarged with hard pixel edges. The HUD stays sharp (it is the page, not the picture).
- **Wobble:** every corner of every model jumps to the nearest point on a grid one low resolution pixel wide, in the shader, so models shiver as they or you move. Only for the game's own perspective cameras; shadows and full-screen passes are left alone.
- **Warped textures:** texture coordinates are interpolated across each triangle without perspective correction (the corner trick: carry the coordinate times depth and divide in the pixel). The amount is a dial in `decay.json` (1 is full warp).
- **Small, unsmoothed textures:** code-drawn textures are halved and drawn without smoothing or mip maps.
- **Corner lighting:** smooth-lit (Phong) materials become Lambert materials, which three.js r128 lights at the corners. The weathering (dirt and dust) carries across.
- **Palette and dither:** after a colour grade (contrast, saturation, a purple tint in the shadows, a warm tint in the highlights, a gamma lift so dark scenes keep their detail), each colour channel is cut to 14 steps with a 4 by 4 ordered dither.
- **Fog and draw distance:** each map gets a Decay theme with a short coloured fog (about 18 to 95 m); the camera stops at the fog's far edge, and the sky behind is the fog colour. Where a weather's own fog is shorter (sandstorm, fog, rain), the weather's wins: Decay never hides more than the standard look does in bad weather. Lamps are on in every Decay theme.
- **Neon glow:** unlit glowing materials (lamps, signs, lit windows, beacons) and additive glows keep 65% of their light through the fog, and the brightest pixels spill a soft bloom (worked at half the low resolution, so it is cheap).
- **Old television:** scanlines, a curved screen and a vignette, off by default, an option in Settings when the Decay look is on.

## The 40 m spotting rule

A gameplay rule, not a style choice: an enemy standing 40 m away must still stand out. Checked per map, in day and at night, by drawing the same view with and without an enemy 40 m ahead in both looks and measuring how much the soldier's pixels differ from what is behind him (the mean brightness difference over his pixels). Decay must stand out at least as well as the standard look does in the same spot (`contrast40` in `decay.json` holds the share of the standard result it must reach). Results go in docs/DECISIONS.md.

## Baseline (Stage 0)

See the table in docs/DECISIONS.md under "Frontier Strike: the Decay look". This cloud machine has no graphics card (it draws in software), so its frame times are only useful for comparing the two looks with each other; the real laptop frame rate comes from Matthew reading the in-game frame counter (Settings, Show frames per second).

## Risks

| Risk | How it is handled |
|---|---|
| Changing three.js's shared shader pieces affects every material | Done only in the Decay look, once at page load before anything compiles; the standard look never runs it. Sprites, which skip the snapping step, keep normal texturing |
| Enemies harder to see in a dark, dithered, foggy picture | The 40 m rule, measured per map and condition; gamma lift and limited shadow tint; Decay fog never shorter than the weather's |
| Low resolution makes distant soldiers a few pixels tall | 240 pixels tall keeps a standing soldier at 40 m about 7 low resolution pixels high; 180 would make it 5, so 240 is the floor |
| Other chats change `main.js` and the menus often | The Decay code lives in its own file; `main.js` gets small one-line hooks; the branch is rebased on main often |
| Scope views and the drone camera draw in their own passes | They call the same renderer, which in Decay draws into the low resolution picture, so they get the look for free |
| Ordered dither shimmering when the camera moves | The dither is fixed to the low resolution pixel grid, as on the real hardware; reviewed in the screenshots and on Matthew's laptop |
| Forked rules by accident | Nothing under `fps/src/sim`, `fps/src/ai` or `fps/rules/` changes except the new looks file and the words; the replay test in Stage 6 proves both looks give identical matches |

## Stage 1b: the art pass (Dec 2026)

After the grain pass Matthew asked for real texture work. Done before Stage 2: Decay's own textures, ground detail, light baked into corners, neon dressing and a painted sky per map, in `src/render/decayArt.js` and `art` in `decay.json`. Details and numbers in docs/DECISIONS.md ("the Decay look's own art"). Stage 2 (soldiers and guns) waits for his go.

Then Matthew asked for bolder textures (they vanished at play distance) and Stage 2. Done: textures merged into 2 by 2 chunks with bolder structure and a contrast stretch, a calmer dither and grain, stronger baked light; Decay's own low-poly soldiers (tools/fps-decay-soldiers.mjs, 590 to 940 triangles, glowing faction marks) and low-poly guns with a muzzle flash that warms the fog. Numbers in docs/DECISIONS.md. Stage 3 (the neon night map) waits for his go.


## Stage 2b and Stage 3 (Dec 2026)

Matthew: "All 3 but also fix the weapons scopes. You can barely see through them now". Done, in this order:
- Scopes: in Decay the eyepiece fell outside the small picture (the scope drew to "the screen", which Decay redirects, sized by the full buffer). The scope now finishes into a full-size picture of Decay's own, graded more finely and lighter, with the fog pushed back to the standard look's, never further. The standard look was not affected.
- Night: Decay soldiers carry a soft team-coloured rim and a little self-light in the dark, depth tested, bodies no brighter than Standard's. The spotting check measures whole bodies against their surroundings too.
- Stage 3: Lantern Row, the neon district at night (tools/fps-make-maps.py), shared by both looks; a map can list the weather it allows; Decay dresses it far more densely. Stage 4 (HUD and menus) waits for his go.

## Stage 4: HUD and menus (Dec 2026)
- fps/decay.css restyles the existing HUD and menus under html[data-look="decay"], loaded only in Decay; Standard is untouched and nothing can drop out of the HUD.
- Decay Pixel, our own font (tools/fps-decay-font.py, 103 glyphs, 2 KB woff2).
- On phones the touch controls stay see-through, and short screens get smaller pixel text.

## Stage 5: performance and phone (Dec 2026)
Measured with tools in /home/claude/scripts (perf5.py): 20 soldiers in view, the software renderer made to finish every frame (so the times count the drawing, not just the setup). This machine has no graphics card, so absolute times are far slower than any laptop; the ratios are the useful part, because a weak graphics chip is limited the same way, by how many pixels it fills.

| Device | Map | Look | ms a frame | Draw calls | Triangles |
|---|---|---|---|---|---|
| Laptop 1366 x 768 | Colony | Standard | 1,512 | 292 | 569,000 |
| | | Decay | 310 | 333 | 224,000 |
| | | Decay light | 304 | 326 | 223,000 |
| | Lantern Row | Standard | 2,156 | 299 | 533,000 |
| | | Decay | 350 | 331 | 204,000 |
| | | Decay light | 430 | 328 | 199,000 |
| | Halvard Valley | Standard | 1,698 | 321 | 1,739,000 |
| | | Decay | 401 | 367 | 1,542,000 |
| | | Decay light | 407 | 354 | 1,539,000 |
| Phone 915 x 412 at 2.6x (emulated) | Colony | Standard | 1,144 | 293 | 569,000 |
| | | Decay | 280 | 332 | 224,000 |
| | | Decay light | 279 | 339 | 224,000 |
| | Lantern Row | Standard | 1,867 | 315 | 533,000 |
| | | Decay | 317 | 331 | 204,000 |
| | | Decay light | 329 | 328 | 199,000 |
| | Halvard Valley | Standard | 1,992 | 320 | 1,738,000 |
| | | Decay | 451 | 369 | 1,542,000 |
| | | Decay light | 523 | 356 | 1,539,000 |

- **Decay is four to six times quicker than Standard** on every map and both devices, because it fills about a ninth of the pixels and its soldiers are a fifteenth of the triangles. It draws about 40 more batches (dressing, the post passes), which costs far less than the pixels it saves.
- **Decay light** (decay.json weak: fog 0.8 of the distance, no bloom, half the dressing) is picked for Low graphics, or a touch screen reporting 4 GB of memory or less, or ?weak. Here it changes little (single runs vary by about 20 percent): the bloom is cheap at 240 rows and the merged map meshes are drawn whole whatever the fog. It is kept for weak graphics chips, where the extra passes and the glowing signs cost more than in software.
- The real laptop frame rate needs Matthew's in-game counter (Settings, Show frames per second).
