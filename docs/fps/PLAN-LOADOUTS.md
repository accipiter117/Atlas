# Frontier Strike: class loadouts plan (not live)

Status: live, Dec 2026. The recon drone and anti-armour launcher are deferred.

## The idea

Ghost War style loadouts: you pick a class, then within it a main weapon from a short list made for that class, a sidearm, one gadget and two perks. Each class keeps its identity (a Gunner always carries a machine gun, a Marksman a long gun) but you can tune how it plays. Loadouts are saved per class and chosen on the menu or the deploy screen after a death.

References:
- Wildlands Ghost War: 12 classes in Assault, Marksman and Support groups, each with its own weapons, perks and customisation ([PC Gamer](https://www.pcgamer.com/ghost-recon-wildlands-ghost-war-team-deathmatch-mode-will-go-live-in-october)); each role has a special ability and perks ([Game Informer](https://www.gameinformer.com/b/features/archive/2017/10/17/ghost-recon-wildlands-ghost-war-pvp-mode-carves-its-own-niche.aspx)).
- Breakpoint's Ghost War: four classes, about 30 perks, three equipped at once ([Game Informer](https://www.Gameinformer.com/preview/2019/08/19/breaking-down-ghost-war-20)).

## Classes (six)

| Class | Main weapon options | Sidearm options | Class ability (fixed) | Gadget options |
|---|---|---|---|---|
| Rifleman | Assault rifle; Battle rifle (slower, hits harder, semi); Carbine (quick handling, shorter range) | Service pistol, Machine pistol, Revolver | Frag grenades (2) | Smoke grenade, Impact grenade |
| Gunner | Drum machine gun; Belt-fed machine gun (heavier, harder hitting, slow to aim); Assault machine gun (lighter, 60 rounds) | Service pistol, Machine pistol | Brace: steadier crouched or prone (passive) | Ammo crate, Smoke grenade |
| Marksman | Marksman rifle (semi); Bolt rifle (one shot to the head or chest at any range, slow); Suppressed marksman rifle (does not show on the minimap) | Service pistol, Revolver | Scope | Proximity mine, Recon drone (later, using the Pacific drone sprite) |
| Medic | Submachine gun; Personal defence weapon (bigger magazine, less damage); Compact shotgun | Service pistol, Machine pistol | Heal pulse | Revive kit (needs the downed state, below), Smoke grenade |
| Engineer | Combat shotgun; Submachine gun; Carbine | Service pistol | Ammo drop; counts double on points | Deployable sandbag wall (one tile of cover), Anti-armour launcher (for vehicles later) |
| **Officer (new)** | Carbine; Burst rifle (three-round bursts) | Heavy pistol, Service pistol | **Rally**: plant a beacon your squad can deploy on (one at a time, destroyed if an enemy stands on it) | **Recon ping**: shows enemies in a cone on the minimap for 5 seconds; or **Command aura**: allies within 10 m reload 15% faster |

Officer sprites already exist: `ironlegion-officer` (and `ironlegion-officer-pistol`) for the Legion, `commonwealth-officer` and `directorate-officer` for the Coalition. The Legion medic currently borrows the officer sprite; it needs its own Sprite Forge unit (a field medic with the crimson armband), so until then the Legion medic would use `ironlegion-special-ops` as a stand-in.

## Perks

Two slots: one from the general list, one from the class's own list. Each perk is worth about the same on paper (roughly a 10 to 15% edge in one situation).

General: Quick hands (reload 20% faster), Fast swap (switch weapons 40% faster), Extra magazines (+1 magazine for each weapon), Thick skin (health tops up to 75, not 60), Field dressing (top-up starts 2 s sooner), Light step (bots hear you at half the distance), Ghost (firing does not show you on the enemy minimap), Sprinter (+8% sprint speed).

Class perks (three each), for example: Rifleman: Grenadier (+1 grenade), Steady hands (10% less spread when moving). Gunner: Belt feed (reload 25% faster), Suppression (your bullets passing close make bots' aim worse for a second). Marksman: Hold breath (aim stays still for 3 s while aiming), Spotter (your hits mark the target on the minimap). Medic: Quick recovery (heal pulse 25% shorter cool-down), Combat medic (+15% speed after healing). Engineer: Sapper (captures count three times), Scavenger (pick up ammo from fallen soldiers). Officer: Commander (+1 rally beacon), Inspire (allies near you top up 25% faster).

## How it is built (Atlas rules: data, not code)

1. **Data**: `fps/rules/loadouts.json` lists each class's weapon, sidearm and gadget options and its perk list; `classes.json` gains the new weapons; perks are generic modifiers (`reloadMul`, `switchMul`, `spreadMul`, `regenCap`, `regenDelayMs`, `hearMul`, `extraMags`, `minimapOnFire`, `sprintMul`, `captureWeight`, `charges`). The rules apply modifiers when a soldier spawns, so adding a perk is data only.
2. **Rules**: the deploy command carries the loadout (`{ classId, weapon, sidearm, gadget, perks }`), checked against `loadouts.json`. New mechanics: Rally beacon, Recon ping, smoke (blocks sight lines for bots and players), mines, the deployable sandbag wall (changes a tile's height for the match, so cover and peeking work on it), and a **downed state** for Revive (10 s bleed-out; a medic holding E for 2 s revives at 40 health).
3. **Screens**: a Loadout screen from the menu and the deploy screen: classes down the left; weapon cards with bars for damage, rate of fire, range, handling and magazine; sidearm, gadget and two perk slots. Saved per class in the browser. "Deploy" uses the saved loadout.
4. **First-person models** for every new weapon, built like the current ones.
5. **Bots** pick from a few preset loadouts per class (weighted), so the enemy uses the same choices.
6. **Balance on paper first**: a table of time to kill at 10, 25 and 50 m for every weapon (as for the current five), each weapon better than the others in its class at one range or role, then headless duels (at most 5 match runs) as a sanity check.
7. **Tests**: every loadout in the data is valid; invalid loadouts are refused; each perk changes only what it says; the Officer's beacon spawns the squad; the downed state and revive work; determinism.

Later, not in this plan: unlocks and levels, weapon attachments, cosmetic skins.

## Decisions (Matthew, 14 Dec 2026)

- Loadouts are built before the terrain work.
- Every weapon, gadget and perk is free from the start (no unlocks).
- Yes to a downed state: medics (and bot medics) revive.
- The Officer gets all three: Rally beacon, Recon ping and Command aura.
- First release leaves out the recon drone and the anti-armour launcher (no vehicles yet); they come later.
