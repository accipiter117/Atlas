# Atlas historical theatres design

2026-11-29 · Matthew Hawkes

Historical theatres turn Atlas from "any civ, any era, random world" into "this civ, in its own age, on the real map, against the powers it actually faced". The first three are the Ancient Mediterranean, Medieval Europe and East Asia, each with true start location maps, era-locked rules, three unique units per civ and period goals.

## 1. The idea

A **theatre** is a ready-made game: a slice of the real world, a window of history, and the civs that mattered there and then. You pick a theatre, pick a civ from its roster, and play.

- **Rome only in the Classical world.** Civs appear only in the theatres where they belong, so you never lead Rome into the Renaissance, and Britain waits for its own age.
- **True start location (TSL) maps** are generated from real geography: coastlines, rivers, mountain ranges and deserts in the right places, with every civ starting where it historically began.
- **Contemporaries on the map.** Each theatre includes every major power of its time as a playable civ, plus minor powers (city-states such as Massalia, Venice or the Yue peoples) that you can ally with, trade with or conquer.
- **History can change.** Carthage can win the Punic Wars. Each civ has period goals that reward playing to its historical strengths, and nothing forces events to follow the history books.
- **The game ends with the era.** A theatre covers a window of one or two eras. When the window closes, the game ends and is scored, so the period never runs on past its time.

This builds on what Atlas already has: map presets from the Killzone work, the lock-era mod's era removal, fixed starts, the effects system and the AI. The main new pieces are real-world map generation, map regions, start setups, minor powers and period goals.

## 2. How a theatre works

Each theatre fixes five things: the map, the date and era window, the start style, the roster, and how the game is won. Everything else (cities, research, diplomacy, battles) plays as Atlas does now.

### 2.1 Start styles

