# Dimfall: handover

For any Claude chat picking up the game. Written 29 Dec 2026, at pass 75. Matthew is not a programmer: explain things in terms of the game.

**Spoiler warning for Claude:** the game has 13 hidden set pieces (`hush.js`). Matthew has found three and wants to find the rest himself. Never describe one to him, in a reply, a commit message, a document or a caption. If he asks, give at most a light hint of where. The same goes for the lines marked `spoiler` in `narration.json` and the end of `suno/take-6.txt`. He has read this file.

## 1. What it is

A stealth and scavenging shooter for a laptop browser, first or third person, that looks like a late 1990s console game. You leave a home base, go into the Dim, take what matters and get out by one of several exits. What you carry home is yours. What you had on you when you died is gone.

- **Tone:** dark, grimy, lonely, frightening, survivable if you are careful. He has named Metro, Blade Runner, Killzone, Fallout, Frostpunk and Beta Decay as influences.
- **Setting:** a ruined world far in the future, with people on many planets. It is never said which world this is. The locals argue about it and every clue reads both ways.
- **Began as** "Carrick Court", set in Britain. Some file and code names still carry the old names. The save keys do too, and must not change.

## 2. Matthew's rules

- **Never weaken stealth.** Unseen and unheard means no reaction at all. This is his firmest rule, and `dev/checks.py` tests it.
- **He plays the GitHub version.** New work goes to the test version first. It goes live only when he says so ("put it live").
- **Short test runs.** Test only Dimfall, never the other games in Atlas. Do not sit through Atlas's full checks.
- **No preview videos.**
- **Very little on screen.** Loot is seen in the pack, not listed as text. One key does one job.
- **No clipping, floating or gaps** in models, clothes, weapons or walls. He notices, and sends screenshots.
- **Every headshot kills.** Hits leave blood on the man, the floor and the walls.
- **Old saves must always load.**
- **Discuss big changes first.** Offer a short list with your pick marked. Once he says go, build it through to the end.
- **Writing:** British spelling, plain words, short. No em or en dashes anywhere, code and commits included (`tools/check-text.mjs` enforces it). No filler question at the end of a reply.
- **Laptop:** HP EliteBook, web only, nothing can be installed. He gets 60 frames a second plugged in. Keep it there.

## 3. Where everything is

| What | Where |
|---|---|
| Live game (he plays this) | https://accipiter117.github.io/Atlas/dimfall/ |
| Source, and the version to build from | `dimfall/` in the public repo `accipiter117/Atlas`, branch `main` |
| Test version | https://claude.ai/artifact/YUDE57QcDPGDWkeCgyQfgC (id `fed7ea15-d046-49ce-9f95-6afd244ccaf1`) |
| Old main version, kept as a backup | https://claude.ai/artifact/KEAwRCKgA87Cf7YuZUjSjC (id `939b4a1f-468e-4381-9c36-0cbfe32c69d3`). Leave it alone |
| Story and narrator decisions | `dimfall/notes/narrator.md` |
| Test tools | `dimfall/dev/` |
| History, pass by pass | Project doc `claude/carrick-court-new-world-plan.md`. Earlier plans are in the other `claude/carrick-court-*` docs |

The live game and the test version are both at pass 75. The live one also has "Move your saves" (`transfer.js`), which reaches test with its next update.

## 4. How to put work out

**To test:**
1. `git fetch origin`, then branch from `origin/main`. Work in `dimfall/`.
2. `python3 dimfall/dev/checks.py`, and look at pictures of whatever changed.
3. `python3 dimfall/dev/make_test.py /tmp/dimfall_test` gives the test build. It has its own title and keeps its saves apart.
4. Update the test artifact with the files that changed. Read its current version first.
5. Commit and push the branch, without merging. Tell him what to try and where.

