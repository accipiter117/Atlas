# Atlas districts design

2026-11-30 · Matthew Hawkes

Cities stop being a single tile that holds every building. You place districts on tiles around the city, each earns an adjacency bonus from where it sits, and each holds its own buildings. The rules follow Civ VI with the Gathering Storm expansion, and apply to every ruleset: the Extrasolar War gets its own themed set.

## 1. How districts work

Placing a district is a production item that commits a tile. Once built, the district earns its adjacency yield every turn and unlocks its buildings, which can only be built inside it. The city centre stays a district of its own, with the buildings that belong there (palace, monument, granary, water mill, walls).

**Placement**

- Within the city's borders and within 3 tiles of its centre; never on another district, a wonder, a strategic or luxury resource, mountains or water (except water districts such as the Harbour).
- Placing a district on woods, jungle, marsh or a bonus resource clears it for no yield.
- A district can't sit next to another city's centre. Each district type also has its own placement rules (section 2).
- **The cost is locked when placed**, as in Civ VI, so placing early and building later is a real tactic.

**How many**

- **Specialty districts:** 1 at population 1, 2 at 4, 3 at 7, and one more for every 3 population after that.
- **Exempt** from the limit: Aqueduct, Neighbourhood, Canal, Dam and Spaceport.
- Each specialty district type can be built once per city.
- The Government Plaza and Diplomatic Quarter are once per empire.

**Cost**

