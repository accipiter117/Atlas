# The Ancient Mediterranean: sources and checks

Historical theatres, phase H5 (docs/THEATRES.md 4.1). This file records what the theatre in
rules/theatre-ancient-med uses, what was checked against which sources, and where the first
draft changed because history disagreed. The theatre is built by tools/gen/theatre-ancient-med.py.

The links below came from web searches during the check. The research session could not open
the pages themselves (its network blocked those sites), so they were not load-tested then; if
one has moved, the title is enough to find it.

## What the theatre uses

| Civ | Leader | Unique units (replaces) | Period goals |
| --- | --- | --- | --- |
| Rome | Julius Caesar | Legionary (swordsman), Triarii (spearman), Corvus quinquereme (trireme) | Hold most of Italia; Carthage gone or its capital Roman; hold two regions beyond Italia |
| Carthage | Hannibal Barca | War elephant (horseman), Sacred Band (spearman), Numidian cavalry (scout) | Hold most of Africa (its homeland); run four trade routes at once; take Rome's capital |
| Greece (Athens and the Delian League) | Pericles | Hoplite (spearman), Peltast (slinger), Athenian trireme (trireme) | Hold most of Hellas; four coastal colonies or cleruchies; two wonders |
| Macedon | Alexander the Great | Sarissa phalanx (spearman), Hypaspist (swordsman), Companion cavalry (horseman) | Hold half of Macedonia; take the Persian capital; hold most of Hellas |
| Persia (Achaemenid) | Cyrus the Great | Immortal (archer), Scythed chariot (chariot), Takabara (slinger) | Hold the homeland (Persis and Media); hold two fifths of Mesopotamia (Babylon, 539 BC); the Royal Road (capital to western Anatolia) |
| Egypt (the Saite kingdom) | Cleopatra | Machimoi (warrior), Carian mercenary (spearman), Nile war galley (trireme) | Hold Aegyptus and the Levant; most gold at the end; never lose Memphis or Sais |
| The Gauls | Vercingetorix | Gaesatae (warrior), Gallic horseman (horseman), Soldurii (swordsman) | Hold nine tenths of Gallia; sack Rome's capital; hold the Alpes |
| The Scythians | Ateas | Scythian horse archer (archer), Scythian noble (horseman), Scythian axeman (warrior) | Hold three quarters of the Pontic steppe; take three cities; never lose a battle on the steppe |

Minor powers: Syracuse (cultural), Massalia (mercantile), the Etruscans (religious), Sparta,
Thrace, Numidia and the Celtiberians (militaristic, each sending its patron soldiers; Numidia's
horsemen come every ten turns), Tyre and Armenia (mercantile), Rhodes (maritime), Judea
(religious).

## Changes made to the first draft (and why)

- **Goals were reshaped for balance** after simulator batches (docs/AI_TUNING.md): each civ has a home goal it can reach on foot, the islands are left out (armies cannot yet cross the sea), and some targets were scaled to a 191-turn game. Persia's western goal is Mesopotamia rather than Anatolia and Aegyptus, which the computer never reached.

- **Sacred Band:** a spearman, not a swordsman. It was a 4th century BC corps of wealthy
  citizen infantry with spear and heavy shield, destroyed in 310 BC; it never served Hannibal.
- **Hypaspists:** described with spear and round shield, as the sources have them (they still
  replace the swordsman, as the elite foot between the phalanx and the cavalry).
