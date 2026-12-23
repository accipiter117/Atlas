# Imperium

A game of politics and war in the late Roman Republic, built with Claude as a claude.ai artifact and published here as a standalone page.

Play it: https://accipiter117.github.io/Atlas/imperium/

- Hold two of the three pillars of power (the Plebs, the Senate and the Legions) to rise from private citizen to consul and dictator.
- Climb the Roman orders over generations: one man can rise at most two orders above his birth, so your heir finishes the climb.
- Build a private fortune from estates, ships and mines; buy, lend, blackmail and spy your way past rivals who play by the same rules.
- Fight turn-based battles on an inked hex field with weather, night, fog of war and hand-to-hand melee, or auto-resolve them.

## How it is built

The page is one self-contained `index.html` (all code inline, no build step at play time) plus its art: the parchment map (`map.jpg`), province rasters (`pid.png`, `pid2.png`), unit sprites from Sprite Forge (`units.png`, `units-mask.png`), portraits, scenery and the Cinzel and EB Garamond fonts (SIL Open Font Licence, from Fontsource).

Saves go to the browser's local storage on this page (the claude.ai version also saves to the artifact's own database). Export and import a save file from the menu to move a game between the two.

The source is assembled from separate modules in the Claude workspace; design notes and learnings live in the "Aggregate Game Detail" project (imperium-design-notes.md).
