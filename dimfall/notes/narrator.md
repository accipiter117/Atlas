# Dimfall: the narrator, and choices about his story

The log of what has been decided, so later work (more lines, other voices, other maps, the intro mission) stays consistent. Add to it, with a date, whenever something is settled.

**Spoilers:** Matthew has not found every set piece and does not want them described. Never mention the lines marked `spoiler` in `narration.json`, or `suno/take-10.txt`, in a reply to him.

## Who he is (Matthew, 29 Dec 2026)

- The player's character, thinking to himself in the first person. The main influence is the tired inner voice of film noir and future-noir detectives. An early plan leaned too much on Metro, and Matthew asked to move away from that.
- A drifter who takes work as a bounty hunter, scavenger, messenger and whatever else comes up.
- An orphan. He grew up either in the gutters of a hive city or somewhere rural and hostile. **Not decided.** Lines must fit both.
- He has earned a kind of freedom by being good at making money, but never gets clear of danger, oppression or pollution.
- His past is not decided yet. Keep any mention of it open and vague. Later maps will be other planets, and he will compare them with his own life once he has a past.
- He does not know which planet he is on. He was dumped here, has heard three names for it and has stopped asking. The game never settles it.

## The wider world

- Ruled by planet-sized empires, techno-feudal corporations, the odd alien faction and intergalactic crime syndicates. He treats them like weather: always overhead, never his to change.

## Planned

- **Intro mission, used as the tutorial:** he has just lost all his gear, barely got away with his life, and been dumped on a new planet to start again from nothing.
- **Other maps:** other planets.
- **Other voices:** the radio voice on arrival is the likely next one. It is somebody else speaking to him, not the narrator.

## Voice and style

- Low, worn, British, in his 40s.
- Swears properly, but only now and then, so that it lands.
- Getting in and out: a short paragraph. Set pieces: 2 to 3 lines. Everything else: 1 to 2 sentences.
- Dry, observant, plain words. No long explanations and no speeches. No em or en dashes.
- He thinks it, so enemies never hear it. He should stay quiet during a fight, and should not repeat himself in one trip.
- Loot lists, prices and kill counts stay as written text on the screen.

## The lines

- `narration.json` holds every line: its id, the Suno take it is in, its place in that take, when it plays, and the words.
- `suno/take-1.txt` to `take-10.txt` are the same lines, ready to paste.
- 150 lines: 15 going in, 34 getting out (29 for the ways out, 5 for losing everything), 29 on loot, 31 on things he sees, 28 for anywhere, 13 set pieces.
- Lines with the id `any-odd` are for new hidden moments that do not have a line of their own yet.
- **Not in the game yet.** It still shows the older second-person text.

## Recording on Suno

- Matthew has a limited number of downloads a month, so many lines go into one take, and the download is cut up afterwards.
- Keep each take under about 3,900 characters. Take 1 (3,761) came out at 7 minutes 30, and Suno stops at about 8.
- Use **Speech**, not Songs (Create, Speech, Advanced). It reads a script word for word, so the takes hold no square bracket tags. Paragraphs are split by a blank line only.
- Settings: Vocal Gender male, Background music off, Variety on Exact style. Paste the same tone text every time, because Speech cannot save a voice and the narrator can change between takes.
- Tone box:

> A British man in his 40s from the north of England, talking quietly to himself. Low, worn, gravelly voice, close to the microphone. Dry, tired and wry. Steady, unhurried, everyday speech. Understated, never theatrical. Same man, same accent throughout. A plain audiobook reading by one person, straight through from the first word to the last, with only short breaths between paragraphs.

- **Learning:** the first try had two-second gaps marked with dots, and a tone text that mentioned film noir and "no music". Music came in at the first gap. So: no long gaps, and no mention of films, scores or music at all.
- Keep each take under about 3,900 characters. Take 1 (3,761) came out at 7 minutes 30, and Suno stops at about 8.

## When the recordings arrive

1. Split at the silences and match the clips to `narration.json` by take and place.
2. Check that the number of clips matches the number of lines before naming anything.
3. Trim, even out the volume and save as small audio files.
4. Matthew listens to the parts he already knows. Claude cannot judge the sound.
5. Change the text on the screen to match what is spoken.

## Log

