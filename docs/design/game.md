# 遊び、操作、夜の表示、絵の設計

> この設計書は、改修を始めるときに決めた約束と数値です（英語）。作るあいだに変わった所もあります。**コードと食い違うときは、コードが正しいとみなしてください。**
> 「(prototype)」は、手元に残っていない試作を指します。

## 1. The release and its first ten minutes

**Pitch.** Light writes the way, darkness shows the beads, and every fire you light at a crossing answers you and calls something. The blind walk through 87 look-alike rooms becomes a chain of questions with a price: light the lantern or not, look with the torch or without it, shut the door or keep running. Enemies become events with a beginning, a face, a run, a search and a turning away, conducted so that it is never empty for long and never a pile-up. Hands answer at once on pad, mouse and glass: doors give way to a running body, one press looks behind, nothing on screen speaks unless something changed. And the shrine is finally lit: warm pools, blue-grey dark, lamps running towards you across the boards, nine places with nine palettes, at a fraction of today's draw calls and without a single shader built during play.

**First night, normal, 祭殿回廊** (times from the simulated run with this rule set [s], widened for a human):

| time | what happens | what is taught |
|---|---|---|
| 0:00 | The painted title. One press on 「はじめる」. The mouse is captured in that press. | – |
| 0:02 | The veil: the same picture, nine lanterns lighting one after another with the real progress, three prologue lines. Below, small: a mark that should be just visible (brightness), 「閃光を弱める」, 「文字の大きさ」. | comfort, without an extra screen |
| ~0:08 | The corridor appears, still. 「動けば、始まる」. The first input starts the night. | – |
| 0:10 | Warm pool, dark stretch, warm pool; 14 m ahead a tall unlit lantern stands at the crossing. On screen: a thin strip with 北, a dim row of empty beads, the dim dock. | move, look |
| 0:16 | 「[E] 火を移す」. 1.2 s. Three blue flames stand up and lean north-west; a tail of blue light falls across the floor. 「わの辻。青が三つ、襖の奥に」, then once: 「火は影も呼ぶ。長居はするな」. The strip and the map keep the reading. | lantern |
| 0:25 | First paper door within 7 m: 「[F] 灯りを消せ。勾玉は襖に滲む」. Torch off, the eye adapts, one door breathes blue at its foot. | darkness |
| 0:35 | First bead. The row lights, the 鳥居 appears on the strip. The room's own lamp gutters out behind you. | altar |
| 1:20 | A figure crosses the lit stretch by the lantern you left. If it notices: it stops, turns its pale part to you, holds, runs. | hide / chase |
| 1:25 | You go through a paper door with the shoulder, press once behind you: it shuts. A glance over the shoulder; a corner; torch off, stand still. It comes to the door, opens it, looks left and right, drops its head and walks away. The heart slows over six seconds. | doors, giving up |
| 2:00 | 「[M] 絵図。歩いた道は墨になる」. The rubbing shows gold dots where you have not been. | map |
| 3:00 | The bell's reverberation. 「鐘の余韻。離れろ あと24m」 counts down as you walk. 3:12 the toll: lamps dip and recover, five of a hundred stay dark. | bell |
| ~4:30 | Two blue beads and an altar 230 m away on average: go and offer now (safe, a pact), or carry on. Offering lights candles; the altar asks: 閂 or 形代 or nothing. | offering, pact |
| 6:00 | A note: 「余白に一字『ら』。金の眠る辻か」. Gold must be taken by hand, starts the finale, and is now really guarded. | the short road |
| 8–10 | Sixth bead. Everything stops; three tolls; every lantern you lit wakes again and leans home. Six seconds, then 憎悪 or 憤怒. | finale |
| 9–14 | The altar, nine candles, three breaths; on two of them the pursuer kneels. The gate opens; one more step. Rank, one sentence on what to try next, 「同じ夜をもう一度」. | – |

---

## 2. Game design

### 2.1 Vocabulary (binding for every string)
影 (never 敵・追手・異形) · 閃光 (not バースト/フラッシュ) · 時止め (not 時間停止) · 灯り (not フラッシュライト) · 道具 · 鈴 · 御札 · 鏡 · 気配 (not 警戒度) · 走る (not ダッシュ) · 屈む · 辻行灯 · 絵図 · 勾玉 青/赤/金 · 封門 · 輪 · 囚われた · 契り · 振り向く / 背後. Button names appear only as glyph placeholders `[use]`, `[light]` …, never as 〇 or a letter in copy. No emoji.

### 2.2 Values per mode

| | normal | hard | nightmare | module |
|---|---|---|---|---|
| masks that may answer noise at once (attention) | 2 | 3 | 4 | attention.ts |
| first encounter / quiet beat / second sweeper after | 35 / 20 / +12 s | 28 / 14 / +10 | 20 / 10 / +8 | encounter-director.ts |
| relief after a glimpse / an escape / a capture | 12 / 30 / 45 s | 8 / 22 / 35 | 5 / 15 / 25 | 〃 |
| sweeper reach (path) / minimum distance | 170 / 32 m | 180 / 32 | 190 / 28 | 〃 |
| startle base | .55 s | .40 | .28 | enemy-manner.ts |
| trace hops after sight is lost | 1 | 2 | 3 | 〃 |
| clock added by a capture / calm after it | .25 / 45 s | .35 / 35 | .45 / 25 | night-clock.ts |
| toll, hunters, sleepers, notice rules, stamina | unchanged | unchanged | unchanged | – |

Gallery: no enemies, no bell, no pacts, all crossing lanterns lit from the start (calling nothing), map fully inked, gold by contact, no dead lamps, `nights` not counted.

### 2.3 Districts and 辻行灯 (crossing lanterns)
**Names.** `KANA='いろはにほへとちりぬるをわかよたれそつねならむうゐ'`, sector index row·5+col from the north-west. The spawn's district is わ. A position's district = the sector whose rectangle contains its cell, otherwise the sector with the nearest centre.

**Colour of a district** by `sector.kind`: hall, passage, stone → 青; yokocho → 金; every other kind → 赤. This is already true of the bead placement and is now said aloud: 「青は青い辻の襖の奥、赤は赤い辻、金は横丁に眠る」.

**Sites.** One lantern per ground sector, 25; none upstairs. Cell: among the navigation nodes of that sector outside rooms with ≥ 3 neighbours, the one nearest the sector's centre (ties: smaller x, then z). In all nine stages this exists for all 25 sectors, is the exact centre in 223 of 225, and lies ≥ 12.8 m from any door [m]. It stands in the first free corner of the cell, order NE, NW, SE, SW (north = −z), offset 1.55, 1.45, 1.35, 1.25 m; free = a .48 m square overlaps no obstacle, frame, rail or furniture. Body .44 × .44 × 1.25 m with collision.

**Lighting.** Prompt within 2.4 m, within 60° of the view, same floor, clear line. One press starts 1.2 s [tune ≤ 2.0]. For the first .3 s input is ignored; afterwards a move input > .3, a run, a hit or a chase start cancels at no cost. Progress shows as a ring on the prompt and on the touch button. States: `unlit → lighting → lit`, `lit → snuffed → lighting`, `homeward` (finale).

**Reading, two rules.** *The number of flames is the number of untaken beads of this district's colour in this district* (0–4); with none, one small colourless flame. *All flames lean 35° in one of eight directions toward the nearest untaken bead of that colour outside the district* (straight distance, ties by id), with a 2.2 m tail of light on the floor that way. Remaining ones only upstairs: the flame stands tall. None left anywhere: upright. Dropped beads are not counted. Flames are live.

**What it writes.** The district's corridors, door ticks and the avenues to linked districts go onto the 絵図 in thin ink, with their kana and colour.

**Price.** On live time `enemies.hear(site, 0, {radius:120·[1,1.2,1.45][phase], limit:1, budget, cause:'fire', sameFloor:true, branches:1, search:max(16, d/3.3+10)·difficulty.search})`. 哭面 ignores fire (`errorWeep` radius 0). With a comparable reach nobody came in 6 of 40 tries, otherwise one patrol arrived after 19–38 s [s]: time for two doors, not for standing about. Nothing on screen says that someone comes. Standing by the flame makes you visible (§2.5).

**Snuffing.** An awake, unstunned mask within 2.6 m for 2 s of live time puts it out: no sound, no message, no change on the map. You see it only by looking.

**Homeward.** At the omen every lantern lit during the run burns again, colourless, in order of distance, .15 s apart, and leans along the *walking* way to the altar (breadth-first tree on the ground graph, direction to the fifth cell ahead). In the finale an unlit lantern takes fire in .3 s, also while running, and calls nobody. A capture that ends the finale restores the bead readings. 「灯した火が、帰り道を指す」.