**Live, when he says so:**
1. `git fetch`, and bring in anything new on `main`.
2. Run the checks again. Add an entry to `CHANGELOG.md`.
3. Open a pull request and merge it. GitHub Pages takes a minute or two.
4. Confirm the new file is being served, and tell him to refresh.
5. Update the project doc.

**Two chats at once.** The voice chat owns `dimfall/notes/` (apart from this file), the recordings, and the code that plays them. The gameplay chat owns everything else, including the test version. Both fetch before starting and before merging, and keep branches short-lived. `main.js` has very long lines, so two branches that edit it will clash: merge one before starting the other.

## 5. How the code works

About 95 plain scripts, loaded in order by `index.html`, all sharing one set of names. No build step, no picture or sound files: models, textures, sounds and voices are made by code. three.js r128 is in `vendor/`.

- **A new feature is usually a new file**, added just before `main.js`, which wraps what is there. For example `const was = BUILD.zfly; BUILD.zfly = s => { was(s); ... }`. Two files must not use the same top-level name.
- **The first comment in each file says what it is for.** Start there.

| Job | Files |
|---|---|
| The run, input, the frame loop | `main.js` (last to load), `run.js` |
| Building places | `world.js` (Varga Stack and the basic tools), `fittings.js`, `zone.js` (the open map), `camp.js`, `market.js`, `bazaar.js`, `arcade.js`, `fallen.js`, `lazaret.js`, `stillwater.js`, `gate.js`, `crash.js`, `annex.js`, `dungeon.js`, `newworld.js`, `ground.js`, `ways.js` |
| Ground height | `terrain.js`, `landmask.js`, `landglsl.js` |
| Light, fog, film look | `shaders.js`, `textures.js` |
| Bodies, clothes, movement | `people.js`, `tailor.js`, `outfits.js`, `rags.js`, `dyes.js`, `cloth.js`, `manner.js`, `look.js` |
| Enemies | `raiders.js`, `factions.js`, `comers.js`, `raids.js` |
| Creatures | `feral.js` (hostile), `wild.js` (harmless) |
| Moving | `climb.js`, `roll.js`, `prone.js`, `acts.js`, `carry.js` |
| Weapons | `arsenal.js` (the numbers), `armoury.js`, `gunart.js`, `gunsmith.js`, `mods.js`, `optics.js`, `feed.js`, `nades.js`, `melee.js`, `gore.js` |
| Items, pack, shops | `items.js`, `pack.js`, `inventory.js`, `slots.js`, `storage.js`, `shops.js`, `stalls.js`, `deck.js`, `junk.js`, `search.js`, `tips.js` |
| People, talk, work | `folk.js`, `talk.js`, `words.js`, `quests.js`, `errands.js`, `bounty.js`, `stories.js`, `truth.js`, `mates.js`, `chores.js` |
| Ways home | `exits.js`, `rides.js` |
| Home | `homestead.js`, `kit.js` |
| Sky, big machines, dressing | `sky.js`, `capital.js`, `relics.js`, `remains.js` |
| Sound | `sound.js`, `noises.js` |
| Handheld and map | `unit.js`, `wrist.js` |
| Saves | `save.js`, `transfer.js` |

**Useful pieces**
- **Building:** `box, tube, quad, tri, wall, block, bar, floor, lump, plane, lie, storey, heapAt, ownDice`.
- **Asking the world:** `blocked(x,z,y,r,h)`, `groundAt(x,z,y)`, `ray(ox,oy,oz,dx,dy,dz,max,W.SHOT or W.SOL)`.
- **Something to use with F:** `DUN.act(s, key, x, y, z, words, {once, at, when, fn})`. Something to read: `DUN.paper`.
- **Timed hand actions:** `ACT.start(key, at, fn)`, with `at` no more than .9.
- **State:** `S` is this trip, `Own` is what he keeps. New fields on `S` that hold an object belong in `NOT_ME` in `save.js`.
- **Testing:** `window.GAME` holds everything. See `dev/scenes/` for examples.

