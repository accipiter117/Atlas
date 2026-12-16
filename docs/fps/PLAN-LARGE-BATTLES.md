# Frontier Strike: large battles plan

Status: planning and framework, 15 Dec 2026, on the branch `fps-large-battles` only. Nothing here is live until Matthew says so. Matthew's copy of the plan is `claude/fps-large-battles-plan.md` in his Aggregate Game Detail project.

## The goal

From 10 v 10 skirmishes on 100 m maps to Battlefield-style battles: bigger teams split into squads, maps several hundred metres across, objectives that move with the front line, and vehicles. First target 32 v 32 on about 400 x 300 m; stretch 48 v 48 on about 600 m; phone presets smaller (16 v 16, shorter view).

Everything keeps the engine's rules: the rules in `fps/src/sim` stay free of the page and of `Math.random`, bots read only `view()` and send the same commands as the player, and a match replays exactly from its seed and command log.

## Where the game stood (15 Dec 2026)

Maps 96 x 80 m on 2 m tiles (48 x 40), up to three levels, three points in a line; teams of 5, 10 or 15.

Broken Ridge, Conquest, bots only: 10 v 10 0.48 ms a tick, 16 v 16 0.58, 24 v 24 0.65, 32 v 32 1.09 (rules plus bots; budget about 4 ms at 60 ticks a second). So the rules and bot thinking cope with 32 a side. What does not scale: whole-map route fields (Broken Ridge 5,760 nodes, 40 ms to build, 1.1 ms a field; a big map about 15 times that), drawing the whole map at full detail, and hand-drawn text maps.

## Build order