| Style | Used for | What you get on turn 1 |
| --- | --- | --- |
| **TSL founding** | Early theatres (Ancient Mediterranean) | A settler, a warrior and a scout at your civ's true start location; every tech before the start era already known |
| **Historical setup** | Later theatres (Medieval Europe, East Asia's Warring States) | Your real cities at that date, with population, key buildings, borders and an army; wars and alliances as they stood; techs known for the period |

A historical setup is stored as data in the theatre (cities with their map position, size, buildings and owner; starting units; starting diplomatic states), so getting a start date right is research and data entry, not code.

### 2.2 Dates and the era window

- Each theatre has a start year, years per turn and an end year, so the top bar shows a real date ("218 BC") instead of just the turn number.
- The **era window** says which eras exist. Techs, civics, units, buildings and wonders outside it are removed using the same cascade as the lock-era mod, and earlier eras are granted at the start. A Medieval theatre has no gunpowder; a Classical one has no knights.
- When the end year arrives, the game ends and is scored. A theatre lasts roughly 150 to 250 turns.

### 2.3 Winning a theatre

| Victory | How it works in a theatre |
| --- | --- |
| **Historical (period goals)** | Each civ has 3 goals for its period, each worth points, with a bonus for finishing early. Highest total at the end wins. On by default |
| **Domination** | Hold a set share of the theatre's named regions (default 60%) for 10 turns. Replaces "hold every capital", which is unrealistic on a big real map |
| **Score** | The usual score at the end year, as a tiebreak |
| Science, culture, religious | Off by default in theatres (science makes no sense when the era is locked). Each theatre can switch one back on, for example religious victory in Medieval Europe |

Period goals are written as data conditions the engine can check, such as: hold a region, hold a named city, a rival no longer exists, have a number of trade routes, own a wonder, or win a war against a named civ. The Victory panel lists your goals and every rival's progress on theirs.

## 3. Real-world maps

Maps are generated from public-domain world data in Claude Code's cloud, so nothing is drawn by hand from scratch. You then correct them in a map editor in your browser, and your corrections survive if the map is regenerated.

*(Diagram in the source doc: map pipeline · 6 steps, one editing loop)*

**The data.** Natural Earth (free, public domain, on GitHub) has coastlines, rivers, lakes and named mountain ranges, deserts and plateaus. That's enough to place mountains, hills, desert and steppe correctly. Grassland, plains, forest, jungle and tundra come from latitude and distance from the sea, tuned per theatre (the Mediterranean is drier than its latitude suggests). Modern coastlines are used; where the ancient coast mattered (for example the Nile delta or the Bay of Naples), you fix it in the editor.

**Scale.** About 60 km per hex. The Mediterranean (Iberia to Mesopotamia, the Alps to the Sahara) comes out around 84x48 hexes. That's bigger than a Large Atlas map, so map size comes from the theatre rather than the setup screen.

**Named regions.** Every map has a region layer, painted in the editor and stored with the map: Italia, Gallia, Hispania, Aegyptus, Mesopotamia and so on. Regions drive period goals ("hold Hispania"), domination victory, region names on the map at strategic zoom, and the AI's sense of what it's fighting for.

**TSL starts and historical cities.** The editor places a start marker per civ for TSL theatres, and for historical setups a city marker with owner, name, size and buildings. These live in the theatre's data, not the map, so one map (Europe, say) can serve several theatres with different starts.

**The map editor** (on the developer page, laptop browser):

- Brushes for terrain, hills, features, rivers on hex edges, resources and regions.
- Markers for start positions and historical cities.
- An overlay of the source data, to see where the real coast is.
- Save writes an overrides file that you export as a text code, and Claude Code commits it, since the site can't write to GitHub itself.
- A test game starts straight from the editor.

## 4. The first three theatres

Each theatre has 8 to 11 playable civs and a ring of minor powers. The rosters below are a draft to react to. Leaders are the iconic figure of each civ's period, not necessarily the ruler on the start date. Unit details and goals get checked against sources in each theatre's content phase.

| Theatre | Start style | Dates and pace | Eras | Map |
| --- | --- | --- | --- | --- |
| Ancient Mediterranean | TSL founding | 600 BC to 30 BC, 3 years a turn, 190 turns | Ancient and Classical | Iberia to Mesopotamia, Alps and Black Sea to the Sahara, about 84x48 |
| Medieval Europe | Historical setup in 1066 | 1066 to 1453, 2 years a turn, 194 turns | Medieval (gunpowder appears only at the very end) | Iceland and Iberia to the Volga and Anatolia, about 90x56 |
| East Asia | Historical setup in 300 BC | 300 BC to AD 220, 2.5 years a turn, 208 turns | Ancient and Classical | The Mongolian steppe to Vietnam, Tibet's edge to Japan, about 80x56 |

### 4.1 Ancient Mediterranean (TSL founding)

| Civ | Leader | Unique units (replaces) | Period goals |
| --- | --- | --- | --- |
| Rome | Julius Caesar | Legionary (swordsman), Triarii (spearman), Corvus quinquereme (galley) | Hold all of Italia; Carthage no longer exists or Carthago is Roman; hold 4 regions beyond Italia |
| Carthage | Hannibal Barca | War elephant (horseman), Sacred Band (swordsman), Numidian cavalry (scout cavalry) | Hold Sicilia, Sardinia and southern Hispania; most trade routes in the theatre; take Roma |
| Greece (Athens and the Hellenic League) | Pericles | Hoplite (spearman), Peltast (skirmisher), Athenian trireme (galley) | Hold Hellas and the Aegean islands; found 6 coastal colonies; build 3 wonders |
| Macedon | Alexander the Great | Sarissa phalanx (spearman), Hypaspist (swordsman), Companion cavalry (horseman) | Hold Hellas; take Persepolis; hold Aegyptus |
| Persia (Achaemenid) | Cyrus the Great | Immortal (archer), Scythed chariot (chariot), Takabara (skirmisher) | The Royal Road: roads from Persepolis to Sardis; hold Anatolia and Aegyptus; most cities in the theatre |
| Egypt | Cleopatra | Chariot archer (chariot), Nubian archer (archer), Nile war galley (galley) | Hold Aegyptus and the Levant; most gold at the end; never lose Alexandria or Memphis |
| Gauls | Vercingetorix | Gaesatae (warrior), Gallic horseman (horseman), Druid (support: heals and steadies nearby units) | Hold all of Gallia; sack Roma; hold the Alpine passes |
| Scythians | King Ateas | Horse archer (horse archer), Noble lancer (horseman), Kurgan warband (warrior) | Hold the Pontic steppe; capture 10 cities' worth of plunder; never lose a battle on the steppe |

Minor powers: Syracuse, Massalia, the Etruscans, Sparta, Tyre, Rhodes, Judea, Armenia, Thrace, Numidia and the Celtiberians. Numidia stays a minor power, but a militaristic one with a strong cavalry bonus for its patron (free Numidian horsemen), since Carthage already covers North Africa.

### 4.2 Medieval Europe (historical setup, 1066)

| Civ | Leader | Signature unique (two more chosen in its phase) | Period goals (draft) |
| --- | --- | --- | --- |
| England | William the Conqueror | Longbowman | Hold England and Wales; hold land in France; win a war against France |
| France | Philip Augustus | Chevalier (heavy knight) | Unite Francia; drive England from France; lead a crusade |
| Holy Roman Empire | Frederick Barbarossa | Imperial knight | Hold Germania and Italia; most cities; build a great cathedral |
| Byzantium | Alexios I Komnenos | Varangian Guard | Never lose Constantinople; retake Anatolia; most gold |
| Norway | Harald Hardrada | Viking longship raiders | Hold land in Britain; plunder 15 cities; settle Iceland and the isles |
| Scotland | Robert the Bruce | Schiltron (pike ring) | Keep Scotland free of English cities; win a war against England; hold the Isles |
| Castile | Alfonso VI | Jinete (light cavalry) | Hold all of Iberia; most religious conversions; a great harbour fleet |
| Hungary | Matthias Corvinus | Black Army mercenary | Hold the Carpathian basin; hold Croatia and Dalmatia; defeat the Seljuks |
| Kievan Rus' | Vladimir Monomakh | Druzhina (retinue cavalry) | Unite the Rus' regions; trade route to Constantinople; hold the steppe edge |
| Seljuk Turks | Alp Arslan | Ghulam horse archer | Defeat Byzantium in battle; hold Anatolia; hold Jerusalem |
| Poland | Casimir III the Great | Polish knight (rycerstwo) | Reunite Greater and Lesser Poland; win a war against the Teutonic Order; hold Red Ruthenia |

Minor powers: Venice, Genoa, the Papal States, Norman Sicily, Aragon, the taifas of al-Andalus, Bohemia, the Teutonic Order, the Irish and Welsh kingdoms. Religious victory is on in this theatre, with Catholic, Orthodox and Islam as the founded faiths.

### 4.3 East Asia (historical setup, 300 BC)

| Civ | Leader | Signature unique (two more chosen in its phase) | Period goals (draft) |
| --- | --- | --- | --- |
| Qin | Ying Zheng (later the First Emperor) | Qin crossbowman | Unite all seven heartland regions; build the Great Wall; standard roads across the realm |
| Zhao | King Wuling | Hu-style mounted archer | Hold the northern frontier; defeat the Xiongnu; hold Handan to the end |
| Chu | King Huai | Chu war chariot | Hold the Yangtze basin; most cities; take Xianyang |
| Qi | King Xuan | Jiji (skilled strikers) | Most gold and research; hold Shandong and the coast; a great academy (Jixia) |
| Wei | King Hui | Wu Zu (elite heavy infantry) | Hold the central plains; win 10 battles; never lose Daliang |
| Han (the state) | King Xuan of Han | Han crossbow regiment | Survive to the end; hold the Luoyang region; defeat Qin in battle |
| Yan | King Zhao of Yan | Yan border cavalry | Hold Liaodong; build a great wall section; ally with Gojoseon or conquer it |
| Xiongnu | Modu Chanyu | Xiongnu horse archer | Receive tribute from two states; raid 10 cities; hold the Ordos |
| Gojoseon | King Jun | Gojoseon bronze-sword warrior | Hold the Korean peninsula; trade with two Chinese states; never lose Wanggeom |
| Yayoi Japan (Wa) | Queen Himiko | Yayoi bronze-spear warrior | Unite the islands of Kyushu and western Honshu; receive a seal or envoy from a Chinese state; never lose Yamatai |

Minor powers: Yue peoples, Dian, Zhongshan, Buyeo and the Qiang. If one state unifies the heartland, it becomes an empire (new name, a free policy slot) and the game continues to AD 220.

## 5. Civs, unique units and minor powers in data

Each theatre is a mod stacked on base-ancient. Base-ancient keeps the shared rules (techs, buildings, generic units), and the theatre swaps in its own civs, uniques, map, starts and goals. Base-ancient already runs from Ancient to Renaissance, which covers all three first theatres.

### 5.1 A new mod type: theatre

- Type `theatre` sits between conversion and tweak: only one per game, and it may not be combined with a conversion. When a theatre is ticked, the setup screen hides map type, map size and the faction list, and shows the theatre's roster with leader portraits.
- Each theatre removes base-ancient's eight factions with cascade and adds its own. Civs who appear in more than one theatre (Byzantium in Medieval Europe and a later Age of Exploration, say) are written separately in each, with uniques and goals fitting that period.

```json
{
  "contentType": "theatres",
  "entries": [{
    "id": "ancient_mediterranean",
    "nameKey": "theatre.ancient_med.name",
    "map": "mediterranean",
    "startStyle": "tsl",
    "dates": { "start": -600, "end": -30, "yearsPerTurn": 3 },
    "eras": { "from": "ancient", "to": "classical" },
    "civs": ["rome", "carthage", "greece", "macedon", "persia", "egypt", "gauls", "scythians"],
    "minors": ["syracuse", "massalia", "etruscans", "sparta", "tyre", "rhodes", "judea", "armenia", "thrace", "numidia", "celtiberians"],
    "starts": { "rome": { "q": 31, "r": 18 }, "carthage": { "q": 27, "r": 27 } },
    "victories": { "historical": true, "domination": { "regionShare": 0.6 }, "score": true, "religious": false }
  }]
}
```

A historical setup replaces `starts` with `setup`: cities (position, name, size, buildings, owner), units, known techs and the diplomatic state on the start date (wars, alliances, vassals).

### 5.2 Three uniques per civ

- `uniqueUnits` holds exactly three entries per civ, each with `replaces`, so the civ never builds the generic version.
- The three cover different jobs: a core infantry unit, a mounted or naval unit, and one special (siege, scout, support or elite). This stops three variants of the same swordsman.
- Each unique gets its own LPC recipe or code-drawn sprite (G4's tools), so they look different on the map.
- Uniques and goals are balanced on paper (cost against strength, points against difficulty, every civ with a goal it can reach on foot), with a run of at most 5 simulated games as a sanity check (CLAUDE.md).

### 5.3 Period goals

```json
{ "id": "rome_italia", "civ": "rome", "points": 3, "earlyBonus": { "beforeYear": -200, "points": 1 },
  "condition": { "holdRegion": "italia", "share": 1.0 }, "textKey": "goal.rome_italia" }
```

Condition types: `holdRegion`, `holdCity`, `civGone`, `warWon`, `tradeRoutes`, `wonderBuilt`, `citiesFounded`, `roadLink`, `goldAtEnd`, `battlesWon`, `plunder`, `neverLost`. A goal scores once when met; `neverLost`-style goals are checked at the end.

### 5.4 Minor powers

Atlas left city-states out of version 1, but historical theatres need them. Venice, Sparta and the Yue peoples matter even if you can't play them.

- A new faction kind, `minor`: 1 to 3 cities, never founds more, a small defensive army, and simple AI.
- Each minor has a type that sets the bonus it gives its patron: maritime (food in coastal cities), mercantile (gold), militaristic (a free unit every 15 turns), cultural or religious.
- **Patronage:** become a minor's patron by trade routes, gifts of gold or defending it in war. Its bonus goes to its patron, and it joins the patron's wars. Rivals can outbid you.
- Minors can be conquered (taking their bonus away for good) and count towards region goals.

## 6. Build phases H1 to H8

Four engine phases (maps, theatres, minor powers, goals) come first, then one content phase per theatre, then an art pass. You can play the Mediterranean after H5 without waiting for the other two theatres.

**Before H1.** Export this doc as Markdown and commit it as `docs/THEATRES.md`. Each prompt goes into a new Claude Code (cloud) session on the Atlas repo.

### H1: Real-world maps and the map editor

**Progress.** H1 is done (see CHANGELOG.md and the H1 entries in docs/DECISIONS.md). The Mediterranean draft is 88x46 at about 66 km a hex so Persepolis fits. Regenerate with `node tools/gen/earth-map.mjs --map mediterranean`. H2 is done: the theatre mod type, the era window, dates, true starts, historical setups, the end year and domination by region share, tried out with two developer-only test theatres (rules/test-theatre-tsl and rules/test-theatre-218bc). H3 is done: minor powers (src/sim/minors.js), with five test minors in the 600 BC theatre and two in 218 BC. H4 is done: period goals and the historical victory (src/sim/goals.js), with three test goals for each civ in both test theatres. Besides the twelve condition types, a goal can use `cities` (cities held, or the most) and combine conditions with `anyOf` and `allOf`. H5 is done: rules/theatre-ancient-med (built by tools/gen/theatre-ancient-med.py; sources and changes to the draft in docs/theatres/ancient-med-sources.md). Islands wait for armies that can embark. H6 is done: rules/theatre-medieval-europe (built by tools/gen/theatre-medieval-europe.py; sources and changes in docs/theatres/medieval-europe-sources.md), with armies that can embark and faiths founded before the start. H7 is done: rules/theatre-east-asia (built by tools/gen/theatre-east-asia.py; sources and changes in docs/theatres/east-asia-sources.md), with the unification rule (src/sim/unification.js) and a map of East Asia (`node tools/gen/earth-map.mjs --map east-asia`). H8 is done: city styles by culture (cityStyle in data, src/render/art/cityArt.js), region names at strategic zoom, the map preview and period introduction on the setup screen, and the date in the turn ribbon.

**Check on your laptop.** The developer page shows a draft Mediterranean map you'd recognise: Italy, Sicily, the Aegean, the Nile, the Alps. The map editor lets you paint terrain and regions, place start markers, export your edits and start a test game on the map.

```text
Historical theatres, phase H1. Read docs/THEATRES.md (sections 3 and 5) and CLAUDE.md.

Write tools/gen/earth-map.mjs: fetch the Natural Earth vector data from its GitHub repository (sparse checkout of the 10m and 50m physical layers only) into a git-ignored cache, then for a theatre's latitude and longitude box and hex size produce a draft map: land or sea per hex, terrain from latitude, distance to the sea and the theatre's tuning, mountains, hills, deserts and steppe from Natural Earth's geography regions, rivers snapped to hex edges, lakes, and coasts that keep key straits (Gibraltar, the Bosporus, Messina) passable. Credit Natural Earth in CREDITS.md.

Add a region layer to map presets (named regions per hex, with a label position), and a map editor on dev.html: brushes for terrain, hills, features, rivers, resources and regions, markers for TSL starts and historical cities, a source-coastline overlay, undo, and export of edits as an overrides file and as a text code. The generator applies overrides on top of each regeneration. Generate the Mediterranean draft (Iberia to Mesopotamia, about 84x48 hexes) and commit it. Tests: same input gives the same map; overrides survive regeneration; straits stay open. Then follow the Definition of done in CLAUDE.md.
```

### H2: Theatres in the engine

**Check on your laptop.** The setup screen offers "Historical theatre" and shows a test theatre's roster with portraits. The top bar shows a date. Techs outside the era window are gone, a TSL start puts you at your marker, and a historical setup starts with its cities, borders and armies in place. The game ends and is scored at the end year.

```text
Historical theatres, phase H2. Read docs/THEATRES.md sections 2 and 5.1.

Add the theatre mod type and theatres content type with schemas. A theatre sets the map preset, dates (start, end, years per turn, shown as a date in the top bar), the era window (remove outside eras with cascade and grant earlier ones, generalising the lock-era code), the roster and minors, and either TSL starts (start units at each civ's marker) or a historical setup (cities with position, name, size, buildings and owner; units; known techs; wars and alliances). The game ends at the end year with a scored final screen. Replace conquest with domination by region share in theatres. Rework the setup screen so a ticked theatre hides map type, size and the faction list and shows its roster as a portrait grid with each civ's uniques and goals. Build a small test theatre for each start style and test both, plus the era window and the end of game. Then follow the Definition of done in CLAUDE.md.
```

### H3: Minor powers

**Check on your laptop.** Minor powers appear on a test map with their own colours; gifting gold or sending a trade route makes you their patron and gives you their bonus; a rival can outbid you; conquering one ends its bonus.

```text
Historical theatres, phase H3. Read docs/THEATRES.md section 5.4.

Add the minor faction kind: 1 to 3 cities, never founds more, a defensive army, simple AI (defend, build, trade). Add minor types and their patron bonuses through the effects registry, patronage from trade routes, gold gifts and defence in war, patrons outbidding each other, minors joining their patron's wars, and conquest. Show minors in diplomacy with their type, bonus and current patron, and teach the main AI to court and protect useful minors. Tests for patronage, outbidding, war joining and conquest. Then follow the Definition of done in CLAUDE.md.
```

### H4: Period goals and the historical victory

**Check on your laptop.** In the test theatre, the Victory panel lists your three goals and every rival's progress; meeting a goal scores its points with a message; the end screen ranks civs by goal points.

```text
Historical theatres, phase H4. Read docs/THEATRES.md sections 2.3 and 5.3.

Add the goals content type and every condition type in section 5.3, the historical victory (goal points with early bonuses, scored at the end year), the Victory panel section and the end screen ranking. Feed goals into the AI's planners so computer civs pursue their own goals, with weights in data. Tests for each condition type. Then follow the Definition of done in CLAUDE.md.
```

### H5: The Ancient Mediterranean

**Check on your laptop.** Start as Carthage at its true start location and play to 30 BC against Rome, Greece, Macedon, Persia, Egypt, the Gauls and the Scythians, with minor powers around them. Every civ has three distinct uniques and its own goals.

```text
Historical theatres, phase H5. Read docs/THEATRES.md sections 1 to 5, especially 4.1.

Build rules/theatre-ancient-med: finish the Mediterranean map (regions such as Italia, Sicilia, Hispania, Gallia, Hellas, Anatolia, Aegyptus, Levant, Mesopotamia, Pontic steppe and North Africa), TSL starts, the 8 civs with leaders, traits, three uniques each and three goals each, and the 11 minor powers. Check each civ's leader, units and goals against reliable sources and list them in docs/theatres/ancient-med-sources.md; adjust the draft in section 4.1 where history disagrees and record why in docs/DECISIONS.md. Write LPC recipes or code sprites for every unique unit and a portrait recipe for every leader. Balance with simulator batches (no civ over twice the average, every civ winning sometimes). All text original British English. Then follow the Definition of done in CLAUDE.md.
```

### H6: Medieval Europe

**Check on your laptop.** Start as Scotland in 1066 with its real cities and neighbours, and play to 1453 with religious victory available.

```text
Historical theatres, phase H6. Read docs/THEATRES.md, especially 4.2.

Build rules/theatre-medieval-europe as H5 did for the Mediterranean, but as a historical setup in 1066: generate the Europe map with H1's tool, then enter each power's cities, borders, armies, known techs and diplomatic state on that date from reliable sources (listed in docs/theatres/medieval-europe-sources.md). Give every civ three uniques (the signature unit in 4.2 plus two more) and three goals, add the minor powers, switch religious victory on with Catholic, Orthodox and Islam as founded faiths, and balance it on paper (a sanity run of at most 5 games). Then follow the Definition of done in CLAUDE.md.
```

### H7: East Asia

**Check on your laptop.** Start as Zhao in 300 BC among the other Warring States, the Xiongnu and Gojoseon; unifying the heartland turns a state into an empire and the game runs on to AD 220.

```text
Historical theatres, phase H7. Read docs/THEATRES.md, especially 4.3.

Build rules/theatre-east-asia as a historical setup in 300 BC, as H6 did for Europe: the map from H1's tool (the steppe to Vietnam, Tibet's edge to Japan), each state's cities, borders and armies on that date from reliable sources (listed in docs/theatres/east-asia-sources.md), three uniques and three goals per civ, the minor powers, and the unification rule (a civ holding all seven heartland regions becomes an empire with a new name and a free policy slot). Balance it on paper (a sanity run of at most 5 games). Then follow the Definition of done in CLAUDE.md.
```

### H8: Making each theatre look its age

**Check on your laptop.** Cities look Mediterranean, northern European or East Asian depending on who built them. Region names appear on the map when zoomed out. The setup screen shows a map preview for each theatre.

```text
Historical theatres, phase H8. Read docs/THEATRES.md and docs/OVERHAUL.md sections 2 and 4.

Add culture styles for code-drawn cities (Mediterranean stone and terracotta, northern European timber and stone, East Asian timber and tiled roofs, steppe yurts and wagons), chosen per civ in data. Draw region names on the map at strategic zoom, theatre map previews and a short period introduction on the setup screen, and a date ribbon at each new turn. Check every unique unit and leader portrait is distinct in npm run shots, and commit screenshots to docs/shots/H8/. Then follow the Definition of done in CLAUDE.md.
```

## 7. Later theatres, risks and open questions

Once H1 to H4 exist, each new theatre is mostly content: a map from the generator, a roster, starts and goals. A few later theatres need their own small systems, mainly the Age of Exploration.

| Later theatre | Period | What it needs beyond content |
| --- | --- | --- |
| Age of Exploration (Britain, Spain, Portugal, France, the Dutch, the Ottomans, Mughals, Ming, Aztec, Inca, Songhai and others) | 1492 to 1750 | A whole-world TSL map, colonies across oceans, trading companies, and Renaissance to early Industrial techs and units (base-ancient stops at the Renaissance) |
| The Mongol world | 1200 to 1400 | Steppe mechanics (horde movement, tribute), a Eurasia map |
| Classical India | 320 BC to AD 550 | Mauryan and Gupta rosters; content only |
| Napoleonic Europe | 1789 to 1815 | Industrial-era content; coalitions as diplomacy events |

**Risks**

| Risk | How the plan reduces it |
| --- | --- |
| Getting history wrong | Each content phase checks leaders, units and goals against reliable sources and lists them; the rosters here are drafts for you to edit |
| Portraying real peoples badly | Original, respectful wording; no stereotypes; sources for each civ; you review each roster before its content phase |
| Real-world maps bigger than Large (84x48, 90x56) | Performance checked against the 2-second AI round target in each content phase; regions let the AI plan without scanning every hex |
| Generated maps looking wrong | The editor exists precisely to correct them, and overrides survive regeneration |
| Workload: around 27 civs times 3 uniques, plus art | One theatre at a time; uniques reuse G4's LPC recipe tool; base units fill gaps until a unique's art exists |
| Natural Earth's download size | Sparse checkout of only the physical layers, cached and never committed |

**Decisions on the open questions (29 November 2026)**

- **Age of Exploration comes fourth**, straight after H8, so its whole-world map, colonies and later techs build on the proven theatre systems. Agreed on 30 November 2026: it starts as a historical setup in 1492 (like Medieval Europe), and colonies and trading companies stay light and data-driven (a colony is an overseas city with its own bonuses and goals; a trading company boosts long sea trade routes). Its phases will be planned before any build.
- **One leader per civ for now.** A second leader to choose from (Pericles or Leonidas, say) can be added later as data.
- **Minor powers are not playable at first.** A playable underdog challenge mode comes after the theatres work.
- **Random maps and the Witcher stay** as they are, alongside theatres.
- **Roster changes:** Poland joins Medieval Europe as a full civ (11 civs; the Teutonic Order replaces it among the minors), Yayoi Japan joins East Asia as a full civ (10 civs; replacing the minor Wa), and Numidia stays a militaristic minor with a cavalry bonus. The new rows in section 4 are drafts, checked against sources in their content phases.