### 2.4 絵図 (the map)
Per floor a 93×93 cell sheet (`cellIndex` from −46), three states per cell: blank, thin (seen), dark (walked). Evaluated only when cell, floor or torch changes.
- Your cell is dark; entering a room makes the whole room dark.
- Straight lines N, E, S, W: 6 cells with the torch, 3 without, stopping at walls and closed doors: thin.
- A lit lantern copies its district and the avenues to linked crossings: thin.
- **Gold dot** (diamond, ≥ 5 px) on every seen edge that leads into a blank cell, including closed doors. A room read as empty in the dark (§2.5) becomes thin and so loses its dots. That is the whole answer to "where have I not been".
- Red-coloured cells are hatched as well as tinted (colour vision).
- Marks: lantern (kana, one dot per flame, a stroke in the leaning direction), stairs, altar once seen within 24 m in a clear line, beads/tools/mirrors/notes seen but not taken, the dropped bundle, the 24 m circle around the bell's warned spot until that hunt ends, note clues.
- **Never:** masks, sleepers, hunts, who answers a lantern, that a burning lantern was snuffed (until you see it dark), beads neither seen nor sensed. `marks()` has no enemy field in its type.
- Carried: heading-up with a fixed 北 tick, 37 cells wide, time runs, you can walk; a sprint, a chase start or a card folds it. It never takes touches. While open the torch is drawn at 60 %. In nightmare it opens only while the torch is on and folds when it goes out: the mirror image of the 鳥居 mark, which there needs darkness.
- Pause: north-up, whole floor, floor switch, 「11 / 87 室」 (ground floor only).

### 2.5 Darkness and light on the player
**Exposure** (one value, computed once per step): `torch` = 1 (torch on or running), `lamp` = .3 (torch off, a burning lamp or flame within 2.5 m horizontally, same floor, clear line), else 0. Ordinary masks see a visitor with exposure > 0; sight and near range are multiplied by it. 泥這い and 逆面 react to the torch only. Crouch factors stay.

**Eyes.** `eyes` rises linearly 0 → 1 over 1.5 s while exposure is 0, falls to 0 in .15 s otherwise. It drives the screen's dark adaptation (exposure ×1.22 at 1) and the beads' inner light; there is no other adaptation.

**勾玉は襖に滲む.** Each closed door of a room that holds an untaken or dropped bead glows in that bead's colour: `strength = eyes · clamp((10−d)/3,0,1) · (1−min(1,open/.3))`, d = metres to the door. All doors of the room glow.
**Reading a room:** a door within 7 m, ≤ 60° off the view, clear line, `eyes ≥ .9`, for .6 s → the room is read: a glow puts a bead mark in the room on the map, no glow makes the room thin. Once per change.
Cost: you map 3 cells instead of 6, see masks late, and moving within 2.4 / 3 / 3.6 m of one is felt (existing rule). No new input.

### 2.6 Lamps that go out
Stream `seed^0x1a4b7`. Before the bake a share of lanterns is dead: 祭殿 .10, 外縁 .08, 霧嶺 .10, パラレル .08, 深淵 .16, オーケストラ .14, サーカス .08, エラー .14, ホテル .08; omen 新月 +.08. Each toll puts out another 5 % of all lamps in the seeded order, up to .25 in total (.32 in 深淵, オーケストラ, エラー). Taking a bead inside a room puts out that room's nearest lamp.
Rules: every walkable cell stays within 5 steps (20 m) of a burning lamp in every state; never within 10 m of spawn, altar, stairs or a crossing lantern. At a toll at most three lamps in view gutter for 1.6 s and die; the rest die only while the player cannot see them, at most one per .15 s.
**Breath**, one factor for all lamps, the visible form of the bell: warning 1 → .72 over 12 s with a ±.06 swell of 3 s; toll dips to .35 in .4 s and recovers in 2.5 s; afterwards 1 / .94 / .86 by phase; finale .80 ± .08 at .5 Hz. Constant during 時止め. Reduced motion: no swell.
Paper tells the truth: a shade glows as much as its lamp burns; dead = dark paper.

### 2.7 Beads
- Counts, places and the 6/2/1 requirement are unchanged. One press at the altar offers everything held (`goal.offer` is repeated until it returns nothing), one cue.
- **Gold is taken by hand**: within 1.7 m, facing (dot ≥ .3, under .6 m always), clear line: 「金の勾玉を取る」, small 「取れば、最後の夜が始まる」. Contact alone says once per run 「金は、手を伸ばして取れ」. By contact only in the gallery, when the gold is a dropped one, or once a finale has begun.
- **Its guard is there.** The pursuer's home = the ground node whose path distance from the gold is nearest 16 m within 12–24 m, ≥ 30 m from the spawn, ≥ 24 m from the altar; ties farthest from the spawn; the old rule only if none exists (none missing in 9 stages × 3–10 seeds [m]). It gives up a chase and turns home when it is more than 44 m from home; its patrol targets lie within 44 m of path.
- **Notes point.** First note found: the district of the untaken gold. Second and third: the district of the untaken red nearest that note, not named before. If that colour is gone, the other. A kana on the card, 「余白に一字『ら』。金の眠る辻か」 / 「余白に一字『れ』。赤の眠る辻か」, and on the map. Nothing left: no line.
- Surplus beads carried through the gate are counted automatically with the existing score; the manual offering keeps working but is no longer advertised.

### 2.8 Doors answer the body (sliding doors; hinged hotel doors keep the button)
Terms: wish = intended world velocity; ahead = wish·n; gap = distance to the leaf plane − .55 m; t = sideways offset where the path meets the plane.
1. **体当たり.** |wish| ≥ 6, ahead/|wish| ≥ .5, gap/ahead ≤ .15 s + dt, |t| < 1.3, no wall between → opens at 8 /s (passable after .115 s). Loud: `hear(scale 1.35·runHearing, cause 'door')`.
2. **押し開け.** |wish| > .3, ahead/|wish| ≥ .64, gap ≤ .16, |t| < 1.2, held .16 s → opens at 2 /s (crouched 1.2). Silent.
3. **後ろ手に閉める.** After crossing the plane of an open leaf it is "behind" for 1.2 s while ≤ 3.6 m away. It shuts once you are > .74 m past, if 使う is held while crossing or within .35 s after, or is pressed now and nothing else has focus. Walking: 2 /s, silent. Sprinting: 6 /s, as loud as a step, and your sprint drops to 55 % for .30 s. A mask within .6 m of the plane: the leaf does not move, no slow-down.
4. A 使う press with nothing in focus is kept 200 ms and retried each step, then forgotten without a word. While sprinting an open door ahead is not closed in your face; the prompt reads 「閉める」 from 5.4 m before to 1.2 s after crossing so that touch players can hold it.
5. Reach 3.4 + .22·ahead m, view ≤ 60° or closer than 1.4 m, lowest dist·(1+1.6(1−cos)).
Target: one shut door is worth 8–10 m, never the end of a hunt (§2.18). Finale pursuers reopen in .18 / .12 s.

### 2.9 Masks
**Attention.** All noise goes through `Enemies.hear`. Steps, burst doors, slams, lantern fire, thrown bells and an open door under 閂 pass `budget` = attention of the mode (1 while the director is in relief). Masks already answering keep their place and are updated first; only free places are filled, nearest first, same floor. Bell hunters (`hunt`) and direct sightings are not limited. Without `budget`, `hear` behaves exactly as today.

**Director.** Once per live second push the 24 m sector centre of the visitor into a ring buffer; it may read only A = 12 s old and B = 24 s old. It only ever tells an existing, free, awake patrol to walk to an existing patrol stop: no spawns, no draws, no cue, nothing on the HUD.
`quiet` (clock q) → at the beat of §2.2, timed by *arrival* (q + max(0, path−56)/4.6 ≥ T), the free mask with the smallest path distance ≤ reach (+2 m per second overdue) and ≥ minimum distance from A gets the stop nearest A; a second one after +second. Within 56 m of A it crosses: the stop not yet visited by A minimising |d−36| − 32·cos(stop−A, A−B) + .08·own distance, 12 ≤ d ≤ 72, **minus 12 if the straight line to it from the mask crosses a cell with lamp level ≥ .15** (so that it shows itself in light); then alternates with the stop nearest A. Pace 4.6 m/s while > 24 m from its stop. Order life 150 s.
`contact` when a chase or trace runs, an alert ≥ .35 exists, or an awake mask is in clear line within 28 m for 1 s in total. Ends after 2 s without. `relief` for the times of §2.2: all orders dropped, every free mask within 60 m of A sent to a least-visited stop > 72 m from A and < 140 m from itself, attention 1, `night.rest(relief)` after an escape. During warning and hunt its clocks pause. First night: first beat not before 70 s. Off in gallery, time stop, rides, finale.
Hotel: pace 1.45, reach 54 m.
Effect in simulation (with the chase below) [s]: first sight 186 → 81 s, share of play in empty stretches ≥ 90 s 38 → 13 %, four or more masks converging 25 → 2 %.

