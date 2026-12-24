# AI tuning log

How the computer players are measured and changed (docs/PLAN.md section 9.7). Every batch is
recorded here, kept or reverted. Raw results for each batch (every game, seed by seed) are in
`docs/sim/`.

## The method

- `npm run sim` plays whole AI-only games headless, in parallel threads. The same seeds and
  options always give the same games.
- A change to the AI is a **challenger**: a patch of AI weights in `rules-dev/ai/<tag>.json`
  (data only). The **champion** is the AI as committed (the tag in `src/ai/version.js`).
- Head to head: the challenger takes half the seats (alternating) and the champion the other
  half, then every seed is played again with the seats swapped: 20 games. The challenger is
  kept only if it wins **more than 55% of the decided games** and breaks no healthy range
  (checked with a 40-game batch of the challenger on every seat). If the result is close,
  20 more games are played on fresh seeds and the 40 are judged together.
- Kept patches are copied into `rules/base-ancient/ai/weights.json` and the tag goes up.
  Reverted patches stay in `rules-dev/ai/` as a record.
- All batches: Small map, Quick speed, 4 players, base-ancient, raiders on.

## Healthy ranges (section 9.7)

| Line | Healthy range |
| --- | --- |
| Win rate by faction | No faction above twice the average; none at 0% across 40 games |
| Win rate by victory type | Each enabled type wins at least 5% of games |
| Average turn of victory | 150 to 260 (Small, Quick) |
| Stalled games | Under 20% |
| Errors | 0 refused AI commands, 0 NaN, 0 crashes |
| Round time | Under 2 s on a Large 8-faction map (`npm run perf`) |

## Phase 10 state (champion ai-v2, 40 games, seeds 1000 to 1039)

The latest batch is phase 11's, below.

Wins by faction (wins / games played):

| Faction | Wins | Games | Win rate |
| --- | --- | --- | --- |
| Persia | 9 | 26 | 35% |
| Egypt | 8 | 24 | 33% |
| Greece | 7 | 18 | 39% |
| Han | 6 | 19 | 32% |
| Carthage | 3 | 17 | 18% |
| Gaul | 3 | 19 | 16% |
| Britons | 2 | 15 | 13% |
| Rome | 2 | 22 | 9% |

Wins by victory type:

| Victory | Games | Share |
| --- | --- | --- |
| Score (turn 220) | 36 | 90% |
| Science | 4 | 10% |
| Conquest | 0 | 0% |

- Average victory turn 219; no stalled games; 0 refused commands, 0 NaN, 0 crashes.
- **One healthy range is still broken: conquest wins 0%, against a target of at least 5%.**
  See "Open problems" below.
- Round time: a Large 8-faction game at turn 200 takes 150 to 450 ms a round in Node
  (`npm run perf`) and its slowest of ten rounds took 290 ms in Chromium (dev page, jump
  turns): well under the 2 s target.

## Batches

### 2026-11-26: baseline, ai-v1 (40 games, seeds 1000 to 1039)

- Score 35 (88%), science 5 (13%), conquest 0.
- Persia won 13 of 26 (50%), over twice the average of 24%. Rome won 1 of 22.
- 0 errors; slowest round 437 ms. Broken ranges: Persia over 2x, conquest under 5%.
- What the games showed: each AI fought only one war at a time, and with no peace until
  diplomacy (phase 12) a war never ends, so an AI that declared on turn 31 never chose a
  second target. Nobody could take every capital.

### 2026-11-26: ai-v2 against ai-v1: KEPT

- Patch: up to two wars at once (`military.maxWars` 2, was 1), and on the conquest path
  original capitals count as 6 hexes nearer when choosing where to march
  (`military.capitalTargetPull` 6).
- Head to head, 20 games, seeds 2000 to 2009, seats swapped: challenger won 13 of 20 (65%).
- All seats ai-v2, 40 games: score 36, science 4, conquest 0; Persia 9 of 26 (35%, under
  twice the average). No range newly broken, and the Persia range is fixed.

### 2026-11-26: ai-v3 against ai-v2: REVERTED

- Patch: bolder wars (declare at 1.15 times the enemy's visible strength, was 1.4; from turn 25,
  was 30; 3 attackers per city at war, was 2; attack cities at 55% odds, was 70%).
- Head to head, 20 games, seeds 2010 to 2019: challenger won 9 of 20 (45%).
- Being bolder costs growth; the bold side loses on score.

### 2026-11-26: ai-v4 against ai-v2: REVERTED

- Patch: melee units wear cities down (attack a city when the blow deals 15 or more and leaves
  them with enough health; `thresholds.cityMeleeMinDealt`), and siege engines are worth 1.6
  times as much at war (`military.siegeAtWar`).
- Head to head, 20 games, seeds 2020 to 2029: challenger won 7 of 20 (35%).
- It did produce the first conquest win (Rome, turn 172), but the fighting sides fell behind
  while the peaceful ones won by science.

### 2026-11-26: ai-v5 against ai-v2: REVERTED

- Patch: like ai-v4 but only for AIs on the conquest path (`thresholds.cityMeleePaths`).
- Head to head, 20 games, seeds 2030 to 2039: 11 of 20 (55%), on the line, so 20 more on
  seeds 2040 to 2049: 9 of 20. Together 20 of 40 (50%).

The switches added for ai-v4 and ai-v5 stay in the code, off unless the data sets them, so a
later patch can use them.

### 2026-11-26: phase 11, civics and governments (ai-v6, 40 games, seeds 1000 to 1039)

Not a head-to-head: the rules themselves changed (a civics tree, governments and policy
cards), so this compares the same 40 seeds before (ai-v2, phase 10) and after (ai-v6, the new
civics and policy planner, weights in `ai/weights.json` "policy").

| Line | Before (ai-v2) | After (ai-v6) |
| --- | --- | --- |
| Score wins | 36 (90%) | 23 (57%) |
| Science wins | 4 (10%) | 17 (43%) |
| Conquest wins | 0 | 0 |
| Average victory turn | 219 | 212 |
| Persia | 9 of 26 (35%) | 11 of 26 (42%) |
| Rome | 2 of 22 | 4 of 22 |
| Errors | 0 | 0 |
| Slowest round (Small) | 310 ms | 516 ms |

- Every AI adopts Chiefdom early (turns 8 to 24), then Republic or Autocracy around turns
  42 to 66, and fills its card slots. In the first trial everyone chose Republic, so the
  governments were rebalanced in data (Autocracy gains a wildcard slot and cheaper land units;
  Monarchy trades a military slot for an economic one); both are now chosen.
- Civics and cards speed up building empires, so science victories rose from 10% to 43%.
- Conquest is still 0% (see below). Persia is within twice the average (42% against 24%).
- Large 8-faction rounds at turn 200: 386 to 630 ms in Node (target under 2 s).

### 2026-11-26: phase 12, diplomacy (ai-v7, 40 games, seeds 1000 to 1039)

Again a rules change, compared on the same 40 seeds: phase 11 (ai-v6) against phase 12 (ai-v7,
with the diplomacy planner: answering offers with evaluateDeal, offering peace when losing,
treaties with those it likes, denouncing before a planned war; weights in `ai/weights.json`
"diplomacy", plus `military.warnBeforeWar` 3).

| Line | Before (ai-v6) | After (ai-v7) |
| --- | --- | --- |
| Score wins | 23 (57%) | 26 (65%) |
| Science wins | 17 (43%) | 14 (35%) |
| Conquest wins | 0 | 0 |
| Average victory turn | 212 | 215 |
| Most wins (faction) | Persia 11 of 26 | Britons 6 of 15 (Persia 5 of 26) |
| Errors | 0 | 0 |
| Slowest round (Small) | 516 ms | 831 ms |

- In sample games AIs meet, sign open borders, defensive pacts and alliances, denounce,
  declare formal wars after denouncing, and sometimes make peace again.
