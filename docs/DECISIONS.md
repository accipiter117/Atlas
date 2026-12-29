# Decisions

Design and build choices not spelt out in `docs/PLAN.md`, with the reason for each. Ideas for after version 1 go under "Later".

## Phase 1

- **Built before the GitHub repo existed.** Phase 1 was built in a Claude Code container with its own git history, then pushed to `accipiter117/Atlas` once the repo was created.
- **Temporary test bench behind New game.** The plan's phase 1 only needs a title screen, but a small screen that starts a game and ends turns lets you see the engine working in the browser. It is replaced by the real setup screen and map in later phases.
- **Player text sits in `index.html` for now.** CLAUDE.md says player text lives in `rules/<mod>/text/en-GB.json`; that needs the data loader from phase 2. Until then the few words on screen live in the HTML (never in `src/`), and phase 2 moves them.
- **Short command keys in saves wait for phase 4.** Section 8.2 maps commands to short keys (`{t: "mv"}`). With only `endTurn` there is nothing worth shortening, so the key table arrives with movement commands.
- **Both gzip backends, one interface.** Node 22 also has the browser's CompressionStream, so `createCodec` offers both backends and the tests prove each reads the other's saves. The browser one is the default everywhere.
- **The New game seed uses `crypto.getRandomValues`.** Only the seed is random; every roll after it comes from the seeded generator. `Math.random` stays banned in the sim, AI, render and UI layers.
- **`src/core` files may import each other** (for example `rng.js` uses `hash.js` for named forks). Section 7 says core imports "nothing", which was read as "nothing outside core".
- **The dash ban covers the whole repo**, including tools, tests and config, not only the folders listed in section 11.3. It is simpler to never have them.
- **A tiny built-in static server (`tools/serve.mjs`)** replaces `http-server`, keeping dev dependencies to eslint and Playwright.
- **`@playwright/test` is pinned to 1.63.0** to match the browser pre-installed in Claude Code's cloud container; CI installs its own Chromium.
- **The touch smoke run uses an 820x1180 tablet with mobile emulation**, which is what makes Playwright refuse hover and use real taps.
- **PLAN.md is a Markdown export of the Claude Docs plan.** Its two diagrams (module boundaries, roadmap) export as placeholders; the tables and text carry the same information.

## Phase 2