**A chase has a shape** (`enemy-manner.ts`; never for the finale pair; off by default in the class, on in the world):
- *見得 startle*: on patrol → chase, unless the same mask lost you < 3 s ago: stands facing you (8 rad/s) for min(1.1, base + .09·max(0, 8−d)) s. No movement, no capture. The chase cue starts with it. The enemy crew's last warning pose is this pose, held longer.
- *追い込み trace*: .65 s after sight broke it runs at .8× its chase speed to the last seen point, then hops (≤ 2 cells) to the neighbour best aligned with your last seen direction (cos > .3, then > .6), at most 5 s.
- *捜し search*: existing branches, at least 9 s; at each stop it stands 1.4 s and sweeps ±50°, sight included.
- *諦め give up*: 2.0 s standing, head down, cannot notice; then a stop 48–90 m away.
Trace counts as chasing for HUD, clock and escapes. Counters: break sight twice; dark and still while it passes; flash during the pose.

**Roster** (id 0–11): normal, listener, watcher, *listener (2F)*, danger, stalker, fox, *watcher (3F)*, mire, warden, *normal (2F)*, *pilgrim (3F)*: eight different masks on the ground instead of five. Homes, floors, sleepers unchanged. Stage rosters unchanged.
**Chase speed** = min(cap, base·max(.9, area speed)·difficulty): normal 8.7, danger 8.9, listener 8.3, watcher 8.0, stalker 8.9, mire 7.6, warden 7.3, fox 8.8, pilgrim 8.9, parallax 8.7, crusher 8.9, 逆面 8.6, 哭面 8.9. The 横丁 ×1.3 and the hidden burden ×1.18 are removed (sight and speed).
**From behind**: a visitor outside the cone is seen only within 3 m (today near sight works all round, up to 11.5 m in red, with instant chase). `litFillRate` keeps its near range inside the cone.
**泥這い / 逆面**: lose you .25 s after the torch goes out instead of .65.
Everything else about kinds (listening rhythm, signalling, following, flanking) belongs to the enemy crew.

### 2.10 Honest threat
HUD, heartbeat, screen edge and haptics read `KnownThreat` and nothing else.
- Chase or trace: always shown. Distance true while the line is clear or was clear < 1.5 s ago, then the last known one, never below 10 m (14 if never known).
- Search: only if the searcher is in view (±.75 rad, clear line, ≤ 28 m), or it is the mask that chased you, for 12 s, level .30·(1−t/12), without a distance.
- Noticing: `noticeLevel` as today (already in view only).
- After a threat the pressure decays with exp(−dt/2.5 s) and snaps to 0 below .01; at once on time stop, stun, capture, finale start.
- The count of sleeping masks leaves the pause menu.

### 2.11 Bell and capture
Clock unchanged except §2.2, `rest(seconds)`, and first night: no warning before 180 s.
Capture: beads and tools as today; one `runRandom()` draw as today. Waking point: free ground node ≥ 24 m from the capture, ≥ 48 m from every awake home, no clear line shorter than 110 m from any such home; with a dropped bundle 40–160 m of path from it; blue areas if ≥ 12 candidates remain. Empty list: drop the bundle rule, then the line rule, then 48 → 36 → 24, then the farthest node. A second capture within 180 s adds 15 s of calm, a third 30 (not in nightmare; never shown).
Why you were caught is told once per cause and twice at most (§2.16).

### 2.12 Finale and rite
**憤怒**: windup .70 s at 1.1 m/s, rush 1.35 at 16.2, recovery 1.0 at 5.4 (mean 9.2 against a 9.2 sprint; today 7.2 and never a threat).
**憎悪**: its pressure clock rises 1 s per s only while near (< 14 m, or < 40 m in clear line). Otherwise it cruises at clock 6 (9.6 m/s): below 6 the clock rises at 2 /s; above 6 it holds 1.5 s after the line broke, then falls 1.5 /s to 6. Ring scale .45 (憤怒 unchanged).
**Flash** stuns a finale pursuer 4 s (ordinary masks 9; wards unchanged).
**Rite**: the unlocking offering rings the altar bell and calls the pursuer: ×1.6 speed while it is > 20 m from the altar. Eight seconds inside 7 m, in three breaths of 8/3 s. At the end of breaths one and two the bell sounds, and the pursuer, if inside the ring, kneels 1.2 s. The third opens the gate. Leaving the ring or stopping time pauses, nothing decays.
Simulated without tools [s]: today 憎悪 catches 6 of 6 and 憤怒 0 of 5; with these values 5 of 11 and 5 of 9, arriving 3.3–4.1 s into the rite. **Accept only when ≥ 30 seeds per kind keep the two rates within 20 points.**

### 2.13 契り (pacts)
Asked when an offering brings 青 to ≥ 2 for the first time, or 赤 to ≥ 1 for the first time, unless it unlocks the gate; never in a finale or the gallery. At most one per colour; both in one press ask twice, blue first. A pact lasts the run and survives capture. World and clock stand still while the cards are open.

| | 授 (gives) | 代 (costs) | numbers |
|---|---|---|---|
| 青 **閂** `bolt` | 閉めた襖が、影を四秒半とめる | 開け放した襖は、影を呼ぶ | chase door delay .8 → 4.5 s, patrol 1.5 → 4.5, finale unchanged; a door you opened, still open after 8 live s with you ≥ 8 m away, calls one mask within 60 m (budget, cause 'door'), once per opening |
| 青 **形代** `doll` | 次に囚われても、何も落とさず祭壇で目覚める | いま、線香が六割燃える | clock +.60 (cap .95, 10 s hold); next capture outside a finale keeps beads and tools and wakes 1.8 m in front of the altar; still counts as a capture. Small: 「最後の夜には効かない」 |
| 赤 **封じの閃** `seal` | 閃光を浴びた影は、その場で眠る | 閃光は四十秒に一度 | hit = dormant where it stands until a toll, noise within 10 m or contact; recharge 14 → 40 s; in the finale the normal 4 s and 20 s |
| 赤 **札の結界** `net` | 御札を四枚まで張れる。歩く影も縛り、燃えても手に戻る | 閃光を失う | ward carry and placed 2 → 4, +2 now, a burnt ward returns after 30 s, patrols are bound too; 閃光 refuses with 「閃光は、もう差し出した」 and its seal is struck through |

Decline 「契らずに祈る」: the incense returns to full. Clearing without a pact: 「無契」 +500.
Summons when a held bead makes an ask possible (once per colour): 「祭壇に捧げれば、契りを結べる」.

### 2.14 Result
Rank, score lines, `nextStep` (§7 rules), and 「同じ夜をもう一度」 (same seed, stage, mode; 「再訪 · 記録には残らない」), 「次の夜へ」 (new seed), 「ほかの場所へ」, 「タイトルへ」. The time score is not rebased in this release: full value within ten minutes still fits a 9–14 minute clear.

### 2.15 First night
`firstNight` = not gallery, `guidance.nights < 2`, no ranked clear stored. Then: 「はじめる」 starts 祭殿回廊 · ノーマル at once (「場所と難しさを選ぶ」 opens the selector with everything); first bell ≥ 180 s; director ≥ 70 s; touch: 閃光 and 時止め fade into their final places at the first notice, chase, warning or after 60 s, 道具 when something is carried. `nights` counts runs longer than 60 s.
Introduction schedule: night 1 lantern, door, darkness, chase, bell; map and offering when they come up; pacts from the first offering that asks. Architecture that moves (corridor crew) obeys the same flag.

### 2.16 All copy

**告げ** (top, `NoticeQueue`; key · rank · text; ≤ 20 characters, `｜` marks an allowed break):

| when | key · rank | text |
|---|---|---|
| finale | finale · 3 | 憎悪が目を覚ます。｜祭壇へ走れ ／ 憤怒が目を覚ます。｜祭壇へ走れ |
| later finale in the same run | finale · 3 | 憎悪が戻った。｜祭壇へ走れ (憤怒 likewise) |
| rite starts | rite · 3 | 輪の中で、｜三つ息を耐えろ |
| breath 1 / 2 (with a kneeling pursuer) | rite · 3 | 一の息 ／ 二の息。あと一つ (一の息。影が膝をついた ／ 二の息。影が膝をついた) |
| gate | gate · 3 | 封門が開いた。くぐれ |
| bell warning (unless the hint teaches it) | bell · 2 | 鐘の余韻。離れろ |
| offering | offer · 2 | 捧げた。青はあと二つ (赤 likewise; if the next warning moved ≥ 5 s: 青はあと二つ。鐘が遠のいた; unlocking offering: nothing) |
| lesson of a capture | lesson · 2 | see below |
| first lantern of all runs | fire · 2 | 火は影も呼ぶ。｜長居はするな |
| pact bound / declined | pact · 2 | 契りを結んだ。閂 (name) ／ 線香が立て直された |
| doll spent | pact · 2 | 形代が、代わりに裂けた |
| first toll / second / later | bell · 1 | 夜半。眠る影が歩き出す ／ 丑三つ時。青い辻も危ない ／ 鐘が鳴った。影が集まる |
| lantern read | lantern · 1 | わの辻。青が三つ、｜襖の奥に · るの辻。赤が一つ、この辻に · よの辻。金がこの辻に眠る · ねの辻。青はない。｜炎は北東へ · ねの辻。残る青は上の層に · ねの辻。青はもう尽きた |
| homeward | home · 1 | 灯した火が、｜帰り道を指す |
| pact possible | summon · 1 | 祭壇に捧げれば、｜契りを結べる |
| survived the bell | bell · 0 | 鐘を凌いだ。鈴を授かった (御札 / nothing) |
| escape | escape · 0 | 振り切った |

