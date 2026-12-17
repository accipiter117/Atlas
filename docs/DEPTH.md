# The depth pass (December 2026)

Matthew asked for Atlas to play more like a standalone Civilization VI with its expansions
(without losing Atlas's own rules, themes and mods), for the Sprite Forge 3D art from the Woodland
Witcher campaign map to come into Atlas, and for the era setting to become a real Real Era Stop.
This file records what was built and the reasoning behind its numbers ("balance on paper first",
CLAUDE.md). Everything here is data in `rules/` except the engine systems themselves.

## 1. Where the ideas came from

- **Civilization VI and its expansions.** Rise and Fall (governors, era score, golden, dark and
  heroic ages, dedications, loyalty, emergencies), the base game's great people and city-states,
  and Gathering Storm (see section 7 for what is still to come).
- **Popular Steam Workshop mods.** Real Era Stop (the final era), Real Era Tracker and Real Great
  People (both show the numbers behind a system plainly, which the new Empire tabs do), Sukritact's
  Simple UI Adjustments and Better Report Screen (information without extra clicks), Sukritact's
  Oceans and Resources (already reflected in the sea resources), Yet (not) Another Maps Pack (the
  true start location theatres already follow it) and Better Balanced Game (the habit of reasoning
  each number against the others).

## 2. Real Era Stop and the calendar

- Every game starts in the **starting era** chosen in setup (the Ancient era by default).
- **Final era (Real Era Stop)** is a separate setup choice under Pace. It loads the
  `real-era-stop` tweak mod: techs, civics, wonders and units of later eras are removed, science
  victory and the turn limit switch off, and the AI plays the sandbox. The old "Lock to one era"
  mod (which *started* the game in one era) is kept only so old saves load.
- **The calendar.** Every game now has a year (4000 BC in the base game; the Witcher counts from
  800, the Extrasolar War from 2350). It moves on each round by the pace of the world's era (the era
  of the most advanced civ) and never runs ahead of it: it waits at an era's closing year until a
  civ moves on. In the final era it **stops** at that era's closing year (AD 400 for a Classical
  stop), and the game carries on.
- **Repeatable techs and civics.** Once every other item in a tree is known, its repeatable item
  opens: Mastery of Craft (+3% production in every city each time) and Statecraft (+3% gold and
  +3% faith each time); the Extrasolar War has Weapons Refinement and War Doctrine. Each study
  costs 15% more than the last, priced from the dearest item left in the tree, so it fits whichever
  era is final. Science or culture with nothing chosen goes into them automatically. Each study is
  worth 2 score and one era score.
  - On paper: at the final era's prices a study takes roughly as long as one of that era's techs,
    so a civ gains about +3% per 8 to 12 turns early in the sandbox, slowing as costs rise; over a
    150 turn sandbox that is about +30% to +45% production for a strong science civ. It rewards a
    strong economy without making war pointless, which is the point of the final era.
- **Theatres.** A theatre's last era is its Real Era Stop. New setting *At the end year*: **Play on**
  (the default: the period closes, end-only goals are judged, the leader is named, and the game
  goes on) or **End the game** (the old historical victory).

## 3. Sprite Forge 3D art in Atlas

- **The map.** The base game, the theatres and the Witcher now draw their mountains, hills, woods,
  marsh reeds, desert dunes, meadows and the farm, pasture, orchard, camp, fort and fishing boat
  improvements with the rendered scenery made for the Witcher campaign map
  (`forge/voxel/sheets/world-*`). Which sprite goes where is data (`skin.scenery.rules`); a skin
  without rules (Killzone) keeps its pixel props. Woods still sway in gusts (the trees' own idle
  frames).