- Faction wins are the most even yet; Persia's earlier lead is gone.
- Conquest is still 0%: wars can now end in peace, and defensive pacts pull friends in, both of
  which protect the weaker side.
- Large 8-faction rounds at turn 200: 506 to 578 ms in Node (target under 2 s).

### 2026-11-26: phase 13, religion (ai-v8, 40 games, seeds 1000 to 1039)

A rules change again, compared on the same 40 seeds: phase 12 (ai-v7) against phase 13 (ai-v8,
with the religion planner, missionary tactics and a religious victory path; weights in
`ai/weights.json` "religion"). Two data changes came from trial games, where no AI founded a
religion: faith costs now scale with game speed like every other cost, and two leaders lean
religious (Hatshepsut 1.4, Boudica 1.3; everyone else 0.8).

| Line | Before (ai-v7) | After (ai-v8) |
| --- | --- | --- |
| Score wins | 26 (65%) | 13 (33%) |
| Science wins | 14 (35%) | 12 (30%) |
| Religious wins | (not enabled) | 15 (38%) |
| Conquest wins | 0 | 0 |
| Average victory turn | 215 | 195 |
| Errors | 0 | 0 |
| Slowest round (Small) | 831 ms | 778 ms |

- Religious victories meet the healthy range (at least 5%) and are now the most common way to
  win on Small maps, with four factions; they may be a little strong, which is a question for
  the phase 16 balance pass (pressure and conversion numbers are all in `tuning.religion`).
- Faction wins stay even (Egypt 7 of 24, Rome 6 of 22, Persia 6 of 26, Britons 3 of 15).
- Large 8-faction rounds at turn 200: 427 to 651 ms in Node.

### 2026-11-26: phase 14, trade (ai-v9, 40 games, seeds 1000 to 1039)

A rules change, compared on the same 40 seeds: phase 13 (ai-v8) against phase 14 (ai-v9, with
the trade planner: traders while routes are short of half the cities, and each trader sent on
the best route by category weights; weights in `ai/weights.json` "trade").

| Line | Before (ai-v8) | After (ai-v9) |
| --- | --- | --- |
| Science wins | 12 (30%) | 17 (43%) |
| Religious wins | 15 (38%) | 12 (30%) |
| Score wins | 13 (33%) | 11 (28%) |
| Conquest wins | 0 | 0 |
| Average victory turn | 195 | 192 |
| Most wins (faction) | Egypt 7 of 24 | Carthage 8 of 17 (47%, within twice the average) |
| Errors | 0 | 0 |

- In sample games each AI runs about 4 to 15 routes at a time, domestic and foreign, renewing
  them every 30 turns.
- A leftover check from phase 6 had stopped every unit that needs a civic from being built; it
  was found and removed while testing traders.
- Large 8-faction rounds at turn 200: about 0.6 to 1.2 s in Node (empires are bigger now: 54
  cities by turn 200 against 47). Opinions are now worked out only when read, and a faction's
  effects once per sight update, which keeps this under the 2 s target.

### 2026-11-26: phase 15, espionage (ai-v10, 40 games, seeds 1000 to 1039)

A rules change, compared on the same 40 seeds: phase 14 (ai-v9) against phase 15 (ai-v10, with
the espionage planner: up to 3 spies within the cap, the first defending the capital, the rest
posted to the rival city it likes least or is at war with, running the mission worth most when its
odds are 40% or better; weights in `ai/weights.json` "espionage").

| Line | Before (ai-v9) | After (ai-v10) |
| --- | --- | --- |
| Science wins | 17 (43%) | 14 (35%) |
| Score wins | 11 (28%) | 14 (35%) |
| Religious wins | 12 (30%) | 12 (30%) |
| Conquest wins | 0 | 0 |
| Average victory turn | 192 | 194 |
| Most wins (faction) | Carthage 8 of 17 | Carthage 8 of 17, Persia 8 of 26 |
| Errors | 0 | 0 |

- In sample games each AI runs 20 to 35 missions; every outcome turns up (success, identified,
  escaped, captured), and spies reach level 3.
- Large 8-faction rounds at turn 200: about 0.66 to 1.0 s in Node.

### 2026-11-26: phase 16, culture and events (ai-v10, 20 games, seeds 1000 to 1019)

- With the culture path and events in, before any tuning: science 8, score 7, religious 3,
  culture 2, conquest 0. Rome 0 of 10. 0 errors.

### 2026-11-26: rules test, cities heal 10 a turn (was 20): REVERTED

- Same 20 seeds: conquest still 0, Gaul and Rome 0. No gain, so back to 20.

### 2026-11-26: ai-v11 against ai-v10: REVERTED

- Patch: every AI at war gathers its army 3 hexes from the target until 4 units stand there
  (`military.musterUnits`, `musterDistance`).
- Head to head, 20 games, seeds 2050 to 2059, seats swapped: challenger won 9 of 20 (45%).

### 2026-11-26: ai-v12 against ai-v10: KEPT