Bead, tool, mirror and note pickups have no sentence (row, seal or card lights up).

**手元** replies (≤ 12, 1.6 s + shake of the seal): 鏡がない · 鏡はまだ映っている · 鈴がない · 御札がない · 道具がない · ここには置けない · 御札が近すぎる · 御札はもう張れない · 今は使えない · 遠い。引きつけてから放て (flash hit nobody) · 捧げる勾玉がない · 輪の中で耐えろ · 封門は開いている · 金は、手を伸ばして取れ · 閃光は、もう差し出した · 全画面にできない. A press during a recharge only shakes the seal.

**Prompts**: 開ける · 閉める · 捧げる · 金を取る · 火を移す · 移し直す · 乗る · 呼ぶ · 回す · 戻す · 点ける · 消す · 2Fへ · 使う. The full sentence of a mechanism is the 12 px caption.

**Capture overlay** (3.2 s): 「囚われた」 + 勾玉は、捕まった場所に落ちている ／ 道具は失われた ／ 失ったものはない; if an older bundle scattered + 前に落とした分は、元の部屋へ戻った. Then, first two times per cause:
light 灯りを見られた。消して歩け · steps 足音を聞かれた。歩けば届かない · near そばで動いた。止まれば忘れる · bell 鐘の場所にいた。余韻で離れろ · door 襖の音が響いた。歩けば静かだ · fire 辻の火が影を呼んだ。長居するな · hatred 憎悪は止まらない。輪へ走れ · wrath 憤怒は突進の後、足が止まる.

**Objective** (`objective.ts`; title / detail): 勾玉を探せ / *(search line)* · 祭壇へ捧げろ / 勾玉は揃った, or 憎悪が追ってくる · 祭壇へ走れ / 憎悪が目を覚ます · 輪の中で耐えろ / あと n 秒 · 封門をくぐれ / 祭壇の奥へ · 自由に歩く / 影はいない。封門は開いている.
Search line, first that applies: first 12 s 「青は青い辻の襖の奥、赤は赤い辻、金は横丁」 · no lantern lit yet 「消えた辻行灯に火を移せ」 · upstairs 「この層に行灯はない。闇で探せ」 · read, beads left 「わの辻 · 青があと二つ」 · read, none left 「次は北東の辻」 · 「かの辻 · 行灯はまだ暗い」.

**手ほどき** (12 hints; tier 3 may appear in a chase; ◎ = done earlier counts as learned):

| id | tier, times, seconds | when | text | learned by |
|---|---|---|---|---|
| move ◎ | 1, ∞ | 1.5 s without 1 m walked | [move] 歩く | 2 m |
| look ◎ | 1, ∞ | 6 s, turned < .6 rad | [look] 見回す | 1.2 rad |
| run ◎ | 1, 2, 6 | 20 s, 40 m walked, never ran, quiet | [run] 走る。足音は影に届く | 4 m run |
| lantern ◎ | 2, 2, 6 | unlit lantern within 6 m in view | [use] 火を移せ。炎の数だけ勾玉がある | lit one |
| dark | 2, 3, 6 | a lantern read; torch on; blue district; unentered door ≤ 7 m | [light] 灯りを消せ。勾玉は襖に滲む | eyes ≥ .9 near a door |
| map ◎ | 2, 2, 6 | 40 cells inked, quiet | [map] 絵図。歩いた道は墨になる | opened |
| hide ◎ | 2, 3, 5 | notice level ≥ .15 with torch on, or the `notice` cue | [light] 消して、止まれ | torch off and still 1.2 s |
| bell | 2, 2, 12 | warning | 鐘の余韻。離れろ あとNm → ここなら凌げる (N = 24 − distance to the warned spot) | ≥ 24 m, 2.5 s |
| offer ◎ | 2, 2, 5 | beads held, nothing offered, altar ≤ 60 m, quiet | 捧げた勾玉は、捕まっても失わない | offered |
| tool ◎ | 2, 2, 5 | search or noticed, bell carried | [item] 鈴を投げて影をそらせ | used |
| chase | 3, 4, 4 | a chase, the best thing available now: pressure ≥ .72 and flash ready → 振り向いて [burst] 閃光を浴びせろ; door ahead or behind → 襖を抜けて [use] 閉めろ; time ready after 3 s → [stop] 時を止めて離れろ; ward carried → [item] 御札を足元に置け; else [run] 角を曲がれ | – | each variant once done |
| last | 3, 2, 4 | finale after the rank-3 line / rite after its line | 憎悪は、闇でも追ってくる ／ 憤怒は突進の後、足が止まる ／ 輪の中では、影が遅くなる | shown |

One hint at a time; the same hint again after 60 s (tier 3: 20 s); 3 s pause after a hint before tier 2, 6 s before tier 1; a higher tier cuts a lower one after 1 s; tiers 1–2 wait while a rank ≥ 2 notice is up. `yukyo-guidance-v1 = {v:1, learned:HintId[], shown:{…}, lived:LessonId[], causes:{…}, nights:number}`. With a ranked clear stored but no key, everything except lantern, dark, map and offer starts learned.

**心得** (eight lines, dim until lived): 勾玉 青六つ、赤二つ、金一つ。どれかを揃えて祭壇へ。 · 辻行灯 炎の数だけ、その辻に勾玉がある。傾きは次の辻を指す。 · 灯り 灯りは道を写し、影に見られる。消せば、勾玉が襖に滲む。 · 足音 走る音と破る襖は響く。歩けば聞こえない。影は音を立てない。 · 追跡 角を曲がり、襖を閉めて視線を切れ。暗がりで止まれば忘れる。 · 鐘 余韻が聞こえたら離れろ。鳴ると、そこへ影が集まる。 · 奉納 捧げた勾玉は失わない。持つ勾玉は、捕まればその場に落ちる。 · 最後の影 揃えば一体が目を覚ます。輪の中で三つ息を耐え、封門をくぐれ。

**Screens**: 幽境 · 忘れられた場所の、さらに奥へ。 · はじめる · 場所と難しさを選ぶ · 記録帳 · 踏み入れる · 回廊を組んでいます · 襖を立てています · 闇を満たしています · 灯りをともしています · 動けば、始まる · クリックで、踏み入れる (mouse, only if the lock was refused or lost) · 触れると動き出す · かすかに見える明るさに · 探索に戻る · 最初からやり直す / もう一度押すと、新しい配置で最初から · タイトルへ戻る / もう一度押すと、タイトルへ戻る · 祭壇が問う · 何を得て、何を差し出す · 長押しで契る（もう一度押しても結べる）· 契らずに祈る — 線香を立て直す · 3D表示を開始できませんでした。 · ステージ選択へ戻る.

### 2.17 Seeded streams
Unchanged: `0x918237` (altar room, gold, mirrors, finale, waking point, in this order), `0x5231`, `0x7a11`, `0x51ee9`, `0x4e07e5`, `0x1e3a`, `0x0b3e`, `0x72851`. New: `0x1a4b7` lamp fate, `0x9a7e` painted pictures. Lantern sites, director, guard, clues, pacts, map draw nothing. Lantern blockers must not move anything: bead, gold, note, item and mirror placement use the obstacle list as it was before the lanterns were added (`placementWalls`).

### 2.18 One joint simulation decides the numbers
`scripts/night-sim.ts` (unit tension) plays the real Enemies, Doors, NightClock, director, manner, lanterns, dark sight and doors-in-motion with three scripted visitors (careful, typical, runner). Run after integration on the final corridor plans, all nine stages, ≥ 8 seeds each. Targets, normal, typical visitor: clear in 9–14 min (median), 2–4 chases, 2–3 tolls, 7–12 rooms, 3–8 lanterns, longest empty stretch p90 ≤ 100 s, ≥ 4 masks converging ≤ 5 % of play, captures ≤ 1.5 per 10 min (careful ≤ .5), a shut door worth 8–10 m, finale rates of §2.12. Knobs in this order: lighting time 1.2 → 2.0 s; quiet beat; trace hops; startle base; door slow-down .30 s; toll seconds. Nothing else is tuned by hand.

---

## 3. Controls

### 3.1 The one input table (no token twice; every action on all three devices)