1. **Squads.** Squads of 4 in each team; spawn on a safe squad mate; the leader's orders (attack or defend a point) followed by the squad's bots; squad colour, panel and feed. Later: spotting for the squad, an order wheel, regroup on me, scoreboard by squad, leadership passing when a leader leaves.
2. **Scale.** Bot thinking tiers; capped route cache; route fields handed out a few per tick; then two-level routes (regions of 16 x 16 tiles, routes between region edges, a broken wall rebuilding only its region); sight checks from a grid if needed; drawing in 32 m chunks with distance detail, short shadow range and fog; team sizes 24 and 32 on maps whose `maxTeamSize` allows; a large map generator (`tools/fps-make-large-maps.py`: big shapes, then blueprints such as colony town, refinery block, outpost, uplink station, then objectives and spawns); first large map Frontier Valley (about 400 x 300 m) with large Conquest at 24 a side as the test.
3. **Moving objectives.** Breakthrough (sectors in order, attackers on limited tickets, the front moving and spawns with it); later Frontline (one point at a time, tug of war), Rush-style charges per sector reusing the Search and Destroy charge rules, and supply objectives (ammo dumps, comms towers, artillery positions).
4. **Vehicles,** one at a time: buggy or lorry (seats, getting in and out, driving, bots on roads, the lorry as a squad spawn); armoured personnel carrier (armour, a gunner turret, smoke, squad spawn); tank (turret apart from hull, armour by facing, the engineer's anti-armour launcher and repair); later a hover gunship, a recon drone, emplacements, artillery. Vehicles are entities in the state with kinematic movement over the ground and decks (no physics library, so replays stay exact), seats that turn the same command shape into driving or turret aim, armour by facing, disabled and destroyed states, data in `vehicles.json`, code-drawn models with Sprite Forge sheets for distance.
5. **Online** stays its own later plan: big teams online want a host that runs the rules and sends state.

Risks: route hitches on big maps (two-level routes, hand-out per tick, cache cap); laptop frame rate (chunks, culling, distance detail, presets); empty-feeling maps (squads and moving objectives keep the fight together; maps built round lanes); two chats changing the core rules (this branch, merged in steps, each rebased on main and checked); vehicles overpowering infantry (anti-armour kit first, few vehicles per side).

Decisions for Matthew: first large mode (Breakthrough or large Conquest), first vehicle (buggy or lorry recommended), online priority.

## Branch progress (`fps-large-battles`, 15 Dec 2026)

Nothing here is live. Each part has tests and passes `npm run check`.

### Step 1: squads (done)
- `game.json` squads: size 4, safeMs 3000, enemyRange 15, behind 2.5, squad names and colour. `bots.json` brain.squad: followChance 0.75, followRange 22, spawnOnSquadChance 0.55.
- Rules (`match.js`): `makeSquads`, `squadOf`, `squadSpawns`, `giveOrder`; spawn option `squad:<id>`; command field `squadOrder` ({ point, type: attack or defend }), only from the leader and only for an open point; event `squadOrder`; `view()` carries the soldier's squad (leader, members, order).
- Bots (`bots.js`): a bot leader's chosen point becomes the order; members follow it with followChance and re-pick when it changes; without points they keep near the leader; dead bots often deploy on a safe squad mate.
- Screen: squad colour for your squad's dots, squad panel under the minimap, orders in the feed, squad spawns on the deploy screen and map (S), V to give an order as leader.
- Tests: `test/fps/squads.test.js`.
- Not yet: spotting for the squad, an order wheel, regroup on me, leadership passing when a leader leaves, a scoreboard grouped by squad.

### Step 2: scale (groundwork done)
- Test battlefield: `test/fps/largeMap.js` lays today's maps 4 x 3 (384 x 240 m, 192 x 120 tiles, 36 points) in memory. `tools/fps-bench-large.mjs` times it.
- Measured on it (cloud laptop-class CPU): route graph 69,120 nodes built in 137 ms; one route field 12 ms. 32 a side: bots about 1.7 ms and rules about 0.3 ms a tick on average.
- Done: bot thinking tiers (`thinkTiers`, about a fifth less bot time at 24 and 32 a side); route field cache cap (`maxFields`); new route fields handed out at most `newFieldsPerTick` (2) a tick, a waiting bot heading straight for its goal; perches found with one bounded forward search (`nav.js fieldFrom`) instead of a whole-map route per rooftop; route graph built at match load; team sizes 24 and 32 offered only on maps whose `maxTeamSize` allows them.
- Result at 32 a side: worst freezes from 400 to 790 ms down to 30 to 50 ms.
- Next: two-level routes (regions of 16 x 16 tiles with routes between their edges; a broken wall rebuilds only its region) to bring a new route under 2 ms and the worst tick under 5 ms; drawing in chunks with distance detail; the large map generator and Frontier Valley.
- Tests: `test/fps/large.test.js` (32 a side on the big battlefield: route hand-out and cap, far bots think less, no NaN, exact replay).

### Step 3: Breakthrough (framework done)
- `modes.json` breakthrough: attackers 0 (Legion), attackerTickets 150, sectorBonus 40, ticketPerDeath 1, captureMs 12000, timeLimitMs 20 minutes.
- Rules: `setupFront` orders the points into sectors (a map's `sectors`, else one point per sector nearest the attackers first), gives the defenders every point and opens the first sector; `capturePoints` (shared with Conquest) skips locked points; `stepFront` moves the front when the attackers hold the whole sector, tops up their tickets, locks what fell (forward spawns for the attackers), and ends the match on the last sector, the attackers running out of tickets, or time. Only attackers' deaths cost tickets.
- Bots play it with the existing point logic (they only consider open points).
- Screen: attackers' tickets, clock and "Sector n of m"; fallen and not-yet-open points dimmed; attack or defend advice; the front moving in the feed.
- Five bot games, 10 a side (one per map, Broken Ridge twice): the attackers won 4, the defenders 1; games lasted 3.5 to 15 minutes; first sectors fall in about 20 to 30 s, the last is the hardest because on today's small maps it sits beside the defenders' base. On the big map the defenders' base should be at least 60 m behind the last sector.
- Tests: `test/fps/breakthrough.test.js`.

### Halvard Valley, stage 2: grey box (done, 15 Dec 2026)
- `tools/fps-make-halvard.py` turns `docs/fps/halvard/layout.json` into `fps/rules/maps/halvard.json`: 1000 x 700 m (the 800 x 500 m valley plus a 100 m band) on 4 m tiles (250 x 175), about 200 KB. Ground from the plan (ridges, plateaus, the quarry pit, steep rock outcrops, the river channel with a shallow ford, the reservoir, the dam causeway, the southern rise), roads, plain blocks for every place, cover round each point, two bridges with railings (main road at D, rail line by E).
- Per-mode layouts in the map data (`layouts.conquest`, `layouts.breakthrough`): points, base spawns (a 6 x 4 grid), battle area (`bounds`) and, for Breakthrough, each sector's points and area. `buildMap(data, terrain, modeId)` picks one; small maps are unchanged.
- New rules: deep water (legend kind `water`) blocks walking unless your feet are well above its bed (bridges), and landing in it drowns you; routes never stand in it. The battle area: outside it a 10 s countdown (`game.json outOfBounds`), then death. In Breakthrough each side is held to its side of the active sector (attackers may not pass its far edge, defenders may not go forward of its near edge), so the front moves as sectors fall.
- Breakthrough on a big map: defenders start at the first sector's points and deploy only at the active sector and the one behind it; tickets and the sector bonus scale with team size (`ticketsFor` 15).
- Speed work so 32 a side runs smoothly on it: cover breaking patches the route graph round the broken tile (0.5 ms) instead of rebuilding it (about 200 ms there); route searches use packed arrays and a reusable heap (20 ms down to 8 ms); on big maps long routes go to a 16 m cell near the goal (shared by everyone heading that way) and the last 40 m uses a short bounded search (under 1 ms), one new long route a tick. Measured at 32 a side: bots about 0.3 ms and rules about 0.2 ms a tick; the worst tick about 30 to 55 ms (match start).
- Drawing: ground texture scaled to fit 4096 pixels, water surface, the fence round the valley (posts and wires, plus a pale line on the ground), sky, mountains and plain moved out with the map's size, shadows that follow the camera, clutter thinned.
- Four bot games at 32 a side (one run): Conquest, the Legion won both (6 and 8 minutes); Breakthrough, the attackers reached the fourth sector both times with about 150 lives left, then ran out of time. Points for the tuning stage: Breakthrough's 20 minute limit is too short for four sectors at this size; Conquest ends fast at 32 a side and may favour the west; a few bots die out of bounds each game.
- Next (each with Matthew's sign-off): walk it and mark what to change; then dressing (proper buildings and interiors in the town and bases, the dam and spaceport set pieces), the small Conquest layout for 16 a side and under, and tuning.

### Halvard Valley, stage 3 begun (15 Dec 2026, Matthew: "continue")
- **Faults from the first games fixed.** Breakthrough's clock now allows 7 minutes a sector (28 minutes on Halvard; small maps keep 20). Defenders were dying out of bounds: when a sector fell they were stranded behind the new front, and some deployed on rally beacons or squad mates outside their area. Now anyone the moving front leaves outside gets 30 s to fall back (`outOfBounds.fallBackMs`), beacons and mates outside your area are not offered as spawns, and a bot outside heads straight for the nearest spot 15 m inside (`oobMargin`). Out-of-bounds deaths in a 32 a side Breakthrough went from 6 or 7 to none.
- **Small Conquest** for 16 a side and under (`layouts.conquest.small`, `upTo` 16): the central strip with the three river crossings (C dam, D town, E ford) and a forward outpost each side on the main road, the same distance from D. 24 and 32 a side get the full valley.
- **Buildings you can go into:** the town is now a street grid of 1 and 2 storey buildings (walls with a door in the middle of each side, windows, floors, roofs; two storeys have a stair ramp and windows upstairs all round), plus a station by the rail yard, the depot office by the ford, the uplink control block, the quarry office and each base's command block. 44 buildings; every upper floor can be reached by bots. On 4 m tiles doors and windows are a tile wide, which reads as wide bays; finer detail waits for 2 m tiles in towns.
- Bot games: Conquest at 32 a side, the Coalition won in 8 minutes (so the two earlier Legion wins look like chance, not a western advantage); small Conquest at 10 a side, one win each, both to the 15 minute limit; Breakthrough at 32 a side, the attackers won in 22 minutes with about 150 lives left. For tuning: the attackers' lives barely matter at this size (the clock does the work); consider fewer lives or a smaller sector bonus.

### Halvard Valley, set pieces and perimeter (15 Dec 2026, Matthew: "carry on")
- **The dam:** the crest now stands 3 m above the valley floor with ramps at each end for the north road, a concrete deck, and a concrete wall face down to the reservoir bed with buttresses and spillway gates (drawn from the map's `decor`). Point C sits on the crest.
- **The Coalition spaceport:** landing pads either side of the yard, a hangar, fuel tanks and a beacon mast facing the valley. **The Legion garrison:** a bunker line and tank traps facing east.
- **Breakthrough landing zones** beyond the fences: pads under the attackers' landing site with containers round it; the defenders' fall-back base with pads, two hangars and a fuel tank.
- **Perimeter:** keep-out signs every 60 m inside the fence, minefield signs outside it, sensor pylons with blinking lights, and gateways in the fence where roads pass through. All drawn only (`decor` in the map data, no effect on the rules).
- One run of 2 games at 32 a side (seed 4): Coalition won Conquest in 9 minutes; the defenders held Breakthrough in the last sector at 28 minutes with the attackers down to 57 lives. No errors, none out of bounds or drowned.

### Halvard Valley, town detail and dressing (15 Dec 2026, Matthew: "do 2 and 3", balancing left for later)
- **Normal-sized doors and windows on 4 m tiles.** A wall opening may now have a width (`open: [bottom, top, width]`, centred on the edge; without one it spans the edge as before, so the small maps are unchanged). The rules check where along the wall you are: you fit through a 1.4 m door only in its middle, shots and sight pass only through the 1.8 m window, the wall either side is solid, and a sill counts as cover only in front of the window. Bots' routes need a body's width (0.8 m) of opening. New wall types `houseDoor`, `houseWindow`, `houseDoor2`, `houseWinWin2`, `houseWindow2`; the town's buildings use them. Drawn in strips so the solid wall shows either side.
- **Props:** street lamps along the roads in the town, bases, rail yard, refinery, uplink, quarry and on the dam; boxes and aerials on the roofs (out of reach, so never cover); power poles with wires along the open roads; floodlight towers in the bases and Breakthrough's landing zones; crates, barriers and sandbags in the town's streets (real cover, as tiles).
- **Night lighting** (dusk, night, rain and sandstorm): lamps glow with pools of light on the ground, floodlights light the yards, most house windows glow warm (faint and see-through), and rooms are lit inside.
- **Fixed:** a bot walked off the reservoir shore and drowned; deep water was closed only to feet within 3.5 m of its bed. It is now closed to anyone less than 6 m above the water unless they are on a bridge deck over it.
- One run of 2 games at 32 a side (seed 5): Coalition won Conquest in 10 minutes (the drowning found here); Breakthrough reached sector 3 in the 15 minutes run, attackers with 191 lives.

### Halvard Valley, terrain pass (15 Dec 2026, Matthew: "not so empty, and the hills don't have such sharp edges")
- **Softer hills:** the rock outcrops were flat-topped columns with 3 m cliffs; they are now rounded rocky hills (a smooth rise over most of their width). Small cover tiles (crates, sandbags, tank traps, boulders) no longer flatten the ground under them, which left square steps on slopes; only tall blocks and buildings stand on levelled ground.
- **Land that is not flat:** gentle rolling ground across the valley (two sizes of smooth noise, up to about 2 m), calmer in the bases, the town, the yards and along the main roads; 70 shell craters with a lip; 22 low earth berms (1.3 to 1.8 m) to crouch behind on the open ground. All from fixed seeds in `tools/fps-make-halvard.py`, kept off roads, bases, the river and the middle of the points.
- **Not so empty:** boulders as real cover (a new 1.3 m `boulder` tile, drawn as rock clusters): rings round each rocky hill and small clusters across the fields (221 tiles); about 600 low scrub bushes (drawn only, under 40 cm); big soft patches of greener grass and drier dirt painted into the ground (`theme.patches`).
- Drawing fix: the dark band where the ground meets a block is now about 1.5 m wide on any tile size, and on big tiles only buildings get it (it showed as dark squares round every crate).
- One run of 2 games at 32 a side (seed 6): Legion won Conquest in 10 minutes; Breakthrough reached sector 3 in the 15 minutes run. No out-of-bounds deaths, none drowned.

### Step 4: vehicles (design)
A sketch of the data, for when this starts:

```json
{
  "buggy": {
    "nameKey": "vehicle.buggy", "health": 400, "armour": { "front": 0.9, "side": 1, "rear": 1.1 },
    "size": { "length": 3.6, "width": 1.9, "height": 1.6 },
    "move": { "topSpeed": 16, "reverse": 6, "accel": 7, "brake": 14, "turnRate": 1.6, "maxSlope": 0.45 },
    "seats": [
      { "role": "driver", "at": [0, 1.1, 0.2] },
      { "role": "gunner", "at": [0, 1.8, 1.0], "weapon": "mountedMg", "yaw": [-180, 180], "pitch": [-10, 30] },
      { "role": "passenger", "at": [0.5, 1.1, 1.0], "canShoot": true }
    ],
    "respawnMs": 30000, "disabledBelow": 0.2
  }
}
```