- **Greece:** the Delian League (Athens' own league) rather than the Hellenic League of 481 BC,
  which Athens led jointly with Sparta. The colony goal counts cleruchies too, since Periclean
  Athens founded few true colonies and many cleruchies.
- **Persia:** the Royal Road ran from Susa to Sardis, so the goal is a road from the capital to
  western Anatolia (the map's Asia region, around Sardis). Persepolis was begun under Darius I,
  so goals name "the Persian capital" rather than Persepolis.
- **Egypt:** chariot archers and Nubian archers belong to the New Kingdom, centuries before 600
  BC. Egypt in 600 BC is the Saite kingdom, which fought with its warrior class (Machimoi) and
  Ionian and Carian mercenaries, so those replace them (the base game's maryannu is left out of
  this theatre). Alexandria did not exist until 331 BC, so the "never lose" goal names Memphis
  and Sais, the Saite capital.
- **Gauls:** druids were priests and judges, exempt from war, so the Druid unit became the
  Soldurii, a chief's sworn companions (Caesar describes them).
- **Scythians:** a kurgan is a burial mound, so the "Kurgan warband" became the Scythian
  axeman, with the sagaris battle axe. Ten cities of plunder became four cities taken, which
  fits a 191-turn game.
- **Map:** Carthage's hinterland (the Bagradas plain) and the Kur valley round Pasargadae were
  drawn as mountains and desert; the editor's overrides now make them farmland, as they were.

## The fact check

A note on sources: every URL below was returned by a web search during this check. Opening pages directly was blocked by this session's network settings, so the facts come from the search summaries of those pages. Where sources disagree, that is said in the text.

The big picture first. The theatre spans nearly six centuries, so several draft choices mix eras (for example Cyrus with Persepolis, Cleopatra with chariot archers, Hannibal with the Sacred Band). That is acceptable in a Civilization-style game, but goals should not assume things that did not yet exist at a 600 BC start, and units should feel right for the leader's era.

### 1. Rome

**Leader: Julius Caesar (100 to 44 BC).** Conqueror of Gaul (58 to 50 BC), winner of the civil war of 49 to 45 BC, dictator 46 to 44 BC. A fair and very iconic choice, though he belongs to the very end of the theatre.

**Units**
- Legionary (swordsman): sound. Distinctive as a disciplined, flexible heavy infantry line that wins long fights.
- Triarii (spearman): real. The third and last line of the manipular legion, veteran spearmen held in reserve ("it has come down to the triarii" meant a desperate moment). Belongs to the earlier Republic (roughly 509 to 107 BC), so it predates Caesar's legion; fine as an early-game unit that upgrades into the legionary.
- Corvus quinquereme (galley): real. The corvus was a boarding bridge first used in the First Punic War, notably at Mylae (260 BC) and Ecnomus (256 BC). Distinctive because it turned sea battles into infantry fights; Polybius mentions it only twice and some scholars doubt it, so a drawback (weaker in storms or slower) suits it.

**Goals**
- Hold all of Italia: grounded (Rome dominated the peninsula before the Punic Wars).
- Carthage no longer exists or Carthago is Roman: grounded (Carthage destroyed 146 BC).
- Hold 4 regions beyond Italia: grounded (Sicily, Sardinia, Hispania, Africa, Gaul, the Greek east).

**Trait idea:** Roman roads and allies: conquered peoples become a source of soldiers (the allied levies that backed the legions).
**Agenda idea (Caesar):** Glory through conquest: respects rivals who fight, dislikes civs that sit on weak borders next to him.

**Changes to the draft**
- None required. Optionally tag Triarii as an early unit that becomes obsolete with the Legionary, since the manipular lines ended around 107 BC.

### 2. Carthage

**Leader: Hannibal Barca (247 to c. 183 BC).** Carthaginian general, sworn to enmity with Rome by his father Hamilcar, took command in Spain in 221 BC, invaded Italy over the Alps, defeated at Zama (202 BC), died by poison in Bithynia. A fair and iconic choice, although he was a general rather than a head of state.

**Units**
- War elephant (horseman): real. Carthage used North African elephants (Hannibal crossed the Alps with 37 and had 80 at Zama). Species is debated (a small, now extinct North African type is most likely). Distinctive because elephants frighten horses and break lines, but can panic and trample their own side.
- Sacred Band (swordsman): real but early. An elite unit of Carthaginian citizens described by Greek writers in the 4th century BC; it was destroyed at White Tunis against Agathocles (310 BC), so it did not fight in Hannibal's wars, and one modern study argues it is partly a Greek literary invention. Also, it was most likely a heavy spear unit rather than swordsmen.
- Numidian cavalry (light scout cavalry): real and important, but these were allies or mercenaries. At Zama, Masinissa's Numidians fought for Rome and decided the battle.

**Goals**
- Hold Sicilia, Sardinia and southern Hispania: grounded (Carthaginian Sicily and Sardinia; Barcid Spain from the 230s BC).
- Most trade routes: grounded (Phoenician trading heritage, inherited from Tyre).
- Take Roma: a "what if" Hannibal never achieved, but it reflects his aim; acceptable as a stretch goal.

**Trait idea:** Phoenician merchant republic: extra gold from sea trade and the ability to hire mercenaries with gold.
**Agenda idea (Hannibal):** Oath against Rome: hostile to whoever is the strongest military power, friendly to that power's enemies.

**Changes to the draft**
- Make the Sacred Band an early unit (obsolete by about 300 BC), or change it to a spearman, because the sources describe it as a 4th century citizen hoplite unit, not a sword unit of Hannibal's time.
- Keep Numidian cavalry but make it the Numidia minor power's gift as well, or tie it to an alliance, so the "fickle ally" history (Masinissa switching to Rome) can show up in play.

### 3. Greece (Athens and the Hellenic League)

**Leader: Pericles (c. 495 to 429 BC).** Led Athens at the height of its democracy and empire; the Parthenon was begun in 447 BC under his building programme. A fair iconic choice for a culture-led Greece.

**Units**
- Hoplite (spearman): sound. Heavy citizen spearmen in a shield wall phalanx.
- Peltast (skirmisher): real, but they were javelin men, not slingers. Light infantry of Thracian origin with a small shield; famously the Athenian Iphicrates used peltasts to destroy a Spartan hoplite unit at Lechaeum (391 or 390 BC). Distinctive because they hit and run from heavy infantry that cannot catch them.
- Athenian trireme (galley): sound. Fast ramming warship, the basis of Athenian sea power.

**Goals**
- Hold Hellas and the Aegean islands: grounded (the Athenian empire of the 5th century BC).
- Found 6 coastal colonies: partly grounded. Athens under Pericles founded few true colonies (Thurii in 443 BC, Amphipolis in 437 BC) but many cleruchies (settlements of Athenian citizens on allied or conquered land, for example in the Chersonese, Naxos and Andros).
- Build 3 wonders: grounded (Parthenon and the Acropolis programme).

**Trait idea:** Democracy and the theatre: extra culture and great people from cities with a theatre or temple.
**Agenda idea (Pericles):** Builder of Athens: admires civs with wonders, resents rivals who out-build him.

**Changes to the draft**
- Rename "Hellenic League" to "Delian League" (Athens' own alliance); the Hellenic League of 481 BC was the anti-Persian alliance led jointly with Sparta, and Sparta is a separate minor power here.
- Peltast description: javelin skirmisher, drop "slinger".
- Goal: "found 6 coastal colonies or cleruchies", which matches what Periclean Athens actually did.

### 4. Macedon

**Leader: Alexander the Great (356 to 323 BC).** King from 336 BC, taught by Aristotle, conquered the Persian Empire. The obvious iconic choice.

**Units**
- Sarissa phalanx (spearman): sound. The pezhetairoi, with the long pike (sarissa); the "anvil" of Macedonian tactics.
- Hypaspist (swordsman): real, but they were spear and shield infantry, not swordsmen. An elite guard infantry linking the phalanx to the cavalry; veterans later became the Silver Shields. Distinctive as flexible elite infantry used for fast or difficult jobs.
- Companion cavalry (horseman): sound. The elite heavy cavalry, the "hammer" that struck after the phalanx pinned the enemy.

**Goals**
- Hold Hellas: grounded (Philip II and Alexander dominated Greece through the League of Corinth).
- Take Persepolis: grounded (taken and the palace burned in 330 BC).
- Hold Aegyptus: grounded (Alexander took Egypt in 332 BC and founded Alexandria).

**Trait idea:** Combined arms: bonus when phalanx and cavalry fight side by side.
**Agenda idea (Alexander):** World conqueror: respects only civs that defeat him in battle, distrusts those who avoid fighting.

**Changes to the draft**
- Hypaspist should replace a spearman or be an elite "guard infantry" type, not a swordsman. Since the phalanx already replaces the spearman, consider making the Hypaspist a promotion-friendly elite infantry with better movement.

### 5. Persia (Achaemenid)

**Leader: Cyrus the Great (reigned c. 550 to 530 BC).** Founder of the Achaemenid Empire: rose against the Medes around 550 BC, took Lydia and Sardis around 547 BC, took Babylon in 539 BC. An excellent iconic choice and an early one (close to the 600 BC start).

**Units**
- Immortal (archer): real. The elite 10,000 strong royal guard named by Herodotus, kept at exactly full strength. They carried a short spear and many also a bow, so a mixed "spear and bow" unit is the best fit.
- Scythed chariot (chariot): real, but late Achaemenid. Used at Cunaxa (401 BC) and Gaugamela (331 BC). Distinctive as a terrifying one-shot charge that disciplined infantry could open ranks against; historians call it largely ineffective.
- Takabara (skirmisher): thinly attested. Usually described as lighter infantry with a crescent wicker shield and axe, but this rests mostly on modern reconstruction. Acceptable, with care in the description.

**Goals**
- The Royal Road from Persepolis to Sardis: wrong end point. The Royal Road ran from Susa to Sardis (Herodotus, Histories 5.52 to 53), built or restored under Darius I. Persepolis was only begun around 518 to 515 BC by Darius I, after Cyrus died; Cyrus's own capital was Pasargadae.
- Hold Anatolia and Aegyptus: grounded, but note Egypt fell to Cambyses (525 BC), not Cyrus.
- Most cities in the theatre: grounded (largest empire of its time).

**Trait idea:** Satrapies: conquered cities keep their culture and religion and pay tribute, so captured cities are calmer.
**Agenda idea (Cyrus):** The tolerant king: likes civs that treat conquered cities well, dislikes razing.

**Changes to the draft**
- Goal: "roads from Susa to Sardis" (the historical route). Do not assume Persepolis exists at 600 BC; if the game wants it, let Persia found it as a wonder or capital later.
- Immortal: describe as spear and bow infantry (an archer that can hold in melee).
- Scythed chariot: give it a strong first charge but a high chance of failure against steady spearmen, matching its record.

### 6. Egypt

**Leader: Cleopatra VII (69 to 30 BC, ruled 51 to 30 BC).** Last ruler of the Ptolemaic dynasty; Egypt became a Roman province on her death. Iconic and well within the theatre, though at its very end.

**Units**
- Chariot archer (chariot): anachronistic. The chariot archer belongs to the New Kingdom (before 1000 BC). Saite and Ptolemaic Egypt fought with Greek and Carian mercenaries, native troops and, under the Ptolemies, elephants.
- Nubian archer (archer): mostly the wrong era. Nubian bowmen (the Medjay and others) served Egypt from the Old Kingdom to the New Kingdom; by 600 BC the Saite kings relied instead on Ionian Greek and Carian mercenaries.
- Nile war galley (galley): acceptable but generic.

**Goals**
- Hold Aegyptus and the Levant: grounded (Saite and Ptolemaic campaigns in Syria and Palestine).
- Most gold at the end: grounded (Egypt's grain wealth).
- Never lose Alexandria or Memphis: anachronism. Alexandria was founded by Alexander in 332 or 331 BC (Britannica says 332, others 331), so it cannot be a goal from 600 BC. Memphis is fine.

**Trait idea:** Gift of the Nile: river cities get extra food and the grain surplus can be sold for gold.
**Agenda idea (Cleopatra):** Queen of alliances: courts the strongest power by diplomacy and is hostile to civs that threaten Egypt's independence.

**Changes to the draft**
- Replace Chariot archer with Machimoi (native Egyptian warrior class, used in large numbers at Raphia in 217 BC; replaces warrior or spearman).
- Replace Nubian archer with Ionian and Carian mercenaries (spearman), the troops Psamtik I used to reunite Egypt and garrison Daphnae and Elephantine. Alternative: Ptolemaic war elephant, but this overlaps with Carthage.
- Goal: "Never lose Memphis, and Alexandria once founded", or "never lose your capital", with Alexandria available as a later founding.

### 7. Gauls

**Leader: Vercingetorix (died 46 BC).** Led the general Gallic uprising of 52 BC, besieged and defeated by Caesar at Alesia, displayed in Caesar's triumph and executed. A fair iconic choice, the only leader who united much of Gaul.

**Units**
- Gaesatae (warrior): real. Gallic mercenary warriors from the Alps who fought Rome at Telamon (225 BC); Polybius says they fought naked from bravado and suffered badly from Roman javelins. Distinctive as a fierce shock unit with very weak defence against missiles.
- Gallic horseman (horseman): sound. Gallic cavalry was well regarded (Caesar hired it himself).
- Druid (support): ahistorical as a battlefield unit. Caesar says druids were priests, judges and teachers, exempt from military service.

**Goals**
- Hold all of Gallia: grounded only as a "what if"; Gaul was many tribes, united briefly under Vercingetorix.
- Sack Roma: grounded (Brennus and the Senones after the Allia, 390 or 387 BC).
- Hold the Alpine passes: reasonable (the Gaesatae came from the Alps; Gauls crossed into Italy).

**Trait idea:** Warrior tribes: extra strength on the first attack and extra plunder from raids.
**Agenda idea (Vercingetorix):** Free Gaul: hates any civ holding cities in Gallia, seeks allies against the strongest invader.

**Changes to the draft**
- Replace Druid with Soldurii: sworn retainers who lived and died with their chief (Caesar records Adiatunnus of the Sotiates with 600 of them in 56 BC). A strong, loyal guard unit that never routs while its general lives.
- Keep druids as a religious building or great person (judges and priests), not a unit.

### 8. Scythians

**Leader: King Ateas (died 339 BC, aged about 90).** Powerful Scythian king who allied with, then fought, Philip II of Macedon and was killed in battle in Dobruja in 339 BC. Real but obscure, known only from later writers. A fair choice; no better-known Scythian king is securely attested in this window.

**Units**
- Horse archer (horse archer): sound. The defining Scythian unit; Herodotus credited their mounted archery and mobility for defeating Darius I's invasion (513 BC).
- Noble lancer (horseman): reasonable. Scythian nobles fought as heavier cavalry; fine as an elite horseman.
- Kurgan warband (warrior): poor name. A kurgan is a burial mound for the Scythian elite, not a kind of troop.

**Goals**
- Hold the Pontic steppe: grounded (the Royal Scythians' home north of the Black Sea).
- Capture 10 cities' worth of plunder: grounded (Scythians raided Media and the Near East).
- Never lose a battle on the steppe: grounded (Darius I could not force a battle and withdrew).

**Trait idea:** People of the wagon: no fixed cities to lose early; units retreat and draw invaders into exhausting pursuit.
**Agenda idea (Ateas):** Old king's pride: allies with a power for gain but turns on it the moment it asks for loyalty (his break with Philip II).

**Changes to the draft**
- Rename "Kurgan warband" to "Royal Scythian guard" (Herodotus names the Royal Scythians as the ruling tribe) or "Saka foot" (Saka is the Persian name for the steppe peoples). Keep kurgans as a burial wonder or building.

### Minor powers

- **Syracuse** (Siracusa, Sicily): Corinthian colony founded around 734 BC, the most powerful western Greek city under Dionysius I, home of Archimedes, fell to Rome 212 BC. **Cultural** (Archimedes and Greek learning; militaristic would also fit given its wars with Carthage).
- **Massalia** (Marseille, France): founded around 600 BC by Phocaean Greeks, a trading hub with outposts in Spain, Corsica and Liguria. **Mercantile** (its whole existence was trade with Gaul).
- **The Etruscans** (Tuscany, Italy): city league of central Italy whose sea power was broken by Syracuse and Cumae at Cumae (474 BC), then declined through the 4th and 3rd centuries BC. **Religious** (the Romans took augury and religious lore from them). Good for a minor that fades over time.
- **Sparta** (Sparti, Peloponnese, Greece): warrior state built on helot labour, boys trained from age 7, broken as a great power at Leuctra (371 BC). **Militaristic** (gives hoplites).
- **Tyre** (Sur, Lebanon): Phoenician mother city of Carthage, famous for Tyrian purple dye worth more than its weight in gold. **Mercantile**.
- **Rhodes** (Rhodes, Greece): strongest naval power in the Aegean in the later 3rd century BC, policed piracy, built the Colossus after surviving Demetrius' siege (305 to 304 BC). **Maritime**.
- **Judea** (Israel and Palestine): Jewish homeland; the Maccabean revolt (167 BC) against Antiochus IV led to the Hasmonean kingdom. **Religious**.
- **Armenia** (Armenia and eastern Turkey): Persian satrapy, later a kingdom that under Tigranes the Great (ruled 95 to 55 BC) briefly stretched from the Black Sea to the Mediterranean. **Mercantile** (a crossroads between Rome and Parthia; militaristic also fits under Tigranes).
- **Thrace** (Bulgaria and European Turkey): the Odrysian kingdom (founded c. 480 BC by Teres I) was the largest Thracian state; Thrace was the homeland of the peltast. **Militaristic** (gives peltasts).
- **Numidia** (Algeria and Tunisia): Berber kingdom united by Masinissa (c. 238 to 148 BC) after the Second Punic War. **Militaristic** (gives light cavalry). Its cavalry matters because Masinissa's 6,000 or so Numidian horsemen, fighting for Rome at Zama (202 BC), routed Hannibal's cavalry and then struck the rear of his infantry, deciding the battle. In game terms, the side that wins Numidia's friendship should get a real cavalry edge.
- **The Celtiberians** (central Spain, around Soria): Celtic peoples of inland Iberia who resisted Rome until the fall of Numantia (133 BC). **Militaristic** (tough infantry for whoever holds Hispania).

## Sources

- Britannica, Julius Caesar: https://www.britannica.com/biography/Julius-Caesar-Roman-ruler
- Wikipedia, Triarii: https://en.wikipedia.org/wiki/Triarii
- Livius.org, Corvus: https://www.livius.org/articles/concept/corvus/
- Britannica, Battle of Mylae: https://www.britannica.com/event/Battle-of-Mylae
- Wikipedia, Corvus (boarding device): https://en.wikipedia.org/wiki/Corvus_(boarding_device)
- Britannica, Hannibal: https://www.britannica.com/biography/Hannibal-Carthaginian-general-247-183-BCE
- Wikipedia, Sacred Band of Carthage: https://en.wikipedia.org/wiki/Sacred_Band_of_Carthage
- Wikipedia, North African elephant: https://en.wikipedia.org/wiki/North_African_elephant
- Wikipedia, Numidian cavalry: https://en.wikipedia.org/wiki/Numidian_cavalry
- World History Encyclopedia, The Battle of Zama: https://worldhistory.org/article/292/the-battle-of-zama---the-beginning-of-roman-conquest/
- Britannica, Pericles: https://www.britannica.com/summary/Pericles-Athenian-statesman
- Britannica, Pericles, Restoring Athens's preeminence: https://www.britannica.com/biography/Pericles-Athenian-statesman/Restoring-Athenss-preeminence
- World History Encyclopedia, Peltast: https://www.worldhistory.org/Peltast/
- Britannica, Alexander the Great (summary): https://www.Britannica.com/summary/Alexander-the-Great
- World History Encyclopedia, Alexander the Great and the Burning of Persepolis: https://www.worldhistory.org/article/214/alexander-the-great--the-burning-of-persepolis
- World History Encyclopedia, Hypaspist: https://www.worldhistory.org/Hypaspist/
- World History Encyclopedia, The Army of Alexander the Great: https://www.worldhistory.org/article/676/the-macedonian-army-under-alexander-the-great/
- World History Encyclopedia, Pezhetairoi: https://worldhistory.org/Pezhetairoi
- World History Encyclopedia, Cyrus the Great: https://www.worldhistory.org/Cyrus_the_Great/
- Livius.org, Cyrus the Great: https://www.livius.org/articles/person/cyrus-the-great
- Livius.org, Royal Road: https://livius.org/articles/concept/royal-road
- Britannica, Persian Royal Road: https://www.britannica.com/topic/Persian-Royal-Road
- Britannica, History of Persepolis: https://www.britannica.com/place/Persepolis/History
- World History Encyclopedia, Persepolis: https://www.worldhistory.org/persepolis/
- World History Encyclopedia, Persian Immortals: https://www.worldhistory.org/Persian_Immortals/
- Livius.org, Immortals: https://livius.org/articles/concept/immortals
- Encyclopaedia Romana (University of Chicago), Scythed chariots: https://penelope.uchicago.edu/~grout/encyclopaedia_romana/miscellanea/chariots/scythedchariots.html
- Wikipedia, Scythed chariot: https://en.wikipedia.org/wiki/Scythed_chariot
- Wikipedia, Takabara: https://en.wikipedia.org/wiki/Takabara
- Britannica, Cleopatra: https://www.britannica.com/biography/Cleopatra-queen-of-Egypt
- World History Encyclopedia, Cleopatra VII: https://www.worldhistory.org/cleopatra_VII/
- Britannica, Alexandria summary: https://www.britannica.com/summary/Alexandria-Egypt
- Livius.org, 26th Dynasty (Saites): https://www.livius.org/articles/dynasty/26th-dynasty-saites/
- Wikipedia, Battle of Raphia: https://en.wikipedia.org/wiki/Battle_of_Raphia
- Wikipedia, Medjay: https://EN.wikipedia.com/wiki/Medjay
- Britannica, Battle of Alesia: https://www.britannica.com/event/Battle-of-Alesia-52-BCE
- World History Encyclopedia, Vercingetorix: https://www.worldhistory.org/vercingetorix/
- Wikipedia, Gaesatae: https://en.wikipedia.org/wiki/Gaesatae
- World History Encyclopedia, Druid: https://www.worldhistory.org/Druid/
- Britannica, Druid: https://www.britannica.com/topic/Druid
- Caesar, Gallic War 3.22 (Perseids text): https://fgh.perseids.org/read/latinLit/phi0448/phi001/perseus-eng2/3.22-3.25
- World History Encyclopedia, The Sack of Rome by the Gauls, 390 BCE: https://www.worldhistory.org/article/910/the-sack-of-rome-by-the-gauls-390-bce
- Britannica, Ateas: https://www.britannica.com/biography/Ateas
- Wikipedia, Ateas: https://en.wikipedia.org/wiki/Ateas
- World History Encyclopedia, Scythians: https://www.worldhistory.org/scythians/
- World History Encyclopedia, Saka: https://www.worldhistory.org/Saka/
- Livius.org, Herodotus book 4, logos 11 (Darius in Scythia): https://www.livius.org/sources/about/herodotus/herodotos-bk-4-logos-11/
- World History Encyclopedia, Syracuse: https://www.worldhistory.org/Syracuse/
- World History Encyclopedia, Massilia: https://www.worldhistory.org/massilia/
- Wikipedia, Battle of Cumae (474 BC): https://en.wikipedia.org/wiki/Battle_of_Cumae_(474_BC)
- World History Encyclopedia, Sparta: https://worldhistory.org/sparta/
- World History Encyclopedia, Tyre: https://www.worldhistory.org/Tyre/
- World History Encyclopedia, Tyrian Purple: https://www.worldhistory.org/Tyrian_Purple
- World History Encyclopedia, Rhodes: https://worldhistory.org/Rhodes/
- World History Encyclopedia, Colossus of Rhodes: https://www.worldhistory.org/Colossus_of_Rhodes/
- Britannica, Judas Maccabeus: https://www.britannica.com/biography/Judas-Maccabeus
- Britannica, Tigranes II the Great: https://britannica.com/biography/Tigranes-II-the-Great
- Wikipedia, Odrysian kingdom: https://en.wikipedia.org/wiki/Odrysian_kingdom
- Britannica, Masinissa: https://www.britannica.com/biography/Masinissa
- World History Encyclopedia, The Masaesyli and Massylii of Numidia: https://www.worldhistory.org/article/1196/the-masaesyli-and-massylii-of-numidia/
- Britannica, Numantia: https://www.britannica.com/place/Numantia
- Britannica, Celtiberian War: https://www.britannica.com/topic/Celtiberian-War
