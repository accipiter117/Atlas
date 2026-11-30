# East Asia: sources and checks

Historical theatres, phase H7 (docs/THEATRES.md 4.3). This file records what the theatre in
rules/theatre-east-asia uses, what was checked against which sources, and where the first draft
changed because history disagreed. The theatre is built by tools/gen/theatre-east-asia.py; the
300 BC cities are in tools/gen/theatre-east-asia.places.json (positions from their latitude and
longitude, snapped to the map by the same method as Medieval Europe).

The links below came from web searches during the check. The research session could not open
every page, so a few dates are marked as not checked in the notes; if a link has moved, the title
is enough to find it. City coordinates were placed by the researcher, not taken from the sources.

## What the theatre uses

| Civ | Leader | Unique units (replaces) | Period goals |
| --- | --- | --- | --- |
| Qin | Ying Zheng | Qin crossbowman (archer), Qin halberdier (spearman), Qin cavalry (horseman) | Three quarters of Guanzhong and most of Ba and Shu; take Ying; hold most of all seven heartland regions |
| Zhao | King Wuling | Zhao horse archer (archer), Zhao halberdier (spearman), Yanmen garrison (swordsman) | Never lose Handan; take Lingshou and hold the Ordos; win a war against the Xiongnu |
| Chu | King Huai | Chu war chariot (chariot), Chu armoured infantry (swordsman), Yangtze war boat (trireme) | Jianghan and never lose Ying; the most cities at the end; take Xianyang |
| Qi | King Min | Jiji (swordsman), Qi crossbowman (archer), Fire oxen (chariot) | Three quarters of Shandong; take Shangqiu and never lose Linzi; a wonder and the most gold at the end |
| Wei | King Xiang of Wei | Wu Zu (swordsman), Wei chariot (chariot), Dyke engineers (catapult) | Never lose Daliang; Liang and Anyi; win fifteen battles |
| Hann | King Xiang of Hann | Hann crossbowman (archer), Hann swordsman (swordsman), Shangdang scout (scout) | Never lose Xinzheng; take Luoyang; win a war against Qin |
| Yan | King Zhao of Yan | Yan border cavalry (horseman), Liaodong wall garrison (spearman), Yue Yi's assault troops (swordsman) | Youyan and Liaodong; the eastern steppe; take Linzi |
| The Xiongnu | Modu Chanyu | Steppe horse archer (archer), Noble lancer (horseman), Steppe raider (scout) | The Ordos and the Yin Mountains; take three cities; win fifteen battles |
| Gojoseon | King Jun | Bronze dagger warrior (warrior), Yemaek archer (archer), Hill fort militia (spearman) | Never lose Wanggeom; two trade routes; Liaodong and Liaoxi |
| Wa | Himiko | Bronze spearman (spearman), Moated village guard (warrior), Sea canoe (trireme) | Kyushu and never lose Yoshinogari; western Honshu and Kinai; southern Korea |

Minor powers: Zhongshan, the Yemaek and the Qiang (militaristic), Song and Dian (mercantile),
Lu (cultural), the Zhou royal domain at Luoyang (religious) and the Yue peoples (maritime).

The heartland (the unification rule): Guanzhong, Handan and Taiyuan, Jianghan, Shandong, Liang,
Yingchuan and Youyan, the home regions of the seven Warring States. The first civ to hold more
than half of each becomes an empire: Qin becomes the Qin Dynasty, any other civ Great (its name),
with a free wildcard policy slot.

## Where the first draft changed

- **The state of Han is spelt Hann.** It has nothing to do with the Han dynasty of Liu Bang
  (206 BC to AD 220); "Hann" keeps a Hann victory from reading like the Han dynasty.
- **Leaders who were dead by 300 BC were replaced:** King Min for Qi (King Xuan died in 301 BC),
  King Xiang for Wei (King Hui died in 319 BC) and King Xiang for Hann (King Xuanhui died in 312 BC).
- **Leaders from later in the period were kept, as in Medieval Europe,** because each is the
  defining figure of his or her people: Ying Zheng (king 246 BC, First Emperor 221 BC), Modu
  (chanyu 209 to 174 BC), Jun of Gojoseon (about 220 to 194 BC) and Himiko (envoys to Wei in AD
  238 or 239, after the end of the game).
- **The steppe civ is the Xiongnu,** named for the confederacy that rules the steppe for most of
  the period. In 300 BC the steppe near the Ordos was held by the Linhu and Loufan, so its two
  starting camps carry their names.
- **Luoyang is a neutral city,** the last royal domain of the Zhou kings (taken by Qin in 256 BC),
  not a Hann city.
- **Zhongshan is alive but doomed:** Zhao attacked it almost every year from 307 BC and Lingshou
  fell in 296 BC, hence Zhao's early goal to take it.
- **Gojoseon's "hold the Korean peninsula" became "Liaodong and Liaoxi",** the lands it lost to
  Yan about 300 BC; the south of the peninsula was a separate people (Jin).
- **Wa's "never lose Yamatai" became "never lose Yoshinogari",** since no city called Yamatai
  existed in 300 BC and its site is disputed.
- **Buyeo was not yet founded,** so the minor power in Manchuria is the Yemaek, the people it grew from.
- **Two minor powers were added:** Song (destroyed by Qi in 286 BC, Qi's middle goal) and Lu, the
  state of Confucius, whose city Qufu is the holy city of the Ru teaching at the start.
- **There is no year 0.** The game counts 4 BC, then AD 1; with 4 years a turn the last turn falls
  in AD 217, the nearest turn to the fall of the Han dynasty in AD 220.

## Sources

- Warring States (Britannica): https://www.britannica.com/event/Warring-States
- Warring States Period (World History Encyclopedia): https://www.worldhistory.org/warring_states_period/
- Great Wall of China (Britannica): https://britannica.com/topic/Great-Wall-of-China/Introduction
- Xianyang (Britannica): https://www.britannica.com/place/Xianyang
- Handan (Britannica): https://www.britannica.com/place/Handan-China
- Han dynasty (Britannica): https://www.britannica.com/topic/history-of-China/The-Han-dynasty
- Han dynasty summary (Britannica): https://www.britannica.com/summary/Han-dynasty
- Yayoi period (Britannica, Japan): https://www.britannica.com/place/Japan/The-Yayoi-period-c-300-bce-c-250-ce
- Yayoi culture (Britannica): https://www.britannica.com/topic/Yayoi-culture
- Yayoi culture (Metropolitan Museum of Art): https://www.metmuseum.org/essays/yayoi-culture-ca-4th-century-b-c-3rd-century-a-d
- Map geography: Natural Earth (public domain), https://www.naturalearthdata.com