| action (id) | DualSense [index] | keyboard, mouse | touch |
|---|---|---|---|
| 移動 | L stick | W A S D | floating stick, left |
| 視点 | R stick | mouse; arrow keys | drag anywhere else |
| 走る `sprint` | L1 [4] | Shift (both) | push past the ring, or button 「走る」 (option) |
| 走り続ける `sprintLock` | L3 [10] | – (option 走り方: 切り替え) | same ring holds |
| 屈む `crouch` | △ [3], R3 [11] | C | 屈む |
| 使う `use` | ○ [1] | E, left click | context button, or a tap ≤ 120 pt from the centre |
| 灯り `light` | R1 [5] | F | 灯り |
| 閃光 `burst` | R2 [7] | Q, right click | 閃光 |
| 時止め `timeStop` | L2 [6] | T | 時止め |
| 鏡 `mirror` | □ [2] | V | petal under 道具 |
| 道具 `item` | touchpad [17], ↑ [12] | R | 道具 (in a chase a tap lays a ward) |
| 鈴 `bell` / 御札 `ward` | ← [14] / → [15] | 1 / 2 | petals |
| 振り向く (tap) · 背後 (hold) `turn` | × [0] | Space, middle click | 屈む's place reads 背後 while running; or a yank on the stick |
| 絵図 `map` | Create [8], ↓ [13] | Tab, M | tap the bearing strip |
| メニュー `menu` | Options [9] | Esc, P | ≡; back gesture |

PS [16] unbound. Not assignable: PS, Esc, F1–F12, Ctrl, Alt, Meta, mouse side buttons, arrow keys. Menus: D-pad or stick / arrows / tap; 決定 × , Enter, Space; 戻る ○, Esc; tabs L1 R1, PageUp/Down; scroll R stick 600 px/s; one button in 操作, 「決定と戻るを入れ替える」, swaps the two on the pad (`Bindings.menuSwap`).
道具: chased or finale → ward at once (none: 「御札がない」, a bell is never wasted); otherwise a bell (none: 「鈴がない」).

**Press rules.** A press and release between two frames counts once. Anything already down when play starts or resumes is ignored until released. Keys with Ctrl/Alt/Meta go to the browser. Match `e.code`. Triggers: down > .25, up < .12. Tab, Space, arrows, `/` prevented during play only.
**走る** `hold` (default) | `toggle`; **屈む** `toggle` (default) | `hold`. A toggled or L3 run ends when the move input stays < .3 for 120 ms, on a second press, on crouch, exhaustion, capture, pause. A crouch press beats a held run until the run button is pressed again.

### 3.2 Devices
`Device = 'touch'|'kbm'|'pad'`. Start: coarse pointer without any fine one → touch, else kbm. To pad: a button edge, or a stick > .35 in 2 consecutive polls. To kbm: a bound key, a mouse button, or ≥ 24 px of mouse travel within 300 ms if the pad has been idle ≥ 1.5 s. To touch: a touch or pen pointerdown, at once. At most one change per 500 ms except to touch. Pad lost in play: pause + 「コントローラーの接続が切れました」. The value is written to `<html data-device>`; nobody else decides it. No input is ever swallowed because of the device.
Glyph family: `054c|sony|dualsense|dualshock|playstation` → ○×△□; `045e|xbox|xinput` → A B X Y; else `place` (a cross of four with one filled). Option ボタン表記.

**Pointer lock** (kbm): asked in the press that starts or resumes, before any building, and held through the veil; `{unadjustedMovement:true}`, on NotSupportedError again without. After acquisition ignore buttons until all are up and 250 ms passed, drop the first two moves. Lost without our own exit → pause at once (not while cards or the pause book are open). Resume: Chromium refuses for 1.25 s after Esc: wait max(0, lostAt+1300−now), button text 「カーソルを固定しています…」, then ask once more. Refused twice or no API: `dragging`, the view turns while a mouse button is held; left click is then not 使う. In fullscreen `navigator.keyboard?.lock?.(['Escape'])`.
Pad never waits for a lock. Only if ≥ 40 px of mouse travel within 500 ms coincided with a stick > .35 (a stick-to-mouse mapper) *and* locking is supported does the old gate appear.
**Leaving = pause**, one path: hidden tab, blur, lost lock, lost pad, back gesture. Resuming always goes through `ready` (§4.6).

### 3.3 Look
Stick, on raw calibrated axes: `m=√(x²+y²)`, `u=clamp((m−.10)/.86,0,1)`, `r=u^1.8`, `(x,y)←(x,y)/m·r`; cross-axis `x'=sign(x)·max(0,|x|−.15|y|)/.85`, y' likewise. Edge boost (yaw): while r ≥ .92 and |x'| ≥ .8r a timer h runs, `boost=1+.7·clamp((h−.10)/.30,0,1)`. Target rate: yaw `−x'·2.7·boost·s`, pitch `−y'·1.8·s` rad/s. Smooth the *rate*: τ .030 s rising, .012 s falling; `Δ=ωt·dt+(ω−ωt)·τ·(1−e^(−dt/τ))`. Result: 39°/s at half, 155 at full, 263 after .4 s at the edge; 180° in .82 s (today 1.90). Arrow keys: a second instance at .8 deflection.
Mouse: .0014 rad per count both axes, no smoothing. Range .10–3.00, step .05. Migration (preferences revision 2): changed values stick ÷ 1.6, mouse × 1.43, once.
Touch: .0045 rad/pt; yaw ×(1+1.6·smoothstep(220,1400,v)), v in pt/s low-passed τ 40 ms; pitch ×.78, damped up to 60 % in fast sideways swipes; per frame 1−e^(−dt/12 ms) of what is pending. 180° = two fast swipes.
**Lens**: vertical FOV from the setting; if the horizontal angle < 50°+(s−70)·.4, widen the vertical (≤ 95°); on phones cap the horizontal at 104°+(s−70)·.6 (vertical ≥ 50°). 390×844 → 90.5°/50°. Sprint +4° stays.

### 3.4 Turn back
Heading (movement) and view are separate. Press: view swings heading → heading+π in .22 s, `t²(3−2t)`, pitch eases to 0, direction = sign of the present yaw rate if > .3 rad/s, else strafe side, else left; the legs keep running. Released within .28 s: commit (heading = view, world velocity unchanged, so the body brakes). Still held: glance, look input shifts ±60°, steering stays with the heading; release swings back in .20 s. Flash, mirror, torch act where the view looks. A yank on the touch stick commits. `lessMotion`: instant. Reset on pause, capture, ride, device change.

### 3.5 The body
Velocity in view-local space, target = input × cap; cap 3.4 walking, 9.2·f sprinting, f = 1 to 60° off forward, → .80 at 100°, → .55 at 135° and beyond. Rate 56 m/s² rising, 72 falling; the step moves by the mean of old and new velocity. Rest→walk 61 ms, rest→sprint 165 ms, sprint→rest 128 ms and .59 m. Move stick: dead zone .12, full at .94; while sprinting ≥ .5 counts as full. Exhaustion and crouch cut to 3.4 at once. Exact zero stays exact zero. Hotel keeps its own smoothing (bypass). No camera bob by default.

### 3.6 Touch layout (CSS px; `touchLayout(w,h,safe,{mirror,scale})`)
Ring R 98 around the resting right thumb; computed on nine viewports at three sizes: smallest gap 13.7 px at 100 %, 5.1 px at 320×568 [m].

| | 390×844 (safe T47 B34) | 844×390 (safe L/R47 B21) | Ø, from rest |
|---|---|---|---|
| rest | 298,682 | 689,241 | – |
| 使う (context) | 341,594 | 732,153 | 76, 64° |
| 道具 | 261,591 | 652,150 | 56, 112° |
| 閃光 | 207,645 | 598,204 | 68, 158° |
| 灯り | 208,722 | 599,281 | 56, 204° |
| 屈む / 立つ / 背後 | 258,772 | 649,331 | 54, 246° |
| 時止め (second tier) | 196,552 | 557,134 | 52, 128° at 165 / 141° at 170 |
| petals 鈴 90° · 御札 130° · 鏡 170° at 86 from 道具 | 261,505 · 206,525 · 176,576 | 652,64 · 597,84 · 567,135 | 52 |
| 走る (option only) | 150,586 | 213,145 | 52 |
| ≡ | 356,73 | 763,34 | 44 |
| stick zone / rest | x 0–165, y 371–818 / 84,682 | x 0–354, y 94–377 / 147,241 | |
| strip | centre 195, y 59, 264 wide | centre 422, y 8, 260 wide | 44 high target |

Finger down arms a button (bright at 0 ms); fires after 60 ms within 10 pt, or at once when lifted earlier; travel > 10 pt first makes it a look drag. 使う is invisible and untouchable without focus. 道具: petals open after 60 ms, slide ≥ 34 pt ±20° and lift = use, centre or > 132 pt = cancel, a quick tap pins them 2.5 s; while open the other keys fade to 15 %. In a chase or finale a tap lays a ward and no petals open. Edges 8 pt and contacts ≥ 96 pt ignored. Tablets (short side ≥ 700) lift by 16 % of the height.
Stick: stand < 9 pt (stops ≤ 6), walk .4 → 1 at 40 pt, run ≥ 76 pt within ±60° for 90 ms (250 crouched), holds to 58 pt, leash 100 pt, re-grip 250 ms. Yank: ≤ 24 → ≥ 76 pt within 120 ms, ±38° of straight back, not running.
Phone session: a history entry guards the back gesture while playing; wake lock while playing; fullscreen requested by the start tap; long-press, selection and edge swipes suppressed.