- Cost = base cost x (1 + 4 x the greater of: share of the tech tree known, share of the civics tree known), scaled by game speed. Districts get up to five times dearer over a game (Matthew chose 5x, set per ruleset, over Civ VI's ten times).
- Base costs: 54 for most districts, 36 for the Aqueduct, 30 for the Government Plaza and Diplomatic Quarter, 81 for the Dam and Canal. Unique districts cost half their base.
- A **40% discount** applies to a specialty district type you have built fewer of than your average (25% for the Government Plaza and Diplomatic Quarter). This rewards spreading out.

**Adjacency**

- Bonuses come in three sizes: major (+2), standard (+1) and minor (+0.5). Minor bonuses add up and are rounded down, so two adjacent districts give +1 and one gives nothing.
- **Every district next to a specialty district gives a minor bonus,** including the city centre and the Aqueduct.
- The Government Plaza gives a standard (+1) bonus to every specialty district next to it.
- A feature counts whoever owns its tile.

**Combat and damage**

- The Encampment, like the city centre, has its own defence and fires a ranged shot once walls are researched. It can't be placed next to the city centre.
- Enemy units can pillage other districts. A pillaged district gives no yields or building effects until repaired, which costs production.

**What Atlas leaves out for now.** Civ VI districts also generate Great Person points, but Atlas has no great people yet. The point values are stored in data (so they're ready when great people arrive) and do nothing today.

## 2. Every district

All 18 Civ VI districts go into the data now. The ones whose era Atlas hasn't reached yet (Neighbourhood onwards) wait, inactive, until a ruleset adds those eras. Values follow Civ VI with Gathering Storm. D4 confirms every number against the Civilopedia and records the source, so treat the building effects below as the headline rather than the final word.

### 2.1 Specialty districts available in Atlas's current eras

| District | Civ VI unlock | Placement | Adjacency (yield) | Buildings (headline effect) |
| --- | --- | --- | --- | --- |
| **Campus** | Writing | Any land | +1 per Mountain; +2 per Reef; +1 per 2 Jungle; +0.5 per district (science) | Library (+2 science), University (+4 science, +1 housing), later Research Lab |
| **Holy Site** | Astrology | Any land | +2 per natural wonder; +1 per Mountain; +1 per 2 Woods; +0.5 per district (faith) | Shrine (+2 faith, buy missionaries), Temple (+4 faith, buy apostles), then one worship building of your religion |
| **Encampment** | Bronze Working | Not next to the city centre | None; has its own defence and a ranged shot | Barracks or Stable (one or the other: +1 production, +1 housing, extra experience), Armoury, later Military Academy |
| **Commercial Hub** | Currency | Any land | +2 if next to a river; +2 if next to a Harbour; +0.5 per district (gold) | Market (+3 gold, +1 trade route), Bank (+5 gold), later Stock Exchange |
| **Harbour** | Celestial Navigation | Coast or lake tile next to land | +2 next to the city centre; +1 per coastal resource; +0.5 per district (gold) | Lighthouse (+1 food, +1 housing), Shipyard (production equal to the Harbour's adjacency, +1 production on unimproved coast), later Seaport (+2 gold) |
| **Theatre Square** | Drama and Poetry | Any land | +2 per wonder; +2 next to an Entertainment Complex or Water Park; +0.5 per district (culture) | Amphitheatre (+2 culture), later Art and Archaeological Museums, Broadcast Centre |
| **Entertainment Complex** | Games and Recreation | Any land | None | Arena (+1 amenity), later Zoo and Stadium (amenities to cities within 6 tiles) |
| **Industrial Zone** | Apprenticeship | Any land | +2 next to an Aqueduct, Dam or Canal; +1 per Quarry; +1 per strategic resource; +0.5 per Mine; +0.5 per Lumber mill; +0.5 per district (production) | Workshop (+3 production), later Factory and Power Plant (production to cities within 6 tiles) |
| **Government Plaza** | State Workforce | One per empire | Gives +1 to every adjacent specialty district | One building per tier, each tied to a style of rule (in Atlas: a policy slot or a strong bonus) |
| **Preserve** | Mysticism | Any land | None; raises appeal of nearby tiles | Grove, Sanctuary (yields to nearby unimproved woods and land, by appeal) |

### 2.2 Districts exempt from the limit

| District | Civ VI unlock | Placement | What it does |
| --- | --- | --- | --- |
| **Aqueduct** | Engineering | Next to the city centre and to a river, lake, oasis or Mountain | +2 housing with fresh water, or raises water housing to 6 without it; prevents some droughts and diseases; counts as a district for adjacency |
| **Dam** | Buttress | On the city's own river floodplain | +3 housing, flood protection (Atlas has no floods yet; stored for later) |
| **Canal** | Mass Production | Joins two bodies of water, or water to the city centre | Ships pass through |
| **Neighbourhood** | Urbanisation | Any land | +2 to +6 housing by appeal |
| **Spaceport** | Rocketry | Flat land | Hosts science victory projects |

### 2.3 Later specialty districts (stored, waiting for later eras)

| District | Civ VI unlock | What it does |
| --- | --- | --- |
| **Aerodrome** | Flight | Flat land; builds and bases aircraft (Hangar, Airport) |
| **Water Park** | Natural History | Coast; amenities like the Entertainment Complex (Ferris Wheel, Aquarium, Aquatics Centre) |
| **Diplomatic Quarter** | A Medieval-era civic (confirmed in D4) | One per empire; spies and diplomatic visibility (Consulate, Chancery) |

The Spaceport fits Atlas's current science victory: the three final projects (Great Observatory, Atlas of the World, Voyage Beyond) move into a district instead of the city centre. Until a Spaceport exists, base-ancient lets them be built in a Campus.

## 3. Where today's 38 buildings go

Every base-ancient building gets a home: most move into the district they belong to in Civ VI, a few become districts themselves, and Atlas-only buildings without a Civ VI home are placed where they fit best. Each building gets a `district` field, and the city's build list shows only what its districts can hold.

| Goes to | Buildings |
| --- | --- |
| City centre | Palace, Monument, Granary, Water mill, Walls, Castle (walls tier 2), Courthouse, Herbalist |
| Campus | Library, University, Observatory (Atlas-only, extra science from Mountains), Scriptorium, Examination hall (Han unique, replaces University) |
| Holy Site | Shrine, Temple, Mortuary temple (Egypt's unique, replaces Temple) |
| Encampment | Barracks, Stable (one or the other), Forge (becomes the Armoury), Watchtower |
| Commercial Hub | Market, Bank, Mint, Caravanserai, Guildhall |
| Harbour | Lighthouse, Shipyard (new, replaces today's Harbour building) |
| Theatre Square | Amphitheatre |
| Entertainment Complex | Arena |
| Industrial Zone | Workshop, Sawmill |
| **Become districts** | Aqueduct (building becomes the Aqueduct district); Harbour (building becomes the Harbour district); Bath (Rome's unique Aqueduct); Acropolis (Greece's unique Theatre Square); Cothon (Carthage's unique Harbour); Oppidum (Gaul's unique Industrial Zone) |
| **Becomes an improvement** | Pairidaeza (Persia), built by builders on a tile, as in Civ VI |
| Kept as a unique building | Roundhouse (Britons, City centre, replaces Granary) |

The theatre rosters (Ancient Mediterranean, Medieval Europe, East Asia) and the Witcher follow the same rule when D4 adds their content. Their unique buildings move into the matching district, and the ones Civ VI made into districts become unique districts (section 5).

**Old saves.** A save from before districts loads with all its buildings kept in the city centre as "legacy" buildings that work as before, so no game in progress loses anything. New buildings in those cities need districts as normal. The save migration and a fixture test cover this.

## 4. Housing, appeal and the sea

Housing puts a soft ceiling on growth, so where you found a city and which districts you add both matter. Coastal cities get real things to build at sea.

### 4.1 Housing (Civ VI values)

| Source | Housing |
| --- | --- |
| City centre next to fresh water (river, lake, oasis) | 5 |
| City centre on the coast without fresh water | 3 |
| City centre with neither | 2 |
| Aqueduct | +2 with fresh water; otherwise raises water housing to 6 |
| Granary | +2 |
| Palace | +1 |
| Barracks or Stable, University, Lighthouse | +1 each |
| Farm, pasture, plantation, camp, fishing boats, fishery within 3 tiles | +0.5 each |
| Bath (Rome) | +2 on top of the Aqueduct's effect |
| Neighbourhood (later) | +2 to +6 by appeal |
| Dam (later) | +3 |

**Growth against housing** (housing minus population):

- +2 or more: full growth.
- +1: half growth.
- 0 to -4: a quarter.
- -5 or below: none.

Cities never shrink from low housing. The city screen shows housing next to food, and the advice line warns when a city is two below its cap.

### 4.2 Appeal (simplified)

The Neighbourhood, Preserve and some later improvements depend on appeal, so Atlas gains a simple version of Civ VI's.

- **Raises appeal:** +2 for a natural wonder; +1 each for a Mountain, coast, woods, a wonder, a Holy Site, Theatre Square or Preserve.
- **Lowers appeal:** -1 each for marsh, floodplain, jungle, a mine, a quarry, an Industrial Zone or an Encampment.
- **Bands:** breathtaking at 4 or more, charming at 2 to 3, average at -1 to 1, uninviting at -2 to -3, disgusting below that.

Appeal shows as a map lens.

### 4.3 Sea improvements for coastal cities

Atlas already has fishing boats, but only on sea resources and only with Sailing, and the builder does the work from the shore. If Carthage has no sea resources nearby, or the button only appears in one spot, the option is easy to miss. So this phase adds more to build at sea and makes the existing option clearer.

| Improvement | Requires | Where | Yields |
| --- | --- | --- | --- |
| **Fishing boats** | Sailing | Sea resource (fish, crabs, whales, pearls...) | +1 food, +0.5 housing (plus the resource's own yield) |
| **Fishery** (new; available to everyone, unlike Civ VI's governor-only version) | Sailing | Coast or lake tile next to land and next to at least one sea resource | +1 food, +0.5 housing, +1 food per adjacent sea resource |
| **Seastead** (later, stored) | Seasteads (Future era) | Coast or ocean | +2 food, +2 housing, +1 production per adjacent fishing boats |

Coastal cities also get the Harbour district: the Lighthouse adds food and housing, and the Shipyard turns the Harbour's adjacency into production and adds +1 production on every unimproved coast tile. That's what makes a coastal empire work in Civ VI.

**Builder fixes for water**

- A builder next to water shows every water tile it can improve, with ghost previews on the map.
- The builder can embark onto a coast tile once Sailing is known (as in Civ VI), so it can reach water tiles away from the shore.
- The yield overlay (Y) shows what each coast tile would give if improved.

**Carthage's Cothon** (unique Harbour, section 5) makes all of this cheaper and faster for Carthage.

## 5. Wonders on tiles and unique districts

Wonders join districts on the map. Each takes a tile with its own placement rule, so a city's layout has to plan for them. Civs get a unique district wherever Civ VI has one for them and history fits.

### 5.1 Wonders

- A wonder occupies one tile for good. The tile gives no yields, but the wonder raises appeal and gives a Theatre Square next to it +2 culture.
- Placing a wonder works like placing a district: choose a valid tile, and the cost is locked.
- If a rival finishes the wonder first, production converts to gold as now, and the tile is freed.

| Atlas wonder | Placement (Civ VI rule) |
| --- | --- |
| Pyramids | Desert, including desert floodplains |
| Hanging Gardens | Next to a river |
| Colossus | Coast, next to a Harbour |
| Great Library | Flat land next to a Campus with a Library |
| Temple of Artemis | Next to a camp |
| Stonehenge | Flat land next to stone |
| Oracle | Hills |
| Great Lighthouse | Coast, next to a Harbour with a Lighthouse |

The three science projects (Great Observatory, Atlas of the World, Voyage Beyond) are projects, not wonders. They're built in a Campus until a ruleset has the Spaceport. Each theatre adds the wonders of its period with Civ VI's placement rules: the Colosseum, Petra and the Terracotta Army in the Ancient world, Hagia Sophia and Mont Saint-Michel in Medieval Europe, and so on.

### 5.2 Unique districts

Civ VI's own unique districts are used where Atlas has that civ. Unique districts cost half the base of the district they replace and don't need its tech or population.

| Civ | Unique district (replaces) | What it does |
| --- | --- | --- |
| Rome | Bath (Aqueduct) | +2 more housing and +1 amenity on top of the Aqueduct's effect; half cost |
| Greece | Acropolis (Theatre Square) | Must be on Hills; +1 culture per adjacent district (instead of +0.5) |
| Carthage | Cothon (Harbour) | +50% production towards naval units and settlers in this city; naval units heal fully here in one turn |
| Gauls | Oppidum (Industrial Zone) | Unlocked earlier (Iron Working); has its own defence and ranged shot; can't be next to the city centre; +2 production per adjacent Quarry, +1 per strategic resource |

Where Civ VI gives a civ a unique improvement or building instead, Atlas does the same:

- **Persia:** the Pairidaeza becomes a builder improvement.
- **Macedon:** Basilikoi Paides, an Encampment building.
- **Norway:** Stave church, a Holy Site building.
- **Scythians:** Kurgan, an improvement.
- **Byzantium:** the Hippodrome becomes its unique Entertainment Complex.

In the Medieval Europe theatre, Hungary gets Civ VI's Thermal Bath (its unique Entertainment Complex). Civs Civ VI never had (most of the Warring States, Gojoseon, the Seljuks) get a unique district only if their theatre phase finds a strong historical case. Otherwise they keep their three unique units, trait and unique building.

## 6. Themed districts for the Witcher and the Extrasolar War

The engine rules are the same everywhere (placement, limits, cost, adjacency, buildings inside). A conversion changes only which districts exist, what they're called, what counts for adjacency and which buildings they hold, all in data.

### 6.1 The Witcher

The Witcher keeps the full base set under setting names, plus four suggested unique districts (original designs, to confirm in D5).

| Base district | Witcher name | Notes |
| --- | --- | --- |
| Campus | Academy quarter | Oxenfurt-style lecture halls |
| Holy Site | Temple quarter | Building names follow the city's faith (Melitele, Eternal Fire, the Old Ways) |
| Encampment | Garrison |  |
| Commercial Hub | Merchant quarter |  |
| Harbour | Docks |  |
| Theatre Square | Playhouse quarter |  |
| Entertainment Complex | Fighting pits |  |
| Industrial Zone | Craft quarter | Smithies and tanneries |
| Government Plaza | Royal court |  |
| Preserve | Sacred grove |  |

Suggested uniques: Skellige's Longship haven (Docks), Nilfgaard's Imperial legion camp (Garrison), Kovir's Banking house (Merchant quarter), and the Scoia'tael's Forest refuge (Sacred grove).

### 6.2 The Extrasolar War

Killzone bases get nine districts built from the same engine. They're themed to the war, and religion's districts are dropped because the war has none. The base buildings already added in K4 move into them.

| Killzone district | Built on (engine district) | Adjacency (yield) | Holds |
| --- | --- | --- | --- |
| **Garrison** | Encampment | None; own defence and ranged shot | Barracks, Vehicle depot, Armoury, Field academy, Med centre |
| **Research complex** | Campus | +1 per adjacent comms relay; +2 next to a Power station; +0.5 per district (research) | Comms centre, R&D lab |
| **Industrial sector** | Industrial Zone | +2 next to a Power station; +2 per petrusite well or fuel deposit; +1 per mine; +0.5 per district (industry) | Factory, Petrusite refinery, Fuel depot |
| **Logistics hub** | Commercial Hub | +2 next to a Landing pad; +2 next to a road junction; +0.5 per district (credits) | Logistics hub, Supply exchange |
| **Landing pad** | Harbour (on flat land, not water) | +2 next to the base centre; +1 per adjacent war work; +0.5 per district (credits) | Dropship pad, Shipyard (home worlds, Bastion and Ardent only), Orbital defence gun |
| **Propaganda ministry** | Theatre Square | +2 per adjacent strategic project; +0.5 per district (propaganda) | Propaganda office, Broadcast tower |
| **Command centre** | Government Plaza | +1 to adjacent districts | One building per war footing tier |
| **Power station** | Aqueduct (exempt from the limit) | None | Powers neighbouring districts (the +2 above) |
| **Hydroponics bay** | Aqueduct-style (exempt) | None | +3 rations and +2 workforce housing, so bases on barren worlds like Helghan can grow |

The Hydroponics bay also gives a proper fix for Pyrrhus starving on turn 1 (from the last review). Helghan bases start with one already built.

Unique districts for the six factions reuse the base names already on the star map:

| Faction | Unique district (replaces) | Effect |
| --- | --- | --- |
| Stahl Arms | Stahl Foundry (Industrial sector) | +2 petrusite a turn; arc weapons 20% cheaper in this base |
| Helghast Navy | Orlock Yards (Landing pad) | Builds ships anywhere; ships built here start with experience |
| Helghast Army | Propaganda spire (Propaganda ministry) | +1 war support every 5 turns |
| ISA Strategic Command | Combined arms depot (Garrison) | Tanks and infantry trained here start in one army group |
| Vektan Home Guard | Militia barracks (Garrison) | Militia cost half; war works in this base's range build faster |
| ISA Fleet and Shadow Marshals | Orbital uplink (Landing pad) | +1 recon sweep and +1 orbital strike from this world |

## 7. Placing districts: screen, AI and art

Placing a district has to be as quick and readable as in Civ VI: pick it, see the numbers on every valid tile, click. The AI must plan its cities as well as you do, or districts make it weaker.

### 7.1 On screen

- **Placement mode.** Choosing a district (or wonder) in the city screen's build list highlights every valid tile with its adjacency total in a badge, plus small icons for what's giving it ("+1 mountain, +1 mountain, +0.5 district"). Invalid tiles are greyed, and hovering one says why. Click a tile to place it.
- **Planned districts** show as faint outlines with a progress ring until built. You can plan several at once and build them in any order.
- **City screen.** A Districts tab lists each district with its adjacency, its buildings (built and available) and the citizen slots it opens. The build list groups items by district.
- **District tooltips** on the map give the adjacency breakdown, buildings, and pillaged state.
- **Lenses:** a Districts lens showing the best spot in each city for each district type, and an Appeal lens.
- **Housing** appears in the city screen and on the city's name plate when it's near its cap.

### 7.2 Art

- Each district is a code-drawn, depth-sorted prop through the art registry (`district.campus` and so on), so skins and later painted art can replace it.
- Building styles follow the city's culture (the theatres' Mediterranean, northern European and East Asian styles from H8; the Witcher's timber; Killzone's bunkers), so a Roman Campus and a Han Campus look different.
- Each building added makes the district prop visibly fuller (a Library, then a University tower).
- Wonders get their own distinct prop.
- Pillaged districts show smoke and rubble until repaired.

### 7.3 AI

- **City plan.** Each AI city keeps a plan of which tile it wants for each district and wonder. It scores the adjacency each district would get, plus the adjacency it will add to districts planned next to it, plus housing needs, and reserves those tiles.
- **Build order weights** live in `ai/weights.json` per victory path: a science AI puts Campuses first, a coastal AI Harbours. Unique districts are pushed up.
- **The journal** explains each placement, for example "Placed a Campus at Tarraco for +3 science: two Mountains and one district".
- **Simulator checks:**AI specialty districts average at least +2 adjacency by turn 150.
- No AI city sits at its housing cap for more than 30 turns.
- Every faction's balance stays within the existing healthy ranges.

## 8. Build phases D1 to D7

Seven phases. D1 is the engine and a usable first version in base-ancient. D2 and D3 add housing, the sea and wonders. D4 and D5 bring every ruleset across. D6 and D7 make placing districts look good and make the AI plan well. Every phase keeps all rulesets playable.

**Before D1.** Export this doc as Markdown and commit it as `docs/DISTRICTS.md`. Each prompt goes into a new Claude Code (cloud) session on the Atlas repo.

### D1: Districts in the engine

**Check on your laptop.** In a base-ancient game, a city can place a Campus next to mountains and see its adjacency, then build a Library only inside it. The district limit follows population, and costs rise as you research. A save from before districts still loads and plays.

### D2: Housing, appeal and the sea

**Check on your laptop.** As Carthage, a city shows its housing; growth slows near the cap; a builder next to the coast shows every water tile it can improve; fisheries appear on coast next to sea resources; builders can embark after Sailing.

### D3: Wonders on tiles

**Check on your laptop.** Building the Colossus asks you to pick a coast tile next to your Harbour; the Pyramids only go on desert; a wonder next to a Theatre Square gives it +2 culture.

### D4: Every district and the unique districts

**Check on your laptop.** All 18 districts are in the Reference (the later ones marked as waiting for their era); Rome builds a Bath, Greece an Acropolis on hills, Carthage a Cothon, the Gauls an Oppidum; the theatres have their period wonders and uniques.

### D5: The Witcher's and the Extrasolar War's districts

**Check on your laptop.** A Witcher city builds an Academy quarter and Docks; a Killzone base places a Garrison, Industrial sector and Hydroponics bay; Pyrrhus no longer starves; Stahl Arms builds the Stahl Foundry.

### D6: Placement screen, lenses and art

**Check on your laptop.** Placing a district shows numbered badges on every valid tile with what gives each bonus; planned districts show as outlines; Roman and Han districts look different; adding a University makes the Campus visibly bigger.

### D7: AI city planning and balance

**Check on your laptop.** AI cities have sensible layouts (Campuses by mountains, Commercial Hubs on rivers next to Harbours), and the AI journal explains each placement.

**Open questions**

- **Great people.** Districts produce Great Person points in Civ VI, and they're stored but unused here. Should great people be the next big mechanic after districts?
- **Government Plaza buildings.** In Civ VI these grant governor titles, and Atlas has no governors. This plan gives each tier a policy slot or a strong bonus instead. Do you want governors as well?
- **Loyalty.** Civ VI's loyalty (cities flipping to neighbours) ties into the Government Plaza and districts. Leave it out for now?
- **Old saves.** Keeping legacy buildings is assumed. If you'd rather simply start new games after D1, that's simpler.

## Decisions before D1 (30 November 2026)

Agreed with Matthew after a review of this plan against the code:

- **Old saves: new games only.** A save from before districts is refused with a clear message
  (saveVersion bump), instead of the legacy-buildings path in section 3. This replaces the
  CLAUDE.md rule on migrations for this one change only. The fixture saves are rebuilt.
- **Cost ceiling 5x, per ruleset.** Atlas's tree is 40 techs and 25 civics and ends at the
  Renaissance, where Civ VI districts cost about 5x. The multiplier sits in tuning
  (`districts.costScale`, 4 for base-ancient, so 1 + 4 x progress); a ruleset with more eras can
  raise it. Progress is measured within a theatre's era window, so a theatre that starts in a
  late era does not start with dear districts.
- **Historical setups auto-place districts.** Setup cities get the districts their size and
  starting buildings call for (an Aqueduct for size 5 or more, a Harbour for great ports, the
  districts that hold their buildings), placed on their best tiles, so they start at or near
  their housing cap.
- **A simple AI from D1.** From D1 the computer places each district on its best-adjacency tile
  and builds inside it; D7 upgrades this to full city plans and the balance checks.
- **The science victory's three projects** (Great Observatory, Atlas of the World, Voyage
  Beyond) become projects built in a Campus. They no longer count as wonders for wonder goals.

**Smaller points settled on paper (no decision needed):**

- Housing does not exist yet (cities grow on food alone), so D2 builds it new.
- Atlas has no lumber mill improvement (the Sawmill is a building) and no natural wonders:
  those adjacency and appeal terms are kept in data but give nothing until such things exist.
- Killzone bases: districts can't go on a tile with a war work (trench, bunker and so on).
- Theatre and Witcher buildings without a district field stay in the city centre until their
  phase (D4, D5) moves them, so every ruleset stays playable in between.

## Progress

- **D1 done** (30 November 2026): src/sim/districts.js, base-ancient's districts in
  rules/base-ancient/districts.json (written by tools/gen/base-ancient-districts.py), buildings
  moved into districts, placement mode on the map, a simple computer, setups that bring their
  districts.
- **D2 done**: src/sim/housing.js and src/sim/appeal.js, tuning.housing, appeal and builderEmbark,
  the Fishery and the Shipyard, housing in the city screen and the advice line, builder previews
  on water, improved-yield previews in the Y overlay.
- **D3 done**: src/sim/wonderTiles.js, placement rules for the eight base wonders in data,
  placing wonders on the map, the Theatre Square and appeal bonuses.
- **D4 done**: all 18 districts in data (six inactive until their era), the Diplomatic Quarter,
  the Encampment's garrison and shot, pillage and repair, the Acropolis and Oppidum as districts,
  the Pairidaeza as Persia's improvement, the theatres' wonders and uniques
  (tools/gen/theatre_districts.py), the Reference's Districts tab.
- **D5 done**: the Witcher's names and four unique districts (tools/gen/witcher.py); the
  Extrasolar War's nine districts, six uniques, housing and starting Hydroponics bays
  (tools/gen/killzone_war_districts.py, used by tools/gen/killzone-war.py); The Front's names.
- **D6 done**: code-drawn district and wonder props by culture style (src/render/art/districtArt.js),
  planned outlines with progress rings, pillage rubble and smoke, placement reasons and
  breakdowns, district tooltips, the city screen's Districts tab, the Districts and Appeal lenses,
  housing on name plates. Screenshots in docs/shots/D6.
- **D7 done**: city plans for the computer (src/ai/cityPlan.js), placement on planned tiles with a
  journal line per placement, housing and district value in production, builders and research,
  unique districts pushed up; measured in docs/AI_TUNING.md. **Districts D1 to D7 are complete.**
- **D8 done** (art pass): every district scene fills its hex on its own ground, with a strong
  shape when empty, dark outlines, the owner's banner and a corner badge; units on a district stand
  at its lower corners. Screenshots in docs/shots/D8 (tools/district-shots.mjs).

### Sources for D4

Each D4 district, wonder and unique was checked against the Civilization VI wiki
(https://civilization.fandom.com/wiki/Districts_(Civ6) and the page for each item, for example
https://civilization.fandom.com/wiki/Acropolis_(Civ6) and
https://civilization.fandom.com/wiki/Petra_(Civ6)). What matched, what changed and what was kept
on purpose is in docs/DECISIONS.md under "Districts D4".

