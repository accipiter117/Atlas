# Frontier Strike: vertical terrain plan

Status: live, Dec 2026, on the 2 m tile grid rather than 1 m cells (see docs/DECISIONS.md). Not yet: climbing down ladders, vault animations, the minimap updating when cover breaks.

## The goal

Maps with height and layers: craters, hills, slopes and stairs, raised ground, buildings you can enter with doors and windows, upper floors and roofs, bridges, and tunnels underneath.

## Where the game stands

Today the battlefield is a flat grid of 2 m tiles, each with one height. Anything 0.5 m or taller blocks movement; there is no jumping; bullets and sight lines use the tile heights; bots path over a flat grid. That is why buildings are solid blocks and nobody can stand on a roof.

## The approach: layered cells with edge walls

Two ways were weighed:
- **Full 3D meshes with collision against the meshes** (as big engines do). Most freedom, but it needs a collision library, is slow to author by hand, and makes bot navigation much harder.
- **Layered cells plus edge walls (recommended).** A finer grid (1 m cells) where each cell has a floor height, optional corner heights for slopes and ramps, an optional ceiling, and up to two layers (ground and an upper deck). Walls sit on the edges between cells, not filling whole cells, and an edge can have an opening: a door (0 to 2.1 m), a window (sill 1.0 m, top 2.0 m) or a half wall (1 m). This covers every item on the list, keeps everything deterministic and fast, and lets bots navigate with the same grid methods they use now.

What each feature becomes:
- **Hills and raised ground**: cell floor heights, with smooth corner heights.
- **Craters**: negative floor heights in a bowl, generated from a radius and depth; the rim is low cover.
- **Stairs and ramps**: cells with sloped corners (ramps) or steps of 0.2 m (stairs); soldiers step up to 0.45 m without jumping.
- **Buildings**: blueprints (footprint, storeys, where doors and windows go) turned into edge walls, floors and roofs by the map tool. Windows let bullets and sight through above the sill and work with the peek system (crouch at a window, aim to rise).
- **Upper floors and roofs**: the second layer; reached by stairs.
- **Bridges**: second-layer cells over open ground or a ravine, with low rails as half walls.
- **Tunnels**: cells with a ceiling below ground level (a trench or culvert) or ground-level cells with a ceiling under a raised layer (an underpass). Low tunnels need a crouch.

## Changes by part

- **Map format**: still text drawn in the map tool, in layers: a height layer (digits for floor height), the structures layer (letters, as now), and blueprints for buildings and bridges placed by name. The tool keeps building the east half by turning the west half round, so maps stay fair.
- **Rules**: soldiers gain a height (y) and gravity; step-up 0.45 m; a vault or jump on Space (0.6 m); optional fall damage. Movement collides with edge walls (as line segments) and finds the floor under the feet in the right layer. Bullets, grenades and sight lines step through cells in 3D, testing floors, ceilings and walls with their openings.
- **Bots**: a navigation graph per layer with links across steps, ramps, stairs and doors; distance fields per goal as now; cover spots found automatically (cells beside half walls, sills and crater rims) so bots use windows and craters to peek.
- **Screen**: floors as height meshes with cliff sides; buildings built from blueprints with real window and door openings, interior floors, stairs and roofs; bridge decks with railings; tunnel mouths and tubes. Soldiers stand at their floor height. The minimap shows the floor you are on.

## Phases (each a separate step, playable and tested before the next)

1. **Height**: floor heights, slopes, hills, craters; step-up and vault; bullets and sight over hills; bots path across slopes. A test map with a crater field.
2. **Edge walls**: buildings with doors and windows on one level; shooting through windows; peeking at sills; bots use doors and windows.
3. **Second layer**: upper floors, stairs, roofs, bridges; bots path between levels.
4. **Tunnels and underpasses**: ceilings, crouch-only tunnels.
5. **A showcase map** (for example the Broken Frontier colony town): hills, a crater field, two-storey buildings, a bridge over a ravine and a tunnel under the road, fair by construction.

Each phase adds tests: collision cases (walls, steps, slopes, doors), bullets and sight through windows and over hills, bots reaching every point from both spawns, no soldier stuck inside geometry, determinism, and the existing tests still passing.

## Risks and how to handle them

- **Bots on several levels** are the hardest part: keep levels to two and links explicit (stairs, ramps, doors).
- **Sprites seen from below**: Forge sprites are drawn from slightly above, so soldiers on a roof will look a little odd from the ground. Acceptable at shooter distances; a low-angle sprite set could come later.
- **Phones**: finer cells and more geometry cost more; merge meshes per material as now and keep maps at the current size.
- **Map authoring**: blueprints rather than hand-placed walls keep maps quick to make.

## Decisions (Matthew, 14 Dec 2026)

- Full jump on Space, plus vaulting over obstacles.
- Fall damage from drops of 4 m or more.
- Ladders as well as stairs (bots get ladder links in their navigation graph).
- Destructible cover is part of the terrain build: grenades and heavy fire break some cover (crates, sandbags, some walls), changing heights and edge walls mid-match.
- Built after loadouts.