### 3.7 Haptics (`haptics.ts`, one module; pad `playEffect('dual-rumble')`, Android `vibrate`)
at/length ms, strong/weak; rank; Android pattern in brackets.
door slide 0/90 0/.22 r1 [18] · burst door 0/130 .75/.45 + 150/60 .25/.2 r3 [45] · slam 0/110 .55/.25 r3 [35] · lantern caught 0/120 .1/.4 r1 [20] · blue 0/60 0/.35 r2 [18,60,30] · red 0/60 .15/.4 + 150/60 r2 · gold 0/60, 100/60, 200/140 0–.2/.2–.5 r2 · other pickup 0/45 0/.25 r1 [20] · offering 0/160 .3/.5 (+240/260 .7/.5 when it unlocks) r2 [30,70,60] · flash 0/180 .8/.9 r3 [26] · time stop 0/320 .6/.1 r3 [26] · resume 0/120 .3/.3 r1 · chase 0/110, 200/110 .85/.35 r3 [45,60,80] · escaped 0/240 0/.2 r1 · caught 0/700 1/.8 r4 [160,70,320] · bell warning 0/400 .3/.05 r2 [40,180,40] · toll 0/600 .7/.1 per stroke, 2.2 s apart r2 [90] · breath 0/300 .5/.3 r3 [60] · gate 0/500 .6/.6 r3 · clear 0,300,600/300 r4 · touch press 12, petal 10, run engages 16, refused 12·50·12 (Android only, r0).
Heartbeat only while the known state is chase, tempo of `heartbeat()`. Same or higher rank replaces, lower is dropped; ≤ 40 % on-time per 2 s except r4. 振動 0–100 %, default 70. **No pulse** for noticing, searching, waking, called or unseen masks, doors opened by masks, or whether a flash hit.

### 3.8 Options (only those of the devices seen this session are listed)
視野角, 明るさ, 描画品質, フィルムグレイン, 音量×3, スタミナ, 歩行時の揺れ, 反転 as today. New: 画面表示 おまかせ*/すべて · 文字の大きさ 100*/125/150 % (also lengthens messages by the same factor) · 手ほどき 入* · 閃光を弱める 切* · 動きを減らす (default: system setting) · 振動 70 · 走る 押している間*/切り替え · 屈む 切り替え*/押している間 · touch: 左右を入れ替える 切*, ボタンの大きさ 80–130, 走り方 輪の外へ押す*/ボタン · ボタン表記 自動*. Rebinding: table with two slots per action and family.
Slower hands: 文字の大きさ also scales the .28 s tap limit, the 60 ms settle and the .45 s hold (×1 / 1.25 / 1.5); every hold has a press-twice twin.

---

## 4. HUD

### 4.1 What is visible when (`hudView`, pure)
| element | おまかせ | 
|---|---|
| strip | always in play |
| beads row | bright 10 s after a change, during its pulse, within 16 m of the altar and with the map; else dim (.60 over a .62 stain) |
| goal line | 6 s after start or a change of step; always in omen, rite, gate |
| place | 4 s on entering a district or floor, ≥ 8 s apart |
| 告げ / 手元 | when they speak |
| eye | notice level ≥ .02; half-lidded sweep in a known search; none in a chase |
| dock (kbm, pad) | dim (.60) after 4 s idle; full on use, recharge, known threat, warning, omen |
| stamina | below 98 % |
| incense under the strip | last 45 s before a warning, warning, hunt, 4 s after a pickup or offering moved it |
| stairs, station on the strip | within 12 m / 24 m |
| clock, note count, tool counts beyond the seals | pause book only |
A chase hides goal, place and the dim beads. Calm screen: strip, dim beads, dim dock (or ring). `すべて` shows everything permanently. Gallery: strip, prompt, place only.

### 4.2 Layout
Root `position:fixed; inset:0; container-type:size`. `--u=clamp(1px,min(100cqw/1280,100cqh/720),2.25px)` for distances, `--ts` (1/1.25/1.5) for letters only. Type 28/20/16/14/12, nothing below 12 px. All insets add `env(safe-area-inset-*)`. Words lie on an ink stain α .72, no blur, no text shadow.
- **Desktop/TV**: strip top 12u, centred, 360u × 52u; beads top-left 24u; goal line under them; place top-right 24u; 告げ at 18 % height, 22u serif; eye 38u under the centre, 44u wide; prompt 64u under the centre; 手元 above the dock line at 72u from the bottom, centred; dock bottom-right 24u, seals 48u, gap 9u, key legend under each, the word under a seal until it was used 3 times; stamina line 160u × 2u above 手元; map bottom-left 24u, 300u square.
- **Portrait** (< 3/4): row A y T+12…T+56 = strip 264 px centred, ≡ right; row B y T+68 beads left, place right; 告げ y T+96, 2 lines, W−48; goal line shares row B's place; eye and prompt caption as above; map 300 px centred at y 112; bottom 330 px belong to the thumbs. Free centre ≥ 50 % of the height.
- **Landscape phone** (h < 480): strip centre top 8; beads top-left; place top-right, 52 px clear of ≡; 告げ y 60, side margins 176; map 256 px centred at y 52.
Colours: gold = where to go / what to do next; vermilion = danger and seals only; washi = information; bead colours only with their shape (青 round head, 赤 squared, 金 parent with children). Contrast ≥ 4.5:1 for words, ≥ 3:1 for marks.

### 4.3 The bearing strip
±90° over its width; labels 北 北東 東 南東 南 南西 西 北西 (cardinals full, others .5), ticks every 15°. Marks: 鳥居 + metres (once a bead is held, in the gate step, in the gallery; nightmare only while the torch is off, first three times 「灯りを消せば、鳥居が見える」), the last lantern reading as a small flame in its colour at the leaning direction (until the next reading), dropped bundle (white, count), stairs ↑↓, station, the warned spot of the bell. Beyond ±90° a chevron at the edge. Never a mask, except ink blots while the mirror is active. Underline = incense: shrinks over 12 s in a warning, over 35 s in vermilion during a hunt.

### 4.4 Store (unit hud, `app/hud-store.ts`)
```ts
import type {Device} from './input-device.ts';import type {StageId} from './stage-profile.ts';import type {PlayMode} from './play-mode.ts';
import type {Focus} from './focus.ts';import type {PactId} from './pacts.ts';import type {ActionId} from './bindings.ts';
export type Phase='title'|'select'|'veil'|'ready'|'play'|'cards'|'pause'|'result'|'fault';
export type SealState={ready:boolean;busy:number;active:number;count:number|null;struck:boolean}; // busy, active: whole seconds left
export type BeadCount={held:number;offered:number;need:number};
export type HudState={
 phase:Phase;device:Device;stage:StageId;mode:PlayMode;textScale:1|1.25|1.5;full:boolean;
 beads:{blue:BeadCount;red:BeadCount;gold:BeadCount;unlocked:boolean};
 goal:{step:'explore'|'collect'|'offer'|'gate';title:string;detail:string};
 place:{kana:string;colour:'blue'|'red'|'gold';area:string;floor:0|1|2;tone:'blue'|'red'};
 focus:Focus|null;
 seals:{burst:SealState;stop:SealState;item:SealState&{kind:'bell'|'ward'};mirror:SealState};
 light:boolean;crouching:boolean;running:boolean;
 threat:'none'|'gaze'|'search'|'chase'|'held';     // held = time stopped or stunned by you
 night:{state:'calm'|'warning'|'hunt'|'lull';phase:0|1|2;incense:number}; // incense 0–24
 marks:{torii:number|null;bundle:number;stairs:'up'|'down'|null;station:string|null;reading:{colour:'blue'|'red'|'gold';count:number;lean:number|null}|null;toll:boolean}; // torii: metres, 5 m steps over 50
 rite:{seconds:number;breath:0|1|2|3}|null;
 stamina:{shown:boolean;empty:boolean};
 pacts:readonly {id:PactId;spent:boolean}[];
 notice:{key:string;rank:0|1|2|3;text:string}|null;
 hand:{kind:'reply'|'hint';parts:readonly HandPart[];done:boolean}|null;
 caught:readonly string[]|null;note:{id:string;clue:string|null}|null;intro:boolean;
 view:number;                                      // bitmask of hudView
};
export type HandPart={glyph:ActionId|'move'|'look'}|{text:string};
export const INITIAL_HUD:HudState;
export type Store<T>={get():T;subscribe(fn:()=>void):()=>void;set(patch:Partial<T>):boolean};
export function createStore<T extends object>(initial:T):Store<T>; // equal patches (one level deep) change nothing and keep identity
```
Selectors return a primitive or a stored sub-object, never a new object. Seconds whole, metres stepped, words instead of numbers. A `useState` that changes more than twice a second is a bug.

