# Changelog

## Dimfall: Sallow Market and the Dredger, gone over again (Jan 2027, on the bog's own page, not in the live game)
- Matthew's note: keep refining the two areas. This pass went round both, listed what looked weakest and put that right.
- Both places now share the same light. On the Dredger walls and machines throw shadows, deck by deck, lamps make a beam you can see in the smoke, and wet deck plates hold long streaks of neon.
- The Dredger outside: three great Good Fortune signs on the roof (one of them failing), more neon at the stern, smoke from the funnels, steam off the deck, and three searchlights going round over the water. The searchlights are only for show for now. They do not give him away.
- The Low Tide is dressed as a bar: pumps, hanging glasses, lamps over every table, a tall table to stand at, a dartboard, a wireless, coats on hooks and barrels.
- The clinic has a medicine cabinet, drips, a sink, a curtain and a trolley. The home has lit shelves, pictures, pans, books and firewood. The crystal shop has proper shelves of crystal, and its hatch no longer shows a strip of bare wall.
- Five more people: Dagg and Ulla at the tall table, Sorrel and Kit in the corners of the bar, and Finn waiting at the clinic.
- Sallow Market can be heard: low talk, a squeezebox in the Low Tide, the soup, a buzzing neon tube, the big wheel and water under the boards.
- The latest live game is merged into this page, so he can look down and see himself there too.
- Nobody is aboard the Dredger still, as asked.

## Dimfall: Sallow Market after dark (Jan 2027, on the bog's own page, not in the live game)
- Matthew's note: too bright, too many lights, each lighting too large an area. Make it more Blade Runner: darker and gloomier, with life still thriving in the shadows.
- The town now lies under a pall of its own smoke, so hardly any daylight gets down to the streets. The rest of the bog is as it was.
- Every lamp reaches about half as far, in a stronger colour, and walls, pillars and stacks throw shadows. Light stays down in the street and the buildings go up into the dark. Fewer lanterns, and a lot of dead bulbs.
- The boards are wet, and neon and lanterns lie in them in long streaks. Rain marks run down the white walls.
- New neon over the stalls and corners, some of it failing. Steam from the soup, the eel tanks and gratings in the deck.
- Five more people: Bram cooks the soup, Ise sells the cloth, Rook and Petch eat and talk, and Cass goes round the lamps.

## Dimfall: Sallow Market, lived in (Jan 2027, on the bog's own page, not in the live game)
- Matthew's note: more clutter at the market too. The Dredger's is a gang's mess. This is a working town's: goods, tools, washing and deliveries, all of it clean, mended and wanted by somebody.
- The market hall: a soup kitchen, a cloth seller, a bench for mending drones, racks of seedlings, a notice board, goods spread on mats, baskets and sacks round every pillar, and lanterns, eels, pans and washing overhead.
- The rest of town: each corner of the ring has its own trade, things hang on the rails, lights and washing run from post to post, every house has something outside its door, the dock is stacked with nets and eel traps, and loaded rafts are tied up on the water.
- More than 150 small things find their own places. Each must stand against a wall or a rail, and may only be put down if everybody can still get past.
- New clean blue and plum paint, so that nothing in town looks rusty.
- Plants on the floating market now rise and fall with the tide. They used to sink into their pots at high water.
- dimfall/dev/bog/town/bustle.js.

## Dimfall: the Dredger, lived in (Jan 2027, on the bog's own page, not in the live game)
- Matthew's note: it needs more clutter, because this is an industrial machine refurbished into a criminal hideout. So every room now has two layers.
- The machine, still showing: ducts, girders, chain hoists, valves, dials, control desks, warning plates and cable everywhere. A drive shaft turns in a cage in the middle of the card room with a drinks shelf round it, a great gear comes up through the floor under the window, the sump pump stands in the strong room, and the Purser sleeps on the old bridge with its desk, wheel and telegraph still in it.
- The hideout, on top of it: crates, tarpaulins, gun racks, open boxes of guns and bottles, money on pallets and a table to count it on, tool walls, shelves, mattresses, washing lines, eels hung up to dry, bin bags, beer, empties, paper and dog ends. Generators on deck feed the lights. The lookouts have a sandbag nest under a tarpaulin.
- For now there is nobody on board, so she can be explored in peace. One switch (`EMPTY` in `ship/syndicate.js`) brings the men back.
- The carpet is trodden bald and stained, and gone through to the deck plate in places. Rust has come through the lacquered panels and ceilings.
- Most of the big things are solid and high enough to crouch behind. All the ways through are as they were.
- String lights indoors are only for show: they do not make anybody easier to see.
- Furniture on a deck he cannot see is not drawn, so the ship costs about what it did before.
- dimfall/dev/bog/ship/clutter.js.

## Dimfall: more of the Dredger (Jan 2027, on the bog's own page, not in the live game)
- Things to use while sneaking, all on the action button he already has: a fuse board for the engine hall, the lower deck and the card room (the lights go out until somebody comes to see to them), a steam valve that fills the engine hall, a crusher the whole ship can hear, and slot machines that play a tune and draw people over.
- She has a sound of her own: the engines beat, the wheel groans, a music machine plays a slow tune in the card room, the tank bubbles. The engines and the music cover his footsteps, so loud boots are safest near them.
- Dressed from end to end: awnings, life rings, hose reels, hatches and bills along the walks, anchors at the bow, a water tank and cowls on the roof, velvet curtains, a roulette table, a golden eel in the lobby, portraits of the Purser, his framed receipt, eels that swim, pistons that move, a store room with Lunt's barrel in it, bunks and a dartboard for the watch.
- Two gamblers and a barman join the crew, which makes seventeen.
- The quiet way in is quiet again: the lamps on the wheel no longer give him away, and nobody stands over the conveyor.
- The swamp no longer borrows the city's far-off noises (dogs, trains, loudspeakers, arguments). It has wind, birds, groaning timber, wires and a bell.
- Smoke now shows in the bog. Before this, smoke grenades hid him there without anybody being able to see the smoke.
- Men behind walls are not drawn, and the crew do nothing while he is on the other side of the map. The view from the road went from 648,000 triangles to 412,000.
- dimfall/dev/bog/ship: dressing.js is the new furniture, tricks.js the sounds and the things to use.

## Dimfall: the Dredger (Jan 2027, on the bog's own page, not in the live game)
- The syndicate's base in the west, and the first enemy base of the bog. A mining ship, the Provident, rusted in where she stopped: two funnels, a tower crane, lattice masts, and a bucket wheel seventeen metres across that is still going round. Rust and rivets outside, red lacquer, gold and patterned carpet inside, because the men who run her now have money and no taste.
- Two ways on: the gangway at the stern, lit and watched, or round at the wheel end, up the spoil heap and along the old conveyor into the crusher, which nobody watches.
- Inside, over three decks: an engine hall two decks high with catwalks, cells, a guard room, a strong room, a lobby, a card room with a bar, slot machines and a wheel of fortune, and the Purser's suite on top with a plunge pool outside it.
- Fourteen men with clothes, guns, habits and lines of their own, led by the Purser. Built for sneaking: bright pools of light give him away, the dark side of the engine hall and the corners hide him, and they talk about things worth hearing.
- Three things to do there: take the Purser's key off his desk and open the strong room, find the cell keys and let out Lunt (Dunna's cousin), and carry Orrel's stolen crate home. Orrel pays 600 for it, Dunna pays 250, and Gratch will tell him about the back way. All on the button that already does such things. No key has been added or changed.
- It is all kept in his save, doors and prisoner included. Lunt turns up at Sallow Market afterwards.
- Trees are kept off the ship and off the line from the road to the wheel.
- dimfall/dev/bog/ship: parts.js is the pieces, dredger.js the ship, syndicate.js the men and the jobs. The town's kit (town/ground.js) now builds more than one place, with light worked out deck by deck. Small openings in the live game's files, with no change to how it plays: a place may say how lit a spot is, have its own squad, and give a boss his own title and mutterings.

## Dimfall: the people of Sallow Market (Jan 2027, on the bog's own page, not in the live game)
- Twenty Haggs, each with a name, a face, a voice and something to say. Weathered people with big noses, strong brows and red cheeks, in oilcloth and wool dyed heather, slate and plum, with the white shell and bronze of their houses turned into storm hats, collars, cuffs and creels.
- Three stallholders, a tea seller, the crystal seller, the mender, the medic, the barkeep, two drinkers, two on a bench, an old woman at home, a man fishing, two of the town watch on the gates, and four who walk about, stop at stalls and lean on rails.
- He can talk to all of them with the game's own talking, and trade with four: Hask (goods), Murl (clothes), Bask (guns and repairs) and Ebba (medicine). They are short with him at first and warm up a line at a time. Two pairs talk among themselves when he is near.
- Weapons stay put away in town, as in the other market.
- Everybody stands at the right height, tide or no tide, and the walkers find their own way over the gangways.
- dimfall/dev/bog/folk: hagg.js is how they look, people.js how they move and behave, sallowfolk.js who they are and what they say.

## Dimfall: Sallow Market rebuilt in white metal (Jan 2027, on the bog's own page, not in the live game)
- Matthew's verdict on the first one: the layout is fine, the production quality is far too low. Every building has been made again on the plot it had. The Haggs now have a style of their own: curved white shells with bronze window frames, seams, bolts and belts, in four shapes (round pods, arches, stacked balconies, flared towers with glass domes), with the bog's own heather, ferns and trees growing off every ledge.
- The great wheel: a waterwheel sixteen metres across, south of the dock, with water coming off it and a mill house on its shoulder. Smaller wheels, wind turbines and fans turn round the town.
- The parcel drones are long now, like small airships, in five sizes from under a metre to fourteen, and the biggest carries a garden.
- All five insides made again: mender, bar, clinic, home and the market under a new glazed roof. Windows you can see through, and lit rooms behind the ones you cannot enter.
- Far off, and in the water's reflection, each building is drawn from a plainer copy, which cuts the cost of the busiest view from 881,000 triangles to about 528,000.
- dimfall/dev/bog/town: shell.js is the materials, ground.js is floors, walls, light and drawing, kit.js is the pieces, homes.js is whole buildings and furniture, sallow.js is this town.

## Dimfall: Sallow Market stands (Jan 2027, on the bog's own page, not in the live game)
- The first area of the bog to be built up. A market float in the middle that lifts and drops with the tide, a ring of walkways round it, and fourteen buildings on legs outside the ring. Country people with modern homes: good panels, sun roofs, heather growing on top for warmth, lit windows, turbines, drones carrying parcels to the doorsteps.
- Five places to go into: the market hall on the float, the mender's shed (a boat up on blocks, a crane outside), the Low Tide (a bar over the water), the clinic, and one home. The other doors are shut, with somebody in.
- Three ramps to the three roads, a dock with boats, eel pens, a tall mast, and the machines they work the swamp with.
- He can walk on raised floors now, bump into what is on them, climb out of the water by a ladder, fall in, and save and load at any height. Rooms have their own light, and the town's lamps light the water, the mist and him. Machines stop at the edge of town.
- dimfall/dev/bog/town: kit.js is how to build anything (walls, doors, roofs, walkways, lamps, furniture), pics.js is what it is made of, sallow.js is this town. The next areas use the same kit.
- Nobody lives there yet: people come next.

## Dimfall: the bog runs in the real game, on a page of its own (Jan 2027, not in the live game)
- Matthew's pick of layout, Round the market, built as real ground 1,060 m across: 12 named areas, two of them islands, with surf round the outside instead of a wall. Three areas are marked out for enemy bases. Nothing lives there yet.
- Every world keeps to two colours. This one is blue and purple, and only small things (a fire, a seed bag, a lamp) may be anything else.
- His own character, guns, pack, saves and every movement. He wades, slows as it deepens, and sinks where he cannot stand. Big pads hold him for about two seconds. The tide takes eight minutes to come and go.
- The crashsite is his base here: a wrecked ship (a stand-in), a sheet, a fire, a bed roll, a rack and a crate.
- The speeder and both line walkers from the vehicle yard stand by the wreck and can be driven. Only the speeder crosses open water, so only it reaches the islands, and thick growth stops it. The walkers step through the growth but cannot cross open water. They kneel when he comes near.
- The handheld has a survey of the bog, and the pause screen has the same names to go straight to. No key was changed.
- dimfall/dev/make_bog.py makes the page. The live game has small hooks for it that do nothing unless a place says it is the bog.

## Dimfall: look down and see yourself (1 January 2027)
- In first person he now has a body. Looking down shows his own jacket, belt, legs and boots, in whatever he is wearing, moving the way he moves: walking, running, crouching, sliding and jumping.
- His own arms hang at his sides while the gun is away, and give way to the first person hands when those come up, so there is never a spare pair.
- He can look a little further down than before, far enough to see his boots.
- Left out where it would get in the way: lying flat, aiming through a scope, riding, and the benches. Looks only, nothing about being seen or heard has changed.

## Dimfall: every gun and close weapon rebuilt (Jan 2027)
- All twenty guns redrawn to the standard of the new armour: bevelled dark metal, hoses, springs, fans and labels, with an ammunition counter on most. Colour is kept to small lamps and screens, one colour to each maker. Names, prices, damage and fire rates have not changed.
- They unfold when drawn, open up when aimed and work when fired. Reloads have a hand that follows the moving part, in his own view and from outside.
- Magazines, sights, barrels, silencers, stocks and under-barrel parts redrawn by maker. What fits what is the same as before (compared across every gun and part).
- The twelve close weapons keep their shapes with the works put in (blades2.js): gears, belts, ratchets, valves, vanes and a guard that drops. More moves as each is switched on and when it lands.
- New sound for all of it, a voice to each maker (ordnoise.js, bladenoise2.js). Shots, swings and blows are in both ears and a little different each time.
- Finishes and furniture still take on every gun. Other people's guns use a plainer copy, so a crowd costs no more to draw.

## Dimfall: what men do with a hideout, and what goes on in their heads (Jan 2027)
- Quiet: men warm their hands at the fires, sit down to eat, kneel over a pump, and lie down for a minute or so. Hands full, they see less. den.js places the things near their beats, clear of every path.
- Fighting: they put a table on its side and get behind it, and put lamps out at the switch. He can tip tables (loud) and use the switches too, with F.
- They shoot at the place they last saw him, then search two together. Pinned behind cover, they hold the gun over the top and fire without looking. Those shots hit him only if he is standing in the way.
- The last one left may run or give up. He can be robbed and let go, or shot. Left alone with his gun in front of him, he sometimes picks it up again. A lost limb shakes those who see it.
- Before a fight they notice a lamp he put out, a door he left open, and a friend who has stopped answering. They go and look, with no anger and no idea where he is, and the lamp goes back on.
- Numbers in DEN (den.js) and NERVE (nerve.js). Scene den in dev/scenes. Stealth: 34 runs, none warned. Danger in the open is level with the live game.

## Dimfall: men who fight like men (Jan 2027)
- Men with blades keep behind something until he reloads, runs dry, looks away or comes close, then come, two at a time at most. They will not hide for ever.
- A hurt man drops back behind cover, kneels and dresses the wound, which gives him back about half of what he lost. Hitting him stops it.
- A man who is down but not finished can be reached by one of his own side, dragged behind cover and put back on his feet, once. Not if he has lost a limb, and not if somebody stands over him.
- Grenades also come when he sits still behind cover. Each side differs in who goes back for a friend, who retreats and who carries dressings (WITS in wits.js).
- Gunfire from other people shows as a ragged star and a tongue of flame, and lights the man and what is round him. `haze` on a flare says how much of it hangs in the air, so the flash no longer hides who fired.
- All of it starts after the first shot. Stealth measured the same: 34 runs, none warned. Danger standing in the open is level with the version before or a little under.

## Dimfall: creatures back where they belong (Jan 2027)
- The clutter pass of 30 December kept its list of bins and bushes in `s.wild`, which already held each area's creature settings, so every area fell back to the default numbers. The clutter is in `s.dross` now.
- The Lazaret has its seven husks again (three, on the ground floor, when the night nurse is in). Varga Stack, Ember Row, Stillwater and Gate Nine have their own numbers back too.

## Dimfall: the night nurse in the Lazaret (Jan 2027)
- The Merrow NS-8 keeps the two upper floors of the Lazaret, on about six trips in ten (always in the test version).
- It sees by the same rules as the men and hears a little worse than they do. Shot in the head it goes blind, hears better, and keeps coming. An easy crouch makes no sound it can hear.
- It walks the building's own waypoints, climbs stairs and sometimes a wall and ceiling. It does not go down to the ground floor. When it is in, the husks stay down there.
- Arms come off at the wrist, elbow or shoulder. Five arms, or about eleven rifle rounds in the cart, stop it. Two things to take from it.
- nightward.js ties it to the game by wrapping makeWild, so main.js is unchanged.

## Dimfall: the delivery wheel's dash tells you something (1 January 2027)

- The screen between the levers shows speed, the boost that is left and the health of the wheel, in place of a message that never changed.
- The wheel has health of its own, saved with it. Crashes and running men over wear it down. Under 70% it pulls to one side, under 35% the motor is weak, and at nothing it only crawls. Mending still costs 2 scrap and puts it back to 100%.
- A wheel that was bent or weak in an older save keeps its damage. No key changed.
- Code: `dimfall/dash.js`, the same file the vehicle yard uses. Scene `wheeldash`.

## Dimfall: make the rig yours (Jan 2027)
- At the mirror, under Kit, Carrier rig: a strap colour (six), a frame paint (six) and one keepsake that always hangs on it: a pot plant, one small boot, keys to somewhere, a light in a jar or a tin walker. All by click or tap, free, and only for looks. No key has changed.
- The armour goes on deciding the look of the rig until he picks something, and As it came gives it back.
- A keepsake takes no space in the pack, is never in the bag or the store, and cannot be sold, dropped or lost. It has a hook that nothing else uses. When he sets the rig down he stands it on top, where you can see it.
- What you pick shows on the frame, the straps and the clip-on part together: on his back, in the mirror, on the backpack screen and when he unloads at home. Nobody else's rig changes. Surprise me and Standard issue leave it alone.
- Rain, mud and wear now show on the frame and clip-on as well as the load, over the paint.
- Saved with your clothes. Older saves and outfits load with the rig as it came.
- Held from behind, a man with a rig has it shoved round to his side instead of your body going through it.
- Rigs on the fallen no longer sink into the floor. They ride up, lie with the slope or the steps, and come off beside a man who falls sitting against a wall.
- Scene rigmine in dev/scenes.

## Dimfall: other people carry rigs (Jan 2027)
- Pickers, dockers, yardmen, technicians and some guards now carry rigs of their own, in three sizes. What a man has is settled first and his rig shows exactly that: one piece for each thing, his spare rifle on the side, a spare helmet underneath. You can tell who is worth following from a distance, and nobody minds being watched.
- Rob him the way you always could. Search him, then open your pack beside him and take what you want off the rig. What you take goes from it, and the rest stays.
- Full racks are rare, one in a place at most, and only on men with others round them. Everybody's pockets are poorer to make up for it, so a whole trip comes to about what it did.
- When he goes down, the rig comes off and lies beside him.
- Traders who deal in odds and ends, medicine and found things carry what they have for sale. They cannot be robbed, as before.
- One draw for each person, put together once, with a plainer one beyond 24 metres. Saved with the trip. Trips saved before this carry on with no rigs in them.
- A spare helmet on your own rig hangs the right way up and close in. It used to hang upside down and too far out, showing its black lining.
- New file hauls.js. Scene righaul in dev/scenes.

## Dimfall: the load wears with the trip (Jan 2027)
- Rain darkens the sacks, card and cloth on the rig and puts a shine on the metal and plastic. It takes about a minute out in the open, and dries slowly under cover or when the rain stops.
- Mud climbs from the bottom as he walks, crouches, crawls and slides in it, and rolling leaves it on the outside. Heavy rain washes it off slowly.
- A shot that hits him from behind leaves a hole where it met the load, up to twelve. A hole stays until that piece comes off.
- It is saved with the trip and gone once he has unloaded at home. Looks only: nothing he carries is lost, damaged or worth less, the load stops no bullets, and nobody sees or hears him differently.
- All of it is in the one material the load already had, so there are no more draws. Scene rigwear in dev/scenes.
- The boatman now asks for a gun by its name.

## Dimfall: strapping it on, and unloading at home (Jan 2027)
- In the backpack screen, a long gun, a helmet or a big find has a new choice, Strap it on. He kneels to the rig, swings it round, lays the thing on the outside and pulls the ratchet tight. Walking off or being hurt stops it, and nothing is lost because the thing never leaves the bag. Put it inside undoes it. The choice is saved, and ends when the thing leaves the bag. Nothing else starts the movement, and there is no new key.
- Coming home, he sets the rig down and lays out the best of what he brought on the floor, piece by piece, about six seconds in all. Any step or key skips it. It is only for show: the loot is in the store before he comes in. What is on the floor goes when he sells it, or once he has walked off and looked away.
- With reduced motion set, both happen at once with no movement.
- A tall thing tied on top takes the place of whatever was highest, so the load stays below the top of his head.
- With a full load he stands a little off a wall in cover, and keeps clear of door frames. Only how he is drawn moves.
- New file unload.js. Scenes rigstrap and righome in dev/scenes.

## Dimfall: the carrier rig, loaded with what you really have (Jan 2027)
- One rig in place of every old pack, in three sizes that match the packs you buy (12, 20 and 28 spaces). Each set of armour keeps the best part of its old pack, clipped to the left side. Pack size carries over, and it can still be put out of sight at the mirror.
- It fills from the real bag. Small things become crates, sacks, tins and cases that suit what you are carrying. A spare long gun goes on the bracket with its own parts and paint, a spare helmet hangs by its strap, and the best find is lashed on top. What is already on stays put as you add more, and each trip is packed differently.
- Two long straps hold it down, with more on the sides, rolled up under the shelf and swinging below it. Crouched, a full load stays below the top of his head.
- Rolling or on his back, he lies on the load instead of sinking into the ground. Hanging things rest on a coat and do not go through it.
- Looks only: no change to speed, noise or how far off you are seen. The whole load is one draw, plus one for each thing that swings. New files: carryplan.js, carrier.js, load.js. Scenes rig, rigmirror and rigmove in dev/scenes.

## Dimfall: the handheld on a ride (Jan 2027)
- M brings up the handheld on anything he rides, in both views, as a screen hanging to the right. His hands stay where they were. Driving, creep and lights still work, and F picks things on the screen instead of getting off until it is put away.
- Seen from outside, the view steps aside so the machine stays in sight. Scene ridemap in dev/scenes.

## Dimfall: the new hauler and the new boat (Jan 2027)
- The hauler is the Haldane FT-8 from the vehicle yard: a head on a neck that looks about, eight big wheels that follow the ground, claws round the freight, red neon and five dot boards. The boards say what is going on: being searched, something in the way, found.
- At its stops the tail lift comes down. Under the cover he sits behind a wall of freight and sees over it. Holding C ducks him behind it, with a gap to look through.
- The boat on the old cut is the Ormley SB-6. It swims with a plated tail, the man steers by a bar, and a shell of rubbish slides open at the dock and shuts over him.
- How they behave has not changed: same road, stops, box, search, gate, fare and way home.
- hauler.js and cutboat.js are the machines, trimmed from the yard's. bigrides.js gives them paint, lamps and signs. Lamps in ROAM (main.js) travel with what carries them. Scenes hauler and boat in dev/scenes.

## Dimfall: shutting a helmet, seen from inside (Jan 2027)
- First person. The plates come up from the jaw, in from the sides and down from the crown, real pieces with pads, bolts and hoses on their backs, and lock. Half a second of pure black. Then the inside, which is all small LED panels, comes on in a ripple from the middle out and clears to his whole view, with the corners dark. K again: the panels go out from the edges in, and daylight comes in between the plates.
- The dark corners ease off when he aims.
- Four outfits have their own. Rainhand: strips of sedge drop row by row, then the view comes back in rings, like rain on water. Shardcloak: sixteen panes of green glass run round and snap to, then clear shard by shard from the crack outwards. Anchorite: a guard shuts from both sides and one heavy mask comes down on gears, then three odd eyes open like a camera's. Vigil: the hood comes over in bands and black glass runs up from the throat, then two red cuts of light open into the view. Each has its own sounds.
- Other helmets with plate faces share the panels. Glass ones keep the plain visor for now. INHELM in inhelm.js has the lists, times and colours.
- The Helmet view setting turns it off.

## Dimfall: helmets and every mask filter the air (Jan 2027)
- A shut helmet that covers the mouth is a gas mask. No mask goes on top of it. X shuts it if it is open, and changes the filter when it is spent.
- The ten separate masks are real gas masks now. The one chosen at the mirror is the one X takes off and puts on. Under open helmets too (Rainhand, Courier, Rigger).
- The dust respirator, full face respirator, armoured and ballistic masks filter as well, and move with X or K.
- Cloth over the mouth (scarf, balaclava, cloth mask) makes bad air work three times slower, and uses no filter.
- All of it shares the same filters. WEARKIT.air in suitup.js decides, S.breathes holds the answer.

## Dimfall: the other side uses cover (Dec 2026)
- Once a fight has started, men get behind something, keep down, come up or lean round the end to shoot, and drop again. What shows can be hit.
  Blade men, chargers, heavies and machine gunners do not bother. The Legion are neat about it, scrappers stay up too long and stand too tall.
- They have a magazine now. Empty, they load down there and shout it, which is the moment to move.
- Shots going close keep them down, some sides more than others. A companion's shots do it too.
- Sit in one place and one of them goes round, to where you were last seen. He never knows more than that.
- Companions use cover near you, and come away from it when you move on.
- takecover.js holds all of it. Nothing in it runs before a fight starts, so unseen and unheard is as it was.
- dev/scenes/fight.json measures fights, and runs on any version to compare. dev/scenes/foecover.json takes the pictures.

## Dimfall: the handheld's map at home redrawn (Dec 2026)
- Roads and buildings had moved since its outlines were taken, so about one in six was in the wrong place. Run dev/survey.py again
  whenever something on the open map moves.

## Dimfall: close weapons lowered when not in use, arms folded to fit (Dec 2026)
- A close weapon hangs a moment after it was last used and swings gently as he walks. Running, it is held out to his side. Long ones
  are carried level in one hand. It is up again at once to strike or guard, and stays up in a fight. Seen from outside and through his own eyes.
- He turns to face where you are looking when he strikes or guards.
- Folded arms are measured to fit what he is wearing, and show along the bottom of the picture in first person. Armour too thick to fold
  them over: hands on his belt.

## Dimfall: the delivery wheel, on the road outside the market (Dec 2026)
- The first machine he can drive: a Pellam DW-1, parked on the road by the market's west door. F gets on and off. W A S D drives, the mouse only looks, Shift boosts for
  about four seconds, V is his eyes or outside. While he is in it X creeps with the power down, T is its lights and G looks straight ahead. No key changes on foot.
- It stays wherever he leaves it, trip after trip, and is marked on the handheld. Old saves get one too.
- It rolls over anything knee high, takes the ramp up to the highline, scrapes along a wall at a slant, and throws him if he meets one square on at speed. A fall costs
  health and never kills. A hard knock bends it, so it pulls to one side until he mends it for 2 scrap.
- Men hear it and see it, more so with the lights on. Slow, it shoves them and makes them angry. Fast, it kills.
- He sits in it as himself, in whatever he is wearing. It has its own sounds, two lit boards, and one real beam from the lamps.
- Not in it yet: carrying things in its cases, shooting from it, covering it up, anybody stealing it, and driving out by an exit.
- New files: wheelride.js (all its numbers are in RIDE), courier.js (the model, about 50,000 triangles), finekit.js, firstview.js, switches.js, motornoise.js. Scenes wheel and wheel_hard check it.

## Dimfall: a new siege walker beyond the towers (Dec 2026)
- The giant that crosses beyond the towers is replaced by the Hearth SW-6: six legs, a long gun, fog lamps, white working lights, and
  red only round the guns and on the alarm beacons.
- Now and then (about four crossings in ten) it stops and fires at something a long way off: two rings of a klaxon, a charge that climbs the
  barrel, the shot, and the whole machine is shoved back. It is scenery. It never fires at him, near him, or while he is calling or riding it.
- It has its own recorded sounds in audio/siege: steps, chains, hydraulics, a groan or two, and an engine you hear before you see it.
- The survey mast way out still works, and you now ride on its front deck. Fixed: half the time the walker you had called could
  take a different route and never come past.
- Its steps sound like the old walker's: one heavy boom at a time with quiet in between. It takes longer strides, its engines are far quieter and
  dip under each step, and the ground still shakes.
- Nearly all its small lamps are gone in the game. It has two furnace glows, one searchlight kept to the far side, a few bridge windows, one lamp on
  the mast and one at the muzzle, and the haze behind it holds enough light to show the frame.
- It walks 12 metres further out than the old one, because it is much bigger. The wreck at the Fallen is as it was.
- New files: giant.js (the machine) and siege.js (its paint, sounds and habits in the game). Scenes siege and siege_mast check it.

## Dimfall: fire mode back on the key left of 1, bottles on the wheel (Dec 2026)
- The key left of 1 is fire mode again and I is the hood again. Every key is now where it was before they were moved.
- Bottles have no key. They are on the equipment wheel (hold Q): it puts one in his hand, click throws it, E puts it back.

## Dimfall: keys put back, the handheld at home, and close weapons that sit on him (Dec 2026)
- H heals, O gives orders, B opens the bag (Tab does too) and Z lays a mine, as they were before the keys were moved.
- The handheld opens at home, with the whole map to plan on (survey.js, written by dev/survey.py). A place picked there is still picked
  when you go out.
- A one handed weapon hangs on his left hip, handle forward, for the right hand to reach across to. A long one lies over his back with the
  handle at the right shoulder. Both are laid on whatever armour, coat or pack he has on, and held by a strap.

## Dimfall: the lantern paths redrawn

- A trodden earth trail with ragged edges, boot prints, stones and small puddles takes the place of the yellow paving. On tarmac only muddy prints carry on. Streets have proper wheel ruts.
- New lamps built from salvage, in three kinds, with small amber lights between them. Boards are laid on bearers over wet ground.
- trails.js holds all of it. Where the paths go and where the big lamps stand has not changed.

## Dimfall: four new suits at the mirror (Dec 2026)
- Rainhand, Shardcloak, Anchorite and Vigil can be worn, whole or in parts, each with its own helmet that opens and its own backpack
  (eel basket, glazier's pack, strongbox, black case).
- For now only the mirror has them. Nobody wears, sells or drops one (their second number in TIER, pieces.js, is nought).
- The older ideas from the same batch are kept in dimfall/dev/drafts and the game does not load them.

## Dimfall: roads and lantern paths cleared, and sized for the machines

- Every road keeps a lane open. What stood in it (wrecks, barriers, bits of wall, trees) is moved to the verge, not taken out, and low cover is added where a verge was bare.
- New stretches of road where the old one ran under the station, the hospital and the fallen walker, and a steel bridge over the canal at Stillwater.
- Tarmac no longer has bare ground showing through it on slopes, and has the last of its white line.
- Lantern paths bend round lockups, sheds and tents. The old outside wall between the Cutter Yard and Gate Nine has a gap where the path meets it.
- Main roads are 5 m or more clear (4.8 beside the fallen walker). Streets take any machine but the widest walker, and three lantern paths are kept too tight for the big ones.
- New: a road joining Stillwater, the Arcade and the Lazaret, streets from Varga Stack to the Cutter Yard and on to Gate Nine, loops at Ember Row and the market, and room to turn where a main road ends.
- Broken kerbs, dead lamps and wheel ruts show where a road goes. People on foot have path points along all of it.
- dev/roads.py lists anything standing in a road, dev/drive.py drives a box the size of each machine down every one both ways, dev/roadmap.py draws what fits where.

## Dimfall: blood, drink, vapour, smoke and bad air on the screen (Dec 2026)
- Blood gathers on the screen as health falls below about three quarters, from the edges inwards, and clears as he heals.
- A hit throws a splash in from the side it came from, and it moves round as you turn. Top is in front, bottom is behind.
- With wounds set to Off there is no blood, and the direction of a hit is a dark smear instead.
- Alcohol: the picture swims and doubles, the sound goes dull and wavers. It builds with each swallow and lasts up to a minute and a half.
- A vape: the view stretches and squeezes, and colours turn vivid and shift a little. Up to about 45 seconds.
- A cigarette: on each drag the background goes quiet and the colours lift for a second.
- Bad air: black clouds close in while he breathes it and clear once he stops.
- Vapes, cigarettes and whisky can be used from the pack. Steadier while aiming, and gentler if the computer asks for less motion.

## Dimfall: seven keys moved, and a picture of the controls (Dec 2026)
- Heal is Z, lay a mine is B, throw a bottle is the key left of 1, companion orders are H, fire mode is I, the hood shares K with
  the visor (twice quickly if he wears both), and the pack is Tab only. 8 and O are free.
- Settings, on the title screen and when paused, has a button that shows the whole keyboard with what each key does, coloured by
  kind, and what tapping twice or holding adds. The long paragraph of keys is gone.
- Keys are now moved in one place (controls.js), and the picture is drawn from the same file.

## Dimfall: cover, for you (Dec 2026)
- Crouch by anything low enough to shoot over, or slow down beside a wall with a weapon out, and he settles in against it. There is
  no key for it and it lets go as soon as you step away, run, jump, roll or lie down.
- Aim or fire and he comes up over the top, or leans out if he is at the end of it or at a corner, then drops back when you let go.
- In first person your eyes sit just above the top of low cover and lean out at corners. In third person the view rises to see over.
- The view moves to his left shoulder while he aims round a left corner. The key between left Shift and Z swaps it by hand.
- Behind cover nobody sees more of him than before. While he is up or leaning out he can be seen and hit there, but is harder to hit.
- Only things that stop bullets count (cover.js measures them, nothing is marked by hand). Enemies do not use it yet.

## Dimfall: pictures while you wait, subtitles, and a lit title (Dec 2026)
- Every wait (starting up, going in, getting out, dying, coming home) has a picture taken in the game, chosen by the weather. There
  are 17, and never the same one twice running.
- What he thinks is typed along the bottom as he says it, never more than a couple of words ahead, in smaller letters.
- He carries on talking if you press Go home before he has finished.
- The title is a cold blue tube with one letter that flickers. Its lettering is Tektur, his thoughts are Courier Prime (both open
  licence, in fonts/). Every other font waits for a decision.

## Dimfall: the closing screen is only his words (Dec 2026)
- The list of loot, kills and materials is gone from the screen you get after leaving or dying. A new screen is being designed.
- He has something to say about the ringed planet when he looks at it in clear air.

## Dimfall: no more holes in the helmets (Dec 2026)
- Twenty six helmets were open at the very top. Both of the shared builders stopped their last ring of plates short of the crown;
  they now close it, so any helmet added later is closed too. The combat helmet's camouflage no longer smears at the back.
- Seven sealed helmets had a gap between the brow and the visor where you could see down to his face. A small shelf fills it.
- dev/crowns.py looks down on every hat with every haircut, shut and open (1,188 of them), and checks.py runs a short form of it.
## Dimfall: batteries and power are free for now (Dec 2026)
- Torches, goggles and powered close weapons no longer run down, so nothing goes flat and no spares are needed.
- Home always has power. The meter is gone from the Tech tab, and everything there can be made.
- Batteries are still loot, to sell, strip or build with. Only the running cost is off while the game is being play tested.
  It is one switch, `ECO.upkeep` in economy.js.

## Dimfall: he talks to himself (Dec 2026)
- 150 spoken lines, in his own voice. He speaks on the way in, on the way out (three for each exit), when he dies, and now and
  then about what he finds, who he searches and where he is. The words come up as he says them.
- His voice is muffled while a mask or a shut helmet is over his mouth, and changes the moment it opens or closes.
- Nobody in the world hears him, the world is never turned down for him, and a warning or a fight shuts him up.
- The closing screen is told by him, with what you brought home and who you killed listed underneath.
- Settings: His voice (volume) and Narration (voice and words, voice only, words only, off).

## Dimfall: your own hands in first person (Dec 2026)
- Smoking, vaping, drinking and eating can be seen through your own eyes. The hand comes up with what it is holding, the
  end glows as he draws on it, and the smoke or vapour goes out in front of you. Same timing as the view from outside.
- Crawling shows your forearms. Each hand takes hold of the ground, stays there while you go past it, and reaches again.
  With a gun out, the left hand does the work.
- Looks only. Nothing about being seen or heard has changed.

## Dimfall: whole suits of armour at the mirror again (Dec 2026)
- Armour, Whole set is back at the mirror with all twenty suits, each with the clothes, helmet and pack made for it.
  Every single piece is there too, found or not.
- No armour takes off every plate, the helmet and the pack, and leaves him in a plain black base layer.
  Your own clothes puts him back in what he had on before.
- Armour no longer sits on top of a coat. The first piece on, at the mirror or in the bag, puts the right layer under it,
  and the last piece off gives him his own clothes back. Saves with plates over a coat are put right once.
- What the mirror lends is only for looks: it cannot be dropped, sold or kept. Found and bought pieces are still yours.

## Dimfall: new walks, deaths and pastimes (Dec 2026)
- Eight ways of walking, chosen at the mirror (Person, Walk). An easy slow walk, and W twice for the travel walk.
  Everybody else has a way of their own too.
- Each arm now swings with the opposite leg, and hands and elbows stay outside whatever is worn.
- Rebuilt crawl, rolls and slide.
- Men who are hit reel from it. Men who die fall by weight, on to the real ground and against the real walls, and lie
  where they fell. Heavy rounds to the head can take it off, helmet and all.
- People in the markets smoke, vape, drink and eat. So can you, if you choose it at the mirror (Person, Passing the time):
  he does it when he has stood about for a while with his gun away and his face uncovered.
- None of it changes how easily anybody is seen or heard.

## Dimfall: twenty new guns, and the old ones gone (Dec 2026)
- Thirty guns that looked like something out of a real war are gone, with their wooden stocks and curved magazines.
  Eight more were rebuilt. There are twenty now, and no two work the same way.
- Four families. Yard: tools and scrap. Street: cheap printed guns with adverts on them. Issue: sealed, for soldiers and
  security. Relic: nobody can make another.
- Every gun has working parts you can watch: wheels, gills that open when it is hot, screens, coils that light in turn.
- You start with the Pellam PD-9 (sold from a vending machine) and the Haldane CS-16 (a cargo strapper).
- Rounds are short slugs, long slugs, blast charges, dock nails, bolts, cells and fuel. Dock nails can be found, bought
  and made. Nothing throws out brass any more.
- Old saves keep everything. Each gun becomes its replacement, as worn and as full as it was, with its parts. What does
  not fit goes on the shelf, and half of any lost value comes back as money.
- Museum sights (brass, hooded, side-mounted) became modern ones.
- Every gun has its own voice. The shot is its own, and so is everything round it: coils climbing as they charge, barrels
  winding up and running down, the crank, the servo that slides the barrel out, the printer and the tear of the receipt.
  You hear each one draw, load, run dry and cool. Other people's guns sound like what they are, too.
- Every powered close weapon has its own voice too: how it unfolds and switches on, what it does while it runs, the swing,
  the blow, and how it dies away. Low, heavy and electrical. You also hear other people's, so a saw is audible before it is
  visible. None of it changes who can hear you.
- Everything goes by its maker and model now: guns, tools, attachments and close weapons. Old saves are renamed as they load.
- The welding lance, plate cutter and Legion carbine were built again with far more going on: a lens that slides out when
  you aim, a turret that turns with each shot, electrodes that hammer in turn, jaws that open, and vents that lift with heat.
- The Pellam PD-40, Vask Oru N40, Ninth Works MR-1 and Haldane HR-8 were drawn again from nothing.
- Finishes cover the whole body. Names are on small riveted plates, so no paint job runs under or over lettering, and the
  welding lance can be painted at last. Attachments keep their own colour.
- Every attachment was drawn again. There are seventeen sights to buy, nine of them from 1.5 to 4 times: a matchbox that fits a
  pistol, a surveyor's level, a screen, two blocks, a window with a swing-in magnifier, three lenses in one, and a scope lit
  by daylight. Each has its own reticle and its own shape of glass. There is also a gyro grip.
## Dimfall: slower guns, and armour that does something (Dec 2026)
- Every gun fires slower. Automatics that ran at 500 to 1,200 a minute now run at 340 to 550.
- Plate stops bullets where it is worn. Front, back, belly and each piece of each limb count separately, and a plate
  that has taken enough breaks. You hear it ring, and you hear it go.
- Pistol rounds and submachine guns struggle against it. Big rifles and machine guns go through.
- Somebody who has not noticed you takes a quarter more from the first shot, and from anything that follows within two
  seconds. His plate does not help him for that long either. Heads are still heads.
- Hold the trigger too long and an automatic wanders. Short bursts stay true.
- Pistol rounds come twelve to a box, and bodies carry a few more. Animals are as hard as they were.

## Dimfall: close weapons you can hold, and people who fight with them (Dec 2026)
- All twelve powered melee weapons are in the game. They go in the blade slot: the outfitter has a few each trip,
  dead men drop theirs (some still work), and the road sign can be made at the workbench.
- F draws it when there is nothing to use, and puts it away. So does the wheel. Left click strikes, holding it winds
  up a heavy blow. Right click or E guards: hold it, or tap it to keep it up. R switches the weapon on.
- Switched on they hit about twice as hard, glow, hum and use batteries. Switched off they are dark and quiet, and
  still do for a takedown. Each has its own trick: the baton stuns, the hook drags, the axe breaks a guard.
- Meet a blow just as it comes and he staggers. Guard for too long and you run out of breath and are knocked open.
- Half the people out there now fight hand to hand and carry no gun, in every lot. Eight new kinds, each with a
  weapon, a way of fighting and a page in the field guide. Some of them guard: a heavy blow goes through it.
- No more than two swing at you at once. A heavy blow lights up and takes longer, so you can see it coming.
- Nothing about sneaking has changed, except that a weapon left on can be seen and heard.

## Dimfall: money that matters, rounds that run out, and a use for junk (Dec 2026)
- Rounds are the scarcest thing there is. Guns used to be topped up free before every trip; now you go out with
  what you have. There are six kinds, and boxes of them can be found, bought (a few a trip), loaded, sold or broken
  up for powder. A dead man has a few of whatever he was firing, and what is left in his gun.
- Traders pay about half what they did, less again for the second and third of the same thing, and have only so much
  in the tin. After that it goes on your slate, to be spent at that stall. What you spend goes in the tin.
- About a fifth fewer things lie on the ground, worth much less, and drawers and lockers are thinner. Bandages, filters and grenades on
  bodies are about half as common. Stalls carry one or two of each.
- Guns wear half as fast again. The gunsmith will overhaul one for money.
- Torches and goggles run on batteries. The wind-up torch does not.
- Home has a power meter: feed it coins, batteries or fuel. Dark, it will not charge anything or run the iron.
  Building the power core does away with it.
- A new Tech tab at the workbench turns junk into batteries, repair rolls, cutter cells, arc jars (a new thing to
  throw), stim pens, a lock reader, a lens, goggles and two energy guns. Benches out there can make the simpler ones.
- Rounds can be loaded by hand. Done in a hurry at a bench out there they are dirty: they wear the gun and may jam it.
- The big packs, best plates, goggles and rooms at home cost more. Work pays a quarter less in money, and half the
  time comes with two boxes of rounds.
- Old saves load. Money, guns and whatever rounds were with them are kept.

## Dimfall: one bag, with you in the middle of it (Dec 2026)
- B opens the bag at home as well as out on a trip. You swing it off, set it down and stand up, and the view
  comes round to face you, with everything you have laid out either side. The man in the middle is you, where
  you are standing. Whatever is in the way is cut out of the picture, and reeds are trodden flat.
- Armour is now a thing. Every piece of every set can be found, carried, sold, dropped and worn, one of twenty
  parts of the body at a time. Drag it onto yourself and you fasten it on while you go on looking through the bag.
  Ask for more and they wait their turn. Out on a trip it makes a little noise.
- Dead men have up to three pieces of what they were really wearing. Lockers and crates have one now and then,
  and the outfitter has a few each trip. What you were wearing, and what your saved outfits are made of, is yours.
- At home the bag shows your shelves, your outfits and the paint. The mirror offers only armour you own.
- Crouched when you open it, you stay down. Walking off shuts it.

## Dimfall: change pace with W, and Shift gets you up (Dec 2026)
- Tap W twice to change pace, and again to change back. Crouched it is a scurry, lying flat it is a
  fast crawl. The walking speed that goes with it comes with the new walk. W twice no longer sprints.
- Run out of breath in a scurry and you go easy until most of it is back.
- Pressing Shift while crouched and moving stands you up and into a sprint. It does not if you are
  lying flat, under something low, out of breath, aiming or carrying something too heavy to run with.

## Dimfall: a fuller map, the runner, alarms and the first case (30 December 2026)

- Grass, about 80 kinds of clutter and nine landmarks across the whole map (`wilds.js`).
- The red flare brings a six-wheeled runner you climb into, in place of the box van (`motor.js`).
- Alarm boxes in seven held places, with men who run for them and help that comes (`alarms.js`).
- The first case, in the bath house on Ember Row (`cases.js`).

## Dimfall: work worth doing (Dec 2026)
- Thirty-three new kinds of job: mending, engineering, courier work, pests, walking somebody home,
  looking for the missing, and odd ones. The person, place, part, numbers and what nobody mentioned
  change each time, and most have more than one ending.
- Whoever is asking tells you what has gone wrong, then says plainly what to do, where, and the pay.
  You can ask what they are not telling you, or to hear it again plainly.
- A card stands beside your answer before you accept: what, where, what to bring, danger, time, pay.
- Bigger repairs have a fault to work out: breakers, valves, or a break in a line.
- Jobs can go wrong. People remember, talk about it, ask you for more or stop asking, and some of
  what you mend stays mended.
- The older quests and errands are rewritten, and fourteen thin ones are no longer offered. Anything
  already taken in a save still finishes. The log and map say where to look for each part.
- Your log is cleared once, the first time an older save loads: work goes back to whoever offered it,
  finished work stays finished, and anything done but not reported is paid.
- New check: dev/jobs.py takes and finishes every job to its endings.

## Dimfall: the enemies are people now (Dec 2026)
- Twenty-three kinds of enemy across the Iron Legion, Scrappers, Cutter Yard and Site Security, each
  with a name, weapons, look, toughness and way of fighting. Every side has somebody in charge and
  somebody who comes at you with a blade.
- Open fights are much harder. They rush, flank, pin, throw grenades at where you were last seen and
  send for help. Kill the one in charge and the rest falter. Sneaking is as it was.
- New lines for every side and most kinds of man, and about 130 conversations to overhear, plus talk
  about things that have really happened. Overhear the right one and a way out is marked for you.
  They now walk over to each other to talk, and use the radio.
- You see a man's name when he speaks, and when you aim at or watch him.
- Page 4 of the handheld is a field guide. It fills in as you see them, beat them and listen to them.
- New check: dev/foes.py listens to each side and then fights them.

## Dimfall: a better handheld (Dec 2026)
- Goggles stay on while the handheld is up, and you see its screen through them. N, bandages, food
  and filters all work from it, and it comes back up when your hands are free.
- Survey: choose where you are going and it draws the way, with an arrow and the distance. Beside
  the map is a list of everything on it, nearest first. Fewer words on the map itself, a scale,
  north, your view, and your companion.
- Body: where you are hit, what needs seeing to (F does it), how easily you can be seen, how far
  your last sound carried, and what your haul is worth.
- Log: it scrolls. Every job opens out to say who asked, what for, where and what it pays, wanted
  men and raids are in it now, and F shows any entry on the survey.
- The same page number again narrows what is shown. The screen tears far less when you are hurt.
- New check: dev/handheld.py works every page with real key presses.

## Dimfall: laser pointers put right (Dec 2026)
- The beam leaves the lens of the pointer on the gun, on slopes too, and ends where the shot lands.
- Through the goggles the beam no longer has dark copies of itself round it, and it no longer casts
  a shadow in the torch.
- In third person on a slope, shots start from the right height, so they land under the middle of
  the screen.

## Dimfall: your body no longer vanishes after loading (Dec 2026)
- After a slow load the first frame could be timed as if it ran backwards. That threw your body far
  away and left only your feet, for up to half a minute. Time can no longer run backwards.
- As a safety net, if your body ever ends up somewhere impossible it is put right at once.

## Dimfall: a full gun wall no longer slows the base down (Dec 2026)
- Each gun on the walls at home was drawn in about 150 separate pieces. It is now drawn in about 15,
  like the guns people carry. With 28 guns on show the base needs about 500 draws a frame, down from
  about 4,200. The back room raises the wall from 10 guns to 28, which is why it got worse after that.
- It looks the same as before. Nothing about the guns, the rooms or saves has changed.

## Dimfall: all the guns redrawn (Dec 2026)
- All 41 guns gone over again: worn edges, new grips, guards, ports and magazines, maker's stamps
  and moving parts of their own. Seven handguns, the caseless rifle and the twin-tube shotgun are
  drawn afresh.
- Looks only. No gun shoots, sounds or sells any differently, and old saves load as before.

## A Not So Fragile Antiquity and Over the Top: 1815: the followed unit sits low on the screen (Dec 2026)
- When the camera follows a selected unit it now keeps it in the lower middle of the screen (about 70 per cent of the
  way down) instead of dead centre, so you see the ground ahead of it. The focus of the lens follows it there.
## Dimfall: a way out when you are stuck (Dec 2026)
- A save that puts you in or beyond the wall at the edge of the map now steps you to the nearest
  open ground when it loads. Before, you could be pinned there with no way to move. What you carry
  and everything else in the save is untouched.
- The pause menu has a new button, "I am stuck, move me to open ground". Press it again to go a
  little further. It does not work while somebody is shooting at you.
- New check: dev/stuck.py loads you into the edge of every area and walks you out.

## Dimfall: scenery stands on the ground again (Dec 2026)
- Containers, market stalls, shelves, signs and lanterns were drawn too low on any ground that is
  not flat, so some of them could not be seen at all but still blocked the way. Fixed in all nine
  areas.
- The cause: the change that lets people stand in one piece on a slope was meant for people only,
  but its switch started in the on position, so scenery used it too.
- The standing checks now count any scenery that is treated as a person.

## Dimfall: orders to companions work (Dec 2026)
- O did nothing on a keyboard, because of a leftover mistake in that key alone. It now gives the order.
- Look at an enemy and press O to have him taken quietly. Look anywhere else and they go there and wait. Look at your
  companion to have them wait or follow. O twice calls them back.
- Orders follow your look properly over hills, and looking level or at the sky sends them that way. They used to be told to wait.
- A light marks the place or the man until the order is done, and the first few orders say how to call them back.
- dev/checks.py now looks for names that do not exist anywhere, which is what broke this key.

## Dimfall: the invisible wall across the map is gone (Dec 2026)
- Stillwater, Meridian Arcade and the Lazaret sat 15 metres too far south, which left a strip that belonged to no
  area, and the game stopped you at its edge. They now meet Ember Row, the Underside and the Fallen, and you can walk across.
- The handheld map now shows the whole of the southern areas. Old saves load as before.
- New check: dev/seams.py walks every join on the map both ways.

## Dimfall: the older outfits remade, loose cloth and clearer faces (Dec 2026)
- The older hats, helmets, body armour, rucksacks and most masks and boots are redrawn to the standard of the armour
  sets. The sealed helmets open panel by panel with K. Coats, sleeves and trousers have creases.
- Waist cloths, rags and pack cloths hang and trail properly, and lie over the legs. Aerials, tags, straps and cables swing.
- Every armour set has its own backpack, and the armour carries on round the back of the shoulders, arms and legs.
- Faces, hair and beards are clearer, and people look less alike.
- The Banded hat stays on when the mask opens, and the Scrap set has a proper cloth hood.
- Four old helmets now show their newer version from the sets. Looks only, and old saves load as before.

## Dimfall: armour sets, opening helmets and faction armour (Dec 2026)
- Twenty armour sets at the mirror, free, cut into nineteen pieces each (left and right separately), so any piece goes
  with any other. Paint the whole outfit in a main and a second colour.
- Every set has its own helmet, and each opens in its own way. K opens and shuts it in the field.
- The people on the map wear armour now: Scrappers and cutters a mix, security and the Iron Legion their own. It is
  looks only. Nobody is harder to hurt, and you are no better protected.
- Ten packs, seven harnesses, five pairs of cargo trousers, and ten gas masks that fit under the two open helmets.
- People no longer lean out of shape on slopes, and knee and elbow guards turn with the joint.
- No pink. Whites and oranges are dirtier. Old saves load as before.

## Dimfall: a much bigger wardrobe, and ways of wearing it (Dec 2026)
- Hats, hoods, hair and beards rebuilt: no more holes in the crown or patchy cloth, and the lights on clothes are better.
- New at the mirror, all free: full-face helmets and masks, long coats, tactical gear with its own tab, improvised
  armour, implants and new colours and camouflage.
- How things are worn: coat open or closed, collar, sleeves, what is underneath, trousers in or over the boots.
- K lifts or lowers your visor or mask in the field, and I does the same for a hood.
- Sealed helmets show faint edges and quiet breathing in first person. A setting turns this off.
- The silly pieces are off the list. A saved outfit that uses one keeps it. Old saves load as before.

## Dimfall: things to do in safe places (Dec 2026)
- Matthew plays Dimfall here now, so this is the live version from this point on.
- Home: split wood, light the stove, make coffee, sit by the fire, clean the gun in your hands, wash, throw knives.
- Market: carry sacks and water, feed the fire, wind the dynamo, look after Mudge, the knife stall, a game of bones.
- Stillwater: haul the eel trap, scrub the deck.
- People you help pay in kind, and small gifts turn up at home the more you do.

## Dimfall: added, with its own page (Dec 2026)
- Matthew's stealth and scavenging shooter, built as a claude.ai artifact, now also has a page here at dimfall/.
- New on its title screen: "Move your saves", which turns every save, everything you own and your settings into one
  piece of text to copy from one page and paste into another. Browsers keep saves for each site separately, so this
  is how a game started on claude.ai carries on here.
- The Atlas service worker leaves the page alone, as it does the other separate games, so it always loads fresh.

## A Not So Fragile Antiquity and Over the Top: 1815: Rally restores morale in the fight (Dec 2026)
- Rally in the fight (a melee, under fire or the enemy close) is now a real restore: morale jumps by 30 and to at
  least 75, climbs 3 a second for 8 seconds, and every loss of morale in those 8 seconds is halved, while the unit
  keeps fighting. It still needs a living officer and has the 30 second cooldown. Out of contact Rally is unchanged.

## A Not So Fragile Antiquity and Over the Top: 1815: Rally fixed for units under the AI (Dec 2026)
- Rally did nothing for a unit run by the AI (on its own orders or in a group handed to a commander): the AI's next
  order, within a second, ended the rally, and in the Roman game pressing Rally also took the unit back from the AI.
  Now only your own orders end a rally, the AI leaves a rallying unit alone until it is done, and Rally never takes a
  unit back from the AI. A rally out of contact also ends if the enemy comes within about 120 paces, so a halted
  unit is not caught standing.

## A Not So Fragile Antiquity and Over the Top: 1815: one menu button instead of the row of buttons (Dec 2026)
- The row of buttons in the top right (speed, pause, sound, settings, controls, map, hide) is now behind a single
  menu button in the corner. Picking an item closes the menu, except speed and sound, which you may want to press a
  few times; a click elsewhere or Escape closes it too. The keyboard shortcuts are unchanged (Space, M, P, U).

## A Not So Fragile Antiquity and Over the Top: 1815: the map is hidden unless you want it (Dec 2026)
- The small map of the field in the corner is now hidden at first. A Map button in the top bar (or P) shows and hides
  it, and the game remembers your choice for next time.

## A Not So Fragile Antiquity and Over the Top: 1815: running water only when you are near it (Dec 2026)
- Rivers and brooks were heard whenever any stretch of water was on screen, because loudness came from where the bank
  sat on the screen. Now it comes from distance on the ground: full on the bank, fading to nothing about 260 paces
  away, measured from the selected unit or from the middle of the screen when zoomed in close enough to listen.
- The water recording (Matthew's Pixabay stream, number 16868) is the one he supplied, but it was saved as a 64 kbps
  mono MP3 when it was cut into its 20 second loop, which is what makes it sound grainy. A gentle low-pass now softens
  that; the real fix is to re-encode it from Matthew's original file at a higher quality.

## A Not So Fragile Antiquity: Rally, and scorpios in batteries (Dec 2026)
- Rally (Y and a button in each unit's card), as in 1815. Out of contact the unit halts and dresses its ranks for
  8 seconds: morale climbs 5 a second, but it cannot move or throw. In the fight (a melee, hit in the last 4 seconds
  or the enemy within 150 paces) the officer steadies them where they stand: 15 morale at once and 12 more over 6
  seconds while they keep fighting; it needs a living officer. Once every 30 seconds. The Gauls do not use it.
- Scorpios now come in batteries, like the guns in 1815: the Battle and Skirmish sizes have one battery of two
  engines (was a single scorpio), the Grand battle two batteries of three (was two pairs). Each engine has its own
  crew of two.
- To keep it fair, the Gauls bring one more band of javelin men in every size off the forest map (Battle and
  Skirmish: 12 Senonian javelins; Grand: a third band of 14). Light troops are what silence engines.

## Over the Top: 1815: Rally works in the thick of the fight (Dec 2026)
- Rally (Y) can now be used in battle: in a melee, under fire or with the enemy close, the officer steadies the men
  where they stand: +15 morale at once and 2 a second for 6 seconds more, and they keep fighting and firing. It needs
  a living officer. Out of contact Rally works as before (halt and dress ranks, much stronger). Both share the
  30 second cooldown.

## A Not So Fragile Antiquity and Over the Top: 1815: unit cards only while hovered (Dec 2026)
- A unit's card (with its orders) now shows only while the pointer is over its tab or the card, after the bar has
  risen. It no longer stays up just because a unit is selected. It goes 1.5 seconds after the pointer leaves the tab
  or card, and the bar drops with it. Keyboard shortcuts still work on the selected unit at any time.

## A Not So Fragile Antiquity and Over the Top: 1815: a docked unit bar, orders in each unit's card (Dec 2026)
- The unit bar now docks along the bottom edge with only the tops of its tabs showing. It slides up when the pointer
  comes over it (or a tab has focus on a touch screen), and down again after. Tabs are smaller (40 by 48).
- The row of order buttons is gone from the bar. Every order now lives in the unit's card, in a grid of four: hover a
  tab for that unit's card and its orders (clicking one selects that unit first), and the selected unit's card stays
  up just above the bar's peeking tops while it is selected. Keyboard shortcuts are unchanged.
- The Men, Morale and Stamina key beside the orders is gone; the tab's tooltip and the card spell the numbers out.

## Over the Top: 1815: morale that lets you cycle regiments (Dec 2026)
- Winners don't break: the rule that holds a regiment under a third of its men to low morale (so it runs) now applies
  only while it is losing, in a melee going against it or under fire. A thin regiment winning its fight, or resting,
  stays on the field.
- Victory cheer: when an enemy regiment breaks, every unit that fought it or shot at it in the last 8 seconds gains
  20 morale.
- Rally (Y, new button): a regiment out of contact (no enemy within 150 paces) halts and dresses its ranks for 8
  seconds: morale climbs 5 a second on top of rest, but it cannot move or fire. Any new order ends it. Once every
  30 seconds.
- Faster rest: morale starts coming back 3 seconds after the last hit (was 5), at 2.8 a second with an officer and
  1.2 without (was 1.4 and 0.6). A draft now lifts morale by 3 for each fresh man (up to 24), not a flat 8.
- These rules are the same for the French. The Roman game is unchanged, as Matthew asked.

## A Not So Fragile Antiquity and Over the Top: 1815: one-click group AI on every break (Dec 2026)
- Every break marker in the unit strip now has an AI button beside it. One click hands every unit from that break
  to the next to an AI commander using his own judgement; click again to take them all back. The button turns solid
  gold while the group is under AI. The break itself still opens the full menu for a stance (attack, hold, defend,
  support) or a place to go. A group with no units yet just says so.

## A Not So Fragile Antiquity and Over the Top: 1815: men of every size and shade (Dec 2026)
- No two men the same: each soldier gets his own height (a spread of about 3.5 per cent, up to 8) and girth (about
  4.5 per cent, up to 10), with taller men a little broader. Horse and rider vary half as much. The Imperial Guard
  (5 per cent) and French grenadiers (3) stand taller, as they were picked for height, and so do the Gauls (3), whom
  every ancient writer describes as taller than the Romans. Only the drawing changes: where a man stands and how he
  is hit are the same.
- Faces, hands and bare limbs now come in the shades each army really had. British 1815: mostly fair, many weathered
  by the Peninsula sun, some pale, a few darker Europeans and a very few Black soldiers (about 2 in 100). French: the
  same with more olive southerners and Italians. Romans of 225 BC: light olive to olive and weathered. Gauls: fair,
  ruddy and pale.
- How: a new generator (tools/gen/skin-masks.py, with tools/gen/skin-ramps.mjs) finds every skin pixel of every
  frame and packs them into one small atlas per army (sprites/skin-gb.png and so on, about 300 by 1024 pixels in 1815)
  with skin-meta.js saying where each frame's skin sits. The game repaints that atlas once per shade with the Forge's
  own skin ramp, and draws it over a man whose shade is not the sheet's. No sheet is copied, so memory grows by only a
  few megabytes. The dead and horses are left alone. Rerun the generator whenever a sheet changes.

## Sprite Forge and Over the Top: 1815, the undead British army (24 Dec 2026)
- Every British unit now has an undead twin, made the same way as the undead French from its own living parts: six line variants (ribcage, fresh, torn flank, bandaged, forage cap, bare bones), grenadier, light infantryman, highlander, rifleman, sapper, officer, both foot gunners, the horse gunner, the heavy and light dragoons and hussar on dead horses, the 9-pounder and the limbered 9-pounder with its dead team and skeleton driver. Model ids are the living id plus `-undead`.
- The faded redcoats, white bones, putrid flesh, stripped shakos, undead movement and the collapse into a heap of bones and rags all match the French.
- The British soldier's light blue canteen is drawn in a fixed colour that no colour role fades, so it stayed bright on the dead; the undead now carry it a dull grey. The gunners' kit has the same canteen, so the undead French gunners were redrawn with it too.
- `tools/gen/forge-undead.py` builds either nation (`line_variants()`, `army()` and `cavalry_and_guns()` take the nation); the French models came out unchanged.
- Game sheets for 15 British units (all six line variants, highlanders, riflemen, light infantry, officer, heavy and light dragoons, the gun and both gunners) in `over-the-top-1815/sprites/undead/`, keys such as `gb_line_ud` and `gb_cav_ud` in `undead-meta.js`, each the same size and timing as the living sheet it stands in for. The Fight the undead mode does not use them yet.
## A Not So Fragile Antiquity and Over the Top: 1815: marching, muskets, grunts, rivers and sound by distance (Dec 2026)

- **Four recorded grunts in the melee**, never the same one twice running, each at a slightly different pitch. They replace the made-up melee shouts.
- **Rivers and brooks can be heard**, louder the nearer you are, from a recording of a real stream (a Roman bath in Spain).
- **Marching feet.** Each unit on foot beats its own time from how fast it is really going: a line steps slowly, a column quicker, a testudo or men wading slowest, a charge at a run. Skirmishers and men in disorder are out of step.
- **Muskets (1815).** A recorded shot, layered man by man into a rolling volley, each one different in pitch, loudness and length. Rifles crack higher, and far-off fire is duller.
- **Sound depends on where you are.** Everything fades to nothing well off screen. Whatever the selected unit is doing or standing beside is always heard, even if the camera is elsewhere. Horns, bugles, drums, guns and cheering still carry faintly across the field.

## A Not So Fragile Antiquity and Over the Top: 1815: U hides the whole interface (Dec 2026)

- **U** now clears everything off the screen: panels, unit names, morale bars, fight odds, place names and ground tips. Before, it only hid the panels. Press it again to bring it all back.
- The same is on a **Hide** button at the top right, and a faint **Show** button stays there while the interface is hidden.
- Orders and keys still work while it is hidden, and drawing a line or picking a target shows its marks for that moment.

## Over the Top: 1815: Hold until dawn, and Napoleon's necromancy (Dec 2026)
- New battle on the start screen, Hold until dawn: a day battle against the living French (8 minutes in a battle,
  5 in a skirmish, 10 in a grand battle). At dusk the light fades over 75 seconds and the French draw off into the dark.
  At nightfall Napoleon raises their dead in five waves over 9 minutes, the first from the French who fell by day,
  where they fell, the rest climbing out of the ground between the ridges. At dawn the dead fall where they stand.
  Survive unbroken to win. The clock shows the time to dusk, nightfall and dawn.
- Every regiment of the dead now follows a living eagle-bearer with the eagle on its pole. Bring him down and the whole
  regiment collapses into bones within about a second. Light troops pick him out more often.
- Napoleon's necromancy (the new setting "The dead", on by default, and always on in Hold until dawn): the dead shoot
  under half as well, fall half as easily again to muskets and blows, are a little easier to smash with roundshot, walk
  slower, and never waver, rout or break off. They feel nothing, so morale does not apply.
- Fire is their bane: braziers, the lamps of places you hold, camp fires and burning buildings burn the dead standing in
  their light and slow them to half pace. In Hold until dawn each battle gives four braziers: select a foot regiment and
  press E (or the Brazier button) to set one down in front of it. Laid by day, they light at dusk. Each burns about two
  minutes, less for every man it burns. British troops fighting the dead by torchlight hit harder.
- In Fight the undead under necromancy, the fallen dead rise again every 45 seconds, as many as have fallen, until the
  dead have raised about 2.3 more men for each of your foot. They are not broken while they can still rise.
- The dead no longer bleed: they burst into bone with a clatter of hollow clacks (a xylophone falling downstairs), a
  regiment going at once ends on a sad trombone, and the risen groan as they get up, playing their fall backwards.
- Night is real night in this battle: cold moonlight, dark enough that every fire matters, light enough to see the dead.
- Memory: the night's sheets (risen line and the dead Guard) load at dusk only after the French horse and guns have gone
  and their sheets are dropped; the living infantry sheets go once the night begins. The living officer sheet stays as
  the eagle-bearer.
- Tests: a new smoke test plays Hold until dawn through dusk, the rising, an eagle-bearer falling and the sunrise.

## Frontier Strike, Decay look stage 6: shipped (Dec 2026)

The Decay look is finished and live (Settings, Look, Decay; or the Look switch on the main menu, ?look=decay, or fps/decay.html):
- A 1997-disc render: low resolution with hard pixels, wobbling corners, warped textures, a small palette with a dither, film grain, short coloured fog and neon glowing through it.
- Its own pixel-art textures, baked corner light, neon signs, cables and puddles, painted skies, and a neon palette for each map.
- Low-poly soldiers with glowing team marks (and a team-coloured rim at night), low-poly guns, a muzzle flash that lights the fog, and scopes with their own clear picture.
- Lantern Row, a neon district in the rain at night, playable in both looks.
- Its own HUD and menus in our own pixel font.
- Faster than Standard, with a lighter version for weak devices.

Proven the same game in both looks: a match replayed from its seed gives identical results in Standard and Decay (a browser test). Final screenshots of every map in docs/shots/decay/final/.

## Frontier Strike, Decay look stage 5: speed and phones (Dec 2026)

What you can try:
- **Decay runs faster than Standard**: measured four to six times quicker per frame on every map, on a laptop screen and an emulated phone, because it draws far fewer pixels and its soldiers are much lighter.
- **A lighter Decay for weak devices** (graphics set to Low, or a phone with little memory): shorter fog, no neon bloom and half the signs and cables.
- On phones the Decay touch buttons stay see-through, and the HUD text is smaller on short screens.

Look out for:
- Your frame counter (Settings, Show frames per second) in Standard and Decay: this machine has no graphics card, so only your laptop can give the real numbers.

## Frontier Strike, Decay look stage 4: its own HUD and menus (Dec 2026)

What you can try (Settings, Look, Decay):
- **A matching HUD and menus.** Square bevelled panels and keys that press in, segmented block meters for health, scores, capture and breath, square capture tiles that blink when contested, hard pixel shadows and neon magenta and cyan accents.
- **Our own pixel font**, Decay Pixel, drawn for the game (capitals, lower case, numbers and symbols), used across the Decay HUD and menus.
- Everything the HUD showed before is still there and in the same place. The Standard look's HUD is unchanged.

## Frontier Strike, Decay look: fixes after Lantern Row (Dec 2026)

What you can try:
- **No more pale blocks up close at night.** A soldier right beside you (a teammate at spawn with his torch on) washed out to a pale block in Decay. The night rim and self light now fade out within a few metres, and a torch can only brighten a Decay soldier so far.
- **Dimmer puddles.** Lantern Row's puddles were bright yellow blobs; they now hold a faint tint of the nearest light, as wet ground should at night.
- **The weather picker follows the map.** Lantern Row offers only its own night weather (random, rainy night or night); the other maps show the full list again.
- **Each map has its own neon in Decay:** Colony amber and magenta, Refinery sodium orange and acid green, Outpost cyan, Broken Ridge red and violet, Range blue and violet, Halvard Valley cyan and pink. Lantern Row has the full set.
- Lantern Row's haze is a touch darker in Decay, so soldiers stand out against it at 40 m in the rain.

## A Not So Fragile Antiquity and Over the Top: 1815: unit panels you can read, and Fire and Attack orders (Dec 2026)

What you can try (both games):
- **Men, morale and stamina on every unit.** Each tab along the bottom now has the number of men left and thick bars: cream for men, green for morale (amber, then red as they lose heart), and in the Roman game blue for stamina. The number turns red when a unit is close to running. The selected unit has its figures under its name, and the card that opens when you point at a tab has the same bars.
- **Throw (Rome) or Fire (1815), key V.** Press it, then click an enemy: the unit comes into range, shoots at that enemy and stays there. Hastati and principes throw their pila, velites their javelins, scorpios and guns turn on that target.
- **Attack, key N.** Press it, then click an enemy: the unit closes and fights, following if the enemy moves. Romans walk up and run only the last stretch, throwing pila on the way in. In 1815 foot fire for about 16 seconds and then go in with the bayonet, or at once if the enemy is shaken. Horse charge straight away.
- Press either button twice to take the nearest enemy. Both work on a whole group, and Escape drops the order.

- **A slimmer bottom panel.** The orders have short names and sit in one row, the selected unit's numbers sit under its name, and the tabs are only a little bigger than before. Point at an order for its full name and what it does.
- **Roman foot you can tell apart.** Hastati carry red shields, principes ivory with a white plume, triarii black with a black crest, front and back. Tabs now show the soldier himself: before, every tab of foot in both games showed its officer, so they all looked the same.

Look out for:
- Horse and triarii have nothing to throw or fire, and gun and scorpio crews can't attack, so those buttons are greyed for them.
- Fixed: the Roman start screen now gives the real army sizes (about 10 and about 30 units).

## Frontier Strike: Lantern Row, a neon district at night; Decay soldiers readable in the dark (Dec 2026)

What you can try:
- **Lantern Row**, a new map (pick it on the menu; plays in both looks): a colony district at night with tower blocks along the edges, shophouses and street-corner blocks whose roofs you can stand on, railed skywalks joining the roofs over the side streets and over the central plaza, outside stairs and ladders up, a two-storey stairwell block overlooking point A (and C), and market stalls along the streets and round the plaza where point B stands. Fair the usual way: the east half is the west half turned round.
- **Always night there**: it plays as a rainy night (new) or a clear night, whatever the weather menu says. The rainy night is only used on Lantern Row, so the other maps' Random weather is unchanged.
- **In the Decay look**, Lantern Row is dressed far more densely than the other maps (signs, strip lights, cables, posters, puddles) under a tall painted city skyline.
- **Decay soldiers at night** now show a soft rim of their team colour on the sides turned towards you and a little light on their own colours, so you can make out a body against the dark instead of a few glowing dots. Walls still hide them completely, and their bodies are no brighter than in the standard look.

Look out for:
- How the skywalks play: they are high ground over points B and the side streets, but open on both sides.
- Whether the night rim feels fair to you; it is set in decay.json (soldiers.night) and easy to turn down.

## Frontier Strike, Decay look: scopes you can see through (Dec 2026)

What you can try:
- **Scopes work in Decay.** Raise the marksman's scope (or a variable or thermal scope) with the Decay look on: the eyepiece shows a clear magnified picture again. Before, you saw only a dark blur with no eyepiece at all.
- The picture inside the glass is drawn finer than the world around it, with lighter dither and grain and a little more light, so a soldier at 60 m is easy to pick out while it still looks of the era.
- While the scope is up, the Decay fog is pushed back to where the standard look's fog sits on that map, never further, so a scope sees exactly as far in both looks.

Look out for:
- At night a plain scope is as dark as it is in the standard look; that is the night, and what night vision and the thermal scope are for.

## Frontier Strike, Decay look: low-poly soldiers and guns (Dec 2026)

What you can try (Settings, Look, Decay):
- **Soldiers of the era.** Every soldier in Decay is rebuilt chunky and low-poly (about 600 to 950 triangles, against about 11,000 for the detailed ones), with flat colours, the same animations, and the same heights and hit zones. Dark kit is lifted so they don't vanish at dusk.
- **Faction marks that glow.** Legion armbands and Coalition markings light themselves a little, so the screen's neon bloom carries them through fog and night: crimson for the Legion, blue for the Coalition, from 10 m out to 40 m.
- **Low-poly guns**: plain boxes and six-sided barrels and scopes, wobbling with the rest of the world.
- **Your muzzle flash lights the fog**: each shot warms the haze round you for a moment.

Look out for:
- The Coalition's blue marks are small on some soldiers (they are small in the soldiers' own designs).
- Anything that looks wrong on a particular soldier: say which, and it can be fixed in the Sprite Forge chat or the Decay soldier tool.

## Frontier Strike, Decay look: bolder textures that read at play distance (Dec 2026)

What you can try (Settings, Look, Decay):
- **Walls and ground you can read from across the map.** Every repainted texture is now merged into chunky blocks (about 16 texels a metre on big walls), so fine speckle drops out and bold shapes stay: pale caps, recessed seams with a lit edge, dark kick plates, wide stripes, big stains and rust runs, chunky ribs on the hall walls, mortar lines on concrete.
- **Stronger light painted into the corners.** Walls go properly dark at their feet and in corners, top edges catch the light, and lamps and neon throw bigger pools of colour.
- **Open ground has real texture**: broad light and dark patches with chunky stones on gravel, grass and sand, instead of a smooth wash.
- **A calmer screen**: the ordered dither and the grain are both lighter, so they no longer bury the texture.

Look out for:
- Any wall that looks too blotchy or too dark, and how the Refinery reads by day (its haze is a touch lighter to keep enemies easy to spot).

## Frontier Strike: the view no longer starts underground after a long load (Dec 2026)

- **Fixed:** on Halvard Valley in the Decay look (and a little in the standard look) your view could start several metres underground for a few seconds after the match began: no floor, no gun, just the sky colour. A long map load left the first frame with a negative time step, which grew the landing dip instead of easing it and also held the match back while its clock caught up. Frame times can no longer go below zero.

## Frontier Strike: the Decay look gets its own art (Dec 2026)

Decay no longer wears the standard look's textures under a filter. What you can try (Settings, Look, Decay):
- **Its own textures.** Every wall, roof, tank, container, crate, barrier and sandbag is repainted at the size games of the late 1990s used (mostly 64 by 64 pixels, about 32 to a metre), from a few colour steps each: stained concrete panels with seams and rivets, corrugated metal with rust runs, cinder blocks, cracked rubble with rebar. The busiest walls come in three versions, so a street of prefabs doesn't repeat. Signs and stencils use an invented script.
- **Ground you can read.** Gravel, cracked tarmac, steel plates, floor tiles and rubble, tiled per kind of ground over the map's own colours.
- **Light baked into the corners**, as those games did it: darker at the foot of walls and in corners, lighter on top edges, and coloured light from lamps, lit windows and neon signs spilled onto nearby walls and the ground. The standard look's smooth weathering is off in Decay.
- **A dressed, neon-lit world.** Neon signs and strip lights on buildings, cables strung overhead between them, wall-mounted air conditioners, pipes, rooftop billboards with made-up adverts, torn posters, and puddles that hold the neon's colour. All flush, overhead or flat: none of it is cover, and the rules never see it.
- **A painted sky per map** instead of a flat colour: stars, cloud bands, a bright haze along the horizon, neon city glow, and a distant skyline (mesas on Colony and Broken Ridge, refinery stacks, masts on the Outpost, a city with lit windows beyond Halvard Valley). It replaces the smooth mountains.
- **Grain** a little lighter (0.11 to 0.085), now that there is real texture under it.

Look out for:
- Halvard Valley takes about 2 seconds longer to load in Decay on a slow machine (the corner lighting is worked out once per map).
- Enemies at 40 m still stand out on every map by day and night (checked, including Halvard Valley now); Refinery by day is the closest, at 91% of the standard look.

## Frontier Strike: the Decay look, stage 1, now live (Dec 2026)

What you can try:
- **Look: Decay** on the main menu or in **Settings, Look** (or ?look=decay, or decay.html). Standard stays the default; switching restarts the game. Decay is the same game as if it came off a 1997 console disc. Drawn small and enlarged with hard pixels, models wobble as they move, textures warp and lose their smoothing, colours are cut to a small dithered palette, a short coloured fog closes the view, and lamps, lit windows and beacons glow through it.
- **Film grain** in the Decay look: a fresh speckle 24 times a second, strongest in the mid tones, dithered with the rest of the picture. It holds still if your device asks for reduced motion.
- The A, B and C point letters now show through the fog; lamp halos are smaller (one beside you no longer fills a corner); Halvard Valley is lighter by day; Outpost at night is a dark teal rather than purple.
- **Settings, Old television** (Decay only): scanlines, a curved screen and a darker edge. Off by default.

Look out for:
- Spotting enemies at range: checked to be at least as easy as in the standard look on every map at 40 m, but say if any spot feels harder.
- Soldiers and your gun are still the standard models (stage 2 thins them).
- Your frame counter (Settings, Show frames per second) in Standard against Decay, on Colony and Halvard Valley.

## Sprite Forge workshop: work is kept again (23 Dec 2026)
- The workshop saved a copy of every built-in model along with yours. With more than 950 of them that no longer fitted in the browser's store, so nothing was kept after a reload. It now saves only the units you have added or changed.

## A Not So Fragile Antiquity: triarii, horse, scorpios and the chief's guard join the battle (23 Dec 2026)
- Rome gains the triarii (a half-size third line of veterans who kneel with spears planted), a squadron of equites on each wing and a scorpio with its two crew. A grand battle has four maniples of triarii, four squadrons and two pairs of scorpios.
- The Gauls gain the soldurii (mailed nobles who stand in a ring round their chief), a band of spearmen and a squadron of noble horse; three bands and three squadrons in a grand battle. In a forest both sides leave their horse and engines behind and bring light troops.
- Spears: triarii and Gallic spearmen who stand still with an enemy coming at them plant their spears. Triarii are nearly twice as hard for horse to break from the front, and horse that ride onto planted spears lose a fifth of their riders at once.
- The computer keeps the triarii back until half the hastati and principes have given way, and the soldurii by their chief until the host is in trouble. When you relieve a tired unit, triarii step in only if nobody else can.
- Horse thrust with the spear first and draw swords if the fight drags on. The scorpio looses a bolt every 11 seconds, which mail does not stop and which can go on into the man behind.
- Hover tips, odds, orders, help text and tab letters (T, E and S) cover all of them.
- Both games now share one file for how a crew serves its piece (`crews.js`).
- Fixed in both games: two squadrons charging each other could ride between each other's files and never meet.

## Both battle games: torches, reserves that refill, places that help you, and new 1815 maps (23 Dec 2026)
- Torches. One or two burn in the ranks of every unit in the Grim look, held up from somewhere among the men, and light the ground and the men round them. Places that are held have a pair standing at them; camp fires, burning houses and gun flashes throw light too. Settings has a Torches choice (In the Grim look, Always, Off).
- Reserves start a quarter bigger and fill up again: 2 men a minute from the rear, and 3 more for each point of every place with buildings you hold (more in a grand battle), up to half as big again as they began. The count at the top shows the rate.
- Four kinds of place that help whoever holds them: a watchtower (1815: a windmill, with turning sails) sees light troops hiding in woods, a spring rests the men on it, a camp gives a dozen men or more to the first side there, and a shrine (1815: a chapel) steadies the whole army.
- Scenery: old earthworks, broken walls and fallen trees to fight behind; orchards, ricks, carts, wells, woodpiles, boulders, milestones, tents, jetties and boats.
- Over the Top: 1815 has the new grounds: Fields and river, Farmland, Deep forest with paths, Villages, Market town, with the same forest and river rules as the Roman game. In a forest both sides swap most of their horse for light infantry. Farms have barns.
- Three new Forge models (watchtower, windmill, Brabant barn) and a torch sprite both games share.

## A Not So Fragile Antiquity: new battlefields (23 Dec 2026)
- Six kinds of ground on the start screen: Fields and river, Farmland, Deep forest, Hamlets, Gallic town, Italian colony. Random deals the first three two times in three.
- A wide river that can only be crossed at a bridge or a ford. Marches and charges find the crossing by themselves, and the bridge and the ford are worth 2 points each.
- Many more woods, with paths cut through them. Formed men crawl among trees and never keep their ranks there, so they and horse go by the paths, strung out three abreast. Light troops move freely, and hit men on a path a third more often from the trees beside it.
- Towns of the time. The Gallic town has a timbered bank, round houses, long halls and granaries in fenced yards, and an open assembly ground. The Italian colony has stone walls and gates, straight paved streets, tiled houses and a forum with a temple. The church, tower and market square are gone.
- Gallic javelin men join the enemy, and both sides bring more light troops to a forest. Small period fields, stooks of corn, brooks, a sacred grove.
- Five new Forge models: Gallic javelin man, long hall, granary, tiled house, temple. Hover tips cover all the new ground.

## A Not So Fragile Antiquity: round 1 of new sprites (23 Dec 2026, on a branch for approval)
Eight new Sprite Forge units for Rome and the Gauls in 225 BC, made by `tools/gen/ancient-units.mjs` like the first eight. Not in the game yet.
- Triarius (`antiquity-roman-triarius`): mail, greaves, a bronze helmet with a tall black horsehair crest, a grey-bearded veteran's face, a big dark red scutum and a long thrusting spear. Every Roman foot animation; the shield wall is the triarii kneeling behind their shields with the spear butt grounded and the point up, and the throw is an overhand thrust (they carried no pila).
- Soldurius (`antiquity-gaul-soldurius`): fine mail, a dark red check, an iron helmet with a plume, a gold torc, an oval shield with an iron boss and the long sword. The Gallic foot animations.
- Gallic spearman (`antiquity-gaul-spearman`): a green check, a red-brown cloak, a plain oval shield and a long spear, with spear drill of his own for every Gallic foot animation.
- Eques (`antiquity-roman-eques`) and Gallic noble horseman (`antiquity-gaul-noble-horse`): on the Napoleonic cavalry body with their own rider parts (the foot gear moved onto the horse) on a dark bay and a good grey. Idle, trot, gallop, charge with the spear levelled, sword-slash, spear-thrust and death-fall; the spear is carried upright on the move.
- Scorpio (`antiquity-roman-scorpio`) on the Forge's gun body: a tripod, a stock with a windlass, two sinew springs in a plated frame and two bow arms on bones of their own; idle (loaded), walk, loose (the arms snap forward and the bolt goes) and death (the stand smashed, the machine on its side). Two crew: the windlass man (`-windlass`) and the loader (`-loader`), each with idle, walk, load, loose and death.
- New gear in the ancient library: the triarius' scutum, long spear and crested helmet, a veteran's face, cropped hair, two Gallic shields, the Gallic spear and the scorpio bolt.
- `tools/gen/antiquity-pack.py --next` packs units waiting for approval into the game's sprites folder but lists them in `not-so-fragile-antiquity/meta-next.js`, which the game does not load, so they cost nothing until they are wired in.

## Over the Top: 1815: Fight the undead (23 Dec 2026)
- New Enemy choice on the start screen: The French, or Fight the undead. You are always the British. The undead army is the French order of battle drawn from the undead Sprite Forge sheets (merged from pull request 16), with each line infantryman given one of the six line variants, picked from the battle's seed so a replay looks the same.
- The undead sheets and their layout load only when the mode is chosen, and the living French sheets are dropped while it is on, so only one French army is ever held in memory. Phones and small tablets use three of the six line variants to stay within their memory.
- The dead are renamed everywhere you read them: regiment names ("the drowned 45e", "45e Régiment de Ligne, risen from the field"), toasts, the strength bar, and the end screens. The tutorial is always fought against the living.
- Rules are unchanged: same stats, same AI, same morale.

## Both battle games: a strip of unit tabs with break markers (23 Dec 2026)
- Each unit is now a small tab: its officer, a letter for its type and its own number (L44 is the 44th, line infantry; H1 the 1st hastati). Hovering a tab pops up its full card straight away, with Select, Own orders and Reinforce.
- Groups are made with break markers: the units between two breaks are one group. Drag the + between two tabs to add a break (or click it to put one before the selected unit), drag tabs and breaks to rearrange, and drag a break off the strip (or use its menu) to remove it.
- Click a break for its group's menu: select the group, or hand it to an AI commander. A break under a commander turns gold and shows the stance's letter.
- No starting groupings: every battle starts as one group. Keys 1 to 9 follow the order of the tabs.

## Both battle games: no marching through the enemy (23 Dec 2026)
- Whenever men of two enemy units touch, there is a melee: the unit walking into the other strikes with the same shock as a charge, whether or not either had picked the other as a target. Guns and garrisons never start it, but can be struck.
- Friendly units can march through each other, at seven tenths of their pace while inside the other's ranks.

## Over the Top: 1815 and A Not So Fragile Antiquity: groups, AI commanders, grand battles, breaking off (23 Dec 2026)
Both games:
- Your own groups replace the brigade headers. Drag a card onto another group (or onto New group), or use the small menu on each card. Double-click a group's name to rename it; fold a group away with its arrow. Click a name (or B) to select the whole group.
- Commander: hand a whole group to an AI commander with a stance (Attack, Hold, Defend a place, Support another group, or his own judgement), then click the map to show him where. A flag marks the place. Units keep their place in the group's shape.
- Own orders (O): any single unit can be left to fight on its own. Any order you give takes a unit back.
- Grand battle size: a corps each in 1815 (26 British and 30 French units, 35 minutes) and a whole legion against a Gallic host in 225 BC (20 Roman and 19 Gallic units, 30 minutes). Cards turn compact when there are many.
- Break off (G): pull a unit out of a melee. It falls back about 70 paces at a run, but the enemy gets a last round of blows as it turns and it comes out shaken and disordered. Horse get away from foot at half the cost; foot cannot outrun horse. The AI uses it too when a fight is hopeless.

## Choose your era on the start screen (23 Dec 2026)
- The start and end screens of Over the Top: 1815 and A Not So Fragile Antiquity have an Era choice, 1815 or 225 BC, that switches between the two games. A Not So Fragile Antiquity goes live as an early build.

## A Not So Fragile Antiquity: hover tips for everything you command (22 Dec 2026)
- Point at any order for what it does, when to use it, its key, and what it would do for the selected unit right now (who would relieve whom, the odds of a charge, how many men a draft brings).
- Greyed orders say why they cannot be used, on hover and on click.
- Unit cards explain what the unit is for, its pila, its morale and energy bars, and any trouble it is in (disordered, wavering, tired).
- The strength bars, clock, reserve, points, map and top buttons have tips too. Pointing at a unit on the field now says what it is for and how it is holding up in words.

## A Not So Fragile Antiquity: first look (22 Dec 2026)
An early build for Matthew to steer, not the finished game. Rome against the Gauls in 225 BC, on the Over the Top: 1815 engine, in its own folder (`not-so-fragile-antiquity/`). The 1815 game is unchanged.
- Eight new Forge soldiers on a new ancient body (`ancient-infantry`): hastatus, princeps, velite and centurion; two Gallic warriors, a gaesatus and a chieftain. Romans have a pilum set and a sword set, the throw, the stab, the shield wall and the testudo. A Gallic round house stands whole, burns, falls in and ends as charred posts.
- One skirmish: three maniples of hastati, two of principes and the velites against four warbands and two bands of gaesatae, on open country or hamlets.
- Pila are thrown by themselves at about 30 paces, two volleys a maniple. They kill a few, drag down shields and disorder the target.
- Men tire. Gauls hit much harder in their first rush and tire nearly twice as fast.
- Relieve the line (E): the nearest fresh unit behind takes over and the tired one falls back to rest.
- Testudo (T) and orbis (Q) replace the square. Hedges are now partly wattle fences, stone walls are banks with a palisade, and bridges are timber.
- Parchment panels with Cinzel and EB Garamond, after Imperium. Horns, carnyx, shields and pila are made live in the browser.
- `preview.html` plays the computer against itself. Still to come: triarii, horse, chariots, slingers, archers, engines, the marching camp, the oppidum and the tutorial.

## Imperium, battle healing and river crossings (22 Dec 2026)
- Units that stay out of the fighting for a full round get 3 men back each turn; your bodyguard gets 12 back out of combat and 5 even while fighting. Healed men walk back into the ranks.
- Every bridge and ford now has dry land on both banks, and the two banks are always joined (a second crossing is added where a river had only one).

## Imperium published as a standalone page (22 Dec 2026)
- New folder imperium/: the Roman Republic game built as a claude.ai artifact, now playable at https://accipiter117.github.io/Atlas/imperium/ (one self-contained index.html with its map, sprites, portraits and fonts).
- Saves on this page go to the browser's local storage; the export and import save file in the menu moves a game between this page and the claude.ai version.
- The offline worker (sw.js) leaves imperium/ alone, like the other standalone pages, so it always loads fresh and never falls back to the strategy game's page.
- README links to it.
## Sprite Forge and Over the Top: 1815, the undead French army (23 Dec 2026, on a branch for approval)
- Every French unit now has an undead twin, built from its own living parts so it keeps its uniform, kit and weapon: grenadier, Old Guard, voltigeur, chasseur, sapeur (a skull with a ragged beard), officer, both foot gunners, the horse gunner, the cuirassier, chasseur a cheval and hussar on dead horses, the 8-pounder and the limbered 8-pounder with its dead team and skeleton driver. Model ids are the living id plus `-undead`.
- Dead horses: ribs through the hide, a skull for a head with dark sockets, a faint glint and teeth, lower legs bare bone, a thin mane and a ragged tail. Riders and the limber driver use the foot soldier's undead parts moved onto the horse, so every rotting piece works on foot, mounted or driving.
- Guns: rusted, faded and mud-caked, with spokes gone from the wheels. Brass and bronze are a dull dark green on every undead unit.
- Two more line variants: `-fresh` (rotten flesh still on his face and hands, the coat closed) and `-cap` (a bloodied forage cap, his greatcoat roll lost and his bayonet snapped). The torn-flank man also carries a broken bayonet and the bare-bones man has lost his roll. Six line variants in all.
- Foot units keep the undead movement (a lurch, a lolling head, the collapse into a heap); a right arm hangs on the march only where he carries a musket, so gunners and officers keep hold of what they carry. Riders and guns move as the living.
- Game sheets: `tools/gen/over-the-top-1815-undead-sheets.py` makes the battle's sheets for 15 undead units (all six line variants, grenadiers, Old Guard, voltigeurs, officer, cuirassiers, hussars, the gun and both gunners), each the same size and layout as the living sheet it stands in for, in `over-the-top-1815/sprites/undead/` with their layout in `over-the-top-1815/undead-meta.js`. The game does not load them yet.

## Sprite Forge: undead fusilier, white bones and three more variants (23 Dec 2026, on a branch for approval)
- Bones are white now so they read clearly at game size, and rotten flesh is a putrid olive, in patches here and there (more skeleton than zombie).
- The skeleton shako has lost its eagle plate, chinscales and cockade, so nothing bright sits on its front.
- Four undead fusiliers, all with the same animations: the open ribcage (`napoleonic-french-line-undead`), the torn flank with a bare left arm and no jaw (`-flank`), the bandaged head with thigh bones through his trousers (`-bandage`) and bare bones with his legs and arms all bone (`-bones`).
- New reusable parts: `shako-1812-skeleton`, `bandage-undead`, `skull-jawless-rot`, `habit-veste-flank-R`, `sleeves-french-bare-left` and `-bare-both`, `trousers-white-gaiters-femurs`, `-bones` and `-undead-left`. Rotten flesh is added per model as small extra pieces, made by `rot()` in tools/gen/forge-undead.py.

## Sprite Forge: undead French line fusilier (22 Dec 2026, on a branch for approval)
- New model `napoleonic-french-line-undead`: the French line fusilier as a half-rotted skeleton in his tattered uniform, for Over the Top: 1815. Same body, size, camera, eight facings and all 19 animations, with the same frame counts and lengths as the living fusilier, so his sheet can stand in for `fr_line`.
- The look: a skull under a dented, sagging shako with its eagle plate gone green, bony hands, the right forearm and right shin down to the bone, ribs through rents in a faded blue habit-veste, yellowed torn lapels, darkened red, rags at the hem and cuffs, old blood, grave mud, a split knapsack and a rusty musket. Bone is dirty ivory, the blue a faded navy.
- The movement: his head lolls to one side, he lurches as he marches, his knees stay stiff, and his right arm hangs instead of swinging. All three deaths are new: the knees fold, he collapses into a heap of bones and rags, and the shako (on a bone of its own) rolls away.
- Reusable undead parts in the line-infantry library, so undead British, gunners and riders can follow from the same pieces: `skull`, `skull-bare`, `skull-jawless`, `skull-fresh`, and rotted copies of the living French parts (`sleeves-french-undead` and `-left`, `habit-veste-undead`, `trousers-white-gaiters-undead`, `pack-french-undead`, `shako-1812-undead`). `tools/gen/forge-undead.py` makes them from any living part with the same bones, and writes the model and its undead animations.
- Not wired into the game yet.

## Over the Top: 1815, horse and guns in the streets, easier pointing (22 Dec 2026)
- Town streets are open to horse and guns again: blocks no longer swallow the street cells next to them, and streets are wider.
- Horse and guns among houses go in file and follow each other's tracks round corners; marching columns narrow to three files. They open out again once clear.
- Horse ride round houses and woods instead of into them, on the march and on a charge (the charge finds a way by the streets). Orders that land on houses stop them in the nearest street.
- Hovering and clicking a regiment now works anywhere over the block it covers, with a margin that grows as you zoom out, not just on a soldier's figure.

## Over the Top: 1815, towns, villages, guns against buildings (22 Dec 2026)
- New ground choice on the start screen: Random, Countryside, Villages or Town. Towns have a street grid, walled blocks of terraced houses with kitchen gardens, a market square with a church and tower, and four quarters to hold. Villages are walled hamlets either side of a lane on the main roads.
- Built-up blocks slow foot, keep out horse and guns (they use the streets) and block the view, so streets become fire lanes.
- Buildings now fall through the full collapse sequence frame by frame as they take damage, and the garrison's cover falls with the walls.
- Guns that keep firing at a target that stays put find the range: tighter aim, fewer short balls. A toast tells you when your battery has the range.
- Drafts for foot fall out of the nearest building your side holds instead of marching from the field edge, when that is nearer and safe.

## Over the Top: 1815, lighter default grain (22 Dec 2026)
- Film grain now starts at 50 instead of 60 (the preview slider showed 70 but ran at 60; both now start at 50). The slider in the lens panel still goes from 0 to 100.

## Over the Top: 1815, battle damage (22 Dec 2026)
Visual only, no gameplay impact.
- Marching troops wear the ground down in six stages (trampled grass, worn patches, bare earth, mud, deep mud, churned wet mud), painted pixel by pixel into the terrain itself in its own grainy style. A first pass is faint; ground crossed again and again turns to mud. Each patch of ground has its own thresholds, so tracks come out ragged rather than even. Guns cut two narrow wheel ruts, horses pock the ground over a broad band, infantry leave light boot marks. Hedges, water and bridges are never painted over.
- Trees hit by roundshot or musketry splinter, then snap, and can catch fire, burn with smoke and end as charred trunks.
- Buildings under fire show shot holes and scorch marks, smoke, then burn, and finally fall to a roofless shell and then rubble (frames from the Forge farmhouse sheet).
- Blood stays as flat pixel spatter, with smaller drops and more of them.
- The stream no longer has an even dashed line down its middle (it read as road markings); broken ripples at odd angles instead.

## Atlas: music, starting with Rome (Dec 2026)

- Background music, all synthesised live in the browser (nothing to download), on the Music volume slider in Settings. It starts on your first click, as browsers require.
- Rome's soundtrack: three peace tracks (Forum, the Imperium map music; Via Appia, a walking procession with lyre, frame drums and aulos; Palatine Evening, slow water organ and lyre) and three war tracks (Legio, which builds from drums to cornu calls, a men's choir and the army's shout; Carthago, a galloping 12/8 with tuba and frantic aulos; Bellum, a slow, heavy dirge march).
- The music turns to the war tracks with a crossfade while you are at war with another civ (not raiders or city-states), and back to peace when the wars end. Tracks rotate at random within a mood, never the same one twice in a row, with a short pause between.
- Every civ uses Rome's soundtrack until it has its own.
- tools/music-preview.mjs renders a soundtrack offline to check its levels and make previews.

## Over the Top: 1815, queued marches and route lines (Dec 2026)

- **Queued marches:** Shift-click the ground to queue stops, and the regiment (or group, keeping its shape) marches to each in turn. Any other order, or Halt, clears the queue.
- **Route lines:** a regiment you have selected or are hovering over shows its route as a dashed line. The line runs by way of any bridge or ford to where it is marching, then through each queued stop, numbered. A charge shows as a red line to its target.
- **Grain:** a touch lighter by default (60, was 70).

## Over the Top: 1815, dark full colour and smaller soldiers (Dec 2026)

- The Grim look is reworked again, now that the grain carries the photographic feel. Colour is back at high saturation but in dark tones:
  - The red coats go to a deep crimson close to the blood.
  - The French blue goes to near navy.
  - Grass, crops and woods go to deep greens.
  - Earth, stone and skin are darker and richer.
  - A light dark haze closes in away from the focus.
- The grain's colour speckle and the lens colour fringing are toned down so they don't sparkle on the small sprites.
- Soldiers, horses and guns are drawn 20 per cent smaller; houses and trees keep their size. Clicking, muzzle flashes and colours follow.

## Over the Top: 1815, a tutorial like the 1917 game's (Dec 2026)

- A Tutorial button on the start screen (ringed in orange until you have done it once) plays about five minutes of guided battle on a small fixed field. It follows the pattern of the 1917 Over the Top tutorial:
  - Each step freezes the battle and shows an orange box, dims the field except the thing to use, and rings it with a turning dashed circle and a line from the box. Only the action being taught goes through.
  - Doing it lets the battle run for a few seconds so you see what happened, then the next step freezes it again.
  - The French wait until the tutorial is over. Skip tutorial is always there.
- The steps:
  1. Take command of the 92nd.
  2. March.
  3. Drag a line (the readout shows how deep it will stand).
  4. Read the ground and the contour lines.
  5. Hover a French regiment for the odds.
  6. Form square, then watch cuirassiers charge it and be thrown back.
  7. Back to line.
  8. Garrison a farm with the 44th.
  9. Take a whole brigade.
  10. The aim of the battle, then Start the battle.
- Hover tips now follow the camera: what is under a still pointer is worked out every frame, so a tip no longer hangs on after the view moves.

## Over the Top: 1815, an AI against AI preview and stronger grain (Dec 2026)

- `over-the-top-1815/preview.html` (or `?demo` on the game's address): both armies commanded by the AI, with no start screen and the full HUD and visuals. Matthew can watch it and point at what to change. The camera moves to wherever the fighting is hottest every 14 seconds, unless you have clicked in the last 30 seconds. A new battle on a new field starts 8 seconds after each one ends. It plays on Normal, and `?size=skirmish` gives a skirmish. The French division commander now runs either side.
- More room between soldiers: 11 paces between files (was 8.5) and 12 between ranks (was 10), with the same increase in columns and squares, and more room between troopers and skirmishers.
- Dragging a line now gives the frontage you draw:
  - The camera holds still while you drag, so the ground under the pointer doesn't move and shrink the line.
  - A single regiment gets the whole length; the gap between regiments only applies to a group.
  - A readout by the drag line says how the line will stand, for example "19 men wide, 1 rank deep".
- Skirmishers show their edge:
  - A fifth of their shots go at the enemy officer.
  - The voltigeurs are a little better: 240 paces and 1.2 times a line soldier's aim, up from 230 and about 1.05.
  - Hovering your own regiment gives its reach and aim against a line soldier's.
  - The attack odds now compare each shot's chance with a line soldier's, include the wood bonus, and say whether the target is in range. The old odds wrongly rated skirmish fire below a line's.
- Soldiers march properly again. A man who caught up with his place in the ranks flicked to standing still and back every other frame, restarting his walk on its first step, so regiments glided. Men now keep stepping while their regiment moves, each starts his stride at his own point so nobody is in lockstep, and every footfall has a small rise and fall (bigger at the run, and once per stride for galloping horses), different for each man.
- The grain also reads on the soldiers and buildings now: it is nearly as strong in dark and bright tones as in the mid-tones, where it used to fade away on black bonnets, dark coats and white belts. The grain is laid over the whole finished picture; only the HUD, labels and tips stay clean.
- The film grain is stronger and coarser (default 70, clumps of about one and a half and three screen pixels): at the old size it was smeared away on screens where the picture is drawn at reduced resolution.

## Over the Top: 1815, contour lines and a truly grim look (Dec 2026)

- Contour lines are drawn on the ground (and faintly on the corner map): a line every 3 units of height and a heavier one every 9, traced through the height grid, so ridges, crests and hills read at a glance. Lines packed close together mean a steep slope.
- The Grim look is reworked. Matthew found the old one looked like evening rather than grim, because it mostly darkened everything. Now it keeps daylight brightness but bleaches the scene:
  - Most colour is drained, but reds keep theirs, so redcoats and blood stand out.
  - Contrast is harder, the light is cold and flat with a muddy cast, and pale powder-smoke mist replaces the darkness away from the focus.
  - The vignette is lighter, and the fields carry more trampled mud.
- `?seed=123` in the address fixes the generated field, for testing or sharing a map.
- Film grain over the whole picture, after the photographed-miniature look of O Empire! Ward Off Thy Rot. It clumps at two sizes, is strongest in the mid-tones, and changes 24 times a second like film (it holds still for players who ask for reduced motion). There is a Film grain slider in Settings. A touch of red and blue colour fringing towards the edges of the frame goes with the Lens setting.

## Over the Top: 1815, woods that matter and hover tips everywhere (Dec 2026)

- A choice of size on the start and end screens, both on a newly generated field:
  - Skirmish: a brigade each on a field about a third the size, with the village, the chateau and one farm. Smaller reserves, quicker French cavalry and Guard, and 15 minutes to nightfall.
  - Battle: a division each on the big field, 25 minutes.
- The field generator scales its spacing to the field's size, and the chateau is left out if a small field has no clear spot for it.
- The French storm a garrison after about 40 seconds of trading fire with it, instead of waiting for it to weaken. A regiment sent to garrison a building picks the order up again if it stalls, for example after routing and rallying.

- Horse and guns can no longer go into woods. They find their own way round (and round the stream by bridge or ford) with a proper route search over the field, and an order into a wood is refused with a note. Routing horsemen are kept out too.
- Skirmishers now have a clear edge among the trees. They move almost as fast as on open ground and take a third of the hits (was nearly half). They aim a quarter better, and they are hidden from anyone more than 160 paces away until their own smoke gives them away. In melee they defend at 1.7 times strength (other troops 1.3), and formed infantry storming into a wood from outside fight at three quarters. Formed troops in a wood still shoot worse and cannot form square.
- Hover tips everywhere:
  - Hovering one of your regiments shows its formation, strength and morale, then what its ground is doing for it: hidden in the wood, lining a hedge, garrisoned, disordered, wading, on the road, in view of or hidden from the enemy guns.
  - Hovering an enemy adds the same ground notes to the odds, and the fire odds now include their cover.
  - Hovering the ground explains it, worded for the regiment you have selected (for example "Your horse cannot go in" over a wood), including ridges, crops and what each place is worth.
- A skirmisher card reads "Hidden in the wood" while they are concealed.
- Less memory: shadow silhouettes are kept at half size, since shadows are only drawn at half resolution (about 340 MB less once the sprites are unpacked).
- The defeat message no longer says the French hold the village when they don't.
- Reverse slopes now work as described. The sight check skipped the last 6 per cent of every line, which near a crest meant the crest itself, so regiments 45 paces behind it could still be seen. Only the ground right under each end is now skipped, and the British start 75 paces behind their crest, where they are hidden.

## Over the Top: 1815, a bigger battle on a new field each time (Dec 2026)

- A field generated fresh every battle, about three times the old size: fields of crops, stubble and ploughland with hedgerows along many edges, a ridge for each army, a stream across the middle with two bridges and a couple of fords, two roads north to south and one behind each ridge, woods, two or three walled farms, a chateau on one flank and a two-building village on a road. The generator is `over-the-top-1815/map.js`.
- The ground now matters. Infantry can garrison a farm, the chateau or a village building (select them and click it): they fire all round, take about a third of the losses from muskets and roundshot, cannot be charged by horse and are hard to storm. Woods give cover, block the guns' view and slow everyone, with no squares and no cavalry charges inside, and skirmishers do best there. Hedgerows and stone walls give cover to men lining them, and pushing through one leaves a regiment disordered for a few seconds (worse shooting and fighting, which blunts a charge). Troops behind a crest are hidden from guns, and guns on high ground reach up to a quarter further. The stream can be waded only slowly, so marches go by bridge or ford on their own. Roads speed columns; ploughland slows horses and guns. Hovering the ground with a regiment selected says what it does, and the attack odds mention cover and line of sight.
- Victory by objectives and breaking: the village is worth 2 points a minute and each farm and the chateau 1, to whoever garrisons all its buildings or else last had troops there alone. The battle ends at nightfall after 25 minutes on points, or sooner if an army breaks.
- A division each side. British: two brigades (four line or Highland battalions plus the 95th Rifles and new 52nd light companies), the Royals and two regiments of light dragoons (new), and three batteries. French: five line regiments, the 4e Grenadiers, two voltigeur battalions, cuirassiers and two regiments of hussars (new), a grand battery of three batteries plus a horse battery, and the Guard in reserve. Guns now reach 1,400 paces, so the grand battery can hit the British forward slope from its own ridge.
- The French commander gives each regiment a job: garrison one of the nearer buildings, or take a place further on, in pairs that wait for each other before going in. Badly hurt regiments fall back to take on drafts; batteries with nothing in sight move up; the horse only charges men caught in the open.
- Commanding a division: shift-click regiments (or their cards) to make a group, click a brigade's name or press B for the whole brigade, and orders go to all of them. Dragging a line shares its frontage out between the group from left to right; a click keeps the group's shape. A map of the whole field sits bottom right: click it to look there. The top bar shows the time to nightfall and the points.
- Zoomed right out is quick again: soldiers are drawn from canvas copies of their sheets, since browsers can crawl when shrinking big images below half size (a second a frame became 20 ms in the test browser).

## Over the Top: 1815, a Napoleonic command battle (Dec 2026)

- New standalone page `over-the-top-1815/`: a real-time battle where Matthew commands a British brigade against a French division on open farmland, seen as a tabletop of painted miniatures. Drag to form lines, volley with drifting powder smoke, form square against cuirassiers, charge with the bayonet, roundshot that skips through the ranks, morale with regiments that break, run and rally (up to three times, with stragglers returning), and drafts from a reserve (R). Easy, Normal and Hard.
- The miniature look from the tilt-shift test: a WebGL2 lens shader (blur growing with distance from the followed regiment, slight fish-eye, vignette, hard sun) over cast shadows made from sprite silhouettes, with a follow camera. The scene lowers its resolution on slow machines (Quality: Auto).
- Sound made live with Web Audio (no files): muskets, cannon, roundshot, melee, hooves, bugle and pas de charge, drum rolls, cheers, wind, and an original fife-and-drum march. Blood splatter that stays on the field.
- Art: the Forge's British and French Napoleonic armies (including the new French units), rendered lighter for the battle and packed as lossless WebP (2.2 MB). How to rebuild them: `tools/gen/over-the-top-1815-sprites.md`.
- A grim look by default (Settings, Look): colour drained, darker, cold shadows and muddy light, churned mud on the field and a smoky haze closing in away from the followed regiment. The bright tabletop look is still there as an option.
- A slimmer interface: a small status bar top left, the buttons top right, and a compact command strip bottom left, so the battlefield gets nearly the whole screen. U hides the interface altogether.
- Melee follows the Napoleonic rock-paper-scissors from one table: squares beat cavalry, cavalry beats lines, skirmishers and guns in the open, a charging column smashes squares and shaken lines, lines outshoot columns, and guns tear through squares and columns. Flank attacks, units caught forming square, wavering units and cover change the odds. Contact delivers a shock (casualties and lost heart at once, by the odds), then both sides strike by their own strength. A bar over every melee shows who is winning and why, the charge alert names the matchup, and hovering an enemy with one of yours selected shows the odds of firing and charging.
- Zoomed-out speed: fallen men are painted into the ground once they have fallen instead of being redrawn every frame, tree and house shadows are painted once, soldier shadows are drawn at half resolution, and musket smoke uses fewer, fuller puffs. A crash when a charge killed men mid-move (their places fell out of step) is fixed.
- Men cry out when hit, yell as they run (and a British officer calls "I need to fall back at once!"), roar as a charge goes in, shout in melee, and answer "Yes sir" to orders. The cries are synthesised voices; the three recorded lines are CC BY 4.0 from Freesound (theuncertainman, Iceofdoom), taken from Matthew's TravelBattle repo and credited in the game. That repo's other sounds have no recorded licence and are not used.
- More blood (bigger pools and sprays from every death) and more powder smoke (fuller musket clouds that hang longer, heavier cannon smoke).
- Repo plumbing: lint covers the new folder, the service worker leaves it alone like `forge/` and `fps/`, the dev server knows `.webp`, and a smoke test opens the page and plays a minute of battle.

## The French army of 1815 in the Sprite Forge (Dec 2026)

- The French now match the British, unit for unit, with their own uniques: line grenadier, light infantry chasseur, Old Guard grenadier (in place of the Highlander), voltigeur (in place of the rifleman), sapeur, cuirassier, chasseur a cheval, hussar, the Gribeauval 8-pounder unlimbered and limbered (with a driver of the artillery train), foot artillery gunners with the linstock and with the sponge and rammer, and a horse artilleryman. With the fusilier and officer already made, 15 French units.
- `tools/gen/napoleonic-french.py` adds the French parts to the shared Napoleonic libraries, each derived from the nearest existing part: shakos with tall plumes and cords (red, green, yellow), the Guard and sapeur bearskins, red and coloured epaulettes, voltigeur, chasseur and artillery coats, the sapeur's beard, apron and slung axe, the cuirassier's helmet and breastplate, French cavalry shakos, the train shako and the Gribeauval split-trail carriage. Each unit copies its British counterpart's model, so it has the same animations. No existing part changed. Original designs after the uniforms of 1815, MIT.
- Contact sheet: docs/shots/napoleonic/french-army.png. The Forge unit-list test now also covers the new envoys, generals and archaeologists (envoys checked with the leader models, generals as cavalry), and the workshop smoke test counts 929.

## Atlas: unit upgrades, corps and armies, Great Generals in the field, great works and tourism, natural wonders, barbarian clans, diplomatic access (Dec 2026)

- Unit upgrades: a unit inside your borders with moves left can pay gold to become the next unit in its line (Spearman to Pikeman, Warrior to Swordsman, Horseman to Knight, Catapult to Trebuchet to Bombard, Trireme to Caravel and so on), keeping its experience and promotions. A civ's unique unit upgrades along its base line, and a line upgrades into your civ's unique version where you have one. Price: the difference in production cost times 2 gold, at least 20. The button is on the unit card, with the reason when it is not possible.
- Corps and armies: two units of the same kind next to each other join into a corps (+10 strength) once you know Mercenaries, and two corps into an army (+17) with Mercantilism (fleets and armadas at sea). The joined unit keeps the better health, experience and promotions of the two.
- Great Generals and Great Admirals now take the field when recruited, as well as their old bonus: your land units (or ships) within 2 hexes of one fight at +5 strength. The odds panel shows it.
- Great works and tourism: Great Writers, and the new Great Artists (16, from Thutmose to Bosch) and Great Musicians (14, from Mesomedes to Monteverdi), each create a named great work (The Iliad, David, Spem in alium and so on). Great Prophets and some tribal villages bring relics. Works need slots: the Palace (any 1), Amphitheatre (writing 2), Temple (relic 1), the new Museum (art 2, artifact 2) and Conservatory (music 2), and seven wonders. A work with no slot waits in storage.
- Antiquity sites are scattered on the map, shown once you know Humanism. An Archaeologist (Humanism) digs one up for an artifact (three digs each; a site in another civ's land needs an embassy there).
- The culture victory now runs on tourism: placed works (writing 2, art 3, music 4, relics 4, artifacts 3 a turn), natural wonders in your land, and the old wonder, building and policy influence, against each rival's lifetime culture. An embassy with a rival, or a trade route into their land, makes your tourism a quarter stronger against them. The city panel's buildings tab lists its slots and works.
- Natural wonders: 12 special tiles (Mount Olympus, the Matterhorn, Everest, Vesuvius, Kilimanjaro, the Dead Sea, Lake Baikal, the Giant's Causeway, the Cliffs of Dover, Ha Long Bay, Pamukkale, Zhangjiajie), 2 to 8 a map, with big yields, appeal, tourism and some unique effects; Vesuvius is a volcano. Marked with a gold star and their name.
- Barbarian clans: right-click a camp you know to bribe it (it leaves you alone for 15 turns), hire a unit from it, or pay it to raid a rival. Camps that are paid or left alone long enough settle into free cities.
- Diplomatic access: send a delegation (25 gold) and later open an embassy (50 gold, Writing) with each civ you have met. Each level shows more about them in Diplomacy (capital and cities, then research and population, then wars and faith), lifts their opinion of you, and lets you hear gossip about what they do. War closes both. A civ that dislikes you turns your delegation away.
- New Sprite Forge figures: an Archaeologist in a wide hat with a pick (four regional looks) and a Great General on a caparisoned horse (ten looks).
- The Witcher and Killzone leave out the real-world natural wonders, artists and musicians.

## Atlas: envoy faces for city-states, and crisper leader portraits (Dec 2026)

- City-states now show a regional envoy (one of ten new Sprite Forge figures: Mediterranean, Nile and Persian, Celtic, Chinese, East Sea, steppe, Latin, Orthodox, Norse and Islamic) instead of a cropped spearman.
- Leader portraits are shown at exact multiples of their pixels (128 in Diplomacy, 64 on the leader cards, faction picker, setup summary and theatre roster) so no row of pixels is dropped, and smoothed at the small list sizes.
- In a theatre the faction picker and roster show the theatre's own leaders (Caesar, Cleopatra) rather than the base game's, which a cache could keep before.

## Atlas: wonders, great people, free cities, volcanoes and storms, tribal villages (Dec 2026)

- 12 new wonders with lasting bonuses: the Great Wall and Apadana (classical); Notre-Dame, the Great Mosque of Córdoba, the House of Wisdom, the Tower of London and the Kremlin (medieval); the Venetian Arsenal, St Basil's Cathedral, the Sistine Chapel, the Porcelain Tower and the Torre di Pisa (renaissance).
- 20 more great people: Great Writers (Hesiod, Confucius, Qu Yuan, Ovid, Chrétien de Troyes, Snorri Sturluson, Rumi, Chaucer, Cervantes, Camões) and Great Engineers (Sostratus, Mo Di, Apollodorus, Ma Jun, Anthemius, Villard de Honnecourt, Su Song, Taccola, Leonardo da Vinci, Vauban).
- Free cities: a city whose loyalty falls to nothing now declares itself a free city, held by its garrison and a militia. Its loyalty recovers slowly and falls under the pressure of nearby civs; at nothing it joins whoever presses hardest. Anyone can take a free city by force without declaring war. Your cities losing loyalty now appear in the needs-attention list.
- Volcanoes and storms (with the Disasters option on): some mountains are volcanoes, shown with a glowing crater; an eruption hurts units next to it and may bury improvements, but leaves the land more fertile. Hurricanes at sea, dust storms over desert and blizzards over tundra drift across the map for a few turns, hurting units (ships worst) and tearing up some improvements. Disasters never kill a unit outright.
- Tribal villages (a new setup option, on by default): huts scattered over open land. The first unit in gets gold, faith, a tech or civic boost, a free scout or warrior, a citizen for your nearest city, or a map of the land around. Computer scouts go for them too.
- Traders keep to coastal water until you learn Shipbuilding.
- Saved games: regional resources outside their regions (bamboo in Spain) are tidied away on loading, unless the tile was already improved.
- The new wonders and great people are real-world, so the Witcher leaves them out.
## Leader models and portraits (Dec 2026)

- Every leader now has a portrait of their own, drawn in the Sprite Forge, instead of a face cropped from their civ's unique unit (Trajan and Caesar no longer share a Legionary). 35 leader models (`forge/voxel/models/atlas-leader-<id>.json`) on the ruler template, made by `tools/gen/forge-leaders.py` from period pieces: faces, hair and beards, headgear (laurels, diadems, the Corinthian helmet, the nemes and false beard, a crenellated Persian crown, the Han mianguan, the caps of the Warring States kings, a Scythian hood, a Xiongnu eagle crown, nasal helms, fleur crowns, the Byzantine kamelaukion, a fur-rimmed Rus' cap, a spectacle helm, a Seljuk cap) and upper bodies (toga, cuirass, chiton, broad collar, hanfu with crossed collar, torc and checked cloak, mail, ermine, loros, kaftan). Each carries the owner's colour on a sash, cloak, clasps or collar edge. Original designs after the dress of each period, MIT.
- Drawn three times as big as a unit with the idle animation only, since they exist for portraits; heads are drawn a little larger than life, as portraits want.
- `tools/gen/leader-portraits.mjs` redrew the 35 portraits in `assets/sprites/portraits/`; for leader models `leader-portraits.py` crops a fixed window ending at the shoulders, so every portrait is drawn at exactly twice size and tall headgear loses only its tip. City-state faces are unchanged until envoy models are made.
- Two Sprite Forge tests brought up to date: the unit list now checks the leader models separately, and the world map scenery list leaves out Atlas's own map art (checked in test/render/forgeArt.test.js). The Forge workshop smoke test counts 892 models.
- Contact sheet: docs/shots/leaders/leader-portraits.png.

## Atlas: leader and city-state portraits in the Sprite Forge style (Dec 2026)

- Every leader's portrait (Diplomacy, leader cards, the war alert, the faction picker and the end screen) is now a head-and-shoulders figure from the Sprite Forge sprites, in the civ's colour, instead of the old LPC face. Until the Sprite Forge makes proper leader models, each leader wears their civ's signature unique unit (so Trajan and Caesar share a Legionary face for now). The theatre leaders (Caesar, Cleopatra, Hannibal, Vercingetorix) are included.
- City-states now have portraits too (their region's spearman), on their meeting card and in Diplomacy, instead of a coloured circle.
- Barbarian raiders now wear the new Sprite Forge steppe troops instead of the old LPC figures (skin raiderLook).
- tools/gen/leader-portraits.mjs redraws the portraits; it picks up leader models (atlas-leader-<id>) and city-state envoys (atlas-envoy-<look>) from the Sprite Forge automatically once they exist.

## Atlas: casus belli, warmongering and fear, and a war alert you cannot miss (Dec 2026)

- When anyone declares war on you, a red war alert opens at the top of the screen: who it is, their leader's words, and their casus belli (or that they had none). It jumps the queue ahead of other cards.
- Casus belli: a leader's reasons for war. Defending an ally (they attacked your friend, partner or city-state), a broken promise (they betrayed a friendship, were caught spying, denounced you or attacked you before), a holy war (their religion has taken hold in your cities), competing control (they hold a city you founded, or their cities press on your border), and a formal war (you denounced them five or more turns ago, a warning rather than a reason).
- The computer leaders now only declare war when they have a real reason (not a formal warning alone).
- Warmongering: every war adds warmonger points by its reason (none for defending an ally, 2 for a broken promise, 4 for a holy war or competing control, 7 for a formal war, 12 for an unprovoked war), plus 3 for each city taken in a war you started and 6 for each city razed. Everyone who has met you thinks less of you for it (up to -25), and it fades in peace.
- Fear: a leader much stronger than you fears you, much more so if you are a warmonger. A frightened leader gives way in deals: it values what you ask for more, and agrees to treaties (open borders, pacts, alliances, friendship) with less goodwill. The Diplomacy screen shows who fears whom, who is a warmonger, and your casus belli against each leader; the war buttons say whether a war would be justified or unprovoked.
- City-states can now never get a settler from any source (they could already never train one or found a city).

## Atlas: wonders with real, lasting bonuses (Dec 2026)

- Pyramids: districts 15% and builders 25% cheaper in every city, a free builder, +1 production on every desert tile you work.
- Hanging Gardens: 20% faster growth and +1 housing in every city; this city's farms +1 food.
- Colossus: a free trader, +2 gold on every trade route you send, +1 gold on this city's coast.
- Great Library: boosts your three cheapest techs when built, +10% science in every city, +2 Great Scientist points a turn.
- Temple of Artemis: +1 amenity in every city, +1 food on every camp, pasture and plantation, +2 housing here.
- Stonehenge: a free Great Prophet, ready to found your religion.
- Oracle: every district that earns great person points earns 1 more, in every city; borders grow 25% faster.
- Great Lighthouse: ships move and see one hex further and cost 25% less; +2 Great Admiral points a turn.
- Colosseum, Petra, Mausoleum, Terracotta Army, Forbidden City, Kotoku-in, Hagia Sophia, Mont Saint-Michel and Alhambra (the theatre wonders) get the same treatment. The Colosseum's amenities, promised in its text, now actually work.
- New effects behind these: great person points, a free great person, tech boosts on completion and housing. Tile bonuses scoped to one city now stay in that city.

## Atlas: historical religions for every civ, and more great people (Dec 2026)

- Every civ now founds its own historical religion: Rome Religio Romana, Greece and Macedon Hellenic Polytheism, Egypt Kemetism, Persia Zoroastrianism, Carthage the Cult of Baal Hammon, Gaul and the Britons Druidism, Han and Qi Confucianism, Chu and Yan Taoism, Wei Mohism, Qin, Zhao and Hann Chinese Folk Religion, the Xiongnu Tengrism, Scythia the Cult of Tabiti, Gojoseon Muism, Wa Shinto, Norway Norse Paganism, Byzantium and the Rus Eastern Orthodoxy, the Seljuks Sunni Islam, Scotland Celtic Christianity, and the Latin kingdoms Catholicism. If theirs is already taken, a civ falls back to a second historical choice (England Anglicanism, France Catharism, the Empire Lutheranism, Castile Arianism, Poland Slavic Paganism and so on). The AI still picks its beliefs to suit its situation.
- Your own civ's religions are listed first when you found yours.
- 29 more great people for the Campus, Commercial Hub, Harbour and Encampment: scientists (Pythagoras, Eratosthenes, Zhang Heng, Aryabhata, Ibn Sina, Hildegard of Bingen, Copernicus, Kepler), merchants (Ea-nasir, Colaeus, Lü Buwei, Ibn Fadlan, Piero de' Bardi, Giovanni de' Medici, Raja Todar Mal), admirals (Hanno, Gaius Duilius, Agrippa, Leif Erikson, Roger of Lauria, Yi Sun-sin, Álvaro de Bazán) and generals (Bai Qi, Scipio Africanus, Belisarius, Æthelflæd, Subutai, Gonzalo de Córdoba, Gustavus Adolphus).

## Atlas: Great Prophets found religions, and great people are easier to see (Dec 2026)

- Religions are now founded by a Great Prophet, as in Civilization VI, not by saving faith. Holy Sites earn Great Prophet points (+1 a turn, +1 more for each building in them); when your prophet comes they wait for you to found your religion in a city with a Holy Site (or a shrine or temple). Founding costs no faith. You can also buy the prophet with faith in Empire, Great people.
- Each civ gets one Great Prophet, and none are left once every religion is founded.
- Saved games: a civ that already recruited a Great Prophet but has no religion gets that prophet waiting to found one when the game loads.
- Great people come sooner: they cost 40 points in the ancient era (was 60), 90 classical (120), 160 medieval (200), 250 renaissance (300).
- Every district now shows the great person points it earns, on the map tooltip and in the city screen's Districts tab. The Religion tab shows your progress to your Great Prophet.
- The AI now values the great person points of districts and their buildings (the Great Prophet double until it has a religion), and buys its prophet with faith. In test games, every religion is now founded; before, AI civs never founded one.
- A religious victory cannot happen before the world reaches the medieval era.

## Atlas: trade routes overhauled (Dec 2026)

- Traders now walk their route on the map, three hexes a turn to the other city and back, and take ship on water. A route can now run over land and sea together (any route that crosses water counts as a sea route, up to 30 hexes).
- Roads are laid behind the trader on its first journey instead of all at once. Roads now bridge rivers: a road on both banks crosses the river at road speed.
- Route yields now depend on the route: more for each region it crosses (up to three), for each improved resource in either city, and for the districts in the destination (more for each building in them). Domestic routes give food, production and science (campus gives science, industrial zone and encampment production, harbour and aqueduct food). Foreign routes give gold, culture and faith (commercial hub and harbour gold, theatre square culture, holy site faith). The sender gets much more; the destination gets its base plus a quarter of the extra. Foreign routes no longer give science.
- A route to a city-state earns one envoy there. An AI leader likes each of your routes into its cities (+3 each, up to three).
- An enemy combat unit standing on a route (at war with its owner) can pillage it for 30 gold; the trader is lost. The AI does this too. Rivals' routes you can see are now visible on the map.
- Routes already running keep going; their traders appear where they would be by now.

## Atlas: every tile improvement gives at least +1 food and +1 production (Dec 2026)

- Farms, mines, pastures, plantations, quarries, camps, fishing boats, fisheries, lumber mills and the unique Pairidaeza and Kurgan now each give at least +1 food and +1 production on top of what they gave before. Forts and roads are unchanged. Games in progress pick this up at once.

## Atlas: regional bonus resources stay in their regions (Dec 2026)

- Bamboo, bananas, rice, dates and camels now appear on a real-world map only in the regions that list them (bamboo in southern China and Japan, dates and camels in the deserts, rice in East Asia, Egypt and Persia). Before, a map with no region listing them let them grow anywhere (bamboo in Spain). Random maps still have them wherever the terrain allows. New games only.

## Atlas: quarries with Mining, and each resource takes its own improvement (Dec 2026)

- Mining now unlocks quarries as well as mines (quarries used to need Masonry), so stone on flat land can be quarried early.
- A resource hex takes only its own improvement: stone and marble a quarry, iron and silver a mine, and so on. A mine can no longer go on marble hills. Forts and roads still go anywhere.
- Games in progress pick this up when loaded: a mine already built on stone or marble becomes a quarry.

## Atlas: city-states in their region's troops (Dec 2026)

- City-states now field the new Sprite Forge troops of their region instead of the old flat sprites: Syracuse, Sparta and Tyre in Mediterranean kit, Babylon and Damascus in Nile and Persian kit (Islamic from the medieval era), the Warring States city-states in Chinese kit, Yue and Yemaek in East Sea kit, the Qiang in steppe kit, Venice, Genoa and the Papal States in Latin kit, the Taifas and the Fatimids in Islamic kit. They have no uniques; their districts also use their region's building set.
- Each city-state's look is data (look and lookLater in minors.json), like a civ's.

## Atlas: regions in place of continents, and luxuries tied to them (Dec 2026)

- Every map now has regions, Atlas's version of Civ VI's continents. The real-world maps group their provinces into 14 to 16 named regions each (the Mediterranean: Iberia, Gaul, Italia, Hellas, Anatolia, Egypt and more; Europe: Britannia, Francia, Scandinavia, Germania, Rus' and more; East Asia: the Central Plain, Jiangnan, Korea, Japan and more). Random maps split each landmass into regions with invented names (the Westmarch, Highvale, the Amber Coast).
- Zoomed out, the map names the regions; the hex tooltip shows the region (and the province on real-world maps).
- Luxuries belong to regions: on the real-world maps each region has its own two to five (Italia: wine, olives, marble; Egypt: papyrus, cotton, salt; Japan: cherry trees, silver, pearls), and they appear only there, so each civ starts with its own goods and the rest must be traded or taken. Random maps deal three luxuries to each region. Every region gets at least a couple of each of its goods.
- A few bonus resources have homes too (bamboo, bananas, rice, dates, camels); the rest, and the strategic resources, still go wherever their terrain allows.
- The real-world maps' own resources stay only where their region allows (no more silk and jade beside Rome).
- A fourth resource type, fuel (coal, oil, uranium), for later eras: stockpiled like strategic resources. None are in the game yet.
- Salt and silver can now also sit on grassland; furs need a forest; coral no longer needs a reef.

## Atlas: resources back to their icon markers alone (Dec 2026)

- Matthew found the resource objects on the hex unclear, so each resource now shows only its round icon marker, as before. The object sheets and the scatter layout stay in the repo, switched off in the skin (resourceArt.objects: false).

## Atlas: resource objects scattered round the hex (Dec 2026)

- Each unimproved resource now shows three of its objects (two whales), scattered round the edge of the hex instead of one beside the centre, so the hex reads as a field of wheat or a herd of cattle. The centre stays clear for units and the bottom right for the icon marker. Copies vary a little in size and some face the other way; the layout is fixed per hex, so the map always looks the same.
- All of it is skin data (resourceArt.layout: copies, copiesOf, slots, jitter, sizeJitter, mirror), so it can be tuned when the larger resource sprites arrive. Screenshot: docs/shots/map-art/resources-scattered.png.

## Resource sprites bigger and clearer (Dec 2026)

- Resource objects on the map are drawn about a third bigger (resourceArt scale 0.627 to 0.85) and stay sharp: a sprite drawn smaller than its own size is shrunk once with averaging, its edge hardened and a one-pixel ink outline drawn round it, then kept for that size (src/render/art/crispScale.js). Before, shrinking dropped whole rows of pixels, outline included, so the objects blurred into the grass. Before and after: docs/shots/map-art/m4-resources-bigger-before-after.png.

## Woodland's trees and seasons on the map (Dec 2026)

- Trees are now Woodland's pixel trees, as on the Witcher campaign map (Matthew's pick): small two-tone pines and broadleaf trees scattered across each forest hex in a loose grid, each leaning a pixel in the wind, instead of a few big Sprite Forge trees. Jungles use the same shape in deep evergreen greens; tundra forests mix pines with a few dead trees. Sheets in assets/trees/ (34), made by `tools/gen/pixel-trees.mjs`, which ports Woodland's `pixelTree()` exactly and takes winter's bare trees and the dead trees from the 2D Sprite Forge tree pack the campaign uses.
- Seasons on the map, presentation only (nothing in the game changes): spring, summer, autumn and winter, two turns each, starting in spring. The top bar names the season beside the era. Spring brings blossom and fresher grass; summer is green with the odd tree already turning; autumn turns the woods gold, rust and red and warms the land; winter leaves broadleaf trees bare, dulls the land and brings snow down from both poles over the ground, pines, hills, farms, paddocks, reeds and mountain caps. Hills and farms outside the snow keep their autumn look in winter, and meadow flowers are gone.
- Everything is skin data: the `seasons` block (turns per season, land tints, snow lines, snow colour, swap tables) and scenery ids with `{season}` and `{snow}` in rules/base-ancient/skin/skin.json; code in src/render/art/seasons.js. Scenery rules can now scatter small pieces over the hex (`place: "scatter"`) at their own crisp scale, and read sheets from more than one folder (`paths`).
- District floors are only fetched where they exist (the Cothon and other water districts asked for missing floors).
- Screenshots: docs/shots/seasons/.

## Map art in the game: Mediterranean districts and every resource (Dec 2026)

- Cities whose civ has a Mediterranean, Nile and Persian, Orthodox or Islamic look (Rome, Greece, Carthage, Egypt, Persia, Byzantium, the Seljuks and the rest) now draw their districts with the new Sprite Forge art: the stage follows the number of buildings inside, each stage with its floor beneath, the owner's colour on banners and awnings. Rome's Bath, Carthage's Cothon, Greece's Acropolis and Byzantium's Hippodrome use their own sheets. Planned, pillaged and other cultures' districts keep the code-drawn art until their sets are drawn.
- Every resource on the map shows its object on the tile (hidden once the tile is improved) and the new icon medallion over it in place of the old circle.
- Data in the base skin (`districtArt`, `resourceArt` in rules/base-ancient/skin/skin.json: paths, which looks use which set, the last stage of each district, draw scale 0.627, about a hex across); helpers in src/render/art/forgeArt.js. Sheets, floors and markers load the first time they are wanted, so nothing breaks while one is missing or loading. Screenshots: docs/shots/map-art/m4-in-game-full.png and m4-in-game-stage0.png.
- The Killzone war fixture save was rebuilt for the new base skin's ruleset hash (the game itself replays the same).

## Map art: every Mediterranean district and all 51 resources (Dec 2026)

- The rest of the Mediterranean districts in the strategic-map style, one building added per stage: Campus (open-air school with an armillary sphere, library, school hall, observatory), Holy Site (sacred grove and altar, round shrine, temple), Harbour (jetty and boat, lighthouse, shipyard), Theatre Square (stage, theatre), Entertainment Complex (games field, arena), Industrial Zone (kilns, workshop, watermill), Government Plaza, Preserve (sacred grove with a gate), Aqueduct (arches and a water tower), Diplomatic Quarter (guesthouse with flags, consulate, chancery with a walled garden). Floors for each stage in forge/voxel/floors/ (none for water pieces, the preserve and the aqueduct).
- Unique districts: the Bath (Rome), the Cothon (Carthage, three stages), the Acropolis (Greece, two) and the Hippodrome (Byzantium, two).
- All 51 resources as small objects on the tile (`world-res-<id>`): animals for cattle, sheep, horses, camels, deer, ivory, furs, truffles; plants and trees for the crops; rock and ore outcrops; sea life on the water. Drawn at the districts' detail, so the map draws them at 1.241 / 4 too. Still pictures for now (no idle movement yet).
- Resource icon markers to float above the objects on the tile, as the game's fish icon does: a round medallion per resource with a flat, ink-outlined pixel icon of what it is (a wheat sheaf, a horse's head, a fish, grapes, an iron ingot), the rim green for bonus, purple for luxury, red for strategic, sea resources on a pale sea-blue face. `forge/voxel/markers/<id>.png`, 64 pixels, so the map draws them at about a third; index in `forge/voxel/markers/index.json`. Drawn by `tools/gen/forge-map-markers.py`. The objects on the tile (`world-res-<id>`) stay as they are.
- Contact sheets in docs/shots/map-art/.

## Map art: the Mediterranean Commercial Hub and Encampment (Dec 2026)

- First district drawn for the strategic-map style Matthew chose: several chunky buildings on the tile, one added per stage, each on its own spot with the terrain showing between them; bold outlines, strong colour, a three-quarter view, few props. Stage 0 a market stall in the owner's colour; 1 adds a trading house; 2 a stone treasury; 3 a round exchange hall with a tiled cone roof. Sheets `world-district-mediterranean-commercial_hub-0` to `-3`.
- Encampment: 0 a marching camp (two pale bell tents, a row of sharpened stakes, a spear rack with shields, a cook fire, the owner's pennant); 1 adds a whitewashed barrack block with shields on its front; 2 a stone smithy with a tall chimney and a glowing hearth; 3 a timber-framed watchtower with a lookout gallery and a pyramid roof. Sheets `world-district-mediterranean-encampment-0` to `-3`.
- Districts are drawn at four times the map's pixel size (one pixel per voxel), so the map must draw these sheets at 1.241 / 4 of their size; they look sharp when zoomed in.
- Each stage has a floor of its own, `forge/voxel/floors/<id>.png` (index in `forge/voxel/floors/index.json`, same frame and origin as the sheet): faint beaten earth over most of the hex, breaking into pixels at its edge, with stone paving spreading from the middle as the district grows. The map draws it under the sprite. Made by `tools/gen/forge-map-floor.py`.
- Sprite Forge: a new style option `exact` scales cone (`frustum`), half-space and `and` shapes with the detail (without it they stay in model units, as every existing sheet was drawn, so those keep their pixels). The map art also draws its boxes as sharp-cornered `rbox`, because a plain box fills a whole extra unit past its far corner at high detail and makes thin posts and rails fat.
- Generator: `tools/gen/forge-map-art.py`. Not wired into the game yet (the Atlas chat's task A2); contact sheet in docs/shots/map-art/.

## Atlas: 16 more resources and kelp forests (Dec 2026)

- 16 more resources, 51 in all, picked from the Civ VI resource mods (Sukritact's Resources and Oceans, CIVITAS, Resourceful 2) and the official set, with our own yields and icons. Sea: seals (by tundra and snow coasts), squid, salmon (lakes and cooler coasts), mussels, coral (on reefs), sponges and caviar. Land: gold, cheese, camels, honey, citrus, dates (oases at last have a resource), saffron, bamboo and cherry trees.
- Kelp forests: a new sea feature on cooler coasts (beside grassland, tundra or snow), +1 food, slows ships, clearable with Sailing. Fish, crabs, seals, squid, salmon and mussels can sit in them. They grow on generated maps and are scattered onto the real-world maps, which also gain a few reefs on warm coasts.

## Atlas: more resources, more kinds (Dec 2026)

- Resources now cover a fifth of all land and just over a fifth of shallow sea and lake hexes, on random maps and on the real-world maps (Europe, Mediterranean, East Asia). The real-world maps keep their own resources and get more scattered on top, so coasts in particular are much richer.
- 21 new resources, 35 in all. Bonus: sheep (hills), rice, copper, bananas (jungle), turtles (reefs). Luxury: olives, marble (hills), salt, silver (hills), dyes, furs, ivory, spices, jade, tea (hills), cotton, sugar, truffles, papyrus, amber and murex (both at sea). Each has a map icon.
- Fewer clumps: a resource never sits next to one of its own kind where it is scattered, is less likely two hexes away, and kinds that are already common are picked less often.
- The Witcher and Killzone maps keep their own resources unchanged.

## Witcher monsters pass (Dec 2026)

- All nine Witcher monsters keep their original heads, now with a firmer outline round the head (a new `rim` option on models: chosen bones get a darker edge line, see forge/voxel/FORMAT.md).
- Nekker: a scrawny ribbed body with spine bumps, bowed legs and long knuckle-walking arms, a little bigger; new panting and scratching idle, scuttling walk, and a coil, spring and rake attack.
- Drowner: long webbed legs and claws with forearm fins, torn shirt strips and weed; a swaying, gulping idle, a rolling shamble and a two-claw slashing attack.
- Ghoul: a gaunt body with ribs and a row of bone spines; a sniffing crouch, a low lope and a pounce.
- Water hag: a swaying idle with a beckoning claw, a hobble and a two-claw lunge.
- Fleder, harpy and griffin: fuller wingbeats with the wingtips trailing each stroke, the head looking about, the legs swinging; the griffin's tail swishes in time.
- Siren and sea serpent: the head outline only.

## Unit art: the Witcher kingdoms (Dec 2026)

- Every Witcher kingdom now has a culture look, so its standard units use Sprite Forge art instead of the older sprites: Temeria, Redania, Kaedwen, Aedirn and Kovir look Latin, Nilfgaard Orthodox, Skellige Norse, and the Scoia'tael Celtic, then Latin from the medieval era. Their own Witcher sheets still come first.
- New sheets for the last units on older art: Blue Stripes (Temeria), Kaedweni halberdier, Aedirnian militia, Kovirian cuirassier and the wyvern.
- Killzone needed no new art (its ground units already use the Killzone RTS sheets and its fleets are drawn on the star map).

## Atlas: difficulty is skill, not bonuses (Dec 2026)

- No level gives the AI (or you) free yields or extra starting units any more. Every level plays by the same rules; difficulty changes how well the AI plays.
- Settler, Chieftain and Warlord: the AI plays fairly but cautiously. It keeps more defenders, wants a big edge before any war, and on Settler never starts a war with you at all.
- Prince: the standard AI, as before.
- King and up: armies gather near the target before attacking on every strategy (not only on the conquest path), units finish off wounded enemies first, wounded units pull back to heal sooner, sleeping settlers and builders look for work again, the AI will not befriend whoever is running away with the game and is more likely to attack them, and it wants a margin in its favour on deals with you.
- Emperor, Immortal and Deity add more of each: more cities and builders, earlier and better timed wars with bigger mustered armies, more frequent rethinking of builds, harder bargains and tribute demands.
- The setup screen summaries say what each level does.

## Unit art: the five new uniques drawn (Dec 2026)

- Ballista (Rome): a torsion bolt-thrower on a low wooden frame with two springs, arms, a winch and a crew of two; it shoots a bolt flat rather than lobbing a stone.
- Hillfort slinger (Britons): checked trousers, woad-marked bare arms, a fat bag of sling stones, and a heap of stones at his feet while he stands (hidden while he walks).
- Essedarius (Britons): a light wicker chariot with an open front; the warrior leaps down beside the car to throw a javelin and springs back aboard.
- Heavenly horse cavalry (Han): lacquered lamellar, a dark helmet and a ji, on a golden Ferghana horse drawn taller than the ordinary horsemen.
- Louchuan (Han): a tower ship with three stacked, crenellated fighting decks, banners in the owner's colour and oars below.
- All five replace the borrowed sheets they used since the units were added.

## Atlas: three uniques for every civ (Dec 2026)

- Rome gains the Ballista (replaces the catapult); the Britons the Hillfort slinger (slinger) and the Essedarius war chariot (heavy chariot); Han the Heavenly horse cavalry (horseman) and the Louchuan tower ship (trireme). Every civ now has at least three unique units.
- Until the Sprite Forge draws them, they wear their look's sprite of the unit they replace.

## Atlas: borders before cities (Dec 2026)

- Other civs' borders now show on every hex you have explored, even when you have not found the city yet, so improved land at the edge of the fog has an owner. Hovering it says "Land of Rome (a city you have not found)"; the city itself stays hidden until you see it.
- Settling stays as it was: no one can found a city on another civ's land (city-states included); just outside it is fine, as long as it is 3 hexes from every city centre. A new test checks both.

## Unit art: stand-ins replaced and a coverage report (Dec 2026)

- The four medieval looks (latin, orthodox, norse, islamic) now have their own early units: warrior, scout, slinger, archer, spearman, swordsman and horseman (28 new sheets). Before, they borrowed Celtic, Mediterranean or Nile and Persia art.
- Two new ships: a northern clinker ship for the Celtic, latin and norse looks, and an eastern junk with a battened sail for the Chinese and East Sea looks. Both replace the Mediterranean galley there.
- Gojoseon and Wa had four units (catapult, trebuchet, bombard, caravel) still on pre Sprite Forge art; they now use the shared engines and caravel.
- tools/check-data.mjs now writes a per-civ table to docs/ART_STATUS.md for every stack: how many units use the civ's own art, its look's, shared art, older art or placeholders, and lists any unit still on older art. Every civ in all four stacks is now fully on Sprite Forge art.

## Atlas: every unique back (Dec 2026)

- The uniques retired a few hours ago are back, on the civs they belong to, on every map: most civs now have three (Carthage and Egypt four, Rome two, the Britons and Han one). The historical starting armies have their own troops again (England's huscarls of 1066).
- The Xiongnu's lancer is now the Steppe lancer, so it no longer shares a name with the Scythian noble lancer.

## Atlas: one list of civilisations (Dec 2026)

- Every civilisation is now in the main game: the original eight plus Macedon and Scythia, the Warring States and their neighbours (Qin, Zhao, Chu, Qi, Wei, Hann, Yan, the Xiongnu, Gojoseon, Wa) and medieval Europe's (England, France, the Holy Roman Empire, Byzantium, Norway, Scotland, Castile and León, Hungary, Kievan Rus', the Seljuks, Poland). 31 in all, playable on any map; the historical periods pick their rosters from the same list.
- As in Civ VI, a civ has one or two unique units, the same on every map: Rome the Legionary, Carthage the Quinquereme and War Elephant, Macedon the Hypaspist and Companion Cavalry, England the Longbowman, Byzantium the Dromon and Varangian Guard, Norway the Longship and Hirdman, Hungary the Black Army and Hussar, and so on. Unique buildings and districts (Hippodrome, Stave Church, Kurgan and the rest) came with their civs.
- The extra uniques each period used to hand out are retired: never built again, but kept so saved games still load. Historical starting armies use the ordinary unit instead (England's huscarls of 1066 start as men-at-arms).
- A period still picks its own leader and city names for the original eight (Caesar for Rome on the Mediterranean, for example).

## Atlas: choose a theatre's final era (Dec 2026)

- The Final era choice is back for the historical periods. The Mediterranean (600 BC) can end in the classical era as history did, or run on into the medieval or renaissance era; the Warring States can run on to the renaissance; medieval Europe can stop at the medieval era. The setup screen says where the period's own end is and how far a later choice runs.
- A later final era opens that era's techs, civics, wonders and units. The historical dates and pace stay as they were; after the period's own end year the calendar runs on at ten years a turn to the chosen era's closing year (AD 1400 for medieval, AD 1700 for renaissance).

## Atlas: coasts on the real-world maps (Dec 2026)

- The Europe, Mediterranean and East Asia maps no longer have mountains on the coast: every mountain touching the sea becomes hills on the land around it, so coastal hexes can be settled, worked and reach the sea. Inland ranges (the Alps, the Pyrenees, the Apennine spine) stay. This takes 90 coastal mountains off the Mediterranean map, 63 off Europe and 31 off East Asia.
- Games already saved keep their maps; start a new game to see it.

## Atlas: city centres, nitre and city-state quests (Dec 2026)

- **City centres** always yield at least 2 food and 1 production wherever you settle (a richer tile keeps its own higher yields), and the map, tooltips and city screen all show the same numbers.
- **Settling on a resource** counts as improving it: you get its improved yields, the luxury's amenities, a strategic source for your stockpile, and it can be traded.
- **Nitre** joins horses and iron as a strategic resource. It appears on the map once you learn Military Engineering (as horses appear with Animal Husbandry and iron with Bronze Working), and musketmen and bombards need it.
- **Envoys** build up on their own each turn (the first comes sooner than before), and Diplomacy shows your envoy points, the rate and how many you have to send.
- **City-state quests.** Every city-state you know asks one thing of you at a time: train a kind of unit, build a district, building or improvement, found a city, learn a tech or send a trade route there. Doing it earns an envoy there. Requests show in Diplomacy (a star in the list) and as news when given, done or given up.

## Atlas: closer cities (Dec 2026)

- City centres now need to be at least 3 hexes apart (was 4), so you can pack cities tighter, as you asked. The AI settles to the same rule.

## Atlas: leaders who talk back, familiar city-states, new yield icons (Dec 2026)

What you can try:
- **Leaders come to you.** A card under the top bar when a leader greets you on first meeting (in their own voice, with their agenda), makes an offer, demands tribute, asks you to join a war, denounces you or declares war. Offers have Accept, Refuse, Make a counter-offer (opens the deal in Diplomacy) and Decide later. Paying a demand pleases them; refusing is remembered, and a much stronger neighbour you refuse may be back with an army.
- **Answers at once.** Offers to computer leaders are answered immediately, in their own words in Diplomacy. If they say no, they may send back a counter-offer, and *What would make this work?* fills the deal with what they would accept.
- **Richer deals.** Besides gold, luxuries and treaties: share maps, hand over a city (never a capital), declare friendship, and alliances with a type. Leaders asked for peace while winning may want a city for it.
- **Friendship and alliances.** Declared friendship lasts 30 turns; friends cannot go to war on each other, and denouncing a friend is remembered by everyone. Alliances need friendship first and come in five kinds (military, research, economic, cultural, religious). They level up every 15 turns to level 3, and both allies get the bonus in their capital.
- **Leader personalities.** Every leader speaks in a voice (proud, warm, cunning, stern or fierce) and the eight base-game leaders have their own greetings and demands.
- **City-states you will recognise.** Babylon, Troy, Sparta, Delphi, Jerusalem, Tyre, Petra, Damascus, Rhodes, Syracuse, Corinth and Pergamon join Ur, Uruk, Byblos, Knossos, Jericho, Hattusa, Nineveh and Mohenjo-daro. Meeting one shows a card with its history, its type and what its suzerain gets. Their type icon is on the city's name plate and in Diplomacy.
- **New yield icons.** Food, production, gold, science, culture and faith are bold symbols on coloured discs (wheat, hammer, coin, flask, note, dove), easier to tell apart at a glance.

Look out for:
- Older saves still show their old city-states (they are kept in the rules for that reason, just never picked for a new game).
- Computer leaders now trade, befriend and ally with each other too, so rival blocs form; tell me if a game feels too friendly or too hostile.

## Atlas: city production, chopping, menu and maps (Dec 2026)

What you can try:
- **A Civ-style production list.** The city's Production tab lists everything at once in groups (Districts, Buildings, Wonders, Units), cheapest first in each group. Every row shows what it gives with icons (yields, housing, amenities, strength, moves) and the turns it takes here. The best pick for the city sits at the top as *Suggested*, with its reason, one click to choose.
- **Hover tooltips.** Rest the mouse on a production row for a full card (yields, adjacency here, housing, upkeep, cost and turns), beside the panel. Every other button with a hint now shows the same styled card quickly instead of the browser's slow grey box (Settings, Tooltip delay still applies).
- **A tidier city panel.** Yields at the top, the city's status (food, housing, mood, loyalty, defence) in one compact box, and the queue only when more than one thing is waiting.
- **Clear woods.** A builder standing on woods, rainforest or marsh in your borders has a *Clear* button: one charge for a burst of production (or food) into that city's build, bigger in later eras. Woods need Mining, rainforest Bronze Working, marsh Irrigation. The AI clears spare woods to rush wonders and districts.
- **Lumber Mills.** With Construction, builders can put a Lumber Mill on woods: +2 production and the woods stay.
- **Battles are just attacks.** The separate battle screens and the Battles setting are gone; every fight is one unit attacking another on the map, with the odds shown first (the Killzone war too).
- **A proper game menu.** A compact card in the middle of the screen with your civ, date, era and difficulty, quick links to the main screens, and Save, Load, Settings, Help and Exit.
- **Fairer maps.** Generated maps never put a mountain on the coast, and mountain ranges always leave a pass (as hills) so no part of a continent is walled off.

Look out for:
- Saved games keep their old maps; the map fixes show on new games.
- The Witcher and Killzone rulesets have no Lumber Mill yet (clearing works wherever woods are clearable).

## Frontier Strike: the next-look soldiers (Dec 2026)

What you can try:
- **New soldiers.** Every bot uses Sprite Forge 3D's next look: real body proportions, smooth shapes, gunmetal weapons, cloth with a faint weave, and lenses and visors that glow (red for the Legion, blue and green for the Coalition), day and night.
- **Three versions by distance.** Soldiers within about 30 m use the detailed version, the middle version takes over to about 80 m, and simple block versions beyond. Through a scope the detailed version comes back sooner, as the soldier fills more of the view. Lower graphics settings swap earlier.
- **A proper Legion medic** (white helmet) in place of the special operations trooper, in 3D and in the sprite fallback.
- **Torch-carrying soldiers at night** now keep their detail instead of turning into white cut-outs.
- Settings, Soldiers still switches back to the old sprites.

Look out for:
- Your frame counter (Settings) in big close fights: 20 soldiers within 30 m is about 210,000 triangles of soldier, more than the old models.
- The first few seconds of a match: soldiers start as the simple version and upgrade as the detailed files arrive (about 11 MB in all, cached after the first load).
- The Legion medic's white helmet looks grey on the far version, so it changes shade when he crosses 80 m.

## Atlas: the depth pass (Dec 2026, docs/DEPTH.md)

What you can try:
- **Real Era Stop.** Setup, Pace: *Final era (Real Era Stop)*. The game still starts in the starting era; when the world reaches the final era the trees end in repeatable techs and civics (Mastery of Craft, Statecraft), the calendar stops and the game goes on as a sandbox. Theatres have *At the end year: Play on* (the default) or *End the game*.
- **A calendar.** Every new game shows its year beside the turn (4000 BC onwards; the Witcher and the Extrasolar War have their own years).
- **Rendered scenery.** Mountains, hills, woods, reeds, dunes, farms, pastures, orchards, camps, forts and fishing boats are drawn with the Sprite Forge 3D scenery from the Woodland Witcher campaign map (base game, theatres and the Witcher).
- **Witcher armies.** Nilfgaard, Redania, the Scoia'tael, Skellige, the monsters and the witcher use their Sprite Forge 3D soldiers. Other factions keep their sprites for now.
- **Governors.** Empire, Governors: titles from civics, seven governors with promotions, sent to a city and settling in.
- **Great people.** Empire, Great people: districts earn points; scientists, engineers, merchants, prophets, generals, admirals and writers, recruited automatically or bought early with gold or faith.
- **City-states and envoys.** Generated maps have city-states (setup, World: City-states). Earn envoys, send them from Diplomacy, and become suzerain. Envoys replace influence in the theatres too.
- **Ages.** Empire, Ages: era score from historic moments, golden, dark and heroic ages, a dedication for each age.
- **Loyalty.** Each city shows its loyalty in the city panel; a city surrounded by a bigger neighbour can break away. Taking an original capital calls an emergency.
- **The World Congress.** Empire, Congress: earn diplomatic favour, vote on two resolutions every 30 turns from the Classical era, buy extra votes, and win a new Diplomatic victory with 10 victory points.
- **Stockpiles.** Empire, Resources: horses and iron now build up in a stockpile; units that need them take 10 when finished.
- **Disasters.** With Disasters on in setup: river floods (richer land, washed away farms) and droughts.

Look out for:
- Old saves carry on without a year until their next round, and without city-states.
- The computer uses governors, great people, envoys and dedications; tell me if any of them looks lopsided.

## Frontier Strike: Blight, a zombie survival mode (Dec 2026)

- **New mode: Blight.** You and three bot squad mates hold out against endless waves of the blighted, colonists turned feral by spores from the mines.
  - **Shamblers** stagger.
  - **Runners** are fast and fragile.
  - **Bloaters** are slow and swollen, and burst when killed or when they reach you, so keep your distance.
  - Waves get bigger, tougher and faster.
  - Headshots drop the blighted quickest.
- **Cash and the shop.**
  - Kills earn cash, and everyone standing gets a bonus when a wave is held.
  - Between waves, press U (or the Shop button on touch) to buy ammo, health, damage upgrades (three tiers), a different gun (SMG, shotgun, marksman rifle, machine gun), sentry guns and mines.
  - You can also board up the door or window you face. The blighted claw barricades down, and the boards are drawn as wooden panels.
- **Falling and coming back.** If you fall, you come back when your squad holds the wave. The run ends when nobody is left standing, and your best wave on each map is saved.
- **What the blighted know.** The blighted always know where you are.
  - They climb ladders and vault windows.
  - If you hole up out of reach, they go for the nearest barricade by you.
  - If one gets lost, it comes in again elsewhere, so a wave never stalls.

## Frontier Strike: enterable buildings on the original maps (Dec 2026)

- **Colony:**
  - the prefab barracks in the corners are now buildings, with doors, windows and a ladder up to the roof;
  - the site offices by the landing platform are now rooms;
  - the operations block now has its matching twin on the other side of the base.
- **Refinery:**
  - the process halls are two storeys, with stairs inside and upper windows;
  - the central warehouse sits across the road, with doors at both ends so the road runs through it, and has a gallery upstairs;
  - the pump house now has its matching twin.
- **Outpost:** the habs are small rooms with a door and windows, and the forward bunker now has its matching twin.
- **Balance:** every change is made in matching pairs and the map is still turned round for the other side, so the maps stay fair.
- **Bot games after the change:** Colony, Refinery and Outpost played out with close kills on each, and every point could still be reached.

## Frontier Strike: 3D soldiers (Dec 2026)

What you can try:
- **Real 3D soldiers.** Every bot is now a 3D model made in Sprite Forge 3D instead of a flat picture: lit by the sun, casting a real shadow, turning smoothly and aiming up and down at what they're shooting.
- **Team colours on the bodies.** Legion armbands are bright crimson (their dark kit is lifted a little too); Coalition markings are blue.
- **Proper crouching.** Bots that crouch now kneel, walk crouched and shoot crouched, instead of the old half-way-up pose.
- **Settings, Soldiers:** switch between 3D models and the old sprites at any time, even mid match. 3D is the default; the sprites stay as a fallback until you're happy.

Look out for:
- Frame rate in big fights (each soldier is about 3,000 triangles; 20 is roughly 61,000).
- Prone soldiers' packs stick up to about 0.7 m, a little above the 0.5 m the rules treat as their height, so a shot at the very top of a pack can miss.
- The Legion's crouch leans well forward (the Forge bodies have short legs).

## Frontier Strike: recon drone (Dec 2026)

- **New gadget for the marksman and officer: the recon drone.**
  - Press G to launch it, steer it with your usual movement and look controls, and press G again to bring it home. It flies for 20 seconds.
  - Your soldier stands still while you fly it, so park somewhere safe first.
- **Marking:** enemies it can see within 28 m are marked with a red marker for your whole team, on screen and on the minimap. The recon ping and the spotting perk now show red markers too.
- **Shooting drones down:** drones can be shot down.
  - Bots shoot at drones within 25 m when they have no one else to fight.
  - Bots fly drones too, out over the nearest point their team does not hold.

## Frontier Strike: weapon feel (Dec 2026)

- **Recoil you can learn.**
  - Each shot climbs your view by the gun's kick and nudges it sideways along a fixed pattern, the same every spray.
  - Pull down to hold it. It settles back when you stop firing.
  - Compensators, crouching and lying down tame it.
  - Bots pull down against it too, about 70% as well as a perfect player.
- **Gun sounds by calibre and distance.**
  - Bigger rounds sound lower and louder, with more boom.
  - Far-off shots lose their crack, so they sound dull.
  - Sound arrives late at range, after you see the flash.
  - Shots beyond 30 m echo off the hills.
- **Reloads by gun type.**
  - Shotguns roll over and load shell by shell, then rack the pump.
  - Revolvers tip up to dump the empties.
  - Rifles and machine guns finish with a pull on the charging handle.
  - Pistols' slides stay locked back until the new magazine is in.
  - The bolt-action rifle cycles its bolt after every shot.

## Frontier Strike: touchpad controls (Dec 2026)

In Settings, under Touchpad and aiming:
- **Right click:** Hold to aim, or Click to aim. With Click to aim, one two-finger tap raises the sight and another lowers it.
- **Aiming sensitivity:** a separate turning speed while aiming, so you can make careful aiming slow without making normal turning slow.
- **Smooth out jerky touchpad turning:** spreads small, jumpy movements over a few frames.
- **Slow your turning over an enemy:** turning slows a little while your aim is just off an enemy you can see. It never moves your aim for you, and it is off by default.
- **B turns you round** (180 degrees, quickly), so you don't have to swipe across the pad over and over.
- The settings panel now scrolls on shorter screens.

## Frontier Strike: Conquest spawns and the Colony check (Dec 2026)

- **No spawning on a point while an enemy is within 20 m of it.** Before, defenders could keep appearing on top of attackers, so a team that took the points early often held all three for the whole game. Matches now swing back and forth more.
- **Colony checked:** the map is fair, and the old lean towards the Coalition no longer shows up in bot games.

## Frontier Strike: hold breath and scope glint (Dec 2026)

- **Your sight drifts slowly while aiming:**
  - most while standing or moving, less crouched, least lying down;
  - your shots go where the drifting sight points, so what you see is what you hit.
- **Hold Shift while aiming to hold your breath.** The sight steadies for about four and a half seconds. Hold it too long and you are out of breath for three seconds and the drift gets worse.
  - A breath meter shows on magnified sights.
  - On touch screens there is a Steady button.
- **Scope glint:** by day or at dusk, a scope aimed your way flashes at its owner's head, so you can spot snipers.
  - Bots spot glinting scopes from further off too.
  - Bots hold their breath for long shots, under the same rules as you.
  - The long, short, sniper, variable and night scopes, and the marksman rifles' built-in scopes, all glint.
  - Red dots, holo sights, the prism and thermal scopes do not glint.

## Frontier Strike: stronger head bob (Dec 2026)

- **Your view now moves with each step.**
  - It dips as each foot lands, in time with your footstep sounds.
  - It sways side to side and tilts towards the stepping foot, and your head nods on each footfall.
  - Your gun bobs in step with it.
- **Sprinting is much bigger:** about twice the movement of walking and more tilt, and the view widens a few degrees.
- **Strafing leans you into the turn.** Crouching softens the bob, and aiming almost stills it.
- **New Head bob setting:** Off, Normal or Strong. Reduced motion turns it off.

## Frontier Strike: sights, reticles and scopes (Dec 2026)

What you can try (Customise, Optic slot):
- **Each sight looks and handles differently.** Its reticle sits crisply inside the sight's own glass.
  - **Red dot:** a small round window and one dot. The quickest to raise and to move with.
  - **Holographic:** a wide square window with a ring and dot. Slightly slower, steadier on the move.
  - **Ring sight:** a green circle with no centre dot, the fastest of all, loose for careful shots.
- **Magnified optics are seen through an eyepiece.** The world around the scope stays in view, blurred and darkened behind the scope tube. The eyepiece drifts a little as you move and breathe, and a dark crescent creeps in when it does.
  - prism 3x: amber chevron with range marks;
  - short scope 4x: duplex crosshair;
  - long scope 8x: mil-dots;
  - holo with a flip magnifier (1.5x and 3.5x);
  - variable scope (1.5x, 3x and 6x);
  - sniper scope (3x, 6x and 12x, with drop marks);
  - thermal scope 4x: soldiers glow white; while aiming you see through fog, storms, darkness and smoke;
  - night scope 4x: bright green in the dark, washed out by day.
- **Zoom key:** X steps through the zoom levels (the mouse wheel does too while aiming; the wheel still swaps weapons when you are not aiming). On touch screens there is a Zoom button.
- **Aiming takes a moment.** Spread tightens as the sight comes up. Light sights are quick; big scopes and heavy guns are slow.
- **Iron sights differ by gun:**
  - pistols: three-dot notch and post;
  - revolver: V notch;
  - pump shotgun: ghost ring;
  - compact shotgun: bead;
  - carbine: military peep aperture;
  - assault machine gun: tall post and notch;
  - the PDW now carries a small red dot.
  - The bolt-action rifle's scope has a pointed post reticle and the suppressed marksman rifle's has mil-dots.

Look out for:
- Three scope views are drawn each frame, so an older laptop may run a little slower while scoped.

## Frontier Strike: worn guns (Dec 2026)

What you can try:
- **Your gun looks used.** Paint has worn through to bare metal on the edges where hands and kit rub, there are fine scratches along the length of the gun, and every part has a little grain and uneven sheen instead of one flat colour. Wooden stocks wear pale at the edges. Gloves and sleeves get a touch of fabric grain.
- The wear is fixed to the gun, so it moves with it as it sways and kicks. The loadout preview shows it too.

## Frontier Strike: squads in every mode (Dec 2026)

- **Squads everywhere:** Conquest, Team Deathmatch, Search and Destroy, VIP Escort, Breakthrough and Blight all split each side into squads of at least four (10 a side is two squads of five; nobody is left in a squad of two). You lead your own squad.
- **Your squad follows you** in a loose formation behind and beside you, spreading out when you are on a point. As leader, V sends them to the point you are facing; V again calls them back ("Regroup on me"). The squad panel says what they are doing.
- **Bot squads move together:** a bot leader picks the objective and the rest go with him, fight what they meet, and break off to catch up if a chase takes them more than about 20 m away. Dead members usually redeploy on their leader.

## Frontier Strike: large battles and Halvard Valley (Dec 2026, live 16 Dec)

Built on the `fps-large-battles` branch and merged (plan: docs/fps/PLAN-LARGE-BATTLES.md):
- **Squads** of four in each team: spawn beside a safe squad mate, the leader's orders (V as leader: attack or defend the point you look towards) followed by the squad's bots, your squad's dots in green, a squad panel under the minimap.
- **Breakthrough:** sectors fall in order, the attackers on a limited number of lives that refills as they break through, the front and spawns moving with it.
- **Scale groundwork:** bots far from you think less often, routes are handed out a few per tick and cached within a limit, high ground is found without whole-map searches; 24 and 32 a side appear only on maps built for them.
- **Halvard Valley (grey box):** the first large map, 800 x 500 m of valley inside a fence, for Conquest (7 points, east against west) and Breakthrough (the Legion pushes west to east through 4 sectors), up to 32 a side. Plain blocks for buildings; the shape of the battle is what to judge. A river you cross only by the bridges, the dam or the ford (fall in and you drown), and a battle area with a 10 second countdown when you stray outside it. Bots stay quick on it: broken cover updates their routes in place, and long routes are shared.
- **Halvard Valley, next pass:** a town of buildings you can go into (two storey ones with stairs and upstairs windows) plus key buildings by the points and in each base; a smaller Conquest in the middle of the valley for 16 a side and under; Breakthrough gets 7 minutes a sector on the clock; when the front moves past you there are 30 seconds to fall back.
- **Halvard Valley set pieces:** a proper concrete dam with a raised crest and spillway gates, the Coalition spaceport's landing pads, hangar and beacon mast, the Legion's bunker line, landing zones for Breakthrough's bases, and signs, minefield warnings and sensor pylons round the fence with gateways for the roads.
- **Halvard Valley, town detail:** normal-sized doors and windows (solid wall either side, and the rules know it: you fit through the door's middle, shots pass only through the window), street lamps, power poles, floodlights, rooftop boxes and aerials, more crates and barriers in the streets; at night the lamps, floodlights and windows light up. Fixed a way to fall into the reservoir from its shore.
- **Halvard Valley terrain:** rounded rocky hills in place of the sharp-edged ones, gently rolling ground, shell craters and low earth berms, boulders to take cover behind, scrub, and patches of greener and drier ground. No more square steps under cover on slopes.

## Frontier Strike: a worn, lived-in world (Dec 2026)

What you can try:
- **Weathered buildings.** Every wall, roof, crate, tank and rock now has patchy paint, rain streaks, grime rising from the ground and the map's dust settled on top. It is worked out from where each spot sits in the world, so no two prefab blocks look alike.
- **Real ground.** The ground has patches of lighter and darker soil, stones and grit when you look down, wheel ruts along the roads, and a dark band where it meets a wall so buildings sit in the ground instead of on it.
- **Clutter.** Small stones on open ground everywhere; grass tufts on the Outpost, dry scrub on Broken Ridge and a little on the Refinery. All too small to hide behind. Lower graphics settings scatter less (applies from the next map you load).
- **More detail on the prefab blocks**: posts at the panel seams, window sills and heads, a canopy (lit at night) over doors, and the odd drainpipe or junction box. Containers have locking bars on their doors.
- **Softer mountains** with rolling ridges in place of the sharp paper-like spikes, and bands of lighter and darker rock. The boulders round the edge come in three tones with smaller stones at their feet.

Look out for:
- Anything that now reads as cover but isn't (it shouldn't: nothing new is taller than about 40 cm).
- Frame rate on a slower laptop. The world has about twice the triangles it had (still around 120,000 on most maps); the Low graphics setting cuts the clutter to a quarter.
## Atlas unit sprites: Warring States, the East Sea set and the last medieval sets (Dec 2026)

What you can try (Warring States, or Han in a base game):
- **All 30 Warring States uniques**: Qin's kneeling crossbowmen, long dagger-axe halberdiers and stirrupless cavalry; Zhao's nomad-dressed horse archers, ji halberdiers with back banners and the Yanmen garrison; Chu's lacquered chariot, rhino-hide infantry and Yangtze war boat; Qi's jiji, crossbowmen and fire oxen with burning tails; Wei's Wu Zu, armoured chariot and dyke engineers; Hann's crossbowmen, swordsmen and Shangdang scouts; Yan's border cavalry, Liaodong wall garrison and Yue Yi's assault troops with ladders; the Xiongnu horse archers, noble lancer and raider with a lasso; Gojoseon's bronze dagger warriors, Yemaek archers and hill fort militia; Wa's bronze spearmen, moat guards and sea canoe.
- **The East Sea set** for Gojoseon and Wa: hemp tunics in your colour, tied hair, plank shields, bronze swords and broad spears. Their civilians share the Chinese ones.
- **Medieval units for the Chinese, Steppe and East Sea looks**: pikemen, men-at-arms (brimmed helmets, fur hats, kabuto with gilded horns), knights and musketmen (straw hats, fur hats, jingasa).

Look out for:
- Every unit in the base game and all three theatres now has Sprite Forge art; a few stand-ins remain (East Asian and steppe ships use the Mediterranean galley, and the Medieval Europe civs' ancient units borrow the nearest ancient set).

## Atlas unit sprites: Medieval Europe, its four looks and all 33 uniques (Dec 2026)

What you can try (Medieval Europe 1066, or a base game that reaches the medieval era):
- **Latin, Orthodox, Norse and Islamic sets** in your colour: pikemen with long pikes that lower to receive a charge, men-at-arms (great helms and heater shields, pointed helmets and kite shields, nasal helmets and axes, turbaned helmets and sabres), mounted knights with lances, and musketmen who fire with a flash and a cloud of smoke.
- **New engines and a ship for everyone**: a counterweight trebuchet, a hooped iron bombard that fires with smoke, and a caravel with a square foresail and a lateen mizzen.
- **Rome, Greece, Egypt, Persia, Carthage, Gaul and the Britons** now wear their later look on medieval units (Orthodox, Islamic or Latin).
- **All 33 uniques**: England's longbowman, huscarl and hobelar; France's chevalier, sergeant and royal trebuchet; the Empire's imperial knight, Teutonic knight and Hanseatic cog; Byzantium's Varangian Guard, kataphraktos and dromon (Greek fire); Norway's longship, hirdman and leidang; Scotland's schiltron, galloglass and border reiver; Castile's jinete, knight of Santiago and town militia; Hungary's Black Army, Magyar horse archer and hussar; the Rus' druzhina, Black Hoods and ushkuiniki; the Seljuks' ghulam, Turkmen raider and naffatun (who fling burning naphtha); Poland's knight, pavise crossbowman and Lithuanian light horse.

Look out for:
- The Medieval Europe civs' earlier units (warriors, archers and so on) borrow the nearest ancient set for now: Celtic for Latin and Norse, Mediterranean for Orthodox, Nile and Persia for Islamic.

## Atlas unit sprites: heavy chariots, the catapult and the Chinese set (Dec 2026)

What you can try:
- **Heavy chariots in your colour**: a Mediterranean one (also for Egypt and Persia), a Celtic one (also for Scythia) and a Chinese one with three crew. The fighter thrusts his spear as the car runs in.
- **The catapult**: a torsion engine on small wheels with a pennant in your colour; its arm flies up and hurls a stone when it attacks. Every ancient civ uses it for now.
- **Han and the Chinese set**: robes in your colour, topknots, wide straw hats, lacquered lamellar, tall shields, dagger-axes and jian swords, plus their own settler, builder, trader, missionary and spy.
- The chariot horses are now a darker bay instead of the crew's skin colour.

Look out for:
- Chinese ships still use the Mediterranean galley.

## Atlas unit sprites: the last ancient uniques, chariots, the war elephant and the Han crossbowman (Dec 2026)

What you can try:
- **Egypt's Maryannu chariot** (base game): two plumed horses, a driver and an archer who draws and looses from the car, a painted shield on its side.
- **Persia's scythed chariot** (Ancient Mediterranean): four horses abreast in cloths of your colour, blades on the wheel hubs, an armoured driver who lashes the team into a charge.
- **Carthage's war elephant** (Ancient Mediterranean): a smaller African forest elephant with big fan ears, a mahout on its neck and no tower; it lunges with trunk and tusks.
- **Han crossbowman** (base game): lacquered lamellar over a red robe, a topknot, a trigger crossbow fired from the shoulder.

Look out for:
- When a chariot is destroyed the team goes down on its knees and the crew pitch forward, rather than the horses rolling over.
- Every unique unit of the base game and the Ancient Mediterranean theatre now has new art. The standard heavy chariot, the catapult and the Chinese set are still the old sprites.

## Atlas unit sprites: Egypt and Persia, Gaul and the Britons, Scythia (Dec 2026)

What you can try:
- **Egypt and Persia** share a Nile and Persia set in your colour: kilted warriors with maces, scouts, slingers, archers with composite bows, spearmen and swordsmen with round-topped shields, and a Persian-style horseman in trousers and a felt cap. Their civilians share the Mediterranean ones.
- **Gaul and the Britons** share a Celtic set: checked trousers, tunics in your colour, gold torcs, long oval shields, long swords; plus their own settler, builder, trader, missionary and spy.
- **Scythia** gets a Steppe set: wrapped coats in your colour, felt hoods, gorytos bow cases, scale coats, battle axes, a stocky horse; plus its own civilians.
- **Uniques**: Persia's Immortal (purple robe, spara on the back) and Takabara; Egypt's Machimoi (khopesh), Carian mercenary and Nile war galley (papyrus hull, lotus ends); Gaul's Gaesatae (bare-chested, limed hair), Soldurii and Gallic horseman; the Britons' woad raider; Scythia's horse archer, noble lancer and axeman.

Look out for:
- These civs' triremes use the Mediterranean galley for now.
- Still old: chariots (Egypt's Maryannu, Persia's scythed chariot), catapults and the war elephant, which need new body types.

## Atlas unit sprites: Mediterranean civilians and ships, Greek, Macedonian and Carthaginian uniques (Dec 2026)

What you can try:
- **Civilians for Rome, Greece, Macedon and Carthage** in your colour: a settler with his bundle and staff, a builder with a mallet and tool basket, a trader carrying amphorae, a missionary in a white robe with a coloured stole, and a hooded spy.
- **Ships**: the Mediterranean trireme (three banks of oars, a painted eye, a bronze ram), Carthage's Quinquereme (taller, a fighting tower, a bigger ram) and, on the Ancient Mediterranean map, the Athenian trireme with an owl on its sail.
- **Greece**: the Hoplite (Corinthian helmet, crest, bronze cuirass and greaves, a big round shield with a lambda) and the Peltast (crescent shield, Thracian cap, javelins).
- **Macedon**: the sarissa phalanx (a very long pike that lowers level to attack), the Hypaspist (a big shield with a star, a curved kopis) and the Companion cavalry on grey horses.
- **Carthage**: the Sacred Band in white linen and gilded helmets, and Numidian horsemen riding without saddle or bridle.

Look out for:
- Ships are small at map zoom; the oars show best side-on.
- Still to come for these civs: chariots, the catapult and Carthage's war elephant (new body types).

## Atlas unit sprites: Rome's Triarii and the Mediterranean foot and horse (Dec 2026)

What you can try (Rome, Greece, Macedon or Carthage):
- **New warriors, scouts, slingers, archers, spearmen and horsemen**, all in your colour: a club and hide shield, a scout in a wide sun hat with javelins, a slinger who whirls his sling overhead, an archer with a recurved bow and hip quiver, a spearman with a tall oval shield, and a light horseman on a bay horse.
- **Rome's Triarii** (Ancient Mediterranean theatre): veterans in mail with three tall feathers in your colour, kneeling braced behind a red oval shield until they move.

Look out for:
- Ships, chariots, the catapult and the civilians still use the old sprites; they come next, with new body types.

## Atlas unit sprites: the test pair in the game, culture looks and player colours (Dec 2026)

What you can try:
- **Play Rome**: when you train a Legionary he is the new Sprite Forge soldier with a crest in your colour, and your swordsmen are the new Mediterranean swordsman in your colour from tunic to shield.
- **Every civ now has a culture look** (Mediterranean, Nile and Persia, Celtic, Steppe, Chinese, East Sea, Latin, Orthodox, Norse, Islamic). Greece, Macedon and Carthage already share Rome's new swordsman; other civs keep the old sprites until their look is drawn.
- The swordsman's attack is now a short low cut, more like a classical soldier than a medieval knight.

Look out for:
- The new soldiers are drawn a little smaller and finer than the old sprites beside them; that evens out as the rest are replaced.
- New sprites load the first time one appears, so on a slow connection a unit may show its placeholder for a moment.

## Atlas unit sprites: a first test pair, the Roman Legionary and the Mediterranean swordsman (Dec 2026)

The first two units of the new Atlas unit art (project doc `claude/atlas-unit-sprites-plan.md`), drawn as a pair so the unique can be checked against the unit it replaces. They are in the Sprite Forge gallery and workshop; they are not in the game yet (that wiring comes once the pair is approved).
- **Mediterranean swordsman** (the standard unit every Mediterranean civilisation shares): a knee-length tunic and a big round shield, both in the owner's colour, a knobbed bronze helmet, a small bronze chest plate and a short sword.
- **Roman Legionary** (Rome's unique): segmented iron plate, an imperial helmet with a neck guard, a tall curved red scutum with brass fittings, a gladius held point forward with a stab for his attack, and a pick on his back. The owner's colour is only a trim: the crest and a stripe inside the shield rim.
- Both under the 90 KB target (71 KB and 87 KB).

## Sprite Forge 3D: every sci-fi soldier in the next look, and an Iron Legion medic (Dec 2026)

What you can try (the 3D viewer, **Next look**):
- **All 19 Frontier Strike soldiers** now have the rifleman's treatment: real body shapes, finer detail up close, metal, cloth and glowing materials, lighter versions for the middle distance and far away, the head set lower, gunmetal weapons.
- **Iron Legion lenses** glow red on every Legion mask and helmet; the paired eyepieces (rifleman, medic, heavy, engineer, officer) have the frowning cut. The armband is bright crimson on every Legion soldier.
- **Coalition visors and optics glow** (Commonwealth goggles and visors, the Pacific visors and the sniper's and engineer's slits).
- **Caps and helmets built as piles of rings** (the engineer's sidecap, the officer's and heavy's helmets) are smooth instead of stepped.
- **New: the Iron Legion medic**, the rifleman with a white steel helmet, as a sprite (with every animation) and in 3D. In the viewer he is at the end of the list.

Look out for:
- Only the rifleman and the medic have the extra kit (pouches, knee pads, antenna, rifle optic) and the WW2-style helmet; the others keep their own designs.
- This is still the preview: the game uses the smooth set until you say so, and the Frontier Strike roster still uses the special ops trooper as the Legion medic.

## Sprite Forge 3D: trying real body shapes on the Legion rifleman (Dec 2026)

What you can try:
- In the 3D viewer, pick the Iron Legion infantryman and press **Next look**: longer legs, a smaller head and narrower shoulders, closer to a real soldier than the sprite-sized build. Switch back to Smooth to compare. Only the rifleman has it for now; nothing in the game or the sprites has changed.
- **Next look, steps 2 and 3:** he is now traced twice as finely up close (about 10,000 triangles), and lit by surface: armour and helmet with a slight metal sheen, cloth matt with a faint weave and worn patches, and the gas mask's eyepieces glowing. Under Next look, **Close up**, **Middle** and **Far** show the three versions a game swaps between by distance (10,000, 5,000 and 3,100 triangles; the far one is cubes).
- **Next look, more detail and better joints:** knee pads, ammunition pouches and a canteen on the belt, a belt buckle, a cargo pocket and a radio antenna on the pack (3D only, from forge/voxel/three/detail.json). His waist, neck and shoulders now bend smoothly as well as his hips and knees.
- **Next look, your tweaks:** the gas mask's eyepieces are glowing red lenses set into the mask, not orange bulges; thicker legs; a bright crimson armband; the rifle has its own gunmetal colours, an optic with a red lens, a top rail, a heavier handguard and a muzzle brake; the head sits lower and the neck is shorter.

## Sprite Forge 3D: smooth 3D soldiers (Dec 2026)

What you can try:
- **The 3D viewer now opens on the smooth look** (forge/voxel/three-viewer.html). The same 19 Frontier Strike soldiers, but every rod, egg and rounded block in their Forge designs is built as a true smooth shape instead of cubes: rounded helmets, round limbs, bevelled plates. Hips and knees bend smoothly.
- **Cubes and Smooth buttons** under the animation picker switch between the two looks on the same soldier.
- **The workshop's Export dialog** can download the smooth model too, and the repo export sends both.

Look out for:
- Each smooth soldier is about 6,000 triangles and 160 to 205 KB (the cube ones are about 3,000 and 60 to 97 KB). A 20-soldier match is about 120,000 triangles, fine for a laptop.
- Tiny painted details (a single highlight, camouflage specks) come out as small sharp-edged patches.
- Not in the game yet: the Frontier Strike chat wires them in, from fps/assets/models/smooth/.

## Sprite Forge 3D viewer: one soldier at a time (Dec 2026)

- Fixed: picking another soldier in the 3D viewer left the old one standing in the same spot, so the models overlapped. The old soldier is now removed first, even when you switch quickly. (The same fix is in the loader Frontier Strike will use.)

## Sprite Forge 3D: real 3D soldiers for Frontier Strike (Dec 2026)

What you can try:
- **The 3D viewer** at forge/voxel/three-viewer.html: all 19 Frontier Strike soldiers as real three.js models, made from the same Forge models as the sprites. Pick a soldier and an animation, drag to walk round him, try the Legion and Coalition team colours, tilt his aim, step back to 10, 20 and 40 m, or fill the field with 20 soldiers.
- **New crouch animations** for every soldier: crouch, crouch walk and crouch shoot, with the head at 1.2 m (the 2D sprites are unchanged).
- **The workshop's Export dialog** has a "3D model (three.js)" download, and the repo export can send the model too.

Look out for:
- These are not in the game yet: the Frontier Strike chat will wire them in (the files are in fps/assets/models/).
- The Iron Legion's kit is near black. The sprites lift lit faces two steps; the 3D models carry the plain colours and let the game's lights shade them, so a dim scene may want a brighter fill light (or the loader's brighten option).
- The heavy trooper is 4,816 triangles, over the 3,000 aim; the rest are 2,222 to 3,830. A full 20-soldier match is still about 60,000 triangles.
- Lying down, the soldier stands about 0.56 to 0.74 m tall (bulky kit and packs), not 0.5 m, and the Legion rifleman's and officer's rifles dip into the ground when prone.

## Frontier Strike: ditches and ravines show from above (Dec 2026)

What you can try:
- **Ditches look like ditches from above.** On Broken Ridge, Outpost, Refinery and Colony, a flat sheet of ground was drawn over every dip, so a ravine or trench looked like flat ground until you dropped into it. The ground beyond the map's edge now stops at the edge, so every dip shows its real slopes from above.

## Frontier Strike: peeking through upstairs windows (Dec 2026)

- Fixed: crouching at an upstairs window (the colony operations block, the ridge tower) now counts as cover, and aiming rises over the sill, just as at a ground-floor window. Bots use upstairs windows as cover too.

## Frontier Strike: first touch controls (Dec 2026)

What you can try (on a phone or tablet):
- A move stick bottom left (push it to the top to sprint). Drag anywhere on the right half to look.
- Buttons: Fire, Aim, Jump, Crouch, Reload, Swap, Ability, Gadget and Use (hold Use to revive, plant or defuse).
- A Pause button at the top.
- They appear only on touch screens, and only while you are alive in a match.

Look out for:
- This is a first pass: the HUD is not yet laid out for small screens (the minimap covers part of the score on a narrow screen). Add ?touch to the address to try the controls on a laptop.

## Frontier Strike: VIP Escort (Dec 2026)

What you can try:
- **VIP Escort** (under Mode): rounds with no respawns; sides swap each round; first to 3 wins.
  - Each round one bot on the escorting side is the VIP, shown with a big gold marker and a gold ring on the minimap for everyone.
  - The VIP takes 40% less damage.
  - The escorts win by getting the VIP into the extraction ring (the enemy's near point). The hunters win by putting the VIP down, or by holding out for 2 minutes 30 seconds.
  - Bots move with the VIP, a few metres ahead and to the sides. Hunters split between holding the ring and going after the VIP.

## Frontier Strike: Search and Destroy, and a firing range (Dec 2026)

What you can try:
- **Search and Destroy** (pick it under Mode):
  - Rounds with no respawns; sides swap every round; first to 4 rounds wins.
  - Attackers plant a charge at one of two sites on the defenders' half (B and the defenders' near point): stand in the ring and hold F for 4 seconds.
  - Defenders stop them, or defuse a planted charge (hold F beside it for 6 seconds) before its 40-second fuse runs out.
  - A round also ends when a side is wiped out, or after 2 minutes with nothing planted (defenders win).
  - The clock turns red for the fuse, a banner announces each round, and the charge blinks faster in its last 10 seconds.
  - Bots plant, guard the charge, defend the sites (often from above) and rush to defuse.
- **Firing range** (pick it under Mode):
  - Just you on a practice lane with pairs of targets at 10, 25, 50 and 75 m, with distance boards.
  - Each hit shows the distance and damage, and each target down shows how many hits it took.
  - Targets fall straight away and stand up again after a moment.
  - Press P and choose Change kit to try another class, gun or set of attachments on the spot.

Look out for:
- Kit changes made after dying in Search and Destroy take effect at the next round.

## Frontier Strike: smarter bots (Dec 2026)

What you can try:
- **Bots fight from cover**: in a gunfight most bots move to a nearby crate, wall top, sandbags or window and fight crouched from it, rising to shoot just as you do. Expect fewer bots standing in the open and more heads popping up over cover.
- **Hurt bots fall back** to cover further from you (or back off) instead of standing and trading.
- **Flanking**: about a third of attacking bots swing wide and come at a point from the side.
- **Grenades to flush you out**: bots are three times likelier to throw one at you when you are behind cover or inside a building.
- **Callouts**: bots on your side call out new contacts in the feed ("Hahn: contact, Gunner near B").

Look out for:
- Bots that are dug in are harder to dislodge: grenades, flanking and smoke are your friends.

## Frontier Strike: death recap, end-of-match awards, settings, deploy map (Dec 2026)

What you can try:
- **When you die** you see who got you, with which gun and attachments, from how far, whether it was a headshot, and how much damage each enemy did to you that life.
- **At the end of a match**: your kills, deaths, accuracy, headshots, revives, captures and longest kill, and five awards (Top gun, Field medic, On the objective, Sharpshooter, Hard to kill). Your own awards are outlined in green.
- **Settings** (button on the menu and in the pause menu):
  - mouse sensitivity and volume;
  - **field of view** (60 to 100);
  - **graphics**: High, Medium or Low. Low turns off shadows, lowers the resolution and thins the weather, for older laptops;
  - an optional frames-per-second counter.
- **Deploy map** on the death screen: your base (H), the points you hold and rally beacons (R), with an X where you fell. Click one to spawn there.
- **The minimap updates** when sandbags are built or cover is destroyed.

## Frontier Strike: headshots by calibre, deadly shotguns up close (Dec 2026)

What you can try:
- **Headshots by calibre**, at any range:
  - small rounds take 3 hits to the head: service pistol, machine pistol, submachine gun, PDW;
  - medium rounds take 2: assault rifle, carbine, burst rifle, light machine gun, assault machine gun, heavy pistol, revolver;
  - large rounds take 1: battle rifle, belt-fed gun, all three marksman rifles.
- **Shotguns up close**: inside 6 m (4 m for the compact shotgun) a hit to the head or torso puts someone down in one shot. Between that and 12 m (9 m) the pellets hit up to 60% harder, fading to normal further out. Leg hits up close are strong but not a one shot kill.
- Body and leg damage are unchanged from the last update.

Look out for:
- On Recruit and Veteran, bots' hits on you are still turned down by the difficulty handicap, so their headshots can take one more hit than yours (a close-range shotgun blast still drops you).

## Frontier Strike: sound you can steer by, ladders down, landing and walking feel (Dec 2026)

What you can try:
- **Hear where the fight is**: gunshots, explosions, breaking cover and near misses come from the left or right of where you face, sound duller from behind and fade with distance.
- **Footsteps**: you hear soldiers within about 28 m walking (and your own, softly). Sprinting is loud, crouching quiet, crawling silent, the Light step perk halves it. On decks, catwalks, bridges and ladders steps ring hollow.
- **Your reload, jump and landing make sounds**, and a hard landing gives a small dip of the view.
- **Climb down ladders**: walk off a roof where the ladder is and you go down it hand over hand instead of dropping.
- **A gentle head bob** while walking and running (off if your system asks for reduced motion).

## Frontier Strike: muzzle flashes and gunfire light (Dec 2026)

What you can try:
- **Every soldier's gun flashes when it fires**, not just yours. In poor light (dusk, night, sandstorm, rain, fog) flashes also light the walls and ground around the shooter, and so does your own.
- **Blasts light the night**: grenades and mines throw a bigger, longer glow in the dark.
- **Muzzle attachments now matter in the dark.** A flash shows where you are, out to a distance set by its size:
  - **Suppressor**: barely flashes at all.
  - **Flash hider** (new barrel item, fits rifles, machine guns, marksman rifles, submachine guns and pistols): hides your flash, for a little more kick.
  - **Compensator**: a big flash that gives you away from the full distance.
  - **Long barrel**: a smaller flash. **Short barrel**: a bigger one.
  - Bare guns differ too: shotguns and machine guns flash big, pistols and submachine guns small.

Look out for:
- By day flashes are drawn but light nothing, so there is no extra cost to performance.

## Frontier Strike: head and torso hits hurt more (Dec 2026)

What you can try:
- **Where you hit matters more.** Shots to the head and the torso now do 10% more damage than before; shots to the legs are unchanged. A headshot is 1.98 times a gun's damage (was 1.8) and a torso hit 1.1 times.
- Close up, aimed at the chest, that means one shot fewer to put someone down with the machine gun (5, was 6), the submachine gun (6, was 7), the PDW and machine pistol (7, was 8) and every pistol (service pistol 4, heavy pistol 3). A headshot is one shot faster with the carbine, the belt-fed gun, the assault machine gun and the machine pistol. The assault rifle, battle rifle, marksman rifles and shotguns are unchanged at their usual ranges.
- The same goes for bots shooting you.
- Fix: a soldier could get wedged against a ledge on a slope and stand frozen; they now step clear.

Look out for:
- Prone soldiers count as torso wherever you hit them (you mostly see head and shoulders end on), and a soldier peeking over cover shows only head and torso.

## Frontier Strike: weather, night and more height on every map (Dec 2026)

What you can try:
- **Weather and time on the menu** (under the map): Day, Dusk, Night, Sandstorm, Rain and storm, Fog, or Random. Each changes the light and the sky, and how far everyone can see:
  - **Night**: stars, moonlight, glowing windows and street lamps.
    - Bots see unlit soldiers out to about 40% of their usual distance.
    - **T** switches your weapon torch: it lights your way and shows you enemies in its beam, but anyone looking your way sees you from far off.
    - **N** switches night vision: a bright green view.
    - Every class can now carry **flares** (G): a flare burns for 25 seconds and lights up everyone within 18 m.
    - Firing gives your position away for a moment.
  - **Sandstorm**: blowing dust, sight cut hard, gusting wind drowns footsteps.
  - **Rain and storm**: rain, lightning flashes with thunder, footsteps harder to hear.
  - **Fog**: thick, pale and quiet.
  - **Dusk**: low orange sun and long shadows.
- **More height on the older maps, in their own style:**
  - **Frontier colony**:
    - the landing pad is now a raised platform with stairs, and point B is on top;
    - a two-storey operations block you can enter;
    - ladders up a container, the walls of the prefab compound and a fuel tank (a high, risky perch).
  - **Refinery at dusk**:
    - a railed catwalk over the plant with ladders at each end;
    - a pump house you can enter, with a ladder to its roof;
    - a loading dock against the north hall.
  - **Ruined outpost**:
    - zigzag slit trenches (one through point A);
    - a watchtower 4.5 m up;
    - a forward command bunker with firing slits and a sandbagged roof;
    - sheet-metal fences across the middle that can be shot down.

Look out for:
- Night vision only changes how you see; it does not change the match.
- Bots carry flares only in the dark, and about half of them switch torches on at night.

## Frontier Strike: every gun redrawn (Dec 2026)

What you can try:
- **All 18 guns look sharper.** Edges are bevelled so they catch the light, metal picks up a soft reflection of the sky, and stocks, grips, magazines and forends are cut from proper side shapes instead of plain boxes.
- **More real detail:** ejection ports, charging handles, trigger guards and triggers, flash hiders and muzzle brakes, gas blocks, rails, perforated barrel jackets, slide serrations, a fluted revolver cylinder, rubber butt pads and wood grain.
- **Each gun has its own build:** the battle rifle has wooden furniture, the carbine a slim handguard, the burst rifle a fixed stock, the light machine gun a skeleton stock and folded bipod, the bolt-action rifle a hunting stock, the suppressed marksman rifle a precision chassis, the bullpup PDW a slimmer body, and the compact shotgun a pistol grip only.
- **The scopes** have rings, turrets and a proper eyepiece; the machine guns' red dot sits lower on the feed cover.
- **Pistols** sit higher and turned a little at the hip so you can see them, and your thumb no longer blocks the sights.
- Stocks drop towards the back, as real ones do, so aiming down a wooden rifle or shotgun no longer fills the bottom of the screen with stock.
- Fixes: the revolver no longer carries a stray floating magazine, and grips, lasers and bipods sit snug under the fore end.
- **Every part now joins up** (after Matthew spotted gaps): the PDW's sight and top magazine sit on the gun, the revolver's hammer and rear sight sit on the frame, the submachine gun's magazine has a magazine well, the pistols' grips rise to meet the slide, the compact shotgun's grip meets the receiver, and the belt-fed gun's ammunition box feeds into it.

Look out for:
- The gun pictures in the Customise panel use the new drawings too. Before and after sheets are in docs/shots/fps-guns/.

## Frontier Strike: truer machine gun aim, medics who come for you, weapon attachments (Dec 2026)

What you can try:
- **The machine guns hit where the red dot sits.** While you aim, the gun no longer sways, bobs or tilts away from the true aim point, and being shot now nudges your real aim (a flinch) instead of only jolting the camera. Aimed spread is tighter on all three machine guns; hip fire is unchanged.
- **Downed?** The panel now says how far the nearest medic is, and tells you (with a chime and a feed line) when one is on the way.
- **Medic bots revive first.** They head for a wounded ally within 40 m even in a fight, only stopping to shoot an enemy within 9 m. If enemies are about, they throw smoke onto the wounded ally first, then go in. Revives now take 1.4 seconds (were 2).
- **Playing a medic** you see a green cross with the distance over every wounded ally (red when they are close to bleeding out), kept to the edge of the screen when they are off it.
- **Squad mates** have a tiny dot over their heads instead of the spinning triangles.
- **Weapon attachments.** In Loadout, the new Customise panel lets you fit an optic (reflex, holographic, 3x prism, 6x scope), a barrel (suppressor, compensator, long or short barrel, a choke on shotguns), a magazine (extended, fast, drum) and an underbarrel (vertical or angled grip, bipod, laser) to your main weapon and sidearm. Each has a gain and a cost, the gun is drawn side on so you can see it change, and it looks different in your hands too. Bots fit attachments as well.

Look out for:
- The 3x prism and 6x scope change how far you zoom; the 6x uses the full-screen scope view.
- A bipod only helps crouched or prone.

## Frontier Strike: height, jumping, ladders, buildings and breakable cover (Dec 2026)

What you can try:
- **Jump with Space** (if you are crouched or prone, Space stands you up first). Run and jump to get onto crates, barriers and low walls; catch a ledge in mid air and you pull yourself up.
- **Falls hurt from 4 m up** (a short drop is safe; 8 m will put you down).
- **Ladders**: walk into one and keep pushing forward to climb onto a roof, then step off the top. Every map has a few, and bots use them too.
- **A new map, Broken ridge**, built to show it all off:
  - a ravine down the middle with a bridge (point B is on the bridge) and ramps down to its floor at opposite corners;
  - a house you can walk into through its doors, shoot out of its windows, and climb onto by its ladder;
  - a two-storey tower with stairs inside and windows upstairs looking over the ravine;
  - a roofless shed by point A with boarded windows that you can shoot or blow open;
  - a trench that runs under the road as a tunnel you can only get through crouched;
  - a hill, craters and fences.
- **Windows work with peeking**: crouch at a window and aim to rise over the sill, just like behind a crate.
- **Cover breaks**:
  - crates break after about nine rifle hits, and barriers, pipes and solar panels go after more;
  - sandbags shrug off bullets but give way to a couple of grenades;
  - boarded walls and fences go to heavy fire or a grenade.
  - What is left is low rubble you can walk over, and bots re-route straight away.
- **The other three maps** have gentler craters and mounds, plus ladders onto some containers and buildings.
- **Defending bots take the high ground**: when holding a point they often climb to a roof, upper floor or hill with a view of it.
- **The minimap** shows walls as lines, low ground darker and high ground lighter.

Look out for:
- There is no climbing down ladders: step off the roof instead (3.2 to 3.4 m, so it is safe).
- Soldiers seen from far below (on a roof) can look a little odd, as the sprites are drawn from slightly above.
- The minimap does not yet update when cover is destroyed.

## Frontier Strike: loadouts, the Officer, downed and revive (Dec 2026)

What you can try:
- **Loadouts.** On the menu pick a class, then press Loadout (or Change loadout on the death screen). Each class has its own main weapons, sidearms, gadgets and two perk slots, all free from the start. Your choices are remembered per class. 18 guns in all, each drawn differently in your hands.
- **The Officer**, a sixth class with a carbine and heavy pistol. Q drops a **Rally beacon** that your team can spawn on (the enemy can destroy it by standing on it for a second). The Officer also gives nearby allies faster reloads (**Command aura**), and can carry a **Recon ping** gadget that marks enemies in front of you on everyone's minimap.
- **Gadgets on G**: smoke, impact grenade, mine, ammo crate, sandbags you can build as cover, trauma kit, recon ping.
- **Downed, not dead.** A body hit that would kill puts a soldier down for 10 seconds. A medic (holding F next to them, or bots doing it themselves) brings them back with 40 health. Hold Space to give up and respawn sooner. Headshots still kill outright, and shooting a downed soldier finishes them.
- **Bots use the kit too**: smoke when hurt, mines and sandbags on points they hold, rally beacons, and medics run to revive their team.

Look out for:
- **F is now revive.** Full screen is the button only.
- The kill counts when a soldier goes down; the ticket is only lost if they bleed out or are finished.
- Not in yet: the recon drone and an anti-armour launcher (no vehicles to use it on).

## Frontier Strike: peeking over cover, pistols, more zoom, blood (Dec 2026)

What you can try:
- **Peek over cover.** Crouch (C) facing a crate, barrier, sandbags or pipe run: you are hidden, and only the top of your head shows over it. Aim or fire and you rise so your head and shoulders clear it, your eye line goes over the top and your shots go where you aim, but you are easier to hit (and headshots land). Bots do the same: when they hide you see a helmet; when they shoot, head and shoulders.
- **A pistol for every class.** 1 and 2 (or the mouse wheel, or a two-finger swipe on a touchpad) switch between your main weapon and a service pistol; each keeps its own ammunition, and the swap takes a moment. Bots draw their pistols when their main weapon runs dry in a close fight. Ammo drops refill both.
- **More zoom when aiming**: rifle 1.75 times, machine gun 1.6, submachine gun 1.55, shotgun 1.35, pistol 1.35, and the marksman's scope 5 (was 3.5).
- **The gunner's machine gun has a red dot** on its carry handle in place of the old iron sights, which blocked the view.
- **Blood** stains the ground under a soldier who is hit and the wall or cover just behind them. Stains fade after about 20 seconds.
- **Team size** on the menu: 5, 10 or 15 a side (10 is the usual; 15 is busy and best on a laptop).

## Frontier Strike: fairer bots, hit feedback and new controls (Dec 2026)

What you can try:
- **Bots no longer snap to a perfect aim.** Their aim starts loose and tightens the longer they track you, but never below a floor for their difficulty; distance and your movement throw it off further, and they aim at the chest, so headshots are rare. They react and turn more slowly, and they only open fire within their weapon's effective range (otherwise they close in). On Recruit their shots do 70% damage to you and on Veteran 85% (a labelled difficulty handicap; bot against bot is unchanged).
- **You can see where you are being shot from**: a blood splatter at the edge of a ring round your crosshair, pointing at the shooter. Your view jolts, the screen edge flashes red and you hear a low thud. Bullets that only just miss you crack past with a faint streak from the shooter's side.
- **Low health** (under 35): the screen pulses red, loses colour and you hear your heartbeat.
- **Sounds for your hits**: a soft tick for each hit (brighter on a headshot) and a loud chime with a thump for a kill.
- **Respawn in 4 seconds** (was 8).
- **Sprint by tapping W twice and holding it** (Shift no longer sprints).
- **Aim with E** as well as the right mouse button: press E to aim, again to stop (handy on a touchpad).
- **P pauses** (and P again resumes). The pause menu has the mouse sensitivity and the controls list.
- **A Full screen button** in the top right while you are not in full screen; F does the same.

Look out for:
- Esc still pauses, but in full screen the browser also uses Esc to leave full screen.
- Matches with bots now last about 5 to 8 minutes.

## Frontier Strike, build 2: three maps, detailed guns and buildings (Dec 2026)

What you can try:
- **Pick a map** on the menu (the backdrop shows it):
  - **Frontier colony**, as before but rebuilt in detail.
  - **Refinery at dusk**: factory halls with sawtooth roofs, chimneys and roller doors, big fuel tanks with ladders, runs of pipes that make waist-high cover, lit windows and street lamps under an orange sky. Points A and C sit nearer each side's base; B is in the middle.
  - **Ruined outpost**: a grey, overcast battlefield in the Siege Line style, with broken concrete walls, sandbag lines, tank traps (they only hide you when prone), rubble, olive curved-roof habs, domed bunkers whose optics glow Legion red on the west half and Coalition blue on the east, and lattice uplink masts with blinking lights. The points run corner to corner.
- **Your guns are properly modelled** at real proportions: assault rifle with rail, holographic red dot, curved magazine and muzzle brake; light machine gun with heat shield, drum and belt, folded bipod and raised iron sights; marksman rifle with a full scope, bolt handle and cheek riser; submachine gun with reflex sight, foregrip and wire stock; shotgun with pump, side-saddle shells and ghost-ring sights.
- **Arms in your side's uniform**: Legion grey sleeves with the crimson armband and white disc, Coalition khaki with navy cuffs.
- **Gun animation**: the magazine drops out and a fresh one goes in on reload, the shotgun pump racks after each shot, brass and shells fly out of the side, the muzzle flash lights the gun, and the gun breathes gently while you stand still.
- **Buildings in detail**: prefab blocks with windows, vents and hazard-framed doors, a parapet and roof clutter (air conditioners, vents, aerials with warning lights); domes with ribs, an airlock and an aerial; shipping containers with corrugated sides, end doors and corner castings; stencilled ammunition crates on pallets; jersey barriers with hazard bands.
- **A mountain range** on every map: a near range of ridged peaks in the map's rock colours and a far range fading into haze, under a sky that runs from haze to deep colour with a glowing sun. Each map has its own light (desert day, dusk, overcast) and the gun is lit to match.

Look out for:
- Siege Line's fortification art is drawn from above (isometric), so it cannot stand upright in first person; the habs, bunkers, tanks, sandbags, tank traps and masts here are 3D versions built in its style instead.
- Four bot matches on the refinery all went to the Coalition; the map is symmetrical, so that may be chance. Tell me if it feels one-sided.

## Frontier Strike, build 1: a first-person shooter (Dec 2026)

A new page at **fps/** (https://accipiter117.github.io/Atlas/fps/): the Iron Legion against the Coalition, ten a side, against bots, in a frontier colony.

What you can try:
- **Pick a side, a mode, the bots' skill and a class**, then Deploy. Your choices are remembered.
- **Conquest:** three capture points (A, B, C). Stand in a ring to take it; holding more points drains the enemy's tickets, and every death costs one. **Team deathmatch:** first to 100 kills.
- **Five classes:** Rifleman (assault rifle, two frag grenades), Gunner (100-round machine gun, much steadier crouched or prone), Marksman (scoped rifle: two body hits or one headshot), Medic (submachine gun, heals you and nearby allies), Engineer (shotgun, hands out ammunition, counts double when capturing).
- **Tactical movement:** sprint, crouch (C) and prone (Z). A crate hides you when crouched but not when standing; prefab walls hide everyone. Headshots do extra damage. Health tops up slowly to 60 after a few seconds out of fire; above that you need a medic.
- **Your soldiers are the Sprite Forge armies** standing in the 3D world as 8-facing pictures (Doom style), with walk, run, shoot, reload, crouch, prone, crawl and death animations. Allies wear a marker in their colour; enemies do not.
- **When you die:** see who got you, change class, and deploy at base or at any point your side holds.
- **HUD:** tickets or kills and the clock, the three points, health, ammo, your ability, a crosshair that opens with spread, hit markers, a capture bar, a kill feed and a minimap (enemies show only while they fire). Tab shows the scoreboard; Esc pauses.

Look out for:
- It is laptop only for now (keyboard and mouse); touch controls come with the phone pass.
- Bots are deliberately busy: expect a lot of fighting around B.
- Sounds are synthesised placeholders.
## Sprite Forge 3D: the Commonwealth Federation combat medic (Dec 2026)
- The last of the eighteen new Coalition units: a lightly armoured, experienced Commonwealth frontline medic with a compact diagnostic visor, navy armbands with an ivory stripe, the faction star inside an ivory ring as his medical identifier, a modular medical backpack of sealed treatment modules, canisters and a diagnostic unit, a medical interface on his forearm and a compact carbine.
- The **treat** animation (as for the Compact medic, with a bigger, brighter injector tip): the carbine slung, down on one knee over a casualty, a scan, the injection, a check, and up again. The Commonwealth squad in the viewer now mixes the new units with the officer and special ops.

## Sprite Forge 3D: the Commonwealth Federation combat engineer (Dec 2026)
- An adaptable Commonwealth pioneer, modular where the Directorate's is rugged and industrial: a tinted face shield and boom mic, big reinforced gauntlets, two compact demolition charges, a steel-framed pack of six interchangeable tool modules with a diagnostic screen and folded barrier panels either side, a precision plasma cutter and a compact carbine. A **repair** animation: the carbine slung, the cutter unclipped from the pack and worked along a seam with sparks, then clipped back.
- Fix: the Directorate combat engineer's cutter no longer shows in his hand while he walks, runs, is hit or dies; it stays on his pack.

## Sprite Forge 3D: the Commonwealth Federation anti-armour trooper (Dec 2026)
- A sturdy but mobile Commonwealth anti-armour soldier, between the Directorate's industrial tube and the Compact's sleek railgun: a reinforced shoulder harness with a steel rest, an integrated targeting display on the helmet, and a portable modular guided launcher built as a squared launch unit with a targeting unit, stabilising grip and a navy missile canister clipped on the back.
- Carried low across the body to move, fired from the shoulder with a short jet and a puff of smoke from the back. Reload is a canister swap: the spent one unclipped and dropped, the spare taken from his back carrier and clipped home (on `round` and `spare` bones).

## Sprite Forge 3D: the Commonwealth Federation recon scout (Dec 2026)
- A lean Commonwealth forward observer, not a sniper: a muted khaki smock with minimal webbing, a khaki scarf at the neck, a small sensor pack with a mast and environmental sensor domes, a mapping display on his forearm and a compact designated-marksman rifle with a multi-spectrum scope.
- His binocular sensor sits on its own `bino` bone, hinged at the helmet's brow: up out of the way when moving, down over his eyes in a new **observe** animation, where he sweeps and ranges targets (blinks at a model-level `eye` anchor) and then marks them on his forearm map.

## Sprite Forge 3D: the Commonwealth Federation heavy weapons specialist (Dec 2026)
- An athletic, mobile Commonwealth gunner, less armoured than the Directorate machine gunner: a reinforced khaki chest rig of stone-grey hard cases, articulated forearm guards, a boxy targeting optic on the helmet and a compact ammunition container on his back.
- His advanced support weapon is carried at the hip on a jointed stabilising arm that runs down to a mount on his right hip, fed from the container through a flexible armoured chute; both are drawn to meet the body in the hip pose. A long controlled burst from the hip; reload swaps a cassette at the container and guides the feed home.

## Sprite Forge 3D: the Commonwealth Federation infantryman (Dec 2026)
- The first of the Commonwealth's six new units, and their shared base (`cf_coal.py` in the generator; parts `cfc-legs` and `cfc-arms`): an olive drab field uniform under stone-grey composite armour with deep navy fittings, khaki modular webbing, ivory stars on navy discs, and a high-cut composite helmet with a protective brow, side rails and navy ear pods.
- The Federation infantryman is the balanced all-rounder: a compact blue-green sensor optic on a boom, his face visible above a lower-face protector, a comms unit on the shoulder, an assault pack with a rolled shelter, and a reliable advanced assault rifle with an integrated optic.

## Sprite Forge 3D: the Pacific Imperial Compact combat medic (Dec 2026)
- A frontline Compact medic, no lab coat: the navy suit with light segmented armour, an ivory harness and armbands so he stands out, ivory hexagon medical identifiers (not a red cross) on the chest and helmet, a wide green diagnostic visor, and a technical medical pack with a diagnostic module, sealed canisters with glowing windows and a small ivory medical drone docked on top. He carries a compact carbine.
- A new **treat** animation: the carbine slung, he takes an injector from his belt, drops to one knee over a casualty, scans with its glowing tip, injects and checks, then stands. The Compact squad in the viewer now mixes the new units with the sniper.

## Sprite Forge 3D: the Pacific Imperial Compact samurai heavy trooper (Dec 2026)
- The heaviest Compact infantryman, on the Directorate heavy trooper's exosuit rig and drill but built like samurai armour rather than dressed as a samurai: laced rows of navy and slate plates across the chest, a skirt of hanging plate panels, layered sode shoulder guards and plated legs over dark titanium joints, a helmet on the kabuto silhouette (ribbed bowl, wide flared neck guard, turned-back side flaps, face plate, narrow blue visor, no horns) and a power unit with a short navy fin.
- His heavy electromagnetic shotgun has twin coil-wound barrels and a power drum. From the hip he fires three heavy blasts a beat apart instead of the Directorate heavy's sustained stream.

## Sprite Forge 3D: the Pacific Imperial Compact ninja infiltrator (Dec 2026)
- A lean Compact stealth operative, clearly apart from the sniper (no grass cape, no single big lens): a close-fitting navy hood and face cover with one narrow green sensor band, a fitted stealth suit with black composite panels and small adaptive camouflage tiles, a short split mantle over the shoulders, flat concealed compartments, a compact sabotage charge and a cutting tool, and a suppressed carbine.
- He uses the Commonwealth special ops trooper's rig and drill, so he crouches, crouch-walks and fires from a crouch as well as the usual moves, all with quiet suppressed shots.

## Sprite Forge 3D: the Pacific Imperial Compact anti-armour specialist (Dec 2026)
- A lean Compact technical specialist, deliberately unlike the Directorate's bulky launcher man: a crossed compact harness, a small sensor unit on his right shoulder, a slim targeting monocle over the right eye, spare power cells on the belt and modules on the pack.
- His weapon is a slim, expensive electromagnetic launcher carried on the shoulder: twin titanium rails around a slate housing with a glowing blue channel, an integrated optic and a detachable power module. Firing: the rails charge with a spark, one sharp shot with a short kick and a wisp from the rear vent. Reload: the spent power module drops out and a fresh cell from his belt clicks home.

## Sprite Forge 3D: the Pacific Imperial Compact drone operator (Dec 2026)
- A Compact technical specialist: the angular helmet with a wide green sensor visor and an antenna array, a chest control hub cabled to his arms, a control backpack with an empty drone cradle and a relay mast, a big interface on his left forearm and a compact carbine.
- His recon drone is a small four-rotor quad with a green sensor eye on its own root-level `drone` bone, so it bobs and turns beside his shoulder in every animation and drifts forward when he fires. A new **drone** animation sends it out: he raises and taps the forearm interface, the drone flies out ahead, sweeps left and right blinking as it marks a target (at a model-level `scan` anchor), then returns to his shoulder.

## Sprite Forge 3D: the Pacific Imperial Compact line infantryman (Dec 2026)
- The first of the Compact's six new units, and the base they share (`pic_coal.py` in the generator; parts `pic-legs` and `pic-arms`): a fitted midnight navy suit with slim overlapping titanium chest plates, segmented slate shoulders and forearms, small ivory diamond insignia and a gold stud, and an angular titanium helmet with a sharp brow and a short layered neck guard. Optics glow a subdued blue or green through the `trim` role.
- The line infantryman has a narrow optical display across the eyes, a compact lower-face protector, a slim assault pack and a precision compact assault rifle with an integrated optic. He fires a precise burst of three.

## Sprite Forge 3D: the People's Directorate mortar specialist (Dec 2026)
- An equipment-laden Directorate support soldier: the steel helmet with goggles pushed up, a tall steel-framed backpack with five mortar rounds standing nose up in the top and the ribbed baseplate and folded bipod strapped behind it, a rangefinder tablet on his left forearm, and a compact portable mortar tube carried low.
- Firing: he drops to one knee and plants the tube, reaches back over his shoulder for a round, holds it over the muzzle, lets it go and turns his head away; a flash and smoke out of the tube. His reload is a bearing taken on the forearm rangefinder. No prone fire (a mortar is not fired lying down); prone, crawl, rise, grenade, knife and order as for the other soldiers.

## Sprite Forge 3D: the People's Directorate machine gunner (Dec 2026)
- A stocky Directorate support gunner, less bulky than the heavy trooper: the steel helmet with olive ear defenders and a narrow smoked shooting visor, thick leather shoulder reinforcement and khaki forearm guards, two bandoliers of brass rounds crossed over his chest, an ammo box on his hip and a spare barrel case across his back.
- His futuristic belt-fed machine gun has a long receiver with a carry handle, a brass belt hanging from the feed tray, a perforated heat shield and a folded bipod. Unlike the heavy's hip-fired gun it goes to the shoulder: feet braced, a long burst with the muzzle climbing. Reload: the feed cover up, a fresh belt from the hip box, the cover slammed, the handle racked.

## Sprite Forge 3D: the People's Directorate grenadier (Dec 2026)
- A compact Directorate assault soldier: the rounded steel helmet with round dark-glass goggles down over his eyes, a bandolier of five chunky grenade canisters (steel grey, red bands, steel caps) across his upper chest and four more on the belt, and a pack with a spare drum strapped across the top.
- His weapon is a mass-produced automatic grenade launcher with a big drum magazine, a thick banded barrel and wide muzzle, a front grip and a compact sight. Firing: three heavy thumps a beat apart with a hard kick each; reloading: the drum knocked off and the spare taken from his pack. Grenade, knife and order as for the other soldiers.

## Sprite Forge 3D: the People's Directorate officer (Dec 2026)
- A seasoned Directorate field commander, built on the Commonwealth officer's rig (hands behind the back, the pistol drawn from its holster to fire) and dressed his own way: a short double-breasted forest green command coat with steel buttons, structured shoulders with red-edged boards, red collar tabs, a steel gorget plate with a red star, a brown belt and cross strap and a map case.
- A reinforced peaked cap with a broad flat crown, a red band and star, a steel-edged peak and a headset; a compact command radio on his back with two antennas and a small screen; a tactical display on his left forearm.

## Sprite Forge 3D: the People's Directorate combat engineer (Dec 2026)
- A rugged Directorate pioneer: the forest green padded uniform with brown leather reinforcing the sleeves, the steel helmet with a dark welding shield hinged up over the brow, two olive demolition charges with red tape on the belt, and a big industrial tool pack with bolted steel compartment doors, a cable reel, a diagnostic box with a pale green screen and a heavy wrench. A powered cutter rides on top of the pack.
- He carries the Directorate rifle and shares the infantryman's drill (fire, reload, prone, crawl, rise, prone fire, grenade, knife, order), plus a new **repair** animation: the rifle slung, he takes the cutter off his pack, braces and cuts with sparks flying off the disc, then stows it. The sparks use a model-level `tool` anchor on the cutter.

## Sprite Forge 3D: the People's Directorate anti-armour specialist (Dec 2026)
- The first of eighteen new Coalition units. A sturdy Directorate soldier in the forest green padded tunic under two steel chest plates, layered steel shoulder plates and steel forearm guards, a heavy olive support harness with a leather rest on the right shoulder, the steel helmet with a targeting monocular on a hinged arm, and two spare rounds standing in a frame on his back.
- His weapon is a big, rugged guided launcher: a thick banded olive tube with a flared venturi, a protruding warhead, a boxy targeting unit, a pistol grip and a front grip, and a power module with a ready light.
- Firing: the launcher comes up onto the shoulder, a small flash at the muzzle and a jet of flame and a cloud of smoke out of the back (effects at a new `back` anchor), a hard kick, and the warhead is gone. Reloading: he reaches over his shoulder for a spare round, seats it in the muzzle and slaps the module. Prone fire, crawl, rise, grenade, knife and order as for the other soldiers.

## Sprite Forge 3D: Napoleonic fixes: powder smoke, muskets at the shoulder, pistols, cavalry arms, the wrecked gun (Dec 2026)
- A new effect, **`puffs:0` to `puffs:7`** (and `puffs*3` for a cannon): powder smoke as small white puffs that are thrown out of the muzzle, then drift back past the shooter and rise, thinning away, in place of an oval. A root-level `smoke` bone with no shapes holds where the shot was fired, so the smoke hangs in the air while the soldier returns to the port or the gun rolls back.
- Muskets are fired from the shoulder: the body bladed to the right, the butt in the shoulder's pocket, the cheek on the stock, the right elbow up; kneeling and prone the same. Firing animations run to twelve frames so the smoke can drift away.
- Infantry officers carry a pistol and have a fire animation; the cavalry's pistol, cartridge, rod and lance were drawn at the standing soldier's height and so floated off the hand: they are now on it.
- Light dragoons and hussars have white gauntlets and piped sleeve seams, so their arms read against coats of the same colour.
- The wrecked field gun rests on the ground: the smashed wheel lies flat beside it and the carriage sits on its broken axle and trail; nothing goes below the ground. The gun's recoil no longer digs the trail in.

## Sprite Forge 3D: sharp detail for the Napoleonic troops (Dec 2026)
- A new size, **`hd`**, three times the voxel size (twice `large`), and a model flag **`hd: true`**: the generator then also writes sharper sheets, one per animation, in `forge/voxel/sheets/hd/<unit>/<anim>.png`, listed in `sheets/hd/<unit>.json` with `drawScale: 0.5`. Drawn at half scale they take the same room on screen as the large sheets with twice the detail on a phone or a high-density screen; split by animation, no image is too big for a phone to decode. `node tools/gen/forge-voxel.mjs --hd [ids]` makes only these.
- Every Napoleonic foot soldier, officer, gunner and cavalryman is marked `hd`.

## Sprite Forge 3D: the British army of 1815, with cavalry and artillery templates (Dec 2026)
- **`line-cavalry`**, a new template: a bay troop horse (1.2 times the medieval horse) that walks, trots and gallops, with the line-infantry rider sat on it, elbows and hands and all. The reins stay in the left hand while the right draws, carries, thrusts and cuts with the sword, fires and reloads a pistol from the holster, or carries and couches a lance. Animations: idle, walk, trot, gallop, charge, attention, fire, reload, draw and sheathe sword, sword thrust and slash, lance couch and thrust, hurt, and three deaths (thrown off behind the horse, the horse falling with him, slumped over the neck). Its parts library has the horse (the hide on the leather ramp), two saddles with shabraques, and the British riders.
- **`field-gun`**, a new template: a gun on a block-trail carriage whose spoked wheels turn by the frame. Idle, walk (run forward by hand), fire (vent flash, muzzle flash, recoil, the carriage rolling back in a cloud of smoke), run-up, hurt, death (a wheel smashed off).
- **`gun-limber`**, a new template: the limber, the gun turned about and hooked on behind, a pair of horses in harness and a driver on the near horse. Idle, walk, trot, hurt, death; every wheel turns.
- A new palette role, **`trim`** (`o p r t v`): a second accent beside the facings (a light company's green tuft, a busby bag, a plume, a gun carriage beside a blue-coated driver).
- Gunners' drill on the line-infantry body, as model timelines: sponge, ram, load, prime, fire the gun with the linstock, and push the gun.
- Thirteen new British units: grenadier, light company, rifleman (green jacket, black belts, Baker rifle and sword bayonet), Highlander (feather bonnet, kilt, diced hose, sporran), sapper and miner (shovel and pick on the pack), heavy dragoon, light dragoon, hussar, the 9-pounder unlimbered and limbered, two foot artillery gunners (sponge and rammer, linstock) and a horse artilleryman in a Tarleton helmet.

## Sprite Forge 3D: rounded boxes, and finer Napoleonic infantry (Dec 2026)
- A new shape, **`rbox`**: a box with rounded edges, measured to the fraction like an ellipsoid, so a pack or a plate no longer snaps to whole voxels. The workshop lists it as "Rounded box" and can move and resize it; mirroring flips it.
- The four Napoleonic soldiers are drawn at the large size and at detail 3, with no square blocks left: rounded packs, cartridge boxes and shoes; faces with ears, eyes, brows, cheeks and a mouth; hands with a thumb and fingers; coat tails with turnbacks behind; shoulder straps and tufts; buttoned gaiters; a haversack and canteen. Shakos gain peaks, the Belgic shako a raised false front, cords and tassel, the French shako chevrons, chinscale bosses and a cockade. The musket has a comb, butt plate, lock with cock and frizzen, trigger guard, barrel bands and a white sling; the officers' swords a knuckle bow; the British officer a sword belt and a knotted sash, the French a gorget.

## Sprite Forge 3D: Napoleonic line infantry, the Waterloo pilot (Dec 2026)
- **`line-infantry`**, a new template for Napoleonic foot: elbows and hands, a musket that is its own bone (with its ramrod and socket bayonet), and the small things that pass through the hands (a paper cartridge, the drawn ramrod, a loose bayonet, a grenade and a slow match, a drawn sword). The poses are generated with arm reach (IK), so both hands stay on the musket through the whole drill.
- Musket drill (19 moves): at ease, attention, march at the shoulder, march with the musket across the body, walk at the trail, run, standing and kneeling fire (present, aim, the pan flashes, fire, smoke), the slow reload (prime, bite the cartridge, pour, draw the rod, ram twice, return it), fix bayonet, bayonet thrust, grenade (the fuse lit slowly from the match before the throw), prone, prone fire, crawl, hurt and three deaths (forward, on the back, to the knees and over).
- Officers' sword drill (16 moves): at ease and attention with a hand on the hilt, march at the carry, walk, run, draw and sheathe, thrust, slash, a sword-raised command, prone, crawl, hurt and the three deaths.
- **`napoleonic-british-line`**, **`napoleonic-french-line`**, **`napoleonic-british-officer`** and **`napoleonic-french-officer`**, in the 1815 uniforms: the Belgic shako and red coatee, the 1812 shako and habit-veste. Colours by role, so later nations reuse the parts: cloth A the coat, cloth B the trousers, the coat role the white of belts and lapels, accent the facings, snow the brass.

## Sprite Forge 3D: Gorm's bandoliers, and Gorm in a monk's habit (Dec 2026)
- **`witcher-witchers-brute`** and **`-mounted`**: two heavy equipment belts crossed over the chest and back, hung with pouches, potion vials and throwing knives, and pouches on the belt, in place of the thin straps.
- **`witcher-witchers-brute-monk`** and **`-monk-mounted`**: the same hunchbacked build in a hooded brown monk's habit: the hood drawn over his small bald head with the yellow eyes showing from its shadow, the cowl over the hump, a knotted rope belt, wide sleeves to the elbow and bare forearms, a longsword in each fist; the habit falls to the ankles on foot and gathers over the saddle mounted.

## Sprite Forge 3D: Gorm, hunchbacked and dual-wielding (Dec 2026)
- **`witcher-witchers-brute`** and **`-mounted`**: a great hump over the shoulders, the small bald head lower and sunk forward between them, even thicker arms bare from short leather sleeves (studded bracers at the wrists, a scar), and a longsword in each fist (`longswords-dual`) in place of the sword on the back. On foot, his death flings both arms out so the blades lie on the ground.

## Sprite Forge 3D: Gorm, a hulking witcher (Dec 2026)
- **`witcher-witchers-brute`** (on foot, man-at-arms) and **`witcher-witchers-brute-mounted`** (on a dark bay horse, cavalry): the witcher school's dark leather jacket, straps, studded pauldrons and two swords on a gorilla's build: a barrel chest, huge arms and fists, thick legs, a small bald head set low on a thick neck, pale skin, scars and yellow cat's eyes. New parts in both libraries (`witcher-jacket-broad`, `face-witcher-brute`, `leather-arms-huge`, `longsword-huge-fist`, `back-sword-broad`; on foot also `hose-heavy` and `boots-heavy`).

## Sprite Forge 3D: the court bard, young and old (Dec 2026)
- **`bard-young` and `bard-old`**, on the ruler template: an original court bard and troubadour in a parti-coloured mustard and plum doublet and hose, a dagged hem with bells, a two-tailed belled cap, a short cape, curled-toe boots and a round-backed lute. The old bard is the same man decades on: white hair and pointed beard, a rounder middle, faded colours, a stiffer jig.
- **Animations**: idle (strumming, swaying, tapping a foot), dance (a jig while he strums, 16 frames), bow, walk, sing, hurt and kneel, in all 8 facings.

## Sprite Forge 3D: the crowned heads of the Continent (Dec 2026)
- **New template, `ruler`**, and twelve original rulers for Woodland's Witcher campaign, keyed to a title and their realm's heraldry, not to any known character: `ruler-nilfgaard`, `ruler-redania`, `ruler-temeria`, `ruler-kaedwen`, `ruler-aedirn`, `ruler-kovir`, `ruler-skellige`, `ruler-elves`, `ruler-dryads`, `ruler-mahakam`, `ruler-guilds`, `ruler-church`, each with a `-snow` twin (idle only, snow on the shoulders and crown).
- **Animations**: idle (16 frames, each ruler's own habit), walk (8), command (10, each ruler's own gesture, holding the last frame), speak (6, looping), hurt (4) and kneel (8, holding the last frame), in all 8 facings, at the Woodland units' size.
- **Game modules** gain `commandHref`, `speakHref` and `kneelHref`.

## Sprite Forge 3D: Naglfar, the Wild Hunt's ship, and its portal (Dec 2026)
- **New template, `ghostship`**, with `witcher-hunt-naglfar` (body 72 x 44 art pixels at 8 map units a pixel) and `witcher-hunt-naglfar-portal` (14 x 15, a token): a long, low hull of black overlapping plates bristling with spikes and claw ribs, a tall hooked prow, three masts with torn frosted sails, pale runes, glowing slits and cold lanterns, six small riders of the Hunt, a bank of freezing mist with snow blowing off it and a crust of ice. Original design.
- **Animations**: idle, walk (sailing, with a wake of broken ice and spray), arrive (bursts out of a portal), depart (sails into one), deploy (the gangway drops, light spills out, three riders come down), hurt (a white flash and falling ice) and death (breaks apart and sinks into the mist), in all 8 facings. The portal: idle, open and close, the same from every facing.
- **Renderer**: a pose may scale a bone (`[sx, sy, sz]` after the shift; scaled to nothing, it is not drawn); `gate` and `gate2` bones hide the ship behind or beyond a portal's plane; a `snow` effect blows flakes off an anchor; a model's `face` draws one facing in every direction; a cast shadow with nothing to cast is no shadow.
- **Game modules** gain `arriveHref`, `departHref` and `deployHref`.

## Sprite Forge 3D: Commonwealth special ops, slimmer lower body (Dec 2026)
- **`commonwealth-special-ops`**: slimmer thighs, knees, shins and sabatons, side struts tucked in, a narrower waist band with two flush bays in place of four. Upper body, animations and frame sizes unchanged.

## Sprite Forge 3D: Commonwealth officer and special ops, final refinement (Dec 2026)
- **`commonwealth-officer`**: the back unit, waist plates, pouches and harness are gone. He now has a tailored waist with navy side panels, a slim navy belt with gold piping and buckle, a short tailored skirt, officer-grade shoulder armour with navy boards, gold piping and rank bars, comms nodes in the collar, a navy command band with gold piping on the helmet, and the pistol holstered on the belt.
- **`commonwealth-special-ops`**: flush sensor modules on the helmet sides, a central armoured chest plate, shoulders of three overlapping lames with a mechanical link, a larger forearm interface, three articulated shin plates and slim sabatons in place of the big boots, a systems unit moulded into the suit, a clearer rifle (black receiver, gunmetal upper, integrated gunmetal suppressor, twin-lens optic), and a larger ivory star.
- Proportions, palette, animations and frame sizes unchanged.

## Sprite Forge 3D: Commonwealth officer and special ops, far-future redesign (Dec 2026)
- **`commonwealth-officer`**: an armoured command helmet with a khaki crown band, steel brow and armoured peak; an armoured command jacket with chest, abdominal and waist plates and gold rank in the shoulder armour; a back command unit, a forearm display, armoured legs; a modernised pistol with an electronic sight.
- **`commonwealth-special-ops`**: a fully enclosed helmet with a wraparound green visor; a segmented exosuit with mechanical elbows, knees and ankles, armoured boots and an integrated systems pack; a far-future suppressed rifle with an electronic sight and rangefinder.
- Palette, animations and frame sizes unchanged.

## Sprite Forge 3D: the Commonwealth Federation special operations trooper (Dec 2026)
- **New unit, `commonwealth-special-ops`**: an SAS-style commando, a touch taller and leaner than the line (body 49 x 67), in a dark olive suit with muted green segmented chest, shoulder, forearm and thigh plates; a high-cut helmet with side rails, ear protection, a battery pack and strobe, and twin night-vision tubes flipped up with subdued green lenses; a black balaclava; a sand chest rig with four magazine pouches, a radio, a tourniquet pouch; a black belt with utility and med pouches; a sand comms pack with two antennas; an ivory star on the left arm.
- **Weapon**: a suppressed carbine with a sand collapsible stock and handguard, a gunmetal receiver, an angled grip, a long black suppressor, a prism optic and a laser module with green lenses.
- **Animations**: idle, walk, shoot (a controlled five-round suppressed burst), hurt, death, run, reload, prone, crawl, rise, prone fire, crouch, crouch walk, crouch rise, crouch fire, grenade throw, knife and giving orders. Straight stance; no red or orange optics.

## Sprite Forge 3D: the Commonwealth Federation senior officer (Dec 2026)
- **New faction, new unit, `commonwealth-officer`**: a battlefield commander in a tailored khaki service tunic (a structured collar with small navy tabs, brass buttons, four buttoned pockets, a ribbon bar and one medal, navy shoulder boards with brass pips, navy cuffs), a reinforced British-style peaked cap (wide khaki crown, navy band, stiff black peak, brass cord, ivory star badge, comms earpiece and mic), a clear mature face with grey brows and a grey moustache, a dark Sam Browne belt with its cross strap and brass buckle, a leather map case, a compact radio, brown gloves, olive drab trousers into brown boots, and an ivory star on a navy patch on the left arm.
- **Weapon**: a compact gunmetal service pistol with a composite grip, in a brown holster on the right hip.
- **Animations**: the pistol officer's rig: idle with hands behind his back, walk, shoot (draws, three shots one-handed, holsters), hurt, death, run, a new pistol reload (magazine out, a fresh one from the belt, the slide racked), prone, crawl, rise, prone fire, order, grenade throw and knife. Straight stance.

## Sprite Forge 3D: Directorate refinement pass (Dec 2026)
- **Infantryman**: the khaki shoulder pads made smaller and neater; the olive webbing and pouches a shade lighter so they stand apart from the green tunic and the brown leather. Nothing else changed.
- **Heavy trooper**: the machine gun made far easier to read. A dark gunmetal body with lit steel edges (no longer the same grey as the shoulder plates), steel fins on the barrel jacket, a longer barrel with a lit top and a banded flash hider, a taller carry handle, a bigger olive ammo box with a red stencil and a chunkier brass belt into the feed; held a little lower and further out from the armour.

## Sprite Forge 3D: the Compact sniper and engineer redesigned (Dec 2026)
- **Sniper, a futuristic ninja**: the helmet replaced by a tight, layered navy head wrap tied at the back with a knot and two tails, covering the face, with one large horizontal lens across the eyes glowing a subdued electric blue; a futuristic mino cape of layered dark navy, slate and near-black synthetic strips over the shoulders and back, ragged at the hem and open at the front; the rifle unchanged.
- **Engineer, a battlefield technician**: the helmet replaced by a huge, shallow conical kasa almost as wide as the shoulders (ribbed navy panels, a dark rim, a titanium cap with an ivory ring, a chin strap), a dark face covering with one narrow visor slit glowing a muted green; kozane leg armour of small overlapping titanium and slate plates in laced rows down the thighs and shins; a large technical pack with a diagnostic screen, compartments, canisters, cables, a wrench and an antenna.
- **No orange or red optics on the Compact**: every lens, screen and light on both units now glows blue or green.
- Animations, frames and the straight stance unchanged.

## Sprite Forge 3D: the Pacific Imperial Compact combat engineer (Dec 2026)
- **New unit, `pacific-engineer`**: a touch stockier than the Compact sniper (body 50 x 64), in the same navy suit with slate segmented plates and ivory trim; an angular titanium helmet with a flat crown and ivory stripe, big layered side plates, a comms box and a boom mic; compact amber goggles and a small respirator; a black X harness with three compact field charges; a belt with tool pouches, a compact wrench and a cutting tool; a wrist diagnostic unit; reinforced gloves; a technical pack with a control panel and a gold-banded canister; the ivory compass-sun on the left arm.
- **Weapon**: a compact combat shotgun with a skeletal stock, a boxy titanium receiver, a short magazine, a short barrel over a tube, a pump forend and a compact sight.
- **Animations**: idle, walk, shoot (one discharge with a big flash and a hard kick, then a pump), hurt, death, run, reload (four shells and a pump), prone, crawl, rise, prone fire, grenade throw, knife and giving orders. Straight stance.

## Sprite Forge 3D: the Pacific Imperial Compact sniper (Dec 2026)
- **New faction, new unit, `pacific-sniper`**: a lean marksman, a touch taller (body 48 x 68), in a fitted midnight navy suit with slate grey segmented plates at the chest, abdomen, shoulders, forearms and thighs, restrained ivory trim, titanium knee plates and black composite boots; a compact angular titanium helmet (flat-topped crown, sharp brow, angular side plates, squared tail, sensor pod with a gold-tipped aerial) with a panoramic amber visor and a compact respirator; a chest sensor unit, a slim belt with a muted gold buckle, a slim recon pack; an ivory compass-sun of eight rays on the left arm.
- **Weapon**: a long precision rifle with a black composite skeletal stock, a titanium receiver, a long thin barrel with a brake, a big scope with an amber objective, a targeting module and a folded bipod.
- **Animations**: idle, walk, shoot (a single powerful shot with recoil through the shoulders and a recovery), hurt, death, run, reload (magazine and bolt), prone, crawl, rise, prone fire, grenade throw, knife and giving orders. Straight stance.

## Sprite Forge 3D: the People's Directorate heavy trooper (Dec 2026)
- **New unit, `directorate-heavy`**: a man in a green industrial exoskeleton (stretched wide, body 60 x 76): an olive undersuit inside an angular green chest plate with worn steel edges, scratches and brass rivets, segmented belly plates, oversized two-layer steel shoulder plates (the left painted with a red square and a bright angular star), green forearm guards, thigh plates and greaves, steel knee plates, black joints, pistons and struts with brass fittings, a waist ring, an armoured collar, heavy armoured feet, and a big power unit with cooling fins and two exhaust stacks. An enclosed rounded green helmet with a steel band, a thick steel brow, a dark visor slot with two narrow amber lenses, a steel grille and cheek vents.
- **Weapon**: a belt-fed heavy machine gun with a spade-grip block, a big gunmetal receiver with a feed cover and carry handle, an olive ammo box feeding a brass belt, a finned barrel jacket, a thick barrel, a folded bipod and a flash hider, held at the hip.
- **Animations**: idle (the frame settling), a slow heavy walk, a lumbering run, two seconds of sustained fire from the hip, hurt, a heavy death onto the power unit, a reload through the feed cover and ammo box, prone, crawl, rise, prone fire, grenade throw, knife and giving orders. Straight stance from the start.

## Sprite Forge 3D: the straight stance for the whole Iron Legion (Dec 2026)
- **Every Iron Legion unit** (infantryman, officer, pistol officer, heavy trooper, sniper, engineer, special ops) now stands like the Directorate infantryman: legs straight down from the hips with a gap up to the pelvis, boots under the knees, the knee joints moved to match. Each unit gets straight-stance copies of its trousers and boots.

## Sprite Forge 3D: a straighter stance for the Directorate infantryman (Dec 2026)
- **Directorate infantryman**: legs straight down from the hips instead of splayed in an inverted V, with a clear gap between them up to the pelvis; the boots brought in under the knees and the knee joints moved to match.

## Sprite Forge 3D: the People's Directorate infantryman (Dec 2026)
- **New faction, new unit, `directorate-infantry`**: the standard infantryman of the People's Directorate. A sturdy soldier in a thick forest green padded tunic with quilting seams, a high collar and khaki quilted shoulder pads; a rounded steel helmet with a flared rim, a reinforced brow, side plates and a comms box with a mic; a clear face over a khaki half-mask; an olive chest rig with three magazine pouches on brown leather straps, a brown belt with pouches; green trousers bloused into heavy boots, leather knee pads with steel plates; a field pack with a blanket roll and a small radio; a dark red shield patch with a bright red angular star on the left arm.
- **Weapon**: a rugged assault rifle with a Soviet outline and its own design: olive composite stock and handguard, a gunmetal receiver with a ribbed cover, a curved magazine, a gas tube, a tall front sight, a slanted brake and an ammo counter light.
- **Animations**: idle, walk, shoot (a burst of three from the shoulder), hurt, death, run, reload, prone, crawl, rise, prone fire (elbows planted, the rifle off the ground), grenade throw, knife and giving orders.

## Sprite Forge 3D: Iron Legion respirator, antenna and goggle straps (Dec 2026)
- **Special ops**: the triangular respirator turned point up, with two filter nubs at the base corners; the radio antenna thicker and seated in a mount on the pack, so it stays joined in every pose.
- **Engineer**: the goggles get a bridge between the lenses and a band from their rims round the head; the forehead filled up to the cap, and the cap brought in, so no dark line shows across the forehead.

## Sprite Forge 3D: Iron Legion lenses, masks and the engineer's rack (Dec 2026)
- **Special ops**: four lenses as big as the infantryman's, side by side on a wide arc round the front of the helmet; the helmet cut back above them; a triangular metal respirator over the mouth with grille slots and a filter nub.
- **Engineer's head**: pale skin as the base, the sidecap sitting higher on top, goggles on one black band round the head, and an infantry-style gas mask snout with a ribbed hose down to a filter box on the left hip.
- **Engineer's build**: shoulders sit a little further back, thicker upper arms, wider dungarees with a tummy pocket, and a darker mid grey top for contrast with his skin.
- **Engineer's rack**: after firing and at the end of the reload he brings the shotgun up and pulls the pump right back with a jolt through the body.

## Sprite Forge 3D: Iron Legion engineer and special ops reworked (Dec 2026)
- **Engineer**: pale skin at the back and sides of the head under the sidecap, with short dark hair and the goggle and respirator straps; dark grey dungarees over a light grey top, sleeves rolled to the elbow showing pale forearms; baggy cargo fatigues over the boots with turned-up cuffs; a bigger framed tech pack with a tech box, gauge, canister, tool roll, wire, shovel and antenna, and a medic satchel.
- **Engineer's weapon**: a long automatic combat shotgun with a boxy receiver, carry rail, drum magazine and vented shroud, fired from the shoulder: one blast spitting a tongue of flame, then he racks it. The reload thumbs in four shells and racks it (about 2.5 seconds).
- **Special ops**: rebuilt and a touch taller (stretch 1.12, body 54 x 72). Near-black suit under crisp grey segmented plates with lit edges, thigh plates, shin guards, a drop-leg holster, a chest rig with a knife, grenades on the belt, a helmet with comms ear cups, a boom mic and a projecting optic with four big lenses split by dark dividers. Every shot now comes from the shoulder.
- **Lying down**: both units plant their elbows and keep the weapon off the ground in go prone, crawl, rise and prone fire.
- **New effect, `blast`**: a shotgun's tongue of flame (`blast:1` is the dying flame).

## Sprite Forge 3D: Iron Legion special operations trooper (Dec 2026)
- **New unit, `ironlegion-special-ops`**: a lean commando in a very dark fitted combat suit with light segmented armour (chest plate, abdomen, small shoulder plates, forearm guards, knee plates), a compact enclosed gunmetal helmet with an integrated respirator, side plates and a comms unit, and a panoramic optic of four orange-red lenses side by side in one housing. A slim harness with magazine pouches, a chest radio, a small belt and a flat radio pack. The faction marking is painted on a left upper-arm plate, crimson with a white disc.
- **Weapon**: a slim black assault rifle with a skeletal stock, a gunmetal receiver, a long integrated suppressor, a curved magazine and a compact optic.
- **Animations**: idle, walk, shoot (four controlled, suppressed shots with a light kick), hurt, death, run, a quick reload, prone, crawl, crouch, crouchWalk, crouchRise, crouchShoot, rise, prone fire, grenade throw, knife and giving orders.
- **New effect, `spark`**: a small, restrained muzzle flash for suppressed weapons.

## Sprite Forge 3D: Iron Legion combat engineer (Dec 2026)
- **New unit, `ironlegion-engineer`**: a stocky combat engineer at the infantryman's scale. A soft charcoal sidecap folded into a low triangle (no helmet), a compact rubber respirator with two orange-red lenses, a heavy charcoal jacket with a field-grey reinforced chest panel, padded shoulders and forearm guards, knee pads, a heavy belt with four tool pouches, a wrench and pliers, chest straps, a compact demolition pack with a short shovel, a canister and a coil of wire, and the crimson armband with a white disc.
- **Weapon**: a short, chunky black combat shotgun with a gunmetal receiver, a fat box magazine, a thick barrel over a magazine tube and a pump grip, held across the chest in both hands.
- **Animations**: idle, walk, shoot (one heavy blast with a big flash and a hard kick, then a pump), hurt, death, run, reload (feeding shells in one by one), prone, crawl, rise, prone fire, grenade throw, knife and giving orders.

## Sprite Forge 3D: Iron Legion neck lip and sniper's prone elbows (Dec 2026)
- **Infantryman's helmet**: a small neck guard back on, a short lip a few pixels deep over the neck only, no wider than the neck.
- **Sniper lying down**: both elbows planted on the ground either side of the rifle, forearms up to the stock and fore-end, in prone fire, go prone, crawl and rise.

## Sprite Forge 3D: Iron Legion neck guard, pistol and aiming fixes (Dec 2026)
- **Infantryman's helmet**: the neck guard cut back to a short, gentle flare that stops about level with the ears; the sides still come down to the cheeks.
- **Pistol officer**: a pistol nearly twice the size, and an elbow, so his arm goes straight out at shoulder height and he fires dead ahead.
- **Sniper and heavy trooper**: the rifle and arm poses keep to the smallest turn that does the job, with the elbows held down and out, so the arms no longer flip or swing over the head on the way to aiming.

## Sprite Forge 3D: Iron Legion helmets, aiming and prone fixes (Dec 2026)
- **Infantryman's helmet**: a fuller, flatter-topped dome, a smaller neck flare, and sides that come down to the cheeks so only the masked face is open.
- **Officer's cap**: the crown rises higher at the front and the peak is broad, black and polished, with a gold-trimmed edge, so it reads as a peaked cap from the front.
- **Sniper**: every shot (standing, kneeling and prone) is taken from the shoulder, butt in the shoulder and the scope at his eye, with the arms kept on the shoulders as they follow the rifle.
- **Heavy trooper**: lying down, the rifle runs along his body off the ground, butt in the shoulder, and prone fire is a sustained burst; reload drops the spent brass belt to the floor while his left hand fetches a fresh one from the hip box and feeds it in.
- **Posing a rifle**: a helper finds the rifle's turn and place from where its butt and muzzle should be, then solves each arm to keep its shoulder fixed and its hand on the rifle.

## Sprite Forge 3D: Iron Legion heavy back armour and brass, sniper colours (Dec 2026)
- **Heavy trooper**: a dark-steel cuirass wraps round to cover his back, faulds go all the way round, and plates cover the backs of the thighs and calves, so from behind he reads as armour rather than undersuit. The torso part had dropped out of the build in the last rework, so its power pack, three-lame pauldrons, breastplate details and back ammo cans appear for the first time here. Spent cases are bright gold and fly well out to his right; each of the four has its own hiding place in the receiver (sharing one meant only one was ever drawn).
- **Sniper**: the smock now dark grey and the trousers light grey; a canteen, an entrenching tool, a satchel and a knife on his belt.

## Sprite Forge 3D: the Iron Legion sniper and heavy trooper reworked (Dec 2026)
- **Sniper**: the smock in the Legion's lighter grey over dark legs; a cloth hood, narrow and peaked, flat along the top under a seam ridge, with creases and a back that falls to the shoulders; a thicker, longer rifle with a big slotted muzzle brake; lying down, the rifle runs along the body with the butt in his right shoulder and the bipod on the ground, so it no longer cuts through the floor.
- **Heavy trooper**: armour and helmet in the infantry's dark steel over a light grey undersuit; the marking painted on the left upper-arm plate as a crimson panel with a white disc; ammo pouches on the thighs, canisters on the shins, ammo cans across the lower back and boxes on both hips; a thicker rifle with an ammo box beneath and a belt of brass rounds hanging from the feed; fire is two seconds of sustained fire with spent brass thrown out to the right, and the belt swings as he fires, walks and runs.

## Sprite Forge 3D: the Iron Legion sniper (Dec 2026)
- **A fifth Iron Legion unit**, from Matthew's brief: a lean marksman in a loose, hooded charcoal smock. A deep hood whose brim reaches forward over a face lost in shadow, three glowing orange-red lenses in a triangle (two side by side, one above the middle), draping shoulders and long folds, reinforced elbows, near-black trousers and heavy boots, a belt with small pouches, a crimson armband with a white disc, and a long, thin black precision rifle with a telescopic sight, a bolt, a muzzle brake and a folded bipod.
- **Animations**: a hunched idle with the head low, careful walking, one powerful shot with a hard kick through the shoulders and the hood thrown back, a deliberate bolt reload, crouch, crouch walk, crouch rise and a shot from the knee, prone, crawl, prone fire and rise, and the grenade, knife and order every Iron Legion unit has. Wider frames keep the long rifle in view.

## Sprite Forge 3D: grenades, knives and orders for every Iron Legion unit (Dec 2026)
- **All four units** (infantryman, officer, officer with a pistol, heavy trooper) now throw a grenade, fight with a knife and give an order.
- **Knife fight, slower and clearer**: a long, bright-bladed knife; the rifle slung across the back; a lunging stab with the right hand, a punch with the left, a slash across with the right, a second left punch, then the knife put away (about two and a half seconds).
- **Order**: the right arm comes up at a right angle, upper arm level with the shoulder and forearm straight up, then snaps forward to point with a jab; twice, a little over two seconds.
- **Each arm on its own bone** for every unit, with the rifle on the arms bone, so one hand can punch while the other holds a knife; the knife and grenade are a unit's own extra pieces, hung inside the body until a hand takes them.

## Sprite Forge 3D: the Iron Legion heavy trooper reworked (Dec 2026)
- **Bigger and cleaner**: a fifth bigger than the other Iron Legion units (body 58 x 77), with darker steel and fewer small bumps on the big plates, so they read as clean shapes instead of speckle.
- **More armour detail**: panel lines and vent slots on the breastplate, pauldrons of three rimmed lames with rivets, ribbed forearm plates, a crest and comms pods on the helmet.
- **A busier power pack**: two banded steel cells, a grille, a red lamp and a gauge, cooling fins, exhaust stacks, a whip antenna and cables to the shoulders.
- **A bigger rifle**: the bullpup scaled up for him, with a banded barrel shroud, a muzzle brake and a longer magazine.
- **A clearer marking**: a larger crimson field and white disc lower on the left upper arm. The idle no longer swings his legs; he dies lying on his pack.

## Sprite Forge 3D: the Iron Legion heavy trooper, and prone work for the officers (Dec 2026)
- **A third Iron Legion unit**, from Matthew's brief: a heavy trooper in a powered exoskeleton. A fully enclosed gunmetal helmet with large bright red lenses, a reinforced jaw and two small breathing pipes; a sculpted light-steel breastplate and broad pauldrons with dark rims; a dark-steel frame over a charcoal undersuit with hip and knee actuators, struts, pistons and a power pack; gunmetal faulds, forearms and gauntlets; heavy mechanical boots; the marking painted on the left arm; the bullpup rifle in all black. A planted idle that shifts its weight, heavier steps, a three-round burst.
- **Reload, prone, crawl and prone fire for every officer and the heavy**: the rifle officer and the heavy gain crawl and prone fire; the pistol officer goes prone with his pistol held out ahead, crawls, fires three shots lying down and rises.

## Sprite Forge 3D: the Iron Legion officer with a pistol, and orders (Dec 2026)
- **A pistol-only officer** (`ironlegion-officer-pistol`): no rifle, a service pistol holstered on his right hip. He stands and marches with his hands clasped behind his back, draws to fire three one-handed shots and holsters again, runs with his arms pumping, and throws his arms out as he falls.
- **Orders** for both officers: the right arm snaps up to point with a jab of command (the rifle officer drops his rifle to his left hand first).

## Sprite Forge 3D: the Iron Legion officer (Dec 2026)
- **A second Iron Legion unit**, from Matthew's brief: an officer whose dress uniform has become armour. A peaked-cap helmet with a gold chin cord, red-lensed goggles over a compact respirator, a cropped armoured jacket with a segmented grey breastplate, angular gold epaulettes, a ribbon bar and medals, a crimson sash tied with gold tassels, breeches with puffed thighs and tall polished boots, the faction marking painted on his left arm, and the Legion's bullpup rifle. A composed, upright idle, a slower march and a three-round burst; no charge or crawl.
- **Tests respect `anims`**: a unit that keeps only some of its template's moves is checked against those.

## Sprite Forge 3D: Iron Legion chest plate and pauldrons (Dec 2026)
- **Armour where the uniform was plain**: a gunmetal chest plate over the upper chest with a dark rim, a raised centre ridge and four rivets, riveted two-plate pauldrons on both shoulders, and a buckled chest strap across the harness.

## Sprite Forge 3D: Iron Legion close combat and burst fire (Dec 2026)
- **New attacks** for the Iron Legion infantryman: a grenade thrown overarm (the rifle drops to his left hand), prone fire (a three-round burst lying flat), and a knife fight (a lunging thrust, a slash across and a second thrust). His standing fire is now a burst of four.
- **A longer, heavier rifle** with a vented handguard, and **a sharper look**: a deep crimson armband with a solid white disc, larger red eyepieces inside the same steel rims, and a darker field grey so the uniform has no near-white highlights.
- **Bones of a model's own**: a model can add bones after the template's (`bones` in FORMAT.md), so one arm can leave the rifle and a grenade or knife can appear in the hand.

## Sprite Forge 3D: the Iron Legion's darker kit and Stahlhelm (Dec 2026)
- **A proper Stahlhelm**: a dome running into a skirt that flares out over the ears and neck, with a short visor, in place of the round dome and flat brim.
- **Darker kit, lighter uniform**: helmet and metal fittings in dark gunmetal, webbing, pouches, canteen and pack in dark leather and canvas, so the equipment stands out against the grey uniform.

## Sprite Forge 3D: the detailed Iron Legion infantryman (Dec 2026)
- **Twice the pixels.** The Iron Legion infantryman is now drawn at the large size, a 48 x 64 body in place of 24 x 32, so the finer voxels of the rendered look reach the screen.
- **More kit**: a Y-harness with D-rings, six ammunition pouches, a belt buckle, a covered canteen, a utility pouch, a bayonet in its scabbard, an entrenching tool, a pack with a buckled flap and a mess tin, a stitched chest panel with buttoned pockets, collar tabs and epaulettes, cargo pockets and knee pads, boots with thick soles, lacing and buckled straps, a helmet with vent lugs, rivets and a chinstrap, steel-rimmed eyepieces, a head harness and a ribbed hose, and a rifle with a ribbed magazine, sights, trigger guard, folded bipod, flash hider and sling.
- **Brown leather webbing** in the coat role, so straps and pouches stand out from the charcoal tunic while boots, gloves and rifle stay black.

## Sprite Forge 3D: the Iron Legion infantryman (Dec 2026)
- **A new army's first unit**, from Matthew's brief: an alternate-history infantryman in a flared steel helmet and a full gas mask with red eyepieces and a hose to its filter box, a high-collared charcoal tunic with a reinforced chest and shoulders, webbing, ammunition pouches and a compact pack, a crimson armband with a white disc, tall marching boots and a black bullpup assault rifle. Every trench-soldier move, plus rising from prone.
- **New trench-soldier parts** any unit can use: straight field trousers, tall marching boots, the Iron Legion tunic, a compact pack, the gas mask with hose, armoured sleeves with an armband, and the bullpup rifle.

## Sprite Forge 3D: world map extras (Dec 2026)
- **Water**: the Sedna whirlpool spiralling, plank and stone bridges both ways, jetties, fishing boats rocking with a white or red sail, and a water mill with its wheel turning.
- **Novigrad**: the Hierarch's keep with its four turrets, the cathedral and its spire, the harbour with warehouses and cranes, town houses in four roof colours, quay walls, and city wall pieces (straight, corner, gatehouse).
- **Landmarks and ground**: Bald Mountain's stone ring, the Hanged Man's Tree, signposts, roadside shrines, reeds, bog pools, stumps, dunes, dry rocks and shrubs, orchard trees through the seasons, flower meadows, vine rows and a paddock with horses.
- **The living layer**: a cog, a carrack and a longship whose sails take the owner's colour and fill as they sail, crows and gulls flapping, and a dragon on the wing that now and then breathes fire.

## Sprite Forge 3D: world map buildings and farms (Dec 2026)
- **The 29 world map buildings in 3D**, each with its snow version, under the map's own ids and sizes: capitals and cities, the palace, a manor, fort, mage tower, temple, villa, the witcher keep, ruins and elven ruins, elven spires, the great tree, the dwarven gate, the prison, a Skellige castle, longhouse, houses, townhouses, cottage, hut, windmill, well and haystack. Each keeps its live spots for banners, smoke, mill sails and forge glow.
- **Farms**: fenced fields of wheat, greens and ploughed earth in two sizes and four seasons (some with a scarecrow), and a farmstead.
- **Pieces fitted to a size**: a model can give the pixel size it must fill, and the Forge scales it and sizes its frame.

## Sprite Forge 3D: world map trees (Dec 2026)
- **All 30 world map trees in 3D** under their own ids: two broadleaf shapes, an ancient tree, birch and willow through the seasons (spring blossom, summer, three shades of autumn, bare winter limbs with snow along them), two pines green and snowy, and a dead tree.
- **Crowns built of leafy clumps** round real branches, with a three-pose sway (rest, lean one way, lean the other) for gusts of wind.

## Sprite Forge 3D: world map mountains and hills (Dec 2026)
- **Every mountain and hill on the Witcher world map in 3D**: eight ranges (Dragon, Blue, Kestrel, Mahakam, Amell, Tir Tochair, Fiery, Skellige) in four peak shapes each and three snow states, Mount Gorgon, and three hills in four seasons, under the ids the world map already uses.
- **Mountains from heightfields**, faceted or rounded by range, with a tree line, scrub, rock bands, moss on Skellige and lava on the Fiery Mountains.
- **Snow caps**: snow can lie only above a height, and slide off steep faces.

## Sprite Forge 3D: Woodland buildings, tokens, flags and markers (Dec 2026)
- **Faction buildings and forts for the Witcher campaign**: fifteen buildings (a Nilfgaardian lumber camp, forge, barracks and the Imperial Palace; a Redanian watchtower; three Scoia'tael hideouts; three guild trading houses; the Temple of the Eternal Fire; a dwarven forge and trading hall; a Skellige longhall) and a fort for each of the seven factions, each with life of its own (smoke, glowing hearths, burning braziers, a swinging sign, a bobbing boat, a hoist).
- **Tokens and markers**: timber with a tree felled now and then, an elf beating up a militiaman, raider galleys circling, a raiding fire, a mine head with its winch turning; six ruins, a Wild Hunt rift, the White Frost and a bounty board.
- **Faction flags** waving on short poles, each with a simple emblem in two clear colours and a true left and right.
- **Snow versions of everything**, laid on by a tick: snow on every roof and top.
- **Build and destroy effects** in three sizes: scaffolding that rises and drops away, and a collapse in a cloud of dust that leaves rubble.
- **A piece body** seen from one side, with spots (flag, smoke, glow) a game can pin things to, and game modules drawn at double detail.

## Sprite Forge 3D: secondary motion, richer parts, cavalry and the rendered Witcher roster (Dec 2026)
- **Five shades per colour, all used**: in the rendered look, lit faces climb two steps up a colour's ramp and creases drop one, so metal glints and cloth folds read.
- **Richer parts**: faces with eyes and brows, belts and pouches, cloaks and fur cloaks, helmet plumes and horse tack.
- **Secondary motion**: cloaks, plumes and tails trail the body and swing as units move, set per template.
- **Cavalry**: a new body for a rider on a horse, with its own horse coat colour and barding, caparisons and chanfrons.
- **The whole Witcher campaign in the rendered look**, with the witchers, Redania's knight, Nilfgaard's officer and the Scoia'tael swordfighter now on horseback.

## Sprite Forge 3D: the rendered look, player colours, turrets and buildings (Dec 2026)
- **A rendered look**, closer to the pre-rendered sprites of Age of Empires and Sudden Strike: voxels half the size, smooth shading from each shape's curve, darker creases, edges in each colour's own darker shade instead of a black outline, metal that glints, and shadows cast on the ground in the unit's own outline. Pick it per unit in Build; the classic look is unchanged.
- **Player colours**: mark a colour to be painted in each player's own; the sheet gets a mask, the loader and game modules repaint it, and the workshop previews any colour.
- **Turrets that turn on their own**: a vehicle can be written as a hull and a turret, each in 8 facings, and the loader draws the turret on its pivot facing its own way.
- **Buildings**: a new body that goes up course by course, smokes, burns, and collapses into rubble, and a French farmhouse to show it.

## Sprite Forge 3D: smaller sheets (Dec 2026)
- **Mirrored facings**: a unit can store five facings and have games flip them for the other three, about 40 percent smaller. On for the monsters, beasts, boats and the tank; a tick box in Build and a choice in the game module export.
- **Shared frames**: a frame that repeats within an animation is stored once.
- The loader, `frameRect` and game modules read both (sheet format 3).

## Sprite Forge 3D: workshop tools, side view, vehicles and new WW1 moves (Dec 2026)
- **Start a unit on any body**: New in the workshop makes a soldier, man-at-arms, beast, flyer, four-legged beast, sea creature, serpent, boat or vehicle from scratch.
- **Own colours**: pick a colour per role for one unit (each shaded into five steps), or go back to its army's. A small size (three quarters) joins standard and large.
- **Posing**: a strip of every frame with the key poses marked; onion skin; copy a pose and paste it into any key, animation or unit, mirror it, or paste it mirrored for the second half of a walk; effects for flames, frost, splashes and ripples.
- **Shapes**: add a ball, rod, single voxel or cut-out as well as a box, on any bone; bring a shape to the front; start a new part of your own in any slot.
- **Side view**: see any unit from the side, as a side-view game would, and export it that way.
- **Game modules**: Export makes a JavaScript module of a unit or its whole army in the Woodland sprite format (the 2D Forge's functions plus every facing), isometric or side view, at any size.
- **Contact sheets**: every animation of a unit, or every unit in its army, as one picture.
- **Vehicles**: a new body for tanks and lorries, with a turning turret, a recoiling gun and running tracks, and a French light tank (1918) to show it.
- **New WW1 moves for every soldier**: run, bayonet charge, reload, go prone and crawl.

## Sprite Forge 3D: Witcher monsters, beasts and boats (Dec 2026)
- **Four new bodies for creatures**, each with idle, walk, attack, hurt and death in 8 facings: a hunched, long-armed beast; a winged flyer that hovers above its shadow and attacks in a clawed dive; a four-legged beast with optional wings and a rider; and sea creatures that rise out of the waves and dive back under.
- **Monsters after Witcher lore, all original designs:** a nekker, a ghoul with a spiny back, a lanky drowner with a fish-like head, a water hag, a harpy (woman and bird of prey, ragged brown wings), a fleder (a bat-like lesser vampire), a griffin (eagle and lion), a siren (half woman, half fish, with fin-wings) and a sea serpent with a red frill.
- **The Wild Hunt's spectral hound and steed with its rider**, and **two boats**: a Skellige longship with a dragon prow, shields and a striped sail, and a Novigrad guild barge.
- **Water:** anything below the sea's surface is hidden, foam rings the waterline, and ripples and spray mark rising, striking and sinking.
- **Units can carry their own colours**, so creatures need no army pack.

## Sprite Forge 3D: the Witcher campaign armies (Dec 2026)
- **35 Witcher soldiers on foot across nine armies, all original designs**, for every faction in the Woodland Witcher campaign: Redania, Nilfgaard, the Scoia'tael, the witchers, the Novigrad guilds, the Church of the Eternal Fire, Mahakam, Skellige and the Wild Hunt. Redania's and Nilfgaard's swordsmen are now their infantry and heavy infantry.
- **New attacks:** a two-handed chop (halberds, great axes, picks), a bow draw and loose, a cast with a staff, and a stab with a blade in each hand.
- **Units can be stretched** (short, broad dwarves; big jarls and Hunt brutes) and **can carry an aura** of flickering fire or frost on every frame (torches, braziers, the Hunt's ice staffs).
- **Many new parts:** elf, witcher, elder, dwarf and spectral faces; braids and long hair; plumed, crested, spiked, crowned and dwarf helms, morions, wide hats, bear hoods and circlets; jerkins, robes, long coats, witcher jackets, spiked plate and bare chests; axes, maces, sabres, daggers, longswords, greatswords, halberds, great axes, picks, torches, staffs and longbows; bucklers, off-hand daggers and axes, and painted shields.
- **The gallery can set any two armies of a setting against each other.**

## Sprite Forge 3D: medieval armies (Dec 2026)
- **A second body template, the man-at-arms**, for medieval foot soldiers: the trench soldier's build with the arms split, so the sword arm and the shield arm move apart. Its animations are idle, walk, attack (a cut from over the shoulder), hurt and death.
- **A medieval parts library:** hose and knee boots or mail leggings; mail with a tabard in the army's colour, a quilted gambeson, or a breastplate with gold edging; kettle hat, nasal helm, closed great helm with a gold cross, or a hood; an arming sword, a spear, or a crossbow; heater shields with a stripe or a sun, or a round shield; a short cloak and a bolt quiver.
- **Six Witcher army soldiers, all original designs:** a swordsman, a spearman (who thrusts) and a crossbowman (who raises and looses) for Redania in red and white, and for Nilfgaard in black and gold.
- **The workshop, preview and gallery work with any template**: the workshop's Build tab shows the Shield slot for medieval units and its Pose tab names the weapon arm and shield arm; the gallery switches between Over the Top and the Witcher armies.

## Sprite Forge 3D: the Over the Top roster (Dec 2026)
- **Six more soldiers, so the 3D set covers every man in Over the Top:** a gasman, a gunner and an officer for each side, beside the French poilu and the German rifleman.
- **New parts:** a German-style gas mask with a filter canister and a French-style M2 hood, both with white glass eyepieces that read at game size; a Chauchat with its half-moon magazine; an MG 08/15 with its water jacket and drum; a pistol held at the waist; and a kepi.
- **Gunners fire a burst from the hip** (two kicks, two flashes) and **officers raise a pistol and fire once**, as animations of their own.
- **A small size** (three quarters), the height of the side-view Forge soldiers, beside standard and large.
- **The gallery stands the Germans on the left and the French on the right**, and Fire aims at the nearest enemy.

## Sprite Forge 3D, phase 3: the workshop (Dec 2026)
- **A 3D workshop at forge/voxel/index.html**, reached from a new 3D button in the Sprite Forge. It shows the soldier zoomed, at 2x and at game size, every facing at once, and plays any animation.
- **Build:** pick a part for each slot from pictures of the soldier wearing it, any of the 26 army colour schemes, standard or large size, 8 or 16 directions. Roll a random soldier, keeping any slot or the army.
- **Pose:** pick an animation and a key pose, then a joint, and drag sliders to lean, tip, turn or move it; every facing redraws as you drag. Add or remove keys, choose the frame each key lands on, the number of frames, the speed, looping and even speed, and tick effects (flash, smoke, dust, hit) onto any frame. Changes stay with the unit, and can be put back.
- **Shapes:** move, resize or recolour the shapes a part is made of, copy, remove or add a box, or mirror a part left to right, with the chosen shape shown in white. The first change copies the part into the unit, so the library and other units are untouched.
- **Units:** copy, rename, delete or reset units; undo and redo; everything is kept in the browser.
- **Export:** the unit file, its sprite sheet and index, an animated GIF of any animation in one facing or all of them, or a commit to a repo: the unit file, the sheet and index, and the gallery's unit list. It uses the same GitHub token as the side-view Forge.
- **More parts:** a Brodie helmet, a Pickelhaube, a peaked cap, a bearded face, and a rifle without a bayonet. A British Tommy can now be made from the poilu in a minute without new art.
- **Large size**, half as big again, for games that show units at 1x.
- Sheets made in the browser are checked by their pixels, not their bytes, so a sheet exported from the workshop passes the tests.

## Sprite Forge 3D, phase 2: parts, a French poilu, shoot, hurt and death (Dec 2026)
- **Units are made from parts.** A parts library for the trench soldier offers parts per slot (legs, boots, kit, body, head, headgear, arms, weapon), and a unit names one part per slot and an army's palette. The German rifleman is now built this way, and the format is written up in forge/voxel/FORMAT.md.
- **A second unit, the French poilu (1916)**, made from the library: an Adrian helmet with its crest, a horizon blue greatcoat with skirts to the knee and brass buttons, the big square pack with the blanket roll on top and a mess tin, a moustache, and a Lebel rifle with the long needle bayonet. He shares legs, boots and arms with the German.
- **Three new animations for both:** shoot (raise, aim, fire with a muzzle flash and recoil, smoke drifting off, lower), hurt (a white flash with no blood, knocked back, recover) and death (struck, the knees go, he falls back and lies still, with a puff of dust). Death has a bigger frame of its own so a man lying full length fits in every direction.
- **A looser walk**: a longer stride, the hips and shoulders turning against each other, a little head bob.
- **Effects come from anchor points** on the parts (the rifle's muzzle) and are hidden where the body is in front of them, so a man facing away does not show his flash through his back.
- **16 directions as an option** (8 by default), per template or per unit; the preview has a switch.
- **A loader for games, forge/voxel/loader.js**: load a unit's sheet when it first appears, pick its facing from its movement on screen (allowing for the 2:1 ground), and draw any frame with the feet on a point.
- **A gallery page, forge/voxel/gallery.html**, that loads both soldiers from their sheets the way a game would: tap the ground to march one there, make one fire at the other, fall and stand up, and see every facing of every animation.
- **The preview** picks either soldier and plays all five animations.
- **Smaller sheets:** PNGs with 256 colours or fewer are now written with a palette, so each soldier's sheet (5 animations, 8 directions, 304 frames) is about 57 KB. None of it is in the first load.

## Sprite Forge 3D, phase 1: a voxel soldier in 8 directions (Dec 2026)
- **A new voxel mode for Age of Empires and Sudden Strike style units.** A soldier is built in code as a small 3D model from simple shapes (boxes, rounded blobs, rods), posed on a skeleton and rendered into isometric pixel sprites facing 8 ways.
- **The first unit is a WW1 German rifleman** in the Over the Top look: a round field grey tunic, legs apart in puttees, a steel helmet, a rifle with bayonet held out in front. He has idle (breathing and a glance to the side) and walk, 8 frames each, in all 8 directions.
- **A preview page, forge/voxel/preview.html**: turn him with a dial or the ring of 8 facings, play idle or walk, see him at game size, 2x and zoomed, on mud or grass. The whole sheet renders in the browser in about a third of a second.
- **The renderer lights every surface from the top left** in three tones taken from the army's palette, adds a dark outline, inner edge lines and a ground shadow, and only ever uses palette colours, so armies can be repainted the same way as the side-view sprites.
- **Sheets are built by tools/gen/forge-voxel.mjs** into forge/voxel/sheets/ (one row per animation and facing, with a JSON index giving frame size, origin, speeds and credits). The rifleman's sheet is 448 by 960 pixels and about 28 KB, and none of it is in the first load.
- Comparison images of the 8 facings beside the side-view German soldier are in docs/shots/forge/voxel/.

## Forge scenery: clearer winter trees (Dec 2026)
- Bare broadleaf trees in winter now have a proper crown of limbs and fine twigs with snow on the branches, so they read as trees rather than brown smudges. Part of the crown sits on the sway layer, so they still move in the wind.
- Winter birch has dark limbs on its pale trunk, and the winter willow keeps swaying strands.
- Tree pieces have taller grids so the crowns are no longer clipped at the top.

## Sprite Forge: map scenery (buildings, mountains and trees)

What you can try (Packs):
- **A new template, Map scenery**, for pieces of a world map rather than soldiers: a shadow, something behind (a trunk or a back wall), a sway layer (a banner or a tree crown that moves in the idle animation) and the main drawing. Every piece has its own size.
- **Map buildings (58 pieces)**: three capitals (grey, red roofs, cold northern stone), two city castles, a baron's castle, a fort, a mage tower, a temple, a white palace with blue roofs, a vineyard villa, a ruined witcher keep, ruins and elven ruins, elven spires, a dryads' great tree with a lit hall in its roots, a dwarven gate with a glowing forge, a prison camp, an island fortress, a turf-roofed longhouse, five houses, a windmill, a well and a haystack. Each comes in summer and under snow, and chimneys smoke in the idle animation.
- **Map mountains (111 pieces)**: a rock colour per range (dragon, blue, kestrel, mahakam, amell, tochair, fiery with ember glints, skellige), four sizes each, bare, snow-capped or deep in snow; Mount Gorgon on its own; rolling hills in every season.
- **Map trees (30 pieces)**: broadleaf in two shapes, ancient giants, birch, two conifers, dead trees and swamp willows, through spring (blossom), summer, autumn (gold, rust and late green) and winter (bare branches, snow).
- Everything is drawn in code from simple shapes by tools/gen/forge-scenery.mjs, so it is all original; open a pack to repaint any piece by hand. The pieces are drawn at twice the detail of the Witcher world map, which now uses them (accipiter117/Root, world/).
- **Exported sprites.js modules gain framePixels(id, anim, frame)** (a frame as rows of colours, for a game that paints into its own pixels) and **unitInfo(id)** (a piece's notes, such as where its banner and smoke go).

## Sprite Forge: a straight back sword, and white hair for Mira

- **The witchers' second sword stands straight up behind the back shoulder** (on the left as you look at them): a vertical grip and pommel above the shoulder, a straight crossguard at right angles, the scabbard straight down the back.
- **Mira has a white braid**, the colourless hair of the witcher mutation, in two new hair letters so the army's leather stays brown. She stays an original character: her own name, a single long braid, yellow cat eyes, no scar.

## Sprite Forge: medieval and Witcher armies on the new build, longer back swords

- **All 16 medieval soldiers and the 12 soldiers of the four Witcher armies now have the tapered build and stick legs**, like the world war armies: widest at the shoulders, a narrow waist, a hem with no flare, and thin legs with a gap between them. The shared drawing helpers now use this build by default, so every parts pack and the Build screen match.
- **The witchers' second sword is longer and angled like a real back scabbard**: the pommel and grip rise behind the head and the crossguard sits at the shoulder, so it reads clearly at game size.

## Sprite Forge: every world war soldier on the new build

- **All 70 soldiers in the 14 world war armies now have the tapered build**: widest at the shoulders, a narrow waist, and a tunic, shirt or greatcoat that hangs straight with no flare at the hips.
- **Stick legs for every pair**: puttees, trousers, jackboots, canvas gaiters and new riding boots for officers, each leg a single pixel of cloth with open ground between them.
- These are now the standard parts in the Modern infantry library, so Build only offers the new look; the separate trial parts are gone.

## Sprite Forge: slim legs

- **Puttees, stick legs** in the Modern infantry library: each leg a single pixel of cloth inside its outline, set apart with open ground between them, and small boots.
- **Tunic with webbing, tapered**: widest at the shoulders, narrowing to a waist and hem no wider than the legs, so the hips do not stick out. Pair it with the stick legs. Try it in Build (Legs) on any world war soldier; a before and after of the WW1 British rifleman is in docs/shots/forge/slim-legs-before-after.png.

## Sprite Forge: First and Second World War armies

What you can try (Packs, or the Build start card):
- **Fourteen armies of five soldiers.** WW1: Britain, France, USA, Germany, Russia, Italy, Austria-Hungary. WW2: Britain, France, USA, Germany, Soviet Union, Italy, Japan. Each has a rifleman, a support gunner (machine gun or submachine gun), an officer with a pistol, a grenadier and a specialist (sniper, flamethrower or anti-tank rocket).
- **Firearms that fire**: rifles aim, flash and smoke and work the bolt; machine guns and submachine guns fire bursts; pistols, grenades thrown in an arc that burst, rockets with backblast and a smoke trail, and a flamethrower stream.
- **A bayonet charge** for riflemen, as a second attack (a Charge tab and preview in the Forge, chargeHref in the export).
- **The Modern infantry library** (36 parts): historical helmets and caps (Brodie, Adrian, Stahlhelm, M1-style, domed with star, Japanese-style, Italian, spiked leather helmet, peaked cap, kepi, side cap, soft cap, neck-flap cap), tunics, webbing, officer's cross belt, field shirts, greatcoats, puttees, jackboots, gaiters, knapsacks, a rolled greatcoat, a slung rifle, flamethrower tanks and ten weapons. Every army can be rebuilt part by part in Build.
- German troops wear plain field grey: no swastikas, SS runes or other extremist insignia.

## Sprite Forge: Witcher monsters, mixed sizes and a death animation

What you can try (Packs, then Monsters):
- **Five monsters**, each its own size: nekker (small beast, 20 x 24), ghoul and drowner (human, 24 x 32), water hag and fleder (heavy, 28 x 34). Idle, walk, attack and hurt like the soldiers, plus **death**: a hit, a stagger, a topple, and a corpse that holds.
- **Effects** drawn per frame: the drowner's drips and splash, the hag's mud glob that flies and bursts, the fleder's red bite spark, swooshes on every claw.
- **Wings, claws and mouths change shape mid-animation** (the fleder's wings snap open to leap and flare when hurt; claws rise and rake).
- The Forge handles a set whose units differ in size: the canvas, preview, sheets and export follow the selected unit. Death shows as a fifth tab and preview when a unit has one.
- Exported sprites.js gains dims(id), deathHref, animHref, DEATH_MS and DEATH_LEN (only when the set has them; other sets export exactly as before).
- Fixed: the palette panel's colour swatches had gone blank since Build mode arrived (a style name clash with the Build colour chips).

## Sprite Forge: four armies for a Witcher war

What you can try (Packs, or the Build start card):
- **Redania** (red, silver trim): eagle-tabard infantry with an eagle shield, a crossbowman with a pavise, and a knight in a great helm.
- **Nilfgaard** (black, gold trim): heavy infantry in black plate under a gold sun with a sun-crested helm, an archer, and a plumed officer.
- **Scoia'tael** (green, yellow trim): elves with pointed ears and a leaf headband: an archer, a hooded skirmisher with a sabre and buckler, and a swordfighter; squirrel-tail trophies.
- **Witchers** (black and brown): three original witchers with yellow cat eyes, each with a sword in hand and a second on the back: Aldric (veteran), Mira (young swordswoman) and Hollis (elder master).
- Every soldier has idle, walk, attack and hurt, and stays fully buildable: swap any part, and the army keeps its colours.

## Sprite Forge: archers and the full medieval pack

What you can try in Build mode:
- **16 ready-made soldiers** (was 6): longbowman, crossbowman, pikeman, halberdier, billman, javelineer, lord, peasant levy, huntsman and sergeant-at-arms join the militia, serjeant, man-at-arms, knight, axeman and captain.
- **81 parts** (was 46), the plan's full counts for a foot soldier: 10 faces, 8 hair styles, 12 helmets and hats, 10 bodies and armour, 6 leg sets, 6 capes and packs, 4 extras, 8 shields and 16 weapons.
- **Ranged troops**: a bow draws, holds and looses an arrow that flies on; a crossbow aims, shoots and spans again; javelins are thrown and fly. Picking the weapon picks the attack.
- **Polearms and hammers**: pike, halberd and bill reach further than a spear or axe; the war hammer has its own attack.
- **Extras** sway as the soldier moves: a trailing scarf, a long plume, a hanging sash and a fox-tail trophy.

## Sprite Forge: Build mode and the first medieval parts pack

What you can try on the Forge page:
- **Build mode opens first** for someone new. Pick a part for each piece of kit (face, hair, helmet, body, legs, cape or pack, shield, weapon) from pictures of your soldier wearing each one; the preview animates straight away. Required pieces (face, body, legs, weapon) have no "None" choice.
- **Army colours and skin**: one click on any of the 12 army colours recolours every soldier in the set; six skin tones.
- **Surprise me** rolls a random soldier; **Add a soldier** copies the current one so you can make variants.
- **The medieval pack**: 45 original parts for the human infantry template (6 faces, 5 hair styles, 7 helmets and hats, 8 bodies and armour, 5 leg sets, 4 capes and packs, 5 shields, 5 weapons) and six ready-made soldiers (militia spearman, serjeant, man-at-arms, knight, axeman, captain).
- **Axes and maces attack as axes and maces**: two new attack kinds in the engine, chosen by the weapon part.
- Draw and Animate are unchanged for fine-tuning; Open and Save are shorter labels so the top bar stays on one row.

## Sprite Forge Phase 1: templates, palette roles, faction palettes, Lospec and packs

What you can try on the Forge page:
- **New set** now starts from one of eight body templates (small beast 20x24, human infantry 24x32, heavy 28x34, four-legged beast 32x24, large monster 40x40, mounted rider 40x36, small vehicle 40x28, boat 48x28). Each brings its size, margins, anchor points and ready-made idle, walk, attack and hurt animations (vehicles roll and recoil, boats ride a swell and fire a broadside).
- **Template anchors** (a new toggle) show the head, eye, hand, off hand, hip and back points, plus the legs and feet lines, over the drawing.
- **Palette roles** (a button under the palette): skin, two cloths, metal, leather and an accent, each a five-step ramp with cooler shadows and warmer highlights. Draw with the role letters, then one click on any of **12 faction palettes** (red, blue, green, gold, black, white, purple, teal, rust, ice, ash, jungle) recolours the whole set.
- **Lospec palettes**: type a palette name such as endesga-32 and press Fetch, or paste hex codes if Lospec cannot be reached; every role snaps onto that palette, still dark to light.
- **Packs**: a library of parts for one template, loaded only when opened. Woodland is the first pack: its four units are rebuilt from 25 parts (heads, bodies, legs, tails, a backpack, shields and weapons) and the generated sprites.js is pixel for pixel the same as before.
- The top bar is a little tighter (the save time is shorter and Help is an icon) so it stays on one row with the new Packs button.

## Sprite Forge: a pixel sprite builder (forge/)

A standalone tool page in this repo (accipiter117.github.io/Atlas/forge/). It does not touch the game.

What you can try:
- **It opens on the Woodland sprites** (cat, bird, raccoon, woodlander), ready to edit. Your work autosaves in the browser.
- **Draw** on a zoomed grid with pencil, eraser, fill, eyedropper, line and move, by mouse or finger. Other layers fade so you see the one you are drawing; undo and redo.
- **Palette** of letter and colour pairs: edit, add, remove, mark colours as flat (no shading) or kept in the hurt flash, and **Palette swap** a unit into a faction variant (new colours get new letters, the original is untouched).
- **Layers** (shadow, back, tail, three legs, body, shield, weapon): show or hide, reorder, mirror, copy to another unit, clear.
- **Animate**: idle, walk, attack and hurt timelines, one pose recipe per frame. Nudge layers with the arrow keys or the pads, set the weapon angle on a dial (the last frame's angle shows faintly), move the strike hand, toggle bob, blink, ear, flash, smear, speed lines and spark, set the speed per animation, add, copy, paste and reorder frames, onion skin. Shared timelines say who shares them, with a button to give one unit its own copy.
- **Preview**: all four animations looping at game size and zoomed.
- **Warnings when a frame loses pixels past the canvas edge.** The live Woodland sword follow-through loses 8 spark pixels off the bottom, and the spear jab loses 1 off the right; Set settings has the margins to fix it.
- **Export**: sprites.js in the Woodland module format, the project JSON, PNG sprite sheets per animation, an animated GIF, and **Export to repo** (check token, dry run, test write to forge-test/, then commit) with a fine-grained token kept only in the browser. Help explains how to make the token.
- **Help** explains the method in plain words, with tips for drawing and for asking Claude for sprites.
- The generated sprites.js draws every Woodland frame pixel for pixel the same as the live module (tested). The live sword swing's unused 9th frame is dropped, since the game never shows it (ATTACK_LEN is 8).
- The service worker now leaves forge/ alone, so a Forge page never comes from the game's cache.
- Screenshots and GIFs: docs/shots/forge/.

## More from the sea

What you can try (any game with base-ancient, including the Witcher and the historical theatres):
- **Three new sea resources**, all worked with fishing boats (Sailing): **crabs** (+1 gold; boats add +1 food), **whales** (+1 production, on the coast or out in the open ocean; boats add +1 food) and **pearls**, a luxury (+1 faith and an amenity once worked; boats add +1 gold).
- **The real-world maps finally have sea resources.** They were being placed before the map knew where its coasts were, so the whole Mediterranean had a single fish. Now: the Mediterranean 69 (16 fish, 22 crabs, 18 whales, 14 pearls), Europe 81, East Asia 40. Nothing on land moved.
- **Generated maps** get about 40 sea resources on a standard map, where they had about 16 fish.
- **The Witcher's Continent:** fish, crabs and pearls off the coasts and whales in the open sea (39 in all).
- Saved games carry on unchanged (they keep their own map).

## The Witcher: the Continent redrawn

What you can try (Setup, The Witcher, Map: The Continent (fixed map)):
- **A new map of the Continent (58 by 57)**, laid out from the world map you sent at one even scale, so nothing is squashed: Kovir and Poviss with the Gulf of Praxeda, the Hengfors League under the Dragon Mountains, Redania above the Pontar, Temeria round Vizima's lake, Velen at the Pontar's mouth, Cidaris, Kerack and Verden on the coast, Brokilon, Mahakam's peaks running south from the Kestrel Mountains, Kaedwen, Aedirn, Dol Blathanna and Lyria under the Blue Mountains, Angren and Rivia's Loc Eskalott, Sodden and Brugge on the Yaruga, Cintra at its mouth, and Dol Angra.
- **Nilfgaard starts in the north of its Empire**: Nazair, Mag Turga and Toussaint are the map's southern edge beyond the Amell range, with Nilfgaard's start in Mag Turga. The rest of the Empire is off the map, so the war stays in the North.
- **Every kingdom starts at its capital**: Vizima (Temeria), Tretogor (Redania), Ard Carraigh (Kaedwen), Vengerberg (Aedirn), Lan Exeter (Kovir), Kaer Trolde on Ard Skellig (Skellige), Dol Blathanna (the Scoia'tael) and Mag Turga (Nilfgaard).
- The Pontar, Yaruga, Ismena, Dyfne, Gwenllech, Toina, Sansretour and Velda run where the map shows them; 20 named regions show at strategic zoom.
- The Skellige isles are drawn a little bigger than on your map, so the islanders have room for a kingdom.
- Saved Witcher games carry on, on the map they started on.

## Killzone K11: worlds with character

What you can try (a new Extrasolar War game; a war saved before this carries on, on its old maps):
- **Every world has ground of its own.** Helghan: ice caps, frozen shores, sea ice and iceberg seas, ash plains, rust deserts, the alien Kaznan jungle on the equator, Pyrrhus's urban sprawl, industrial ground and scrapyards. Vekta: farmland, forests, highlands, a jungle and swamp belt, beaches, city sprawl and polar ice. The moons: regolith, craters, ice fields, mine terraces and canyons. Kerberos: rock and glowing petrusite seams in the void, joined by debris bridges. The stations: hangar decks, corridors, quarters, cargo holds, maintenance shafts, hull breaches and the reactor core.
- **Vekta and Helghan are whole planets** (56 by 36), with poles, seas, island chains and an equatorial belt. Helghan has Pyrrhus, the Kaznan Jungle, Providence Bay (the Navy's base), the Stahl Arms grounds, the Tharsis refinery, and the Akmir and Nilfrost oil rigs out at sea (take them from orbit). The moons, Kerberos and the stations have new, more varied layouts.
- **The ground matters.** Burster plants in the Kaznan jungle explode under troops (10 damage, about one turn in three). Blizzards blow over the polar ice (one turn in three on Helghan, one in four on Vekta): sight -1, a move less, 5 frostbite. Sea ice stops ships. Urban sprawl gives +3 defence. Morrow's thin air: the ISA fight at -2 and heal 10 less. A hull breach drains 15 a turn. On a station, vehicles fit only on the hangar decks.
- **The petrusite warhead** (a late Helghast project, once): a cruiser holding a world's orbit drops it on a hex and that whole region becomes irradiated wasteland. Never on your own home world; it costs 20 war support and every faction's good opinion.
- **Region names** show at strategic zoom on every planet and moon. The briefing has a "The worlds and their ground" section, and the Reference a Worlds tab with every terrain's yields, movement, defence and hazards.
- The map editor (developer page) opens every Killzone world, with a new Site marker.
- Screenshots: docs/shots/K11/.

## Killzone: RTS soldiers, smoking bases, live map

What you can try (a new or loaded Extrasolar War game):
- **Troops now match the Killzone RTS game.** Every Helghast and ISA infantry unit (riflemen, assault troopers, engineers, snipers, militia and the rest) is drawn with the RTS game's own soldier for its side, as the RTS game does for every squad: idle, running, aiming and firing, hit and falling. The unit panel's portrait uses it too. Tanks, walkers and other vehicles are unchanged.
- **Bases smoke while they work.** Bunkers have exhaust stacks, and a base that is building something puffs dark exhaust that drifts east on the wind, like towns' chimney smoke in the main game.
- **The map is as alive as the main game's.** Every Killzone world uses Atlas's terrain underneath its own tint, so the sea and lake glints, river glints, desert heat haze, snow and tundra glitter, grass gusts and swaying woods all play on Vekta, Helghan, the moons, stations and Kerberos.
- Screenshots: docs/shots/KZ-art/.

## Wind sweeps across, and lone woods sway too

- **Any wood or grass tile can catch a gust**, even one on its own with no matching neighbour (a single wood in open country now sways).
- **The wind travels**: where there are matching neighbours, the gust passes on to 1 or 2 of them on the downwind (eastern) side, each starting a moment later, so it sweeps across rather than stirring a patch all at once.

## Wind: a tad more often

- Gusts in woods and grass now start about half as often again (each wood tile 9% per 3.2 s cycle, was 6%; grass 8% per 4 s, was 5%). Still a small patch at a time, still never constant.

## Wind in the woods and grass

What you can see (a live game, with motion allowed):
- **Gusts**: now and then a little gust picks a tile and 1 or 2 matching neighbours and blows for a few seconds, then dies away. Most of the map is still at any moment, so nothing flickers constantly.
- **Woods and jungle sway**: in a gust each tree's crown leans left and right over 4 frames, neighbouring trees a step out of time, as wind passes through. Woods gust only with other woods.
- **Grassland and plains shimmer**: in a gust, tiny blade tips in the tile's own greens and straws catch the light in a soft wave (preview B), fading in and out with the gust. Grassland and plains gust together as one; a lone tile with no matching neighbour never gusts.
- Trees no longer draw over a mountain or hill just in front of them, and a lumber camp stays on top of its wood.
- As before: only on hexes in sight, cosmetic only, and fully still with reduced motion.

## Ambient sparkle: tuned after playing

- **Sea and lakes**: glints every 0.5 seconds (0.4 was too busy).
- **Rivers**: fewer, smaller and slower glints.
- **Desert**: no more streaks; now and then a small wisp of hot air rises off the sand and fades, less often.
- **Snow and tundra**: unchanged.
- **Grassland and woods**: their effects are switched off while a finer grass shimmer and swaying trees are worked out with previews.

## Ambient sparkle on more of the map

What you can see (a live game, with motion allowed):
- **The sea and lakes sparkle faster**: a fresh set of sun glints every 0.4 seconds (was 0.6).
- **Rivers**: small glints drift along every river edge, so rivers look as if they flow.
- **Desert**: a pale heat shimmer comes and goes on the sand.
- **Snow and tundra**: a faint white glitter (more on snow).
- **Grassland and plains**: a band of lighter blades rolls slowly across the map from the west, like wind through grass.
- **Woods and jungle**: odd leaves catch the light in the canopy.
- All of it only plays on hexes you can see right now, is cosmetic (it never changes the game), and stops entirely when your device asks for reduced motion, like the sea sparkle always has.
- Tests: test/smoke/ambient.spec.js.

## Districts D8 reverted

- The D8 art pass (city-sized district scenes on their own ground, badges, units moved to the hex's lower corners) was rolled back at Matthew's request: in a current game the larger scenes dominated their city centres (an Aqueduct towering over Roma). Districts are drawn as in D6 again.

## Killzone: portraits for every leader from the RTS game's sprites

What you can try (a new or loaded Extrasolar War game, then Diplomacy):
- **The four splinter leaders now have portraits**, made only from the new fine pixel soldiers in your Killzone: Front Line RTS game (its ISA and Helghast riflemen and its flags): Colonel Varga (Home Guard green), Captain Kerr (Fleet blue), Stahl (Stahl Arms amber) and Admiral Orlock (Navy crimson), each turned a different way, with their side's flag.
- **Templar and Visari were redone the same way** (ISA blue and Helghast red), so all six leaders now share one look; their older cartoon-style portraits are gone.
- Made by tools/gen/kz-portraits.mjs from the RTS game at a pinned commit, so they can be redrawn the same way; credited in CREDITS.md. Screenshots in docs/shots/kz-portraits.

## Killzone: The Front retired; the Extrasolar War stands alone

What changes for you:
- **New game lists one Killzone game:** Killzone: Extrasolar War. Killzone: The Front (the single-map, one-front game) is gone, as you asked.
- **The war plays exactly as before.** It now carries everything it used from The Front (the ISA and Helghast foundations, Templar and Visari with their portraits, the front-line and battle settings, its look) in its own folder, and loads on the ancient base game alone. The same five test wars give the same results as before the change.
- **Old war saves still load**, and The Front is simply dropped from their mod list; a save of The Front itself gets a clear message that it was retired.
- **Fixed: the world list in the top bar now switches worlds.** It never worked before (choosing a world left the map where it was); the Reference's "both sides" box had the same fault and works now too.
- The tests that used The Front (the front line, several worlds, platoon battles, the world list) now run on the war itself.

## The Witcher: the Continent, a world map

What you can try (New game, conversion The Witcher, Map tab):
- **Map type: The Continent (fixed map).** A large hand-laid map (74 by 46) of the Northern Kingdoms, the Skellige Isles and Nilfgaard beyond the Yaruga, drawn as original work to the setting's familiar layout: Kovir and the Hengfors League on the northern coast; Redania north of the Pontar; Temeria round Lake Vizima and Aedirn south of it; Kaedwen under the Blue Mountains; Dol Blathanna in their foothills; Mahakam's peaks; Brokilon's forest, Sodden and Brugge, Cintra at the Yaruga's mouth; and Nilfgaard, Ebbing, Toussaint and Zerrikania in the south.
- **Every kingdom starts at its capital:** Vizima, Tretogor, Ard Carraigh, Vengerberg, the City of Golden Towers, Kaer Trolde, Pont Vanis and Dol Blathanna, whatever order the players are in. Each capital has fresh water or the coast, food, a luxury and a horse or iron source nearby.
- **Nine rivers** (the Pontar, Yaruga, Ismena, Gwenllech, Dyfne, Toina, Alba, Sansretour and a stream through Dol Blathanna) and **nineteen named regions** shown at strategic zoom.
- Size, sea level and resources are fixed on this map, so Setup hides those options.
- Checked on paper and in two 100-turn computer games: no errors, and every kingdom grows to 6 to 8 cities (Skellige included, from its isles).
- Tests: test/sim/witcher-map.test.js and test/smoke/witcher-map.spec.js; screenshots in docs/shots/witcher-map.

## Districts D7: the computer plans its cities

What you can try (a new game, then the AI journal with J):
- **Computer cities plan their districts together.** Each city works out a tile for every district it could ever build, so a Commercial Hub goes beside the Harbour and a Campus by the mountains, instead of each grabbing whatever looks best on the day. Districts with few possible spots (a Harbour, an Aqueduct) are planned first so the rest fit round them.
- **The journal explains each placement**, for example "Tarraco places a Campus for +3 science (Mountains x2, district x1)."
- **The computer looks after housing:** a city at its cap now rates a Granary or Aqueduct far higher than another warrior, builders favour farms near capped cities, and research values the techs that open districts and housing.
- **Unique districts are pushed up** the computer's build list.
- Measured over 5 games of 150 turns (same seeds, before and after): specialty districts average +2.16 adjacency (was +2.14, with fewer built), 1.75 districts a city (was 1.41), 6.2 cities a game stuck at their housing cap for over 30 turns (was 11.2), 1.4 wonders a game (was 0.8). No errors in either simulator run.
- The AI is now ai-v13.
- Tests: test/ai/city-plan.test.js.

## Districts D6: placement screen, lenses and art

What you can try (a new game):
- **Districts are drawn on the map:** each kind has its own little scene (lecture halls and a tower for a Campus, market awnings for a Commercial Hub, a pier and a boat for a Harbour, an arena, cooling towers, greenhouses and so on), built in the city's own style, so a Roman Campus, a Han Campus and a Killzone Research complex look different. Each building inside makes it fuller (a Library adds a hall, a University a tower). A wonder gets a stepped monument with a gold crown (scaffolding while planned).
- **Planned districts** show as a faint dashed outline, with a ring that fills as the city builds it. **Pillaged districts** are scorched rubble with smoke until repaired.
- **Placing a district explains every tile.** Valid tiles show their bonus (the best one also says what gives it, such as "Mountain x2, district x1"); tiles in reach that can't take it are greyed, and hovering one says why ("It can not sit next to the city centre", "It needs hills").
- **Hovering a district on the map** shows its city, its adjacency line by line, the buildings in it, and whether it is pillaged.
- **The city screen has a Districts tab:** how many specialty districts the city may have, each district with its adjacency, what is built in it and what can be, and which districts could be placed now with what their best spot would earn.
- **Two new lenses**, under the end turn button: the **Districts lens** (X) marks the best spot in each of your cities for every district it could place now; the **Appeal lens** (A) colours your land from breathtaking to disgusting, and the tooltip gives the number.
- **Housing on the name plate:** a city at or near its housing shows a small house and people/housing (red when full).
- The four city tabs now fit on one row.
- Tests: three new browser checks in test/smoke/districts.spec.js and an art sheet in test/smoke/district-art.spec.js; screenshots in docs/shots/D6.

## Districts D5: the Witcher's and the Extrasolar War's districts

What you can try (a new game):
- **The Witcher** keeps every district under setting names: Academy quarter, Temple quarter, Garrison, Merchant quarter, Docks, Playhouse quarter, Fighting pits, Craft quarter, Royal court, Sacred grove and Embassy row. Each kingdom's unique building now lives in the right district (Redania's Oxenfurt college in an Academy quarter, Skellige's Mead hall in the Fighting pits).
- **Four Witcher unique districts** (half the cost): Skellige's Longship haven (Docks: +1 production per sea resource, ships 25% cheaper), Nilfgaard's Imperial legion camp (Garrison: +1 production, defends at +8, land units 10% cheaper), Kovir's Banking house (Merchant quarter: +1 gold per mine next to it) and the Scoia'tael's Forest refuge (Sacred grove: culture and food from the woods round it, defends at +5).
- **The Extrasolar War has districts at last:** Garrison, Research complex, Industrial sector, Supply yard, Landing pad, Propaganda ministry, Command centre (once per faction), Power station and Hydroponics bay, each on the war's own research, with the war's buildings inside them.
- **Six faction unique districts:** Stahl Foundry (Stahl Arms), Orlock Yards (Helghast Navy), Propaganda spire (Helghast Army), Combined arms depot (ISA Strategic Command), Militia barracks (Vektan Home Guard) and Orbital uplink (ISA Fleet).
- **Housing is back in the war**, with alien-world numbers (6 by fresh water, 5 on the coast, 4 elsewhere). The **Hydroponics bay** gives +3 rations and +2 housing.
- **No base starts out starving.** Pyrrhus started at -2 food a turn, and Fort Tarsus and Visari Square at -1; Helghan's three bases and the two moon outposts now start with a Hydroponics bay built (Pyrrhus is now +1).
- **Killzone: The Front** keeps the ancient districts but under war names (Research complex, Garrison, Supply yard and so on).
- Tests: test/sim/districts-d5.test.js.

## Districts D4: every district and the unique districts

What you can try (a new game):
- **All 18 districts are in the game data.** The Reference has a new Districts tab listing each one, what kind it is (counts towards the limit, free, or once per empire) and, for unique ones, what it replaces. The six that belong to later eras (Dam, Canal, Neighbourhood, Spaceport, Aerodrome, Water Park) are listed as waiting for their era and can't be built yet.
- **The Government Plaza now counts towards a city's district limit** (as in Civ VI) and is still once per empire.
- **The Diplomatic Quarter** (with Mathematics, once per empire): its Consulate lets you keep one more spy, and the Chancery follows it.
- **The Encampment fights.** A unit standing in it defends at +5, and once you know Masonry the Encampment shoots like a city, from its own tile (a shoot button in the city screen).
- **Pillage and repair.** An enemy unit standing on a district can pillage it (a button on its unit card) for 25 gold; a pillaged district and its buildings give nothing until the city repairs it (a Repair item in the build list at a quarter of the cost).
- **Unique districts:** Greece's Acropolis (a Theatre Square on hills), the Gauls' Oppidum (an Industrial Zone that shoots, +2 production per strategic resource next to it), alongside Rome's Bath and Carthage's Cothon. Persia's Pairidaeza is now an improvement only Persia's builders can make.
- **Wonder placement follows Civ VI more closely:** the Pyramids need flat desert; the Colossus and Great Lighthouse go on coast that touches land.
- **The theatres bring their period wonders and uniques:** the Colosseum, Petra and the Mausoleum (and Macedon's Basilikoi Paides, Scythia's Kurgan) in the Ancient Mediterranean; Hagia Sophia, Mont Saint-Michel and the Alhambra (and Norway's Stave Church, Hungary's Thermal Bath, Byzantium's Hippodrome district) in Medieval Europe; the Terracotta Army, the Forbidden City and the Kotoku-in in East Asia.
- Also fixed: a city captured and kept could be left working more tiles than it had people.
- The Extrasolar War fixture game now ends in an ISA conquest on turn 94 (the computer plays differently with the new rules); the screenshot tool steps past the victory screen.
- Tests: test/sim/districts-d4.test.js, plus updated counts and replay fingerprints.

## Districts D3: wonders on tiles

What you can try (a new game):
- **Wonders take a tile.** Choosing a wonder in the city screen lights up every tile it can go on, each with what that tile would give up (the gold one gives up least); click one to place it. The tile is committed and the cost locked, the wonder shows on the map (a gold star while planned, its letter when built), and the tile is no longer worked.
- **Each wonder has its own rule:** the Pyramids on desert, the Hanging Gardens beside a river, the Colossus on coast next to your Harbour, the Great Library on flat land next to a Campus with a Library, the Temple of Artemis next to a camp, Stonehenge on flat land next to stone, the Oracle on hills, the Great Lighthouse on coast next to a Harbour with a Lighthouse.
- **A built wonder** raises the appeal of the tiles round it and gives a Theatre Square next to it +2 culture.
- **If a rival finishes it first**, your production comes back as gold, as before, and your tile is freed.
- The science victory's projects are still built in a Campus, with no tile.
- Also fixed: the Shipyard lost its place in the Harbour when the district data was regenerated, so it gave none of its production; it works now.
- Tests: test/sim/wonder-tiles.test.js and the updated wonder race test.

## Districts D2: housing, appeal and the sea

What you can try (a new game):
- **Housing.** Every city now has housing, shown in the city screen next to food: 5 beside fresh water (a river, lake or oasis), 3 on the coast, 2 elsewhere; +2 from a granary, +1 from the palace, barracks, stable, university and Lighthouse, and +0.5 for each farm, pasture, plantation, camp, fishing boats and fishery nearby.
- **Growth slows near the cap:** full speed with 2 to spare, half with 1, a quarter at the cap or up to 4 over, none beyond. Cities never shrink from it. The advice line warns when a growing city is held back.
- **The Aqueduct** gives housing now: +2 with fresh water, or it brings a coastal or dry city up to 6. Rome's Bath adds 2 more and an amenity.
- **The sea.** A new **Fishery** goes on coast next to land and a sea resource: +1 food, +1 more for each sea resource beside it. Builders can **take to the coast once you know Sailing**, so they reach water tiles away from the shore. A selected builder shows a letter on every water tile next to it that it can improve; click one to build there. The yield overlay (Y) shows, on a gold box, what each of your coast tiles would give once improved.
- **The Shipyard** (in the Harbour, with Shipbuilding): production equal to the Harbour's adjacency, and +1 production on every unimproved coast tile the city works.
- **Appeal** is worked out for every tile (mountains, coast and woods raise it; marsh, floodplains, jungle, mines, quarries, Industrial Zones and Encampments lower it), ready for the Preserve and the lens in later phases.
- **Historical setups:** a city of size 5 or more starts with its Aqueduct where one can go, so the great cities start at or near their housing.
- The Extrasolar War has no housing until D5 brings its Hydroponics bay.
- Tests: test/sim/housing.test.js and the housing check in test/smoke/districts.spec.js.

## Districts D1: districts in the engine

What you can try (on your laptop, no Developer mode needed; old saves can't be continued, so start a new game):
- **Cities place districts.** Open a city: once you know the tech, a Campus, Holy Site, Encampment, Commercial Hub, Harbour, Theatre Square, Entertainment Complex, Industrial Zone, Government Plaza, Preserve or Aqueduct appears in the build list with what it would earn on its best tile.
- **Pick the tile.** Choosing a district lights up every tile it can go on, each with its adjacency (the best in gold); click one to place it. Its tile is committed and its cost locked, so placing early and building later pays. Escape cancels.
- **Adjacency.** A Campus earns +1 science per Mountain next to it, a Commercial Hub +2 gold on a river, a Harbour +2 gold next to the city centre, an Industrial Zone +2 production next to an Aqueduct, and every district +0.5 for each district beside it (rounded down). A Government Plaza gives +1 to the districts around it.
- **Buildings live in their districts.** A Library needs a Campus, a Market a Commercial Hub, a Temple a Holy Site, a Workshop an Industrial Zone; the palace, monument, granary, water mill and walls stay in the city centre.
- **How many.** One specialty district at size 1, two at 4, three at 7 and one more every 3 citizens; each type once per city; the Aqueduct doesn't count; the Government Plaza is once per empire.
- **Cost.** Districts get dearer as you research (up to 5x by the end of the tree, measured within a theatre's own eras), with 40% off a type you have built fewer of than your average.
- **Rome's Bath and Carthage's Cothon** are unique districts now (half cost, no tech needed).
- **The science victory's three projects** are built in a Campus.
- **The computer** places each district on its best tile and builds inside it (better city plans come in D7).
- **Historical setups** start with the districts their buildings need: Constantinople has its Harbour and Lighthouse.
- Saves from before districts are refused with a clear message (you chose new games only).
- Tests: test/sim/districts.test.js, test/smoke/districts.spec.js.

## Playtest refinement: send units into the fog of war

- **Move into unexplored ground.** With a unit selected, right-click (or tap twice on a touch screen) any hex, explored or not. If there is no way through land you know, the game plans a route through the fog, guessing unexplored hexes as open ground, and the unit sets off.
- **A guess looks like a guess.** A route through the fog is drawn dashed, and its turn counts end in "?".
- **The unit learns as it walks.** Each time it reveals hexes the route had only guessed at, it plans again from what it now knows. If the destination turns out to be a mountain or the sea, it stops and tells you.
- **No peeking.** The guessed route never looks at what is really under the fog; a test proves the route is the same whatever is hidden there.
- Orders through known land work exactly as before, and saved games replay unchanged.
- Tests: test/sim/fog-moves.test.js and test/smoke/fog-move.spec.js.

## Playtest pass: every starting city feeds itself

- **Medieval Europe:** Constantinople, Toledo, Jerusalem, Nidaros and Melfi used to start out starving. Cities of size 4 or more now start with a granary as well as walls (minor powers too), Constantinople has its harbour, and Nidaros and Melfi start one size smaller. Every city in both 1066 and 300 BC now feeds itself on turn 1, and a test checks it.
- The plan in docs/THEATRES.md (H1 to H8) is complete; the Age of Exploration will be planned as its own set of phases later (a historical 1492 setup with light, data-driven colonies and trading companies, as agreed).

## Historical theatres H8: each theatre looks its age

What you can try (on your laptop, no Developer mode needed):
- **Cities look like their builders.** In the three historical theatres a city is drawn in the style of the people who founded it, so a captured city keeps its look:
  - **Mediterranean:** whitewashed stone, low terracotta roofs and a columned temple (Rome, Greece, Carthage, Byzantium, Castile, the Italian cities).
  - **Northern European:** timber frames, dark thatch and slate, and a stone church tower (England, France, Scotland, the Holy Roman Empire, Gaul).
  - **East Asian:** red timber halls, grey tiled roofs with upturned eaves, and a pagoda.
  - **The steppe:** white felt yurts, covered wagons, a wooden palisade and the chief's great yurt (the Scythians, the Xiongnu, the Qiang).
- **Region names on the map.** Zoom out past the strategic view and the names of the regions you have explored appear in old-map lettering: Italia, Anglia, Guanzhong, the Ordos.
- **The setup screen's Map tab** now opens with a short introduction to the period and a map preview of the theatre, with every starting city as a dot in its owner's colour (capitals larger).
- **A date ribbon at each new turn.** The ribbon that sweeps across the map at the start of your turn shows the year in a theatre ("296 BC · Turn 2").
- **Every unique unit and leader portrait is its own picture.** The check found Carthage's Sacred Band identical to Macedon's Hypaspists; the Sacred Band now wears plate, a crested helmet and a round shield. A new test keeps every theatre's art distinct.
- Tests: test/data/theatre-look.test.js and the H8 steps in test/smoke/east-asia.spec.js; screenshots in docs/shots/H8.

## Historical theatres H7: East Asia, 300 BC

What you can try (on your laptop, no Developer mode needed):
- **New game, Rules tab, Historical theatre: "East Asia, 300 BC".** The last century of the Warring States: ten powers start with their real cities, borders, armies, techs and wars, and the game runs to about AD 220 (130 turns, Classical and Medieval eras).
- **The roster:** Qin (Ying Zheng), Zhao (King Wuling), Chu (King Huai), Qi (King Min), Wei (King Xiang), Hann (King Xiang; spelt Hann so it is not taken for the later Han dynasty), Yan (King Zhao), the Xiongnu (Modu Chanyu), Gojoseon (King Jun) and Wa, the Yayoi of Japan (Himiko), each with three unique units with their own sprites, a trait and three period goals.
- **Unification.** The first power to hold more than half of each of the seven heartland regions (the home regions of the seven Warring States) becomes an empire: Qin becomes the Qin Dynasty, anyone else Great Chu, Great Zhao and so on, with a free wildcard policy slot. The Victory panel shows how many of the seven you hold.
- **Start as Zhao** with Handan, Jinyang, Dai and Yunzhong, at war with the steppe riders and with doomed Zhongshan on your doorstep.
- **Eight minor powers:** Zhongshan, Song, Lu (the state of Confucius), the Zhou kings at Luoyang, the Yue peoples, Dian, the Yemaek and the Qiang. The Ru (Confucian) teaching starts founded at Qufu; Daoism, Buddhism, the Way of the Kami and Tengri can be founded in play.
- **A new map of East Asia** from the Mongolian steppe to the Red River and Tibet's edge to the Nara basin, at about 54 km a hex, with 43 named regions. Armies can cross the Korea Strait (Sailing).
- **No year 0:** a theatre that crosses the turn of the era goes from 4 BC to AD 1.
- **Medieval Europe:** England's homeland goal is now three quarters of England alone (it used to need Wales too, which starts as a minor power, so England scored nothing in the sanity run); Wales moved into its hard goal.
- **Checked against history** (docs/theatres/east-asia-sources.md) and balanced on paper (docs/DECISIONS.md).
- Tests: test/sim/unification.test.js, test/sim/theatre-east-asia.test.js and test/smoke/east-asia.spec.js; screenshots in docs/shots/H7.

## Historical theatres H6: Medieval Europe, 1066

What you can try (on your laptop, no Developer mode needed):
- **New game, Rules tab, Historical theatre: "Medieval Europe, 1066".** Eleven powers start as they stood in the year of Stamford Bridge and Hastings, with their real cities, borders, armies, faiths, wars and alliances, and the game runs to 1453 (130 turns, Medieval and Renaissance eras). Choosing the theatre now fills in its whole roster of rivals.
- **The roster:** England (William the Conqueror, who also holds Normandy), France (Philip Augustus), the Holy Roman Empire (Frederick Barbarossa), Byzantium (Alexios I Komnenos), Norway (Harald Hardrada), Scotland (Robert the Bruce), Castile and León (Alfonso VI), Hungary (Ladislaus I), Kievan Rus' (Vladimir Monomakh), the Seljuk Turks (Alp Arslan) and Poland (Casimir the Great), each with three unique units with their own sprites, a trait and three period goals.
- **Start as Scotland** with Scone, Edinburgh and Dumbarton, England to the south and Norway's earls in Orkney.
- **Armies can take to the sea.** Move a land unit onto shallow coast to embark: boarding or landing takes the rest of the turn, at sea it cannot attack, and it defends weakly, so keep warships near. Norway and England start at war, as do the Seljuks and Byzantium.
- **Three faiths founded before 1066:** the Latin Church (holy city Rome, held by the Papal States), the Orthodox Church (Constantinople) and Islam (Jerusalem, held by the Fatimids). The religious victory is on: a long shot for Byzantium or the Seljuks.
- **Eleven minor powers:** Venice, Genoa, the Papal States, the Normans of Apulia, Aragon, the Taifas of al-Andalus, Bohemia, the Pomeranians, the Irish and Welsh kingdoms and Fatimid Jerusalem.
- **A new map of Europe** from Ireland to Baghdad and Trondheim to Jerusalem, with 61 named regions.
- **The Ancient Mediterranean** gets armies at sea too (with Sailing), so Sicily, Sardinia, Crete and Cyprus can now be reached.
- **Checked against history** (docs/theatres/medieval-europe-sources.md), and balanced on paper (docs/DECISIONS.md): each civ has a homeland goal it can reach, a middle goal and a hard one, and the biggest starting powers have the hardest goals.
- Tests: test/sim/embark.test.js, test/sim/theatre-medieval-europe.test.js, the new goal kind in test/sim/goals.test.js and test/smoke/medieval-europe.spec.js; screenshots in docs/shots/H6.

## Historical theatres H5: the Ancient Mediterranean

What you can try (on your laptop, no Developer mode needed):
- **New game, Rules tab, Historical theatre: "The Ancient Mediterranean, 600 BC".** Eight civs on the real Mediterranean from 600 BC to 30 BC (191 turns, 3 years a turn), Ancient and Classical eras only.
- **The roster:** Rome (Julius Caesar), Carthage (Hannibal Barca), Greece (Pericles), Macedon (Alexander the Great), Persia (Cyrus the Great), Egypt (Cleopatra), the Gauls (Vercingetorix) and the Scythians (Ateas). Each card shows the leader's portrait, the civ's trait, its three unique units and its three period goals.
- **Three unique units each, all with their own sprites:** Rome's Legionary, Triarii and Corvus quinquereme; Carthage's War elephant, Sacred Band and Numidian cavalry; Greece's Hoplite, Peltast and Athenian trireme; Macedon's Sarissa phalanx, Hypaspist and Companion cavalry; Persia's Immortal, Scythed chariot and Takabara; Egypt's Machimoi, Carian mercenary and Nile war galley; the Gauls' Gaesatae, Gallic horseman and Soldurii; the Scythians' horse archer, noble and axeman.
- **Eleven minor powers:** Syracuse, Massalia, the Etruscans, Sparta, Tyre, Rhodes, Judea, Armenia, Thrace, Numidia and the Celtiberians, each with its city, colour and bonus for its patron.
- **True starts:** each civ's settler stands where its people began (Latium, Carthage, Attica, Pella, Pasargadae, Memphis, Bibracte, the Pontic steppe), and the computer founds its capital there.
- **Checked against history:** every leader, unit and goal was checked against sources (docs/theatres/ancient-med-sources.md), and the draft changed where history disagreed: for example Egypt fights with the Saite army of 600 BC rather than New Kingdom chariots, and the Gauls' third unit is the Soldurii, since druids did not fight.
- **Map fixes:** the plain behind Carthage and the valley round Pasargadae are farmland, as they were.
- **Smarter computer players:** scouts explore instead of standing guard, a scout that dug in sets off again when there is new ground, and (in this theatre) sleeping settlers and builders look again each turn. Before this, Rome never grew past one city.
- **The simulator** reports which goals each civ meets and its average goal points.
- **Balance:** checked over eight 20-game batches of computer players. In the last, no civ won more than twice the average; Rome and Persia won 5 of 20, Carthage 4, Greece 3, the Gauls 2, the Scythians 1, Egypt and Macedon none (both won in earlier batches). Ties on goal points go to the larger empire's score, which is the main thing still swinging results (docs/AI_TUNING.md).
- Tests: test/sim/theatre-ancient-med.test.js, the new goal kinds in test/sim/goals.test.js, and test/smoke/ancient-med.spec.js; screenshots in docs/shots/H5.

## Historical theatres H4: period goals and the historical victory

What you can try (on your laptop, with Developer mode on in Settings):
- **Goals on the roster.** In New game, each civ's card in a test theatre lists its three period goals and their points (Rome in 218 BC: "Carthage no longer exists, or Carthago is Roman", "Hold most of Sicilia", "Win a war against Carthage").
- **Goals in the Victory panel (V).** Your goals with their points, the early bonus (for example "+1 if met before 200 BC"), and how far you are ("28% of 50%", "1 of 4", or "Judged at the end"). Below them, every rival's points and goals, opened by clicking a name.
- **Meeting a goal** scores its points once, with a message (and news when a rival meets one). Goals such as "most gold at the end" or "never lose Pella" are judged in the last turn.
- **The historical victory.** At the end year the civ with the most goal points wins (the usual score breaks a tie). The end screen ranks every civ by goal points first.
- **The computer chases its own goals.** It needs less of an edge to go to war with a civ that stands in the way of a goal, marches on the cities its goals name, prefers to settle in its goal regions, and builds more wonders, settlers, gold or soldiers (and keeps more traders) when its goals call for them.
- **The 12 condition types** from the plan are all in: hold a region, hold a city, a civ gone, a war won, trade routes, wonders, cities founded, a road link, gold at the end, battles won, plunder (cities taken) and never lost (cities or battles). Also: cities held, and "any of" or "all of" several conditions.
- **The simulator** now reports period goal points per seat when comparing AI versions in a theatre.
- Tests: test/sim/goals.test.js (every condition type, scoring once with the early bonus, end-only goals, the historical victory, counting from real commands, the AI's plan) and test/smoke/goals.spec.js; screenshots in docs/shots/H4.

## Historical theatres H3: minor powers

What you can try (on your laptop, with Developer mode on in Settings):
- **Minor powers on the map.** The 600 BC test theatre has five: Massalia (maritime), Syracuse (cultural), Tyre (mercantile), Judea (religious) and Numidia (militaristic). The 218 BC theatre has Massalia and Numidia. Each has one city, a small army that stays at home, and its own colour. They never found more cities and can never win.
- **Patronage.** Diplomacy (D) has a new Minor powers list showing each one's type and current patron. Choose one to see its bonus, everyone's influence with it, how much more you need, and buttons to give 10, 50, 100 or 200 gold. Gold buys influence (2 gold a point), so do trade routes into its cities (+3 a turn each) and killing its enemies' units (+8 each). Influence fades by 1 a turn.
- **The bonus.** Whoever has the most influence (at least 30) becomes the patron and gets the bonus: maritime gives +1 food in coastal cities, mercantile +4 gold in the capital, cultural +3 culture, religious +3 faith, and militaristic a soldier every 15 turns (Numidia sends horsemen).
- **Outbidding.** A rival takes a minor from its patron only by beating the patron's influence by 10. You'll get a message when you win a patronage, lose one to a rival, or let one fade.
- **War.** A minor joins its patron's wars and leaves them at the peace. Declaring war on a minor loses all your influence with it. Take its last city and it is gone for good, bonus and all.
- **The computer** gives gold to the minors worth most to it, tops up its patronages before they fade, sends trade routes to minors, thinks twice before attacking one, and goes to war with anyone who attacks a minor it is patron of (when strong enough).
- **Fix.** A historical alliance with no end date said "0 turns left"; it now just says "Alliance". Disabled main buttons now look disabled.
- Tests: test/sim/minors.test.js (placement, no settlers, gifts, routes and defence, outbidding, the bonus, joining wars, gift units, conquest, never winning, the AI courting and protecting) and test/smoke/minors.spec.js; screenshot in docs/shots/H3.

## Historical theatres H2: theatres in the engine

What you can try (on your laptop, with Developer mode on in Settings):
- **Historical theatre in New game.** On the Rules tab, pick "Test theatre: the Second Punic War, 218 BC" or "Test theatre: the Mediterranean, 600 BC". The conversion box greys out (a theatre replaces it), the Map tab shows the theatre's real map, dates, eras and start style instead of map type and size, and the Players tab shows the roster as portrait cards: click one to play that civ.
- **A date in the top bar.** "218 BC · Turn 1", moving on by the theatre's years a turn (2 in the Punic War, 3 in the Mediterranean).
- **The era window.** Only the theatre's eras exist: no knights, pikemen or muskets in either test theatre, and the Punic War starts with every Ancient tech already known.
- **True starts (600 BC).** Each civ's settler stands at its historical marker (Rome by the Tiber, Carthage in Africa, Greece in the Aegean, Egypt on the Nile, Persia in Persis, Gaul in the north).
- **A historical setup (218 BC).** Rome, Carthage, Macedon (played by Greece) and Egypt start with their cities as they stood (Roma, Capua and Syracusae; Carthago and Gades; Pella and Corinthus; Alexandria and Memphis), with sizes, buildings, borders and armies, Rome and Carthage already at war and Carthage allied with Greece.
- **The end year.** The game ends and is scored when the end year comes (146 BC, 600 BC to 30 BC).
- **Domination by region share** replaces conquest in theatres: hold most of the land of 60% of the map's named regions for 10 turns in a row.
- **Fix.** The real-world maps tweak and the test theatres were showing in New game for everyone; they are now developer-only, as intended.
- Tests: test/sim/theatre.test.js (one theatre per match, the era window, dates, true starts, the historical setup, the end year, domination, and the computer playing the Punic War to its end) and test/smoke/theatre.spec.js; screenshots in docs/shots/H2.

## Historical theatres H1: real-world maps and the map editor

What you can try (on your laptop, with Developer mode on in Settings):
- **A draft Mediterranean you'd recognise.** Open the developer page (dev.html) and choose "The Mediterranean (editor)" in the Map box: Iberia to Persis, the Alps and the Black Sea to the Sahara, 88x46 hexes at about 66 km a hex, made from Natural Earth's real coastlines, rivers, lakes, mountain ranges, deserts, plateaus, steppe and deltas. The Nile, Danube, Rhone, Po, Tigris and Euphrates run along hex edges; the Alps, Taurus, Zagros and Atlas are mountains; Gibraltar, Messina, the Dardanelles, the Bosporus and Kerch stay open to ships. 43 named regions (Italia, Hispania, Gallia, Hellas, Anatolia, Aegyptus, Mesopotamia and the rest) are drafted for you to correct.
- **The map editor**, beside the map: brushes for terrain, hills, features, resources and regions (1, 7 or 19 hexes), river edges (click the edge), region labels, start markers and historical city markers, the real coastline drawn over the hexes, region colours, undo (Ctrl+Z), Space to pan while painting. Your edits are kept in your browser until you export them.
- **Export your edits** as a file or a text code (ATLASMAP1:...), and send the code to Claude Code to commit; the generator applies your edits on top of every regeneration, so nothing is lost when the map is remade.
- **Play a test game here** opens a game on the edited map in a new tab, with your start markers used first.
- Tests: test/sim/earth-map.test.js (same input gives the same map, overrides survive regeneration, straits stay open, rivers on edges, regions follow landmasses, the editor's edits, start markers, a world map plays) and test/smoke/map-editor.spec.js; screenshots in docs/shots/H1.

## Killzone Extrasolar War K10: war news, operations and where your money goes

What you can try (Killzone: Extrasolar War):
- **War news.** At the start of each turn the summary (top right) leads with the news from the war: bases taken and lost on any world, worlds won, allied and enemy landings, battles in orbit, enemy fleets sighted near your worlds, sieges of your bases (and of the enemy's), orbital strikes, the war council's choice, partisans, sabotage, and how both sides' war support moved and why. Losses come first. Click a line to go to that world. The War room keeps the news of the last six turns.
- **Operations.** The War room and the star map's Forces list show the council's objective, which allied fleets are carrying troops and where to (and when they arrive), and how many jumps your nearest fleet is from the objective, so you can land alongside your allies. The objective and allied troops on their way are marked on the star map's world cards.
- **Where your money goes.** Click the credits figure in the top bar: what each base earns, what each kind of troop, ship and building costs, the free allowance, and the net, world by world (upkeep is paid on each world with its own allowance), with suggestions when money is short.
- **New game.** In the war, the Quick, Standard and Epic cards now only set the speed and keep all six factions (Quick used to drop two).
- **Fixes.** A close war at the time limit now goes to the side holding more bases (it counted worlds, unlike everything else in this war). The Forces list's links are plain buttons, not underlined.
- Tests: test/sim/k10-news.test.js and test/smoke/k10-war-news.spec.js; screenshots in docs/shots/K10.

## Killzone Extrasolar War K9: money for the war

What you can try (Killzone: Extrasolar War):
- **Home worlds start developed.** Helghan was a colony before the war, and Vekta is its mirror: every home base starts bigger, with a barracks and a War exchange, a worked mine and two worked farms beside it, and its petrusite or fuel extractors already running (Stahl Foundry also has its refinery). Starting income is about +8 credits a turn (it was about +3).
- **Ore seams and salvage fields.** New resources on every home world, both moons and the Kerberos Belt. A pioneer or engineer builds a **mine** on ore (+2 industry, +1 credits, no research needed) or a **salvage yard** on salvage (+3 credits). Each home base has a salvage field right beside it and an ore seam two hexes out.
- **Extractors pay.** An extractor on petrusite or fuel now earns +1 credits as well as its industry.
- **War exchange**, buildable from the start: +3 credits and +1 amenity, no upkeep.
- **Morale.** The war has no luxuries, so bases above 2 population were always unhappy; now a base needs 1 amenity for every 4 citizens (2 in other rulesets).
- The base focus that favours credits is now called Credits (and the others Rations, Industry, Research, Command and Propaganda).
- The Reference shows each unit's and building's upkeep, and the briefing says how to pay for the war.
- Computer engineers on a live front still dig trenches and bunkers before building mines.
- Balance: wars are decided sooner (7 of 10 before the time limit in the last check); the side balance swings between checks and needs more play. Tests: test/sim/k9-economy.test.js.

## Killzone Extrasolar War K8: a campaign you can follow

What you can try (Killzone: Extrasolar War):
- **New game ticks the war's four ways to win.** Before, switching the Conversion to Extrasolar War left them unticked (it kept the base game's victories, which the war switches off).
- **You start at home, with a briefing.** The game opens on the world with your capital (it used to open on Vekta whoever you were) and shows a briefing: your allies and enemies, your bases, your strengths and ambition, how your side wins, and four steps to get started. Click your faction's name in the top bar to see it again.
- **The star map names every base.** Each world's card lists its bases with the faction that holds each, in that faction's colour.
- **Forces.** A new button on the star map lists every fleet of yours (where it is or where it is bound, its ships, troops aboard), your bases and troops world by world, and every base in the war. Click a fleet to select it, or a world to go there.
- **New ships say where they went.** "Destroyer built at Pyrrhus: it joined your fleet over Helghan", and a new ship now joins your biggest fleet in that orbit instead of a stray one.
- **A tidier top bar.** One world picker (your worlds first, with your bases and troops on each) instead of a row of tabs, and the bar's parts no longer paint over each other on a zoomed or narrow window; the Star map button always shows.
- **Reference.** Every troop, ship, building, project and war work with its cost, strength, moves, what it needs and what it does. Open it from Help, or from the "?" beside anything in a base's build list. Your side only, or tick "Show both sides".
- **The Helghast Intelligence cell can now sabotage**, like the ISA's Shadow Marshals (its description promised it).
- Tests: test/sim/k8-campaign.test.js and test/smoke/k8-campaign.spec.js; screenshots in docs/shots/K8.

## Killzone Extrasolar War: war weariness and the push for the enemy home world

What you can try (Killzone: Extrasolar War):
- **War weariness.** At the end of each round, a side holding fewer bases than the enemy loses 3 war support for each base it is behind (up to 6 a round). Take a base and keep it, and the enemy's will drains away; lose one and yours does. The Victory panel's "Break their will" text explains it.
- **The computer goes for home worlds.** From turn 30, a side whose war support is at least the enemy's sends its fleets towards the enemy's home world (Vekta or Helghan), more keenly as the war goes on. Expect Helghast landings on Vekta and ISA landings on Helghan in the second half of the war.
- Over 100 games: 46% of wars are now decided before time (18% by breaking the enemy's will, 28% by holding bases), and a home world is invaded in 23% of games (it was 1%). The ISA side wins more often than before (65% of decided games, was 57%); details in docs/AI_TUNING.md.
- Tests: weariness on, off and capped, and the push before and after its turn (test/sim/war-weariness.test.js).

## Killzone Extrasolar War K4: every faction's special trait

What you can try (Killzone: Extrasolar War):
- **ISA Fleet: recon sweep.** On the star map pick a world, press Recon sweep, then click a hex: a 5 hex circle round it comes out of the fog until the end of next round. Once a turn.
- **ISA Fleet: Shadow Marshal sabotage.** Move a Shadow Marshal team next to an enemy trench, bunker, gun or other work and press Sabotage to wreck it, or next to an enemy base to knock 30 health off it.
- **Helghast Navy:** a fleet that starts its turn at Ardent Platform can make one more jump that turn, and each cruiser can bombard twice a turn.
- **Vektan Home Guard:** war works go up twice as fast on Vekta and Halcyon, and two militia rise near any Vektan base the Home Guard loses.
- **Stahl Arms:** allies who hold petrusite get a second button to pay for arms at half the credits.
- The computer sweeps the nearest enemy base it knows of and sabotages when a team is beside a target.
- Tests: each trait (test/sim/k4-traits.test.js) and the sweep in the browser (test/smoke/k4-traits.spec.js).

## Killzone Extrasolar War: every faction ships its own army, sieges bite, and bases win the war

What you can try (Killzone: Extrasolar War):
- **Every faction can invade.** Strategic Command, the Home Guard, the Helghast Army and Stahl now start with a transport and a dropship at home (before, only the ISA Fleet and the Helghast Navy had ships). The computer uses them too.
- **Sieges bite.** A base with enemy troops beside it on two or more sides loses 15 health at the start of its owner's turn and cannot heal until the siege is broken. That goes for your bases as well, so keep enemies off their doorstep.
- **Hold the system now means bases:** hold 7 of the 10 bases for 10 turns in a row (it was 6 of the 8 worlds). The Victory panel shows how many you hold.
- Over 100 games the two sides are the closest they have been (41% / 59%), but wars still run to the time limit (docs/AI_TUNING.md). Bigger transports were tried and made no difference.
- Fix: allied computer factions no longer embark your troops onto their transports; they carry only their own and other computer allies' troops.
- Tests: the siege and the bases victory.

## Killzone Extrasolar War: the computer takes bases

What you can notice (Killzone: Extrasolar War):
- **Holding a world's orbit shows you the whole world.** While your side holds the orbit and one of your own fleets is there, the fog lifts on that world (orbital reconnaissance), so you can plan a landing; the computer uses it the same way.
- **Computer invasions land beside the base they mean to take**, every group the same turn, then besiege it with the cruiser bombarding overhead. Bases are worn down to nothing and fall: the ISA Fleet now takes Black Dock on Ardent in many games, though late in the war.
- Over 100 games: no refused orders, about 24 landings a game, bases attacked about five times as often and bombarded far more; the side balance is 61% / 37% (2 stalemates). Every war still ends on time; the next steps are design choices (docs/AI_TUNING.md).

- Fixes found on the way: the computer's picture of a world now includes the fleets it can see and knows it is one world of several, so it can check a landing before ordering it (it had been ordering landings the rules refused).
- Tests: orbital reconnaissance on and off.

## Killzone Extrasolar War K7: art for the war works

What you can see (Killzone: Extrasolar War): every work engineers dig now has proper pixel art on the map, lit from the top left like the rest of it, each with a soft shadow: a zigzag trench line with duckboards, sandbags and spoil; crossed pickets with coils of wire; a sandbagged machine gun nest with its gunner; a concrete bunker with a firing slit; a gun in a horseshoe of sandbags with shells stacked; a twin-barrelled anti-air turret on its pad; the Helghast arc tower with its glowing crown; half-buried mines and a warning sign; an octagonal landing pad with its H, lights and chevrons; crates and fuel drums at a supply depot; a sandbagged command hut with a radio mast and flag; a field hospital tent with its red cross; and a lattice comms mast with a dish.

- `src/render/art/worksArt.js` (original art in code), used by the map's improvement drawing; the K3 placeholders are gone. Screenshot in `docs/shots/K7/04-works.png`; `test/smoke/k7-works.spec.js` draws all thirteen on Halcyon.

## Killzone Extrasolar War K7: unit and ship sprites, and Helghan's storms

What you can see (Killzone: Extrasolar War):
- **Every unit has its own figure.** Assault and arc troopers in assault armour, gunners, the Heavy and rocket teams as heavies, recon teams and snipers in recon kit, engineers with tool packs, jetpack troopers with jets, Shadow Marshals and intelligence cells as infiltrators, militia and conscripts as riflemen, the ISA in blue-grey and the Helghast in black and orange, each tinted in its faction's colour.
- **Five new vehicles** in the style of the Killzone tanks: a six-wheeled APC, a two-legged walker that strides, Stahl's battle suit with its arm cannon, a tracked field gun with a long raised barrel, and arc artillery that throws a crackling arc when it fires; each with its own wreck. The tank platoon keeps the Killzone tank.
- **Ships.** Fleets on the star map are shown by their most important ship (flagships, cruisers, transports, dropships and escorts each have a shape; the ISA's sleek with blue engines, the Helghast's hammerheads with orange ones), facing the way they travel; the fleet panel shows a picture of each ship.
- **Storms on Helghan.** On a storm turn Helghan's map darkens to ash-red and ash blows across it (still, with reduced motion or ambient effects off).

- Tools: `node tools/gen/lpc-units.mjs --only killzone-war` draws the war's sheets (rules/killzone-war/art/units.recipes.json; new vehicles in tools/gen/unit-art/vehicles.js); contact sheet in docs/shots/K7/units-killzone-war.png. `npm run shots` refreshed with them (docs/shots/K7), plus a storm shot.
- Tests: the worlds test now plays to a storm and checks Helghan shows it (and Vekta does not).

## Killzone Extrasolar War K7: screens and each world's look

What you can try (Killzone: Extrasolar War):
- **The landing planner.** Choose Land, Strike or Supply drop on the star map: the world's map now washes in green every hex the order can take and shades red every hex under enemy anti-air. Esc cancels.
- **The War room** (a button at the top of the star map): both sides' war support over the war as a chart, your side's glory table, and the war council: the objective and who proposed it, the extra glory on offer there, when the council next meets, and what each ally will propose and why.
- **Every world looks like itself.** Helghan is rust and ash, Halcyon and Morrow grey moons, the stations steel decks, the Kerberos Belt brown rock; Vekta keeps its greens. Each world's look is data (worlds.json art: a tint and how strongly land and water take it).
- **Fewer wrong hints.** The advice line no longer suggests choosing a pantheon in this war, where there is no religion.
- `npm run shots` now plays the war to turn 60 and adds the star map, the War room and every world (docs/shots/K7).

- Not done: new pixel sprites for every unit, ship and work (units still use the Killzone troopers and tanks by side, works use the K3 art), and storm effects on Helghan's map. They are art jobs of their own.
- Tests: `test/smoke/k7-screens.spec.js` (the landing planner and the War room), `test/smoke/k7-worlds.spec.js` (each world shown).

## Killzone Extrasolar War K6: battles over fortifications, landings under fire, stations

What you can try (Killzone: Extrasolar War; to fight battles yourself, set Battles to "Ask" in New game's Advanced tab):
- **Platoon battles over war works.** Attack a hex the enemy has dug into: its defenders start dug in (trench lines, wire and bunkers), machine-gun nests, bunkers, arc towers and minefields give them extra order points, and an artillery battery beside the hex brings artillery support for whichever side built it. A friendly command post beside the hex gives you an extra order point. The battle screen says what is dug in on the hex and what stands beside it.
- **Station battles** (Bastion, Ardent, Midway) are fought on the built-up map, its walls standing in for corridors.
- **Landing battles.** A fleet with a dropship can now land on a hex held by enemy troops (not a base): the army group comes down in waves, one unit at a time, each fighting the defender; anti-air batteries just beyond the range where they forbid landings fire on every wave first. Win, and the rest of the group lands on the hex; lose, and the survivors stay aboard with their wounds. A message reports each one, and both sides' war support and glory count every wave as a battle. The computer storms a weakly held hex when it has nowhere open to land.
- Vehicles in an attack bring the tank into the platoon battle; Stahl and the Helghast Navy now fight from the Helghast side of the platoon battle (they were on the ISA's).

- Engine: the battle description carries each hex's war work and the world's kind; `landArmy` fights a landing battle when the hex is held (tuning space.landingBattles, landingFlak, landingFlakReach, landingPenalty; off outside this war). Adapter: works, station maps and tanks are all data in tuning battle.killzone (works, worldMaps, vehicleTank), empty for Killzone: The Front, which plays as before.
- Not done: true waves inside the platoon battle and corridor maps with breaching points and a reactor need changes to the battle sim itself, which lives in the Killzone repo (not attached to this session); and platoon battles still do not follow strength as auto-resolve does (see docs/DECISIONS.md).
- Tests: `test/sim/landing.test.js` (won and failed landings, the switch, flak), K6 cases in `test/battles/killzone.test.js`, and `test/smoke/k6-battle.spec.js` (a platoon battle over a trench line). Screenshot in `docs/shots/K6/`.

## Killzone Extrasolar War K5: the computer besieges bases

What you can notice (Killzone: Extrasolar War): computer fleets now ferry troops in waves instead of guarding one landing for thirty turns; allied troops land together and gather on an enemy base before assaulting it; a cruiser over a besieged base strikes the defenders around it and then the base itself (a strike on a base's hex now damages the base, and you can do this too); computer fleets no longer try to land vehicles on stations or keep landing on a hex an unseen enemy holds.

- Result over 100 games: about 43 ground battles a game (was 4), 26 landings, side balance 41% / 59% (closest yet), 0 refused orders. Bases still do not fall: defenders refill faster than an invasion wears them down, so every war still ends on time. The options to change that are design choices, listed in `docs/AI_TUNING.md`.
- Tests: orbital strikes on a base, and the siege terms as data.

## Killzone Extrasolar War K5: 100-game balance runs

Eleven batches of 100 computer-only games each, recorded in `docs/AI_TUNING.md`.

What you can notice (Killzone: Extrasolar War): you now see what your allies' units and bases see; the computer's fleets carry real army groups, including your allies' troops, instead of single squads, rebuild a lost fleet, and keep a cruiser over a landing; troops cut off on another world head back to supply; holding a world's key site supplies the ground around it, so a captured station keeps its garrison; being cut off is gentler (5 health a turn, surrender after 5 turns, drops cover 3 hexes); landing bays need no research; computer factions keep bigger armies; glory comes more from battles and landings than from sitting on ground; and when the campaign's time runs out a side needs a lead of 5 war support to win outright, otherwise the side holding more worlds wins.

- Result: ground battles went from about 1 in 16 games to about 4 a game, refused orders stayed at 0 and game length stays on target, but the computer still never takes a defended base, so every game is decided on time and the side balance swings with small changes (85% for the ISA in the final batch, with 22 stalemates). Taking bases is the next piece of AI work.
- A trace fix in passing: fleets no longer try to embark troops while the enemy contests the orbit.

## Killzone Extrasolar War K5: the computer plays the war, and you can delegate a theatre

The computer now fights across the whole star system, and you can hand any world to your generals.

What you can try (Killzone: Extrasolar War): open the star map and pick a world. Its panel has a new Theatre command row: I command, Hold the line, Advance, All-out assault. Choose a stance and, at the end of each of your turns, your generals play your units on that world first (Hold the line digs in and only attacks on very good odds; Advance pushes on fair odds within supply; All-out assault attacks on any reasonable chance). The world's card on the star map says "delegated", its units stop asking you for orders, and after your turn a message reports what happened there (orders given, battles won and lost, enemy units destroyed, our losses, works built, and the main reason behind its orders); the same report stays on that world's star map panel. Choose I command to take it back at any time. Battles in a delegated theatre are always auto-resolved.

The computer factions now: send their fleets to the world worth most to them (enemy and contested worlds first, then neutral ones, their ambition's world and the war council's choice, nearer is better, strong enemy fleets put them off, and a threat to home brings the fleet back); embark their own and allies' troops, with an engineer, from beside their bases; land on any world on the way their side does not hold; keep a cruiser over a beachhead dropping supplies for up to six turns while engineers build a landing bay; send empty transports back for more troops; slowly grow bolder when a stronger fleet blocks the way; blockade enemy worlds; ask their bases for troops, warships and transports when they need them. On the ground, engineers fortify the front, troops will not march off supply unless already cut off, outnumbered units fall back to their own works, and troops march on each world's key sites to capture it.

- Rules fixes: a cruiser's supply drop now lasts the full round (another faction's drop was clearing it early, so a supplied beachhead could still surrender); propaganda becomes at most 1 point of war support a round per side, at 40 each (was 3 at 25), so support no longer sits at 100; held ambitions pay every few rounds (Home Guard and the Army every 5, Stahl's petrusite every 4 and Kerberos every 5) and glory for deeds is bigger; Headquarters make 2 propaganda (was 4); destroyers need no research and cost 90; the game's length follows the speed: 80 turns at Quick, 120 at Standard, 200 at Epic; a dead heat at the time limit goes to the first seat's side (a coin toss).
- `tools/sim.mjs --war` plays the six-faction war and reports the section 7.1 targets. Results and what is still off are in `docs/AI_TUNING.md`: game length and home world invasions are on target; the side balance, the spread of victory types and glory are not yet.
- Tests: `test/ai/k5.test.js` (six computer factions for 40 rounds with no refused orders, fleets embark, sail, land and blockade, engineers dig in, the game replays exactly, delegation set and taken back, a delegated theatre played as you on that world only with a report, stances as data, the report's counts, supply drops lasting the round, the dead heat) and `test/smoke/delegation.spec.js` (the browser flow). Screenshots in `docs/shots/K5/`.

## Killzone Extrasolar War K4b: war support, glory, victory and scenarios

The war can now be won, and the allies on each side compete for the credit.

What you can try (Killzone: Extrasolar War): the star map's header shows both sides' war support (out of 100, starting at 60) and your glory and rank on your side. War support rises and falls with the war: a world taken or lost (5), the enemy landing on your home world (10), a faction's capital falling (15), every battle (1), a blockade of your home world (1 a round), and propaganda (every 25 becomes a point, up to 3 a round for the side). Above 70 your bases make 10% more industry; below 30 units cost 20% more and bases grow slower. Glory comes from battles, bases and worlds taken and each faction's ambition (Strategic Command: battles; Home Guard: holding Vekta; Fleet: taking Ardent and holding Helghan's orbit; Army: holding Pyrrhus and taking worlds; Stahl: petrusite and Kerberos; Navy: landing on Vekta and taking capitals). Every 10 turns each side's war council picks a world to fight for (back one with "Propose to the council" on the star map); deeds there earn a fifth more glory. Stahl's allies can buy vehicles and arc weapons from Stahl Arms for credits on the star map, at prices that rise with each sale. A side wins by holding every enemy capital, breaking the enemy's war support, holding 6 of the 8 worlds for 10 turns, or having more war support when the campaign's time runs out; the faction with most glory on the winning side takes the victory. New game offers three scenarios: Balanced war, The invasion of Vekta (the Helghast hold Halcyon and have landed on Vekta) and The road to Helghan (the ISA hold Midway and Morrow).

- `src/sim/sides.js` (war support, glory, the council, arms deals) and `src/sim/victories/sides.js`; every number in tuning.warSupport, ambitions and arms on the factions, home worlds on the worlds.
- Not yet: the computer does not push across worlds, so war support barely moves in computer-only games until K5; separate peace (an optional rule) and the petrusite warhead (an open question in the plan) are left out.
- Tests: every source of war support, its effects, propaganda and blockades, the council and its bonus, arms deals, all four victories with glory choosing the winner, and the scenarios. Screenshots in `docs/shots/K4/`.

## Killzone Extrasolar War K4a: six factions and the war's own content

Killzone: Extrasolar War is now its own war, not the ancient world in Killzone colours.

What you can try: in New game choose Killzone: Extrasolar War. There are six splinter factions, three a side: ISA Strategic Command, the Vektan Home Guard and the ISA Fleet and Shadow Marshals; Helghast Army High Command, Stahl Arms and the Helghast Navy. Play any of them with up to five computer allies and rivals; each starts with its capital on its home world and a second base on a moon or station (the fleets belong to the two fleet factions). Bases build the war's units (rifle squads and assault troopers, support and heavy gunners, rocket teams and Stahl's arc troopers, recon and sniper teams, engineers, Home Guard militia and Army conscripts, APCs and walkers, tanks and Stahl battle suits, field and arc artillery, jetpack troopers for the Navy, Shadow Marshals and intelligence cells) and its buildings (barracks, vehicle depot, armoury, factory, petrusite refinery, fuel depot, power plant, comms centre, propaganda office, field academy, med centre, logistics hub, shipyard, dropship pad, orbital defence gun, bunker complex), with each base's headquarters. Research is 25 techs in three eras (Opening campaign, Escalation, Total war); doctrines replace civics, with war footings (martial law, corporate charter, fleet command, home defence) and their cards. Strategic projects: the arc cannon array and the orbital defence grid fire on enemy ships over your home world, the New Sun-class cruiser and the Stahl dreadnought launch each side's flagship, and total mobilisation halves the cost of militia. Petrusite (Helghan, Kerberos) and fuel (Vekta, Halcyon) are worked by extractors and feed tanks, battle suits, arc weapons and cruisers. The yields read rations, industry, credits, research, command and propaganda, and religion is gone.

- Engine (generic, driven by data): units and buildings for one side only, buildings for some kinds of world (shipyards), units given only by a project, buildings that extend supply or fire on ships in orbit, projects whose effects take hold, preset bases, units and fleets for a named faction, resources on preset maps, and landing at an ally's base.
- Content generated by `tools/gen/killzone-war.py` and `tools/gen/killzone_war_k4.py`; every unit reuses its side's Killzone sprite until K7.
- Not yet (K4b): war support, glory, the war council, arms deals, victory and the three scenarios; the faction traits that need new rules (fleets moving further from Ardent, partisans, raids) and the petrusite warhead.
- Tests: six factions with a capital each on their home world, nothing of the ancient world left, each side's own kit, flagships, orbital guns, logistics hubs, resources, and six computer factions playing 40 turns with no refused orders. Screenshots in `docs/shots/K4/`.

## Killzone Extrasolar War K3: supply, war infrastructure and theatre rules

Fronts now behave like front lines: armies need supply, engineers dig in, and each world fights differently.

What you can try (Killzone: Extrasolar War): land an army deep in enemy ground and watch it go "Cut off from supply" (it loses health each turn, cannot heal, fights at -5 and surrenders after three turns cut off); keep it supplied with a cruiser's supply drop, or build a landing bay or supply depot. Builders (engineers) can now build thirteen kinds of work wherever your side holds the ground, most over two to four turns: trench lines (+4 defence and they stop any enemy that comes beside them), sandbags and wire (whoever walks in stops), machine gun nests (a free shot at the first enemy to stop beside them each turn), bunkers (+8 defence, half damage from strikes), artillery batteries (fire on their own each turn while one of your units mans them), anti-air batteries (no enemy drops or strikes within 2), arc towers (Helghast only: hit every enemy beside them), hidden minefields (comms relays reveal the enemy's), landing bays (land from orbit without dropships, embark from them), supply depots and forward command posts, and field hospitals. Helghan has storms one turn in four (shorter sight, no orbital strikes, drops or dropship landings) and toxic ash that hurts the ISA; Halcyon and Morrow have low gravity (jump troops get a move more, once they exist in K4); stations have no room for vehicles and are won by holding the reactor. A world changes hands when one side holds every key site with no enemy army or base left, and the star map shows it.

- `src/sim/war.js` holds every rule; the works and theatre rules are data in `rules/killzone-war` (generated by `tools/gen/killzone-war.py`).
- The unit panel says when an engineer is mid-job or a unit is cut off; cut-off units are listed in the notifications; the star map shows storms.
- Placeholder pixel art for every work (K7 draws the real art).
- Tests: every supply rule, every kind of work, storms, toxic ground, low gravity, stations and capturing a world. The scripted invasion of Morrow now has to keep its beachhead supplied. The base, Witcher and Killzone turn-120 games still replay exactly. Screenshots in `docs/shots/K3/`.

## Killzone Extrasolar War K2: the star map, fleets and landings

A new conversion, Killzone: Extrasolar War, takes the Killzone war across eight worlds linked by space lanes. Killzone: The Front is unchanged.

What you can try: in New game, choose "Killzone: Extrasolar War" and play the ISA or the Helghast. Press M (or the ringed planet in the top bar) for the star map: Vekta and Helghan at either end, a moon and a station each, and Midway Relay and the Kerberos Belt neutral in between. Click a world for its card and fleets, click your fleet for its orders. Move it along a lane (one a turn; Vekta to Helghan is a three-turn jump for cruisers only, and the enemy sees it coming); where enemy warships wait, you see the odds first and the battle is fought out at once. Embark up to four units standing at or beside your bases, fly them somewhere you hold the orbit, and land them at one of your bases or, with dropships, on open ground (the map switches to that world: click the hex). Cruisers can strike an enemy hex from orbit or drop supplies (each once a turn), and a fleet can blockade a world to cut its credits. Bases on home worlds and stations build ships, which join the fleet in orbit.

- Placeholder maps for all eight worlds (real ones come in K4), drawn by `tools/gen/killzone-war.py`.
- The world switcher lists only worlds where you have bases or troops once a game has more than three.
- Fixed: the fog of war drew a darker band along the seams between map chunks (from G9).
- Not yet: the computer does not use fleets (K5); supply, landing bays and anti-air batteries come with K3; capturing a whole world and victory with K3 and K4.
- Tests: every star map order and refusal, odds that never touch the game, the long jump, blockade costs, ship building, a scripted 60-turn invasion of Morrow that replays exactly from its log, 40 computer turns across six worlds with no refused orders, and a browser test (embark, move, land by clicking a hex). Screenshots in `docs/shots/K2/`.

## Killzone Extrasolar War K1b: the world switcher and a two-world Killzone game

You can now play a Killzone war on two worlds at once and move between them.

What you can try: open Settings and tick Developer mode. In New game, choose Killzone, then tick "Test: Killzone on two worlds" under the rules and start. The top bar shows Vekta and Helghan; click one, or press W (Shift+W goes back), to change world. The map, the minimap, the panels and the notifications all switch, and your orders go to the world on screen. Helghan is a stand-in for now (the Corinth front mirrored, in ash and dust). The computer plays both worlds every turn.

- The top bar's yields are your whole empire's, across every world.
- When the world on screen has nothing left to do but another does, Next says "Go to Helghan" (or Vekta) and the notifications list it first, so a turn never ends with a world waiting. Auto end turn waits for every world too.
- City names never repeat across worlds, and a faction has one capital: its first city on any world.
- Your saves keep which world each order was for, so a two-world game saves, loads and replays exactly.
- Screenshots in `docs/shots/K1b/`.
- Tests: a browser test of the switcher (map and minimap change, nothing in the game changes, an order on Helghan lands there, the notifications point at the waiting world, the computer moves on both worlds), and a Node test that a two-world game packs, unpacks and replays exactly with unique city names and one capital each.

## Killzone Extrasolar War K1a: several worlds in one game (engine only)

The engine can now hold several worlds in one game, each with its own map, borders, fog of war, units, cities, front line and raider camps. Nothing changes on screen yet: this is the foundation the star map (K2) is built on, and the world switcher and two-world Killzone game come next, in K1b.

What you can try: nothing new to see. Your base game, Witcher and Killzone games should look and play exactly as before; if anything feels different, that is a bug to report.

- `docs/KILLZONE.md`: the Extrasolar War design, exported from the plan with the review's changes.
- `src/sim/worlds.js`: one world is active and its data sits where it always has, so every existing rule works on it unchanged; the others are parked under `state.worlds`. Each round, every world's cities, units, raiders, sight and front take their turn; knocking factions out and victory look at every world. A command can name the world it is for, and a view can show any world.
- `worlds` content type: a ruleset switches the system on by listing worlds, each with a fixed map (a front-line preset) or a generated one.
- Two hidden test rulesets: the base game on two generated worlds (Alpha and Beta), and Killzone fought on two Corinth fronts (Vekta and Helghan).
- Tests: worlds never leak units, cities, borders or sight into each other, 40 AI turns on two worlds with no refused orders, reproducible games, factions with cities on another world are not knocked out. A new safety-net test replays the base, Witcher and Killzone turn-120 games command by command (7,298 commands) and checks every state is exactly what it was before worlds existed.

## Graphics overhaul G9: polish after review

The map reads more cleanly at every zoom, and Killzone has its own research.

What you can try: zoom right out and the map centres on your empire and stops where your explored land fills the screen (you can always reach the strategic view, even on turn one); each unit's banner there shows its own class (a sword, a bow, a spear, a horse, a pick and so on). At 100% the units have lost their pennants, and the fortified, asleep and healing badges appear only on the selected unit or the hex under the mouse. A town with two or more units in it is drawn over them, so its buildings and name stay readable. The selection panel is about 190px tall: portrait, name and health, all the stats and the status on one row, and the actions in a two-row grid with their keys; when the camera jumps to a unit, it nudges itself so no city name sits under the panel. Fog of war now dithers into the visible land and sea instead of showing hex outlines. In Killzone, the tech and civic trees have names from the setting (Hydroponics, Marksman Optics, Arc Weaponry, Martial Law, Ministry of War and so on).

- `src/render/camera.js` (the new world clamp), `src/render/canvas.js` (explored bounds, centring on your empire, the plate guard, crowded towns), `src/render/layers/units.js` (banners, badges, no pennant), `src/render/layers/terrain.js` (the fog of war in chunks), `src/ui/hud/unitCard.js` and `css/base.css` (the compact panel), `rules/killzone/techs.json`, `rules/killzone/civics.json` and its text.
- `docs/shots/G9/` holds the after set; `docs/shots/G8/` was captured again from the current build; both have a page that shows every screenshot on GitHub.
- Tests: the camera clamp (fills the view, at most two hexes of parchment, keeps to the explored part, never locks a small one in close), the Killzone trees (same shape, no base name anywhere), and a browser test on the turn-120 game that the panel stays under 215px and never covers a city name after a jump. Three older browser tests were updated for the clamp (the map viewer's furthest zoom, the parchment check and edge scrolling).

## Mouse controls and declaring war (from Matthew's playtest)

Selecting, moving and diplomacy now work the way a laptop strategy game should.

What you can try: left-click one of your units to select it and left-click empty ground (or press Escape) to let go of it. Right-click where it should go, or right-click an enemy you are at war with to attack. Left-click a rival's unit with your soldier selected and its card (with Declare war, if you are at peace) stays in the panel while you move the mouse to it. Right-click any rival's unit or city for a menu: Talk to them (opens Diplomacy on them), Propose a deal, Declare war, Attack or Move here. The browser's own right-click menu no longer appears over the game. Diplomacy is also always one key away (D) or the scroll icon in the top bar, with deals, denouncing, war and peace for everyone you have met; on wide screens the top-bar buttons now show their names. Settings has "Select the next unit after giving orders" (on by default); turn it off to stay in control of what is selected.

- Fixed: the Declare war button disappeared as soon as the mouse moved towards it, because pointing at any other hex cleared it. A click now pins it.
- Touch is unchanged: tap to see a route or odds, tap again to go or attack.
- Tests: a browser test of letting go with a left click, declaring war from the panel after moving the mouse, and the right-click menu's Talk and Declare war; the movement and combat tests now right-click.

## Graphics overhaul G8: the full-screen screens

The city screen, the trees, Empire, Victory, the journal, Diplomacy and the battle screens match the new look, and the odds and amenities read in plain English.

What you can try: open the tech tree (R): eras are bands, lines join each tech to what it needs, the path to your current research glows gold, a badge marks techs with a boost, and you can drag it around, search for a tech by name, or see the whole tree at once. Open a city: it is a parchment panel beside the live map with previous and next city (the arrows or [ and ]), the city at a glance, and three tabs: Production (with gold and faith prices and a queue you can reorder or trim), Buildings (what is built and what you could build, with what each gives) and Citizens (focus, specialists, borders). Empire has illustrated policy cards and a Cities tab: every city in a table you can sort by any column, and a click on a name opens it. Victory charts every faction's score turn by turn. The AI journal filters by faction, recent turns and planner, with each rival's current strategy pinned at the top. Diplomacy shows an opinion meter. When you attack with "Ask each time", the card shows both sides face to face with their portraits and modifiers, and the battlefield is drawn with the units' own sprites on softer ground. The odds now say "You will probably win" (and so on) before the numbers, and a new city's amenities read "none needed yet" instead of "1 of 0 needed".

- `src/ui/trees.js`, `src/ui/screens/cityDrawer.js`, `src/ui/cityTable.js`, `src/ui/empire.js`, `src/ui/victoryPanel.js`, `src/ui/journal.js`, `src/ui/diplomacy.js`, `src/ui/screens/dialogs.js`, `src/battles/tactical/render/draw.js`.
- New city commands to move and remove queue items.
- `docs/shots/README.md` lists what changed in each phase from G1 to G8.
- Not done yet (recorded in docs/DECISIONS.md): Diplomacy's relationship timeline and a click-across deal table.
- Tests: a browser test of the trees (lines, search, zoom out), the city screen (tabs, the queue arrows, the next-city key), Empire's Cities table, the Victory chart, the journal filter and the opinion meter; a unit test of the queue commands.

## Graphics overhaul G7: title, setup, load, menu, settings and help

The menus now fit a laptop screen and get you into a game in two clicks.

What you can try: open the game and watch a generated world drift behind the title. Continue shows your latest save's leader, faction, turn and a little map; Quick start plays your last setup on a brand new world. New game is now one screen with tabs (Rules, Map, Players, Victory, Advanced) and a card on the right showing your faction's leader, trait and unique unit and building, with Start always in view; the rivals and teams fold away unless you open them, and the faction cards show each leader's portrait. Load shows cards with portraits and map thumbnails, your saves above the autosaves. In a game, the menu offers Resume, Save game (with Share as code inside), Load, Settings, Help and Exit to title. Settings now has everything: interface size and tooltips, ask before ending a turn with units waiting (Shift+Enter ends a turn early), end the turn by itself when nothing needs you, grid and yield icons on from the start, moving the map at the screen edge, zoom speed, water and cloud animation, unit and rival animation speeds, the combat camera, volumes, colour-blind safe faction colours, motion, and how often to autosave and how many to keep. Help (on the title, in the menu or with ?) explains how to play, every key and the game's terms.

- `src/ui/titleWorld.js`, `src/ui/thumb.js`, `src/ui/helpContent.js`; `src/ui/setup.js` laid out as tabs and a summary card; `src/ui/gameMenu.js` rebuilt; Settings in `index.html` and `src/ui/app.js`.
- Settings that now do something new: edge scrolling, zoom speed, confirm before ending a turn, auto end turn, the colour-blind palette, water and cloud animation, the grid and yield icons, autosave frequency and count.
- Fixed: a map view hidden behind another screen no longer loses its place.
- Tests: setup and settings fit 1366x768 without scrolling, Help, Quick start, the Continue card, and a browser check that the grid, colour-blind palette, edge scrolling, Shift+Enter with its question, and auto end turn all work; a unit test for the number of autosaves kept.

## Graphics overhaul G6: movement, combat and sound

Actions now feel physical: units walk, attacks land, numbers fly, turns have a rhythm, and you hear it all.

What you can try: attack something. Melee units lean into the enemy, there is a flash where the blow lands and the damage floats up over both sides; archers, slingers and siege engines send an arrow or a stone on an arc. A unit that falls leaves a puff of dust. Found a city and a banner rises over it with a fanfare; a captured city gets a banner in its new owner's colour. When you end the turn, the rivals' moves you can see play one after another, then "Turn N" sweeps across the map and the camera goes to your first job. When you finish a tech or civic its ring glows and a chime plays. The notifications panel now has "Last round": what happened to you while the rivals moved, and clicking an item moves the map there. Settings has three new choices: unit animation speed (normal, fast, instant), rivals' moves (in full, quickly, or not at all) and whether the map moves to battles against you; "Reduce motion" turns the movement off but keeps the numbers and banners. A short recording of an attack is in `docs/shots/G6/attack.webm`.

- `src/render/layers/effects.js`: flashes, floating numbers, projectiles, dust and city banners, presentation only.
- `src/render/layers/units.js`: walks that wait their turn and melee lunges.
- `src/ui/hud/playback.js`: turns events into effects and sounds, queues rivals' moves, the turn ribbon, the ring glow and the turn summary.
- Sounds (G1's synthesised set) on attacks, arrows, founding a city, finishing a build or a tech, and ending the turn.
- Battle events now say which hex the attack came from.
- Tests: the same three turns with every animation on and with them all off end in exactly the same game; an attack really plays its effects.

## Faster first load

The title screen now opens without downloading the game screen and map renderer; they load quietly in the background while you read the title, or when you start a game. The first page load drops from about 936 KB to 651 KB (the budget is 1,000 KB), which leaves room for the rest of the overhaul. This was planned for G8 (docs/OVERHAUL.md section 7) and is done now because G6 adds more code.

## Graphics overhaul G5: cities, resources and improvements

Cities now visibly grow and look like their culture, resources are icons you can tell apart, and the name plates say what each of your cities is building.

What you can try: found a city and watch it grow: a village of two houses (population 1 to 3), a town (4 to 6), a city with a temple or tower (7 to 10) and a great city (11 and over). Build walls and a stone ring with towers appears round it. In the base game cities start as mudbrick and stone with flat roofs and temples, and switch to stone and red tiles once their owner reaches the medieval era; Witcher cities are timber-framed with thatch and slate, Killzone ones are concrete bunkers with comms pylons and floodlights. Each flies its faction's banner, and smoke rises from your chimneys while a city is building (unless motion is reduced). The name plate shows population, a star for a capital, the name, the icon of what it is building and the turns left, and a health bar when the city is damaged. Units in a city stand to its sides so you can see the town. Resources are now round tokens with their icon (wheat, cattle, fish, stone, wine, silk, incense, horses, iron, deer) in the corner of their hex.

- `src/render/art/cityArt.js`: cities drawn in code at pixel-art size, four tiers, four styles, walls, banner, lit from the top left; each look cached. Styles come from each skin's `cityArt`.
- `src/render/layers/cities.js`: the town under the units, the plate on top; smoke on the cosmetic clock; strategic view keeps the dot and slim plate.
- `src/render/layers/overlays.js`: resource tokens at screen resolution (the old gems are gone from the terrain chunks).
- Tests: tiers and styles in Node; a browser test that your city's plate carries its build and turns and that walls reach the map.

## Graphics overhaul G4: a sprite for every unit

Every unit in the base game, the Witcher and Killzone now has its own sprite in its faction's colours, and every leader has a portrait.

What you can try: start any game and look at the map. Settlers carry packs, builders wear overalls and carry a hoe, warriors have spears, archers bows and quivers, legionaries Roman armour and helmets, knights ride armoured horses, chariots and catapults roll on turning wheels, and ships have oars or sails in your colours. In the Witcher, Temerian, Redanian and Nilfgaardian soldiers wear their kingdom's colours, the witcher has his long sword and white hair, and drowners, nekkers, ghouls and wyverns are proper monsters. In Killzone every unit is an ISA or Helghast trooper (riflemen, heavies, snipers, jump troops, engineers) or a tank. Each unit has a small pennant in its faction's colour with its class icon, a shield badge when fortified, a sleep badge when asleep, a number when several share a hex, and its health bar only when hurt. Select a unit for its portrait in the selection panel; open Diplomacy for each leader's portrait. All 101 unit sheets are on one contact sheet in `docs/shots/G4/contact-sheet.png`.

- `tools/gen/lpc-units.mjs`: fetches the Universal LPC Spritesheet Character Generator at a pinned commit into a git-ignored cache (only the folders it needs), reads `rules/<mod>/art/units.recipes.json`, composites each unit's layers in headless Chromium into the classic LPC layout, draws the "tint" layers in a mask colour, and writes `assets/sprites/<skin>/<unit>.png` with a descriptor carrying full per-layer credits. It fails if a layer has no author or licence, and points each skin's art at the sheets.
- Code-drawn units in the same style (`tools/gen/unit-art/compose.js`): horses carrying an LPC rider, chariots, siege engines, ships and the Witcher's monsters. Killzone's troopers and tanks come from Matthew's own Killzone code, copied unchanged.
- In the game: faction colour by recolouring the mask per frame (`src/render/art/spriteSheet.js`), a faction's own sheet first (Killzone), pennants, status badges and stack counts on the map, portraits in the selection panel and Diplomacy. `tools/check-data.mjs` fails on any sprite layer without an author or licence and lists every sheet in CREDITS.md.
- Tests: every unit and leader in every ruleset has credited art and no two units share a picture; a browser test that sprites take each faction's colour and that unit and leader portraits show.

## Graphics overhaul G3: terrain, borders and the strategic view

The map has soft edges, coastlines, light and tall terrain now, and what you have not explored is an old campaign map rather than a black void.

What you can try: look at any coast (a pale shallow band, a line of foam, a fringe of beach) and where two kinds of land meet (they fray into each other instead of stopping at a hard hex edge). Mountains rise above their hexes with snow caps, hills are lit from the top left, forests and jungle are proper stands of trees, rivers are wider with a light centre and widen towards the sea, roads are dirt tracks with bridges over rivers, and every improvement has its own little picture (farm rows, mine entrance, fenced pasture, plantation bushes, quarry cuts, tents, fishing boats, a fort). Unexplored land is parchment with ink clouds, and your explored land frays into it. Borders are a coloured edge with a darker line inside and a faint tint over the land; borders between your own cities are gone, and a faction you are at war with has a dashed border. Zoom right out (now down to 30%): below 60% the map switches to a strategic view with plain terrain, units as small flags with their class icon, and cities as name plates. Rest the mouse on a hex for its soft outline even with nothing selected; G still shows the grid. The Witcher has a colder, darker land and Killzone scorched greys and rust. Water sparkles and clouds drift slowly unless Settings says Reduce motion.

- `src/render/layers/terrain.js` rewritten: the ground is drawn pixel by pixel into the chunk cache with dithered blending, foam, beaches, shallow water and frayed edges; then patterns, rivers, roads and bridges, props in row order, improvements and resources. A second, simpler set of chunks for the strategic view. Chunks just outside the screen are built while the page is idle.
- `src/render/art/terrainProps.js`: mountains, hills, trees and improvement art in code, lit from the top left; all colours through the art registry, so a skin's `placeholders` replace them (`tools/gen/witcher.py` and `killzone.py` now write terrain palettes).
- Borders (`src/render/layers/cities.js`): one edge per territory, inner line, 12% tint, dashed at war. Cities and units have a strategic form.
- Tests: a browser test that the terrain draws the same pixels twice, unexplored land is parchment, the strategic view switches at 60%, sparkle only runs with motion allowed, war borders draw, and a frame stays fast; the Huge map panning test still passes (zoom limit updated). Screenshots are in `docs/shots/G3/`.

## Graphics overhaul G2: the new game screen

The map now fills the whole window and everything else floats over it in walnut panels with brass edges, so at 1366x768 you see far more of the map than before.

What you can try: start or load a game. The top bar shows every yield (food, production, gold, science, culture, faith) as an icon and a number; rest the mouse on one for where it comes from (cities for food and production). The turn and era sit on the right with icon buttons for Empire, Diplomacy, Victory, the AI journal and Help. Top left, your research and civic show as rings filling up with turns left; click one to open its tree. Top right, the needs-attention list has an icon per item; click to go there, right-click to dismiss it until next turn (six show at most, then "and N more"). Bottom left, the selected unit has a portrait slot, a health bar, its stats as icons and buttons showing their keys (F, S, Z, Del, B); a city's panel takes the whole left side. Bottom right, the minimap (click or drag it to move the map), and beside it the advice line, the big end-turn button and three toggles: the religion lens, yield icons on every hex (Y) and the hex grid (G). Rest the mouse on any hex to see its terrain, feature, resource, yields, owner, improvement and units. Press ? for Help with every shortcut; Escape closes whatever sheet is open.

- `index.html` and `css/base.css`: the floating HUD over a full-screen map, coloured from the overhaul's tokens (so the Witcher and Killzone skins restyle it); no underlined links in the HUD.
- `src/render/minimap.js`: fog-aware, faction colours, cities, the view frame, click and drag.
- `src/render/canvas.js`: the clear area (insets from the panels' real positions), so centring aims at what the panels leave and a selected unit is never left under a panel; the yield-icon overlay from the icon atlas.
- `src/ui/hud/mapHud.js`: the minimap, toggles, hex tooltips, the clear area and the Help sheet. The top bar, notifications and unit card modules are rebuilt for the new look.
- Fixed a slip from the G1 split that could have broken the "adopt a government" advice.
- Tests: a browser test of the HUD (panels in their corners and never overlapping, every yield with its icon, no underlined links, the selected unit clear of the panels, a hex tooltip, the progress widget, dismissing a notification, the minimap moving the camera, the grid and yield toggles, Help and Escape, the city panel); unit tests of the minimap's maths. Screenshots of this phase are in `docs/shots/G2/`.

## Graphics overhaul G1: foundations for the new look

The plan for the overhaul is now in the repository as `docs/OVERHAUL.md` (eight phases, G1 to G8). G1 lays the groundwork; the game looks almost the same afterwards.

What you can try: hover the gold, science, culture or faith figures in the top bar to see where each comes from (worked tiles, citizens, buildings, specialists, trade routes, bonuses, and for gold the upkeep it costs). On a touch screen, press and hold. Open Settings from the title screen: Interface size (90% to 125%) makes every panel and screen bigger or smaller without touching the map; Tooltips chooses how quickly they appear (or turns them off); three volume sliders and "Play a test sound". Headings now use Cinzel and text Alegreya Sans, bundled with the game so they work offline.

- `npm run shots`: three fixed turn-120 games (base game, Witcher, Killzone, in `test/fixtures/saves/`) loaded through Import code and photographed at 1366x768 and 1920x1080 (title, setup, map, zoomed-out map, a unit, a city, tech tree, Empire, Diplomacy, Victory, menu). The set for this phase is in `docs/shots/G1/`.
- `src/ui/game.js` split into `src/ui/hud/` (top bar, advice line, attention list, unit card, shared helpers, tooltips, icons) and `src/ui/screens/` (city panel, dialogs, full-screen sheets), with no change in behaviour: from 1,400 lines to about 960.
- The overhaul's design tokens in `css/tokens.css` (walnut, brass, parchment, gold, danger, yield colours, heading and text fonts) and a `--ui-scale` variable; the Witcher and Killzone skins restyle the tokens through `skin.json`.
- 65 pixel icons drawn in code (`tools/gen/icons.mjs`): yields, stats, unit classes, lenses, screen buttons, statuses and every resource, as an SVG sprite for the interface and a PNG atlas for the map.
- A tooltip system (delay from Settings, long press on touch, keyboard focus) and a sound registry with seven sounds synthesised in the browser (click, end turn, clash, bow, built, tech done, city founded), silent until you first interact.
- The phone layout is frozen for the overhaul: its tests are skipped, not deleted.
- Tests: a browser test of the yield tooltips, the UI scale, the fonts, the icon sprite and the test sound.

## Phase 21: Phone layout and offline play

Phase 20 (pass-and-play) is skipped for now, at Matthew's request; everything in it was about several people sharing one screen.

What you can try: open the game on your phone. In portrait, the map fills the middle; the panel for your unit or city is a sheet along the bottom (tap its handle to fold it away and give the map more room); the "!" button at the top, with its number, slides in the needs-attention list; the top bar is a row of icons (menu, empire, diplomacy, victory, journal) with your turn and a strip of yields you can swipe sideways. Turn the phone on its side and the panel moves to the right of the map. Overlays (the Empire, the trees, the Victory panel, battles) fill the screen. Pinch to zoom and drag with two fingers to pan. Then use your browser's "Add to Home Screen": the game installs with its own icon and opens like an app. Once it has been opened online, it keeps working in flight mode. On a phone, a first new game starts on a Small map, and the setup screen recommends Small or Standard maps (Large and Huge are marked "slow on phones").

- The phone layout (under 900px wide) in `css/base.css`: the bottom sheet (a fixed height, so the map never shifts under your finger when the panel changes), the attention drawer, the icon top bar, full-screen overlays, safe-area insets for notches and the home bar, and every target at least 44px.
- Pinch tuning: lifting the second finger after a pinch can no longer register as a tap (which could send a unit somewhere), and fingers almost touching no longer make the zoom jump. The map keeps its centre when its area changes size.
- `sw.js`, the service worker, stamped per build by `tools/build-sw.mjs` (run by `npm run check`; CI fails if it is stale): every app file cached on install, code, rules and text network first, art cache first; and `manifest.webmanifest` with code-drawn icons (`tools/gen/icons.py`).
- Performance: on a Standard map at phone size with the processor slowed four times, a map frame takes about 2 ms (under 5 ms nine times in ten).
- Tests: phone runs at 390x844 and 844x390 with taps only (setup, the drawer, founding a city, the sheet, a full-screen overlay, ending a turn), no visible target under 44px, and the game opening and starting a new game offline once cached; unit tests that sw.js is current and precaches every file, that any change gives a new build, and that the manifest's icons exist at their sizes.

## Phase 19: Killzone front line and platoon battles

What you can try: start a new game and set Conversion to "Killzone: The Front". There are two sides, the ISA and the Helghast, one rival, and a fixed battlefield (the Corinth front): Vekta's green fields in the west, Helghan's grey plains in the east. There are no settlers. Each side starts with three cities and an army, already at war, and the whole map is known. The map is tinted in each side's colour with a dashed line where the front runs. Each round your armies push the front forward wherever they stand, and every battle pushes it towards whoever came off better. Three sites are worth taking: a factory (+2 production in every city), a power plant (+2 science, +1 production) and a refinery (+3 gold). Each belongs to whoever holds the ground it stands on, and a message tells you when one changes hands. There is no peace: the war is fought to the end. Battles default to "Ask each time" with Killzone platoons: Fight opens a real-time platoon battle (your units become platoons, their strength sets how many squads they field and their health how many soldiers are present). Pick a platoon, tap the field to send it, or tell it to take an objective, hold or fall back; orders cost order points that refill over time. Hold more objectives to win on points, or break the enemy outright. The result goes back to the map and moves the front.

- Engine: `src/sim/frontline.js`, an optional system switched on only by `tuning.frontline.enabled`: two sides (`frontSide` on factions), tile control from -100 to 100 pushed by army presence and battles, capturable sites with their bonuses through the effects registry, settling and raiders off, no peace, and fixed maps from a new `mapPresets` content type (plus a new `sites` type). Base-ancient and the Witcher leave it off and play exactly as before.
- `rules/killzone/` (written by `tools/gen/killzone.py`): the ISA and the Helghast with leaders, traits, agendas and a unique unit each, every unit renamed for the setting, three sites, the Corinth front map, original text and a skin.
- `src/battles/killzone/`: your Killzone project's own battle sim, vendored unchanged (credited in its README), with an adapter that turns Atlas units into platoons and survivors back into health, `simulate()` for headless runs, and an Atlas-drawn platoon screen.
- The rules can now choose the default battle mode and module (`tuning.setup`), and cap the number of rivals.
- The size check now measures what the first page load really fetches (static imports from the page and the worker); the Killzone sim loads only when a platoon battle opens, so the first load is 797 KB.
- Tests: front control maths, sites changing hands and moving their bonus, battles pushing the front, no settling, raiders or peace, the fixed map, base-ancient untouched; the Killzone adapter deterministic, its results valid, strength and health mapping, sides and maps; two 100-turn computer-only Killzone games with no refused commands; a browser test of a Killzone game and a platoon battle that moves the front.

## Phase 18: Tactical battles

What you can try: on the setup screen, under Battles, set Battle mode to "Ask each time" (or "Always fight my battles"); the module becomes Tactical. Now when you attack, a card shows the auto-resolve odds and offers Fight it yourself or Auto-resolve. Fight opens a small battlefield built from the ground you are attacking: defenders on a hill stand on raised ground, woods are thick with trees, a river runs across the middle if you attack over one, and a city has walls. Each unit is a band of pixel soldiers (one for every 10 HP) in a formation that suits it: a line of swordsmen, a block of spears, a loose screen of archers, a wedge of horse. Pick Advance, Charge (faster, and +3 strength for the first moments of the clash) or Hold, or tap the field to march somewhere; hitting the enemy from the side or behind adds +3. Press Begin (or Space), change the speed (1x, 2x, 4x), pause, withdraw to keep what health you have left, or let the computer finish it. When it ends, the map shows exactly the survivors and health the battle left.

- `src/battles/tactical/` with its own sim (seeded, no screen, no clock), render and UI folders, following the battle module contract in docs/PLAN.md section 5: `simulate` for headless runs, `mount` for the screen, results checked by the engine before they are applied.
- The battle uses the same strengths, modifiers and luck as auto-resolve, so over 500 computer-only battles the outcomes stay within 2 points of auto (the test allows 10). What you add is tactics: charges, flanks and when to withdraw.
- Battle numbers live in `tuning.battle.tactical` (field size, speeds, how long a clash lasts, the charge and flank bonuses).
- Battles between computer players, and attacks on you during their turns, still settle at once, so their turns never wait for a screen.
- A new boundary check: a battle module's sim folder can never touch the screen, the clock or loose dice.
- Tests: simulate is deterministic; 500 battles within 10 points of auto-resolve, overall and for each kind (field, ranged, city); a wooded hill makes the same attack harder; every result passes the engine's checks; recorded orders replay exactly; withdrawing; land battles only; a game replays from its stored battle result even with the module removed; browser tests for the card, a fought battle reaching the map, auto-resolve and the setup options.

## Phase 17: The Witcher conversion and the full mod manager (version 1)

What you can try: on the setup screen, set Conversion to "The Witcher: Northern Wars". The faction lists switch to the eight setting factions (Temeria, Redania, Kaedwen, Aedirn, Nilfgaard, Skellige, Kovir and the Scoia'tael), each with its own leader, trait, agenda, unique unit, unique building, colours and city names. Faiths become the setting's (the Eternal Fire, Melitele, the Old Ways and others), raiders become Monsters (drowners first, wyverns later), and any city with a witcher school can train witchers, who fight better against monsters. Tick "Lock to one era", pick its era, and tick "No religious victory": the tweaks load in the order shown, with up and down arrows, and the Victory and turn limit options show what the mods switch off. On the Mods screen, mods with options show them when ticked, and Stack check loads the ticked mods and lets the computer play five rounds of a small game with them.

- `rules/witcher/` (written by `tools/gen/witcher.py`): 8 factions, 8 leaders, 8 unique units and 8 unique buildings, witchers and the witcher school, 4 monsters, 7 religions, 5 setting events (monster nests, the Wild Hunt, witch hunters), monster raiders, setting names for the base wonders, and a colder skin with each faction in its own colours. All words are original.
- Engine: units can be `raiderOnly`; raiders take their name from the rules (`tuning.raiders.nameKey`); a skin can ask for faction colours; the game screen wears the conversion's colour tokens.
- Setup screen: the Conversion picker, ordered tweaks with their options, and the faction, victory and turn limit choices following the loaded mods.
- Mods screen: options for ticked mods and the Stack check button.
- `docs/MODDING.md`, a guide to writing a mod; `docs/ART_STATUS.md`, every art id each ruleset and conversion uses (written by `npm run check`).
- Base data: religions are tagged `base` and city name lists `historical`, so a conversion can remove them in one line.
- Tests: the "stack everything" load (base-ancient, witcher, lock-era at Classical, no-religious-victory: 0 errors), five 150-turn AI-only Witcher games with 0 errors, no base wording that names the real world showing through, monsters only for raiders and the witcher's bonus; browser tests for the Witcher setup and the Stack check.

## Phase 16: Culture victory, events and the balance pass

What you can try: start a new game and look at the World section of the setup screen: Events (Off, Occasional or Frequent, Occasional by default) and Disasters (Off or On). Every so often something happens in one of your cities: a bountiful harvest, wandering scholars, a merchant caravan, a festival, veteran mercenaries and so on (twenty in all). A dialog tells the story and offers two choices, each saying exactly what it does ("+3 production for 8 turns"). You must choose before ending your turn; the advice line reminds you. With Disasters on, five unwelcome ones can strike too (plague, flood, earthquake, drought, great fire), each with a choice of how to cope. The culture victory is now live: wonders (3 each), the monument, amphitheatre, temple and a few others, and some policy cards earn influence every turn; once your influence is at least 100 and higher than the lifetime culture of every living rival, you win. The Victory panel shows how many rivals you have overtaken.

- `culture.js` and the culture victory module; influence values on buildings and policy cards in data.
- `events.js`: twenty events in `events.json` (five disasters) with conditions, chance and choices through the effects registry; a new `popChange` effect and an instant form of `freeUnit`; the `chooseEvent` command; the event dialog and its advice line.
- The AI answers events (choosing what is worth most to its plans), pursues all five victory paths (a culture path that values influence), and still honours `ai.lateGameMode: sandbox`.
- AI ai-v12: armies on the conquest path gather four strong before attacking a city, and wear cities down with melee (kept after beating ai-v10 12 games to 8).
- Balance: Trajan's +1 production now applies in every city, not just the capital (Rome had won none of 60 games); Pericles leans towards culture.
- Tests: 224 unit tests (events fire only when their conditions hold and never when switched off, disasters only with the option, choices apply their effects, the turn waits for a choice, the culture victory exactly at its threshold) and 57 browser tests (the event dialog, the new setup options and the culture victory on the Victory panel).

## Phase 15: Espionage

What you can try: after the Recorded History civic, cities can train spies (one per faction, plus one for each era you reach). Select a new spy and tap "Post this spy", or open Empire (E) and the Spies tab: send it to one of your cities to defend it, or to any rival city you know. Each mission lists its success chance before you commit (60%, plus 10% for each level your spy has, less 15 or more for each spy defending that city), how long it takes, and the risk of being found out or caught: Gather Intel (see the land around the city and what its owner is researching), Siphon Funds (a fifth of their gold, at most 120), Steal Tech Boost (40% towards a tech they know and you do not), Sabotage Production (their current build loses its progress) and Incite Unrest (-2 amenities for 10 turns). A spy that succeeds gains a level. Recognised or caught, your spy costs you opinion with that leader ("We caught your spies"), and rival spies caught in your cities are announced to you.

- `espionage.js` with missions, odds, outcomes and every number in `espionage.json` and `tuning.espionage`; the spy unit; `assignSpy` and `startMission`; outcomes as events with one roll of the game's dice.
- The Spies tab, a Post button on the spy's card, toasts for results and for rival spies caught or recognised.
- A new opinion reason, "We caught your spies".
- The AI's espionage planner, defending its capital first and then sending spies abroad.
- Tests: 216 unit tests (the odds formula, outcomes over 10,000 seeded rolls within 1% of their chances, the spy cap per era, every mission's effect, opinion when caught) and 51 browser tests (posting a spy and seeing the odds before starting a mission).

## Phase 14: Trade

What you can try: research the Foreign Trade civic and build a trader. Select it in one of your cities and its card lists every city it can reach, best first, with what your city gets and what they get. Tap one: the trader becomes a 30-turn route, a road is laid along the way at once, and both ends gain (domestic routes bring food and production, foreign ones gold and science, plus a little for each resource the destination works; a market adds 2 gold to foreign routes). When the route ends the trader comes home to be sent again; a war with the destination ends it early. Routes also carry your religion to the far city. Empire (E) now has a Trade tab with every route and its yields each way. In Diplomacy, a spare luxury (one you have twice) is worth offering to a rival for gold per turn; give away your only copy and you lose its amenity.

- `trade.js` with the route tables in `trade.json`: traders, `startTradeRoute`, 15 hexes by land and 30 by sea between coastal cities, 30-turn routes, yields to both ends, roads along land routes, routes ending at war, and religious pressure along routes.
- The trader unit (after Foreign Trade); the market's `tradeRouteYield` effect (a new handler).
- Resource deals now really hand the resource over: the giver loses the amenity (or the units it allows) unless it has a spare copy, and the AI values a spare copy far below its last one.
- The trader's destination list, the Trade tab, toasts for routes starting, ending and arriving.
- The AI's trade planner.
- Fixed: units that need a civic (the trader is the first) could never be built, because of a leftover check from phase 6; buildings needing a civic now check it properly too.
- Tests: 210 unit tests (route ranges by land and sea, yields by table, roads along the path, 30-turn expiry and war ending routes, religion along routes, luxuries changing hands) and 48 browser tests (a trader's destinations with yields each way, the road, the Trade tab).

## Phase 13: Religion

What you can try: faith now has a purpose. Build a shrine; at 25 faith (scaled by game speed, so less at Quick) the advice line offers a pantheon: tap Faith in the top bar (or E, then Religion) and choose one, unique in the world. At 200 faith, with a shrine or temple in a city, found a religion there: pick one of eight, give it your own name if you like, and choose a follower belief (it helps every city that follows your religion, whoever owns it) and a founder belief (yours alone, some paying per follower city). Your holy city converts at once, and every city spreads its religion to cities within 10 hexes each turn. Press L (or Religion lens) to see coloured pips above each city, one per citizen. In a city that follows your religion, the city drawer offers a missionary for faith: walk it next to any city and Preach to convert two people (three uses). If most people in more than half of every faction's cities follow your religion, you win a religious victory. Only half as many religions as factions can exist, so do not wait too long.

- `religion.js`: faith, pantheons, founding (with a name), the religion limit, pressure within 10 hexes and conversion, missionaries bought with faith, buying shrines and temples with faith (a founder belief).
- 22 beliefs (8 pantheon, 8 follower, 6 founder) and 8 religions with colours, all original, all through the effects registry; two new effect handlers, `religiousPressure` and `faithPurchase`.
- The religious victory module, the religion lens, the Religion tab, faith purchases in the city drawer and Preach for missionaries; advice for a pantheon and for founding.
- The AI's religion planner and a religious victory path; missionaries walk to the best cities and preach.
- Tests: 203 unit tests (pressure maths by fixture, conversion order, the religion limit, pantheon and founding, belief effects, missionaries, the religious victory exactly at its threshold) and 45 browser tests (pantheon, founding a named religion, the lens and a missionary).

## Phase 12: Diplomacy

What you can try: press D (or Diplomacy) once you have met a rival (explore until you see one of their units or cities). Each leader shows their status and their opinion of you, and picking one lists every reason behind it ("You denounced us -8", "Agenda: The road to Babylon +6") and whether their agenda likes what you do. Make a deal: gold, gold per turn, luxury and strategic resources, open borders, a defensive pact, an alliance or a joint war on someone else; the panel says "Likely yes" or "Likely no" before you send it, and they answer on their turn. Denounce a rival first and your later war is a formal one; attack without warning and everyone remembers the surprise war. At war, Propose peace; a peace treaty then stops either side declaring war again for 10 turns. Long wars build war weariness, which costs amenities in every city. Rivals make friends, denounce and, when losing, offer you peace (it appears under Needs attention). On the setup screen, Teams now works: teammates start as permanent allies and win conquest together.

- `diplomacy.js`: relations (unmet, war, peace, open borders, defensive pact, alliance) with minimum durations; opinion from named reasons in `diplomacy.json` that fade by 1 every 5 turns, live reasons and leader agendas; war weariness; deals and their evaluation; commands `declareWar`, `proposeDeal`, `answerDeal` and `denounce`.
- Defensive pacts and alliances pull partners into wars on their friends; joint wars start together.
- Luxuries received in a deal count for amenities; strategic ones let you build the units that need them.
- The diplomacy overlay (D), offers under Needs attention, toasts for meetings, treaties, denouncements, peace and answers.
- The AI's diplomacy planner, and the AI now denounces before it declares war.
- Teams on the setup screen.
- D now opens diplomacy instead of panning right (arrow keys and W, A, S still pan).
- Tests: 196 unit tests (opinion fading, the peace minimum, symmetric deal values, deterministic AI answers, war weariness and amenities, surprise wars, defensive pacts, offers lapsing, teams, traded luxuries, a losing AI offering peace) and 42 browser tests (the diplomacy overlay with likely answers, denouncing, war and a peace offer).

## Phase 11: Culture, civics and government

What you can try: press C (or tap the culture figure in the top bar) for the Civics tree, which culture fills just as science fills the techs, with boosts and queueing. Code of Laws unlocks Chiefdom; press E (or Empire) and adopt it, then tap a slot and pick a card from the short list. Political Philosophy brings Autocracy and Republic, Divine Right brings Monarchy. Changes take effect at the start of your next turn, and switching from one government to another means one turn of anarchy (no government or cards), so choose with care. Try Autocracy with Agoge in a military slot: a warrior's cost drops by 40% from your next turn. The advice line now suggests a civic, a government to adopt and empty slots to fill. In the AI journal (J) you can watch rivals study civics, adopt governments and slot cards.

- 25 civics, 4 governments (Chiefdom, Autocracy, Republic, Monarchy) and 32 policy cards in base-ancient, all as data, all working through the effects registry.
- Two new effects: `freePolicySlot` (the palace now gives every faction one wildcard slot) and `borderGrowthPercent` (Frontier Grants grows borders 50% faster).
- Commands `setGovernment` and `setPolicy`; a starting era now grants earlier civics too, and lock-era removes later ones.
- The Empire overlay (E) with its Government tab.
- The AI's civics and policy planner: civics ranked like techs, cards valued by what their effects add to the empire as it is, governments chosen by their best possible layout, with a margin before switching. Science victories rose from 10% to 43% of AI games (see `docs/AI_TUNING.md`).
- Tests: 185 unit tests (civic costs and boosts, slot counts, one-turn changes and anarchy, card effects stacking and coming off cleanly, the AI never slotting an invalid card) and 39 browser tests (the civics tree, adopting Autocracy and seeing a unit's cost fall).

## Phase 10: Simulator, speed and the first tuning pass

What you can try: start a Standard game (a Large map with 7 rivals) and end a turn. The rivals now move in the background ("Rivals are moving..." in the advice line) while you can still pan the map, and their turns are 4 to 5 times quicker than before. The setup screen's Difficulty now works, from Settler to Deity, and shows exactly what each level gives (Emperor: AI +20% production, science, culture and gold; +1 settler, +1 warrior). On the developer page (Settings, Developer mode, then the map viewer link) open Simulation tools: Mini-simulation plays AI-only games and shows who won and how; Jump turns plays to any turn and shows how long each of the last rounds took. `docs/AI_TUNING.md` has the win tables by faction and victory type.

- Speed: pathfinding no longer scans every unit on the map for every hex it considers, and each move no longer copies the map layers that never change. Games play exactly as before (same fingerprints). A Large 8-faction round at turn 200 takes about 0.2 s in Node and under 0.3 s in Chromium.
- The rivals play in a Web Worker, with the same code as the page, and a test proves both give exactly the same game.
- `npm run sim`: the AI against AI simulator, in parallel threads, with challenger against champion and seats swapped. `npm run perf` times Large rounds at turn 200. `npm run replay` rebuilds an exported save and names the first refused command.
- AI tuning, kept only when the new version beats the old: rivals may now fight two wars at once (wars never end until diplomacy), and armies on the conquest path head for capitals. Three other versions lost their head-to-head batches and were reverted; all are recorded in `docs/AI_TUNING.md`.
- Difficulty levels in `difficulty.json`, the only advantages anyone gets.
- Tests: 176 unit tests (worker against direct play, the simulator's repeatability and seat swapping, difficulty) and 36 browser tests (the worker in Chromium, the page drawing frames while rivals move, the developer tools).

## Phase 9: Victory, setup and saves (the playable core)

What you can try: press New game and you get the setup screen. Pick the Quick preset (a Small map, 3 rivals, Quick speed) or set every option yourself: map type, size, sea level, resources, world age, seed, your faction (or See the cards), each rival's faction, which victories count, the turn limit, game speed, starting era, raiders, fog of war, the AI journal and autosave. Options whose systems come later are shown greyed with the phase they arrive in. Play, and the game autosaves at the start of each of your turns. Menu saves to a named slot, exports a code (copy or download) and takes you back to the title, where Continue picks up your latest save; Load lists every save and autosave (load, export or delete), and Import code takes a pasted code or a .txt file. Press V (or Victory) to see how close everyone is to each victory. When someone wins (or you are knocked out) the end screen shows the winner, the victory, a score table, the world seed and an export button.

- Victories: conquest (hold every original capital), science (finish the Great Observatory, Atlas of the World and Voyage Beyond) and score (highest score at the turn limit: 220 turns at Quick, 330 at Standard). Checked at the end of each round; a won game accepts no more moves.
- Factions with no cities and no settler are knocked out at the end of a round.
- Saves: named slots, three rolling autosaves, short command keys, gzip, a clear message and an export code when a save will not fit, mod checks on loading, and replay from the seed.
- A small Settings screen: motion (follow my device, reduce, full) and developer mode (shows the map viewer link).
- Tests: 169 unit tests (victories in scripted scenarios and not before, saves, the v1 migration fixture, and five full Small Quick AI games played to a win with no refused commands) and 34 browser tests, including a whole Small Quick game played to the end screen. The size check plays a 330-turn game and saves it: 44 KB for a Small game, 132 KB for a Large 8-faction game, against a 1,500 KB budget.

## Phase 8: Technology and the first real AI

What you can try: start a game and press R (or tap the science figure in the top bar) to open the technology tree. Pick a tech to research it now; press Queue path on a locked one and every tech needed to reach it is queued in order. Each tech shows its turns, what it unlocks and its boost (for example, founding a second city pays 40% of Writing at once); a toast tells you when a boost lands. The top bar now shows your era and what you are researching, and the advice line reminds you to choose research. Units, buildings and improvements now need their tech, and horses and iron only appear on the map once you know Animal Husbandry and Bronze Working. Rivals now expand, build armies, declare war when clearly stronger and attack at good odds. Press J (or AI journal) to read why each rival did what it did. You are at peace with everyone at the start: point at a rival's unit or city and the odds panel offers a Declare war button.

- Technology: 40 techs across four eras, costs scaled by era and game speed, overflow into the queue, boosts with five kinds of trigger, eras by share of techs known, and content gated by tech.
- War and peace: factions start at peace and declare war before attacking; raiders are always at war with everyone. Units cannot walk into a foreign city.
- The AI (`src/ai`): picks a victory path (conquest, science or score), plans research, city sites, production and war, moves every unit, and writes a journal of reasons with the next two options it weighed. It reads only its own view and sends ordinary commands.
- Cities now earn a little science and culture per citizen, so research moves at a sensible pace.
- Toasts stack, so a farm built and the boost it earned both show.
- Tests: 150 unit tests (10 for research, five full 150-turn AI games with no refused commands, the fairness poison test, Large map AI turns under 2 seconds, and same seed, same game) and 30 browser tests, including the tree, queueing and the journal on all three screen sizes.

## Phase 7: Combat and the battle module interface

What you can try: start a game and wait for raiders (camps appear in land nobody can see from about turn 6, marked with a dark tent once found). Select a fighting unit and point at an enemy (first tap on touch): the panel shows your win chance, the HP each side should lose, both strengths and every modifier (hills, forest, river crossing, flanking, wounds, fortified, promotions). Click (or tap again) to attack; if the enemy is out of reach your unit walks to the nearest hex it can attack from. A report says what each side dealt. Units earn experience; at 15 a promotion appears under Needs attention and you pick one of two. Take a city with a melee unit once its defence is at 0 HP and choose Keep or Raze (original capitals cannot be razed). Cities show their defence HP and, once they have walls, can shoot once a turn. Walk into an empty raider camp for 30 gold. For experimenting, `?debug=1` in the address adds developer cheats (see DECISIONS).

- Combat with Civ VI's damage curve (equal strength costs each side 24 to 36 HP), every modifier from the plan, ranged attacks with no damage back, city strength, HP, walls, healing and city shots, capture with Keep or Raze, and capturing civilians.
- The battle module interface from section 5: a registry, the instant auto module, battle specs and checked results, a seed per battle, waiting for an interactive module's screen, and a log of every result.
- Experience and 22 promotions across every unit class.
- Raiders: camps, raiders that attack nearby units and cities (but never take them), and gold for clearing camps.
- Odds before every attack, worked out without ever touching the game's dice.
- Tests: 131 unit tests (17 new for combat, odds, capture, promotions, raiders, 200 scripted battles and a fake interactive battle module) and 27 browser tests, which now also check the side panel never shows a stray "null".

## Phase 6: Economy, buildings, improvements and factions

What you can try: New game now starts with a choice of eight peoples (Rome, Greece, Egypt, Persia, Carthage, Gaul, the Britons and Han), each card showing its leader, two traits, unique unit, unique building and agenda. Your faction's name sits in the top bar; tap it to see its card again. Found a city and open it: your capital has a palace, Rome's cities also get a free monument, and the drawer lists buildings (with any adjacency bonus written out, such as a library's science from mountains), amenities and specialists. The build list now holds 30 buildings and 8 wonders as well as units. Select a builder to see a button for each improvement that fits its hex; each one spends a charge. Gold in the top bar is now after upkeep; if it is falling towards zero you are warned two turns ahead, and when it runs out a unit disbands.

- Effects system (`src/sim/effects`): 14 effect handlers behind one registry, used by traits, buildings and wonders.
- Buildings with prerequisites, adjacency bonuses, specialist slots and faction versions; wonders one per world, with the loser's production refunded as gold.
- Improvements and builder charges; roads (Rome's new cities get one to the capital); strategic resources (horses, iron) now gate the units that need them.
- Amenities with thresholds that change yields and growth; luxuries count once improved.
- Unit and building upkeep, a small free allowance, 10 starting gold, warnings and deterministic disbanding when broke; units heal when they rest.
- Content: 20 units (8 unique), 38 buildings (8 unique), 8 wonders, 9 improvements and the 8 factions, all in original text.
- Fixed: the hidden game screen could show below the title screen on tall windows.
- Tests: 114 unit tests (every effect, adjacency, wonders, bankruptcy, amenities, builders, every faction) and 24 browser tests.

## Phase 5: Cities, citizens and yields

What you can try: start a new game and follow the advice line under the top bar. Do it selects your settler; press B (or Found city) and your capital claims the ring of hexes around it and takes a name from your faction's list. The city drawer opens on the right: food and turns to grow, production, gold, science, culture and faith, what it is building (with a Buy button), and a short list of things to build, best first, each with a one-line reason (+ adds to the queue). Switch the citizen focus to Production and the citizen moves onto hills or forest. Tap any hex in the city's land to lock a citizen there (a padlock appears; tap again to unlock). Hexes the city could buy show their price; tap one twice to buy it. Borders also grow by themselves as culture builds up. The computer rivals now found cities and build units too.

- Cities (`src/sim`): founding (at least 4 hexes apart, never on foreign land), names per faction, capital, growth on Civ VI's curve (10% faster beside a river), starvation, citizens placed by focus with locks, production of units with a queue, buying with gold, borders that grow with culture, buying tiles.
- Yields from one function in a fixed order: tiles, then flat bonuses, then percentages last; Rome's +1 production in the capital and Egypt's floodplain food already work this way.
- Commands: found city, set and queue production, buy, set focus, lock and unlock a tile, buy a tile.
- The top bar shows gold, science, culture and faith per turn and your stocks. The advice line picks the most useful next step from `rules/base-ancient/ui/advice.json`; Needs attention adds cities with nothing to build and starving cities; the Next button reads "Choose production" first.
- Map: faction borders, walled-town city markers with a name and population banner, worked tiles and padlocks for the open city.
- Tests: 97 unit tests (growth thresholds 1 to 20, yields in order, borders, founding rules, focus and locks, production and buying, and 100 turns of four AIs founding cities that replay exactly and stay in range) and a browser test of the whole city flow on all three screen sizes.

## Phase 4: Units, turns and fog of war

What you can try: press New game. You start with a settler, a warrior and a builder on a Small map against three computer rivals (who only end their turns for now). Pick the warrior from Needs attention, point at a hex three tiles away (mouse) or tap it (touch): a path appears with numbers where each turn ends. Click (or tap again) and the warrior walks there, finishing at the start of your next turn. Forests and hills slow units; rivers stop them on the far bank. Unexplored land is black, places you have seen are greyed, and what your units see now is bright. The Next button walks you through units needing orders, then ends the turn. Keys: Space next unit, Enter next, F fortify, S skip, Z sleep, Delete disband, Escape deselect; drag, arrows or WASD to pan.

- Units, movement and fog of war rules (`src/sim`): terrain, hills and feature costs from data, the river rule, the full-moves rule, zone of control (cavalry ignore it), one combat unit and one civilian per tile, A* paths with per-turn waypoints over explored tiles only, sight with hills bonus and mountain and forest shadows, and `view()` so neither you nor the AI can see through the fog.
- Commands: move, fortify, skip, sleep, wake, disband. Starting units come from `eras.json`. A placeholder AI that ends its turn.
- The game screen: needs attention list, unit panel with every action, path preview with turn numbers, Next button, walking animation (units jump instead when your system asks for reduced motion).
- Sprite sheets in the plan's descriptor format with the LPC layout, and one test sheet: an LPC warrior composed from five Universal LPC Spritesheet Character Generator layers, credited in full (OGA-BY 3.0). Other units use code-drawn shields until art exists. `check-data` now fails on any sprite sheet without credits and lists them in `CREDITS.md`.
- Tests: 88 unit tests (15 new for units, movement, fog, the poison test and 100 rounds of random moves that replay exactly) and browser tests of a real game on all three screen sizes, including touch-only and reduced motion.

## Phase 3: The hex world

What you can try: open the map viewer from the link on the title screen (or go to `dev.html`). Pick a map type and size, type a seed, press Regenerate. The same seed always gives the same map (the "map" fingerprint stays the same). Drag or use the arrow keys to pan; use the mouse wheel, a two-finger pinch or + and - to zoom. Numbered hexes are the start positions; tick Grid to see every hex.

- Map generator (`src/sim/mapgen.js`): Continents, Pangaea, Islands, Inland Sea and Highlands in four sizes, all from data. Land share always lands on the recipe's target. Mountains, hills, lakes, coast and ocean; terrain chosen by temperature and moisture; rivers along hex edges that always reach water (or join a river that does); forests, jungles, marshes, floodplains, oases and reefs; resources only where their data allows; fair starts (2+ good food tiles and fresh water within 3 hexes, 9+ hexes apart on Large) that can always reach each other by land or coast.
- New games now build their map from the seed (on a separate stream, so the map never changes any other dice roll).
- Map drawing (`src/render`): pixel-art placeholder terrain with seeded patterns, cached in 16x16-hex chunks so a Huge map pans smoothly; rivers, resource gems, a grid toggle; camera with drag, wheel, pinch and keyboard, 50% to 200%.
- The art registry with its fallback chain (faction art, then the unit's own, then its class, then a code-drawn placeholder).
- Tests: identical maps from identical seeds, 50 seeds of every map type checked for land share, valid resources and features, rivers reaching water, fair and reachable starts, Large spacing, and Huge generation under 1.5 s (it takes about 50 ms). 73 unit tests in all, plus a browser test of the viewer on all three screen sizes.

## Phase 2: Rules as data and the mod loader

What you can try: open Mods from the title screen. Tick and untick mods and watch the report on the right update. Tick Lock to one era without Ancient world to see a red error naming the missing mod. Tick both test scout mods and use the arrows to swap their order: the "Last one wins" line flips between 2 and 4.

- The mod loader (`src/data`): load order from mod types, dependencies and your order; add, replace, change and remove with `where` selectors and cascade; `$opt:` options; schemas for all 31 content types and the 24 effects; reference and text checks; a frozen ruleset with a stable fingerprint (the same in the browser as in Node).
- A plain-English report of everything each mod did, with errors (block play), warnings and info. Its wording lives in `text/engine.en-GB.json`.
- `base-ancient` ruleset data: tuning with every number from the plan's section 3, eras, terrain, features, resources, map sizes and types, unit classes, 6 units, Rome and Egypt as test factions with leaders and city names, victories, text and skin.
- `lock-era` and `no-religious-victory` tweaks (section 4.9). Lock to one era shows three warnings until techs, civics and wonders exist; that is expected.
- Two test mods (swift and slow scouts) that clash on purpose, to show load order at work.
- Mods screen: tick, reorder with arrow buttons (44px, touch-friendly), live report.
- `tools/check-data.mjs` loads every mod and standard stack on each check and regenerates `CREDITS.md`. Fixture mods produce every report message; 58 unit tests and smoke tests on all three screen sizes.

## Phase 1: Repo, rules of the road and the empty engine

What you can try: open the GitHub Pages link, see the title screen, press New game and end a few turns. The seat order changes every game (it comes from the seed), and computer seats pass instantly because there is no AI yet.

- Title screen with Continue (disabled until saves exist), New game, Load, Mods and Settings. Works with mouse, keyboard (arrow keys, Enter, Escape) and touch; every button is at least 44px.
- A temporary phase 1 test bench behind New game: turn counter, seat order, End turn, plus the seed and the game's fingerprint.
- Deterministic core: seeded randomness (mulberry32 with named sub-streams), hex maths (pointy-top axial: distance, neighbours, rings, lines, pixel conversion), stable hashing, copying and ids.
- Minimal rules engine: `createGame`, `applyCommand` with the `endTurn` command, seat order from the seed, `fingerprint`.
- Saves: gzip codec that works in the browser and in Node, `ATLAS1:` export codes, a save skeleton at save version 1 and the migration runner.
- Checks: module boundaries (section 7), no em or en dashes, British spelling in player text, first-load size budget, eslint at 0 warnings, 39 unit tests and browser smoke tests at 1366x768, 1920x1080 and touch-only 820x1180.
- GitHub Actions runs `npm ci`, `npm run check` and `npm run smoke` on every push.