- **29 Dec 2026:** narrator chosen as the first voice. All of the above decided, and the first 150 lines written. The numbers and wording are Claude's, to be changed freely.
- **29 Dec 2026:** switched from Suno's song page to its Speech page (Matthew has Suno Pro).
- **29 Dec 2026:** take 1 recorded and cut into 15 lines (`audio/narration/`, named by line id). Suno stores the start time of every paragraph inside the m4a, and `dev/voice/cut.py` uses it. He left about two seconds between sentences and sometimes stopped mid-phrase, so the pauses are shortened by what the punctuation calls for. **Ask for the m4a from Suno, not an mp3 or wav**, to keep the timings.
- **29 Dec 2026:** take 2 recorded and cut (15 lines). Suno skipped the end of `out-boat-2` ("but in the old stories you're dead") and probably the first word of `in-night-1` ("Night"), so both lines now read without them. Suno's stored start times can be a third of a second late, so cuts are made where the voice starts. Run `dev/voice/rate.py` on each take: it lists words with no sound under them.
- **29 Dec 2026:** Matthew heard that the first boat line lost its last words and the second began with them. Suno's paragraph marks are its own estimate and one was 1.4 seconds out. **Always run `dev/voice/hear.py`** on a new take: it works out which words each stretch of sound holds without using Suno's marks. Correct a wrong mark in `OV` in `cut.py`.
- **29 Dec 2026, correction by Matthew's ear:** the short sound at 187.0 in take 2 is something like "hmm, money", and "Black water" was never spoken. He is happy with the audio as cut: `out-boat-1` ends on "in the dark", and `out-boat-2` is written as he hears it, "Hmm, money, and hardly a sound on it." When a short phrase at a join is doubtful, ask him to listen before moving it.
- **29 Dec 2026:** take 3 came back with music twice, in one long piece. Split into two halves (3A, and 3B which is take 7 in `narration.json`), with a calm first line and a plainer tone text (now the one above), it came back clean first time. **Use halves of about 1,900 characters from now on.** `dev/voice/hear2.py` lists phrases never heard.
- **30 Dec 2026:** take 4 recorded in two halves (4B is take 8 in `narration.json`) and cut into 40 lines. Suno left out the whole "A record" line, now moved to take 5B, and the end of the snow globe line, now shortened. Heavy breathing is cut out by hand through `DROP` in `cut.py`. The voice has been getting lower: median pitch 90 Hz in take 1, 80 in take 3, 70 to 74 in take 4. Remaining: 5A (take 5), 5B (take 9), 6A (take 6), 6B (take 10, spoilers).
- **30 Dec 2026:** take 5 recorded in two halves (5B is take 9) and cut into 32 lines, nothing skipped. Pitch matches take 4 (71 to 73 Hz). Only 6A (take 6) and 6B (take 10, spoilers) are left.
- **30 Dec 2026:** take 6 recorded in two halves (6B is take 10, spoilers). **All 150 lines now have a clip.** Dropped here: "Please" in `any-kill-4`, "Right" in `any-odd-3`, two words in `set-till-1`; `any-odd-1` is doubtful. `suno/pickups.txt` is one optional take that repairs every dropped word so far. Pitch by take: 90, 90, 80, 72, 72, then 71 (6A) and 84 (6B). Not in the game yet.
- **30 Dec 2026, Matthew listened to the doubtful lines:** he is happy that all takes sound like the same man. Text changed to match what is said in `any-odd-1`, `loot-body-1`, `loot-food-1`, `out-choke-1`, `see-walker-1` and `any-home-2`. Pauses and loudness repaired in six clips (`GAIN`, `SPLIT` and `PAUSE` in `cut.py`). He hears a slight lisp on "Somebody" in `see-men-3`, left as it is.
- **Mask voice, his idea:** a second version of every line as heard from inside the helmet and mask. `maskvoice.js` (now in the game folder) makes it live from the same clips, so the game needs no second set of files. Strength still to be chosen (light 0.2, medium 0.55, heavy 1).
- **30 Dec 2026:** mask voice strength is **medium (0.55)**. It must change live, as he opens or closes his mask or fits a gas mask, even in the middle of a line. `see-men-3` is cut shorter, to "Somebody told him that uniform made him. Poor sod.", because "something" could not be made out and borrowed words sounded dubbed in. **Learning:** cutting a line shorter beats dubbing a word. All 150 lines are now approved.

## In the game (live 30 Dec 2026)
- `narrator.js` does all of it, `lines.js` holds the words and when each sentence starts (made by `dev/voice/timing.py`), `maskvoice.js`
  is the mask. The rest of the game only calls `HIM.going`, `HIM.after`, `HIM.ready`, `HIM.woke` and `HIM.ended`, all in main.js.
- Everything else he notices for himself, by looking at the game four times a second. He keeps quiet for about 45 seconds or more
  between remarks, never says a line twice in a trip, and picks the one he has gone longest without (kept in the save as `Own.him`).
- Stealth: nothing he says is a noise in the world, and the world is never turned down while he speaks, so footsteps stay as clear.
  He does not make idle remarks with anybody near, and any warning or fight cuts him off.
- Mask: medium (0.55). A gas mask, half mask or shut helmet muffles him, a scarf only softens him. It follows the visor mid-line.
- The radio waits until he has finished on the way in.
- `see-planet-1` plays when he looks at the ringed planet (yaw about 0.65) in clear air.
- Check with `python3 dimfall/dev/narrator.py` (a couple of minutes).
- Merging: keep `HIM.` calls in `go`, `finish` and the waking line in main.js, and the three script tags before main.js.

## Subtitles and pictures (30 Dec 2026)
- `lines.js` now holds one-row subtitles with the time of every word. `narrator.js` types them, at most a couple of words ahead of the
  voice. While the world loads the page is too busy to type, so each letter is given its own start time and the browser does the rest.
- `stills.js` picks the picture. Take new ones with `dev/stills.py` and `dev/scenes/stills.json`, save them as `stills/<weather>-<n>.webp`
  and count them in `HAVE`. Never photograph a hidden moment.