- **Units.** Witcher factions with a Sprite Forge army use it: Nilfgaard, Redania, the Scoia'tael
  and Skellige, plus the drowner, nekker, ghoul and witcher. Each Atlas unit type maps to a
  different Forge soldier, so units stay easy to tell apart; types with no Forge soldier yet keep
  their LPC sprite. Temeria, Kaedwen, Aedirn, Kovir and every non-Witcher civ keep their current
  sprites until their own Forge armies are built (Matthew's choice).
- City centres and districts are still drawn in code; Forge buildings for them come later.

## 4. Governors and great people

- **Governors** (seven, renamed for each skin): Steward, Master Builder, Ambassador, Castellan,
  Scholar, Treasurer, Abbot. Titles come from nine civics (Early Empire, Political Philosophy,
  Recorded History, Civil Service, Divine Right, Guilds, Diplomatic Service, Humanism,
  Mercantilism) and from Dante. A title appoints a governor or buys a promotion; each has two tier 1
  promotions, one tier 2 and one tier 3. Sent to a city he settles in over 5 turns (3 where his
  district stands, none where he has served before), then works only there and adds 8 loyalty.
  - On paper: a governor is worth about one good building in one city (10 to 15% of a yield), a
    full set of promotions about two to three. Nine titles over the whole tree means about four
    governors with a few promotions by the end of the Renaissance, as in Civ VI.
- **Great people**: seven kinds (scientist, engineer, merchant, prophet, general, admiral,
  writer), 39 people from Thales to Shakespeare (Witcher and Extrasolar War names of their own).
  Districts earn points: one a turn, plus one for each building inside. The next person of a kind
  opens when the world reaches their era; whoever has the most points and at least the cost (60,
  120, 200 and 300 by era) recruits them. Their deeds happen at once (boosts, gold, faith,
  production, a unit, envoys, a title) and they settle in the city with most of their district's
  buildings, adding a lasting bonus there. Patronage pays 3 gold or 2 faith a missing point.
  - On paper: a district with two buildings earns 3 points a turn, so a city that invests fully in
    one kind recruits an Ancient great person in 20 turns and a Medieval one in about 65; rivals
    who build the same district race for the same people.

## 5. City-states and envoys

- Generated maps now have city-states (3 small, 5 standard, 7 large, 9 huge; setup option None,
  Few, Normal, Many), chosen from 20 ancient city-states (16 Witcher free cities and realms).
  Seven types: maritime, mercantile, militaristic, cultural, religious, and new scientific and
  industrial.
- **Envoys** replace the old influence and patronage everywhere (theatres too): influence earns an
  envoy every 25, 30, 35... points (1 a turn, plus 1 each from Political Philosophy, Diplomatic
  Service and Humanism, and the Ambassador's Emissary promotion). The first civ to meet a
  city-state gets an envoy there. 1 envoy gives +2 of the type's yield in your capital, 3 envoys +1
  in every city, 6 envoys +1 more. The suzerain (most envoys, at least 3; a rival needs more to take
  over) gets the type's own bonus and the city-state fights its wars. Gifts of gold buy envoys at
  150 gold each.
- City-states never found religions; the religion limit now counts major civs only.

## 6. Ages, loyalty and emergencies

- **Era score** from historic moments (a city 1, a district 1, a wonder 4, a great person 3, a
  faith 4, a pantheon 2, a first trade route 2, a civ met 1, a suzerainty 1, a city taken 2, being
  first into an era 3, and more). When a civ enters a new era its age is judged on the era score of
  the era just ended: below 10 (+2 per era) a **dark age**, 20 (+2 per era) or more a **golden
  age** (a **heroic age** after a dark one), else normal. In the final era a new age begins every
  40 turns.
- **Dedications** (one per age, two in a heroic age): Monumentality, Free Inquiry, Pen Brush and
  Voice, Reform the Coinage, To Arms!, Exodus of the Faithful, Here Be Dragons, and for dark ages
  Isolationism and Robber Barons. Each has effects for the age and makes some moments worth more.
- **Loyalty** (0 to 100) for every non-capital city of a major civ: nearby citizens push it up
  (yours) or down (anyone else's), with amenities, a governor (+8), a golden age (+5) or a dark age
  (-5). At 0 the city joins the civ pressing on it hardest.
  - On paper: a city counts its own citizens in full, so a size 4 city 6 hexes from a size 10
    rival city holds steady. A size 2 city 3 hexes from a size 12 rival capital loses about 4 a
    turn and breaks away in about 25 turns unless amenities or a governor steady it (a governor
    alone turns that into a gain). It punishes settling in a big neighbour's shadow without making
    it impossible, and a city among your own is always safe.
- **Emergencies**: taking another civ's original capital calls every civ that has met the taker to
  take it back within 30 turns; the winners share 4 era score and 100 gold.

## 7. Gathering Storm

- **Diplomatic favour**: 1 a turn, +1 for each city-state you are suzerain of, +1 in a golden or
  heroic age, +2 from the Ambassador's Peacekeeper.
- **The World Congress** meets once a civ reaches the Classical era, then every 30 turns. Two
  resolutions from eight (Trade Policy, Mercenary Companies, Public Works, Scholarly Exchange,
  Pilgrimage, and three aimed at a civ: Patronage of the Arts, Trade Embargo, Military Advisors).
  Everyone has one free vote on each; more cost 10, 30, 60 and 100 favour. The option with more
  votes lasts until the next session; the civ that cast the most votes for it (not tied) earns a
  **diplomatic victory point**, and 10 win (a new Diplomatic victory, off in the Extrasolar War).
  - On paper: a session is worth at most 2 points, so the earliest diplomatic win is about turn
    300 on standard speed for a civ that outbids everyone at every session; buying the fifth
    vote (100 favour) is about 40 turns of favour, so it has to be chosen.
- **Stockpiles**: each improved horses or iron source adds 2 a turn (cap 30 + 10 per era); a unit
  that needs the resource takes 10 when finished, and can be started only with 10 in store.
- **Disasters** (setup option): river floods wash away improvements and may cost a citizen, but
  leave each flooded hex +1 food (up to +2); droughts cost a city 2 food for 8 turns.

## 8. Later

- Alliance types; free cities after a revolt; volcanoes and storms; Forge buildings for city
  centres and districts; Forge armies for every civ.