### 4.5 What bypasses React
One preallocated frame, emitted once per animation frame, written to `transform`, `opacity` or a text node through writers that skip equal strings:
```ts
export type MotionFrame={yaw:number;torii:number;bundle:number;stairs:number;station:number;toll:number;notice:number;search:number;stamina:number;burst:number;stop:number;stopLeft:number;mirrorLeft:number;focus:number;incense:number;x:number;z:number;floor:number;blots:Float32Array;blotCount:number}; // angles in rad relative to the view, NaN = hidden; levels 0–1
export type MotionBus={readonly frame:MotionFrame;on(write:(f:MotionFrame)=>void):()=>void;emit():void};
export function createMotionBus():MotionBus;
export function slot(el:HTMLElement,property:'transform'|'opacity'|'text'):(value:string)=>void;
```
Angles step .5°, levels 1/48. The touch layer writes its own nodes. No transition on width/height/left/top, no `backdrop-filter` in play, ≤ 8 `will-change`.

### 4.6 Components
`<Hud store bus press={(a:ActionId)=>void}/>` → `BearingStrip`, `BeadRow`, `GoalLine`, `PlaceName`, `Tell`, `Hand`, `Prompt`, `GazeEye`, `AbilityDock press`, `Stamina`, `MirrorBlots`, `CaughtOverlay`, `NoteCard`, `Intro`. Each subscribes to its own field with `useHud(selector)`; `Hud` itself renders on `phase` and `device` only.
`<MapSheet source={()=>MapSource|null} view='carried'|'whole' bus/>` (unit map). `<TouchLayer handle root store bus prefs onTouchStart/>` (unit touch). `<Front>`, `<Veil>`, `<PauseBook>`, `<PactCards>`, `<Result>`, `<Fault>` (screens).
Eye: two HTML lids over an iris, `scaleY` in 24 steps, washi < .35, gold ≥ .35, vermilion ≥ .75, always with its shape; the word 「捜している」 in a known search.
**Flow** (`screen-flow.ts`): title → select → veil → ready → play ⇄ pause / cards → result. No canvas and no world in title and select. `ready` = the scene is drawn once, nothing steps; first input starts (mouse: if the lock is not held, a click). Resume from pause, capture of focus or a phone call goes through `ready` too.
Accessibility: dialogs with focus scope, `role=status` for ranks 0–2, `role=alert` for rank 3, strip and map `aria-hidden` with a text line in the pause book, all targets ≥ 44 px, one visible focus style, reduced motion everywhere.

---

## 6. Graphics

**The picture in one sentence:** warm light only where a lamp burns, cool grey-blue dark everywhere else, floors that carry the lamps toward you, figures told apart by outline.

### 6.1 Targets (measured on screenshots, L* of the finished frame)
Today's baseline is one hue (corridor spread 6°) and the lab was *darker and just as brown* before the grade went in: shrine passage median L* 11.4 → 6.5, p95 19.2 → 11.6 (`g-base-shrine-high-passage.png` against `l6.png`) [m]. Gate for the 22 baseline views (`python3 (prototype)`): p95 ≥ 30 in any view with a lamp in frame; ≤ 60 % of pixels below L* 3 in every view, ≤ 35 % on average; corridor p95/p10 ≥ 6; passage hue spread ≥ 18°; mean L* 8–14; each of the nine stages recognisable in one row. An unlit stretch must still be dark: p50 ≤ 7 with the torch off. With the finish curve L* 30 needs scene luminance ≈ .042 and L* 20 ≈ .025 [m]: raise the lamp pools ×1.6–1.9 before touching the fill.

### 6.2 One table: `stage-look.ts`
Start values. They were run through the art lens' offline corridor (real textures, lights, fog, AgX): mean over nine stages L* 11.4, p95 30, warm share 48 %, spread 36° [m, offline model]. **[tune]** in the browser, lamps first.

| stage | lamp | lamps ×7 cd | above | below | ambient (hemisphere) | fog, density | exposure | contrast | satLo, satHi | shadow tint | high tint | vignette | accent |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| shrine | #FFB066 | 2.6 | #5B6CA0 | #1E1610 | 4.6 | #0D121C .0205 | 1.00 | 1.10 | .80 1.06 | −.012 .004 .022 | .012 .002 −.010 | .34 | #B3331F |
| abyss | #E8B87E | 2.6 | #3E7488 | #0A1E26 | 3.4 | #061820 .034 | 1.10 | 1.12 | .78 .95 | −.012 .007 .016 | .008 0 −.006 | .36 | #2E6F73 |
| outer | #FFB46E | 2.8 | #6E8CC4 | #1A2030 | 2.4 | #14243A .012 | 1.05 | 1.10 | .82 1.04 | −.010 .002 .022 | .014 .002 −.010 | .30 | #C9472B |
| orchestra | #FFC27C | 2.6 | #5F6A8E | #1C1620 | 3.0 | #0C0E18 .028 | 1.27 | 1.08 | .70 1.00 | −.001 −.003 .014 | .012 0 −.008 | .34 | #6E1420 |
| circus | #FFC670 | 2.0 | #62699C | #241428 | 3.4 | #130F1E .022 | .95 | 1.14 | .84 1.14 | −.008 .007 .008 | .014 .002 −.010 | .34 | #2F7F7A |
| error | #F2DCC4 | 2.9 | #6E6C7A | #26080C | 5.0 | #110C0F .028 | 1.05 | 1.18 | .50 .74 | −.002 .003 .003 | .012 −.004 −.006 | .42 | #C4161C |
| parallel | #E4F0C4 | 2.2 | #6C7090 | #262230 | 3.1 | #1A1B28 .010 | 1.00 | 1.10 | .74 .90 | −.006 .007 .004 | .002 .004 −.003 | .28 | #E0663A |
| mountain | #FFE2B0 | 2.6 | #7C90B0 | #26241F | 2.6 | #3A4854 .030 | 1.00 | 1.08 | .76 .95 | −.008 .002 .018 | .010 .002 −.006 | .28 | #8F4A28 |
| ultrareal | #FFD09A | 2.4 | #60759A | #1E1A24 | 2.5 | #12161C .012 | 1.20 | 1.08 | .85 .98 | −.004 .001 .008 | .006 .001 −.004 | .34 | #3FA36B |

White balance is [1,1,1] everywhere. bloom .13 (orchestra .15, error/parallel .12) · contact .60 · haze .0011 (ホテル .0007) · extinction .045 · beam .32 · eye 1.6 · grain .022 · reflection (studio) .012: the white `RoomEnvironment` remains only as a faint reflection source.
Area lamps: factory #FFB24D, bath #BFE6DA, cistern #8FD0CF, shop #FFB877, cave #FFB36B, yokocho #FF9E57; blended 60 % into the stage's lamp colour outside 祭殿. Fog and fill change over .9 s between areas, 4 s between phases, time-based (`1−exp(−dt/τ)`).
Night: 夜半 lamp ×(1,.90,.80), 丑三つ時 lamp 55 % toward #BFD2FF; finale lamp 30 % toward #BFD2FF then 30 % toward the accent.
**The orange is in the wood photo, not only in the lamps**: after the map lookup `diffuse = mix(diffuse, vec3(dot(diffuse,Y)), grey)·tint` (composeFinish 'tone'). tint/grey: shrine plaster #D6D2C6 .35, wood #D9D5CA .42, dark #96928A .55, planks #C6B9A8 .35; outer #CFCCC4 .45, #C9C7C0 .60, #96928A .60; error plaster #D8D6D2 .85, wood #8C3430 .60, dark #8C8A88 .90, planks #B8B4B0 .85; circus wood #B4B4B0 .50, planks #B0A89C .50; abyss rock #C4C4C0 .45; mountain rock #C0C0BC .50, dark/wood #A8A49C .60; orchestra stone #B4B0B0 .20; parallel paint #C0C4BC .20, tiles #C8CCC4 .30; ultrareal oak #B8ACA0 .30, ceiling #E0DCD4 .30.