- Patch: only AIs on the conquest path muster (`military.musterPaths`) and wear cities down
  with melee (ai-v5's `cityMeleeMinDealt` 15 with `cityMeleePaths`).
- Head to head, 20 games, seeds 2060 to 2069, seats swapped: challenger won 12 of 20 (60%).

### 2026-11-26: phase 16 final (ai-v12, 40 games, seeds 1000 to 1039)

Rules changes in this batch: Trajan's +1 production in every city; Pericles' culture bias 1.3.

| Line | Result | Range |
| --- | --- | --- |
| Science wins | 14 (35%) | met |
| Religious wins | 12 (30%) | met |
| Score wins | 9 (23%) | met |
| Culture wins | 5 (13%) | met |
| Conquest wins | 0 | **not met** (5% needed) |
| Average victory turn | 185 | met (150 to 260) |
| Stalled games | 0 | met |
| Most wins (faction) | Egypt 8 of 24 (average 5) | met (under 2x) |
| Fewest wins (faction) | Britons and Han 3 | met (none at 0) |
| Errors | 0 | |

- Rome went from 0 to 7 wins. Slowest round 379 ms.
- In sample games conquest AIs now capture 5 to 17 cities and knock a faction out, and one
  ended holding two original capitals, but none takes all four before turn 220.

### 2026-11-27: Killzone Extrasolar War K5, star map and theatre AI (side war, kw_vekta)

New: `node tools/sim.mjs --war [preset] [--scenario id] --speed standard --games N` plays the
six-faction war and checks the targets in docs/KILLZONE.md 7.1. Those targets need about 100
games to measure well, more than CLAUDE.md allows without asking, so every batch here is 4 to 8
games: a direction, not a verdict. The K5 AI is new behaviour (the K4 AI had no star map play
at all), so there was no previous version to race; every step was kept only when the trace or
batch showed it better, and reverted otherwise.

| Step | Battles on the ground | Landings a game | Worlds captured | Result |
| --- | --- | --- | --- | --- |
| Start of K5 (4 games, quick) | 0 | 1 | none | every game to the time limit; fleets stand off for ever |
| Fleets land on the way, dare more each turn held back (8) | few | 13 | none | the Helghast side wins all 8 (support pinned at 100 by propaganda) |
| Propaganda 1 a round (cost 40); campaign lengths 80, 120, 200 by speed (8, standard) | 0 | 6 | none | average length 120 (target met); landed troops surrender out of supply |
| Fleets keep cruisers over a beachhead and drop supplies; engineers build landing bays; key sites (8) | some | 5 to 7 | Midway, Kerberos early | still slow: single squads thrown at Ardent |
| Engine fix: a supply drop lasted less than a round when seats were shuffled | | | | troops on a beachhead no longer surrender while supplied |
| Ferry to the world with most of our troops (8) | | 7 | | no change: REVERTED |
| Dead heats settled by seat order, reported apart (8) | | 7 | | 4 dead heats; side 1 won the other 4 |

Latest batch, 8 games, seeds 1000 to 1007, standard speed:

| Target (docs/KILLZONE.md 7.1) | Result | Met? |
| --- | --- | --- |
| Each side wins 45 to 55% | side 0 won 0, side 1 won 4, 4 dead heats | **no** |
| Each victory type 10% or more | all 8 by time | **no** |
| Average length 90 to 140 | 120 | yes |
| A home world invaded in 30 to 60% | 3 of 8 (38%) | yes |
| Every faction tops glory 8% or more | Stahl 5, Army 3 | **no** |
| Refused orders, NaN, crashes | 0, 0, 0 | |

- Why the Helghast side wins the decided games: the Navy reaches Vekta (a home landing costs
  the ISA 10 support) while the ISA Fleet's landings on Ardent are one squad at a time and are
  mopped up. The ISA never reaches Helghan.
- Why the rest are dead heats: once the neutral worlds fall in the first ten turns, neither side
  takes another world, so war support only moves with propaganda, equally for both.

### 2026-11-28: Killzone Extrasolar War, 100-game balance runs (approved by Matthew)

Every batch: `node tools/sim.mjs --war --games 100 --speed standard`, seeds 1000 to 1099, six
computer factions on kw_vekta, 120-turn campaign. Between batches, 12 to 16 game traces
(aggregated support, glory, landings, surrenders and battles) found the cause of each problem.

| # | Change | Sides (ISA / Helghast / dead heats) | ISA share of decided | Home invaded | Decisive wins | Kept? |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Baseline (end of K5) | 14 / 49 / 37 | 22% | 22 | 0 | |
| 1 | Transports wait for an assault group of 3 | 99 / 0 / 1 | 100% | 0 | 0 | kept with 2 to 4 (the war froze; it needed troops to carry) |
| 2 | Landing bays need no research; 30-turn beachhead guard; held key sites supply 3 hexes; troops cut off head for supply; no landings on held worlds; armies of 4 a base; fleets with nobody to embark go where the armies are; shared sight between allies; lost fleets rebuilt | 31 / 60 / 9 | 34% | 3 | 3 | yes |
| 3 | Embark only while holding the orbit (fixed 821 refused orders) | 37 / 60 / 3 | 38% | 3 | 3 | yes (committed as round 1) |
| 4 | Engineers stay home instead of joining landings | 37 / 60 / 3 | 38% | 3 | 3 | yes (no change to balance; home fronts keep their engineers) |
| 5 | Supply gentler in this war: 5 health a turn, surrender after 5 turns, drops cover 3 hexes | 55 / 39 / 6 | 59% | 4 | 0 | yes |
| 6 | Assault group of 6 | 98 / 2 / 0 | 98% | 0 | 0 | REVERTED |
| 7 | Glory: held ambitions every 10 rounds, battles 5, landing glory for the fleets' own targets (Ardent; Halcyon, Bastion) | 90 / 10 / 0 | 90% | 3 | 0 | yes, for glory: 4 factions top it at least 8% (was 2) |
| 8 | Propaganda costs 30 (was 40) | 94 / 6 / 0 | 94% | 5 | 0 | REVERTED |
| 9 | Time victory needs a lead of 5 support; closer is settled by worlds held, then a coin toss | 66 / 12 / 22 | 85% | 3 | 0 | yes: honest about stalemates |
| 10 | Without the new landing ambitions | 42 / 11 / 47 | 79% | 3 | 0 | REVERTED |

Final (row 9, re-run after rebuilding the content: identical):

| Target (docs/KILLZONE.md 7.1) | Baseline | Final | Met? |
| --- | --- | --- | --- |
| Each side wins 45 to 55% | 22% / 78% | 85% / 15% (22 stalemates) | **no** |
| Each victory type 10% or more | all by time | all by time | **no** |
| Average length 90 to 140 | 120 | 120 | yes |
| A home world invaded in 30 to 60% | 22% | 3% | **no** |
| Every faction tops glory 8% or more | 2 of 6 | 4 of 6 (Fleet 50, Stahl 21, Navy 14, Home Guard 12; Army 3, Strategic Command 0) | **no** (closer) |
| Refused orders, NaN, crashes | 0 | 0 | |

What the traces show, in gameplay terms:
- **The war on the ground now happens** (about 4 battles a game, was 1 in 16 games; about 9
  landings a game; surrenders down by more than half), but no one ever takes a defended base.
  Armies of 3 to 4 landed troops cannot beat a base (200 health, strength 27, often walled by
  trenches), so no world held by the enemy changes hands, capitals never fall, and the war
  support and territory victories never trigger.
- **So every game is decided on time**, by a few points of war support. The ISA side's lead
  comes from propaganda (about 1.7 points a game more: its AIs pick the State Broadcasts card,
  +1 propaganda a base, more often) and from taking Midway slightly more often than the
  Helghast take Kerberos. Small AI changes swing which side edges it (rows 5, 7 and 8 show
  59%, 90% and 94% from changes that do not touch the fighting), which is why tuning numbers
  alone cannot meet the side target.
- **Home invasions fell** (22% to 3%) because the old ones were lone squads dropped on Vekta
  that surrendered; now fleets only sail with a group, and the Navy rarely gathers one for Vekta.

### 2026-11-28: Killzone Extrasolar War, teaching the computer to take bases (100 games a batch)

Same set-up as the batches above. What a base is, in rules terms: 200 health, it heals 20 a turn
unless attacked the turn before, and it fights at the strength of the best infantry its owner
could build plus 3 (more with walls or a bunker complex). So it can fall to steady pressure, but
not to cheap units, and not to troops that cannot reach it.

| # | Change | Sides (ISA / Helghast / dead heats) | ISA share of decided | Landings a game | Kept? |
| --- | --- | --- | --- | --- | --- |
| 0 | Start (end of the previous round) | 66 / 12 / 22 | 85% | 7 | |
| 1 | Sieges: with 3 of our side's troops on a world, gather 2 hexes from the enemy base nearest our army, then assault on siege terms (theatre.siegeUnits, siegeRange, siege); cruisers may bombard a base (space.strikeCity 40) and strike the base under siege; the beachhead guard is 3 turns, not 30, so fleets ferry waves; a fleet with a group aboard tops up with one more, and with no one left at its base sails to the side's biggest army; allies' troops count towards a siege; a base attack only on a fair trade (siege.cityMinDamageRatio 0.4) | 33 / 64 / 3 | 34% | 25 | yes |
| 2 | Fleets land only groups allowed on that world (no vehicles on stations) | 39 / 59 / 2 | 40% | 25 | yes |
| 3 | A ready siege fights the ring of defenders on siege terms too (attackMinWinChance 0.4, attackMinDamageRatio 0.8) | | | | yes (no measurable change; the ordinary rules already took those fights) |
| 4 | Cruisers clear the ring of defenders before bombarding the base | 40 / 57 / 3 | 41% | 26 | yes |
| 5 | A hex where a landing failed (a hidden enemy) is not tried again | 40 / 58 / 2 | 41% | 26 | yes (refused orders 21 to 0) |

| 6 | Base bombardment 80 (was 40) and the council's objective weighted 10 (was 4) | 46 / 21 / 33 | 69% | 17 | REVERTED |
| 7 | Base bombardment 80 alone | 40 / 58 / 2 | 41% | 26 | REVERTED (identical to row 5: base strikes are too rare to matter) |

Final (row 5): side balance 41% / 59% (closest yet; target 45 to 55%), 2 stalemates, about
43 ground battles a game (was 4), 26 landings a game, 0 refused orders; length 120. Still
every game is decided on time: in 16 traced games there were 18 attacks on bases and 3
bombardments of a base, and no base fell.

Why bases still hold, in gameplay terms: sieges are rare (about one a game) because a side
seldom has 3 troops together on an enemy world, and when it does the base is ringed by
fortified defenders in trenches; the defender's bases keep producing (Home Guard militia are
30% cheaper), so the ring refills faster than a few landed squads can cut it down. The attacker
has no edge in numbers: both sides build the same 4 troops a base. Making bases fall now needs
a design choice (see the options in the open problems), not more AI tuning.