- **Engine text lives in `text/engine.en-GB.json`.** The report and Mods screen need words even when no mod loads (for example "No ruleset is ticked"), so they cannot live inside `base-ancient`. Report messages are stored as codes with parameters and worded from this file. Fixed screen labels stay as HTML markup.
- **Editing a content type nothing defines yet is a warning, not an error.** Section 4.3 makes `change` on a missing id an error, but lock-era edits techs, civics and wonders before any exist, and the plan expects warnings there. So: an edit aimed at a whole content type no loaded mod defines gives a warning ("no loaded mod defines techs yet"); an edit aimed at a missing id in a type that exists is still an error. References into a type nobody defines are warnings for the same reason.
- **Three cascade rules, set per reference in the schemas.** "remove" drops whatever needed the removed entry (a unit requiring a removed tech, a tech requiring a removed tech, a leader of a removed faction); "prune" takes it out of a list (a faction's unique units, a resource's valid terrain); "clear" drops an optional link (a unit's upgradesTo, a faction's city names). Inside effects, an effect pointing at a removed entry is dropped from its list.
- **Options are substituted as each mod loads**, not after all mods (section 4.4 step 6), because `where` selectors such as `"$opt:era.index"` need their values at the moment they run.
- **"Last one wins" warns only when two or more mods besides the ruleset write the same field.** A conversion overriding the base game's text or numbers is the point of a conversion, not a clash.
- **Tuning `set` paths must already exist**, so a misspelt setting is an error rather than a silent new key. Only the ruleset may define tuning wholesale (`values`).
- **base-ancient has a few more files than the phase 2 list**: eras (units have an era, and lock-era's option reads them), unit classes (units refer to them), leaders and city names (factions refer to them) and victories (so no-religious-victory has something to switch off).
- **Combat and amenity numbers sit in `tuning.json`** (under `combat` and `amenities`) rather than separate `combat.json` and `amenities.json` files mentioned in section 3, keeping every global number in one place.
- **Resources do not name a revealing tech or improvement yet**; those fields return when techs (phase 8) and improvements (phase 6) exist, so base-ancient loads with zero warnings.
- **Egypt's test leader is Hatshepsut.** Rome and Egypt are placeholder test factions; the final base-ancient faction list is still an open question in the plan.
- **lock-era lists a text file** for its option label, as well as `rules.json`.
- **Test mods are flagged `dev`** in `rules/index.json` and shown as "Test mod" on the Mods screen. They can be hidden from players later.
- **`buildCharge` is not an effect.** The plan's legionary example uses it, but it is not in the 24-effect vocabulary of section 4.7, so the loader refuses it. If wanted, it should be added to the vocabulary when builders arrive (phase 6).

## Phase 3

- **Map layout.** Tiles are stored row by row (index `r * width + c`, where column `c = q + floor(r / 2)`), which makes the map a rectangle on screen. Section 3.1 writes `r * width + q`; this is the same idea adjusted so rows line up. The map does not wrap east to west.
- **Climate settings live in the data.** Terrain gets a `mapgen` block (its role: land, mountain, coast, ocean or lake, plus a temperature and moisture point) and features get a `mapgen` block (chance and climate window). The generator never names "grassland" or "forest", so a conversion can bring its own terrain and the generator uses it.
- **Start spacing is set per map size** in `mapSizes.json` (`startSpacing`: 7, 8, 9, 10) rather than in `tuning.json`, because the plan's "9 hexes apart on Large" depends on the size. Other generator numbers (resource density, river lengths, lake size, sea level and world age effects, start food rule) are in `tuning.json` under `mapgen`.
- **Only basic arithmetic in generation.** Noise and shaping use `+ - * /`, `floor` and `sqrt`, which every browser computes identically; functions like `sin` may differ slightly between browsers and would break "same seed, same map" across devices.
- **Fresh water means a river or a lake.** Oases do not count yet.
- **Rivers can join other rivers.** A river that meets an existing river ends there and shares its mouth. River sources are spread apart first, so fresh water is not bunched on one side of the map.
- **Sea lanes.** If a start cannot reach the others by land or coast, the shortest stretch of ocean between them becomes coast, so no player is stranded before ships exist.
- **Start fallback order.** Starts first must meet the food and water rule at full spacing; if the best-first pick cannot fit them, a spread-out pick is tried; only then does spacing relax by one hex at a time, and only after that the food and water rule. In 300 test maps (Large and Huge, every type) spacing never needed relaxing.
- **Islands get 16 rivers** (up from 8) so island starts have fresh water.
- **Pixel art at three times scale.** Terrain is drawn at 14 pixels from hex centre to corner, then scaled up three times with smoothing off: crisp pixels, a 72px-wide hex at 100% zoom (section 10.6), and small cached chunks. Hexes are filled as whole pixel rows so no dark seams show between them.
- **The map viewer is linked from the title screen** for now; the plan's Settings "developer mode" switch arrives with Settings in phase 9.
- **The frame-time test measures the JavaScript side of drawing**, not the graphics card, which a browser does not expose; it catches slow code rather than proving the frame rate.

## Phase 4

- **`applyCommand(state, cmd, ruleset)`.** Moving needs the rules (terrain costs, unit classes), so the merged ruleset is passed in as a third argument. The state already records which ruleset it was made with (`rulesetHash`).
- **Every other faction counts as an enemy** for zone of control and stacking until diplomacy (phase 12) adds war and peace.
- **Movement costs add up**: hills add 1 and a feature adds its extra cost, so forest on hills costs 3 (as in Civ VI). Zone of control applies to civilians too.
- **Paths are planned on what you know.** A* uses only explored tiles and only enemies you can see. The walk itself checks the real world step by step, so a hidden enemy or a newly seen zone of control stops the unit, and it never ends on a tile it cannot share.
- **Units carry on walking.** A destination more than one turn away is remembered, and the unit continues at the start of each of its turns.
- **Fog is drawn from the view, not covered up.** Unexplored terrain is never drawn at all (each map chunk redraws when new tiles are explored); explored tiles get a grey wash.
- **Mouse and touch.** With the mouse, pointing previews the path and a click moves (right-click also moves). On touch, the first tap previews and a second tap on the same hex moves. Tapping a hex with your own units selects them (tap again to cycle), unless the selected unit could share that hex, in which case it moves there.
- **Keys.** The plan lists S as both "skip" and part of WASD panning. S skips when a unit is selected and pans otherwise. Z sleeps; Delete disbands (press twice, as with the button).
- **Next button.** While units need orders it reads "Next unit" and selects the next one; Skip or Sleep a unit to clear it. It reads "Next turn" when nothing is waiting.
- **New game, for now**: a Small Continents map, you plus three computer rivals, a random seed (add `?seed=42` to the address for a repeatable game). The setup screen arrives in phase 9. The phase 1 test bench is gone.
- **Fortify** counts turns now; its +4 defence arrives with combat in phase 7. **Sleeping** units stay asleep until woken; waking when an enemy appears comes later.
- **The LPC test sheet** is composed from body, head, trousers, chainmail and helmet layers of the Universal LPC Spritesheet Character Generator, arranged in the classic LPC layout the plan describes (the generator now ships one file per animation). It is used under OGA-BY 3.0, the licence all five layers share; full credits are in `assets/sprites/lpc-test-warrior.CREDITS.md`. Only the warrior has art; other units show a faction-coloured shield with their initial.
- **Seat colours** come from `seatColours` in the base skin until factions are chosen on the setup screen.

## Phase 5

- **Every player plays a faction from the ruleset** (for city names, traits and later unique units): your choice once the setup screen exists, until then drawn from the seed, with no repeats until every faction is taken. base-ancient has only two test factions, so with four players two pairs share a faction; they share its name list but never a city name.
- **Every city makes 1 culture** (`cities.baseCulture`), so borders grow before any culture building exists. The city centre always yields at least 2 food and 1 production (`cities.centreMinimum`), and hills add 1 production (`yields.hillsProduction`), as in Civ VI.
- **Gold has income only for now.** Unit upkeep and running out of gold arrive with the economy in phase 6. Science, culture and faith collect in your stocks and start being spent in phases 8, 11 and 13.
- **Buying** costs 2 gold per point of production still missing (`economy.goldPerProduction`), and the item appears at once.
- **Settlers do not cost population**; the plan does not ask for it.
- **Citizens** go on locked tiles first, then the best tiles for the focus (weights in `focuses.json`). If that would starve the city, food is weighted up until it does not, where the land allows. Locking more tiles than the city has citizens releases the oldest lock. Citizens with no tile to work produce nothing until specialists arrive in phase 6.
- **Sight**: a city sees 2 hexes around itself, and you always see all your own land.
- **The river growth bonus** applies to a city with a river along any edge of its own hex.
- **Advice and focuses are data.** Two content types were added: `focuses` and `advice`. The engine knows a small set of conditions it can check (no cities yet, nothing being built, starving, units need orders, ready to end); which advice shows, in what order and in what words is in `rules/base-ancient/ui/advice.json` and its text, so a conversion can reword or reorder it.
- **What blocks the turn**, in order: a city with nothing to build, then units needing orders. At the start of your turn a city with nothing to build opens by itself.
- **The build list's ranking and reasons** come from each unit's role (founder, worker, recon, ranged, anti-cavalry, naval, melee), not its name, so they work for any ruleset. Units needing a tech, civic, building or strategic resource stay hidden until those systems exist.
- **Tapping in the city drawer**: a hex in the city's land locks or unlocks a citizen there; a hex with a price asks once and buys on the second tap; tapping the city itself closes the drawer.
- **The computer players** follow simple rules until the real AI in phase 8: found where allowed or walk to the best site within six hexes, build settlers while they have fewer than four cities, keep a warrior per city, fortify or sleep everything else.

## Phase 6

- **Nothing is tech-gated yet.** Buildings, wonders and units would normally need techs, which arrive in phase 8; until then they are gated by their other requirements (other buildings, coast or river, capital, faction, strategic resources). Phase 8 added the tech requirements.
- **A free upkeep allowance.** With upkeep on, a new faction (no city, a warrior costing 1 gold) went broke on turn 1. Units now get a free allowance of 2 gold plus 1 per city (`economy.freeUpkeep`, `freeUpkeepPerCity`), and everyone starts with 10 gold (`economy.startingGold`).
- **Bankruptcy.** Gold never stays below zero: when it would, one unit with upkeep is chosen by the seeded dice, disbands, and gold is set to zero. A warning event fires (and the advice line speaks) when gold will run out within 2 turns.
- **Amenities.** A city needs 1 amenity per 2 citizens, rounded down. Luxuries count only once improved (a plantation on wine), each kind going to up to 4 cities, unhappiest first. The thresholds live in `tuning.json` rather than a separate `amenities.json`. Unhappiness cuts every yield except the food citizens eat; rebel units are left for later.
- **Specialists** give 2 of their yield each (`specialists.yield`); citizens take a specialist slot whenever it beats the best free tile for the city's focus.
- **The palace** is given free to the capital (`cities.capitalBuilding`).
- **Unique buildings count as the original** for prerequisites (Egypt's mortuary temple satisfies "needs a monument"), and a faction never sees the building its unique one replaces.
- **Wonders** cannot be bought. Only the wonder a city was working on refunds its production; one waiting further down a queue is simply removed.
- **Effect scopes**: traits reach every city by default and buildings only their own city; `capital`, `withBuilding:<id>` (Han's Silk Road) and `capturedCities` are also understood. `moveBonus` and `sightBonus` gained an optional `domain` (land or sea). `costPercent` targets an item id, a unit class or tag, or `units`, `buildings`, `wonders`, `landUnits`, `seaUnits`. Effects on a building that grant units or buildings fire when it is built; on a trait, when each city is founded.
- **Builders** improve only their own faction's land (roads go anywhere on land), build fishing boats from the shore, may mine an iron hex without hills because the iron names the mine, and use all their moves doing it. Resources now name their improvement and improved yields; deer was added so camps have something to improve.
- **Healing** (section 3.5) is in now: units that did not act heal 10, 15 or 20 depending on where they rest, plus healBonus effects.
- **Picking a faction.** The plan puts the faction card on the setup screen (phase 9); until then New game opens a faction picker, and `?faction=rome` in the address skips it.
- **The eight factions** follow the plan's suggested set. Leaders: Trajan, Pericles, Hatshepsut, Cyrus, Dido, Ambiorix, Boudica and Emperor Wu. Agendas are stored now and used by diplomacy in phase 12. City names are real historical places (facts); every description is original.
- **The content is generated** by `tools/gen/base-ancient-content.py`, which keeps ids, text keys and references in step; either the script or the JSON can be edited afterwards.
- **`buildCharge`** is still not an effect; legionaries do not build forts. The fort exists as a normal builder improvement.

## Phase 7

- **A home-made e^x.** Damage uses e^x, and browsers may compute `Math.exp` very slightly differently, which could make the same battle end differently on two machines. `src/core/mathdet.js` computes it with plain arithmetic (accurate to the last digit).
- **One exchange per attack, as in Civ VI.** Both sides usually survive; the result's winner is then "none". If both would fall, the attacker keeps 1 HP. Attacking ends the attacker's move; melee units must be next to their target (clicking a distant enemy walks your unit to the nearest hex it can attack from first).
- **Flanking** counts each other friendly fighting unit next to the defender (+2 each). The plan does not ask for Civ VI's defensive support bonus, so there is none. **Fortified** counts after two turn starts in the fortify stance. **Siege** units get +10 against cities (`combat.siegeVsCity`).
- **Cities**: strength is the best melee unit the owner could build (or its garrison, if stronger) + 3, + 5 per wall building, + 3 on hills. HP is 200 plus each building's defence (walls 100). Cities heal 20 a turn when not attacked since their last turn, and with walls shoot once a turn at range 2; city shots always use the auto module.
- **Capture**: a melee unit attacking a city at 0 HP takes it. Ranged attacks can bring a city to 0 HP but cannot take it. The garrison is destroyed, the palace goes, the city restarts at a quarter of its HP, and the new owner must choose Keep (half the people are lost) or Raze (one citizen a turn) before doing anything else. Original capitals cannot be razed. Captured civilians keep their type.
- **Experience** goes only to survivors: 5 for attacking, 3 for defending. Promotions have two tiers per class tree; the second needs either first-tier choice. Promotion bonuses reach the unit directly. `combatBonus` is worked out by the combat rules rather than the effects registry, because it depends on the opponent. Promoting does not heal.
- **Battle modules**: the setup's `battleModule` (default `auto`) is used when it can handle the fight, otherwise auto. An interactive module waits for its screen only when a human is involved and the setup's `battleMode` is not `auto`; base Atlas has no interactive module yet, so every battle resolves at once. Every result is kept in `state.battleLog`, and the per-battle seed is drawn once from the game dice.
- **Odds** sample the damage range 400 times with a throwaway generator private to `src/ui/odds.js`, so looking at odds can never change the game.
- **Raiders** are off unless the setup turns them on; New game turns them on (the plan's default). Camps appear from turn 6, every 10 turns, on land no player can see, at least 6 hexes from any city, up to one per 250 land hexes. Each camp sends out a raider every 6 turns while fewer than 2 are nearby (warriors, archers from turn 40, horsemen from turn 80). Raiders go for anything within 4 hexes, never take cities (a city they batter stays at 1 HP), have no fog of war, and act at the end of each round. Clearing an empty camp pays 30 gold. Raging halves the waits and doubles the camps.
- **What you see of an enemy unit** now includes whether it is fortified and its promotions, because the odds would otherwise be wrong.
- **`?debug=1`** adds developer cheats to the game (placing a unit, setting experience), like the plan's dev page. They edit the state outside the rules, so they exist only with that address; the browser tests use them to set up a fight.
- **Rival factions still do not attack**; they will once the real AI arrives in phase 8. Only raiders fight back for now.

## Phase 8

- **Wars are minimal until diplomacy (phase 12).** Every pair of factions starts at peace; one command declares war, and nothing ends one yet. You cannot attack someone you are at peace with; the odds panel offers Declare war instead. Raiders are at war with everyone.
- **Foreign cities block movement.** No unit may stop in or pass through another faction's city; the only way in is to capture it.
- **Raiders take civilians.** A raider moving onto a hex with only builders or settlers removes them (it never takes them home), so lone settlers need escorts.
- **Citizens yield a little science and culture** (`tuning.cities.perCitizen`). Without it, research crawled at one tech every 25 turns.
- **Boosts are counted from events.** Each faction keeps counters (farms built, scouts trained, units killed and so on); when a counter reaches a tech's trigger, 40% of its cost is paid once. Kills count for the killer.
- **Era** is the latest era in which you know at least half the techs. Later start eras grant every tech of the eras before (`tuning.start.grantErasBefore`).
- **The AI's memory lives outside the game state**, so saves stay small and the AI cannot sneak information past its view. It is rebuilt from nothing after loading, which costs it only its journal and remembered city sites.
- **AI war and attack thresholds** are data in `rules/base-ancient/ai/weights.json`: it declares war when its army is clearly larger than what it can see of yours, and attacks only when the win chance and the damage ratio are both good enough. It never founds a city until it has seen the hexes around the site.
- **Known leak:** a rival's city on a hex you explored earlier shows in your view even if it was founded after you last saw the hex. The AI's view has the same leak, so it is fair, but it will be fixed with the save format in phase 9.
- **Content order:** `tools/gen/base-ancient-content.py` runs first, then `tools/gen/base-ancient-techs.py`, which adds tech requirements to the content.
- **The Civics tab** is in the tree screen already but disabled until phase 11.

## Phase 9

- **Science projects are wonder entries with `project: true`** (the schema already allowed it). Each faction builds each project once, in any city; they are not stored as buildings, cannot be bought, and other cities of the same faction building one get their production back as gold. A new `requires.projects` lets Voyage Beyond need the other two. Their techs: Scientific Method, Cartography and Navigation.
- **Conquest** counts each faction's very first city (now remembered with `foundedBy`, so a faction refounding after losing everything does not get a second original capital). Nobody wins by conquest while a living rival has yet to found its capital. The last faction standing also wins by conquest.
- **Knock-outs**: a faction with no cities and no settler leaves at the end of the round. Rule tests whose maps have no cities by design switch this off with `setup.elimination: false`.
- **Score** adds citizens, cities, techs, wonders, buildings and projects, weighted by `tuning.score`. Ties go to the earlier seat.
- **Turn limits** by speed live in `tuning.victory.turnLimits`. A mod setting the score victory's `turnLimit` to null (lock-era) means no limit.
- **Victories are checked only at the end of a round** (section 3.14), so taking the last capital mid-round wins when the round ends. A won game refuses every command (`gameOver`); "one more turn" can come later.
- **The size budget test lives in `tools/check-size.mjs`**, not the unit tests, so the 330-turn game is played once per check. `npm run check` plays a Small 4-faction game (about 45 seconds); CI also runs `--full`, the Large 8-faction game the budget is about (about 6 minutes until phase 10's speed work). Measured: 44 KB and 132 KB against 1,500 KB.
- **Phase 8's 150-turn AI test** became the phase 9 "full game to a victory" test (Quick speed, so up to 220 turns), which covers it.
- **The AI's memory is saved as its journal only.** Remembered city sites and the like are rebuilt after loading; the journal travels with slots and autosaves (not with export codes, to keep them short).
- **Saving belongs to the app, not the game screen**: the game screen hands over a snapshot (state, log, journal) and the app writes it to browser storage. If the browser blocks storage (some private windows) saves last until the tab closes.
- **Difficulty** stays at Prince (no bonuses either way) and is greyed on the setup screen; the plan gives no phase for `difficulty.json`, so it is noted for the phase 10 tuning work. Teams, events, disasters, conversions and the other battle modes are greyed with the phase they arrive in.
- **Settings** (not in any phase of the plan) is a small screen: motion and developer mode, kept in `atlas:settings`.
- **`?faction=<id>` in the address still skips setup** with a quick default game (used by the browser tests); `?debug=1` adds `autoplay`, which lets an AI play your seat (the full-game browser test).
- **The city visibility leak noted in phase 8 is still open.** Fixing it means remembering what each faction last saw of each city, which changes the state shape; it waits for the next save version, with a migration.

## Phase 10

- **Speed without changing the game.** Pathfinding builds one table of who stands where per search (`occupancy`), and `applyCommand` shares the map layers that never change after generation (terrain, hills, features, resources, rivers) between the old and new state. Every timed game keeps its exact fingerprint. Nothing in the rules may write to those layers after map generation.
- **The Web Worker plays only the computer seats.** Your own commands still apply on the page straight away (so clicks feel instant); when you end your turn the state goes to the worker and comes back with the rivals' commands for the save log, the events and the AI journals. If a browser cannot start a module worker (or with `?worker=off`), the same code runs on the page. The AI's memory lives in the worker; the page keeps the journals for the J screen and saves.
- **AI versions are data patches.** A challenger is `rules-dev/ai/<tag>.json`, merged over the AI weights for its seats only; the game's rules are never patched. `src/ai/version.js` names the champion. Batch results (every game) are kept in `docs/sim/`.
- **Conquest is still under 5% of wins**, the one healthy range not met; every attempt so far lost its head-to-head batch. `docs/AI_TUNING.md` lists what was tried and the next ideas (diplomacy in phase 12 first).
- **Difficulty** (section 9.5) is `difficulty.json`: eight levels, Prince the default with no bonuses. Above Prince the AI gets percentage bonuses on production, science, culture and gold and extra starting units; below it you get the percentage bonuses. They work through the ordinary effects system (source "difficulty") and each level's summary is shown on the setup screen. The plan's "below Prince the AI also plays less sharply" is not done yet.
- **The size and speed checks run in CI**: `check-size --full` (the Large 330-turn save) and `npm run perf` (Large rounds at turn 200). Locally, `npm run check` keeps the faster Small save check.
- **Persia** won half the baseline games; with the ai-v2 AI it wins about a third (within range), so its trait (every land unit moves one hex further) is unchanged for now. Faction balance is phase 16's job.

## Phase 11

- **Changes take a turn.** The plan asks for "a one-turn change cost". A new government or card is pending and becomes active at the start of your next turn; changing from one government to another also means anarchy until then (no government and no cards). Adopting your first government has no anarchy. This keeps the rule easy to explain and needs no gold costs.
- **Cards come with you** when you change government, as far as they fit the new slots (wildcards first take nothing extra). At the start of each turn cards that no longer fit (a lost palace, say) drop out.
- **The palace gives one wildcard slot** to every faction (`freePolicySlot`). Slots from a policy card itself are ignored, so a card can never make room for itself.
- **Diplomatic cards** have no diplomacy to act on until phase 12, so the four in base-ancient give culture, gold and amenities for now.
- **Governments were rebalanced after the first AI trial**, where every AI chose Republic: Autocracy gained a wildcard slot and 10% cheaper land units, and Monarchy has two military and two economic slots (it had three military). Both Republic and Autocracy are now chosen.
- **Everyone's government is public** in each player's view (as in the board game); cards and research are not.
- **The Empire overlay** has only its Government tab for now; religion, trade routes, spies and the city list join it in later phases.
- **Content order:** `tools/gen/base-ancient-civics.py` runs after the techs script (it also gives the palace its slot).
- **The AI version is now ai-v6** (the civics and policy planner). This was not a head-to-head test, because the rules changed underneath; `docs/AI_TUNING.md` compares the same 40 seeds before and after.

## Phase 12

- **One treaty per pair**, on a ladder: open borders, then defensive pact, then alliance (each includes the ones below). Treaties last 30 turns (`tuning.diplomacy.treatyTurns`); war or denouncing ends them. Teams are a permanent alliance.
- **Open borders has no movement rule yet.** Units of factions at peace could already walk through each other's land (only cities block), so open borders currently means opinion and, from phase 14, trade routes. Keeping units out of closed borders would change every path the AI plans; it can come later if it proves needed.
- **Surprise wars:** declaring war without having denounced that faction in the last 20 turns is a surprise war, which everyone who has met you remembers. The AI denounces first and waits 3 turns (`military.warnBeforeWar`).
- **Offers are answered on the other side's turn**, so every change still goes through a command in order (saves and replays stay exact). Unanswered offers lapse at the start of the proposer's next turn.
- **One value function for everything:** `evaluateDeal` is how the AI answers, how it decides what to propose, and the screen's likely answer (which uses what you can see, hence "likely"). Gold and gold per turn are worth exactly the same to both sides; opinion adds a fixed amount per point; on deals that include peace, opinion counts for only a quarter, so a losing side takes peace even from someone it hates.
- **Opinions are a public rule output.** Each view carries the opinions between the viewer and everyone they have met, worked out by the rules from the whole game (as diplomatic modifiers are in the board game), and who is at war with whom, who has met whom, treaties and war weariness are public. Rivals' treasuries stay hidden; a deal's gold is checked when it is made.
- **War weariness** grows by 1 a turn per war, 2 per unit lost and 5 per city lost, eases by 3 a turn at peace, and costs 1 amenity in every city per 10 points (at most 3).
- **Traded resources are copies:** the receiver gains access for 30 turns and the giver keeps its own.
- **D opens diplomacy** (section 10.1), so it no longer pans the map; arrow keys and W, A, S still do.
- **The AI version is now ai-v7.** As in phase 11, a rules change, so `docs/AI_TUNING.md` compares the same 40 seeds before and after.

## Phase 13

- **Followers are citizens.** Each city records how many of its people follow each religion; the rest follow none. A city's religion is the one with the most followers (a tie is none). New citizens follow nothing; people lost leave the biggest group first.
- **Pressure and conversion:** at the end of each round every city whose people mostly follow a religion presses it on every city within 10 hexes, itself included: 1 plus a quarter per follower, doubled in the holy city, plus `religiousPressure` effects. When a city's pressure for a religion reaches 30, one citizen converts (people of no religion first, then from the biggest other group), and the rest carries over. Trade routes will carry pressure from phase 14.
- **Founding needs a holy city**: one of your cities with a shrine or temple (the plan's "faith from shrines and temples"). Founding converts the holy city at once.
- **Names:** you pick one of the eight religions (its colour and default name) and may give it your own name, up to 30 letters.
- **Founder beliefs** that pay per follower city (Tithe, Pilgrimage, Scripture, Church Unity) pay into your holy city, or your capital if the holy city is lost.
- **Faith costs scale with game speed**, like every other cost (25 and 200 faith at Standard). Missionaries cost 80 faith and convert 2 people per use, 3 uses; they can only be bought, never built.
- **Pantheons, religions and each city's followers are public** in every view (the lens shows them for cities you have seen).
- **The religious victory** counts only living factions that have cities, needs strictly more than half of each faction's cities, and only a founder can win it.
- **Two leaders lean religious** (Hatshepsut and Boudica), so the religious path is tried; without them no AI founded a religion in trial games.
- **L toggles the religion lens.** Its pips sit above the city banner so units in the city do not hide them.

## Phase 14

- **The trader becomes the route.** It leaves the map while the route runs (it cannot be attacked on the way) and comes back to its home city when the route ends, ready to be sent again. A city can start at most 3 routes (`tuning.trade.routesPerCity`), never two to the same city.
- **Land first:** a route goes by land when a land path of 15 hexes or fewer exists (ignoring units), otherwise by sea when both cities touch water and a water path of 30 or fewer exists. Roads are laid along land routes the moment they start.
- **Destinations:** any of your cities, or a city of a faction you have met and are not at war with. War with the destination's owner ends the route at your next turn.
- **perResource** in `trade.json` counts the kinds of improved luxury and strategic resource the destination city works.
- **Religion along routes:** each end of a route presses its majority religion on the other at full strength (`tuning.trade.religiousPressureShare`), however far apart they are.
- **Resource deals now transfer** (the plan's "resource deal transfers amenities"): this changes the phase 12 rule, where the giver kept its own copy. The giver keeps the resource only if it works another copy; the AI's price for giving reflects that (`dealValues.spareShare` and `lastShare`).
- **The traders' routes shown to you** are your own and those ending in your cities.

## Phase 15

- **Spies are built, then posted.** A spy is a unit until you assign it to a city you know; then it leaves the map. In your own city it defends (each defender takes 15 plus 5 per level off rivals' odds there); in a rival's city it runs missions. Moving between cities is instant, but a spy on a mission must finish first.
- **Unlocked by Recorded History** (the plan says "a civic"), capped at 1 plus your era index; the cap counts spy units and posted spies together.
- **Odds** are fixed when the mission starts and shown before you commit. The result is one roll of the game's seeded dice when the mission ends: under the odds it succeeds (a quarter of successes are recognised), otherwise it fails (half the failures are caught and the spy lost; the rest escape home to your capital).
- **Mission actions are engine code chosen by data** (`action` in `espionage.json`: intel, siphon, boost, sabotage, unrest), with their numbers in data, as with the five victory modules.
- **Rival spies are hidden.** You learn of them only when one is caught or recognised in your city.
- **Intel** lasts 20 turns and is shown in the Spies tab; the land around the city stays explored on your map.

## Phase 16

- **Influence** comes from wonders (`tuning.culture.influencePerWonder`, 3 each), buildings with an `influence` value and active policy cards with one; it builds up every turn. The culture victory needs at least `minInfluence` (100) and more influence than every living rival's lifetime culture (all culture ever earned, which now counts on each faction).
- **Events happen at the start of your turn**, at most one at a time and no closer than 10 turns apart (`tuning.events.minGap`). Each event's chance is multiplied by the setup's frequency (Occasional 1, Frequent 2). Games without an events setting (older saves) have none.
- **You must answer an event before ending the turn**, as with a captured city. The dialog can be closed to look at the map; the advice line reopens it.
- **Effects of a choice** last their `turns` in that city (default 10); `popChange` and `freeUnit` happen at once; a city never drops below one citizen; an effect with a `chance` rolls the game dice.
- **Rome's trait** (Trajan's Column) now gives +1 production in every city: a balance change, as Rome won none of 60 simulated games.
- **Conquest is still under 5%** of simulated wins; see `docs/AI_TUNING.md`.

## Phase 17

- **The Witcher conversion is generated** by `tools/gen/witcher.py`, like the base content, so names and numbers live in one place. Setting names come from the Northern Wars project's data; every sentence is new.
- **Monsters are raider-only units** (`raiderOnly`), so no city can train them, and the raiders' name comes from `tuning.raiders.nameKey` (base-ancient: Raiders; Witcher: Monsters). A raider-only unit shows its own name ("Drowner"), others keep the prefix ("Raiders warrior").
- **Base religions are removed by tag** (`base`), and base city name lists by `historical`, matching how factions are removed. The plan's extract tagged religions `historical`, but base-ancient's faiths are invented, so `base` is the honest tag.
- **Base wonders keep their effects** in the Witcher game but take setting names (the Oxenfurt Library, the Shrine of Hindarsfjall); a test fails if any base wording that names a real place, people or ruler is still shown.
- **Colours:** a skin with `factionColours` gives each faction its own primary colour on the map (its secondary when the primary is too dark to see, as with Nilfgaard's black); the page's colour tokens follow the conversion's skin on the game screen only.
- **Stack check** plays five rounds of a small AI-only game on the Mods screen after loading, rather than only re-reading the report, so it shows the combination really plays.
- **Faction choices reset** when the conversion changes, since the old factions no longer exist.

## Phase 18

- **Only battles you start are fought by hand.** Computer against computer, and a computer attacking you during its own turn, auto-resolve. Section 5.4 allows any battle with a human side to wait, but a defence would stall the computer's turn (it runs in the background worker) until you answered.
- **Whether a battle waits depends on the setup alone** (your attack, a battle mode other than auto, and a module other than auto), never on which modules are installed. The screen then auto-resolves anything its module cannot fight (a sea battle) or if the module has gone. The command log holds the answer, so a save replays the same even if a module is changed or removed.
- **Fair by construction.** The tactical sim strikes with the auto-resolve curve on the spec's own strengths and modifiers, with each side's luck for the day drawn once like auto's spread, and a clash lasts long enough (12 seconds) to deal what auto would. Terrain decides how the field looks and how fast bands move; how hard the defender is to beat comes from the modifiers, as in auto. Player skill adds a little: a charge (+3 for its first 2.5 seconds), a blow to the flank or rear (+3 while it lasts), and the choice to withdraw.
- **City battles** are fought against the walls, which strike back; the garrison watches from behind them and keeps its health, as in auto. **Ranged attacks** are a volley across the gap: only the shooters deal damage, as in auto.
- **One soldier for every 10 HP**, so a full-strength unit is a band of ten.
- **Britannia's battle code** was read for ideas (bands, formations, wheeling to face, charges, the spatial picture) and rewritten from scratch to Atlas's rules and folder boundaries; nothing is copied.

## Phase 19

- **The Killzone battle sim is vendored, not rewritten.** The plan asks for an adapter around the Killzone project's sim (section 5.5), and it already follows Atlas's rules (no screen, no clock, one seeded stream), so its `src/sim` and `config.js` are copied unchanged into `src/battles/killzone/sim/vendor/` (excluded from Atlas's lint so it can be refreshed). Its renderer and 16 MB of sprite art are not: Atlas draws the platoon battle itself, light and code-drawn.
- **Units become platoons**: strength (with the engine's modifiers) sets the number of squads (one per 12 points, 1 to 4), class sets their roles, health sets how many of each squad's five soldiers are present. **Survivors become health**: hp = starting hp x soldiers left / soldiers present. A side whose platoons all broke is routed (its units are lost). The Killzone AI plays for objectives, so most battles end on time with few casualties; the side that lost on points then takes a further 10%, 20% or 35% damage (narrow, clear or crushing), so winning a Killzone battle shows on the map.
- **Control** moves by army presence each round (strength, halving with each hex of distance, out to 2 hexes), at most 20 a round, spreading 15% towards neighbours; cities hold their tile at full control and their ring at 50. **Battles** shift control by up to 40 at the battlefield (half on the ring) towards the side that lost the smaller share of health, with a bonus for an outright win.
- **Sites** change hands when control at their tile reaches 50 either way, and give their bonus to every faction on the holder's side.
- **A front-line map is fully known from the start**: on a fixed map both sides know the ground; without it the computer never found the enemy and the front never moved.
- **No peace on the front**: the war is fought to the end (deals including peace are refused). **No raiders**: the two armies are the only threat.
- **Defaults from the rules**: a conversion can set the default battle mode and module (Killzone: Ask each time, Killzone platoons) and cap the rivals (Killzone: one).

## Phase 20

- **Skipped for now** at Matthew's request (pass-and-play is not wanted yet). Nothing in the phase was independent of pass-and-play, so nothing from it was built. It can be picked up later as written in docs/PLAN.md.

## Phase 21

- **Phone layout below 900px wide**, so the touch tablet run (820px) uses it too. Older browser tests open the attention drawer first through a small helper.
- **The bottom sheet has a fixed height while open** (40% of the screen): if it grew and shrank with its content, the map would move between your first tap (showing the odds) and your second (attacking), and the second tap would land on another hex.
- **Per build without a build step**: GitHub Pages serves the repository as it is, so "per build" is a hash of every app file stamped into sw.js by tools/build-sw.mjs. The browser treats a changed sw.js as a new worker, caches the new build and drops the old one. CI fails if sw.js is stale.
- **Everything is precached** on install (about 2 MB of code, rules and text), so parts not yet opened, like the Killzone platoon battle, still work offline. Art is cached as it is used and kept across builds.
- **The phone preset**: a first game on a narrow screen starts from the Quick preset (a Small map); the setup screen recommends Small or Standard and marks Large and Huge as slow on phones (`tuning.setup.phonePreset`, `phoneSlowSizes`).
- **No rendering changes were needed for speed**: measured frame times on a Standard map at phone size were well within budget.

## Phase 22

- **Skipped for now** at Matthew's request: Atlas is being developed for solo play against the computer. Online play (Supabase) can be picked up later as written in docs/PLAN.md; nothing in the code depends on it.

## Graphics and UI overhaul (docs/OVERHAUL.md)

- **G1: new tokens beside the old ones.** The overhaul's palette uses new names (`--walnut`, `--brass`, `--parchment`, `--gold`, `--y-food` and so on) so the current look is untouched until G2 moves the HUD onto them. A skin overrides them through `skin.json` "tokens", applied on the game screen only.
- **G1: UI scale by CSS zoom** on the panels, screens, overlays and tooltips, never on the map, so every layout keeps its pixel sizes and the map's tap maths is unchanged.
- **G1: game.js split through a context object.** The moved functions reach the game screen's shared state through `g` (getters, and setters for what they change), so behaviour is identical; the whole browser suite passed unchanged after the split.
- **G1: the screenshot saves** are played by the computer on every seat to turn 120 and stop at the start of your own turn, so they open ready to play.
- **G1: the phone layout is frozen.** The overhaul targets screens 1280px wide and up. The phone Playwright tests stay in place but are skipped (a note points to docs/OVERHAUL.md); a phone pass comes after G8. The phone CSS stays as it is until then.
- **G2: every HUD button is at least 44px.** The plan drew 32px map toggles and smaller bar chips; the standing rule (targets at least 44px, touch-safe always) wins, so the bar's buttons fill its 44px height and the toggles are 44px squares.
- **G2: the lens button is a toggle while there is one lens.** The plan calls it a lenses menu; with the religion lens the only one, a menu would add a click for nothing. It becomes a menu when a second lens arrives. L still toggles it.
- **G2: the clear area is measured, not guessed.** The map view takes insets from the panels' real positions after every render (so a tall builder card or the city panel counts), centres on the middle of what is left, and only moves the camera for a selection when the unit would sit under a panel or off screen.
- **G2: notifications dismiss until next turn.** A right-click hides an item for the rest of the turn (it comes back next turn if it still applies). An empty list hides the panel on a laptop; the end-turn button already says there is nothing waiting.
- **G2: the top bar shows six empire yields.** Food is the surplus after eating, production the sum of every city's; gold and faith show the stock and the rate. Amenities are per city, so they stay in the city panel rather than the bar.
- **G2: hex tooltips on hover only, for now.** On a laptop a hex tooltip appears after the tooltip delay (at least a quarter of a second, so sweeping the mouse does not flicker). Touch keeps tapping to select; the same information for touch comes with the phone pass.
- **G2: the phone grid absorbs the new markup.** Under 900px the floating panels fold back into the phase 21 grid (progress widget, minimap and toggles hidden, the end-turn button its own row), so the 820px touch project keeps working while the phone layout stays frozen.
- **G3: blending is computed per pixel when a chunk is built.** Each pixel finds its hex and the nearest edge (a dot product per neighbour), then an ordered 4x4 dither anchored to the world mixes in the neighbour's colour near the edge, so chunks meet without seams and the same map always looks the same. A full chunk costs about 8 ms to build (up from a few), so the map view now builds the chunks just outside the screen while the page is idle; panning a built area costs what it did.
- **G3: props live in the chunk cache.** Mountains, hills and trees are drawn into the chunks in row order after the ground, with each chunk reaching 10 art pixels above its first row, so tall things overlap the row behind without a separate per-frame layer.
- **G3: zoom now goes down to 30%.** The strategic view starts below 60%; with the old 50% floor it would have had almost no range. Section 10 of PLAN.md said 50% to 200%.
- **G3: sparkle and cloud drift follow the motion setting.** "Reduce motion" (or the device's preference under "Follow my device") turns them off; there is no separate switch. They redraw the map about six times a second while on.
- **G3: the minimap and the front line follow the new look.** Unexplored minimap ground is parchment, and the Killzone front-line tint is filled by strength band, so it no longer draws a hex grid of seams.
- **G4: sheets are composited in headless Chromium, not with pngjs.** Installing a new package was not possible in the build environment, and the Playwright Chromium the tests already use reads and writes every PNG format, so `tools/gen/lpc-units.mjs` drives a small page (`tools/gen/unit-art/compose.html`) instead. No new dependency.
- **G4: the LPC generator is fetched at a pinned commit (86a3719) into .cache/lpc**, with a blob-less clone and a sparse checkout of only the folders the recipes use, so a run downloads a few megabytes rather than the whole generator.
- **G4: faction colour is a mask, recoloured per frame.** Tint layers are written in a reserved colour (red equal to blue, no green); the game recolours a frame the first time a faction needs it and keeps it (up to 4,000 frames per sheet). Recolouring whole sheets would have cost several megabytes of memory per faction and unit type.
- **G4: attack animations follow what LPC offers at 64 pixels.** Most LPC swords and the halberd only exist at 64 pixels for walking; their attack frames are oversized (128 or 192 pixels). Sword units walk with their sword and use the slash rows without it for now; G6, which plays attacks, can add the oversized frames. Musketmen carry a crossbow because LPC has no firearm.
- **G4: hair colours are recipe recolours.** The generator's hair comes in one base colour; a recipe layer can give an "hsl" recolour (hue, saturation, lightness), so armies are not all one hair colour.
- **G4: Killzone draws each side's own trooper.** Its skin has `unit.<id>.isa` and `unit.<id>.helghast` art for every unit (riflemen, heavies, recon, jump troops, engineers and infiltrators by class, tanks for cavalry and siege), drawn by the trooper and tank code copied unchanged from Matthew's Killzone project into `tools/gen/unit-art/killzone/`. The map looks up a faction's own sheet first. Ships keep the base game's.
- **G4: leaders' portraits have their faction's colour baked in.** A leader only ever leads one faction, so the portrait is a finished 128 pixel image rather than a mask.
- **G5: cities are cached pictures, not chunk props.** A city changes size, walls and owner during play, so each look (size tier, style, walls, colour) is drawn once into a small canvas and copied each frame, rather than being baked into the terrain chunks.
- **G5: a city's style comes from the skin's "cityArt"** (a default style and one per era: the base game goes from ancient mudbrick to medieval stone and tile; the Witcher is timber, thatch and slate; Killzone bunkers, pylons and floodlights). A rival's era is the one you can work out from your view; when your view does not hold their research it falls back to the style's default.
- **G5: units in a city stand to its sides.** Combat units to the right, civilians to the left, so the town stays visible; name plates are drawn after units so they always read.
- **G5: resources are tokens drawn each frame**, not baked into chunks, so their icons stay sharp at every zoom and the terrain chunks need no rebuild when the icon atlas finishes loading. A resource's icon is `res-<id>` in assets/icons.svg; anything without one falls back to a gem in its class colour.
- **G5: production smoke is cosmetic.** Your cities smoke while they are building something; rivals' smoke once they reach population 4. Both stop with reduced motion.
- **The game screen loads lazily (brought forward from G8).** `src/ui/app.js` imports `src/ui/game.js` with `import()` when a game starts and prefetches it when the title screen is idle, so the first load (index.html, CSS and the scripts the title and the AI worker need) fell from 936 KB to 651 KB.
- **G6: animations play after the game has changed.** The map already shows the result when effects play; a walk that is waiting its turn shows the unit at the start of its path, and a unit that died is shown as dust where it fell. Nothing in `src/ui/hud/playback.js` or `src/render/layers/effects.js` writes to the game, and a browser test plays the same turns with everything on and everything off and compares the fingerprints.
- **G6: rivals' moves replay after the computer has finished.** The worker plays every seat at full speed as before; only then are the moves you could see queued one after another (in full at your walking speed, quickly at 70 ms a hex, or not at all). The camera waits for the queue (at most 2.5 seconds) before jumping to your first job.
- **G6: three animation settings.** Unit animations (normal, fast, instant), rivals' moves (in full, quickly, off) and moving the map to battles against you. Reduce motion switches off walks, lunges, flashes and dust but keeps the damage numbers and city banners, which carry information.
- **G6: the battle event records where the attack came from** (`from`), so arrows and lunges know their start; it is part of the event only, not the game state, so saves and fingerprints are unchanged.
- **G6: the turn summary lives in the notifications panel** as a collapsible "Last round" list, so it needs no new panel or space on screen. It lists what concerned you: battles you were in, units lost, cities taken or founded nearby, wars and peace, what you learned and built, wonders and offers. Items with a place move the map there.
- **G7: saves carry a small optional "meta"** (faction, leader, portrait path, colour and a text-encoded thumbnail of the explored map, about 1.5 KB) for the Continue and Load cards. Nothing in the game reads it and older saves without it still load, so no save version change or migration is needed.
- **G7: autosave frequency and count moved to Settings.** They are about this browser, not about one game, so the setup screen no longer asks; a game started before still honours its own choice until Settings says otherwise. Keeping fewer autosaves than before deletes the oldest.
- **G7: "Ask before ending a turn" guards Shift+Enter.** The Next button never ends a turn while units wait (it selects them), so the question only arises with the new Shift+Enter (end the turn now); with the setting on, the first press warns and a second press within three seconds ends the turn.
- **G7: auto end turn waits for quiet.** It fires once per turn, a moment after the last order, only when no unit, city, battle, capture, event, sheet or animation is waiting.
- **G7: the colour-blind safe palette is Okabe and Ito's**, assigned by seat, applied at once to the map, units, cities and minimap; switching back restores the faction colours.
- **G7: setup keeps every option; only the layout changed.** Tabs (Rules, Map, Players, Victory, Advanced) and a summary card hold the same fields with the same names, so setups and saves are unchanged. Rival and team rows fold away unless opened.
- **G7: the title's world is the game's own map view on a fixed seed**, imported after the title appears so the first load is unchanged; it pans only while the title shows and holds still under reduced motion.
- **G8: the score chart samples the game rather than the game recording history.** The game screen notes every faction's score at the start of each of your turns and keeps the samples in the save's optional meta; the rules and the fingerprint are untouched, and a game loaded from an older save charts from that point on.
- **G8: queue arrows needed two small commands** (moveQueueItem, removeQueueItem), validated like every other command and stored with short keys, so a game with them replays exactly.
- **G8: the battlefield gets the units' sprites through the mount options.** Battle modules may only import their own code, so the game hands the tactical module a `sprite(type, side)` function; a module that ignores it still works.
- **G8: a city opens on its Production tab**, because the usual reason to open one is to choose what it builds; stepping between cities with the arrows or [ and ] keeps the tab you are on.
- **G9: the camera keeps to what you have explored.** Zooming out stops where your explored land (plus two hexes) fills the screen, and panning stops two hexes past it; a small explored area is centred. So that a turn-one player is not locked in close, the camera may always zoom out to 55% (just into the strategic view), even if that shows parchment around a small empire. The map viewer, with no fog, uses the whole map.
- **G9: zooming out into the strategic view centres on your empire** (the middle of your cities, or of your units before you have one), rather than on wherever the pointer was.
- **G9: the plate guard nudges, it never fights you.** After the camera jumps (selecting a unit, a notification, the minimap), it pans up or down by the smaller amount that leaves no city name under the selection panel, as long as the selected unit stays in view; if no such move exists it stays put. Dragging the map is never corrected.
- **G9: a town is drawn over its units only when two or more are inside.** One garrison already stands to the side of the town; with more, they would hide the buildings, and the stack count and name plate still say who is there.
- **G9: Killzone renames the base trees rather than removing them with cascade.** Killzone has no units or buildings of its own for most of the tree, so a cascade removal of the base techs and civics would also have removed every unit, building, policy and government that needs them. Instead each tech and civic is changed in place to a Killzone name: the same ids, places, costs, boosts and unlocks, so the AI and every requirement work as before. The boost conditions (such as "Build a mine") were already free of ancient-world names, so they stay.
- **G9: the fog of war is drawn like the ground**, per art pixel in the terrain's chunks, dithering across the edge between seen and visible hexes with the same pattern, and fraying where the land frays into the unexplored. A chunk's fog is rebuilt only when the fog over it changes.
- **K1a: the active world lives at the top of the state; the rest are parked.** Rather than rewriting the hundred or so places that read the map, units and cities, one world is active and sits exactly where a one-world game keeps its data, and the others wait whole under `state.worlds`. Turns and commands swap a world in when they need it. Every existing rule works on any world unchanged, and the risk the plan named (touching most of the engine) mostly disappears.
- **K1a: no world field on units and cities, and no save migration.** Where a unit or city is follows from which world holds it, so the planned `world` field would only duplicate that (and could disagree with it). A one-world game never gains `state.world` or `state.worlds`, so it stays byte for byte the same: the turn-120 fixture games replay to identical fingerprints after every command, and old saves need no migration.
- **K1a: worlds switch on by being listed, not with a tuning setting.** Only the base ruleset may add new tuning settings, and adding one would change every ruleset (and every save's ruleset hash). Listing worlds is the switch; a mod that removes them all switches it off.
- **K1a: what runs per world and what runs once.** Per world: cities and units at the start of each faction's turn, raiders, sight, the front line. Once for the whole game: government, diplomacy, trade, espionage, culture, events, religion's spread, knocking factions out and victory (the last two look at every world's cities and units). Some once-a-game systems still only read the active world (diplomacy's and religion's rounds, trade routes); that only matters once units travel between worlds, and K2 will make them world-aware where it does.
- **K1a: the AI plays the active world only.** A two-world test game plays fine, but the other worlds' units wait for orders. Star map AI and theatre AI are K5; until then, no real game puts armies on two worlds.
- **K1b: the computer plays every world, one after another, each turn.** A seat plays its orders on the first world, then the next, each order tagged with its world; only the last world's end of turn really ends it. The AI forgets its picture of the map when the world changes. In the two-world test games it gives about 1,000 orders over 60 turns with none refused.
- **K1b: switching worlds changes nothing in the game.** It is purely what you look at; your orders then carry the world on screen. The map view keeps each world's terrain chunks, so switching back is instant, and redraws only what was explored or built there meanwhile.
- **K1b: the top bar shows the whole empire; the panels show the world on screen.** Gold, science and the rest are the empire's, so they total every world. Cities, units and the needs-attention list are about the world you are looking at, with one item (and the Next button) pointing at any other world still waiting.
- **K1b: one capital per faction, unique city names across worlds.** A faction's first city on any world is its capital, and names come from one list for the whole game. Both checks now look at every world; one-world games are unaffected (the fixture replay test proves it).
- **K1b: the test mods appear in New game only in Developer mode.** The Helghan stand-in map is the Corinth front mirrored and recoloured, so the two worlds look different until K4 draws real maps.
- **K2: Extrasolar War is its own conversion, built on Killzone.** Killzone: The Front stays as it was (and its turn-120 replay keeps proving one-world games are untouched); Killzone: Extrasolar War depends on it and adds the worlds, lanes, ships and scenario. The loader now lets a conversion be used with the one it is built on (it names it in dependsOn), and setup loads that one first; two unrelated conversions are still refused.
- **K2: the star map switches on by listing lanes**, as worlds switch on by being listed. Its numbers (fleet size 6, army groups of 4, strike strength 60, anti-air range 2, landing moves 1, supply drop heal 15, three battle rounds) are in base tuning under space, so a mod can change them.
- **K2: a fleet holds an army group per point of capacity** (cruiser 3, transport 2, dropship 1), and dropships are what let you land away from a base, so a lone transport can only reinforce your own bases. Until K3 adds landing bays, any of your bases is a landing bay, and units embark at or beside one.
- **K2: space battles are fought at once, three rounds, warships first.** Damage splits by each side's share of the strength in orbit; a side left with no warships loses its other ships too (and any army aboard). Odds come from 24 trial fights on a copy with their own dice, so looking at them never changes the game.
- **K2: orbital strikes use the land combat formula at half the slope** (strength 60 against the target's strength), so a strike hurts but rarely wipes out a fresh unit in one go. Supply drops heal and are recorded for K3's supply rules.
- **K2: a blockade cuts that world's credits for its enemies before upkeep**, so costs are still paid; the top bar does not show the cut yet. Trade routes are not cut yet (K4 economy).
- **K2: what you see of space.** Every world and who holds its bases, always; enemy fleets only where you have a base or a fleet, or next to one; every long jump in flight.
- **K2: the computer leaves its fleets at home** until K5's star map AI; it builds no ships, so nothing is wasted. Ships pay upkeep and never stand on a map.
- **K2: upkeep's free allowance applies per world** (each world's cities and units are paid for in turn). With several worlds that is a little generous; K4's economy will settle it.
- **K3: supply follows the front.** Bases supply 4 hexes, depots and command posts 3, landing bays 2, a supply drop 2 for a turn, but supply only spreads through hexes your side holds by more than 25 points of front control. On a world without a front everyone is supplied. Cut off: -10 health a turn, no healing, -5 strength, surrender after three turns. All in tuning.supply (off in every other game).
- **K3: who built a work is remembered** (map.works, made only when the first work is built), because a trench helps whoever built it and hurts their enemies, whoever holds the ground later.
- **K3: engineers are the existing builders** (three charges, one per work). Works go anywhere your side holds, not only inside your borders; a job of several turns keeps the engineer busy, and walking away abandons it.
- **K3: artillery batteries fire by themselves** at the nearest enemy within 3 each turn while one of your units stands in them, rather than giving that unit a ranged attack. It plays the same at theatre scale and keeps the battery's job readable.
- **K3: storms keep a fixed rhythm** (Helghan: one turn in four), so you can plan a landing around them.
- **K3: a world is held by whoever holds every key site with no enemy army or base left** (on a station, only the reactor counts). Who holds each world is recorded from the start; the star map shows it.
- **K3: not yet.** A command post that new units can be sent to, the comms relay's extra sight, the petrusite extractor and arc towers needing petrusite (K4 resources), Kerberos's bridges, breaching charges on stations (K6 battles), Vekta's defenders' bonus (K4), and the computer building works or minding supply (K5).
- **K4a: the war clears the ancient world out by data.** Extrasolar War removes every base tech and doctrine with cascade (taking what needed them), then every remaining base unit, building and resource, and religion, and adds its own. Only the capital building (as Headquarters, which the economy needs) and farms stay. Killzone: The Front still uses the renamed ancient tree.
- **K4a: the Killzone factions keep their ids.** The ISA becomes ISA Strategic Command and the Helghast becomes Helghast Army High Command (their leaders, portraits and city names carry over); four factions join them. Each side shares its kit: units and buildings can be limited to a side as well as a faction.
- **K4a: traits use the effects Atlas already has** (cheaper infantry, vehicles, ships, dropships or militia, faster healing, more sight, extra industry or credits). Traits that need rules of their own (fleets moving further from Ardent, partisans when Vekta is lost, Shadow Marshal raids, free recon sweeps, faster fortifications) wait for K4b and K5.
- **K4a: projects that do something stand in the base like a building,** so their effects reach (the flagship, orbital guns, cheaper militia). Projects with no effects, like the science victory parts, are unchanged.
- **K4a: research costs** 25, 65 and 130 (plus a little per column) across the three eras, and doctrines 20, 50 and 110: about ten techs by turn 60 for the computer, so a 120-turn war reaches its last era.
- **K4a: an ally's base takes your army groups** like your own, since a side shares its landing grounds.
- **K4a: the maps stay generated from fixed seeds** (the plan allowed a generator recipe), now with each faction's bases and garrisons, petrusite and fuel. Bigger, hand-drawn home worlds can come with K7's art.
- **K4a: the computer over-builds engineers** (it values them as builders). That is AI tuning for K5.
- **K4b: propaganda turns into war support by itself,** every 25 a point, up to 3 a round for a side, so there is no extra button to press each turn; religion is off in this war, so propaganda has no other use yet.
- **K4b: the council favours whoever is behind.** Each faction proposes its ambition's world (or one it backs on the star map) and votes for it; the most votes win and a tie goes to the faction with least glory. Proposals that name no world (Strategic Command's ambition is battles) simply back someone else's.
- **K4b: the winner is the side's glory leader,** recorded as the game's winner; the rest of the side share the victory. The victory panel's rows show each path's progress.
- **K4b: when the campaign's time runs out,** the side with more war support wins (then more worlds held), replacing the score victory, which, like conquest, is off in this war.
- **K4b: arms deals are for credits only** for now, at twice the unit's cost and 10% more with each sale. Paying in petrusite, and Stahl's price rise when refused it, wait for a real economy of resources.
- **K4b: separate peace and the petrusite warhead are left out.** Separate peace is optional and off by default in the plan; the warhead was an open question there (keep, option or drop). Both can come back as setup options.
- **K5: delegation lives in the game, its play on the page.** `setDelegation` records each world's stance in the game (so saves keep it); the delegated orders are ordinary commands played just before your end of turn and kept in the log, so replays stay exact. The theatre commander moves, fights and fortifies only: research, production, diplomacy and fleets stay yours.
- **K5: the stances are fixed names, their meaning is data.** Hold the line, Advance and All-out assault are the three in the plan; what each does to the AI's odds is in `rules/killzone-war/ai/weights.json` (theatre.stances).
- **K5: the turn report is a message and a line on the star map,** not a separate screen, so it costs no extra click; the reason it gives is the AI journal's most common reason that turn.
- **K5: units in a delegated theatre do not need orders,** so they leave Needs attention and never hold up ending the turn.
- **K5: the campaign length follows the game speed** (Quick 80, Standard 120, Epic 200 turns), giving the plan's three lengths without a new setup option.
- **K5: a dead heat is a coin toss.** At the time limit with war support and worlds level, the side of the first (shuffled) seat wins. Glory was tried as the tie-break but some factions earn it by holding ground, which always handed ties to the same side. The simulator reports dead heats apart, like stalled games.
- **K5: the key site march and landing rules are for wars across worlds only,** so Killzone: The Front's one-world AI plays exactly as before (it was never raced against these changes).
- **K5: not yet.** The section 7.1 balance targets (see docs/AI_TUNING.md), allies following the council's objective beyond what the target score gives, splitting fleets, setup's default delegation, and grouping the AI journal by world.
- **K5 balance: allies on a side share sight** (tuning warSupport.sharedSight, on in Extrasolar War only). Without it a fleet could not see the allied troops it was meant to carry, and you now see what your allies see.
- **K5 balance: a key site your side holds supplies the ground around it** (supply.siteRange, 3 in Extrasolar War, off elsewhere), so a captured station keeps its garrison. Supply is gentler in this war: 5 health a turn cut off and surrender after 5 turns (was 10 and 3), supply drops cover 3 hexes; at the plan's numbers no landing could get further than two hexes from its drop.
- **K5 balance: landing bays need no research,** since the plan has a landing hold on "until a landing bay is built" and the fleets rarely had the tech.
- **K5 balance: the time victory needs a clear lead.** At the end of the campaign a side must be ahead on war support by 5 or more (victory params.margin); closer than that the side holding more worlds wins, and only a dead level game is a coin toss. Without it most games were won by a single point.
- **K5 balance: glory rewards deeds over holding still.** Held ambitions pay every 10 rounds, a battle won is worth 5, and the two fleets' ambitions include landing on the worlds they actually fight for (Ardent for the ISA Fleet; Halcyon and Bastion for the Helghast Navy). Landing glory now pays on any world an ambition names, not only home worlds; the war support penalty is still for home worlds only.
- **K5 balance: computer armies are bigger in this war** (4 units a base at war, was 2), so the fleets have troops to carry.
- **K5 sieges: cruisers can bombard bases** (tuning space.strikeCity, 40 in Extrasolar War, off elsewhere). A strike on a base's hex hurts the base as well as its garrison (less in a bunker), and the base does not heal the next turn. The plan's cruisers bombard; until now they could only hit troops.
- **K5 sieges: the computer besieges.** With 3 of its side's troops on a world it gathers on the nearest enemy base and then attacks it, and the defenders around it, on siege terms (data: theatre.siegeUnits, siegeRange, siege); a base attack still needs a fair trade. Fleets clear the ring of defenders with strikes before bombarding the base, and ferry troops in waves.
- **K6: battles are built through the adapter only.** The vendored battle sim is unchanged; works become the extras it already takes (dug-in defenders, order points, artillery, the tank) and stations use its built-up map. True landing waves (the sim's reserves only work on skirmish maps with a headquarters) and corridor maps with breaching points and a reactor need changes in the Killzone repo first, as the plan requires; that repo is not attached to this session, so they wait.
- **K6: landing battles are auto-resolved,** like space battles: a landing is several fights in a row (one per wave), which the platoon battle cannot stage without those changes.
- **K6: platoon battles do not follow strength as closely as auto-resolve** (measured: a 40-strength attacker against 30 comes off better in 8 of 20 platoon battles, but 20 of 20 auto-resolves; at equal strength 8 and 6). This predates K6 (phase 19). Thinning the weaker side's soldiers was tried and made it worse (the sim's points scoring decides close battles), so the plan's "within 10 points of auto-resolve" needs the sim's own scoring changed, in the Killzone repo.
- **K6: wire is a fortification with an extra order point,** not the mirrored trench-line map: on that map the attacker came off better more often, the opposite of what wire should do.
- **Tools: tools/gen/killzone.py is behind its own files.** Its text and mod.json were extended by hand in later phases, so re-running it drops content; only its tuning section was updated for K6, and those two files were restored. Treat the files as the source until the generator is brought up to date.
- **K7: a world's look is a tint in its data,** blended into its terrain and feature colours, rather than a new terrain set drawn per world. Every world reads differently straight away and a skin can change it; hand-drawn terrain for each world can replace it later through the art registry.
- **K7: the War room lives inside the star map** (a button in its header, Back returns), so the war's politics are one click from the map that shows them. The support chart is kept with the save's meta like the score chart, so it never touches the game itself.
- **K7: the landing planner uses the orders' own rules** (orderZones checks each hex with the order's validation), so what is green is exactly what the order will accept.
- **K7: units are drawn per side, coloured per faction.** Each unit has one sheet for the ISA's look and one for the Helghast's, and the game tints it in each faction's colour, as the Killzone conversion does; six separate sheets per unit would have tripled the download for little difference.
- **K7: the new vehicles are original designs** drawn with the puppet renderer from Matthew's Killzone project (tools/gen/unit-art/vehicles.js, MIT), the same size and view as his tanks, so they belong beside them; the troopers and the tank are still his.
- **K7: ships are drawn at run time** on the star map and in the fleet panel (small pixel ships in code, src/render/starmap.js), since ships never stand on a world's map and need no sprite sheet.
- **K7: a storm is drawn in screen space** over the map (an ash-red wash and blowing streaks), moving only with ambient effects on and never with reduced motion.
- **K7: the war works are drawn in code** (src/render/art/worksArt.js), like the map's other improvements, so they stay crisp at every zoom and need no downloads; they are not coloured by owner (the map already shows whose ground it is).
- **K7: not done.** A separate fleet panel screen (the star map's side panel already holds the fleet's ships, cargo, moves and orders).
- **K5c: orbital reconnaissance.** In Extrasolar War (tuning space.orbitSight), while your side holds a world's orbit and a fleet of yours is there, you see the whole world. Invasions need to see where they land; without it the computer, like a player, landed blind. Off in other rulesets.
- **K5c: assault landings.** A group of three or more landing on a world with an enemy base comes down two hexes from that base (starmap.assaultDistance), never beside an enemy, so a siege can start at once; other landings keep their distance.
- **Matthew's choice: every faction ships its own army.** Each faction without a fleet starts with a transport and a dropship at home; a full assault group may land without a cruiser, since held ground supplies it.
- **Matthew's choice: besieged bases weaken.** Enemy troops beside a base on two or more sides cost it 15 health at the start of its owner's turn, and it cannot heal (tuning supply.siegeAttrition, siegeRing; off elsewhere).
- **Matthew's choice: the territory victory counts bases.** Hold 7 of the 10 bases for 10 turns (warSupport.holdBases with the victory's params.bases); the worlds count stays for rulesets without it.
- **Bigger transports were measured and not kept** (no difference: invasions seldom filled two groups).
- **K4 traits are generic effects driven by data.** fleetRange (extra lanes for a fleet starting at a named world), extraStrikes, workSpeed (a share off war works' build time on named worlds, capped at 90%), partisans (units that rise within two hexes of a base the faction loses on a named world) and reconSweep (a free circle of sight once a turn). Any mod can give them to any faction.
- **K4: the Navy's extra lane is one more jump the same turn,** not a longer jump: after its first move a fleet that started at Ardent may move again.
- **K4: a recon sweep lasts until the end of the next round,** so what it shows is still there on your next turn; sight-sharing allies see it too. It is one sweep a turn in total, on whichever world you choose.
- **K4: Shadow Marshal sabotage** is a unit order, not an espionage mission: a team next to an enemy work wrecks it, or next to an enemy base takes 30 health off it (tuning combat.raidDamage). Either ends the team's move. Using Atlas espionage would have needed spies posted in cities, which does not fit raids behind a front line. The computer sabotages when a team is beside a target, but does not yet send teams looking for targets.
- **K4: paying Stahl in petrusite** is open to any ally who holds petrusite and halves the credits (warSupport.armsPetrusiteShare). The petrusite is not used up, because strategic resources in Atlas are held, not stockpiled. The "Stahl raises prices if refused petrusite" event is not built.
- **Matthew's choice: war weariness.** Each round the side holding fewer bases loses support for each base it is behind (warSupport.weariness 3, wearinessMax 6 in this war; off in other rulesets). It counts bases, not worlds, to match the bases victory.
- **Matthew's choice: the push for the enemy home world** is AI behaviour (starmap weights), not a rule: from turn 30 the enemy home world is a more attractive fleet target, but only while your side's support is at least the enemy's, so a side that is losing defends instead of throwing its fleets away.
- **K8: who holds each base is public.** The star map names every base and its faction on every world, fog or not, as both sides' high commands would know. Troops and fleets stay hidden by the fog as before.
- **K8: the briefing opens once,** when a new side war starts (not when a save is loaded), and again from the faction chip. Tests and tools skip it with ?nobrief=1.
- **K8: one world picker** (a drop-down) in games with more than three worlds; two- and three-world games keep their tabs.
- **K8: the reference shows your side by default.** A unit for the other side, or for one faction of the other side, is hidden until "Show both sides" is ticked.
- **K8: a new ship joins the biggest of your fleets in that orbit** with room (it joined the first one found).
- **Matthew's choice: home worlds start developed (K9).** Helghan was a colony; to keep the sides even, Vekta gets the same start (bigger bases, barracks and a War exchange, a worked mine, two worked farms, running extractors). KW_DEVELOPED=0 in the generator gives the old start.
- **K9: map presets may place improvements** (a legend letter with improvement) **and starting buildings** (a base's buildings list), generic for any ruleset.
- **K9: one amenity per 4 citizens in this war** (amenities.citizensPerAmenity), since it has no luxury resources; the base game keeps 2.
- **K9: balance tests are now 10 to 20 games** (Matthew's rule), so small effects will not show; the last 100-game batch is recorded in AI_TUNING.
- **K10: events name their world.** Turn processing tags each event with the world it happened on, and an order's events with the world it was for (generic; the war news needs it).
- **K10: the war news is what your side would know:** every base taken or lost and every world won, landings, orbit battles, strikes and enemy fleets only where your side has a base or a fleet, sieges on both sides' bases, your council's choice, and war support moves for both sides with their reasons. At most ten lines a turn, losses first.
- **K10: Matthew's choice of operations shows what is already happening** (the council objective, allied fleets with troops and where they are bound); it does not give orders to allies.
- **K10: the time limit tie-break counts bases** when the bases victory is on (warSupport.holdBases), worlds otherwise.
- **K10: in a war of fixed worlds the New game presets set only the speed** and keep every faction.
- **H1: the Mediterranean is 88x46 at about 66 km a hex** (the design said 84x48 at 60 km), so Persepolis (52.9 E, needed by Persia's goals) is on the map. The map is an equirectangular projection true at 37 N.
- **H1: real-world maps are a world kind of map preset** (rules/earth-maps, a developer-only mod for now): rows and a legend as before, plus rivers on hex edges, a region layer (a letter per hex, a legend, label positions) and start markers. A world preset plays as an ordinary game; its start markers are used first and fair starts are found for any other players.
- **H1: the draft regions are seeded from points** (each land hex goes to the nearest seed on its own landmass) and corrected in the editor; Natural Earth's own region polygons decide terrain, not region names.
- **H2: a theatre is its own mod type** (after conversions, before tweaks), one per match and never with a conversion. Its era window is applied by the loader after the theatre's files, the same way the lock-era tweak removes later eras: techs, civics, units and wonders of a later era go (with everything that needs them), and every earlier era is granted at the start.
- **H2: the era shown never drops below the theatre's first era**, so a game that starts in 218 BC reads Classical even before a Classical tech is learned.
- **H2: a historical city of size 3 or more starts with two rings of land** (a new city has one), since a city of long standing holds its hinterland; without it big old cities starved in their first turns. A city can set its own borders in the data.
- **H2: domination in a theatre is by region share.** A faction holds a region when its cities own more than half of that region's land, and wins by holding the theatre's share of regions (default 60%) for its number of turns in a row (default 10). A theatre switches conquest off in its victories data (both test theatres do).
- **H2: everyone in a historical setup has met everyone**, because the powers on the start date already knew each other.
- **H2: a historical unit that cannot stand where the data puts it** (on the sea, or on a hex a unit of its kind already holds) goes to the nearest hex that takes it, within three hexes, so a slip in the data never puts a soldier in the water.
- **H2: the test theatres reuse the base game's civs** and stay developer-only; the real rosters, leaders and uniques come with H5. Until H4, the roster cards say goals arrive with the historical victory.
- **H2: the Mediterranean's coasts between 33 and 39.5 degrees north are grassland** (they were plains or desert), so Carthage, Alexandria and the Levant can feed a city.
- **H3: a minor power is an ordinary faction flagged as minor** (after the players in the faction list, played by the computer), so cities, units, combat, turns, diplomacy and conquest all work unchanged. It never founds a city or trains a settler, never wins (victories are judged on the major powers only), and its units stay home to defend.
- **H3: minor types live in the base game** (rules/base-ancient/minorTypes.json) so every theatre shares them; each theatre lists its own minors (minors.json) with their cities and army. A minor can give a different gift unit from its type's (Numidia's horsemen).
- **H3: patronage is by influence** (tuning.minors): 1 point for 2 gold, +3 a turn for each trade route into its cities, +8 for each unit of its enemies you kill, fading by 1 a turn, capped at 150. The patron needs at least 30, and a rival must beat the patron by 10 to take over, so a patronage is not lost to the first small gift.
- **H3: a minor joins its patron's wars and leaves them at the peace** (only the wars it joined; wars declared on it stay). It will not make peace with its patron's enemies.
- **H3: the computer needs twice the usual edge to attack a minor** (ai minors.warNeed), because in test games it kept attacking them and losing their bonus.
- **H3: the 600 BC test theatre's Carthage start is boxed in** by sea and mountains on the generated map (found while testing gift units); to be fixed on the real map in H5.
- **H4: a goal scores once, the first time its condition holds at the end of a round**, and keeps its points even if the city or region is lost again. Goals that can only be judged at the end ("most" of something, gold at the end, never losing) are judged in the theatre's last round.
- **H4: the historical victory replaces the score victory in a theatre**; the score breaks a tie on goal points. Domination can still end a theatre early.
- **H4: "a civ gone" needs that civ to have been in the game**; a civ nobody played does not count as gone (no free points in a smaller game).
- **H4: "a war won" means the war ended (by peace, or with the enemy gone) with you having taken more of their cities than they took of yours.**
- **H4: "plunder" counts cities taken from others**, the nearest thing the engine has to plunder.
- **H4: two extra condition types**, `cities` (cities held, or the most at the end, for Persia's "most cities") and `anyOf`/`allOf` (for goals such as "Carthage no longer exists or Carthago is Roman").
- **H4: the named regions are in every player's view** (masked by fog like the terrain), so the computer can plan around goal regions without peeking.
- **H5: the Ancient Mediterranean follows the sources over the first draft** where they disagree: the Sacred Band is a spear unit, Egypt fights with Machimoi and Carian mercenaries (the Saite army of 600 BC, not New Kingdom chariots), the Gauls' third unique is the Soldurii (druids did not fight), the Scythians' is the axeman (a kurgan is a burial mound), and goals name "the Persian capital" and "Memphis or Sais" rather than places founded later. The details and sources are in docs/theatres/ancient-med-sources.md.
- **H5: the islands are left out of every goal.** Sicily, Sardinia, Corsica, Crete, Cyprus and the Balearics cannot be reached on foot, and the engine cannot yet carry an army by sea, so a goal needing one could never be met. Carthage's first goal became its African homeland; the islands come back when armies can embark.
- **H5: each civ has a home goal it can reach on foot (2 points, with an early bonus) and two harder ones**, so that every civ can score; the defensive "never lose" goals are worth 1 point because they are met in most games without trying.
- **H5: the map was corrected in two places** through the editor's overrides: the Bagradas plain behind Carthage (drawn as mountains) and the Kur valley round Pasargadae and Persepolis (drawn as desert) are farmland. Greece starts in Attica one hex north of Athens' coast hex so Sparta, a minor power, is not too close to found a city.
- **H5: in a historical theatre the computer founds its first city on its true start**, rather than walking off to a better scored site.
- **H5: two AI fixes found by the theatre** (each behind a data switch and measured, docs/AI_TUNING.md): scouts explore instead of being posted as city guards, and wake again once there is new ground; sleeping settlers and builders look again each turn instead of sleeping for good (Rome's builder had fallen asleep on the only hill out of Latium and blocked every settler). The second helped in the theatre but not in the base game, so only the theatre switches it on (its own ai/weights.json).
- **H5: the Numidian cavalry needs no technology**, so Carthage has a scout from the start (it replaces the scout, and Carthage could not explore without it).
- **H5: new goal kinds**: a civ's capital whatever it is called (`holdCity: { capitalOf }`), a number of regions (`holdRegions`, with `except`), and a road from the capital to a region (`roadLink: { from: "capital", toRegion }`, the Royal Road).
- **H6: armies at sea (embarking)**, switched on by data (tuning.embark: a tech, the waters allowed, a defence strength), so the base game is unchanged. Going to sea or coming ashore takes the rest of the turn (finding boats); water to water costs a move; only shallow coast, never the open ocean; at sea a unit cannot attack, found or build, does not heal, and defends at the embark strength (10) with no bonuses, so warships are its natural enemy. Medieval Europe switches it on with Shipbuilding, which every civ knows in 1066: the year's two invasions of England can be played.
- **H6: faiths founded before the start** are listed in a theatre's setup (founder, holy city, beliefs, followers); the followers' cities start wholly of that faith. A founder nobody plays leaves the faith to whoever holds the holy city. The base game's invented faiths are removed in the theatre, so no new faith can be founded.
- **H6: the Latin Church is founded by the Papal States, a minor power.** Eight of the eleven civs start Latin; if one of them founded it, it would start close to a religious victory. As it is, the religious victory is a long shot for Byzantium (Orthodox) or the Seljuks (Islam), the two powers under most pressure in history.
- **H6: Medieval Europe is balanced on paper** (CLAUDE.md, Nov 2026). Uniques are the unit they replace plus one edge worth about 10 to 15 per cent at a matching cost (a strength point is worth about 4 to 5 production at this era). Every civ has a homeland goal of 2 points it can reach from its 1066 lands, a middle goal of 2 and a hard goal of 3, with early bonuses where history gives a date; 6 or 7 points each before bonuses. The largest starting powers (Byzantium with Constantinople at size 8, the Empire, Rus' and England) have the stiffest hard goals (Anatolia, Italy and Rome, the Pontic steppe, a war won against France); the smallest (Scotland, Norway, Poland, Hungary) have homeland goals within one or two cities' reach, and Norway and Scotland compete for the Isles.
- **H6: the Europe map** (tools/gen/earth/europe.json) runs from Ireland to Baghdad and Trondheim to Jerusalem at 66 km a hex (66 by 64), with 61 named regions; Iceland is outside it. The map format names each region with one character, so a map can have at most 62 regions; the generator now refuses more (the first draft had 72 and its regions wrapped round).
- **H6: a theatre chosen in New game plays its whole roster by default** (the rival count fills to the roster); before, the count stayed at the previous game's, which could leave out a civ a faith depended on.
- **H6: AD years read "AD 1066"** in the top bar, as BC years read "218 BC".
- **H1: the generator is pure and tested with hand-made geography**; Natural Earth is fetched into .cache/ne by a sparse checkout and never committed. Overrides live in maps/earth/<map>.overrides.json and the coastline overlay in maps/earth/<map>.coast.json.
- **H1: map edits travel as an ATLASMAP1 code** (gzip and base64, like save codes), since the site cannot write to GitHub.
- **K3: Kerberos's bridges are not built.** The Kerberos map has no bridge hexes or blocked ground to bridge; it needs a map layer for gaps between rocks first.
- **G8: not done yet.** Diplomacy's relationship timeline and a click-across deal table (the deal table still uses number boxes), and playing a full Quick game in each ruleset through the browser as a polish check (the base game's full Quick game runs in the browser suite; the Witcher and Killzone are played in Node by the AI tests). Left for a follow-up.

## After the overhaul

- **Mouse: left click selects, right click acts.** Left-clicking empty ground lets go of the selection instead of sending the unit there; right-click moves and attacks (as in most strategy games on a computer). A left click on an enemy pins its odds in the panel so the panel's buttons can be reached. Touch keeps its two-tap flow. Right-clicking a rival's unit or city opens a menu with Diplomacy, a deal and war, so diplomacy is reachable from the map as well as from D.
- **Auto-select after orders is a setting**, on by default, because jumping to the next unit suits most turns but some players want to keep control of the selection.

## Later

- Nothing yet.

## H6: England's homeland goal no longer needs Wales (Nov 2026)
The sanity run showed England at 0 goal points in all five games. On paper the reason is plain:
every other homeland goal asks a civ to keep what it starts with, but England's also asked for
most of Wales, held by the Welsh minor power. The homeland goal is now three quarters of England
(+1 before 1100), and the hard goal is a won war against France or most of Wales with a quarter of
Scotland, so the conquest of Wales is still worth 3 points, as a hard goal should be.

## H7: East Asia, 300 BC, balanced on paper (Nov 2026)
- **Goals add up to 7 for every civ** (homeland 2, middle 2, hard 3), with early bonuses on
  goals history met early, as in Medieval Europe.
- **Qin starts strongest** (the largest army, Sichuan's food and the most techs), so its hard goal
  is the stiffest of all: the whole heartland, the same test as unification. Chu, the largest
  state, is asked for the most cities and for Xianyang, which needs it to beat Qin.
- **The small and remote powers can reach every goal without conquering a Warring State.** Hann
  scores by surviving and taking the neutral Zhou city; Gojoseon by trade and by retaking the
  Liao lands from Yan; Wa by spreading across Japan and into southern Korea; the Xiongnu by
  raiding and winning battles.
- **Unification gives one wildcard policy slot,** not a victory. Holding seven regions is already
  most of the way to domination (60 per cent of regions for 10 turns), so a bigger prize would
  snowball; one slot marks the moment without deciding the game.
- **Starting food.** Every city with more than 2 citizens starts with no food deficit: the North
  China Plain is grassland (it was the breadbasket of the Warring States), the Taihang and Lüliang
  ranges are mostly hills, and the Xiongnu's Linhu camp sits on the Hetao plain, not the Mu Us desert.
- **Unique units** follow the H6 rule: the unit they replace plus one edge of about 10 to 15 per
  cent at a matching cost, or the same unit made cheaper (Chu's armoured infantry, Yan's wall garrison).
- **Wars at the start:** Qin and Chu (King Huai was seized by Qin in 299 BC), Yan and Gojoseon
  (Qin Kai's campaign in Liaodong) and Zhao and the steppe (Wuling's northern wars). Alliances:
  Wei with Qi, and Zhao with Wei (the talks against Qin of 299 BC).
- **The religious victory is off.** The Hundred Schools were teachings, not churches; the faiths
  are there for their beliefs, not as a race to win.
- **After the sanity run** (docs/AI_TUNING.md): a battle-count goal needs about thirty wins over
  130 turns to stay hard, two trade routes is a middle goal only without an early bonus (now
  three), and a homeland goal never asks for land a neighbour is fighting over at the start
  (Yan's Liaodong is now its middle goal), the same rule England's goal broke in H6.

## H8: each theatre looks its age (Nov 2026)
- **A city's style follows whoever founded it,** not whoever holds it now (`foundedBy`, which
  the view now shares for every city you can see). A Greek city taken by Rome still looks Greek,
  so the map keeps the memory of who built what. The style is `cityStyle` on a civ or minor
  power in data; without one a city keeps the era style from the skin, as before.
- **Four styles, one light direction** (top left, like the rest of the map): Mediterranean,
  northern European, East Asian and steppe. Byzantium, Castile and the Seljuks build in the
  Mediterranean style in 1066; Gaul, the Celtiberians and the Thracians in the northern one.
- **Region names appear only in the strategic view and only over explored land,** so they
  help you read the whole map without giving away what you have not seen.
- **The date goes in the existing turn ribbon** rather than a second banner, so the start of
  a turn still shows one thing; in a theatre it stays up a little longer and is set in gold.
- **The map preview is drawn from the real map and the real starting cities**, so it can
  never disagree with the game.

## Playtest pass: no city starts out starving (Nov 2026)
A starting city that loses food from turn 1 is a chore, not a challenge, so every city in a
historical setup must feed itself on turn 1 (a test now checks both setup theatres). In Medieval
Europe, five did not. The fix is a rule, not a list of special cases: in 1066 a city of size 4 or
more already has its walls and its granary, for civs and minor powers alike; Constantinople also
has its harbour (the grain fleets from Egypt and the Black Sea fed it); and the two small towns
still short, Nidaros and Melfi, start one size smaller. East Asia already passed after H7's map fix.
The granaries help every big city equally, so no civ gains against another.

## Playtest refinement: orders into the fog of war (Nov 2026)
Matthew wanted to send units through the fog, not only to explored hexes.
- **Unexplored hexes are planned as open ground costing 1 move** (land for armies, water for
  ships). The plan reads nothing about them from the map, so it cannot give away hidden
  mountains, rivers, cities or units; findPath's `fogOpen` option does this.
- **The known route wins.** The game only plans through the fog when there is no way through
  explored land, so ordinary orders do not change.
- **Opt in per order.** A fog order carries `throughFog` and the unit remembers it (`gotoFog`).
  Saved games are checked by replaying their command logs, and none of those orders carry the
  flag, so every old game plays out exactly as before. No save migration is needed.
- **Re-plan as the fog lifts:** while walking, a unit plans again whenever it reveals a hex the
  route had guessed at (at most six times a turn). An impassable destination ends the order
  with the usual "blocked" report.
- **The computer does not use it yet.** Its explorers already pick explored targets on the edge
  of the fog; changing that is an AI change and would need its own test against control.

## Districts D1: the engine (Nov 2026)
- **Districts are a fourth kind of production item** ({ kind: 'district', id, tile }). Choosing
  one places it: city.districts gets { id, tile, built: false, cost } with the cost locked, as in
  Civ VI, and the tile is cleared of woods, jungle, marsh, bonus resources and improvements. The
  plan stays if it leaves the queue, so it can be finished later at the locked cost.
- **District tiles are not worked,** planned or built, so every district has a real price in
  land as well as production.
- **Fog and hidden resources do not leak.** Only resources a faction can see, and only rival
  city centres it has found, block a placement. Otherwise the computer (which plans from its
  own view) and the rules would disagree, and its orders would be refused.
- **Minor bonuses add up and are floored per yield,** which gives Civ VI's rule (two adjacent
  districts +1, one nothing) without special cases.
- **The Harbour building's food moves to the Lighthouse,** as in Civ VI. Constantinople starts
  with both, so it still feeds itself.
- **The computer's choice (until D7):** a district is worth its adjacency on its best tile plus
  0.6 of the best building it opens (ai weights economy.districtOpens). Over 100 turns on a small
  map it placed districts in most cities with no refused orders. Like the old AI, it still
  builds few buildings on a small map in the first 100 turns, preferring settlers and armies;
  D7 balances this.
- **Encampment defence, pillage and the remaining districts** wait for D4, as the plan's phase
  list puts them.
- **A kept captured city puts its citizens back to work at once.** It used to keep working its
  old number of tiles until its next turn (a bug the district games uncovered). The three
  turn-120 fixture games were rebuilt for D1 and their replay digests updated.

## Districts D2: housing, appeal and the sea (Nov 2026)
- **Housing is new in Atlas** (cities grew on food alone), built to the Civ VI values in the plan,
  with every number in tuning.housing. It only slows a surplus; a shortfall still starves.
- **The advice line warns when growth is actually being slowed** (a growing city with 1 or fewer
  spare), not at 2 below the cap as the plan wrote: with 2 housing in a dry city, "2 below"
  would fire for every new city from its first turn.
- **The Shipyard's id is 'dockyard'** (shown as "Shipyard"), because the Extrasolar War already
  has a building with the id 'shipyard'. Shipbuilding unlocks it, since Atlas has no Mass Production.
- **The Fishery is everyone's**, as the plan says (Civ VI keeps it for a governor), on coast
  or lake next to land and a sea resource, never on the resource itself.
- **Builders embark after Sailing** through tuning.builderEmbark, separate from tuning.embark
  (armies, H6), so a ruleset can allow one without the other.
- **Setups:** cities of size 5 or more get an Aqueduct where one can go (agreed before D1). Some
  big historical cities still start one or two over their housing (London 5 for 4, Ji 5 for 3)
  because no Aqueduct site fits; they grow at a quarter rate until they build housing, which
  suits a crowded capital. Every starting city still feeds itself.
- **Housing is off in the Extrasolar War** (tuning housing: null) until D5 adds the Hydroponics
  bay, so barren-world bases are not stuck in between.
- **The computer values housing** at 2.5 a point when a city is near its cap and 0.4 otherwise
  (economy.housingNear and housingFar in data).

## Districts D3: wonders on tiles (Nov 2026)
- **One map of wonder tiles, state.wonderTiles** ({ tile: { id, city, built, cost } }), planned
  and built, rather than a list per city: several civs may plan the same wonder at once, each on
  its own tile, and freeing the losers' tiles is one pass over it.
- **The placement preview shows what a tile gives up,** not a bonus: a wonder's tile yields
  nothing, so the tile that loses least is marked best (the computer picks it too).
- **Wonders can't be bought,** as before; placing one only locks its tile and cost.
- **Rival cities only see wonder tiles they have explored** (their own plans always), so the map
  gives nothing away.
- **The computer builds few wonders** (none in a 120-turn small-map test, as before districts);
  D7's balance pass looks at this.
- **The New game and Mods screens now load when first opened,** like the game screen, which
  brought the first page load back from 1,002 KB to 955 KB of its 1,000 KB budget and leaves
  room for D4 to D7.
- **G9's plate test accepts one case only:** a city on the map's last rows that no pan can clear
  without hiding the selected unit (the camera gives up on purpose there); the rebuilt fixture
  game happens to have one.

## Districts D4: every district and the unique districts (Nov 2026)
- **Checked against Civ VI** (sources in docs/DISTRICTS.md, "Sources for D4"). Brought into line:
  the Diplomatic Quarter unlocks with Mathematics; the Government Plaza counts towards the limit;
  the Pyramids need flat land; the Colossus and Great Lighthouse need coast next to land; the
  Oppidum gives +2 per strategic resource.
- **Kept as the plan has them, on purpose:** the Bath and Cothon need no tech (in Civ VI they
  keep Engineering and Celestial Navigation), so Rome and Carthage feel their unique early; the Cothon goes to Carthage (Civ VI
  gives it to Phoenicia, which Atlas folds into Carthage); Hungary's Thermal Bath is a building
  replacing the Arena (Civ VI: replacing the Zoo, which has no medieval equivalent here); the
  Canal stays on Steam Power because it is inactive until a later era.
- **Left out for now:** the Entertainment Complex's +1 appeal and natural-wonder adjacency terms
  (Atlas has no natural wonders yet).
- **Later-era districts are in the data but inactive** ("inactive": true), so the Reference can
  show the whole set and a future era mod only has to switch them on.
- **The Acropolis, Oppidum and Pairidaeza were buildings before;** they are now a district, a
  district and an improvement, matching Civ VI. New games only, as with every district change.
- **Pillage pays gold** (tuning.districts.pillageGold, 25) and **repair costs a share of the
  locked cost** (repairShare 0.25), so raiding hurts without wiping out an investment.
- **The Encampment shoots once Masonry (walls) is known,** the same moment a city can.
- **The theatre wonders and uniques come from one shared generator**
  (tools/gen/theatre_districts.py), so their placement rules sit side by side and stay consistent.

## Districts D5: the Witcher's and the Extrasolar War's districts (Nov 2026)
- **The Witcher renames, it does not rebuild:** base-ancient's districts and rules stay, with
  setting names in its text. The Temple quarter's buildings do not yet take their names from the
  city's faith; that is left for a later polish.
- **The four Witcher uniques are original designs,** each half the cost and keeping its tech
  (like Greece's and the Gauls', unlike Rome's and Carthage's): each leans on what the kingdom is
  known for (Skellige's ships, Nilfgaard's legions, Kovir's mines and money, the Scoia'tael's woods).
- **The Extrasolar War gets its own nine districts** because it replaced every ancient tech,
  which took the ancient districts with it. Changes from the plan's table, for the war's rules:
  - The district holding the logistics hub is called the **Supply yard**, so it is not confused
    with the building.
  - **Road junctions and strategic projects can't give adjacency** (roads and projects are not
    things a district can stand next to), so the Supply yard counts supply depots and command
    posts, and the Propaganda ministry counts the Command centre and Garrisons.
  - **The war exchange, bunker complex, shipyard and orbital defence gun stay in the base centre:**
    every base starts with an exchange, and stations' cramped maps must still build ships.
  - **The Command centre has no buildings of its own** yet (war footing tiers are not a building).
  - **The six uniques use effects the engine already has**, so a few are simpler than the plan:
    Orlock Yards makes ships 20% cheaper rather than letting ships be built anywhere with
    experience; the Combined arms depot makes vehicles and infantry cheaper rather than grouping
    them; the Propaganda spire gives +2 propaganda, which is how war support grows; the Militia
    barracks speeds war works everywhere for its faction, not just near the base; the Orbital
    uplink gives each cruiser one more strike.
- **Housing in the war sits higher than in the ancient world** (6, 5, 4 against 5, 3, 2) because
  the war's bases start at size 4 to 6: they start at or a little under their housing, so they
  grow slowly until they build a Hydroponics bay, logistics hub or med centre (+1 housing each).
- **Starting bases get the districts their buildings need, but keep a building whose district
  finds no room** (a new base owns only the ring round its centre, where a Garrison may not go),
  so no faction loses a barracks it always had. Setup districts keep off farms and mines where
  they can.
- **Killzone: The Front** keeps the ancient districts (it renames the ancient techs rather than
  replacing them) under war names.

## Districts D6: placement screen, lenses and art (Nov 2026)
- **District props are drawn in code** (src/render/art/districtArt.js) with the city styles' palettes,
  so every skin and theatre gets its look for free. Which prop a district uses comes from data
  ("prop"), else the district it replaces, else its id; the war's districts name theirs.
- **The badge under the best tile only** says what gives the bonus; every other tile has it in
  its tooltip, so the map stays readable with a dozen valid tiles.
- **One lens at a time** (Districts or Appeal); turning one on turns the other off.
- **The housing badge shows only near the cap** (one or no room to spare), so plates stay short.
- **Not done in D6:** grouping the build list by district (the Districts tab covers what each
  district holds), and the Temple quarter taking its buildings' names from the city's faith.
- **Keyboard shortcuts stop after a city panel redraws** if focus leaves the game (a pre-existing
  quirk: the panel's button disappears under the pointer). Clicking the map brings them back. Worth
  a small fix later; the tests send keys to the map.

## Districts D7: the computer plans its cities (Nov 2026)
- **The plan is worked out fresh from the state** (once a turn per city, cached in the AI's
  memory), not saved, so it always follows the city's borders and a reloaded game plays the same.
- **Certain adjacency counts in full, hoped-for adjacency at half** (economy.planSpeculative 0.5):
  a bonus from a planned neighbour that may never be built is worth less than a mountain that is
  already there. A first version counted both in full and placed worse (adjacency fell to 1.93).
- **Giving up a good tile costs a little** (economy.planLostYield 0.15 per yield point).
- **Housing is worth most at the cap** (economy.housingAtCap 5 per housing point, against 2.5 one
  short of it): at the cap a city grows at a quarter speed or not at all, so a point of housing is
  worth about a citizen's yields. Builders get +4 per housing point for farms and the like near a
  capped city (economy.builderHousing); research gets credit for housing (techHousing 2, scaled by
  the share of capped cities) and for each district a tech opens (techDistrict 2 times the weight of
  its main yield).
- **Unique districts count 1.3 times** (economy.districtUnique).
- **Kept because it fixes clear faults** (cities sat at their cap building warriors; techs that open
  districts were worth nothing to research) **and measured better** on every target over 5 games.
- **Open:** about 6 cities a game still sit at their cap for over 30 turns, nearly all because
  Engineering (the Aqueduct) is not yet researched by turn 150 and the Granary is already built.
  That is the pace of research, not district planning; worth a look in a later balance pass.

## The Witcher's Continent (Dec 2026)
- **Matthew's choices:** a map with fixed starts (not a full historical setup), large, with a
  faithful layout. Drawn by tools/gen/witcher_map.py from shapes (coast, isles, ridges, lakes,
  river courses) and a fixed random seed, so it can be redrawn by changing a few numbers.
- **Any world map can now place each faction at its civ's marker**, not only a theatre's
  (orderStarts takes the preset); a map with no markers behaves as before.
- **A conversion can offer a fixed world map in Setup** ("offer": true on a kind 'world' preset),
  listed with the generated map types; the size, sea and resource options are hidden for it.
- **Balanced on paper:** each capital gets fresh water (a river or Lake Vizima) or the coast, two
  food resources, a luxury and horses or iron within three hexes, and at least two hill or wood
  tiles beside it. Skellige's isles were enlarged and brought closer to the mainland coast, and
  Kaedwen's capital moved south-east, so no kingdom has much less land within reach than the rest
  (about 120 to 270 hexes; Skellige least, as a sea power). Nilfgaard is a kingdom-sized empire
  here rather than the vast one of the setting, so it does not start with an advantage.

## Killzone: The Front retired (Dec 2026)
- **Matthew's call:** a quick one-front match isn't what this kind of game is for (he has a
  separate real-time Killzone battle game for that), so The Front was removed as an option and the
  Extrasolar War made to stand alone.
- **Folded, not rewritten:** the war's foundation from The Front was copied into
  rules/killzone-war/core/ and loads first, in The Front's original order, so the war's rules are
  unchanged. Proved by dumping the final rules before and after: the only differences are content
  nothing used (the Corinth map, the factory and power plant sites, 54 sprite entries for units
  the war never had, 71 lines of unused text).
- **The Templar and Visari portraits moved** to assets/sprites/killzone-war/ with their recipes,
  so a future art rebuild keeps them. The rest of The Front's sprites (3.5 MB) were deleted.
- **Old saves:** a war save drops 'killzone' from its mod list on loading; a save of The Front
  alone is refused with a message (src/save/save.js retiredMods).
- **Engine tests kept, retargeted:** the front line, several worlds, platoon battles and the world
  list are tested on the war (the invasion of Vekta for a two-sided front, the ISA Fleet's bases on
  Vekta and Bastion for several worlds). Tests of The Front's own content were removed; the
  two-world test mod built on it (test-killzone-worlds) was removed.
- **Found while testing:** the shared element helper only wired up click handlers, so the war's
  world list never switched worlds; it now wires any event handler. Four of the war's leaders
  (Varga, Kerr, Stahl, Orlock) have no portrait and show the drawn stand-in; noted in the art test.

## Killzone leader portraits (Dec 2026)
- **All six leaders share the look**: Templar (ISA blue, three-quarter left) and Visari (Helghast
  red, three-quarter right) were redone with the four splinter leaders, replacing their LPC
  portraits, whose recipes were removed so an art rebuild can't bring them back.
- **Only the RTS game's new sprites**, as Matthew asked: the fine ISA and Helghast riflemen
  (isa-rifle.png, hgh-rifle.png, November 2026) and the waving flags (flags.png) from
  github.com/accipiter117/Killzone at commit 21dcd10, the latest on its main branch (the sprite
  branches are older and already merged). No LPC or code-drawn art.
- **One sheet per side, so each leader differs by** the faction's own colour behind them, which way
  they face (front, or three-quarter left or right) and the side's flag: a head-and-shoulders crop at
  the sheet's own resolution (no stretching), lit from the top left like the map.
- **Built in Chromium like the other unit art** (tools/gen/kz-portraits.mjs), so no new tools are
  needed; the RTS checkout goes to the git-ignored .cache folder.

## Districts D8 reverted (Dec 2026)
- Matthew found the D8 scenes too large: clearly visible, but dominating the city centre beside
  them. His first impression that districts were hard to see likely came from an old save drawn
  before the D6 visuals. D6's smaller props stay; the D8 commit (5f97eda) was reverted whole, so its
  tools, tests and screenshots can be restored from history if a lighter pass is wanted later.

## Ambient sparkle on more of the map (Dec 2026)
- **One recipe per kind of ground** (AMBIENT in src/render/layers/terrain.js): how often it
  changes, how many hexes catch it, colour and size. The sea and lakes refresh every 0.4 s
  (Matthew's ask); land effects run a little slower and sparser so the map does not fizz.
- **The grass is a wave, not random pixels**, so it reads as wind; rivers move along their edges.
- **Seeded by tile and time** (fxRandom), drawn only on hexes in sight, and off with reduced motion
  or the ambient setting, exactly like the original water sparkle.

## Wind in gusts (Dec 2026)

- **Woods and grass move only in gusts.** Matthew chose preview B for grass and swaying trees for woods, but not constantly or everywhere. A gust seeds on one tile (about 1 in 11 to 12 per few-second cycle, raised from 1 in 17 to 20 after playing) and, where it has matching neighbours, passes on to 1 or 2 of them downwind (the wind blows from the west), each a step later so the wind sweeps across. A tile with no matching neighbour still gusts on its own (corrected after Matthew pointed out lone woods never moved). Grassland and plains are one family; forest and jungle are another, independent of grass.
- **Woods are drawn live, not baked into the terrain chunks**, from small cached frames per wood (still, or one of 4 sway frames), back rows first. Mountains and hills within two rows in front of a wood, and improvements on woods, are redrawn over them so the layering matches the old baked chunks. The cache is cleared when tiles change.

## Killzone infantry from the RTS sheets (Dec 2026)

- **One soldier sheet per side for all infantry**, cut from the Killzone: Front Line RTS game's own isa-rifle and hgh-rifle sheets (the half-size @2 copies) by tools/gen/kz-troopers.mjs, because the RTS game itself draws every infantry squad with its side's rifleman. Each unit keeps its own descriptor, but they all point at trooper.<side>.png so it downloads once (about 1 MB less than one sheet per unit). tools/gen/lpc-units.mjs now skips infantry so a rerun cannot bring the old code-drawn troopers back.
- **"smooth" sheets shrink smoothly.** The RTS soldiers are finely drawn (96 pixels tall) and shown at 0.4 scale; shrinking them with hard pixels shimmered, so a descriptor can set smooth: true and the map then smooths only when shrinking (enlarging keeps hard pixels, as in the RTS game).
- **Bunker exhaust.** Bunkers had no chimneys, so working bases never smoked. Every other bunker block now has an exhaust stack (placed without dice so the rest of the base looks the same), and the city art returns a plume recipe: bunker exhaust is darker, denser and drifts sideways more so it shows below the name plate; towns keep their old light smoke.

## K11: worlds with character (Dec 2026)

- **The war's own terrain set, the ancient one left in place.** 35 terrains in rules/killzone-war/terrain.json (written by tools/gen/killzone_war_terrain.py) sit beside the ancient ones, which the war's maps no longer use but the engine's defaults still name. Colours go through the skin's placeholders; a new `look` names the code-drawn motif (placeholders.js) and `ambient` the map effect, so the sparkle, heat haze and grass gusts follow the data instead of the old terrain names.
- **Hazards and bars are generic terrain and theatre fields**, not Killzone code: terrain.hazard (damage, chance, immune), blocksShips, noVehicles, noCity; theatre.blizzard (some turns, on listed terrain only) and theatre.thinAir. Stations no longer bar vehicles wholesale; their decks other than the hangar do, so tanks can hold a hangar and nothing else.
- **Balance on paper.** Ground a base lives on yields 2 to 3 (farmland 3 rations, industrial ground 2 industry, mine terraces 3 industry but slow), rough ground costs a move and gives +2 or +3 defence, and every hazard sits on ground nobody needs to camp on. Ash plains give 1 ration and 1 industry so Helghan's bases can feed themselves (their capitals had grassland farms on the old map); the moons' bases work ice fields for rations.
- **New sites need not be held.** Oil rigs, the Stahl arms works and the Tharsis refinery are worth credits and industry but are marked key: false, so a home world is still taken as before (no enemy armies or bases left), and the offshore rigs never make a world impossible to take.
- **The warhead is a project plus a fleet order** (launchWarhead), like an orbital strike: a cruiser holding orbit, once per project, never on your own home world, a region (or a radius where a map has none) turned to irradiated wasteland, units struck at 70, bases halved, 20 war support and a -20 opinion with everyone. The AI drops it only on a region with at least 5 enemy units or bases and none of its own side's troops.
- **Planets from recipes, bases from the editor.** tools/gen/earth/planet.mjs adds planet, moon, belt and station recipes to the map generator (pure and deterministic, like the earth builder); a world's bases, sites and the scenario landing are markers in its editor overrides (maps/earth/kw_*.overrides.json) and killzone-war.py builds the presets from the generated maps. Bases keep their factions' own names (Pyrrhus, Stahl Foundry, Orlock Yards, Vekta Landing). The planets have no rivers yet.

## The Witcher's Continent redrawn (Dec 2026)

- **Laid out from Matthew's reference map, not copied.** The picture (a 1413 x 2000 world map of the setting) is not committed. Its coastline was sampled hex by hex into a land or sea outline of our own (tools/gen/witcher_map.py MASK, cleaned of lettering and river lines), and mountains, rivers, lakes, region centres and capitals are hand-placed at the picture's coordinates through one conversion (px()), so the whole map shares one scale; the old map's hand-drawn polygons had squashed the south and east.
- **Only the north edge of Nilfgaard.** The map ends below Nazair, Mag Turga and Toussaint (the Tir Tochair along the bottom). Nilfgaard starts in Mag Turga; Ebbing, Metinna and the Empire's heartland, Zerrikania and the eastern wilds are gone, so the map is 58 x 57 (3,306 hexes, a little smaller than the old 74 x 46) and almost all of it is the Northern Kingdoms.
- **Skellige grown 1.8 times** about Ard Skellig (52 hexes): on the picture the isles are a few hexes each, too small for a kingdom to found more than its capital.
- **Regions:** 20 (Cidaris, Kerack and Verden; Angren; Dol Angra; Nazair and Attre; Mag Turga added; Ebbing, Nilfgaard, Zerrikania and the eastern wilds removed). Nearest region centre wins, as before.

## Sea resources (Dec 2026)

- **Crabs, whales and pearls join fish**, all improved by fishing boats. Balance on paper, against fish (+1 food, +1 more with boats, on a coast tile already worth 1 food and 1 gold): crabs trade the food for gold (+1 gold, +1 food with boats); whales are rarer and give production at sea (+1 production, +1 food with boats), the only production the sea offers; pearls are a coastal luxury (+1 faith, +1 gold with boats), so a coastal city has a luxury of its own to work for amenities, as inland cities have wine, silk and incense. Frequencies 0.7, 0.4 and 0.5 against fish's 1.
- **The real-world builder places sea resources last** (tools/gen/earth/build.mjs step 10), after the coasts are made, with their own noise so the land's resources do not move; a coast hex gets one at seaShare (0.13 unless the map's config says otherwise), an open-ocean hex at a fifteenth of that (whales only).
- The base and Witcher turn-120 fixture games were rebuilt and their replay digests updated: generated maps now place sea resources, an intended change.

## Sprite Forge (Dec 2026)

- **A separate page in forge/, not part of the game.** It has its own code and styles and borrows only the bundled fonts. src/ boundary and size checks do not apply to it; eslint and the text check do.
- **The service worker skips forge/.** Otherwise a Forge page could be served from the game's cache, and offline it would fall back to the game's index.html.
- **One engine for the editor and the export.** forge/core/engine.js is copied, unchanged, into every generated sprites.js, so the preview and the game always match. A test renders the live Woodland module and the generated one with a stand-in canvas and compares every pixel.
- **The project JSON rides inside sprites.js between markers**, so the Forge can reopen a generated sprites.js without running any code from it.
- **Speeds are per animation, not per unit**, to keep the Woodland module's IDLE_MS, WALK_MS, ATTACK_MS and HURT_MS. Timelines are named and units point at them, so units can share one (the cat and raccoon share the sword swing) or have their own copy.
- **The Woodland import keeps the 8 sword-swing frames the game shows**; the live module's 9th (a plain stand, never shown because ATTACK_LEN is 8) is dropped.
- **Export to repo uses the contents API, one commit per file**, and skips files that have not changed. The token lives only in the browser's local storage.

## Sprite Forge Phase 1: presets (Dec 2026)
- **Presets are data in forge/presets/, loaded on demand.** index.json lists the templates, the palettes file and the packs; nothing loads until New set, Packs or Palette roles is used (Woodland loads at first start, as before).
- **Palette roles live in the ordinary palette.** Each role takes five palette letters (preferred letters first, any free letter otherwise) and the project also stores the role map (p.roles). The engine and the sprites.js format do not change, so old sets, exports and the game all keep working.
- **Ramps shift hue as well as lightness:** shadows lean towards blue violet, highlights towards warm yellow, by up to 12 degrees, the base sits in the middle. Greys keep their hue so metal stays neutral.
- **Faction palettes leave skin alone**, so recolouring a set never changes faces or fur.
- **Lospec import snaps each ramp step to the nearest imported colour, then sorts by brightness**, so every role stays dark to light. If the fetch fails (no network, blocked), pasting hex codes does the same job.
- **A pack part is a set of layer pieces for one slot**, and a unit build lists its parts plus its settings. When only one part draws a layer it is copied exactly; parts sharing a layer are laid over each other, later slots on top. This is what lets the Woodland units come back pixel for pixel from their parts.
- **forge/sets/woodland.json is gone**: the Woodland pack is now the source of the Woodland set, and the pixel test builds from it.
- **The small beast template uses Woodland's own timelines and speeds**; the other humanoid templates scale them, and the quadruped, vehicle and boat have animations of their own.
- **Engine fix:** a unit with empty legs no longer breaks a bobbing pose (blank template sets hit this). Woodland pixels are unchanged.

## Sprite Forge: Build mode first (Dec 2026)
- **A starter slice of Phases 2 and 3**, at Matthew's request after finding the Forge too complicated: one template (human infantry), one pack (medieval, 45 parts) and a simple Build screen, rather than the whole parts library first. Later chats widen the library (more templates and setting packs) and add Phase 3's locks, seeds and army maker.
- **Build is the front door.** A first visit opens the medieval army in Build mode; anyone with a saved set opens where they left it. Woodland stays one click away (Open Woodland, or Packs).
- **A soldier remembers its parts** (unit.parts, by slot), so swapping one part rebuilds only that soldier. The engine ignores the field, so exports and the game are unaffected. Hand drawing after a swap is lost on the next swap; the help and the Build screen say so, and undo covers it.
- **Parts can carry settings**: a weapon part sets the strike kind, colours and attack timeline. Build settings come first, then each part's on top. Woodland parts carry none, so the Woodland pixel test is unchanged.
- **Thumbnails show your soldier wearing each part**, not the part alone, so the choice is about how the whole soldier will look.
- **Army colours are per set**, not per soldier: a set is one army. Two armies are two sets (or Palette swap a unit by hand).
- **New engine attack kinds, axe and mace**, drawn procedurally like the sword and spear. Existing kinds draw exactly as before.
- **The palette roles were written into the pack** (pack.roles plus their letters in pack.palette), so projects from a pack get faction and skin recolouring with no extra step.
- **tools/gen/forge-medieval.mjs draws the pack** from readable stand-in letters, and tools/gen/forge-sheet.mjs renders a pack to a PNG contact sheet for checking art by eye.

## Sprite Forge: ranged attacks and the full medieval pack (Dec 2026)
- **Ranged attacks are new strike kinds in the engine (bow, crossbow, javelin)**, driven by pose fields: draw (how far the string is pulled, or whether a crossbow is spanned), arrow (how far the arrow or bolt has flown) and fly (how far a thrown javelin has gone); empty draws an empty hand. Old kinds draw exactly as before.
- **Reach is a unit setting for spears and axes**, so pikes, halberds and bills are longer polearms on the same attacks. Reach was trimmed until no soldier loses a pixel off the frame in any animation (a test checks all sixteen).
- **Three new attack timelines on the human infantry template** (shoot, crossbow, throw). The bow is held at chest height so the string never crosses the face.
- **Extras use the tail layer**, so scarves, plumes and sashes sway with the soldier for free.
- Matthew asked for every unit type and setting; this chat did archers and the medieval pack. Next, one chunk per chat: cavalry, heavy troops, beasts and monsters, then ancient, sci-fi and steppe packs.

## Sprite Forge: Witcher-war armies (Dec 2026)
- **Four packs, one per faction, each extending the medieval library** (pack.extends). They hold only their own 20 parts, colours and three soldiers; the Forge merges the medieval parts in when a pack opens, so all 81 medieval parts stay available in Build.
- **Faction colours reuse the medieval role letters**, so every medieval part takes the faction's colours without redrawing.
- **The three witchers are original characters** (names, faces, hair and kit of our own), not likenesses of characters from the books or games, at Matthew's agreement. Faction heraldry is simple and original (a white eagle, a gold sun, a leaf).
- **Cat eyes ride on the head part's settings** (eye and blink letters), so swapping a witcher's helmet or body keeps the eyes.
- **Elf ears are drawn by the leaf headband**, after the hair, so long hair does not hide them.
- tools/gen/forge-art.mjs now holds the shared drawing helpers; forge-medieval.mjs output is byte for byte the same as before the move.
- These are 24 x 32 human soldiers; the Woodland animals are 20 x 24. The exported sprites.js carries its own grid, but a game that assumes Woodland's size needs checking.

## Sprite Forge: monsters, mixed sizes and death (Dec 2026)
- **A unit can carry its own grid** (unit.grid: size and margins). gridOf and frameSize take the unit; the editor, preview, sheets, GIFs and export all use the selected unit's grid. Sets without unit grids behave exactly as before.
- **Death is an optional animation kind** (EXTRA_ANIMS). The four core animations stay required; a unit with anims.death gets a Death tab, a preview cell and deathHref in the export, which holds on the last frame (the corpse). The module API stays backwards compatible: the Woodland functions are unchanged, dims(id) and animHref(id, anim, i) are additions.
- **Three generic pose features instead of monster-specific code**: pose.alt swaps a layer for one of the unit's alternative drawings (unit.alt), pose.hide hides layers for a frame, and pose.fx draws effect pixels in body space. Layers may carry an x offset, so a drawing can start left of the body (open wings, a fallen corpse).
- **Death falls are made from each monster's own drawing**: a lean (a shear) then the body turned onto its back and flattened, with the arm and wings folded under so it lies low; wide, squat bodies flip belly up instead of standing on end. Falls slide right when needed so no frame crosses the margin.
- **The monsters are original designs from folklore ideas**, not copies of any book, game or artwork; murky palettes with one bright accent each (yellow eyes, blue drips, the mud burst, red eyes and spark).
- **The fleder is on the heavy template** (upright crouch with tall folded wings), which keeps a distinct winged silhouette next to the four-legged-looking nekker.

## Sprite Forge: world war armies (Dec 2026)
- **Firearms are strike kinds in the engine** (rifle, lmg, smg, pistol, rocket, flamer, grenade), each a default build that a unit's strike.gun can change (length, scope, drum magazine, stick grenade). Pose fields drive the effects: fire (muzzle flash), smoke, shot (a rocket in flight), backblast, flame (a stream that widens and flickers), fly, lift and boom (a grenade's arc and burst), bayonet. Old kinds draw exactly as before.
- **Charge is a second optional animation** beside death (EXTRA_ANIMS). The rifle part grants it, so swapping a rifleman's rifle for another weapon removes it; the export adds chargeHref, CHARGE_MS and CHARGE_LEN only when a set has one.
- **Guns keep their own colours** (gunmetal and walnut letters outside the roles), because the metal role paints helmets per nation.
- **Modern infantry extends medieval but inherits only faces, hair, legs and the shadow** (pack.inherit), so a rifle army's Build screen does not offer swords and bows.
- **Historical accuracy over decoration**: uniform colours, helmet shapes and weapon types follow each army; German troops get plain field grey with no swastikas, SS runes or other extremist insignia; Soviet and Japanese stars and Italian collar stars are kept as national symbols.
- **Reach was trimmed** (the bayonet lunge and the rocket's last flight frame) until no soldier in any army crosses the frame in any animation; a test checks all seventy.

## Sprite Forge: the world war build (Dec 2026)
- **The tapered torso and stick legs replace the standard ones in the Modern infantry library**, rather than sitting beside them as options, so every army switches at once and Build stays consistent. The trial parts (tapered webbing, slim puttees) are folded into the standard ids.
- **Officers get riding boots in the library** instead of the medieval boots, which kept the old leg shape.
- **The greatcoat hangs straight to its hem** at waist width, covering the tops of the legs, so it does not bring the hips back.
- **The hands stay where they were**, so every firing, throwing and charge animation lines up unchanged; no soldier crosses the frame.

## Sprite Forge: one build for every human pack (Dec 2026)
- **tools/gen/forge-art.mjs now draws the tapered torso (TORSO_V) and stick legs (LEGS_STICK) by default**, so medieval, Witcher and world war soldiers share one build. Torso decoration that falls on the outline or outside the body (drawn for the old, wider hem) is dropped rather than breaking the outline. The world war packs regenerate unchanged.
- **The witchers' back sword stands straight up behind the back shoulder**, with a vertical grip, a straight crossguard at right angles and the scabbard straight down the back, so the second sword reads clearly at game size without a separate engine feature.
- **Mira, not Ciri.** Matthew dropped the idea of making Mira into Ciri and asked for white hair as the generic witcher-mutation trait. Mira gets a white braid in her own two palette letters and stays an original character: her own name, a single long braid, yellow cat eyes, no scar.

## Sprite Forge: map scenery (Dec 2026)
- Buildings, mountains and trees are Forge pieces on a new Map scenery template, so they can be repainted in the editor like soldiers. Lakes, rivers, coasts, fields and marshes stay drawn by code in the game, because they have to follow the shape of the land.
- Pieces are drawn at twice the world map's detail (one sprite pixel is half a map pixel), so a capital covers about the same ground as before but holds up when zoomed in.
- Seasons are separate pieces (a snowy building, a tree per season) rather than palette swaps at run time, which keeps the game side a plain copy of pixels.
- Exported modules gain framePixels and unitInfo so a game can paint pieces into its own pixel buffer (the world map paints thousands of trees) without making an image per frame.

## Frontier Strike, build 1 (Dec 2026)
- **Its own page inside Atlas, not part of the strategy engine** (Matthew's choice: one repo for his mini games). It shares fonts, lint, tests and Pages hosting. Its rules follow Atlas's spirit: numbers and words in fps/rules, rules code with no screen, clock or loose dice, one command per soldier per tick, bots that read only what they could see.
- **three.js r128 is vendored in fps/vendor**, the one exception to "no runtime dependencies", agreed with Matthew. The same version Arkside uses, so its procedural terrain approach carries over; copied in rather than loaded from a CDN so it works offline and on blocking networks. Atlas's own pages never load it.
- **Sprite Forge sheets are repacked** (tools/fps-pack-sprites.py): only the animations the shooter plays, each frame trimmed. The raw sheets are about 1176 x 11500 pixels each, over many phones' 4096 limit and about 700 MB of graphics memory for 16 soldiers; packed, they are at most 2048 x 1319 and 4.8 MB on disk in total.
- **Billboards, not 3D models.** Each soldier is an upright picture turned to the camera, showing the facing nearest the angle you see it from. The Forge draws from a slight overhead angle, which reads fine at shooter distances. Soldiers without a crouch animation kneel using the middle frame of getting up from prone.
- **The colony is fair by construction:** only the west half is drawn; the east half is the same ground turned half a circle round the landing pad, so both sides have the same routes, cover and distances. A container and barriers in front of each spawn stop the main road being a spawn-to-spawn sightline (found in the first playtest).
- **Balance on paper.** Time to kill a full-health soldier at close range: rifle 5 hits in 0.4 s; gunner 6 hits in 0.42 s but wider spread, a 4.6 s reload and 12% slower, offset by half spread when crouched or prone; marksman 2 body hits 0.75 s apart or one headshot, but 6 rounds and slow fire; medic 7 hits in 0.42 s, falling off sharply past 15 m; engineer one close shotgun blast (117), useless past about 25 m. Each class wins at its own range. Engineers count double on points so a capture role exists.
- **Regeneration stops at 60 health**, so medics matter (tactical pace, Matthew's choice).
- **Conquest:** 300 tickets each, one per death, and the side holding fewer points loses the difference every 4 seconds. A run of 4 bot matches (2 conquest, 2 deathmatch, veteran bots) lasted 3 to 8 minutes, both sides won, no errors.
- **Bots** see within a field of view and range set per difficulty, hear shots, react after a delay, aim with an error that settles, fire in bursts, crouch or go prone at range, strafe, throw grenades, heal and resupply. They pick points by distance with some randomness and sometimes defend. Paths come from a distance field per goal tile.
- **The minimap shows enemies only while they are firing**, so moving quietly matters.
- **Not yet:** touch controls (phone pass), online play (the command design is ready for it), more modes (search and destroy, VIP, waves, zombies), vaulting and climbing.

## Frontier Strike, build 2 (Dec 2026)
- **Maps come from one tool**, tools/fps-make-maps.py (replacing fps-make-colony.py), which draws only the west half of each map and turns it round for the east, checks every point stands on open ground, and writes fps/rules/maps/index.json. Each map carries a theme (sky, fog, ground, rock, sun, lamps) so the look is data.
- **New tile kinds**: hab (3.4 m), hall (6.5 m), ruin (2.4 m), bunker (2.2 m), mast (14 m), pipe (1.1 m), sandbag (1 m), rubble (0.8 m) and tank trap (0.6 m, so standing and crouching soldiers can fire over it and only prone ones hide behind it).
- **Siege Line's art is a style guide, not a source of pictures.** Its environment sheet holds isometric pre-drawn tiles, which cannot be turned upright, so the shooter rebuilds the same pieces in 3D in code. Bunker optics follow Matthew's rule: red is the Iron Legion's alone, so east-half bunkers glow blue.
- **Point A sits nearer the Legion on the refinery and outpost** (and C nearer the Coalition). This is still fair, as each side has the same near point; it gives those maps a different rhythm from the colony's straight middle line.
- **Buildings are merged into one mesh per material**, so the detailed maps draw in a few dozen calls.
- **Guns are built at real size, then drawn at 62%**, the usual first-person trick so a rifle does not fill the screen. Steel uses low metalness because there is no reflection map; high metalness reads as black.

## Frontier Strike: bot fairness and feedback (Dec 2026)
- **Matthew's report:** bots on Recruit "one shot" him. Measured headless (one bot against a player standing still in the open, 30 duels each): a Recruit rifleman killed in 1.6 s at 10 m including its reaction, an Elite engineer in 0.6 s at 6 m. Cause: aim error decayed to almost nothing within about a quarter of a second, and turning reached 170 degrees a second.
- **New aim model, balanced on paper.** A player reacts in about 0.3 to 0.5 s and kills in 0.4 s with the rifle, so a fair bot should need roughly 2 s of shooting on Recruit, 1.5 s on Veteran and 1 s on Elite once it has reacted. Error now starts at 9, 7 or 5 degrees, settles over 1.8, 1.3 or 0.9 s to a floor of 3.2, 2.2 or 1.4 degrees, plus 0.035 degrees a metre and 1.5 degrees if you are moving; aim height is the chest (60% of height) with half the vertical error. Reaction 1000, 750, 500 ms; turning 1.6, 2.4, 3.4 radians a second. Result: Recruit rifleman 3.0 s at 10 m, Veteran 2.2 s, Elite 1.5 s, against a still, exposed player; a test keeps these above 2.4, 1.7 and 1.2 s.
- **Effective range per weapon** (botRange in classes.json: rifle 45 m, machine gun 50, marksman 85, submachine gun 28, shotgun 16). Beyond it a bot advances instead of firing. Sight ranges are 45, 55 and 65 m.
- **A labelled handicap**, bots.json damageMul (Recruit 0.7, Veteran 0.85, Elite 1), applies only to bots' damage to the human player, as CLAUDE.md allows labelled difficulty bonuses. It lives in the match state, so replays stay exact.
- **Respawn 4 s** (was 8): with fewer unfair deaths, less waiting keeps the pace up.
- **Sprint is a double tap of W, held** (Matthew's choice); aiming with E toggles because holding a key while steering with WASD on a touchpad is awkward.

## Frontier Strike: peeking, sidearms and decals (Dec 2026)
- **Peeking is a rule, not just a picture.** A crouching soldier facing cover 0.5 to 1.5 m high (checked 0.55 and 0.95 m ahead) is "in cover": the hit cylinder is cover + 0.12 m (top of the head). Aiming, firing, or having fired in the last 0.45 s raises it to cover + 0.5 m (head and shoulders) and the eye to cover + 0.28 m, so shots clear the cover. The head zone is the top 0.28 m, so a peeking soldier is open to headshots: the price of firing from cover. All numbers are in game.json soldier.peek. eyeOf and heightOf in the rules are used by shooting, sight lines, bots, the camera and the soldier pictures, so all five agree.
- **Other soldiers in cover are drawn sunk** so their picture's top matches their exposed height: a crouch picture when hiding, the standing aim picture when peeking. The cover in front hides the rest.
- **Sidearms**: every class has secondary "pistol" in classes.json; the held weapon's ammunition lives in mag and reserve and the other's in stash, so the rest of the game is unchanged. Swapping takes 0.45 s (game.json switchMs). Bots swap to the pistol only with an empty main weapon and a target within 22 m.
- **The machine gun's iron sights became a red dot**: the rear sight sat too close to the eye at real proportions and hid the point of aim.
- **Hit events carry the impact point and bullet direction** (presentation only) so blood can be placed on the ground and on the face of whatever is behind the target, found with the same grid ray as bullets. At most 90 stains, fading after 20 s.
- **Team size is a menu choice (5, 10, 15)** from game.json teamSizes; 10 remains the default.

## Frontier Strike: loadouts and the downed state (Dec 2026)
- **Matthew's choices:** loadouts before terrain; every option free from the start (no unlocks); a downed state with medic revives; the Officer gets all three of Rally beacon, Recon ping and Command aura.
- **Loadouts are data** (fps/rules/loadouts.json): per class lists of weapons, sidearms, gadgets and perks, and a default. Perks are a mods object merged by one rule: keys ending in Mul multiply, regenCap takes the highest, true or false values combine with or, other numbers add. So a new perk is new data, not new code. Bots are dealt a random valid loadout from the seeded RNG, so replays stay exact.
- **Balance on paper.** Shots and time to down an unhurt soldier (body shots, no perks):

| Weapon | 10 m | 25 m | 50 m |
|---|---|---|---|
| Assault rifle | 5 (0.40 s) | 5 (0.40 s) | 6 (0.50 s) |
| Light machine gun | 6 (0.42 s) | 6 (0.42 s) | 6 (0.42 s) |
| Marksman rifle | 2 (0.75 s) | 2 (0.75 s) | 2 (0.75 s) |
| Submachine gun | 7 (0.42 s) | 7 (0.42 s) | 10 (0.63 s) |
| Combat shotgun | 2 (0.80 s) | 5 (3.20 s) | 31 (24.00 s) |
| Service pistol | 5 (0.75 s) | 5 (0.75 s) | 7 (1.13 s) |
| Battle rifle | 3 (0.40 s) | 3 (0.40 s) | 3 (0.40 s) |
| Carbine | 6 (0.40 s) | 6 (0.40 s) | 8 (0.56 s) |
| Burst rifle | 5 (0.50 s) | 5 (0.50 s) | 6 (0.57 s) |
| Belt-fed machine gun | 4 (0.33 s) | 4 (0.33 s) | 4 (0.33 s) |
| Assault machine gun | 6 (0.38 s) | 6 (0.38 s) | 7 (0.45 s) |
| Bolt-action rifle | 1 (0.00 s) | 1 (0.00 s) | 1 (0.00 s) |
| Suppressed marksman rifle | 2 (0.67 s) | 2 (0.67 s) | 2 (0.67 s) |
| Personal defence weapon | 8 (0.47 s) | 9 (0.53 s) | 12 (0.73 s) |
| Compact shotgun | 2 (0.67 s) | 19 (12.00 s) | 46 (30.00 s) |
| Machine pistol | 8 (0.42 s) | 11 (0.60 s) | 16 (0.90 s) |
| Revolver | 3 (1.00 s) | 3 (1.00 s) | 3 (1.00 s) |
| Heavy pistol | 4 (0.90 s) | 4 (0.90 s) | 5 (1.20 s) |

  The rule each weapon follows: faster killers pay elsewhere. The battle rifle (3 shots) is slowed to 300 rounds a minute and kicks hard; the belt-fed gun (4 shots) is slowed to 540 and makes you move at 88%; the bolt-action rifle downs in one body shot but fires once every 1.4 s and has a slow scope; shotguns are kings inside 10 m and useless past 25 m; pistols are the slowest so they never replace the main weapon. Bot duel times after the change: Recruit rifleman 3.0 s at 10 m, Veteran 2.1 s, Elite 1.5 s (unchanged in spirit from the last tuning, now measured to the moment you go down).
- **Headshots skip the downed state.** It rewards aim, keeps the marksman's role, and stops revives turning every fight into two fights.
- **The kill is credited on the down**, so scores feel immediate, but the ticket is lost only on death (bleed out, give up or finished). A revive therefore saves a ticket, which is the medic's reason to take the risk.
- **F became the revive key** (held), as it is the standard "use" key; full screen keeps its button.
- **Sandbags change the map.** Building sets a tile's height and kind and bumps map.version, so bot paths and sight lines update. The terrain build's destructible cover will reuse this.
- **Deferred:** the recon drone (needs a second camera and its own controls) and an anti-armour launcher (nothing to fire it at until vehicles).

## Frontier Strike: vertical terrain (Dec 2026)
- **Matthew's choices:** full jump on Space plus vaulting; fall damage from 4 m; ladders as well as stairs, with bots using them; destructible cover in this build.
- **The plan proposed 1 m layered cells; the build keeps the 2 m tiles** and adds four things to them: a ground height at every tile corner (blended across the tile), blocks standing on flattened ground, up to two thin decks per tile (floors, roofs, bridges, and sloped decks for stairs), and thin walls on the line between tiles with gaps for doors and windows. A doorway 2 m wide and rooms of whole tiles are fine at shooter scale, and keeping the grid kept bot routes, bullets and the map tool simple and quick (a 6 minute 20-bot match simulates in about 4 seconds). The cost: no diagonal walls and at most three places to stand per tile.
- **Movement numbers, on paper** (rules/terrain.json): step up 0.45 m without jumping (kerbs, debris); jump speed 6.2 with gravity 20 lifts the feet about 0.95 m, so with the step a running jump lands on a 1 m crate or barrier; in mid air you can pull up onto a ledge 0.9 m above your feet, so 1.9 m is the most you can climb without a ladder (bunkers at 2.2 m and containers at 2.6 m need a ladder, which keeps their roofs special). Ladders climb at 2.6 m a second. Falls: nothing under 4 m, then 20 plus 25 a metre (6 m costs 70, 8 m puts you down). Head room: under 1.9 m you must crouch, under 1.25 m crawl; the ridge tunnel has 1.65 m.
- **Your whole footprint finds the floor**, not just its centre, so standing half on a crate keeps you on the crate; standing up needs head room (under a stair or deck you stay low); walking up a slope or step checks your head fits at the new height.
- **Breakable cover, on paper**: crates 180 (rifle hits count in full: about nine hits), barriers 420 at half, pipes 500 at 0.3, solar panels 120, sandbags 700 at 0.2 (about 160 rifle hits, so sandbags are for grenades: a blast counts 4 times its damage, falling off over its radius, so two grenades close by clear a sandbag tile). Boarded walls 300 and fences 220, bullets at 0.6: a grenade within about 2 m breaks boards. Broken cover leaves 0.3 m debris, which can be walked over. Every break bumps map.version so bots plan new routes.
- **Fair by construction still**: the map tool draws only the western half of ground, decks, walls and ladders and turns them round for the east; ground under blocks and buildings is levelled and then turned round again so both halves match exactly (a test checks every corner, deck and ladder).
- **Point B on the ridge stands on the bridge** (height 0), not the ravine floor below; capture is by distance on the ground plane, so soldiers in the ravine under the bridge also count. That makes the bridge and the ravine one fight on two levels.
- **Bots plan over levels**: places to stand per tile linked by walking (up 0.45 m, down at most 3.4 m so they never take fall damage), jumping onto anything up to 1.4 m, and ladders. Defenders take a high spot with a view of their point half the time. The route search now keeps costs at full precision (single precision had left whole areas unreachable).
- **Not in this build**: climbing down ladders, vaulting animations, updating the minimap when cover breaks, a low-angle sprite set for soldiers seen from below.

## Frontier Strike: aim honesty, medics and attachments (Dec 2026)

- **What you see is where you shoot.** Presentation may shake the camera's position but never turn it away from the aim, and the gun drawing holds the sight on the screen centre while aiming. The hit flinch is now a small real nudge to the player's aim (through the input, so it goes through the command like any look).
- **Machine gun aimed spread, on paper.** A torso is about 0.84 m wide (two hit-cylinder radii). At 25 m an aimed cone of 0.6 deg spans about 0.26 m either side, so an aimed burst from a still gunner lands; 0.9 deg (0.39 m) let a third of rounds miss a still target at that range, which read as the gun not shooting where it pointed. Hip and moving spread stay wide, so the gunner still has to stop and aim; the belt-fed gun stays the loosest (0.8) to pay for its damage.
- **Revive intent is a command field** (reviveFor): a medic says who it is heading for, the rules keep it on the soldier and the downed player's HUD reads it. It is in the command log, so replays stay exact, and the HUD never reads a bot's brain.
- **Medic bots revive first** (rules/bots.json brain.medic): seek a wounded ally within 40 m, fight only an enemy within 9 m, smoke the ally from up to 16 m when enemies are within 35 m or the ally only just went down. The smoke angle comes from replaying the rules' grenade flight (bots.js throwPitch), so it rests where meant.
- **Revive 1.4 s** (was 2): long enough that reviving in the open under fire is still a risk, short enough that it is worth doing with smoke.
- **Attachments are data** (fps/rules/loadouts.json attachments): four slots, items list the weapon families they fit, generic mods (Mul keys multiply a weapon number, zoom replaces, silent combines) and a look block the gun drawing reads. Every item trades something away so none is strictly better than an empty slot: a suppressor costs reach, a long barrel costs hip fire, an extended or drum magazine costs reload time, a 6x scope costs aimed movement and hip fire. Reserve ammunition is unchanged (at least two full magazines), so bigger magazines do not add ammunition. Kits are stored per weapon so switching guns keeps each one's kit, and bots fit about half their slots at random from their own seeded dice.

## Frontier Strike: gun drawing pass (Dec 2026)

- **Still code-drawn, no model files.** Guns stay built from shapes in fps/src/render/viewmodel.js so every gun, skin colour and attachment is data in classes.json and loadouts.json. Two new building blocks carry most of the gain: a chamfered box (shared geometry, cached by size) and a side profile extruded to a width with rounded edges, used for stocks, grips, lowers, magazines and forends.
- **Light:** metal reflects a small soft sky made once per renderer (PMREM from a gradient sphere), rough surfaces take less of it, a cool rim light picks out edges, and the flat hemisphere light is turned down to match so the gun is not brighter than the world.
- **Style is data:** model.furniture (wood), model.stock (collapsible, folding, skeleton, fixed, traditional, thumbhole, chassis, none) and model.handguard (rail, slim, slab) on each weapon in classes.json.
- **Length changes the front end only.** A longer or shorter gun of a family now stretches its handguard and barrel and keeps a full-size receiver, instead of squashing the whole gun along its length.
- **Stocks drop at the heel** (about 3 cm over the length of the stock) so that, aiming, the comb sits under the eye line instead of filling the lower half of the screen.

## Frontier Strike: weather and time of day (Dec 2026)
- **Matthew's choices:** a menu choice (with Random) rather than surprise or mid-match changes; conditions change play as well as looks; at night weapon torches, flares, lit buildings and night vision; Dusk, Rain and storm, and Fog as well as Night and Sandstorm.
- **All in rules/conditions.json**: each condition has a sight multiplier, a hearing multiplier, a sprite shade, a theme (sky, fog, sun, sky light) that overrides the map's, and optional particles, lightning and sound. Random is picked by the match's seeded dice, so replays stay exact.
- **Seeing in poor light, on paper.** Bots' sight is cut (night 0.4, sandstorm 0.38, fog 0.5, rain 0.75, dusk 0.85), and your own view is cut the same way by fog distance. A soldier who is lit is seen at the full distance: a torch on in the dark, standing within 18 m of a burning flare, or a muzzle flash in the last 0.6 s at night (0.4 s in a sandstorm). The torch is a trade: you see enemies in a 50 degree beam out to 28 m, and everyone sees you. Flares go to every class as an extra gadget choice so nobody has to give up their class gadget to see at night; bots only take them in the dark.
- **Hearing**: rain and wind cut hearing to 70%, so footsteps are harder to place; gunfire is still heard from afar.
- **Soldier pictures are not lit by the scene**, so each condition sets a shade (night 0.32) and a soldier who is lit, or in your torch beam, shows bright. That keeps what you see in step with what the rules say bots see.
- **Lights never change count mid-match**: your torch is one spotlight and flares share a pool of four point lights. In dark conditions they stay in the scene for the whole match and are dimmed when unused, so the game never stalls rebuilding its lighting. By day they are left out altogether, because every extra light costs every surface a little to draw (the full browser suite timed out on the laptop screen size until they were).
- **Night vision is presentation only** (a screen filter): it helps you see; it changes nothing in the match.

## Frontier Strike: height on the older maps (Dec 2026)
- Each map got height that fits its story, drawn with the same tool so it stays fair: the colony's landing pad became a raised platform (point B on top, so B is now king of the hill) with an operations block; the refinery a catwalk, pump house and loading dock; the outpost slit trenches, a watchtower and a command bunker. Broken sheet fences now drop to 0.3 m so they can be stepped over.

## Frontier Strike: hit zones (Dec 2026)

- **Three zones on the soldier's hit cylinder**, all data in fps/rules/game.json: head (the top headZone, 0.28 m), torso (from each stance's torsoFrom height up: 0.9 m standing, 0.5 m crouched, everything when prone) and legs. Matthew asked for head and torso hits to do 10% more for realism: headMul 1.8 to 1.98, torsoMul 1.0 to 1.1, legs stay at 1.
- **On paper:** close-range shots to put someone down from 100, torso then head, before and after: rifle 5 and 3 (same), machine gun 6 to 5 and 3, submachine gun 7 to 6 and 4, carbine 6 and 4 to 3, belt-fed gun 4 and 3 to 2, assault machine gun 6 and 4 to 3, PDW 8 to 7 and 4, machine pistol 8 to 7 and 5 to 4, service pistol 5 to 4 and 3, heavy pistol 4 to 3 and 2; battle rifle, marksman rifles, shotguns and revolver unchanged. Fights get a little quicker and aim at the upper body is rewarded more; the rifle's place as the all-rounder is unchanged, and the automatic weapons that gain most were the slowest killers.
- **Unwedging:** a soldier overlapping a wall, deck edge or ledge is moved to the nearest clear spot within 0.6 m before moving, using a fixed search order (no dice), so replays stay exact. Found because a bot on the ridge stood frozen on a slope.

## Frontier Strike: muzzle flashes (Dec 2026)
- **Matthew's ask:** muzzle flashes for everyone, light from guns and explosions, and muzzle attachments updated to suit.
- **Flash size is data** (classes.json weapon flash, loadouts.json attachment flashMul). Bare: rifles 1, machine guns 1.2, shotguns 1.5, revolver 1.1, submachine guns 0.8, pistols 0.7, the suppressed marksman rifle 0.15. Attachments: suppressor 0.15, flash hider 0.35 (new; costs 10% more kick and 3% range), long barrel 0.8, compensator 1.4, short barrel 1.5.
- **What a flash does, on paper.** In conditions with a flash time (night 0.6 s, sandstorm 0.4, fog 0.4, rain 0.35, dusk 0.25) a shooter can be seen out to sight range times the flash size, capped at full range; a flash of half size or more counts as lit for everything else. So a suppressor or flash hider keeps you hidden at night, a bare rifle shows from the full distance, and a compensator trades its steadier bursts for being the easiest to spot. Before, the muzzle-flash rule used being heard, which a suppressor already covered; flash and sound are now separate.
- **Light**: a pool of three short-lived gunfire lights, each shot borrowing the oldest, added only where flashes show (not by day); the blast light is brighter and longer in the dark.

## Frontier Strike: sound placement and ladders down (Dec 2026)
- **Sound is placed by a stereo pan** from the angle to the source (your right is +1), duller from behind, quieter and duller with distance. Simple stereo rather than full 3D audio: it works on every browser and headphone or speaker set-up and costs almost nothing.
- **Footsteps are presentation, from the rules' movement**: one per stride (1.5 m walking, 1.9 m sprinting, 1.1 m crouched), none crawling, scaled by the Light step perk, heard to 28 m. Bots already "hear" by distance in the rules; this lets you hear what they hear.
- **Ladders down**: in the air over a ladder's spot you go down at climbing speed and cannot walk away from it until the bottom, so stepping off a roof at its ladder is a controlled climb. Bots use the same.

## Frontier Strike: headshots by calibre and shotgun range (Dec 2026)

- **Matthew's rule:** small calibre 3 headshots, medium 2, large 1; shotguns one-shot to the torso and head up close. Each weapon carries a calibre in classes.json and game.json maps calibre to head hits (headShots). A head hit does health / n plus 0.01, so it is exactly n hits from full health, and it ignores range falloff (a head hit is a head hit at any range).
- **Calibres chosen:** small for pistol-calibre guns (service pistol, machine pistol, submachine gun, PDW); medium for intermediate rifle rounds and the big handguns (assault rifle, carbine, burst rifle, light and assault machine guns, heavy pistol, revolver); large for full-power rifle rounds (battle rifle, belt-fed gun, marksman, suppressed marksman and bolt-action rifles). The heavy pistol and revolver are medium rather than small because they already hit as hard as a rifle to the body. Changing a gun's tier is one word of data.
- **On paper:** the biggest gainers are the assault rifle and machine guns (3 or 4 head hits down to 2) and the battle rifle (2 to 1). That rewards aim over volume of fire; body damage is untouched, so spraying at the torso is no faster than before. The marksman rifles were already one-hit kills to the head.
- **Shotgun proximity** (classes.json proximity): inside killRange (shotgun 6 m, compact 4 m) the first pellet to hit the head or torso deals 1.5 times full health (enough to beat the bot damage handicap) and the rest of that shot's pellets on that soldier do nothing more; out to boostRange (12 m, 9 m) pellets hit up to 1.6 times harder, falling to normal. A body kill still leaves the target downed (revivable), as with every other gun; a head kill is final.

## Frontier Strike: recap, awards and settings (Dec 2026)
- **Stats are presentation**: gathered in the browser from the rules' events (src/ui/stats.js), never read by the rules. Pellets from one shotgun blast count as one hit for accuracy. Kills are dated from the down (as the rules credit them).
- **Awards** need a minimum so nobody wins for nothing: at least one kill, revive or capture; Sharpshooter needs a kill of 15 m or more; Hard to kill needs three kills.
- **Graphics presets** in game.json graphics: High (2048 shadow map, up to 1.5 screen pixels per point, full weather), Medium (1024, 1, 60%), Low (no shadows, 0.75, 30%). Switching shadows on or off recompiles materials once, on the menu or pause screen, never mid-fight. Default stays High, which matches what you had.

## Frontier Strike: bot tactics (Dec 2026)
- **Cover is found, not authored**: bots search the tiles around them for a spot where the rules' own peek check would find cover facing the enemy, so every crate, sandbag, wall top and window on every map works without marking them by hand.
- **Callouts are presentation**: the game reads its own team's bots' new contacts and writes them to the feed, at most one every 7 seconds; they change nothing in the rules.

## Frontier Strike: Search and Destroy and the firing range (Dec 2026)
- **Sites come from the map's points**: each round the defenders guard B and the point nearest their base (A for the Legion, C for the Coalition), so every map supports the mode with no new data and both sides face the same layout in turn.
- **Numbers on paper** (modes.json sd): plant 4 s, defuse 6 s, fuse 40 s, round 2 minutes, first to 4. Defusing takes longer than planting so a plant is a real threat; the 40 s fuse gives defenders time to retake from the far site (up to about 60 m, 15 s at a run). Three bot games (6 a side) ended 0 to 4, 4 to 2 and 3 to 4, with rounds won by wipe-outs, charges going off, defuses and the clock.
- **The use key is F** for planting and defusing as well as reviving; a medic beside both a wounded ally and the charge does the round's job first.
- **No respawns in a round**: dead soldiers wait; a class or kit chosen while dead is used at the next round. All grenades, mines, crates, flares and beacons are cleared between rounds; built sandbags and broken cover stay, as the map remembers the fight.
- **The firing range is a mode** with its own map (marked practice so it never shows in the map list). Targets are soldiers that never act, skip the wounded state and stand up after 1.5 s; "Change kit" sends a redeploy command, honoured only in practice, so the rules stay in charge.

## Frontier Strike: VIP Escort (Dec 2026)
- Built on the round system from Search and Destroy (modes.json vip): extraction is the hunters' near point, the VIP is always a bot so you play escort or hunter rather than being carried by bots, and the VIP's position is public (shown to both sides) as in most VIP modes. The VIP takes 0.6 of the damage so one unlucky burst does not end the round at once; a wounded (downed) VIP counts as lost.
- Two bot games (6 a side) went 2 to 3 (every round decided by the VIP going down) and 3 to 0 (two extractions). The ridge's ravine gives the escort a covered route; worth watching in play whether extraction is too easy there and too hard on the colony.

## Frontier Strike: touch controls, first pass (Dec 2026)
- The touch layer (src/ui/touch.js) only sets the same Input fields the keyboard and mouse do, so the rules and bots are untouched and every command is the same whichever way you play. Buttons are 64 px (over the 44 px minimum); the stick and buttons sit at the bottom corners, out of the way of the crosshair. The full phone HUD pass is still to come.

## Frontier Strike: sights and scopes (Dec 2026)

- Reticles are a 2D overlay (render/optic.js) drawn from shape lists in rules/loadouts.json optics.reticles, so new reticles are data. Red dot style sights clip the reticle to the sight's window, projected from the gun model each frame; the reticle sits where the barrel points, so it rises with the gun.
- Magnified optics use an eyepiece view instead of zooming the whole screen (Matthew's request: keep the surroundings visible, blurred). Three passes: the world at near normal zoom into a quarter size target (blurred and darkened), the magnified world into a square target, then one screen pass puts them together with the tube ring and the eye box crescent.
- Reticles are fixed per sight (Matthew's choice); variety comes from more sights.
- Zoom levels are presentation only (camera and mouse sensitivity). They are not commands and are not in the replay, because they change nothing in the rules.
- Aiming in now takes time in the rules (soldier.adsMs, a weapon's adsMs, an optic's adsTimeMul), and spread moves from hip to aimed as it comes up. This gives light sights a real edge over heavy ones, for bots and players alike.
- Thermal and night scopes change what a soldier can see in the rules only while aiming (view()): thermal ignores poor conditions and smoke, night ignores darkness. Bots fitted with them get the same benefit.
- Iron sight styles are chosen per weapon in classes.json model.sight. Peep and ghost ring sights are held close to the eye, as real apertures are, so the ring frames the front post.

## Frontier Strike: weathering and ground detail (Dec 2026)
- **Weathering is a shader addition, not more textures** (src/render/weathering.js): one patch to the Lambert and Phong materials works out patches, grit, streaks, grime and dust from each pixel's world position and facing, so repeated panels never match and no image files are added. Fine grit fades out by 45 m so distant surfaces never shimmer. Every strength is in rules/game.json under look.weathering, with presets picked by material name.
- **Filmic tone mapping was tried and dropped**: three.js's ACES curve bleached the colony's orange ground to pale sand and would need every map's colours retuned. The hand-picked colours stay.
- **Clutter is decoration only**: pebbles and tufts stay under about 40 cm and off roads, floors and spawns, so they never look like cover the rules don't give. Pebbles per tile are in look.clutter; tufts and their colour are per map in each theme (tools/fps-make-maps.py). Graphics presets scale the amount (high 1, medium 0.6, low 0.25).
- Before and after screenshots (JPEG, 960 px): docs/shots/fps9/.

## Frontier Strike: worn guns (Dec 2026)
- **Wear is worked out in the gun's own space** (src/render/gunWear.js), not the world's: the viewmodel moves with the camera, so world-space noise would slide across the gun. One matrix (the gun's inverse) is shared by every worn material and updated each frame.
- **Edges are found from facing**: the gun's chamfered faces are the ones not square to its axes, so bare metal shows where a face turns, with noise so it is patchy. Scratches run along the barrel and are kept off faces pointing down the barrel, where they turned into dots.
- Wear amounts are per material in viewmodel.js beside the colours they modify, as with the rest of the gun's look (presentation, not tuning). Before and after: docs/shots/fps10/.
## Sprite Forge 3D, phase 1 (Dec 2026)
- **Our own small renderer, no 3D library.** Plain JS that runs the same in Node and the browser: shapes become voxels, voxels are posed on a skeleton and projected by a fixed isometric camera (30 degree pitch). A library such as three.js would add hundreds of KB and a second way of drawing, for a job that needs a few hundred lines.
- **Models are lists of shapes, not voxel grids.** A unit is a JSON file of boxes, ellipsoids, rods and cuts per bone, with optional clips, so Claude can write and edit models in text and they stay small and readable in a diff.
- **8 directions, rendered from the one model.** East, south-east, south and so on round to north-east, one sheet row per animation and facing; directionFor(dx, dy) turns movement on screen into a facing for the game.
- **Lighting steps within the palette's ramps.** Each surface is lit from the top left and moved up or down its colour's ramp (lit, base, shade, deep shade), and colours outside any ramp keep their colour. Every pixel is a palette letter, so palette swaps and recolouring work as they do for the side-view sprites.
- **Skin never goes below step 2 of its ramp**, because the darkest skin steps are red and turned faces into smudges at game size.
- **Sheets are generated files outside the first load.** A test rebuilds the rifleman and checks the committed sheet byte for byte, so the model, the renderer and the sheet cannot drift apart.

## Sprite Forge 3D, phase 2 (Dec 2026)
- **Parts libraries per template, slots painted in a fixed order.** A part only fits the skeleton it was drawn for, so each template has its own library; the slot order (legs, boots, kit, body, head, headgear, arms, weapon) decides what wins where parts overlap, which keeps units to a short list of choices with no ordering rules of their own.
- **Parts use palette roles, not colours**, so one greatcoat serves any army. Where a role's ramp gives the wrong look for one nation (the French wood ramp runs yellow), the part picks a different step of the ramp rather than adding colours.
- **Bones can shift as well as turn** (an optional [dx, dy, dz] after the turn), which raising a rifle needs and plain rotations cannot do.
- **Effects are drawn in 2D from 3D anchor points**, after the figure, with a depth test against it. A 3D flash or smoke cloud would need far more voxels for something that lasts one frame, and the 2D stamps match the side-view Forge's effects.
- **Effects belong to single frames** (fx: { frame: [...] }) rather than to key poses, so they never smear across the in-betweens.
- **An animation may have its own frame size.** Death needs a wide frame to lie down in; giving every animation that frame would nearly double the sheet.
- **Sheet index format 2** gives each animation a pixel row, frame and origin of its own. Games read it through core/sheet.js (a few lines, no renderer).
- **directionFor works on the ground, not the screen**: movement on screen is stretched back to 1:1 before choosing a facing, so walking down-right along the isometric grid faces south-east.
- **Indexed PNGs.** Every sheet has well under 256 colours, so writing a palette cuts each sheet by about 40 per cent with no change to a single pixel.
- **The gallery loads sheets, the preview renders live.** The gallery is the proof that a game can use the sheets with only the loader; the preview is for making and judging units.

## Sprite Forge 3D, phase 3: the workshop (Dec 2026)
- **The workshop is its own page, linked from the Forge's top bar**, rather than a fourth mode inside the side-view Forge. The two edit different things (a pixel project and a voxel model), keep different undo histories and save under different keys; one page each keeps both simple, and they share the look, the dialogs, the GIF writer and the GitHub export.
- **Edits are kept on the unit, never in the library.** Editing a part copies it into the unit's ownParts, and changing a move copies the animation into the unit's timelines. Other units and the files in the repo are never changed by the workshop, and every change can be put back.
- **Light shape editing only.** Moving, resizing, recolouring, copying, removing and mirroring shapes covers new helmets, longer bayonets and different packs. Sculpting a new part from nothing is still done in the parts file, where it can be reviewed.
- **Sliders are built once per key and joint**, so redrawing the soldier while you drag never interrupts the drag; nearby changes to the same slider make one undo step.
- **Sheets are compared by pixels.** The browser squeezes PNGs with CompressionStream and Node with zlib, so the same picture can have different bytes; the tests decode both.
- **Large size scales the whole render** (frames, voxel scale and shadow by 1.5) rather than adding voxels, so every part and animation works at either size.

## Sprite Forge 3D: medieval armies (Dec 2026)
- **A second template rather than optional bones on the first.** The man-at-arms reuses the trench soldier's body, joints and animations (copied, with the arms bone split in two), so both styles share proportions and read as one world, while each template keeps a parts library whose parts are guaranteed to fit its bones.
- **Each template names its own attack.** Gunfire is `shoot`, melee and crossbows are `attack`, and the sheet index says which a unit has, so a game maps its own animation names onto whatever the sheet offers.
- **Colours were chosen against the army packs, not by name.** Redania's second colour is white, so gambesons use the army's main colour with darker quilting, and the crossbow uses the darkest metal and wood so it stands out on any coat.
- **Monsters come after the armies.** Creatures with four legs or wings need new skeletons; the human armies proved the parts system first.

## Sprite Forge 3D: the Witcher campaign armies (Dec 2026)
- **One body template for every human army.** Dwarves, jarls and Hunt warriors are the man-at-arms stretched along its own axes, not new skeletons, so every animation and part works on them unchanged.
- **Auras rather than per-animation effects** for things that always burn or glow, so a torch keeps burning while walking, being hit and lying dead without every timeline repeating it.
- **The off hand is the shield slot.** Bows, bucklers and second blades go in the same slot as shields, so the arms and their animations stay the same; the workshop calls it the off hand.
- **Drop-in modules for the Woodland game.** Each army is a module with the old sprite module's functions and unit ids, facing south-east for the old facing right, plus all eight facings, so the game can switch over one army at a time.

## Sprite Forge 3D: Witcher monsters, beasts and boats (Dec 2026)
- **A few body plans, not one per creature.** Four templates (hunched beast, winged flyer, four-legged beast, sea creature) plus a serpent and a boat cover every creature; differences in size come from stretch, and in look from parts and colours.
- **Water is a rule of the renderer, not painted on.** The sea's surface is z = 0: voxels below it are hidden and foam is drawn where the body crosses it, so a serpent's coils, a siren and a sinking ship all break the surface correctly in every facing and every frame.
- **Flyers fly in every animation.** The rest pose stands on the ground for the workshop, but each timeline lifts the body, so the shadow stays on the ground and a dive visibly drops towards it.
- **Monsters bring their own colours.** A creature's palette lives on its model as role base colours, so the 2D Forge's army packs stay as they are.

## Sprite Forge 3D: workshop tools, side view, vehicles and new WW1 moves (Dec 2026)
- **The side view is a camera, not a second model.** Dropping the camera from 30 to 12 degrees and keeping one facing gives a side-on sprite from the same parts and poses, so a unit made once serves isometric and side-view games alike.
- **Game modules are built in the Forge's core.** The module builder that made the Root sprites by hand now lives in `forge/voxel/core/module.js` and behind a button in Export, so a game's sprites can be made without a chat in between.
- **Tracks run by stepping, not turning.** The track links sit on their own bone that moves one voxel back and forth while driving: at sprite size that reads as running tracks, with no wheels to spin.
- **New moves go on the template.** Run, charge, reload, prone and crawl were added to the trench soldier, so every WW1 soldier, the gunners and officers included, has them at once; units can still replace any of them.

## Sprite Forge 3D: smaller sheets (Dec 2026)
- **Mirroring is per unit, not global.** Flipping the west half saves about 40 percent but swaps weapon hands and the side the light comes from. That is fine for creatures, boats and vehicles, and a judgement call for soldiers, so the unit (or the export) decides.
- **Shared frames are always on.** They cost nothing to read. They saved only about 2 percent, because few frames repeat exactly; most held poses still differ by a flicker or a puff of smoke.

## Sprite Forge 3D: the rendered look, player colours, turrets and buildings (Dec 2026)
- **The rendered look is a style, not a replacement.** Every unit keeps the classic look until it is switched, so the existing armies and their committed sheets are untouched until Matthew chooses.
- **Smooth shading comes from the shapes, not the cubes.** Each voxel's normal is worked out from the filled cells round it, so a helmet shades as a dome; 70 percent of the light comes from that and 30 from the cube face, which keeps the pixel-art crispness.
- **Player colours as a mask, not a palette swap.** PNGs lose their palette once drawn on a canvas, so the sheet carries a grey mask (one grey per ramp step) and the game paints a ramp of the player's colour into it.
- **Turrets as layers with pivots.** The hull and turret are separate sheets; for each facing the index says where the turret's pivot lands, so 8 by 8 combinations cost 8 plus 8 frames.
- **Buildings rise by hiding, not by moving.** A parts-free build bone sets the height above which voxels are hidden, so walls go up course by course; rubble waits below the ground and rises as the walls sink.

## Sprite Forge 3D: secondary motion, richer parts, cavalry and the rendered Witcher roster (Dec 2026)
- **Secondary motion is added to the poses, not keyed by hand.** Capes, plumes and tails follow their parent with a lag, so every existing animation gains it without being re-posed.
- **Cavalry is its own template, not a beast4 with a rider.** A seated man-at-arms on the horse's chest means every man-at-arms part (helmets, swords, shields) fits a rider unchanged.
- **Horses get their own colour role (coat)**, so a rider's army colours and the horse's hide are set separately.
- **Faces stay small.** Eyes and brows read at sprite size; ears and mouths showed as red specks and were dropped.

## Sprite Forge 3D: Woodland buildings, tokens, flags and markers (Dec 2026)
- **Pieces are drawn at double detail and say so.** At the map's 8 map units an art pixel a building is only 20 pixels across, too small for an emblem or a timber frame to read; at 4 units an art pixel (`px: 4` in `dims`) the game places them at the same size with twice the detail.
- **Ownership is a flag, not a colour.** Buildings are coloured for what they are so they sit with the scenery; a separate waving flag carries the faction's emblem, and the game pins it at the piece's `flag` spot. Flags have a true left and right because a mirrored emblem reads wrong.
- **Snow is computed, not drawn.** Every voxel with open sky above it turns to snow, so every piece gets a winter twin for free and stays in step with its summer self.
- **One facing, mirrored by the game.** Buildings and markers do not walk or turn, so one south-east view (the model turned 45 degrees) is enough.
- **Flags are lit strip by strip, not smoothly.** Smooth normals across the six cloth strips made a stripe at every join; flat light per strip shows the wave as bands instead.
- **The insurgency token is two units, not a piece.** An elf and a militiaman on the man-at-arms body fight far better than figures built from a few shapes, so the module puts their frames together.

## Sprite Forge 3D: world map mountains and hills (Dec 2026)
- **Scenery keeps the world map's pixel sizes.** The world map paints sprites pixel for pixel at two device pixels an art pixel, so each new peak is drawn to the size of the one it replaces rather than the faction pieces' `px: 4` scheme.
- **Mountains face the camera and are lit from lower left.** Seen square on, a heightfield has no staircase; with the standard light nearly every visible slope was lit and the ranges read as pale mush, so scenery takes a lower light from the left and a peak's right face falls into shade, as the hand-drawn pack had.
- **Snow caps by height, not by every top.** Snow on every column top whitened whole ranges; caps lie above two thirds of the height, deep snow above two fifths.

## Sprite Forge 3D: world map trees (Dec 2026)
- **Trees take a small ground shadow, not a cast one.** Cast shadows from every tree made forests read as dark masses on the map; a tree's own shading carries the depth.
- **Sway frames serve both maps.** The world map leans trees with idle frames 1 and 2, the game map with 1 and 3, so frame 3 repeats frame 2's lean.

## Sprite Forge 3D: world map buildings and farms (Dec 2026)
- **Buildings are fitted to the old sizes, not modelled to them.** Each model is drawn at a natural scale and then scaled so its drawing fills the old sprite's size, so a dozen castles and houses could be designed freely and still drop in.
- **Buildings turn a little; mountains don't.** A 25 to 30 degree turn shows a building's side and depth; ranges and fields face the camera.
- **Deeper colours for small buildings.** At ten or twenty pixels the rendered look's strong light washed roofs to pastel; base colours sit a step darker so red roofs stay red on the map.

## Sprite Forge 3D: world map extras (Dec 2026)
- **Map ships carry their sails face on.** Seen side on a square sail is a sliver; as the hand-drawn ships did, the sails face the viewer, and they are the player-colour role so each owner's ships fly their colours.
- **Very thin rods vanish when a piece is fitted small.** Fence rails, vine stakes and flagpoles need a radius of about half a voxel to survive scaling down to a few pixels.

## Sprite Forge 3D: the detailed Iron Legion infantryman (Dec 2026)
- **Detail needs pixels, not just voxels.** At the small size a rendered voxel is already under half a pixel, so finer modelling alone can't show; the unit moves to the large size (body 48 x 64) and its module uses 4 map units per art pixel, so it fills the same space on the map at twice the resolution.
- **Straps follow the body.** Harness straps are rods through points sampled on the chest's surface, so they wrap the tunic instead of cutting through it.


## Sprite Forge 3D: the Iron Legion's darker kit and Stahlhelm (Dec 2026)
- **The rendered look lifts every colour**, so a base colour has to sit well below the shade wanted on screen: the Iron Legion's metal and webbing bases are near black to come out dark grey and dark brown.
- **Smoke may hide when a soldier faces away.** A flared helmet covers the muzzle from behind, so the muzzle-smoke test asks for smoke in at least seven of the eight facings.

## Sprite Forge 3D: Iron Legion close combat and burst fire (Dec 2026)
- **Things that appear in the hand hang inside the body.** A grenade or a knife is a bone of the chest, resting out of sight inside it; a key pose moves it to the fist, worked out from the arm's turn, and the next key puts it away. Every frame of these attacks is a key, so nothing slides between hand and hiding place.
- **Arm poses are solved, not guessed.** The throw and the knife fight give where the fist and elbow should be, and the arm's turn is searched for to land them there.

## Sprite Forge 3D: real 3D soldiers for three.js (Dec 2026)
- **One mesh, rigid bones.** Every voxel face belongs wholly to one bone, so the soldier is one SkinnedMesh with one weight per corner: one draw call, nothing bends or stretches, and the Forge's poses carry over exactly (a test compares every exported pose with the Forge's own to under half a centimetre).
- **Greedy meshing at the classic detail (a voxel per model unit).** Faces of one colour on one plane merge into rectangles; the rendered detail (two voxels per unit) would be about three times the triangles for little gain at FPS distances. Crease shading is off by default, since every darker step splits rectangles.
- **Flat colours, no light baked in.** Each letter is its own colour and the game's lights shade it; the team-colour letters are marked so a side's colour can be set at any time.
- **Crouches are built, not drawn.** From each soldier's own idle and shot above the waist, a squat below, lowered until the feet touch the ground, then leaned forward (head and arms turned back level) until the head is at 1.2 m. The Forge soldiers' long bodies need a deep lean to get there; the numbers are in forge/voxel/three/crouch.json.
- **No frame sinks into the ground.** The 2D look never showed a body below the floor; the 3D export lifts any frame whose legs, body or head go under. Prone stays as the Forge made it, so it lies at 0.56 to 0.74 m rather than 0.5 m.
- **Every animation is sampled frame by frame** (secondary motion included) and blended between frames by the loader, rather than re-keyed, so the 3D soldier moves exactly as the sprite does.

## Frontier Strike: aim drift, breath and glint (Dec 2026)

- Aim drift is in the rules, not just the picture: aimSway() comes from the match clock and the soldier's id, so replays drift the same way, and shots use the drifted aim. The camera shows the same drift, so the reticle is honest.
- Hold breath uses Shift (free while aiming, as sprint is a double tap of W) and a touch Steady button. Breath, being out of breath and recovery are soldier state stepped in the rules; bots hold breath beyond brain.breathRange.
- Glint is a rule as well as a picture: a scope aimed within soldier.glint.cone of a viewer, in conditions with glint (day and dusk), lets that viewer see its owner from glint.reachMul times their sight range. Which optics glint is data (mods.glint, a weapon's glint).

## Frontier Strike: 3D soldiers (Dec 2026)
- **Models beside sprites, chosen per soldier**: SoldierView builds a 3D model when Settings, Soldiers is 3D models and that unit's model has loaded, otherwise the sprite. Models load in the background after the sheets; a missing or broken model file falls back to its sprite. The setting is read every frame, so it swaps mid match.
- **The sim is untouched**: animation choice is the same pickAnim as the sprites (crouch, crouchWalk and crouchShoot now real for models), heading maps as model yaw = soldier yaw + pi (the models face +z, the sim's heading 0 faces -z), and aim is the soldier's own pitch.
- **Lighting**: models use the loader's Lambert material, so the scene lights them; darkness is no longer a sprite-style multiplier. A torch or flare on a soldier lifts him through the material's glow, and a hit flashes him pale the same way. Thermal sights turn the colours off and the glow up (white hot, cooling after death).
- **Legion modelBrighten 1.3** in factions.json (presentation): their kit is near black in the Forge colours and read as silhouettes in daylight.
- Prone hit height is still 0.5 m though the models lie 0.56 to 0.74 m high (kit and packs). Left for Matthew to decide.
## Sprite Forge 3D: smooth 3D soldiers (Dec 2026)
- **True shapes, not cubes.** Every Forge shape already describes a solid (a rod is a capsule, an ellipsoid an egg, a rounded box a bevelled block), so the smooth look measures the distance to each solid and joins them in paint order with cuts and clips, exactly as the cube compiler does. Designs need no remodelling and the 2D sprites still come from the same models.
- **Traced, then thinned.** A surface net on a 0.35-unit grid traces each bone's joined solids (corners pulled onto the true surface), then edge collapses thin it to a budget of about 6,000 triangles, with colour borders held in place.
- **Shading from the true shape.** Corner normals are the slope of the distance field, not of the thinned triangles, so curves shade smoothly; corners split only at colour borders and folds sharper than 70 degrees. Lit per pixel (Phong, nearly matt).
- **Colour is the last shape painted at that spot**, as in the cubes, so armbands, visors and markings keep their places.
- **Hips and knees bend.** Corners near those joints follow the parent bone partly (two bones per corner), so legs no longer hinge like a toy's.
- **Compact files.** Positions as 16-bit numbers (a quarter of a millimetre), normals as bytes, all base64; the skeleton, animations and anchors are the cube export's own.

## Frontier Strike: Blight (zombie survival) (Dec 2026)

Matthew's choices: you plus a bot squad; blighted colonists (spores from the mines) rather than aliens or classic undead; endless waves with the best wave kept; and a shop with ammo and health, barricades, weapon upgrades, turrets and traps.

- **Who the blighted are in the rules:** soldiers of team 1, with zombie classes in classes.json (shambler, runner, bloater) and claws (a short melee weapon). This means bullets, headshots, explosions, deaths and the kill feed all work unchanged.
- **How they think:** they have their own brain in ai/bots.js. It reads view() and sends commands like every bot. view() gives the blighted every living enemy, since they hunt by smell.
- **sim/blight.js:** holds waves, spawning, cash, the shop (cmd.buy), barricades (setWall to a boarded wall type that breaks back into the door or window), sentry guns, bloater bursts, the reachable edge spots (a flood from the squad's base) and taking back lost ones.
- **Data:** every number is in modes.json blight. Barricade types are in terrain.json, with boards true.
- **Bots on the squad:** they stay near the player and do not shop. They get a full load at each break instead.
- **The look:** the blighted are drawn in code (render/blight.js), as are the sentry guns. Sprite Forge models can replace them later.

## Frontier Strike: large battles framework (Dec 2026, branch fps-large-battles)

- **Squads are state, orders are commands.** Squads are made at match start in join order (fixed size from data) and kept in the state; a leader's order travels as a command field and is checked by the rules (leader only, an open point only), so replays stay exact and bots read squads only through view().
- **Squad spawn safety:** a mate qualifies when not hurt for 3 s and with no enemy within 15 m, so spawning in never drops you into someone else's firefight; you land a couple of metres behind them.
- **Bot thinking tiers depend only on the state** (distance from the human player, whether the bot has a target or was just hurt), so they never change a replay; with no human player every bot thinks at the fastest tier.
- **Route hand-out:** at most two new whole-map route fields a tick across all bots; a bot waiting its turn walks straight at its goal for a few ticks. On today's maps a field costs about 1 ms so nobody notices; on a big map it caps a tick's route work at about 25 ms until two-level routes arrive.
- **Breakthrough** uses the existing points: sectors are lists of point ids (a map's own, else one point per sector by distance from the attackers' base), with a locked flag on points outside the active sector. Locked points cannot be captured but still count as spawns for whoever owns them, which gives the attackers forward spawns and the defenders rear spawns without a separate spawn system. Only attackers' deaths cost tickets; attackers get 150 plus 40 per sector taken.


- **Halvard on 4 m tiles.** At 2 m the valley would be 175,000 tiles (routes about 30 ms each, a 1 MB map file); at 4 m it is 43,750 and 200 KB. Buildings are grey-box blocks for now, so the coarser grid costs nothing yet; the plan's finer grid in towns comes with dressing.
- **Layouts per mode live in the map's data** (`layouts`), not in the mode: one map can carry Conquest and Breakthrough with different points, bases and battle areas, and adding a mode to a map stays data only. A map lists the modes it supports (`modes`); the menu offers only those.
- **Deep water is a tile kind**, not a height: walking onto it is blocked except on a bridge deck over it, for anyone less than 6 m above the water (first set relative to the river bed, which let a bot step off the reservoir shore) and landing in it drowns you at once (simple and clear; swimming can come with vehicles and hovercraft).
- **The battle area in Breakthrough is a pair of half-open strips**: each side may go back as far as it likes but not past the active sector's far edge (attackers) or near edge (defenders). The two never meet behind each other's lines, and it needs no per-side data beyond the sector's area.
- **Route speed on big maps**: patch the graph round broken cover (checked equal to a full rebuild in tests), pack the reverse links into typed arrays, share long routes by aiming them at a 16 m cell, and finish with a short bounded search. Two-level routes (regions) stay planned but are no longer urgent at this size.
- **Small Conquest is a layout's smaller version chosen by team size** (`small.upTo`), not a separate mode: the menu stays the same and the map decides what fits the numbers.
- **Breakthrough clock per sector** (`timePerSectorMs`, the longer of it times the sectors and `timeLimitMs`): a four sector map should not be held to a three sector map's clock.
- **Falling back when the front moves** gets its own longer countdown (`fallBackMs`), set once at the moment the sector falls and cleared when you are back inside; being caught behind the line is not the same as wandering out.
- **Buildings on Halvard are edge walls and decks, as on the small maps**, levelled as a whole and skipped on steep ground (river banks). Doors and windows are one 4 m tile wide until towns get 2 m tiles.
- **Terrain detail is generated, not drawn by hand:** rolling noise, craters and berms come from fixed seeds and are kept off roads, bases, the river and the middle of every point, so capture areas stay fair and readable. Boulders are real cover (a tile kind, 1.3 m, crouch height), scrub is drawn only and stays under 40 cm.
- **Decor is drawn only.** Signs, sensor pylons and the dam's faces come from a `decor` list in the map data and never touch the rules (thin things that would mislead as cover are left out of collision on purpose); anything that should block or hide soldiers stays a tile or a wall.
- **Breakthrough tickets scale with team size** (`ticketsFor`): twice the soldiers die about twice as often, so the same number of lives per soldier keeps the same pressure at any size.

## Frontier Strike: squads in every mode (Dec 2026)

- **Squad sizes are "at least size", not "exactly size".** The team is cut into floor(n / size) squads and the remainder shared out, so no squad is left short; a team smaller than size is one squad.
- **The human player always leads their squad** (moved to the front of their team's list when squads are made), in every mode including Blight.
- **No order means follow the leader.** A bot leader never gives a point order that makes members leave him: they move with him and he takes them to the objective. A human leader's point order (V) does send the members ahead without him, until V calls them back; with the leader dead or down, members carry on to the squad's order or their own choice.
- **Formation is by slots relative to the leader's facing** (data: bots.json squad.slots), widened on an objective, with a leash on chasing fights, so squads read as squads without bots blocking doorways in a single file.
- **Exceptions:** a planted charge (everyone guards or rushes it) and the VIP's escorts (who stay with the VIP) are left to the mode's own logic.


## The depth pass (Dec 2026, docs/DEPTH.md)

- **Real Era Stop is a new tweak mod beside the setup's starting era**, not a change to lock-era: lock-era started the game in its era, which is not what Matthew asked for. lock-era stays (hidden, dev) so old saves load.
- **The calendar waits for history.** It never runs past the world era's closing year, so a slow game does not reach AD 1000 in the Ancient era; in the final era it stops at that era's closing year. Pace and closing years are tuning per ruleset.
- **A theatre played on closes its period instead of ending.** Games saved before keep ending at the end year (setup.periodEnd absent means End).
- **Repeatables are priced from the tree.** A repeatable's cost is the dearest ordinary item left after Real Era Stop's removals, so the same data works for any final era.
- **Sprite Forge scenery is drawn live, at screen scale (1.6 world pixels a Forge pixel), not baked into the pixel-art chunks**, so the rendered sprites stay sharp and woods keep swaying. The pixel props remain for any skin without scenery rules (Killzone).
- **Forge armies only where they exist, and never two unit types on one soldier.** The unit art test now checks each faction's own set.
- **Great people are used at once**, with no unit to walk to a district: their deeds happen when recruited and their lasting effect settles in the city with most of their district's buildings. One fewer unit to manage each time, the same decision (which district to invest in).
- **Envoys replace influence everywhere tuning.envoys is set** (base-ancient sets it), theatres included. Influence code stays for any mod without envoys. Gifts buy whole envoys.
- **City-states only when the setup asks.** A setup without the option (old saves, rule tests) has none, so old games replay unchanged; the setup screen asks for Normal.
- **The religion limit counts major civs only**, so city-states do not raise it.
- **Loyalty is gentle by design**: a city's own citizens count in full, so only small cities in a much bigger neighbour's shadow are at risk, and capitals never are. Cities flip straight to the civ pressing hardest (no free cities yet).
- **First load is measured gzipped (400 KB budget)**, as GitHub Pages sends it. The old 1 MB uncompressed budget counted comments and would have blocked this pass without the page being any slower. The tactical battle screen now loads when first needed.

## Frontier Strike: preview soldiers and distance versions (Dec 2026)
- **Loads fps/assets/models/preview/** (the game had still been on the first cube set; the smooth set was never wired in). Per unit, every far file loads first, then every middle, then every close-up, so the whole roster shows within a moment and sharpens as files arrive.
- **Distance versions per soldier, built when first needed** with one build a frame at most (a close-up version takes 3 to 4 ms to build), kept while in use and freed after 15 s unused (8 s on Low). Each soldier builds his own so his team colour stays his. The switch distance is camera distance scaled by zoom (narrower field of view counts as closer) with a 10 percent band either side so a soldier on the line does not flick. All numbers in rules/game.json (look.soldierLod; graphics presets override).
- **Torch lift on models brightens their own colours** (material colour times up to 7) instead of adding white glow, which flattened lit soldiers into white shapes under the new physically lit material. Hit flash stays a short pale glow.
- **The Legion medic class is ironlegion-medic**; his sprite sheet was packed from forge/voxel/sheets with tools/fps-pack-sprites.py's own pack function (the Forge files are untouched).
- Measured with 19 bots all close (software rendering): about 210,000 soldier triangles, under 1 ms of main-thread work a frame for all soldiers. Real frame rate needs a check on a laptop.
- **Roster change knock-ons**: with the medic on the roster, the Forge's 3D tests expect him in every model set, so the cube and smooth sets were re-exported with tools/gen/forge-voxel-3d.mjs (writes only under fps/assets/models; adds his files and rewrites the two index files to the roster). The preview test in test/forge/voxel3d.test.js had listed the medic as an extra beyond the roster; it now checks that every roster soldier and the medic are in the preview set.


## December 2026: production list, chopping, battles, maps

- The production list shows every option grouped by kind (Districts, Buildings, Wonders, Units), cheapest first, with what each gives as icon chips and a hover card. The ranked "best first" order is kept only for the single Suggested pick, as the old top-four list hid most choices and gave no way to compare them.
- Plain `title` hints become the shared tooltip card through one delegated listener (installTitleTips), so every hint looks and times the same without wiring each button.
- Clearing a feature (harvestFeature) pays its harvest yields, scaled by era (tuning builders.harvestPerEra) and game speed, straight into the owning city's production or food. It needs the feature's harvest tech and a hex inside your borders, as in Civ VI.
- Map layers that states share (terrain, feature, resource) are now changed only through setLayer, which copies the layer first. Clearing woods, districts and wonders had been changing the shared array, so an earlier state could see a later change.
- Battles are always resolved on the map (setup battleMode auto). The tactical and Killzone battle modules stay in the code, unused, for a later return.
- Map generation turns coastal mountains into hills and opens a hill pass wherever a range splits a landmass's lowlands, so every coast can reach the sea and every region can be walked to.

## December 2026: diplomacy with leaders, city-states, yield icons

- A deal offered to a computer leader is answered inside proposeDeal with evaluateDeal on the full state (tuning diplomacy.instantAnswers), as Civ VI answers on the spot. The same function the AI planner uses, so the answer matches what the AI would have said on its turn. A refusal may come back as a counter-offer (counterOffer), which never buys friendship or alliances.
- Deals carry a kind (offer, demand, request, counter). Refusing a demand or a call for help costs opinion (refusedDemand, refusedRequest); paying or answering earns a little (metDemand, answeredCall). A demand is weighed with fear of the demander's army (dealValues.demandFear).
- Declared friendship is its own record (diplomacy.friendships) beside the treaty ladder: it blocks war between the two and is required for an alliance. Alliances store a type and the turn they began; their level (allianceLevel) and effects (allianceEffects, through the effects registry) follow from that, so nothing ticks each turn.
- New deal items: friendship, shareMaps (explored land becomes explored for the taker), city (any city but a capital; it changes hands the way a city flips by loyalty).
- What a met leader can trade is public, as on Civ VI's deal screen: their gold (view.diplomacy.gold) and the luxuries and strategic resources they have and have spare (view.traders, worked out when read). The AI needs this so its offers are never refused for reasons it could not see.
- Leaders speak through text keys only: leader.<id>.say.<moment> if a leader has its own line, else voice.<voice>.<moment> by the leader's voice field, else the stern voice.
- City-states: twelve obscure ones are marked retired (kept so old saves load, never drawn for a new game) and twelve well-known ones added. The theatres that define their own Syracuse, Sparta, Tyre and Rhodes replace the base entries. Minor types carry an icon for name plates and Diplomacy.
- Yield icons are drawn as smooth vector badges (VECTOR_ICONS in tools/gen/icons.mjs), antialiased in the map atlas, instead of 16x16 pixel art, because the pixel versions were hard to read at small sizes.

## December 2026: city centres, resources under cities, nitre, quests

- The city-centre minimum (tuning cities.centreMinimum) now lives in tileYields, so every reader (map yields, tooltips, AI site choice, city yields) agrees.
- resourceImproved (src/sim/map.js) is the one test for "this resource is worked": its improvement is built, or a city centre stands on it (strategic ones once revealed). Amenities, stockpiles, deals, trade and the deal screen all use it.
- Nitre: strategic, on flat land, revealed by Military Engineering, worked by a mine; musketmen and bombards need it. Later resources (oil, aluminium, uranium) wait for later eras.
- Quests (src/sim/quests.js, quests.json): one per city-state you have met, chosen by the seed with the city-state's type favoured, judged from the same deed counters that pay boosts minus their value when given, so past deeds never count. Rewards and pacing in tuning envoys.quest. The first envoy now costs 15 points (was 25).

## December 2026: Atlas unit art from the Sprite Forge (culture looks)

- Each civ has a culture look (factions `look`), and civs in one look share its standard unit sheets: the art lookup tries `unit.<type>.<civ>`, then `unit.<type>.<look>`, then `unit.<type>` (unitArtKeys in src/render/art/registry.js). Adding a civ later means choosing its look, not drawing thirty sheets.
- The later look (factions `lookLater: { look, from }`) is chosen by the unit's own era, not the civ's current era: a medieval or later unit of Rome wears the Orthodox look, while an older unit kept in service keeps its classical kit. The plan suggested switching by the civ's era; going by the unit needs no game state in the renderer, never makes an ancient spearman change clothes overnight, and every later unit still gets the later look. If the later look has no sheet for a unit, the early look's is used before the shared one.
- Player colour on forge sheets uses the sheet's own team mask (`<id>-team.png`, five greys for five shades), painted per frame and cached by colour, rather than the old reserved mask colour. Standard units carry it strongly (tunic and shield face, the clothA role); uniques only as a trim (a crest, a stripe; the accent role), Matthew's choice.
- Forge sheets and their masks load the first time a unit needs them (on the map, its card or a battle), so a game naming a hundred sheets fetches only the ones on screen.
- Classical sword units get a short low cut of their own instead of the medieval overhead swing, and the Legionary a stab past his shield.

## December 2026: one civ list, Civ VI style uniques

- Matthew wanted the same civilisations everywhere, with the historical maps choosing from them, and one or two uniques a civ as in Civ VI. All theatre civs, their leaders, city names, chosen uniques, unique buildings, districts and improvements, text and art moved into base-ancient; theatres keep only their roster, map, dates, goals, city-states, wonders, religions and (for the original eight) a period leader and city names.
- Picks: Rome Legionary; Greece Hoplite; Egypt Maryannu; Persia Immortal; Carthage Quinquereme and War Elephant; Gaul Gaesatae; Britons Woad Raider; Han Crossbowman; Macedon Hypaspist and Companion Cavalry; Scythia Horse Archer; Qin crossbowman; Zhao horse archer; Chu chariot; Qi fire oxen; Wei Wu Zu; Hann swordsman; Yan border cavalry; Xiongnu steppe horse archer; Gojoseon bronze dagger warrior; Wa sea canoe; England Longbowman; France Chevalier; HRE Teutonic Knight; Byzantium Dromon and Varangian Guard; Norway Longship and Hirdman; Scotland Schiltron; Castile Jinete; Hungary Black Army and Hussar; Rus' Druzhina; Seljuks Ghulam; Poland Polish Knight.
- Other uniques get `retired: true` (units schema): never buildable and never hiding the unit they replace, but still defined in their theatre so saves with them load. Theatre starting armies swap a retired unique for the unit it replaced.
- The AI fairness test now treats a met leader's treasury and army as public (Civ VI's deal and score screens; their agendas about armies tell you what they think of yours); only unmet factions' hidden units and gold are scrambled. Deal screen resources are luxuries only, so strategic resources stay behind their revealing techs.

- Later the same day Matthew asked for more uniques per civ: every retired unique came back into base-ancient on its civ (uniqueUnits lists them all), the theatre starting armies were restored, and the Xiongnu's noble_lancer became steppe_lancer (the Scythian one keeps the id). The `retired` field stays in the schema for any future retirement.

## December 2026: Witcher kingdoms on Sprite Forge art

- The Witcher mod's eight kingdoms now carry culture looks, so every standard unit they can build uses Sprite Forge art instead of the older base sprites: Temeria, Redania, Kaedwen, Aedirn and Kovir take the Latin look (Northern Kingdoms, western medieval kit), Nilfgaard the Orthodox look (an imperial, lamellar look that sets the Empire apart from the North), Skellige the Norse look, and the Scoia'tael the Celtic look until the medieval era, then Latin (light, bow and skirmish kit for the elves early on). Their own Witcher sheets (Redania's knights, Nilfgaard's heavies and so on) still win over the look, because the art lookup tries the civ first.
- The last Witcher units on older sprites got their own sheets: Blue Stripes, Kaedweni halberdier, Aedirnian militia, Kovirian cuirassier and the wyvern. All are original designs, not copies of any game's artwork.
- The Killzone mod needed nothing: its ground units already have per-faction art from the Killzone RTS sheets, and its fleets are drawn on the star map. Its "placeholder" rows in docs/ART_STATUS.md are the bare sprite ids, which the renderer never asks for (it looks up `unit.<type>.<civ>`).
## December 2026: difficulty as skill

- Matthew does not like Civ VI's difficulty, where harder only means bigger AI bonuses. Difficulty now changes the AI's competence instead. His choices: no bonuses at any level (pure skill), all four kinds of competence (warfare tactics, aggression and timing, economy, diplomacy), and easy levels that are peaceful but fair rather than deliberately clumsy.
- `difficulty.json` loses its aiEffects, humanEffects and aiStartUnits (the schema keeps them for mods) and gains `aiSkill`: `weights` patches the planners' weights from `ai/weights.json` (per planner, key by key; null switches a list filter off, as with musterPaths), and `dealMargin` is the share of what an AI gives a human player that it wants back on top. Prince has no aiSkill, so its AI is exactly the committed one and the replay fixtures keep their AI behaviour.
- The patch is applied to a copy of the ruleset used only for the AI's thinking (src/ai/skill.js, memoised per level), like the challenger weights in tools/sim.mjs; the game's rules never change. The deal margin lives in evaluateDeal (part "shrewd") because the sim's instant answers, the counter-offers and the deal screen's likely answer all use it, so the screen still predicts the answer correctly.
- New levers (all off unless a level sets them): thresholds.focusFire (score for hitting already-wounded targets), military.runawayPull and runawayShare (war against the faction with the most known cities, at least 1.5 times the others' average), military.humanWarNeed (a bigger edge needed to declare on a human; 99 on Settler means never), diplomacy.coalition (no friendship or treaties with that runaway leader). The runaway leader is worked out from the view only, so the fairness rules hold.
- This replaces PLAN.md 9.5's "labelled difficulty bonuses are the AI's only advantage" and its note that below Prince the AI plays less sharply: it is now skill at every level, labelled on the setup screen.

## December 2026: resource density and variety

- Matthew found too few resources on the real-world maps, especially at sea, and clumps of one kind. Measured before: about 9.5% of land and 14% of shore hexes on the earth maps (generated maps about 16% of land).
- Placement is now one function, scatterResources in src/sim/mapgen.js, used by generated maps and (topping up what the preset already has) by world maps at game start, seeded from the setup seed so replays stay exact. Shares are data: tuning mapgen.resourceShare (land 0.2, water 0.22, times the setup's resource level), resourceVarietyPull (0.6: a kind's weight divides by 1 + 0.6 per copy already placed) and resourceTwoAway (0.3: weight when the same kind is two hexes away). A kind is never placed next to itself. resourceDensity is gone.
- topUpWorldMaps is true in base-ancient and false in the Witcher and Killzone mods, whose maps are hand-built.
- 21 new resources (Civ VI style, original icons). Two new resource fields: flatOnly and featureOnly, so sheep, marble, silver and tea sit on hills, salt, copper and jade on flat ground, and bananas, dyes, spices, sugar, truffles and papyrus only under their features. Turtles live on reefs; amber and murex are shore luxuries.
- Yields stay in Civ VI's range (bonus +1 to +2 of one yield, luxuries a mix worth about 2, one amenity each). Kinds are not tied to real regions yet (tea can appear in Britain), as in Civ VI; regional weighting could come later.
- 19 Dec: 16 more resources and kelp (Matthew picked them from a survey of the Civ VI resource mods; the full catalogue, including ones saved for a bigger map and later eras, is the project doc claude/atlas-resource-catalogue.md). New resource field nearTerrain (seals only beside tundra or snow, salmon beside grassland, tundra or snow). New feature mapgen fields nearLandTerrain, worldTopUp, worldNearLandTerrain and worldChance; scatterWorldFeatures puts kelp and a few reefs onto real-world maps at game start. Seals and coral are weighted 6 because so few hexes allow them. The gold luxury's id is gold_ore so it never clashes with the gold yield.

## December 2026: district map art style

- Matthew rejected districts drawn as a plate filling the hex, scattered props and a single icon per stage. Chosen: several chunky buildings per tile, one added at each stage, each on its own spot with the terrain visible between them and round the edge, in the manner of Civ VI's strategic map icons (bold outline, simple shapes, strong colour, three-quarter view), with our own designs. Stage 0 must say what the district is at a glance; no people on districts.
- Sprites are drawn at 4 voxels and 4 pixels per model unit (one pixel per voxel, which keeps striped and thin parts clean). The map draws them at 1.241 / 4, so they hold detail when zoomed in.
- The floor (earth that is paved as the district grows) is a separate flat image per stage in forge/voxel/floors/, not part of the voxel sheet: sheets may hold palette colours only and are checked against a fresh render, and a separate floor lets the map fade or tint it.

## Map art in the game (Dec 2026)

District and resource art are skin data, not code: the skin names the sheet folders, maps each faction look to a district set, and lists the last stage of each district, so the Northern and Asian sets (and other mods' sets) can be added by data. A look with no set, a planned or a pillaged district falls back to the code-drawn prop. The look is read from the seat's civ (the map view's `civs`), not the seat id. Floors are separate PNGs drawn under the sheet, because sheets may only hold palette colours.

## Woodland's trees and seasons (Dec 2026)

Matthew chose the Woodland Witcher campaign's hand-made pixel trees over the Sprite Forge trees that Conquest uses. They are ported as sheets (not drawn in code) so they go through the same scenery data as everything else, at two sheet pixels per art pixel so the campaign's bare winter trees (half an art pixel each) keep the same size against them, as on the campaign map.

Seasons are presentation only: the season follows the turn number and never reaches the rules, saves or the AI, so no balance or save changes. Two turns a season (as in Woodland, where a season is two rounds), so a year passes every eight turns and the map does not flicker every turn. Snow follows distance from the map's middle row towards either edge (both poles alike) with a ragged edge from cosmetic noise, and deserts never snow. Jungles stay green all year. Seasons in the rules (harvests, winter campaigning) would be a separate, balanced change.

## December 2026: regions instead of continents

- Matthew: our maps are too small for continents, so they have regions (Anatolia, Iberia, Britannia...), and resources are tied to regions so that civs do not all start with the full variety. Plan and lists: project doc claude/atlas-regions-plan.md.
- In code a region is an "area" (src/sim/areas.js), because "region" already names the smaller provinces of the real-world maps (map.region, used by the AI's goals and theatre domination). Players see Region and Province.
- Real-world maps: mapPresets areas [{ id, provinces, resources }] (source of truth in tools/gen/earth/<map>.json, copied by the generator; names in text area.<id>.name). Sea hexes take the region of the land they touch most.
- Rule: a resource tied to any region of a map appears only in those regions; a luxury tied nowhere does not appear on that map; untied bonus and strategic resources go anywhere their terrain allows. Each tied resource is placed at least mapgen.areaTiedMin (2) times per region before the shares fill in.
- Random maps: generateAreas splits each landmass into regions of about mapgen.areaSize (150) land hexes from far-apart seeds, names them from mapgen.areaNames, and deals mapgen.areaLuxuries (3) luxuries to each, least-dealt first, among those that can grow there.
- Baked resources on real-world maps are kept unless their region forbids them (keeping them protects the theatres' set-up cities, whose food came from them). Europe's Anatolia also has wine (Armenia), which Ani needs.
- Resource class fuel added: stockpiled like strategic, counts as a strategic in deals and blocks districts like other special resources.

## December 2026: city-state troops

- City-states (minors) get look and lookLater like civs; unitArtKeys and the district culture lookup fall back from factions to minors, and the map view's civ table maps a city-state's seat to its minor id. Ancient Mediterranean and Near Eastern city-states move to Orthodox or Islamic kit for medieval units, as the civs of their looks do; Armenia goes Orthodox. Witcher city-states are unchanged (the Witcher stack has its own armies).

## December 2026: quarries and resource improvements

- Matthew: Mining unlocks mines and quarries; stone and marble take quarries, not mines. improvementProblem now refuses any improvement other than a resource's own on its hex ("resourceImprovement"), except forts (defence) and war works; roads were never affected.
- reconcileImprovements (src/sim/improvements.js) runs when a save is resumed (src/ui/game.js) so a rules change reaches a match in progress: an improvement on a resource that now wants a different one becomes that one. It is a load-time repair, like a migration, not a player action; it does not touch the command log, so an old game's replay from its log is not exact after it (saves load from their snapshot, so play is unaffected).
- 20 Dec: resources marked regional (bamboo, bananas, rice, dates, camels) are kept off a real-world map (map.areaFixed) where no region lists them, as luxuries already were. Random maps (generated regions, luxuries only dealt) still place them by terrain.

## December 2026: trade route overhaul

Matthew asked for traders that travel their routes, roads laid as they go, bridges, ships on water, yields that depend on the route, envoys for city-state routes, AI goodwill and pillaging. Choices:
- The trader's place is worked out from the route (started turn, traderSpeed), not stored or moved by commands, so it costs nothing to save and stays deterministic. The map shows it as a pseudo unit that is not selectable.
- Pillaging needs a unit standing on the route (not on either city), at war with the route's owner; it ends the route at once (no respawn). Wars with the destination already end routes at turn start.
- Yields: origin = table base + perRegion x regions crossed (cap maxRegions) + perResource x improved resources in both cities + perDistrict for each working destination district x (1 + perBuildingShare x buildings in it); destination = destinationYields + destShare of the extra. Unique districts count as the district they replace.
- Mixed land and sea paths are allowed when an all-land path is not in landRange; they use seaRange. waterTerrains can limit this to shallow water later (e.g. with a tech), but is unset for now.
- Roads crossing rivers count as bridges (tuning movement.roadsBridgeRivers, default true), matching how terrain.js already draws them.

## December 2026: Great Prophets found religions

Matthew saw no great people from his districts and no religion beyond a pantheon. Findings: the great people system worked but was invisible (no per-district display) and slow (first recruit around turn 70 in AI games); founding a religion needed 200 faith plus a shrine or temple, and the AI never built shrines, so in the turn-120 fixture game no civ founded a religion. Choices:
- Civ VI model behind tuning religion.foundWith "prophet" (base only; rulesets without prophets keep the faith route): a recruited Great Prophet waits in state.religion.prophets; foundReligion then costs no faith. Holy city: a working district in foundNeedsDistrict (holy_site) or a shrine or temple.
- One prophet per civ: mayRecruit bars a civ with a religion or a waiting prophet, and nextGreat offers no prophet once religions are full.
- reconcileProphets on load gives a waiting prophet to civs that recruited one before this change.
- Costs cut by about a third (ancient 40). The AI adds great person points to district and building values (economy.greatPoint, prophet x2) and patronises its prophet with faith.
- Religious victory gets params.minEra medieval: with religions founded early, a small Quick game fell to a religious win on turn 56.

## December 2026: historical religions per civ

Each civ lists its religions in factions.json ("religions", first choice first). religionChoices gives a faction's free choices: its own, then any other free religion; the AI founds the first, the Religion tab lists them first. The 27 historical religions are tagged base, so the Witcher (remove by tag) drops them; the two theatres now remove all base religions by tag and add their own as before. The 8 invented religions stay as last-resort fallbacks and for old saves. Great people: 29 more for the scientist, merchant, admiral and general lines, kept in era order within each line (Imhotep and Archimedes are already engineers).

## December 2026: wonder effects

Matthew: wonders gave a couple of yields rather than big, unique or snowballing bonuses. Every non-project wonder (8 base, 9 theatre) now has empire-wide or compounding effects modelled loosely on Civ VI, with smaller local yields. Four new effect handlers: greatPersonPoints (flat, or perDistrict), freeGreatPerson (onBuilt; faith instead if none can be recruited), researchBoost (onBuilt), housingBonus (housingOf). tileYield now honours a non-everyCity scope (only traits and beliefs used it before, all everyCity), so a wonder's thisCity tile bonus stays in its city. boostResearch was factored out of the great people deeds. Test: every base wonder has at least one effect.

## December 2026: casus belli, warmongering and fear

Matthew: declarations of war must be much clearer; any nation needs a solid reason (broken promise, religious war, competing control) and war should colour the world's opinion; a powerful warmonger should be feared as well as distrusted, and fear should win alliances, trade and resources.
- casusBelli(state, faction, target) lists reasons, least warmongering first; the war's best reason is on the warDeclared event. joint wars (pacts) count as defending an ally and cost nothing.
- The human may still declare an unprovoked war (with the button saying so); the AI needs a reason other than formalWar (military planner reads view.casusBelli).
- Warmonger points (state.diplomacy.warmonger, public) replace nothing: the surpriseWar modifier stays for unprovoked wars, now worded as such. Live opinion reason warmonger: -1 per point, cap -25.
- fearOf: strength ratio over tuning fear.from (1.2), times perStrength, boosted up to 2.5x by warmonger points. In evaluateDeal, fear is added to anything a feared leader asks for, and lifts the opinion used for treaty thresholds by fearTreatyShare. Fear never adds to liking.
- City-states: spawnUnit refuses founder units for minors.

## December 2026: Sprite Forge portraits

Leader and city-state portraits are static 128 by 128 PNGs (assets/sprites/portraits/) cropped by tools/gen/leader-portraits.mjs (selection from the merged rulesets) and tools/gen/leader-portraits.py (rendering, team colour by the same ramp as spriteSheet.js), so the UI's existing image portraits needed no new drawing code. Source order: atlas-leader-<id> forge sheet, the civ's unique unit (foot soldiers first), the look's swordsman; city-states: atlas-envoy-<look>, the look's spearman. Skins of every mod that named a portrait are repointed (the theatres had their own LPC faces). Raiders take the skin's raiderLook (steppe) through the units layer's civ map; previously they had no civ and fell back to the LPC sheets. A brief for proper leader models is in the project (claude/atlas-leader-portraits-brief.md). Fixtures rebuilt for the ruleset hash only; the games and digests are unchanged.

## December 2026: free cities, volcanoes, storms, tribal villages

- Free cities belong to a pseudo faction 'free' (like the raiders, not in state.factions): at war with everyone, no turns, no production. Their loyalty: +recovery a round minus foreign pressure; at 0 they join the strongest presser. Loyalty pressure itself already existed (ages.js); it is now surfaced in the attention list.
- Volcanoes are chosen once from a seed fork (map.volcanoes), so they do not disturb the game's dice; eruptions and storms roll the game's dice like floods. Disasters leave units at 10 health at worst.
- Tribal villages are placed from a seed fork at game start only with setup.villages 'on' (new games; old saves and fixtures have none). Rewards are weighted in tuning.villages.rewards.
- Traders: tuning trade.waterTerrains (coast, lake) until trade.oceanTech (Shipbuilding).
- New wonders and great people carry the tag 'historical'; the Witcher removes them by tag (it renames the original ones).
## Leader models (Dec 2026)

Leader portraits come from leader models of their own on the ruler template, drawn at the Forge's hd size (three times a unit) with only the idle animation: at unit size a head is about six pixels wide, too small to read at 128 pixels, and leaders are never drawn on the map, so walking and other animations would only cost render time and file size. Heads are drawn 1.3 times life size, scaled about the chin, the usual portrait proportion. The portrait crop for leader models is a fixed 64-pixel window ending at the shoulders and centred on the figure's foot, so every portrait doubles exactly with hard pixels; a very tall hat loses its tip as in a painted portrait. Team colour sits above the chest (sash, cloak, clasps, collar edge, collar band, beads) because the crop ends there.

## December 2026: portrait display sizes and envoys

Portraits are 64 art pixels drawn at 128. Shown at 128 or 64 with image-rendering pixelated and content-box sizing (so the 2px frame does not shrink the image to 124 or 60); at 40px in lists and save cards they are smoothed instead, since nearest-neighbour at a third drops rows. Envoy models (atlas-envoy-<look>) come from tools/gen/forge-leaders.py's envoy() list; leader-portraits.mjs already preferred them for city-states. The app's leader portrait cache is keyed by the skin's leader entries, not the civ list, because theatres keep the civs but change leaders.

## December 2026: upgrades, formations, great works, natural wonders, clans, access

- Upgrades follow `upgradesTo`, else the line of the unit a unique replaces, and land on the civ's own unique where there is one. Price is the production difference times tuning.upgrades.goldPerProduction (2), at least minGold (20), times game speed; only inside your borders, with moves left, as in Civ VI.
- Corps and armies (src/sim/formations.js): same type, adjacent, both with moves; corps by tuning.formations.corpsCivic (Mercenaries), armies by armyCivic (Mercantilism), since our eras end at the Renaissance and Civ VI's Nationalism and Mobilization do not exist here. +10 and +17 strength as in Civ VI. The merged unit keeps the best health and experience rather than averaging, so joining never weakens a unit.
- Great Generals and Admirals spawn a unit (tuning.formations.commanders) and keep their old passive effects; the aura is +5 within 2 hexes, a flat combat modifier in combat.js leadershipModifiers, shown in the odds. Civ VI's per-era limits on the aura are left out for simplicity.
- Great works (src/sim/greatWorks.js): kinds writing, art, music, relic, artifact; slots are data on buildings and wonders (greatWorkSlots, with 'any'). Works fill slots automatically (the person's home city, then the capital) instead of Civ VI's manual moving, to keep clicks down; a work with no room waits in storage and is slotted at the start of a later turn. Works belong to the city that holds them, so capturing a city takes its works. No theming bonuses yet.
- Music slots in the Renaissance: Civ VI only has music from the Broadcast Center, which is outside our eras, so a Conservatory (music 2) and Notre-Dame (music 1) hold it. The Museum holds art and artifacts together rather than Civ VI's choice of one kind.
- Tourism is added to the existing influence total (kept under that name in saves), so old saves and the victory check carry on; the victory text and building tips now say tourism. The embassy and trade route bonuses (+25% each) stand in for Civ VI's open borders and trade route tourism modifiers, reusing the new access levels.
- Antiquity sites are placed from a fork of the seed at the start (tuning.greatWorks.antiquity) and revealed by Humanism (Civ VI's Natural History does not exist here). Digging in another civ's land needs an embassy (Civ VI needs open borders).
- Natural wonders: placed from a fork of the seed after the map is made, away from starts and each other; impassable mountains stay impassable but their neighbours gain their effects.
- Clans: bribing, hiring and inciting cost gold rising with each use (priceStep); a camp's progress grows each turn it is left alone or paid, and at convertAt it becomes a free city if no city is within settleDistance.
- Access: delegations and embassies are one-way and cost gold; the receiving AI refuses below an opinion of -15. Gossip is kept for 120 turns and only reaches you through a delegation or embassy.

## December 2026: Over the Top: 1815 as a standalone page

Over the Top: 1815 lives in its own folder like Frontier Strike, not inside the Atlas engine. It is a real-time battle with its own simulation, so it does not use applyCommand, the seeded RNG or saves, and it was built and played as a claude.ai artifact first. Its French AI, morale and difficulty numbers sit at the top of game.js rather than in rules/, since nothing else reads them; if it ever becomes a battle module for the strategic game (docs/PLAN.md section 5) the numbers move to rules/ and the simulation to the battle module contract.


## December 2026: music

- Music is synthesised with WebAudio (src/render/audio/music.js), like Imperium, rather than recorded, so it costs nothing to download and needs no licences. It loads only once a game starts, so the first page load does not grow.
- A soundtrack is a small module of tracks (src/render/audio/tracks/<civ>.js), each a function of the step number, so the same code plays live and renders offline for checks. Music is presentation, like the sprite generators, so it is code rather than rules data; the civ to soundtrack list is in music.js, with Rome as the default.
- Two moods only, peace and war. War means at war with a major civ; raiders and city-states would keep it in war music almost all game.
- All of Rome's tracks are in D (Dorian, Mixolydian, Aeolian, Phrygian and Phrygian dominant), so a crossfade never clashes, and each track has a level so the quiet lyre tracks sit with the war drums.

## December 2026: Over the Top: 1815, terrain and objectives on paper

Matthew asked for a bigger battle where positioning, defensive positions, artillery and cavalry matter, on a new map each battle, with a division each side, victory by objectives and breaking, and all four sets of terrain rules. The numbers sit in the TERR table at the top of `over-the-top-1815/game.js` and were set by reasoning first:

- Garrisons: a third of musket and roundshot hits land (walls and windows), and they defend at twice their strength in melee. With the garrison line in the charge tables, a fresh column storming a garrison fights at about half odds, a wavering garrison at about two thirds, and the Guard against a wavering garrison at about even. So a garrison must be worn down by fire and guns before it is stormed, which is the Hougoumont lesson, but it is not impregnable. Horse cannot charge one at all.
- Woods: four fifths of musket hits are stopped for skirmishers, two fifths for formed troops; formed troops among trees shoot at 60 per cent. No squares and no cavalry charges inside, everyone moves at about half speed, and more than 50 paces of trees blocks sight. Light troops gain most, as they should.
- Hedgerows 0.7 and stone walls 0.55 of hits for men within 30 paces behind them, and 1.25 in melee. Crossing one costs 3 seconds of disorder (4 for a wall, 2 while wading), which takes shooting to 60 per cent and melee to 65 per cent: enough to blunt a charge that goes through a hedge, not enough to stop one.
- Ridges: line of sight follows the ground, so a regiment 40 paces behind its crest is hidden from guns on the far ridge while one on the forward slope is not. Guns 40 paces higher than their target reach a quarter further. Each army starts on the reverse slope of its own ridge.
- Objectives: 6 points a minute are on offer (village 2, three farms or two farms and the chateau at 1 each) for 25 minutes. A side that only sits on its ridge loses on points, so both must come forward, and the places in the middle are where they meet. A place stays with a side that garrisons all its buildings, so a garrison under fire still scores until it is stormed.
- Divisions: 14 British regiments against 16 French plus the Guard; the French have one more battery and slightly more infantry, the British are steadier and better shots on Easy (as before). Reserves scale with the bigger armies: Easy 110 against 40, Normal 70 each, Hard 50 against 95.

Checked with four simulated battles, all on Easy (docs/AI_TUNING.md).

## December 2026: Over the Top: 1815, woods keep out horse and favour skirmishers

Matthew found woods did not stop cavalry and skirmishers had no visible edge there. Reasoning:
- Horse and guns cannot work in woods at all in this period, so woods are closed to them, not just slow. That makes a wood a safe flank and a refuge from cavalry, which is the point of it on a Napoleonic field. They route round woods with an A* search over the ground grid (cost is one over the move speed, wading adds 4), so the closure does not leave them stuck.
- Skirmishers get several small edges that add up to a clear one: they take 0.35 of the hits (formed troops 0.6), aim at 1.25 (formed 0.6), move at 0.9 (formed 0.55), defend at 1.7 in melee (formed 1.3), and formed troops attacking into the wood fight at 0.75. They are concealed beyond 160 paces until 3 seconds after they fire, which keeps the grand battery off them without making them invisible in a firefight. A 12-man skirmish company in a wood should hold off a 24-man line in a straight firefight (0.35 of the hits taken against 1.25 aim), but still fall to a column that closes with the bayonet: the odds drop from about 4 to 1 in the open to about 1.8 to 1 against a wood's edge.

## December 2026: Over the Top: 1815, skirmishers pick their targets

Matthew expected skirmishers to out-range and out-shoot line infantry. They already did on paper:
- The rifles reach 290 paces against 200 and hit about 1.7 times as often per shot.
- The 52nd's light companies reach 240 and hit about 1.3 times as often.

But it was invisible, and the odds panel rated skirmish fire at 0.6 of a line's. That figure was meant for a whole regiment's weight of fire, not the chance of each shot.

Each shot is now shown against a line soldier's, and two small edges were added:
- Skirmishers aim a fifth of their shots at the enemy officer. Losing the officer costs 14 morale and slows rallying, so a screen of rifles in front of a column softens it before it arrives. That was their real job.
- The voltigeurs rise to 240 paces and 0.14 accuracy (1.2 times the French line), level with the 52nd.

Rifles stay the best shots, and line infantry keeps the weight of fire: 24 men in a volley against 12 skirmishers firing one by one.


## December 2026: Over the Top: 1815, villages and towns, guns against buildings, drafts from buildings
- Three kinds of ground, chosen on the start screen (Random by default, ?ground= for tests): Countryside (as before),
  Villages (two or three walled hamlets on the roads, worth 2 each) and Town (a market town where a road crosses the
  stream: a street grid, walled blocks of houses, gardens, a market square with the church, worth 2, and four quarters
  worth 1 each). Totals stay close to the countryside's 6 points (town 6 to 8, villages 6 to 8).
- Built-up blocks are a new ground kind: foot cross at four tenths of their pace, horse and guns cannot enter (they
  keep to the streets, by path-finding), and houses block the view unless you stand in that block. So streets are fire
  lanes and blocks hide movement: manoeuvre matters.
- A building's health (0 to 100, divided by toughness: farm 1.2, chateau 1.6, church 1.8) picks its frame in the
  collapse sheet and sets the garrison's cover, sliding from the whole-wall values (a third of musket hits and roundshot,
  hold 2.0) to the rubble values (seven tenths, all roundshot, hold 1.3).
- Guns find the range of a target that stays put: over 8 shots their aim tightens by 60% and fewer balls fall short.
  Moving 30 paces, or the target moving, spoils it. A ball wrecks 5 to 9 points of wall, a missed musket ball 0.12.
  On paper a two-gun battery (about 14 balls a minute) brings a farm down in about three minutes once ranged.
- Foot drafts come out of the nearest building their side holds, if that is nearer than their edge and no enemy is
  within 220 paces of it. Draft size, reserves and the 20 second wait are unchanged: holding buildings only shortens
  the march.

## December 2026: Over the Top: 1815, horse and guns in towns
- Horse and guns may use any street but never a built block. Among houses they go in single file (guns one behind
  another), each following the trail of the one in front, and a charge whose straight line is blocked is steered by
  path-finding round the houses (renewed every 1.5 seconds as the target moves). Horse will not charge men standing
  among the houses. Orders onto houses for horse or guns stop in the nearest open cell.
- Pointing at a regiment uses the box its men cover along its facing, padded by about 16 screen pixels (never less
  than 10 paces), after a direct hit on a figure.

## December 2026: A Not So Fragile Antiquity, first look
- **Name and date.** Matthew chose the name (it is not an Over the Top game to the player). The brief said Caesar's
  Gallic War but asked for hastati, principes, triarii and velites, who were gone by then. The game is set in 225 BC, when
  those lines fought Gauls, gaesatae and chariots, so the whole roster belongs together. One skirmish size first, Rome
  played by the person and the Gauls by the computer.
- **Its own copy of the engine.** The rules differ too much to share one file with 1815 (no volley fire, new
  formations, tiredness), and the 1815 game must stay as it is. Sides are `ro` and `ga` in the code.
- **Paces.** Distances shown to the player are world pixels divided by 2.5, so a maniple's front reads as about 35 paces.
- **Pila on paper.** 24 men at .17 a throw, less distance and armour, is about 3 men of a band of 30. The point is the
  disorder: 3 seconds at .65 in melee cancels the Gauls' first rush (x1.45), and shields are dragged down (x.8) for 14 seconds.
  A band that gets in without facing pila has the better of it at first (about 1.4 x 30 against 24).
- **Tiredness on paper.** 1.3 a second in melee, times 1.8 for a warband and 2 for gaesatae; a spent man hits half as
  hard. After 30 seconds a maniple is at about 40 (x.8) and a warband at 70 (x.65), so 30 Gauls and 24 hastati are level
  at about half a minute and Rome is ahead after it, provided the line is still there. That is what relief is for.
- **Relief.** It needs a unit within 330 pixels that is less than 45 tired and steadier than 50. The enemy cannot
  charge for 2.5 seconds, just long enough for the fresh maniple to throw and close. Ten seconds between reliefs.
- **An army is beaten after 35 seconds broken, not 12.** Warbands rush together, so they waver together; at 12 seconds
  two of three test battles ended in two minutes. Three battles run after the change took 6 to 8 minutes, two won by Rome.
- **Sprites.** What a man carries hangs on bones of its own, and the generator bends his arms to reach it
  (`tools/gen/ancient-units.mjs`). Sheets are trimmed and packed side by side (`tools/gen/antiquity-pack.py`): 1.3 MB for all
  nine, and about half the memory of untrimmed ones. No Forge sheet of 1815 or Atlas was changed.

## December 2026: one set-up, two eras
- Matthew asked for the antiquity game on the same page as 1815, as an option in set-up. The Era choice on each start screen
  opens the other game's folder. The rules and sprites differ too much to run as one script, and this way each era only
  loads its own art. The row is hidden when a game is copied somewhere without its neighbour.

## December 2026: groups, AI commanders, grand battles and breaking off (both battle games)
- Matthew's rule from now on: every gameplay or UI change is checked for both Over the Top: 1815 and A Not So Fragile
  Antiquity, and made in both where it applies.
- Groups belong to the player. Defaults: in 1815 the foot by wing (left, centre, right when more than six) then horse
  and guns; in 225 BC one group per line (hastati, principes, velites). Brigades no longer show.
- AI commanders and units on their own orders run the same AI code as the enemy, on the same rules, with no difficulty
  bonuses or time gates. A stance becomes a job per unit (assault, garrison, hold at a spot, or keep behind a supported
  group), worked out again when the stance or place changes. Hold keeps within 280 paces of its spot (support 380).
- Grand sizes keep the men per unit and the ratio of numbers of the smaller battles (Gauls about a quarter more men
  than Rome), so they play the same, only wider, with reserves and time scaled up.
- Breaking off costs 8% of the unit times the melee odds against it (2% to 25%), and morale 10 times the odds (4 to 24),
  halved for horse leaving foot; not allowed for guns, garrisons, or foot against horse. The AI breaks off when the odds
  are worse than 2.2 to 1 and morale is between 25 and 45, which trades a few men now for not routing.

## December 2026: contact means melee (both battle games)
- Every tenth of a second, enemy units whose men are within arm's reach (14 by 12 paces of screen space, the same test a
  charge uses) start a melee through impact(). The striker is the one heading into the other, else the one moving, else
  the bolder; guns, garrisons and units already fighting never strike. Routed units, units recoiling from a square or
  breaking off, and the hidden reserve are left out.
- Friends pass through each other at 0.7 of their pace while their centres are close, so lines can be passed through
  (as the Roman relief does) but not instantly.

## December 2026: unit tabs and break markers replace cards and named groups (both battle games)
- Matthew found the cards too big and the default groupings unhelpful. Units are tabs in one strip; break markers split
  it into groups (the strip always starts with a fixed break for the first group). Groups are named Group 1, 2 and so
  on by their place in the strip; an AI commander belongs to the break that starts his group, so he moves with it.
- A tab moved into a group under a commander is handed to him; moved out, it keeps acting on its own until given an order.
- The full card opens on hover above the order panel, so it never covers the order buttons.

## December 2026: Fight the undead (Over the Top: 1815)
- A mode, not new rules: the undead side is the French order of battle with every sprite key swapped through the
  UNDEAD.swap table and every name passed through deadNames(). Another undead army (for A Not So Fragile Antiquity)
  needs only its sheets, a layout file and a table in the same shape; the swap happens in mkFig and addReg, which both
  games share.
- Memory: the game already holds about 860 MB of decoded sheets; the undead set adds about 620 MB. So only one French
  army is kept at a time (the other is dropped and fetched again if you switch back), and phones keep three of the six
  line variants.
- Line variants are picked from a hash of the battle seed, the regiment and the man's place, not from the game's RNG,
  so the look is the same on a replay and the rules' random numbers are untouched.
- Left for Matthew to decide: the dead still waver, break, run and rally, lose their officers, take drafts from the
  rear, shout French cries and leave blood. See the report for the list.

## December 2026: new battlefields (A Not So Fragile Antiquity)
- Matthew asked for new maps in both battle games, Rome first: towns true to the time, many more field and river battles,
  lots of forest with paths through it for formed foot and horse, and more advantage to light troops.
- Six grounds, drawn by map.js from the seed. Random goes through a fixed list of twelve: river 3, forest 3, farmland 2,
  hamlets 2, one of each town.
- Balance, on paper. Formed foot move at .35 of their pace among trees (it was about half) and stay disordered; on a path they
  keep full pace but only three files wide. Velites and javelin men keep .95 of their pace in trees. Throwing from trees
  at a formed unit on a path is worth 1.35, on top of the cover trees already gave. A unit of light troops is still 14 men with .65
  of a warrior's strength hand to hand, so it can bleed a column but never stop one that turns on it or gets through.
- The advantage is the same for both sides, so both are given the troops to use it. In a forest skirmish Rome swaps a
  maniple of principes for two of velites, and the Gauls swap a warband and the king's gaesatae for three javelin bands.
  Elsewhere the Gauls gain 12 javelin men, paid for by eight fewer Lingones (12 at .65 is about eight warriors).
- The deep river has a bridge and two to four fords. Crossing costs either side its ranks for a moment, and both start the
  same distance from the water, so whoever waits for the other has the better of it; the bridge and ford score 2 each
  so that waiting has a price.
- Town walls stand for the town, not for a siege: they can be climbed, at a fifth of the pace and seven seconds out of
  order. Gates are always open. Siege rules would come with engines.
- Checked with one run of five AI battles, one each on river, forest, farmland, Gallic town and colony: no errors, Rome won two and the
  Gauls three, four to eight minutes each. The Lingones were cut after that run, on paper.

## December 2026: torches, reserves and places that help (both battle games)
- Matthew asked for torches without remaking the sprites, one or two per unit, tucked in so nobody can tell who holds
  them. Each follows one man in from the end of the line and passes on when he falls. The light is a small picture of
  glows, an eighth of the screen's size, handed to the lens shader, which lifts the Grim look where it falls. Looks only:
  no rule reads it. With reduced motion the flames hold still.
- Reserves, on paper. A skirmish army of about 130 loses 10 to 20 men a minute at the height of the fighting. Holding
  about half the places (3 points) brings 11 a minute, so the reserve slows the bleeding but does not stop it; the 20
  second wait between drafts, the need to pull back first and routs still decide the battle. The cap (one and a half
  times the start) stops a side sitting on a pile. Both sides follow the same rule, so holding more ground is the edge.
- Places without walls do not feed the reserve, except the camp, and a place whose houses are all rubble stops doing so.
- The helping places are worth 1 point each, so the villages and crossings stay the main prize. The camp favours whoever
  moves first, the spring whoever rotates tired units, the lookout whoever has to go into the woods.
- Trees keep 95 paces off both ridges, so horse and guns are never planted in a wood at the start.
- 1815 took the Roman game's rules by a three-way merge from their common start; map.js is now the same generator in both,
  with its own towns, farms and names (THEME and KINDS at the top). scenery.js is identical in both.
- Checked with one run of five AI skirmishes in each game: no errors. The Gauls won 1 and Rome 4; the French won 4 and the
  British 1 (the British side of that test does not use its crest as a player would). Reserves were spent and refilled, never
  sat full for long, and no battle ran to nightfall.

## December 2026: round 1 units in A Not So Fragile Antiquity
- The cavalry and gun rules came with the engine from Over the Top: 1815 and are used as they are: charges, riding round
  woods and houses, single file in streets, routing and rallying, crews, finding the range, engines overrun and manned again
  by a draft. The drill of a crew moved into crews.js, the same file in both games. A seeded 1815 battle came out the same to the
  last figure before and after that move.
- Changed for 225 BC. (1) Horse rode without stirrups and carried light spears, so a charge on the front of ready foot is about
  even (1.1 against 1) instead of 1815's 2.4 against .6; flanks, light troops, engines and running men are still fatal. (2) Gauls do not
  form an orbis against horse; they stand, and only their spearmen are safe. Roman units led by the computer form one only when
  horse charge straight at them. (3) No roundshot: a bolt is aimed at one man, passes through mail and may kill a second. It
  does no harm to buildings.
- Balance, on paper: men x melee / armour, horse counted one and a half times for speed. Skirmish: triarii 14 (27), equites 12
  (23), scorpio about 10 kills in a battle (10), 60 in all; soldurii 14 (25), spearmen 22 (20), noble horse 8 (18), 63 in all. Grand:
  Rome 209, Gauls 199. Forest: triarii and a fourth company of velites (39) against soldurii and 16 spearmen (39).
- The triarii are half the size of the other maniples, as they were. They are the last choice for relieving, so E brings up the
  principes first.
- The soldurii ring one chief, Aneroestes. The bands of gaesatae that carried a king's name before are now plain gaesatae.
- One run of five AI battles: Rome won three (farmland, hamlets, a grand battle on farmland), the Gauls two (river, forest), five
  to ten minutes each, no errors. Nothing was tuned afterwards.
- Squadrons ride 30 apart, so two that charged each other with their files staggered never came within the 14 that counted as
  contact. Horse against horse now meet at 22, in both games. This is the only change to how 1815 plays.

## Frontier Strike: the Decay look, stages 0 and 1 (Dec 2026, live on main since Matthew's go on stage 1)
Plan: docs/fps/PLAN-DECAY.md. A 1997 console look as an alternate way of drawing the same game (feel inspired by Beta Decay; nothing of its art or designs used).
- **The look is presentation only.** It lives in fps/src/render/decay.js and fps/rules/looks/decay.json; main.js has one-line hooks. Nothing in fps/src/sim, fps/src/ai or the shared rules changes.
- **Chosen at page load, switching reloads.** Decay rewrites three.js's shared shader pieces (corner snapping, texture warp), which must happen before anything compiles, so the menu's Look switch reloads the page. ?look= overrides the saved choice. fps/decay.html is a redirect to ?look=decay rather than a second copy of the page, so it can never fall out of step with index.html.
- **Drawn into a picture 240 pixels tall**, not 180: a standing soldier at 40 m is about 7 low resolution pixels tall at 240 and 5 at 180. The renderer's "draw to the screen" is pointed at the small picture, so the scope, the drone camera and the gun get the look without changes of their own.
- **Snapping only in perspective views** (a projection matrix test inside the shader), so shadows and full-screen passes are untouched. Sprites never reach the snapping step, so they keep normal texturing (they lost their texture before that fix).
- **Fog never shorter than the weather's.** Each map's Decay fog starts at 30 m (first tried at 16 to 18 m, which washed out a soldier at 40 m by day); where the weather's own fog is shorter (sandstorm, fog, rain), it wins.
- **Grade without a dark lift.** A gamma lift kept night scenes readable but greyed the Legion's near black kit against sand (colony by day: contrast ratio 1.45); with no lift and only a light purple tint in the shadows it is 1.67. Night is no darker than the standard look's.
- **The 40 m spotting rule** (tools/fps-decay-contrast.py): an enemy 40 m away on open ground, drawn with and without him at a frozen clock; the contrast ratio between his pixels and what is behind them. Decay must reach 1.25 and 90% of the standard look's ratio in the same spot.

| Map | Day: standard | Day: Decay | Night: standard | Night: Decay |
|---|---|---|---|---|
| Colony | 1.59 | 1.67 | 1.51 | 1.82 |
| Refinery (built up, diagonal line) | 1.50 | 1.37 | 1.55 | 1.97 |
| Outpost | 1.35 | 1.94 | 1.53 | 2.01 |
| Broken Ridge | 1.12 | 1.29 | 1.43 | 1.69 |
| Range | 1.40 | 2.52 | 1.47 | 1.74 |

  All pass. The Refinery by day is the closest (91% of standard): the soldier models of stage 2 should lift it.
- **Baseline** (this cloud machine draws in software, so frame times here only compare the two looks; the laptop frame rate needs Matthew's in-game counter). Fixed view, 20 soldiers in sight, 1280 x 720:

| | Draw calls | Triangles | Main thread per frame (median, 90th) | Pixels shaded for the world |
|---|---|---|---|---|
| Colony, standard | 293 | 543,000 | 2.2 ms, 5.9 ms | 921,600 |
| Colony, Decay | 338 | 547,000 | 2.0 ms, 5.4 ms | 102,240 (426 x 240) |
| Halvard, standard | 312 | 1,861,000 | 3.3 ms, 6.6 ms | 921,600 |
| Halvard, Decay | 352 | 1,859,000 | 2.0 ms, 4.6 ms | 102,240 |

  Decay draws nine times fewer pixels; it adds four full-screen passes (bloom and the final picture) and the lamps it switches on. Triangles hardly change: the short draw distance hides far scenery but the map is built as a few large merged meshes, so they are still sent (stage 5 can cut them by chunk).

## Frontier Strike: the Decay look goes live, with film grain (Dec 2026)
Matthew's answer to stage 1: put it live as a look in Settings, keep pushing it towards the style, and more film grain.
- **Live on main, Standard the default.** Look (Standard or Decay) is on the main menu and in Settings; both reload the page through one switchLook function. ?look= and decay.html still work.
- **Day stays dusk.** In the Decay look, the day condition is a neon dusk (dim sun and fill light, dark skies, lamps and windows lit), not a daylight scene: the style is dark and neon-lit, and night, dusk and weather keep their own colours. Spotting at 40 m by day still passes on every map (table below), so it costs nothing in play.
- **Film grain** in the final pass, before the palette and dither so it reads as part of the 1997 picture: two hashes per clump of low resolution pixels (a soft, film-like spread), a little colour variation, strongest in the mid tones, a new pattern 24 times a second (holds still under reduced motion). Settings in decay.json grain (strength 0.11, size 1, colour 0.35, fps 24).
- **Fixes from the stage 1 report**: point letters ignore the fog (as a HUD marker would); additive lamp halos drawn at glow.haloOpacity 0.55 (a lamp beside the camera filled a corner of the screen); per-map, per-condition overrides in decay.json (themes.<map>.conditions) give Halvard Valley more light by day and Outpost at night a dark teal in place of purple.
- **40 m spotting with grain** (same tool and pass marks; the Refinery uses its narrow search, NARROW=1, as its streets are enclosed):

| Map | Day: standard | Day: Decay | Night: standard | Night: Decay |
|---|---|---|---|---|
| Colony | 1.61 | 1.87 | 1.51 | 1.76 |
| Refinery | 1.49 | 1.49 | 1.55 | 1.85 |
| Outpost | 1.37 | 1.69 | 1.53 | 1.71 |
| Broken Ridge | 1.12 | 1.32 | 1.43 | 1.66 |
| Range | 1.41 | 2.36 | 1.47 | 1.65 |

  All pass. The grain lowers the peaks a little (Range by day 2.52 to 2.36) but every map stays above standard or level with it. Halvard Valley is not in the tool yet.

## Frontier Strike: the Decay look's own art (Dec 2026)

Matthew: "needs more texture work to bring it in line. Right now it's just a darker filter to the base game and some film grain chucked on." So Decay now has art of its own, all in `fps/src/render/decayArt.js` (loaded only when Decay is chosen) and the `art` section of `fps/rules/looks/decay.json`.

- **Two small hooks in shared render code, inert in the standard look.** `textures.js` takes an optional painter (`setPainter`): Decay repaints every named texture at build time, so the world code builds the same shapes with Decay art and never forks. `weathering.js` can be switched off (`setWeatherEnabled`): its smooth modern noise is the wrong era, and Decay bakes its own wear. `world.js` marks its sky, stars, mountains, floor and plain in `userData` so Decay can find them. Nothing in the sim, the AI or the rules changes.
- **A limited-palette pixel painter.** Each texture is painted from a few colour ramps (dark steps lean cool, light steps warm, as hand-made palettes of the era did) and shading steps along a pixel's own ramp, so a texture never gains colours it did not start with. Textures are mostly 64 by 64 (32 texels a metre on a 2 m wall), small props 32.
- **Variants per building, not per material.** Panels and hall walls are painted three times side by side; each face's texture coordinates are moved to the variant picked by the building's tile, once per geometry. No extra materials or draw calls.
- **Light baked per corner, on copies of the materials.** Each world mesh gets a `decayBake` corner attribute (spill colour and shade), read by a copy of its material, so nothing outside the world (effects, soldiers) can draw with a patched material that lacks the attribute. Spill adds light (it shows at night, as neon should); shade multiplies. Shared geometry is skipped so a corner's light is never baked for two places at once.
- **Dressing placed from the map grid**, on the walls of tall buildings (prefab, hall, hab, bunker) that face open tiles, chosen by hash so a map always looks the same: flush signs (one sign sheet, one draw call), strip lights per colour, overhead cables (never below 3.4 m), air conditioners above head height, pipes, posters, rooftop billboards, and puddles near lights. Merged per material (about ten draw calls). None of it is cover.
- **Painted sky on a ball round the camera** (512 by 256, unsmoothed), drawn first without depth so the world covers it. Below the horizon it is the fog colour, so the ground meets it without a seam.
- **Two spotting-rule lessons, both now in the settings.** A dark skyline painted on the horizon sits exactly behind a distant soldier, so the skylines stay within 10 to 20% of the fog colour and low (under about 10 degrees), and a brighter haze band runs along the horizon (`horizonLift`). And a dark fog colour sinks a dark soldier: Broken Ridge and Refinery get lighter haze by day, and Refinery more daylight. Halvard Valley is in the check now.
- **Rocks and plain materials get textures** (a cracked rock texture on what was flat-shaded, a faint grit on anything else untextured), as nearly nothing was untextured in that era.

40 m spotting check after this pass (contrast ratio; pass mark 1.25 and at least 90% of the standard look in the same spot; Refinery with the narrow search):

| Map | Day: standard | Day: Decay | Night: standard | Night: Decay |
|---|---|---|---|---|
| Colony | 1.62 | 1.58 | 1.51 | 1.74 |
| Refinery | 1.49 | 1.36 | 1.55 | 2.05 |
| Outpost | 1.36 | 2.07 | 1.53 | 1.69 |
| Broken Ridge | 1.12 | 1.44 | 1.43 | 1.67 |
| Range | 1.41 | 1.93 | 1.47 | 1.73 |
| Halvard Valley | 1.50 | 2.16 | 1.50 | 1.79 |

Cost, with 20 soldiers in view at 1280 by 720 (software drawing, so only for comparing): Colony 292 draw calls and 639,000 triangles standard against 344 and 616,000 Decay; Halvard Valley 329 and 1.96 million against 322 and 1.92 million. Loading Halvard Valley in Decay adds about 1.8 s here (baking about two million corners once); Colony loads no slower.

## Frontier Strike: frame time never below zero (Dec 2026)
- The main loop starts a match with `last = performance.now()` after the map is built. When that build is a long task (Halvard Valley in Decay bakes about two million corners, about 3.7 s here; the standard build about 1.9 s), the next animation frame's timestamp can be earlier, so `now - last` was negative. That one step grew the landing dip by seconds' worth (the camera started up to 3.3 m underground, easing up at the dip's fixed rate, so it showed for several seconds) and drained the simulation's time budget, stalling ticks. `frame()` now clamps the step to 0 to 100 ms. Found from the Decay art pass's own Halvard screenshots. A browser test runs a live (unfrozen) Halvard Decay match and checks eye height, the floor and that the gun was drawn; it fails without the clamp (eye height -2.4 m).

## Frontier Strike, Decay look: bolder textures (Dec 2026)
- **Paint fine, then merge into 2 by 2 chunks** (art.chunk, art.floorChunk): each block takes its most common colour, the darker one on a tie. Single-pixel speckle, 1-pixel rivets and fine dither drop out; anything 2 or more pixels wide stays. Big walls land at about 16 texels a metre, so each texel is a few screen pixels at 10 to 40 m. The main wall textures were redrawn with 2 to 4 pixel lines so their structure survives the merge.
- **Per-texture contrast stretch** (art.textureContrast 1.35, art.floorContrast 1.4) around each texture's own average, keeping colour: shapes survive dusk light and fog.
- **Screen**: palette dither 1 to 0.5 steps, grain 0.085 to 0.06; baked foot shade 0.5 to 0.32, top 1.15 to 1.3, lamp strength 0.55 to 0.9 and reach 8 to 10 m, spill 1 to 1.5.
- **Refinery by day**: the busier textures pulled the 40 m spotting ratio to 1.27 (85 percent of Standard); its day haze was lifted (#8a5a68 to #a46c7c), giving 1.53 against Standard's 1.48.
- 40 m spotting check after this pass (Standard, Decay): Colony day 1.61, 1.84; night 1.52, 1.78. Refinery (narrow) day 1.48, 1.53; night 1.55, 2.09. Outpost day 1.35, 1.61; night 1.53, 1.75. Broken Ridge day 1.12, 1.36; night 1.43, 1.78. Range day 1.39, 1.97; night 1.47, 1.82. Halvard Valley day 1.48, 2.63; night 1.50, 1.86. All pass. Shots: docs/shots/decay/bold/.

## Frontier Strike, Decay look: low-poly soldiers and guns (stage 2, Dec 2026)
- **Soldiers made, not thinned at runtime**: tools/fps-decay-soldiers.mjs rebuilds each Sprite Forge cube soldier on a coarser grid (3 voxels to a cell, the head at 2 so visors and helmets keep their shape), fills the inside and merges the outside faces into rectangles. Skeleton, animations, anchors, team colours, voxel size and stretch are copied unchanged (the quads stay in the source's voxel units), so heights, hit zones and every animation match. 590 to 940 triangles (heavy 936); the 2-voxel grid gave 1,000 to 1,600, and folding near shades together barely helped. Files in fps/assets/models/decay/ (about 0.9 MB, one version each, loaded only in Decay from decay.json soldiers.models).
- **Faction marks never lost**: team-colour voxels win their coarse cell whenever present; a mark whose cell ended up boxed in (the Legion sniper's and Pacific sniper's armbands, the Directorate rifleman's marking) paints its visible neighbours instead.
- **Marks glow** (soldiers.markGlow 1.6): corners in the team colours light themselves by their own colour, so the bloom carries armbands and markings through dusk and fog. White is left out: it also paints the medics' helmets, which blew out.
- **Dark kit lifted a little** (gamma 0.85 in the tool). Gamma 0.7 read better at dusk but brought soldiers too close to bright backgrounds: Outpost by day fell to 1.22 and Refinery by day to 88 percent of Standard on the spotting check.
- **Guns**: setGunDetail('low') (decay.json guns.detail) builds plain boxes, six-sided barrels, rings and scopes, and unbevelled profiles: about 1,300 to 1,900 triangles with the arms, against 3,300 to 3,600.
- **Muzzle flash lights the fog** (decay.json muzzleFog): your own shot leans the fog and background colour warm for 90 ms, set at the start of the frame and restored at its end, so weather that changes the fog is never overwritten.
- Cost with 19 bots in view (software rendering, for comparison only): Colony 325 draw calls and 224,000 triangles in Decay against 293 and 639,000 in Standard; Halvard Valley 270 and 1.46 million against 278 and 1.83 million. Soldiers alone 14,500 triangles against 210,000.
- 40 m spotting check with these soldiers (Standard, Decay): Colony day 1.61, 1.91; night 1.52, 1.80. Refinery (narrow) day 1.50, 1.64; night 1.55, 2.06. Outpost day 1.34, 1.70; night 1.53, 1.69. Broken Ridge day 1.12, 1.68; night 1.43, 1.75. Range day 1.42, 2.24; night 1.47, 1.75. Halvard Valley day 1.46, 1.34; night 1.50, 1.93. All pass; Halvard by day is the closest (92 percent). Shots: docs/shots/decay/stage2/.


## Battle games: Fire at and Attack orders, and readable unit tabs (Dec 2026)
- **Why:** the small tabs had shrunk morale to a 2px line and dropped men and stamina, so in the Roman game nothing told the player when to relieve the line. Every tab, card and readout now draws the same bars from the same helper, in both games.
- **Fire at never closes, Attack always does** (skirmishers excepted: they follow and keep shooting). Clicking an enemy without a button works as before, so nothing learnt is lost.
- **Balance on paper:** no unit gains strength, range or speed. In Rome, Attack walks and breaks into a run at 150 px, so it costs less stamina than Charge from far off, and takes longer under missiles in return. In 1815 it gives about two volleys (16 seconds) before the bayonet, or none if the enemy is under 45 morale. The computer's armies use their own orders as before, so no simulated games were needed.
- Pila thrown on an order may go at light troops or horse, which a line would not waste them on by itself.
- **Shield colours by line (red, ivory, black):** Matthew could see very little difference between the Roman foot. No ancient writer gives the manipular lines their own colours, so this is our choice for the sake of reading the field; the kit (heart-guard, mail, plumes, spears) stays as Polybius has it. Fighting strengths are unchanged. New shields were added to the Forge library rather than changing the old ones, which the centurion and Atlas's own units use.

## Frontier Strike, Decay look: scopes (Dec 2026)
- **What was wrong**: the scope (OpticView.renderScoped) finishes its picture by drawing to "the screen", which Decay redirects to its small 240 pixel picture, while it sized and placed the eyepiece by the full drawing buffer. The eyepiece landed almost entirely outside the small picture, leaving only the blurred surroundings. The standard look was not affected (its scopes draw straight to the screen).
- **Fix**: renderScoped takes an optional target for its finished picture (the standard look passes none, so it is unchanged). Decay passes a full-size target of its own and grades it in present() with the same palette and grain, on a finer grid (540 rows), with dither at 0.35 and grain at 0.4 of the world's and exposure 1.15 (decay.json scope).
- **Fog while scoped** is pushed back by scope.fogScale but never past the standard look's fog for the same map and weather (the theme keeps it as standardFog), so Decay's scope sees no further than the standard look's; the camera's draw distance follows and both are put back after the frame.
- A browser test counts the pixels a soldier at 60 m changes through the marksman scope (more than 60 in both looks; before the fix Decay changed none).

## Frontier Strike: Decay soldiers at night (Dec 2026)
- At night only (the condition's dark flag), Decay soldiers add a rim of their team colour on faces turned side on to the camera (worked out per corner, which suits the boxy models) and a small self-light on their own colours (decay.json soldiers.night: rim 0.3, rimPower 2, self 0.08). It is ordinary material glow with the normal depth test, so walls hide a soldier completely; dead soldiers switch it off.
- First tried at rim 0.45 and self 0.12: soldiers became more visible than in the standard look, so it was turned down until Decay bodies were no brighter than Standard ones.
- The spotting check now also measures a soldier against the typical background round him (the median of an area three times his size, vsSurround) and the share of his body that differs from it by a clear step (distinct), at any distance (DIST). At night, 20 and 40 m, every map: Decay body brightness 0.097 to 0.138 against Standard's 0.104 to 0.158; vsSurround 1.46 to 3.06 in Decay against 1.40 to 1.88 in Standard (the Decay background is darker by design, so the same body reads more clearly).

## Frontier Strike: Lantern Row and maps that allow only some weather (Dec 2026)
- Lantern Row (tools/fps-make-maps.py, LANTERN_TOP): drawn as the top half of the western half, mirrored north to south as on the colony, then turned round for the east. Tower blocks ('F') at the edges, one-storey blocks with walkable roofs joined by railed skywalks at 3.2 m (a new skywalk helper), outside ramps and ladders up, a two-storey stairwell block over A, stalls of crates and kiosks of containers, and kiosks blocking the spawn to spawn street. The every-map tests (fair halves, each spawn reaches every point, bot matches finish) cover it.
- A map may list the weather it allows (map.conditions). createMatch turns any other choice into one of them (random picks among them, a set choice takes the first); maps without a list are unchanged, and the extra random pick happens only on such a map, so older seeds replay as before. The menu's preview follows the same rule.
- rainNight (a dark, rainy night) is a condition but not in conditions.order, so it is never chosen at random for the other maps.
- Decay: the dressing amounts can be overridden per map (art.dress.maps); Lantern Row is dressed at about twice the density with a taller city skyline (art.sky.lantern) and its own fog and colours (themes.lantern). The other maps' Decay themes are as set in the earlier art passes.

## Frontier Strike, Decay: fixes after Lantern Row (Dec 2026)
- **Night light fades close up** (decay.json soldiers.night nearFull, farFull, nearMin): full from 14 m out, down to a quarter at 3 m and closer. Close soldiers are big enough to see, and full rim plus a torch lift washed them out. **Torch lift ceiling** (liftMax 2.5) for Decay's flat-coloured soldiers only; Standard's lift is unchanged.
- **Puddles** are unlit, so their tint must stay low in a night scene: base 0.04 plus 0.32 of the light's colour at opacity 0.4 (Lantern Row 0.24 and 0.32).
- **Weather picker** shows only a map's allowed conditions (random among them if more than one); the saved choice is kept for other maps. Matches the sim rule that already forced a map's own weather.
- **Per-map neon** (dress.maps.<map>.neon) gives each map its own sign, strip and billboard colours: the restyle of the existing maps' Decay themes the brief asked for, on top of the per-map skies, skylines and fog from earlier passes.
- **Lantern Row haze darkened** (#2a1838 to #1c0f26): in rainy night the 40 m check read 1.14 to 1.17 by brightness (the soldier differed from the fog mostly in colour); now 1.42 and 1.56 against Standard's 1.2 to 1.6 there. Rain makes single readings noisy, so take two or three.

## Frontier Strike, Decay stage 4: HUD and menus (Dec 2026)
- **A stylesheet, not new markup**: fps/decay.css restyles the existing HUD and menus under html[data-look="decay"], loaded by main.js only in Decay, so no information can go missing and Standard is untouched. Colours go through the same CSS variables (team colours unchanged, they carry gameplay meaning).
- **Decay Pixel** is our own font: 103 glyphs drawn on a 5 by 9 grid in tools/fps-decay-font.py, built with fontTools as a 2 KB woff2 in fps/assets/fonts/. Original work, so it sits outside the bundled-font credits that tools/copy-fonts.mjs generates. Big numbers use sizes where a font pixel is a whole number of screen pixels (20, 30 and 40 px); small text is 13 to 15 px and slightly soft, which reads as part of the look.
- The wider pixel letters needed the advice line wrapped to the middle of the screen and a smaller Full screen button.


## Over the Top: 1815, Hold until dawn and Napoleon's necromancy (Dec 2026)
Matthew asked for undead with mechanics of their own, set as settings or whole modes, and for a scenario with uneven
sides: a day battle that turns into the dead rising at night. Numbers are in the DEAD and DAWN tables in game.js.
- Worth of a dead man, on paper: accuracy 0.45 and 1.5 times as easy to kill by musket, so about 0.3 of a living man
  in a firefight (0.45 x 1/1.5); in melee 0.8 of the blows and 1.5 times as easy to kill, 1.4 again against torches,
  so about 0.38. He never routs, where a living regiment breaks at about a third down, which buys back some of that.
- The night's numbers: 2.2 dead for each British foot soldier standing at dusk (0.8 on easy, 1.25 on hard), in five
  waves (the fallen first, then 15, 20, 25 and 40 per cent, the last with the dead Guard). At about a third each that
  is roughly three quarters of your strength, spread out, so the danger is wear over nine minutes, not one blow.
- The eagle-bearer: the dead are held together by a living officer. He is the counterplay that rewards aimed fire
  (light troops pick him out three times in ten, the line one in twenty). His regiment falls within 0.4 to 1.8 seconds.
- Fire: a brazier burns a man in its light 18 times in a hundred a second, so one crossing it loses about half its men,
  but it holds only about 30 men's worth of fuel, and there are four. Placed well they hold a flank; they do not win the
  night alone. Lamps of held places and camp fires burn more weakly (10), burning buildings harder (25).
- Roundshot: dry bones scatter, so a ball's path is 15 per cent wider and it stops after 9 men instead of 7. A first
  try at 1.35 and 12 made the guns kill most of the dead (about 40 per cent) before they reached the line; cut back.
- Fight the undead under necromancy starts with the same army as the living French, which would fold in minutes at a
  third of the strength. The dead rise again every 45 seconds, as many as have fallen, up to 2.3 more men per British
  foot soldier, about three times the living army in all, so the fight weighs about the same as against the living.
- "As the living" in the settings keeps the old undead mode, rules unchanged, for anyone who wants it.
- The dead march on the nearest living enemy (a little keener on garrisons) and charge from 120 paces. No refits, no
  squares, no breaking off. Simple on purpose: they are a tide, and the player's craft is in where to stand.
- The night is moonlit rather than black: fire must matter, but the dead must stay visible enough to fight.
- Antiquity: nothing here applies until it has undead sheets of its own. The DEAD table, braziers and night work for
  any side, so an army of dead Gauls or Romans would need only sheets, a swap table and the scenario's names.
- The British undead sheets now being made will let this run the other way round (the British dead rising) later;
  UNDEAD.side and the swap table are where that would go.
## Frontier Strike, Decay stage 5: performance and phone (Dec 2026)
- **Measured in software with every frame finished** (readPixels after each draw): absolute times mean nothing here, the ratios do. Decay is four to six times quicker than Standard on Colony, Lantern Row and Halvard Valley, laptop and emulated phone; numbers in docs/fps/PLAN-DECAY.md.
- **Decay light for weak devices** (decay.json weak): graphics Low, or a coarse pointer with navigator.deviceMemory of 4 GB or less, or ?weak. Fog at 0.8 of its distance (and the draw distance with it), bloom off, dressing halved. Chosen at page load, like the look itself. It measures about the same as full Decay in software; kept because a weak graphics chip pays more for extra passes and glowing signs.
- **Phone layout**: the Decay skin keeps the touch controls see-through (its solid keys had covered the feed and score) and shrinks pixel text below 520 px tall. The phone layout itself stays as Standard's until the phone pass.

## Frontier Strike, Decay stage 6: tests and ship (Dec 2026)
- **Same game in both looks, tested**: the browser test plays a bot match on Lantern Row from one seed inside each look's page (after the look has set itself up, with that page's rules objects) and replays the Standard command log in Decay; the tick, weather, tickets, kills and every soldier's position, health and life match.
- **Final screenshots** of all seven maps (three views each, five spots on Lantern Row) and the HUD and menus on laptop and phone in docs/shots/decay/final/ (Decay frames, 960 px JPEG).
- The leftover decay-stage3 branch on GitHub could not be deleted from here (pushes that delete and the GitHub API are both refused through this session's connection); it is fully merged into main. The decay branch is kept level with main.


## Battle games: sound by distance, marching and volleys (Dec 2026)
- **Hearing:** sounds fade to nothing well off screen, but anything within 130 px of the selected unit is always heard. Horns, drums, guns and cheering carry faintly everywhere, because they are signals or very loud.
- **Marching** is cut into single footfalls, so the beat follows a unit's real speed on the ground it is crossing instead of the recording's 130 steps a minute. A line in the open steps at about 103, a column about 125.
- **Volleys** use one recorded musket, varied each time and started as each man fires. At most eight start in any 0.12 seconds, so a volley rolls instead of turning into noise.
- **Hidden enemies make no marching sound,** or the player could hear an ambush coming that his men cannot see. The dead do not grunt.

## Battle games: height, girth and skin shades (Dec 2026)
Matthew found the armies too uniform: every man the same height, build and complexion. Choices:
- Size is drawn, not simulated: each man's sprite is stretched in height and width round his army's mean. Hit
  zones, spacing and collision are unchanged, so balance is untouched. A spread of 3.5 per cent in height matches the
  real spread in a regiment (about 6 cm in 170) without making any man look like a giant at game scale.
- Shades come from a skin overlay rather than new sheets: the sheets already cost about 690 MB decoded in 1815, and a
  second shade of every sheet would add as much again. The overlay atlases hold only the skin pixels, a few MB a shade.
- Historical shares, as round estimates rather than measured figures: Black soldiers served in British line regiments
  and bands (George Rose of the 73rd fought at Waterloo) and in French regiments, but in small numbers, so 2 in 100;
  olive complexions are commoner among the French (southerners, Italian and other foreign regiments). Romans and their
  Italian allies are given Mediterranean shades, and the Gauls fair and ruddy ones, with no darker shades for 225 BC.
- The Guard and grenadiers were chosen for height in 1815, and Greek and Roman writers agree the Gauls were taller,
  so those get a higher mean.

## Over the Top: 1815, morale recovery (Dec 2026)
Matthew's regiments were winning fights and then breaking just before the end, and took too long to be ready again
after a draft. Two causes: any regiment under a third of its men had morale capped at 20 (it routs at 28), win or
lose; and rest gave 1.4 a second with an officer after 5 seconds unhit, so 30 to 80 took about 40 seconds.
- The cap now applies only when losing (melee odds against it, or hit in the last 3 seconds out of melee), so the
  rule still breaks regiments that are being shot to pieces but not ones winning or resting.
- Rest doubled (2.8 and 1.2 a second, from 3 seconds unhit): 30 to 80 in about 18 seconds out of fire.
- Rally adds 5 a second for 8 seconds (40 on top of rest) at the price of standing still and silent, with a 30 second
  cooldown and no enemy within 150 paces, so it cannot be used to hold a line under fire, only to ready a unit
  pulled back.
- Cheer +20 for units involved in breaking an enemy in the last 8 seconds: success feeds on itself, as it did.
- A draft gives 3 a man (an 8-man draft gives 24): new men steady the ranks.
- Both sides use the same rules. The French AI does not use Rally; it refits behind its ridge as before, which the
  faster rest also speeds up.

## Over the Top: 1815, Rally in battle (Dec 2026)
Matthew wanted Rally to lift morale during the fight, not only when pulled back. In contact it is a rallying cry:
+15 at once and +12 over 6 seconds (27 in all), against 40 or more for a proper rally out of contact, so pulling a
unit back is still the better way to restore it. It can tip a wavering regiment (routs at 28) back over the line once
every 30 seconds, but cannot keep a regiment that is losing badly in the fight for long. It needs a living officer,
which makes officers (and skirmishers who shoot them) matter more. Only the player uses it; the French AI does not.

## A Not So Fragile Antiquity: Rally and scorpio batteries (Dec 2026)
- Rally is the 1815 design with the same numbers (MORALE table in game.js), so the two games feel alike. The other
  1815 morale changes (winners don't break, cheer, faster rest) were not brought over: Matthew asked for Rally only.
- Scorpio batteries: one engine looses a bolt about every 11 seconds, which strikes about two times in three
  counting bolts that go on into the man behind, so about 3 or 4 men a minute while it has a target. A second engine
  in the Battle size is worth roughly a small unit of light troops over a battle, so the Gauls get one more band of
  12 javelin men, who are also the natural answer to engines (they can reach the crews). In the Grand battle the two
  extra engines are matched by a third band of 14. In the forest the Gauls already field more light troops than the
  Romans have engines, so nothing changes there.

## Battle games: Rally in the fight made strong (Dec 2026)
Matthew: the whole point of Rally is to restore morale mid fight, including in a melee. The first version (+15 and
+12 over 6 s) was too weak to matter. Now +30 and at least 75, +3 a second for 8 s, and morale losses halved for those
8 s. A regiment about to break (28) is pulled back to 75 and kept there long enough for the fight to turn; the 30 s
cooldown and the living officer are what keep it from making units unbreakable. Both games.

## Dimfall: a finished copy, not the workshop (Dec 2026)
Since 29 Dec 2026 this page is the one Matthew plays, so it is the live version. New work is tried on claude.ai first.
Dimfall is built and tested on claude.ai, where a change can be tried in seconds, and finished versions are copied
here whole. So dimfall/ is not linted by this repo (its scripts share one set of globals by design, which the lint
rules cannot follow); it is checked by its own tests where it is made. The writing-style check still covers it. The
only file that belongs to this page alone for now is transfer.js, the save mover (and its own copy of three.js in vendor/).