**Traps already fallen into**
- `scene.autoUpdate` is off for speed. Never call `scene.updateMatrixWorld()`. Use `settle(scene, false)`.
- Scenery that never moves is merged by `pile(s)`. One shape with a broken number used to hide every wall near it. It is now left out with a console warning, so read the console.
- The game thinks the ground is flat and the drawing lifts it. Use `LAND.up(p)` for a true height, and `LAND.bend` when aiming at something.
- Rows of areas are 145 m apart but only 130 m deep. The strips between need their own ground.
- Moving or adding a building can change where the ground must stay level: run `dev/landmask.py` and compare the result.
- Background towers can land inside the map. `inMap()` in `camp.js` prevents it.
- Almost flat discs made with `tube` light badly. Use turned boxes, as in `disc` in `chores.js`.
- Story pages are matched by their wording, not their place in the list.
- The headless browser is slow and throws the odd long frame. Judge speed by logic time and draw calls (`dev/speed.py`), and by what he sees.
- Claude cannot hear. No sound in the game has been judged by ear except by him.

## 6. What is in the game

**The map** is nine areas, three by three, plus home.

| | West | Middle | East |
|---|---|---|---|
| North | Varga Stack `zcourt` | Cutter Yard `zcamp` | Gate Nine `zgate` |
| Middle | Ember Row `zrow` | The Underside, the market, safe `zfly` | The Fallen `zfall` |
| South | Stillwater, canal haven, safe `zlock` | Meridian Arcade `zarc` | The Lazaret `zhosp` |

- **People:** raiders (Scrappers and Cutter Yard), the Legion at Gate Nine, site security, the Lowfolk at Stillwater (changed people, who trade), market folk.
- **Enemies** warn in stages before they attack, look into noises and each other's gunfire, stay near their own ground, and fight each other.
- **Creatures:** stalkers, husks, ceiling hangers, tall striders, dangerous plants, plants to harvest, harmless wildlife.
- **Weapons:** many, with parts changed at a bench or in the field, silencers, scopes that draw their own picture, fire modes, crossbow, grenades, mines, flares, knives.
- **Moving:** sprint, slide, roll, dive, climb, crawl, takedowns, limb damage. Gore has a Full, Reduced and Off setting.
- **Work:** errands, bounties, faction jobs with standing, raids to take a stronghold, seven long stories, and events out in the world.
- **Companions:** Maro and the Deserter, with orders on O.
- **Ways out:** van, a crawl through a pipe, boat, freight drone, walker line, railcar, works trolley, driverless hauler, Legion airlift.
- **Home:** wardrobe, workbench, storage, rooms to open, a house robot, things to do (pass 75).
- **Currency:** zek (the sign is Ƶ).

**Keys in use:** WASD, Shift, Space, C (crouch, hold for prone), G (roll), mouse, Enter, E, R, 1 to 3, Q (wheel), 4 (gadget), F, 5 to 8 (throwables), H, J, T, N, Y, V, minus and equals, U, X, Z, M, B or Tab, P or Esc, L, O, and the key left of 1 (fire mode). **Free: K and I.**

## 7. What is next

**In the voice chat:** the narrator. 150 first-person lines are written and Matthew is recording them on Suno. Leave the narration text and voices alone until that is in.

**Ideas offered, not yet asked for:**
- A balance pass on loot, prices and difficulty, using his notes from playing.
- Loading areas as you approach them and dropping the ones behind. This is what would make room for a bigger map, and would shorten the first load.
- Set pieces for Meridian Arcade, the Lazaret, Stillwater and Gate Nine.
- More kinds of faction job, more companions, more stories.
- The pack screen restyled to match the newer shop screens.
- A "Performance" setting for when he is on battery.

**Later, his idea:** an intro mission as the tutorial (he has lost everything and is dumped on a new planet), and maps on other planets. Details are in `narrator.md`.