### 2026-11-28: Killzone Extrasolar War, making bases fall (100 games a batch)

Diagnosis first (16-game traces): before this round the lowest any base fell to was 129 of
200, with about one base attack a game. Fleets landed 3 to 4 hexes from any enemy, so troops
reached bases piecemeal and were worn down first.

| # | Change | Sides (ISA / Helghast / stalemates) | Landings | Bases attacked (16 games) | Lowest base health | Kept? |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Start | 40 / 58 / 2 | 26 | 20 | 129 | |
| 1 | An assault group (3 or more aboard) lands 2 hexes from the enemy base it means to take (starmap.assaultDistance); each group may land the same turn | 58 / 39 / 3 | 25 | 103 | 20, the first base taken | yes, but 414 refused landings |
| 2 | The planner checks each landing hex with the real rules; the AI's picture of a world now knows its fleets and that it is one world of several (it could not land at all before the fix) | 61 / 37 / 2 | 24 | | | yes |
| 3 | Lands only on hexes in sight, plus a new rule (data switch space.orbitSight, on in this war): while your side holds a world's orbit with a fleet of yours there, you see that whole world | 61 / 37 / 2 | 24 | 106 attacks, 73 bombardments of bases | 0 to 2; 2 bases taken | yes: 0 refused orders |
| 4 | Bases heal 10 a turn in this war (was 20) | identical | | | | REVERTED (a besieged base never heals anyway) |
| 5 | The same at Epic speed (a 200-turn campaign) | 64 / 27 / 9 | 27 | | | (measurement only) |

What it shows: bases now fall. The ISA Fleet takes Black Dock on Ardent around turn 100 to
110, after many waves. But only the two fleet factions invade, a few troops at a time, so a
base falls late in the war and none of the decisive victories (capitals, breaking the enemy's
will, holding six worlds) happens even in 200 turns. Faster wars need the invasions to be
bigger, which is a design choice (see the open problems).

### 2026-11-29: Killzone Extrasolar War, Matthew's four options for decisive wars (100 games each)

Each switch measured on its own against the start, then the ones that helped together.