### 6.3 Lamps
The field stays (8 texels per 4 m cell, 4 on phones). Additions: storey chosen from height above *local* ground (`lampLift`: an extra array layer with h(x,z) in R; repairs 霧嶺, where 3,604 of 4,478 cells read the wrong storey, and serves the corridor crew's relief):
```glsl
float lampLevel(vec3 p){float h=0.0;
#ifdef LAMP_LIFT
 h=textureLod(lampField,vec3((p.xz-lampGrid.xy)*lampGrid.zw,LAMP_LIFT),0.0).r;
#endif
 p.y-=h;return step(4.62,p.y)+step(9.42,p.y);}
```
used by surfaces and by the air pass; one upload box per changed cluster instead of one per storey (today up to 5.9 MB per frame when two distant doors move); `setPower(id,power,seconds)` for lamps that die, crossing flames and the altar; `breath` multiplies `lampMix.x`.
**Lamp streaks** on up-facing surfaces (n.y > .72, roughness < .62): up to N lamps the camera can see (same storey, ≤ 48 m, clear line, nearest first, refreshed every 220 ms, faded .18 s). N = 2 / 4 / 6 / 8. After the field's own light in `lightLoop`:
```glsl
#if LAMP_STREAKS>0
if(lampFace.y>.72&&material.roughness<.62){for(int i=0;i<LAMP_STREAKS;i++){
 vec3 to=streakLamp[i].xyz-lampAt;float r2=dot(to,to),far=smoothstep(9.0,49.0,r2)*streakLamp[i].w; // the field already draws the near part
 if(far<.01)continue;to*=inversesqrt(r2);float facing=max(dot(lampFace,to),0.0);
 reflectedLight.directSpecular+=streakColor[i]*(lampMix.x*far*facing/(r2+.0576))*BRDF_GGX(normalize((viewMatrix*vec4(to,0.0)).xyz),geometryViewDir,geometryNormal,material);}}
#endif
```
Worn boards: planks and hotel oak in corridors get `roughness ×= mix(.62,1.,smoothstep(.45,1.35,off))`, off = metres from the corridor's centre line; floors never below .30. Where the planar mirror is active the streak is multiplied by `1−floorPlane.y`.
**Planar mirror**: Ultra always at .45; High only while a cell whose floor material has `puddles>0` lies within 12 m in sight, at .45; as a slot user (every second frame is enough when the slot is contested). The cistern `Reflector` is gone.
**Torch**: 126 cd, cone .72; profile `(.60e^{−26r²}+.09e^{−((r−.43)/.07)²}(1+.25cos(3t+.6))+.31e^{−1.6r²})(1−.06·dust)`, 256². Exposure hold: `clamp(126·(d/2.6)^1.4,16,126)`, d = free distance along the beam, τ .18 s (no burnt-out paper at 60 cm). Bounce: one virtual soft lamp where the beam lands. Lag ≤ 2.5°, with 歩行時の揺れ up to 6° and sway; 0 with `lessMotion`.
**Burst**: the torch itself fires: 126 → 520 cd (soft 240), half-angle .72 → 1.05 rad (the real 120° hit cone), both decaying with e^{−t/.11}; a 120° fan on the floor to 10 m, opacity .35 → 0 in .35 s; screen exposure at most +.6 EV for 80 ms, none when softened. If the torch is off it goes 0 → 520 → 0.

### 6.4 Air, glow, contact
One air pass (lab `AIR`): lamp haze by closed form, torch cone on High and Ultra. Rule: a stretch between two lamps stays near black; a figure at 20 m stays readable; if in doubt less haze. Contact shade .60 (the lamps already darken corners).
Glow without threshold needs to know lamps: opaque materials write alpha `1+lampGain·smoothstep(.15,.60,max(emissive))` (exact patch: (prototype) and proposal lantern-glow; `userData.surface.lampGain`, default 1, **0 on every enemy and bead material**), and the first glow step weights by it (×12). Without it white furniture glows like a lamp. On levels whose target has no alpha use luminance .6–1.4 at half weight.

### 6.5 Moods (`screen-mood.ts`)
Edge only, never the centre. Chase edge #8B261C, ≤ .28 of the picture's area, strength by known distance in five steps, **one** pulse per audible heartbeat (not two: 1.6–2.4 /s stays far below flash limits). Gaze edge as today. Time stop: saturation ×.28, slight cool, one ring ripple, colour breathing back in the last 2 s, grain frozen. Flash: ≤ ×1.5. Dark adaptation from `eyes`, not from the torch. Menu: glow at 90 %, light ×.55. Photosensitive: `softFlash` and `lessMotion` remove flash exposure, ripple, pulse.

### 6.6 Set pieces
**Crossing lanterns** must not look like the ordinary round lamps at 60 m: a tall standing 辻行灯, 1.25 m, square paper body on a dark foot with a small roof, four builds by district kind (木枠 / 石 / 鉄 / 紙), unlit = black silhouette. Flames: one instanced additive quad per flame, height .34 m (tall .62, colourless .16), leaning 35°:
```glsl
// uv.x −1..1, uv.y 0..1; colour, seed, gutter from instance attributes
float f=uv.x+lean*uv.y*uv.y*.7+(noise(vec2(seed,time*3.1)-vec2(0.0,uv.y*2.0))-.5)*.35*uv.y;
float body=smoothstep(1.0,.15,abs(f)/(.55*sqrt(max(uv.y,.02))*(1.0-uv.y)+.02))*smoothstep(0.0,.08,uv.y);
vec3 c=mix(colour,core,smoothstep(.55,1.0,body)); // core: 青 #dff1ff, 赤 #ffd9cc, 金 #fffbe8; gold is told by its white core and by standing alone
```
plus one floor tail quad (2.2 × .5 m, α .5·e^{−s/.8}) in the leaning direction. A lit lantern is a lamp of the field (12 cd, flame colour 45 % toward white). Colours 青 #6FB8EC, 赤 #E2604A, 金 #F6D9A0.
**Door glow**: instanced L-strip per visible glowing door (panel + 1.6 m floor), additive, `alpha=.55·strength·exp(−y/.35)·lattice` on the panel, `.55·strength·exp(−s/.55)` on the floor, breathing `.85+.15·sin(2πt/3.1+phase)`; doors that are not paper (gothic, parallel, mountain, hotel) only the sill line and the floor. Bead blue needs emissive ×1.15 against the blue fill.
**Altar**: one rewrite of `goal-mesh.ts` inside the existing collision: three lacquered steps, bronze mirror, incense bowl whose stick is as long as the incense left, six blue seats in an arc, two red, one gold (seats are plain hooks on a cord; the item crew supplies the beads), candle rows 6+2+1 lit with the offerings, a lamp over it (2.2 + 4.8·max(blue/6, red/2, gold) ×7/7 cd through `setPower`), white cloth, dull brass. The altar room finally has light (today it is skipped, W:588). Offered beads arrive in .7 s on a .35 m arc.
**Ring of nine**: candles at bearings −110°…+110° from north (away from the gate) in steps of 27.5°, radius 6.2 stepping .3 m inward to ≥ 2.8 until .35 m clear and inside the room. Cold until the unlocking offering, then all light; one goes out every 8/9 s of rite; outside the ring they sink to 35 % and gutter; at the end of a breath the next three flare. A salt line at 7.0 m, .06 m wide, #D8D4CA α .55, only during the rite. Under `lessMotion` no gutter.
**Night sky** (`open-sky.ts`) replaces the black and the HDR download: dome drawn after the opaque list at depth 1, only while an open cell can be in view. Moon direction (−.187,.438,−.879); the existing directional moon points the same way, strength 祭殿 .6, 外縁 .9, 霧嶺 .9, パラレル .6, エラー .15 × #8FA3BD (falls only where the field says open sky), clouds dim it by ≤ 65 %. 新月: no moon, stars ×1.6. Fragment (complete): `DOME_FRAG` in (prototype) lines 186–206; noise 256² tiling, 4 octaves, built in code; Low: no stars, one cloud layer.
**Removed at once** (lead): `visualKind`, light tiles in front of shoji, polygon puddles, black floor grid lines, gothic chairs/vases outside the orchestra, the mirror image of the second furniture piece (every second room: same collision box, drawn as a cloth-covered shape), `Points` glow sprites except in the direct fallback, five DOM veils, all full-screen `backdrop-filter`.
**Painted places** (`place-picture.ts`): nine code-painted pictures for title, select, veil and result; recipe and numbers in (prototype) and `motifs.py`; colours from §6.2. No `ctx.filter`. Cleared stages keep their lantern lit on the title.

### 6.7 What each level pays

| | Low, phones | Medium | High | Ultra |
|---|---|---|---|---|
| pixels, MSAA | .7 MP, edge filter | ≤ 3.2 MP, ×2 | ≤ 3.2 MP, ×4 up to 2.4 MP else ×2 | ≤ 6.4 MP, ×4 |
| lamp field, streaks | 4 texels, 2 | 8, 4 | 8, 6 | 8, 8 |
| contact / air / torch cone | – / fog tint / – | 1 slice / 6 steps / – | 2 / 9 / yes | 3 / 12 / yes |
| glow levels | 3 | 4 | 5 | 5 |
| torch shadow, lamp shadow | – | 1024, – | 2048, 512 | 4096, 1024 |
| planar mirror | – | – | wet floors only | always |
| surfaces today → new, integrated GPU [e] | 8.3 → 5.3 ms | 15.6 → 9.8 | 17.1 → 11.5 (13.6 wet) | 30 → 24 |
No float targets at all: scene straight to the canvas, renderer AgX, sprites on, moods as one CSS edge.
Fair play: light, haze and glow must not hide or reveal a mask on one level only; compare figure contrast at 5, 12, 20 m on Low and High.

---