| Change | Sides (ISA / Helghast / stalemates) | ISA share of decided | Decisive wins | Kept? |
| --- | --- | --- | --- | --- |
| Start (end of the base-taking round) | 61 / 37 / 2 | 62% | 0 | |
| Every faction ships its own army (Strategic Command, the Home Guard, the Army and Stahl start with a transport and a dropship; a full assault group may land without a cruiser) | 36 / 54 / 10 | 40% | 0 | yes |
| Besieged bases weaken (enemy troops beside a base on 2 or more sides: it loses 15 health at the start of its owner's turn and cannot heal; supply.siegeAttrition, siegeRing) | 61 / 39 / 0 | 61% | 1 (holding territory) | yes |
| Bigger transports (4 army groups, was 2) | 61 / 37 / 2 | 62% | 0 | REVERTED (identical: invasions rarely fill two groups) |
| Victory for holding bases (7 of the 10 for 10 turns, replacing 6 of 8 worlds; warSupport.holdBases) | 61 / 37 / 2 | 62% | 0 | yes, as Matthew's chosen design (no change on its own) |
| The three kept, together | 39 / 55 / 6 | 41% | 0 | yes |

Together: the side balance is the closest it has been (41% / 59%; target 45 to 55%) and glory
is spread wider (the Fleet, the Navy, the Army and the Home Guard all top it in some games),
but still no war is decided before time.

### 2026-11-29: Killzone Extrasolar War, after the K4 traits (100 games each)

| Change | Sides (ISA / Helghast / stalemates) | ISA share of decided | Decisive wins | Home world invaded | Kept? |
| --- | --- | --- | --- | --- | --- |
| Start: the six faction traits in (recon sweep, sabotage, partisans, faster works, the Navy's range and double strike, petrusite arms) | 54 / 41 / 5 | 57% | 38 (all by holding bases) | 1 | yes (the traits are the plan's design) |
| A lost base costs its side 8 war support (warSupport.baseLost, KW_BASE_LOST) | 54 / 41 / 5 | 57% | 38 | 1 | REVERTED (no change: lowest support at the end is still 40 or more) |
| The same, with both sides starting at 40 support (was 60; KW_SUPPORT_START) | 58 / 35 / 7 | 62% | 37 | 2 | REVERTED (worse balance) |
| Ardent Platform's garrison fights 2 harder for the Helghast (theatre homeDefence; KW_ARDENT_DEFENCE) | 53 / 42 / 5 | 56% | 36 | 0 | REVERTED (one point, within noise) |

What it shows: wars are now decided before time in 38% of games (none before the traits
and the last round of changes), all by holding bases, and almost all of those by the ISA
(33 against 5): the ISA takes a Helghast outpost and holds it, while the Helghast win on
time (36 against 21) because their war support ends higher. War support never falls far
(the lowest side ends on 40 or more), so the support victory cannot happen, and home worlds
are almost never invaded, so the capitals victory cannot either. Both need a design choice
rather than tuning (see the open problems).

### 2026-11-29: Killzone Extrasolar War, Matthew's choice: war weariness and the home world push (100 games each)

War weariness (warSupport.weariness, wearinessMax): each round the side holding fewer bases
loses that much support for each base it is behind, up to the cap. The home world push (AI
starmap weights enemyHomeAfter, enemyHome, enemyHomeGrowth, enemyHomeMax, enemyHomeWhenAhead):
from turn 30 the enemy's home world is worth more as a fleet target, rising each turn.

| Change | Sides (ISA / Helghast / stalemates) | ISA share of decided | Decided before time (support / bases) | Home world invaded | Kept? |
| --- | --- | --- | --- | --- | --- |
| Start (after the K4 traits) | 54 / 41 / 5 | 57% | 38 (0 / 38) | 1 | |
| Weariness 1 a round per base behind (cap 3) | 55 / 40 / 5 | 58% | 38 (0 / 38) | 1 | too weak |
| Home push from turn 30, both sides | 73 / 26 / 1 | 74% | 30 (0 / 30) | 24 | too one-sided |
| Both of the above | 74 / 25 / 1 | 75% | 31 (2 / 29) | 24 | |
| Weariness 3 (cap 6) and the push | 73 / 26 / 1 | 74% | 31 (10 / 21) | 24 | |
| The same, home landings cost 3 support (was 10) | 70 / 29 / 1 | 71% | 30 (6 / 24) | 24 | |
| The same, push from turn 60 | 68 / 26 / 6 | 72% | 34 (5 / 29) | 17 | |
| Weariness 3 (cap 6) alone | 56 / 39 / 5 | 59% | 38 (3 / 35) | 1 | |
| **Weariness 3 (cap 6), and the push only while your side's support is at least the enemy's** | 64 / 34 / 2 | 65% | 46 (18 / 28) | 23 | **yes** |
| The same, with Helghan's defenders +2 like Vekta's | 63 / 35 / 2 | 64% | 47 (19 / 28) | 23 | REVERTED (no change) |
| The same, home landings cost 5 support | 63 / 35 / 2 | 64% | 43 (14 / 29) | 23 | REVERTED (fewer decided wars) |

What it shows: weariness makes the support victory happen (18% of games) once it bites hard
enough, and the push takes the war to the home worlds (23% of games, up from 1%), so wars are
decided before time in 46% of games, the most yet. Pushing only while ahead matters: when
both sides always pushed, the Helghast threw their fleets at Vekta and lost. The cost is the
side balance: the ISA now wins 65% of decided games (57% before), because the ISA Fleet is the
strongest invader and its landings on Helghan drain Helghast support. Defending Helghan
harder and cheaper home landings did not change it.

### 2026-11-29: Killzone Extrasolar War K9, more income (one 100-game batch, the last at that size)

Mines on ore seams, salvage yards, extractors that earn credits, the War exchange, home worlds
that start developed (bigger bases, barracks and an exchange, worked mines and farms) and one
amenity per 4 citizens. Starting income goes from about +3 to +8 or +9 credits a turn.

| | Sides (ISA / Helghast / stalemates) | ISA share of decided | Decided before time (support / bases) | Home world invaded |
| --- | --- | --- | --- | --- |
| Before (weariness and the home push) | 64 / 34 / 2 | 65% | 46 (18 / 28) | 23 |
| With the new income | 39 / 59 / 2 | 40% | 40 (16 / 24) | 18 |

Kept: it is Matthew's design (money for the war), and nothing broke (0 refused orders). The
balance swung from the ISA to the Helghast, about as far the other way; Helghan's three bases
gain the most (petrusite extractors now pay, and Stahl starts with its refinery). From here on
batches are 10 to 20 games (CLAUDE.md).

Then two fixes (engineers on a live front dig works before building mines, theatre weight
economyOnFront 0.5; home bases' mines never placed over petrusite or fuel), checked over 10
games: no refused orders, ISA 7 / Helghast 3, 7 of 10 decided before time (6 by bases, 1 by
breaking the enemy's will), average 73 turns. Ten games is too few to read the side balance.

### H4: chasing period goals (test theatre, 600 BC, 6 civs, 20 games each, seats swapped)

The computer now reads its own period goals each turn (src/ai/planners/goals.js): a civ its
goals name needs less of an edge for war, a goal city is marched on first, a site in a goal
region scores more, and goals raise the production categories they need (wonders, gold,
settlers, the army) and the number of traders. Control: rules-dev/ai/no-goals.json (goal
weights neutral). The simulator now also reports period goal points per seat.

- Goal weights warPull 1.4, cityPull 6, categoryBoost 1.5, extraTraders 1, siteRegion 3:
  challenger won 11 of 20 (55%, not above the bar); goal points per seat 1.95 against 1.82.
- Goal weights warPull 2, cityPull 10, categoryBoost 2, extraTraders 2, siteRegion 6
  (rules-dev/ai/goals-strong.json): challenger won 12 of 20 (60%), kept; goal points per
  seat 1.95 against 1.93. 0 refused commands.

Twenty games is a weak test here: the test theatre's goals are rough and favour Egypt (16 of
20 wins) and Greece, so who wins says more about the civ than the AI. The goals are measured
properly with the real Mediterranean goals in H5.

### H5: the Ancient Mediterranean (8 civs, 11 minor powers, 600 BC to 30 BC; 20 games each, seats swapped)

Playing the new theatre showed Rome and Carthage stuck on one city all game. Three causes, each
fixed behind a data switch and measured against the old way:

- **Scouts explore rather than guard** (military.scoutsExplore; a dug-in scout also wakes once
  there is new ground): base game 10 of 20 (50%, no harm), theatre 13 of 20 (65%). Kept, on in
  the base game too (rules-dev/ai/scouts-explore.json against scouts-guard.json).
- **Sleeping settlers and builders look again each turn** (economy.wakeCivilians): base game 8
  of 20 (40%), theatre 13 of 20 (65%). Kept for the theatre only (its own ai/weights.json); off in
  the base game (rules-dev/ai/civilians-wake.json against civilians-sleep.json).
- **The first city on the true start** in a theatre, and the Numidian cavalry (Carthage's scout)
  needing no technology: no switch, as they only apply in theatres.

0 refused commands in every batch. Balance of the goals follows in the CHANGELOG and below.

Goal balance (20 games a batch, 8 computer civs, each change on fresh seeds; wins out of 20):

| Batch | Rome | Carthage | Greece | Macedon | Persia | Egypt | Gauls | Scythians |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| First goals (8 games) | 0 | 0 | 0 | 0 | 0 | 4 | 1 | 3 |
| Home goals, AI fixes | 0 | 0 | 6 | 1 | 0 | 1 | 8 | 2 |
| Rebalanced | 3 | 0 | 4 | 0 | 0 | 3 | 6 | 4 |
| Carthage, Macedon, Persia eased | 2 | 6 | 4 | 1 | 0 | 2 | 2 | 3 |
| Four trade routes, Persia bonus 450 BC | 1 | 4 | 5 | 2 | 0 | 1 | 4 | 3 |
| Persia: Mesopotamia, homeland eased | 2 | 9 | 0 | 0 | 8 | 0 | 0 | 1 |
| Persia bonus 350 BC, Carthage trade 1 point | 2 | 4 | 1 | 0 | 11 | 1 | 0 | 1 |
| **Persia bonus 380 BC (committed)** | 5 | 4 | 3 | 0 | 5 | 0 | 2 | 1 |

The committed version has no civ over twice the average (5 is the limit with 2.5 the average),
and every civ has won in some batch, but in the last one Egypt and Macedon did not. Goal points
cluster around 3, so many games are decided by the tie-break (the usual score), which favours
the largest empire; that, not the goals, is what swings Persia between 0 and 11 wins. Next
lever: a tie-break that does not reward sheer size, or goals worth uneven amounts.

### H6 sanity run: Medieval Europe (5 games, 11 AI civs, sides rotated)
`npm run sim -- --mods base-ancient,earth-maps,theatre-medieval-europe --players 11 --games 5 --quiet`
- 0 refused commands, 0 NaN, 0 crashes; slowest round about 16 seconds.
- Every game ended in a historical victory, spread over five different winners (Byzantium, Castile, France, Hungary, Scotland).
- Goal points per civ: Scotland 3.4, Castile 3.0, Hungary 2.8, Byzantium 2.4, Norway, Poland and Rus 2.0, France 1.6, Seljuks 1.2, HRE 0.4, England 0.0.
- England's 0 was a paper fault, not an AI one: its homeland goal also asked for most of Wales, which starts as a Welsh minor power, so it was the only homeland goal that needed a conquest. Now three quarters of England alone (early bonus before 1100); Wales moved into the hard goal as an alternative to beating France. No AI change.

### H7 sanity run: East Asia (5 games, 10 AI civs, sides rotated)
`npm run sim -- --mods base-ancient,earth-maps,theatre-east-asia --players 10 --games 5 --quiet`
- 0 refused commands, 0 NaN, 0 crashes; slowest round about 14 seconds. Every game ended in a historical victory (Gojoseon 3, Wei 2). No empire was proclaimed, as it should be rare.
- Goal points per civ: Wei 5.8, Gojoseon 5.0, Wa 4.0, Xiongnu 3.0, Qi 2.8, Chu 2.4, Hann and Zhao 2.0, Qin 0.8, Yan 0.4.
- Four paper faults, fixed in the goals (no AI change, no rerun): "win fifteen battles" was met in every game by Wei and the Xiongnu, so it is now thirty; Gojoseon's two trade routes (with an early bonus) were met every game, now three and no bonus; Yan's homeland goal also needed Liaodong, contested with Gojoseon from the start (England's fault in H6), so Liaodong is now its middle goal and the eastern steppe goal is gone; Qin's homeland asked for three quarters of Guanzhong, now most of it.

### Districts D5 sanity run: the Extrasolar War (5 games, seeds 1000 to 1004)

`node tools/sim.mjs --war --speed standard --games 5`, against the same 5 seeds on the rules
before D5.

| | Before D5 | After D5 |
| --- | --- | --- |
| Errors | 0 | 0 |
| Side wins (0 to 1) | 4 to 1 | 4 to 1 |
| Victory types | support 1, territory 2, time 2 | territory 1, time 4 |
| Average length | 70 turns | 103 turns |
| Landings per game | 12 | 22 |
| Home world invaded | 0 of 5 | 1 of 5 |

No errors and no change to the side split. Wars now run longer and more often reach the time
limit, most likely because the computer spends production on its new districts; D7 (city plans
and weights per goal) looks at this.

### Districts D7: city plans (ai-v13; 5 games each, seeds 1000 to 1004)

District measures, 4 AI players, small continents, standard speed, to turn 150 (a measuring
script beside the simulator, as the plan's targets are not in its report):

| | ai-v12 | ai-v13 |
| --- | --- | --- |
| Specialty adjacency (districts with adjacency rules) | +2.14 | +2.16 |
| Districts per city | 1.41 | 1.75 |
| Cities at their housing cap over 30 turns, per game | 11.2 | 6.2 |
| Wonders built per game | 0.8 | 1.4 |
| Refused commands | 0 | 0 |

`npm run sim -- --games 5` (quick): both 0 errors and 0 stalled; victories science 1, score 2,
religious 2 (was science 1, score 1, religious 3); average victory turn 196 (was 166); slowest
round 739 ms (was 534 ms, the planning). `--war --speed standard --games 5`: 0 errors, side split
4 to 1 as before, 103 turns on average as after D5.

Plan targets: adjacency at least +2 is met. No city at its cap for over 30 turns is not yet met
(see DECISIONS, Districts D7).

## Open problems

- **Conquest wins 0%.** Every other range is met. Since ai-v12 conquest AIs take cities and
  knock rivals out, but holding all four original capitals by turn 220 at Quick speed has not
  happened yet. Ideas for later phases: a later turn limit at Quick, or conquest-minded AIs
  making peace with distant rivals to focus on one neighbour at a time.
- **Killzone Extrasolar War: the ISA wins 65% of decided wars; capitals never fall.** With war
  weariness and the home world push, 46% of wars are decided early (support and bases) and home
  worlds are invaded in 23%. The ISA Fleet out-invades the Helghast Navy; the next lever is the
  Navy's strength in space (ship costs or the Navy's fleet AI). No side has yet taken all
  three enemy capitals.
- **(Earlier) Killzone Extrasolar War: support and capitals victories never happen; home worlds are
  almost never invaded.** After the K4 traits 38% of wars are decided by holding bases and the
  side balance is 57% / 43% (target 45 to 55%). War support only drifts upward (propaganda
  every round, battles roughly even), so nothing pushes a side towards 0; and the computer
  invades outposts, not home worlds. Ideas: war weariness (support drains each round for the
  side holding fewer bases), and a council or ambition push towards the enemy home world.
- **(Earlier) Killzone Extrasolar War: bases fall, but no war is decided before time.** With every
  faction shipping its own army, besieged bases weakening and the war won by holding 7 of
  10 bases, the balance is close (41% / 59%) but every game still ends on time: a base falls
  around turn 100, and a side needs two of them held together for ten turns.

### K11 sanity run: the Extrasolar War on its new worlds (5 games, seeds 1000 to 1004)

`node tools/sim.mjs --war --mods base-ancient,killzone-war --speed standard --games 5 --seeds 1000-1004`,
against the same seeds on the rules just before K11.

| | Before K11 | After K11 |
| --- | --- | --- |
| Errors | 0 | 0 |
| Side wins (0 to 1) | 4 to 1 | 4 to 1 |
| Victory types | territory 1, time 4 | time 5 |
| Average length | 103 turns | 120 turns |
| Landings per game | 22 | 26 |
| Home world invaded | 2 of 5 | 0 of 5 |
| Slowest AI round | 633 ms | 1,152 ms |

No errors and the same side split. The home worlds are now whole planets (56 by 36 instead of 36
by 24) with their bases further apart, so landings rise but invasions that take a home base fall
and every game reaches the time limit. AI rounds are slower with the bigger maps but stay near a
second at worst. No AI tuning was done; the invasion rate is the thing to watch in play.


## Frontier Strike: bots on terrain (Dec 2026)

Not tuning: a change of how bots find their way, needed because maps now have height. Bots plan
over up to three standing places per tile (ground or a block top, and up to two decks), linked by
walking (up 0.45 m, down at most 3.4 m so they never take fall damage), jumping onto anything up to
1.4 m, and ladders. Defending bots now take a roof, upper floor or ledge with a view of the point
half the time (bots.json brain.perchChance). One fault fixed on the way: the route search stored
costs at single precision and skipped places whose rounded cost looked stale, which left whole
areas with no route (the Legion's base could not reach point A on the colony). Costs are now kept
at full precision; a test checks every point can be reached from both bases on every map.

Runs (one game each, 10 a side, Veteran, 6 minutes):

| Map, seed | Tickets left (Legion, Coalition) | Kills | Notes |
|---|---|---|---|
| Ridge, 7 | 158, 176 | 93, 99 | roofs, ravine and tunnel all used |
| Ridge, 3 | 233, 135 | 77, 63 | |
| Ridge, 11 | (earlier build) | | no errors |
| Colony, 7 | 29, 195 | 109, 117 | ticket gap from point holding; kills even |

No errors, no soldier left inside a wall, and kills even across sides.

## Frontier Strike medic bots (Dec 2026)

Medic bots now put revives first and smoke a wounded ally under fire (brain.medic in fps/rules/bots.json). Sound on paper (a revive saves a ticket and a teammate; smoke blocks the sight lines that made revives suicidal). Checked with staged scenes in test/fps/sim.test.js (a quiet revive, and smoke then revive with an enemy 30 m away) and the existing bot matches on every map in both modes (no errors, matches finish). No further tuning.

## Frontier Strike: bots at night (Dec 2026)

Not tuning: bots now switch on torches at night (bots.json brain.torchChance 0.6, decided each life) and throw flares near points when nothing is in sight (flareChance 0.02 a think). Their sight follows the condition (conditions.json sightMul) with lit soldiers seen at full range. Checked with one 3 minute night match on the refinery, 10 a side, in the tests: torches carried, flares thrown, more than 15 kills, no errors.

## Frontier Strike: bots use cover, fall back, flank and flush out (Dec 2026)

New behaviour, not tuning (bots.json brain: coverChance 0.7, coverRange 7, coverMinDist 9, retreatHp 35, flankChance 0.35, flankOffset 16, grenadeCoverMul 3). A bot in a gunfight further than 9 m looks for a standable spot within 7 m with cover 0.6 to 1.4 m high (or a window sill) between it and the enemy and a clear line over it, moves there facing the enemy and crouches; the rules' peeking does the rest. Runs (one game each, 10 a side, Veteran): outpost 2 minutes, bots in fights spent 13 to 21% of the time in cover with no errors; colony seeds 3, 7 and 11 played out with even kills (85 to 116, 106 to 125, 117 to 131).

To look at: on the colony the Coalition finished ahead on tickets in all three games while kills stayed even, as it also did in one earlier game before this change, so it is not caused by it. The map is turned round for fairness, so the cause is probably in how points are reached (the raised platform at B) rather than the rules. Worth a look with Matthew before changing anything.

## Frontier Strike: aiming takes time (Dec 2026)

Not tuning, a rules change that also applies to bots: spread now moves from hip to aimed over the aim time (220 ms by default; machine guns about 320, pistols 160; big optics up to 1.6 times longer). Bots that aim and fire straight away are a little less accurate on their first shot, which is in line with the earlier wish for bots that are less punishing.

Checked with 5 Search and Destroy games on the outpost (6 a side, Veteran, seeds 1 to 5) before and after. All 5 finished both times. How rounds ended (wipe, bomb, time, defuse) stayed spread in a similar way, with the usual variation between seeds. The test seed was moved from 4 to 1, because seed 4 now happens to end every round by a wipe.

## Frontier Strike: aim drift and breath (Dec 2026)

Aim drift (0.003 radians at its widest standing still) makes long shots a little less certain for everyone. Bots hold their breath beyond 30 m, as a careful player would. Five Search and Destroy games on the outpost (6 a side, Veteran, seeds 1 to 5) all finished. Rounds ended by wipe-outs, bombs, defuses and time in a similar spread to before. The test seed moved from 1 to 2, because seed 1 now ends every round by a wipe-out.

## Frontier Strike: Colony balance check (Dec 2026)

**The question:** earlier runs had the Coalition ahead on tickets on the Colony with even kills.

**On paper:**
- The map is fair by construction. Every layer (blocks, decks, walls, ladders) matches when turned round. The two bases are the same distance from every point. Points A and C swap when the map is turned, and B sits in the middle.
- So the lean could not come from the layout. The likeliest cause was the route-cost fault fixed earlier, which left the Legion's base with no route to point A.

**5 games before any change** (10 a side, Veteran, 6 minutes, seeds 1 to 5):

| Seed | Tickets left (Legion, Coalition) |
|---|---|
| 1 | 155, 124 |
| 2 | 222, 0 |
| 3 | 20, 212 |
| 4 | 153, 160 |
| 5 | 201, 104 |

Kills were close in every game, and the side lean is gone. The real fault was snowballing: in two games one side held every point all game. The side that held a point kept spawning on it right on top of the attackers, so a point under attack could never fall.

**Fix (sound on paper):** modes.json conquest spawnSafeRange is 20. You cannot spawn at a point you hold while an enemy is within 20 m of it. Battlefield and the large battles plan's squad spawns use the same idea.

**5 games after** (same seeds):

| Seed | Tickets left (Legion, Coalition) |
|---|---|
| 1 | 119, 126 |
| 2 | 149, 162 |
| 3 | 55, 211 |
| 4 | 212, 36 |
| 5 | 183, 79 |

- Three games got closer. Seed 2 went from a 222 to 0 whitewash to a close game with a comeback.
- One game got more one-sided (seed 4).
- Neither side leads overall (Legion 3 wins, Coalition 2).
- There were no errors and no obvious harm, so the change is kept.
- One thing still to watch: whoever takes B first still tends to win, because B is high ground in the middle.

## Frontier Strike: recoil (Dec 2026)

Recoil climbs the aim by 0.45 degrees times the weapon's kick per shot (game.json soldier.recoil); bots pull back 70% of it (bots.json brain.recoilComp). On paper: single shots and short bursts are unchanged, long sprays drift, which favours bursts and controlled fire for everyone. Two Colony Conquest games (10 a side, Veteran, seeds 1 and 2): no errors, kills 114 to 125 and 112 to 109, the same range as before, so bots are not made noticeably weaker or stronger.

## Frontier Strike: recon drone (Dec 2026)

**What bots do with it:**
- Marksmen and officers who carry the drone launch it when quiet (brain.droneChance 0.03 per think).
- They fly it straight to the nearest point their team does not hold and hover there.
- They shoot at enemy drones only when no soldier is their target.

**First check (two Colony games):** every bot drone was shot down (5 of 5 and 3 of 3). Bots fired at drones from 45 m, but a drone only marks enemies within 28 m, so it drew fire before it could do its job.

**Fix, on paper:**
- Bots now shoot at drones only within 25 m (brain.droneRange), which is inside the drone's 28 m marking range. A drone gets to mark the defenders before they open up on it.
- Drone health went up from 30 to 50 (two to three rifle hits).
- Players can still shoot a drone from any distance.

**After:** one more game. No errors. Drones are still shot down over enemy points, which is the intended counter, after they have marked.

## Frontier Strike: enterable buildings on Colony, Refinery and Outpost (Dec 2026)

Map change, not tuning. One Conquest game on each map (10 a side, Veteran, seed 1): Refinery 149 to 148 tickets, kills 134 to 146; Outpost 159 to 188, kills 107 to 116; Colony 110 to 196, kills 99 to 124 (the side that took B first, as before). No errors, every point reachable from both bases (the route test), window cover on every floor (the window test). The Search and Destroy test now plays up to three seeds until it has seen two kinds of round ending, because a single seed's ending changed with every map or bot change.

## Frontier Strike: Blight (Dec 2026)

**Waves on paper:** a wave is 6 plus 3 per wave number, at most 18 at once. Each wave they get 8% tougher and 2.5% faster, up to 1.35 times.

**Speeds:**
- Shamblers walk at about 2.3 m/s, well under a soldier's 4.2.
- Runners move at about 5.9 m/s, faster than walking and slower than sprinting.
- Bloaters move at about 1.9 m/s.

**Bloaters:** 1.8 times health. They burst for 70 within 3.5 m, so you shoot them before they arrive.

**Shop prices:** set against cash of 50 to 100 a kill and 100 a held wave. Ammo or health costs about two kills; a sentry costs about ten.

**Squad-only check (four bots, no shopping), one run per map, seed 1:**
- Colony reached wave 8 with 145 kills.
- Outpost reached wave 8 with 152 kills.
- Refinery reached wave 7 with 120 kills.

**Fixes during the check:**
- Refinery first stalled on wave 4, because a blighted one came in where it could not get out. Edge spots now come from a flood fill over open ground from the squad's base.
- Any blighted one kept more than 20 m from everyone for 45 s comes in again elsewhere.
- A blighted one that climbed onto a roof over its prey now goes for the nearest boarded door or window instead (brain.blight.siegeRange and siegeMs).

## Frontier Strike large battles (Dec 2026, branch fps-large-battles)

- Squad bots: members follow their squad leader's point three times in four (bots.json brain.squad). Checked in test/fps/squads.test.js (16 a side on Broken Ridge, 90 s: more than half the followers on their squad's point at any moment, exact replay).
- Thinking tiers and route hand-out (brain.thinkTiers, newFieldsPerTick, maxFields): timing only, checked with tools/fps-bench-large.mjs on the 384 x 240 m test battlefield (32 a side: average bot time down about a fifth, worst tick from 400 to 790 ms to 30 to 50 ms).
- Breakthrough: one run of 5 bot games at 10 a side (Broken Ridge twice, Colony, Outpost, Refinery): attackers won 4, defenders 1, 3.5 to 15 minutes. No tuning; the last sector is hardest on small maps because it sits by the defenders' base, which the large map layout fixes.
- Halvard Valley grey box (15 Dec 2026): bots break off a fight and head back after 2 s outside the battle area (brain.oobReturnMs) and drop flanking detours that lead outside it; large-map routes (brain.largeRoutes). One run of 4 games at 32 a side (tools/fps-bench-halvard.mjs 1500 32 with seeds 1 and 2): Conquest, Legion won both (342 s and 494 s); Breakthrough, the attackers reached sector 4 both times with 155 to 165 lives left and ran out of time; 6 to 7 bots a game died out of bounds; none drowned; no errors. No tuning yet (the next stage, after Matthew has walked the map).
- Halvard out of bounds (15 Dec 2026): bots outside their side's area head for the nearest spot oobMargin (15) metres inside it. Fault found by tracing one 32 a side Breakthrough (seed 1): 6 defenders died out of bounds, stranded when a sector fell or deployed on beacons behind the front. After the fixes (fall-back countdown, no out-of-area spawns, the return goal) the same game had none, and the attackers won in 19 minutes. Further single games: small Conquest 10 a side (seeds 1 and 2, one win each, to the clock), Conquest and Breakthrough at 32 a side (seed 3: Coalition won Conquest in 8 minutes; attackers won Breakthrough in 22 minutes with 152 lives left). No tuning numbers changed.
- Halvard set pieces (15 Dec 2026): one run of 2 games at 32 a side (tools/fps-bench-halvard.mjs 1800 32 4): Coalition won Conquest in 538 s; the defenders held Breakthrough in sector 4 to the 28 minute clock, the attackers down to 57 lives. No out-of-bounds deaths, none drowned. No tuning.
- Halvard town detail (15 Dec 2026): bots' routes through a wall opening need 0.8 m of width (nav.js bodyHalf 0.4; a soldier is 0.7 m across). One run of 2 games at 32 a side (seed 5, 15 minutes each at most): Coalition won Conquest in 608 s; Breakthrough reached sector 3. One bot drowned stepping off the reservoir shore, which found the deep-water fault fixed in this change; replaying that game afterwards, nobody drowned. No tuning.
- Halvard terrain pass (15 Dec 2026): one run of 2 games at 32 a side (seed 6, 15 minutes at most): Legion won Conquest in 578 s; Breakthrough reached sector 3, attackers with 207 lives. No out-of-bounds deaths or drownings; bots ran about 0.3 ms a tick. No tuning.
- Squads in every mode (16 Dec 2026): members follow a living leader in formation (bots.json squad.slots, spreadOnObjective 1.8, regoal 3 m), leash 22 m unless the enemy is within 12 m, redeploy on the leader 70% of the time; followChance raised to 0.9 for a human leader's orders. One run (seed 9, 5 minutes each): squad mates' median distance from their leader 7.6 m in Team Deathmatch on Colony (rest of the team 11.2 m), 28.7 m in Conquest on Halvard at 32 a side (rest 172 m), 22 m in Breakthrough on Halvard (rest 141 m; reached sector 3 in 5 minutes). With an idle human player first contact on Outpost came at 9 to 17 s (5 seeds) against 6 to 12 s before, since the player's own squad waits with them. No tuning numbers changed.


## Difficulty as skill (Dec 2026)

- Balanced on paper first: each level's aiSkill (difficulty.json) only moves existing weights in one direction (bolder, sooner, more cities, more builders going up; more defenders and a bigger edge before war going down) plus the new focusFire, runawayPull, humanWarNeed and coalition levers. Prince is unchanged.
- Check: rules-dev/ai/skill-deity.json (Deity's weights) as challenger against the committed weights, small map, quick speed, seeds 1000 and 1001, seats swapped: 4 games, 0 refusals, 0 NaN, 0 crashes. Deity's seats won 1 of 4 (a religious win at turn 138); the others were science and score wins by the plain weights.
- Reading: in AI-only games on small maps the extra aggression costs as much as it gains, since every rival also wants war and science or score decides. Four games say nothing statistically; the levers are about how the AI plays against a human (mustered attacks, focus fire, ganging up on a runaway player, harder bargains), which the simulator cannot measure. Matthew's play is the real test; if Deity feels weak, the first things to raise are musterUnits and focusFire, and the first to lower is runawayPull.

## December 2026: wars need a casus belli

The military planner skips targets with no real casus belli. Sound on paper (Matthew's rule: no war without a reason). Checked with the existing AI test suite (full Small Quick AI games to a victory, no refused commands): all pass.

## December 2026: upgrades, formations, access, clans, archaeologists

- New AI steps, each sound on paper: upgrade the strongest old unit at home while gold stays twice the reserve; join pairs of the same unit into corps and armies when the civics allow (always a gain, the merged unit is stronger and costs one upkeep); send delegations and embassies to civs that would receive them (read from their opinion of us, so no refused commands); bribe a clan camp near home when gold allows; Great Generals and Admirals ride to the strongest of their own troops; one archaeologist while there are known sites and artifact slots, digging the nearest site it may.
- Check: the AI test suite (full Small Quick AI games to a victory, Witcher 150-turn games, the large-map timing test): 37 passed, 0 refused commands, 0 NaN. The first run showed delegations refused by civs that disliked the sender; the AI now checks their opinion first.

## December 2026: Over the Top: 1815, the French division commander

The French AI now plans by objectives (garrison the nearer buildings, take the places beyond in pairs, refit when badly hurt, move idle batteries up, charge only men caught in the open). Sound on paper; checked with 4 battles on Easy in headless Chrome, on four different generated fields:
- British given no orders, 5 and 6 minutes: no errors; the French took every place and led on points, as they should against a commander who never comes forward. This also showed French regiments attacking one at a time and the Guard released by routs that were only temporary.
- A scripted British commander who garrisons the three nearest buildings and stands two battalions beside two of them, 25 minutes, run twice (before and after the fixes below): no errors, no NaN. The first run stalled when a contested chateau stopped scoring for 19 minutes, and the French lost five regiments in their first attacks. After the fixes (a place stays with a side that garrisons all its buildings, French pairs wait for each other, hurt regiments refit, the Guard comes when three regiments are spent), the second run was a close fight for the farms over the full 25 minutes, with points 64 to 86 to the French, who held the village the script never contested.

## December 2026: Over the Top: 1815, skirmish size and storming garrisons

The skirmish (a brigade each) reuses the division commander unchanged. Two faults showed up in a 15-minute scripted skirmish on Easy: the French traded fire with a British garrison indefinitely (walls cut hits to a third, so it never weakened enough to trigger a charge), and a regiment that had routed and rallied lost its garrison order and stood still. Fixes, sound on paper: after about 40 seconds of firing at a garrison a regiment with morale above 60 storms it, and a stalled garrison order is re-issued. Rerun (one 15-minute skirmish on Easy, another new field): no errors; the French grenadiers stormed and took back the chateau, and the French won on points 15 to 5 against a script that never contested the farm they held.


## December 2026: Over the Top: 1815, towns, ranging guns and drafts from buildings

No AI code changed. The commanders were checked on the new grounds because towns change their choices: batteries now
rate a garrison at 0.7 of a target in the open (was 0.4) and stick with a target they have the range of, and foot
drafts come out of held buildings. Three AI-against-AI games in the preview (Normal), one run:
- town, seed 4242: the British division broke after 6 minutes in close street fighting (points 19 to 12 for the British).
- countryside, seed 4242: full 25 minutes, British win on points 100 to 50; 12 batteries ranged in; no errors.
- town, seed 99: French division broke after 20 minutes; five town blocks knocked to rubble, others holed and burning;
  10 drafts fell out of buildings and 14 marched from the field edge; 15 batteries ranged in.
No page errors. Town battles are bloodier and more often end in a break than on points, which suits close ground;
worth watching, not a fault.

## December 2026: AI commanders for the player, grand battles (both battle games)
One run of four games (no AI tuning numbers changed; the commanders reuse the enemy AI):
- 1815 grand, seed 777, every British group under an AI commander (attack, hold, defend, two supporting), 15 minutes:
  no errors, British held their places and lost 3 of 26 units, points 54 to 65 at 15 minutes.
- 225 BC grand, seed 777, all three groups under commanders: the Gauls broke after 10 minutes, Roman losses 129 men,
  Gallic 413.
- Preview, 1815 grand, seed 99: the French army broke after 6 minutes. Preview, 225 BC grand, seed 99: the Gauls broke
  after 6 minutes. Both quicker than the smaller sizes: worth watching, not a fault.

## December 2026: contact means melee
No AI numbers changed. Two preview games as a check: 1815 battle, seed 4242, French broke after 6 minutes (British
losses 102, French 169); 225 BC skirmish, seed 4242, Gauls broke after 7 minutes. No errors.

## December 2026: Over the Top: 1815, the dead (Hold until dawn and Fight the undead)
The dead have a commander of their own (deadAi: march on the nearest enemy, charge from 120 paces). Seven single games,
each its own run, British left standing where they began (a player who does nothing):
- Hold until dawn, battle, seed 777, normal, day skipped, both sides by the AI: British lost 48 of 218 by dawn. The AI's
  British went in with the bayonet, so melee did most of the killing. A second try the same way: the same.
- Hold until dawn, battle, seed 777, normal, full day: the passive British lost no one by day (the French took the
  places instead) and 45 of 218 at night. Roundshot killed 40 per cent of the dead (12 men a ball); cut to 9 men and a
  15 per cent wider path. The dead now rise between the ridges, not behind the French one.
- After that, day skipped: 98 of 218 lost by dawn (45 per cent), the last wave nearly through. Kept.
- Fight the undead, battle, seed 4242: the dead broke in 2 minutes with no rising. With rising (1.4 a man) in 3 minutes;
  at 2.3 a man, after 4 minutes, the passive British down from 218 to 109. Kept: a real player should do better.
No errors in any game.
