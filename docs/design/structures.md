# 建物の設計

> この設計書は、改修を始めるときに決めた約束と数値です（英語）。作るあいだに変わった所もあります。**コードと食い違うときは、コードが正しいとみなしてください。**
> 「(prototype)」は、手元に残っていない試作を指します。

# 1. The set

**What changes.** *Walked*: over the water, up a spiral, across a roof, under a store, through a room built for a giant. *Seen*: at most three crowns over 13 m (鐘楼 14.8, 栄螺堂 16.8, 大座敷 13.4) stand above the 4.5 m roofs, each with one lamp; everything else ends at ≤ 10.5, so for the first time you can say where you are.
*Feared*: the bell has a place, the drum turns behind you, the drop has no way back, and after each bell something you know is slightly different.

Three decisions carry all of it.
1. **A structure only adds.** It stands on ground nobody walks (court, moat, grove, mass), brings its own cells and may close only what it brought. The house keeps every way it has, in every state. Exceptions: 大座敷 *is* an existing room, 水昇り is one alcove cell at the deck edge.
2. **Flat logic, drawn height.** Collision, graph, sight, noise and `elevation` stay on storey 0; `structureLift(x,z)` lifts only what is drawn and the camera. Never two walkable floors over one point. So the two storey functions that disagree between 2.4 and 4.5 m (`storeyFloor`, `floorBand`) are never asked.
   Said openly: *a walk above the heads of your pursuers comes only from the existing decks and from 水昇り.*
3. **One press, one glance.** At most one prompt per structure; its state is readable from 20 m. Masks never work a machine. Nothing moves by itself in sight, except the wheel.

| | structure | what it is for | 祭殿 | 外縁 | 深淵 | サーカス | オーケストラ | 霧嶺 | パラレル | 紅玉旅館 | エラー |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **始まりの庭** | first picture, short way out | 無い塔 | – | 水底の家 | – | 空の客席 | 投入堂 (=6) | さかさの家 | 回転扉 (=4) | 遠見の橋 |
| 2 | **鐘楼** | choose place and hour of the hunt | 1 | 1 火の見櫓, greets | 1 | 1 力試しの塔, greets | 1 | 1 | 1 | 1 | 1 道成寺 |
| 3 | **栄螺堂** | lose a pursuer, look out | ●62 % | ● | ● | ● | ● | – | ● | ● | ● |
| 4 | **輪蔵** | shut the way behind you | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | in the court | ◐ |
| 5 | **太鼓橋** | the short way, in full view | ◑ | ◑ | ◑ | ◑ | ◑ | ◑ | ◑ | ◑ | ◑ |
| 6 | **懸け舞台** | one way, no return | ◑ | ◑ | ◑ | ◑ | ◑ | in the court | ◑ | ◑ | ◑ |
| 7 | **大屋根** | over the hall, loud | ●38 % | ● | ● | ● | ● | always | ● | ● | ● |
| 8 | **校倉の床下** | vanish at a crawl | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | always | ◐ |
| 9 | **水車小屋** | run unheard | 70 % | 70 % | 70 % | 70 % | 70 % | 70 % | 70 % | 70 % | 70 % |
| 10 | **大座敷** | wrong scale, hiding place | 50 % | always 遠い家 | 50 % | – | 50 % | – | 50 % | 50 % 特別室 | 50 % |
| 11 | **入子の家** | narrowing short cut | 40 % | 40 % | – | – | – | always 同じ小屋 | – | – | – |
| 12 | **水昇り** | a storey in 2.5 s | where 9 is missing | same | same | same | same | – | same | – | same |

● one of 栄螺堂/大屋根 · ◑ one of 太鼓橋/懸け舞台, in half the worlds both · ◐ one of 輪蔵/校倉. A family used in the court is not drawn again. Result **6–8 per world**, never two of a family except 太鼓橋 (at most 2), centres ≥ 52 m apart, at most three crowns over 13 m, in 霧嶺 one.

**Thrown away or folded in.** 三重塔 as a building (its picture is 無い塔; its bell would compete with 鐘楼) · 廻り舞台 (輪蔵 does it with one body) · 吹抜の楼, 渡り櫓, two-layer spiral, storeys −1.35 (two floors over one point) · 鐘楼門 and 鐘のない鐘楼 (into 2) · 影絵小屋, 逆さ堂.
**Reserve, not in this release:** 繰り舟 (certain capture between two landings), 行灯屋台, 無間階, 雛形の間.

# 2. The twelve

**Drawing key.** `o` floor, `%` body or water, `→` mouth, `v` landing, numbers = drawn height in m. Local origin = centre of the footprint; cell (i,j) counts from the north-west. Every open cell edge that is not a mouth gets a box .36 thick:
**wall** (maxY 3.4, solid for sight), **lattice** 格子 or **rail** (maxY .95: bodies stop, eyes pass, both ways). All plans may be turned; those with `turns` 0–7 also mirrored. Node = cell centre; all are ordinary nodes of the ground graph.

**Common anatomy** (`joinery.ts`, from `lab/carpenter/joinery.ts`): post on a stone, bracket set, plumb-cut beam, curved roof `y = ye + rise·(v − 4·sag·v(1−v)(1−.35v)) + lift·|u|^3.2·(1−v)²` with sag .09 skirt / .14 top and lift = 6 % of half width; eave boards doubled, underside boarded; no member over 7.9 m.
Keys used: `wood dark red planks stone tile roofMetal washiLit paper light gold steel rope rock`. `kit` swaps them per stage. First eaves over a footprint start at ≥ 5.2 m, corridor eaves within 1.5 m of it stay ≤ 4.9 (**CHECK**).
**Phone** (`kit.mobile`): same cells, boxes, rules; no rafters, brackets, tile ribs, second rail; roofs 4×2 per side.
**On the ink map** every structure has one brush mark 12 px high (a silhouette, column "map") and its name; both appear when its body was in view within 40 m or from a lookout. Its cells ink like corridor cells. One-way links get a small arrow.

**What a bell changes** (law: only while no cell of it was listed by the sight system for 3 s and the visitor is > 20 m away; then it stays; never a figure, face or sudden sound):

| | after toll 1 | after toll 2 | after toll 3 |
|---|---|---|---|
| 無い塔 | a sixth storey is lit, below the finial | a seventh | the eighth, its door open |
| 水底の家 | sliding door open | lamp at the garden gate | dark |
| 空の客席 | last row folded down | last four rows | all down but 十一番, folded up |
| さかさの家 | one chair stands on *your* floor | the table is laid for one more | its lamp hangs lower |
| 遠見の橋 | a fourth pine, smaller | a fifth | a sixth; the bridge has not moved |
| 鐘楼 | the disc of dust under the bell is clean | **the bell is gone**, only the clean disc and the empty hook; it still rings | hook bent down, as under a weight |
| 大座敷 | back door .9 m open, black | quilt turned back to the foot: the hollow is gone; lamp 12 → 5 cd | the pillow has a hollow, bowl empty, door shut |
| 入子の家 | the matchbox house dark, the cat's house lit | only house 5 lit | all dark; the cushion in house 1 faces the door |
| 同じ小屋 | one blanket unfolded | log book 「二名、通過。異状なし」 | the stove in the last hut glows |

## 2.1 始まりの庭 — the court where the night begins
Site: the spawn court x −2…2, z −2…1 (5×4 cells) between the spawn lane z = 2 and the lane z = −3. Always there, never drawn by lot. Today's ring round the court stays; the new floor is an extra way.

**無い塔 (祭殿回廊)** — *In the pond before you stands no building; in its water a five-storey pagoda hangs complete, lamps in every window.*
```
 x  -2 -1  0  1  2       section on x = 0, north left            y
 z-3 .  .  .  .  .        gallery ▁▁ s s [stone base 4.4, +.30] s s ▁▁▁ hall     0
 z-2 ~  ~  o  ~  ~        ═══════ water plane ══════╥══════════════════════   −.45
 z-1 ~  ~  B  ~  ~                                  ╨ storey 1 … −3.6
 z 0 ~  ~  o  ~  ~                                  ╨ storey 5 … −13.6, finial −16.2
 z 1 ~  ~  o  ~  ~                                    storeys 6–8 dark … −23.4
 z 2 =  =  *  =  =
```
- Route (0,2)–(0,1)–(0,0)–(0,−1)–(0,−2)–(0,−3): 5 cells instead of 11; 20 m, sprint 2.2 s, mask 2.3 s [c]. Boxes: kerbs x ±1.0…2.0, maxY .3; the court rail opens 2.4 m at both ends. Open to every eye on the ring: that is the price.
- Built as ordinary static geometry hanging below y −.45, model 室生寺 (body 2.45, eaves 4.9 m), same roof builder with y negated. Water: one transparent plane, #05080c, α .30, small normal ripple, drawn after the opaque pass. No floor cells are drawn in this court. `open-sky.ts` must use |d.y| below the horizon (lead).
  High/Ultra add the planar mirror at half strength. Windows #FFB066 as glow quads, one field lamp at the landing (0,2.2,6) 3 cd. Lift 0, base +.30.
- *First visit*: it grows downward out of the floor's edge as you walk: 3.8 m seen at z 10, all at z 7 [c]; you look up, nothing. *Later*: the number of lit storeys is the hour. A mask crossing it is a black man over a lit tower.
- 8,000 / 3,200 triangles (dark storeys without rafters). **This is the first thing to be tried in a browser.** Fallback: the tower as one baked picture on a plane at −.6 with parallax by two layers; second fallback: planar mirror at High only, plain dark pond on Medium/Low.
- Map: a pagoda upside down.

**水底の家 (深淵)** — *You walk over somebody's garden; six metres down stands a small house, its window lit, the table laid.* Same route and boxes. Dark green water clear to 9 m; ridge −3.0, garden −7.5. One teal lamp 3 cd at the edge plus one additive quad:
whoever crosses is a black outline from the whole ring, torch on or off, you too. 4,600 / 2,200. Map: a roof under a wave.

**空の客席 (オーケストラ)** — *You begin on the stage, a hundred and twenty seats face you, one is down: 十一番.* All 20 cells become floor (lift −.45 rising to 0 at the last rows).
Boxes: six banks x ±1.0…7.2 at z −7.25…−4.75, −3.25…−.75, .75…3.25, maxY 1.05: a crouched body is hidden behind them, a standing one not. Middle aisle 2.0, cross aisles 1.5, sides 2.8 m. Loges are pictures only (2 tiers of 7, black). Two footlight lamps 5 cd. 8,000 / 4,000 (seat 48 / 20). Map: three arcs.

**さかさの家 (パラレル)** — *A dwelling hangs from the sky, floor up, lamp burning upward; its light cord ends at your hand.* All 20 cells are floor; four posts .4 at (±6, ±5), maxY 3.4. House 9×7 m, its ridge at 3.0 above you, its floor at 9.5 with furniture standing on it, soil and hedge on top.
**One prompt** at (0,−2): 「紐を引く」: its lamp goes off or on (`setPower` 6 ↔ 0, .4 s). Off: the court is dark, exposure 0 without torch; on: lit from all ring lanes. A mask inside the court when it goes dark keeps its chase, others lose you by the ordinary dark rule. 6,500 / 2,800; `tall`. Map: a house on its roof.

**遠見の橋 (エラー)** — *A stage bridge with three pines that looks thirty-six metres long and is sixteen.* Route as 無い塔. Clear width 2.9 → 1.5, rails 1.05 → .5, boards 24 → 12 cm, pines 2.4/1.5/.9 m, lintel 3.4 → **1.85** (no forced crouch: annoying in a first court), cloth curtain at the end
(sight shut for doors' `SightDoor`, progress 1 while a body is within 1 m). 3,300 / 1,600. Map: a bridge that narrows.

**投入堂 (霧嶺)** = 2.6 and **回転扉 (紅玉旅館)** = 2.4, set into this court:
```
 霧嶺:   z-3 .  .  .  .  .      回転扉: z-3 .  .  .  .  .
         z-2 %  v  %  %  %              z-2 %  %  o  %  %      drum cell D at (0,-1)
         z-1 %  S  S  2.6%              z-1 o  o  D  o  o      E and W arms reach the ring lanes x = ±3
         z 0 %  S  S  1.3%              z 0 %  %  o  %  %
         z 1 %  %  %  0  %              z 1 %  %  o  %  %      stage S 3.9, landing v −.5, ramp in x = 1
```
Both checked in whole worlds: nothing lost, everything reached [m] (`mix.ts`). 外縁 (landform court) and サーカス (trolley ring) have no court; there 鐘楼 stands in view within 24 cells of the start.

## 2.2 鐘楼 — the bell you can reach (exactly one per world)
*A black flared skirt, an open loft, a bell 1.3 m wide against the moon, one lamp under the upper roof: it is from here that the night bell rings.*
```
 plan, heights            section looking north                14.8 ridge, lamp storey 11.6–12.6
   2.1  →2.1→4.2  4.2      14.8      ◆                         8.0 eave of the big roof 9.6 × 9.6
   ↑      %bell   4.2 ★    12.6   ▟▔▔▔▙  lamp (goes dark)      6.9 beam, bell rim 4.9
   0-2.1  %       ┆rope     8.0 ▟██████▙                       4.2 deck, rail 5.25
 → 0      0       0   →     4.2 ═╧═(┃)═╧═   0 skirt 袴腰       ★ = where you strike, (2.9, 0)
          ↓                  0 ▟▁▁▁▁▁▁▁▁▙
```
- Cells: 3×3, centre body. (0,2)(1,2)(2,2) flat 0; (0,1) ramp 0→2.1; (0,0) flat 2.1; (1,0) ramp →4.2; (2,0)(2,1) deck 4.2. Mouths W (0,2), S (1,2), E (2,2), at least 2. Outer edges of the foot row wall, of the upper cells rail. Edge (2,1)|(2,2) shut by a rail.
- Times foot → striker 20 m: walk 6.4, sprint 2.4, mask 2.5 s [m]. Joined with real `movePlayer`, no corner traps [m].
- **Rope** (`Drop`): lean against the gap of the south rail at (4, 1.8) for .25 s: slide 4.2 m in .6 s to (4, 3.2), then .45 s at 55 % pace. A mask turns back: 28 m = 3.5 s. One-way; masks never use it.
- **Rule.** 「鐘を撞く」 within 1.8 m of ★, **once per run**: `night.strike(foot, 0)`. Calm or lull: the ordinary 12 s warning begins now with the tower as its spot. Warning already on: only the spot moves. Then everything as always (toll, phase +1, 35 s of hunt at the tower, reward). Refused in a hunt, in the finale, and in the first 3 min of a first night.
  After it the rope lies on the deck and the lamp in the crown is dark (seen from afar). No immediate toll: hunters came within 6 m in 42 % against 29 % [c].
- **Every toll of the night sounds from here** (pan and loudness by distance, floor −8 dB so it is always heard); the log swings if in view.
- Lookout on the deck. Masks: walk it, patrol stop at the foot.
- First visit: a crown with one lamp, seen 66–115 m over open courts [m]. Later: you strike beside a guarded gold bead and leave by the rope.
- Lamps: crown (0,12.1,0) 6, foot 4 at (−4,2.6,4). Sounds: rope creak, log, existing bell. 6,000 / 2,500, of it 2,000 above 4.5; bell and log in the movers. Never under the decks. Map: bell under a roof.
- Skins: 外縁 火の見櫓, open ladder frame, 半鐘 · 深淵 chain from the vault, no upper roof, the lamp hangs · サーカス 力試しの塔, striker with a scale and a lamp on top · オーケストラ tubular bells 9 m · 霧嶺 station bell on concrete · パラレル traffic bell on a footbridge · 紅玉旅館 the page's bell, brass · エラー 道成寺, bell over a noh floor, black disc.

## 2.3 栄螺堂 — two stairs that never meet
*A narrow dark tower whose lit window bands climb round it at a slant; nothing else in the house is not level.*
```
   a2     a3    %          each arm cell climbs 1.2: 0 → 1.2 → 2.4 → 3.6 at c, then down again
   1.2-   2.4-             section: skirt eave 6.62 over a 12 × 12 shell, second eave 11.75, 宝珠 16.8
 → a1  ┆  c 3.6 ┆  b1 →    ┆ = lattice (you see who comes up the other stair), % = body, all else wall
   0-1.2                   newels 1.2 × 1.2 on the hinge of every quarter turn: (−2,−2) (2,2) (−6,−2) (6,2)
   %      b3    b2
```
- Seven nodes in a chain, mouths W and E on opposite sides, 8 steps apart. All six arm cells are `winder`s; continuous to 0 mm at every open edge, level at both mouths [m]; slope 38 % on the walking line.
- Through, 23 m: walk 7.3, sprint 2.7, mask 2.9 s [m]. Eye climbs ≤ 3.2 m/s.
- **Rule: none.** Whoever follows you up one stair can be left by the other; two masks, one on each, are a trap that you see through the lattice in time. c is a **lookout**: 1.2 s still → 「見渡した」 (once), the two districts next to it inked thin, marks of all structures ≤ 96 m.
- Shell from `lab/carpenter/sazaedo.ts` with one floor instead of two; the "other way" of the original is painted as slanting bands on the outside. Window bands follow the lift of the cell behind them.
- Lamps: c (0,5.7,0) 5, great lantern (0,10.2,0) 6, doors 2×4. First sight ≥ 40 m wanted: of the legal spots the one seen from most lanes at 40–90 m wins (it shows 77–135 m over open courts [m]).
- 8,000 / 3,400, 3,500 above 4.5 (the one allowed great crown). Sounds: boards, higher in tone with each cell. Never under the decks. Map: a shell.
- Skins: サーカス すべり塔 red and white · 深淵 dry-stone shaft, lamp far up · オーケストラ organ stair · パラレル twin concrete stairs, one lit · 紅玉旅館 atrium stair round a cage without a lift · エラー the slant runs the wrong way inside.

## 2.4 輪蔵 — the library that turns
*An octagonal lacquered bookcase as big as a room, one slot straight through it.*
```
   %  ↑  %     state 0: slot N–S     drum radius 1.95, slot 1.5 wide × 2.3 high
 →  o (D) o →  state 1: slot W–E     corners: 1.25 × 1.25 at (±1.375, ±1.375), always
   %  ↓  %     hall eave 5.4, ridge 9.0; gates: 1.2 × 1.5 at ±1.35 on the shut axis, all four while it turns
```
- Centre node + one per arm; an arm without a lane is a shelf. **A site needs at least one N or S mouth and one E or W mouth, and a way round ≤ 60 m between any two of them**: 173 of 182 legal draws in 祭殿, 159 of 166 in サーカス, median 24 m [m] (`drum.ts`).
- **Rule.** Only from inside: 「押して回す」. Led to the middle in .15 s, turn 1.2 s, then the pawl holds `max(8, way/8.1 + 1)` s. Longest way 60 m = 7.4 s for a mask: the drum never shelters anybody for good [m].
- Graph: the two shut arms leave each other, the house around keeps both; masks get the new gate list at once and go round. The turn does not start while a mask is in the hall's centre cell. Closing gates push bodies out along the axis at 2.5 m/s (≤ .62 s, 383 cases [c]).
- Noise: `hear(site,0,{radius:40,limit:1,cause:'drum'})`. Four quarter turns in a run: 「一巡。ひと通り読んだことになった。」, the bell rests 60 s, once.
- Read from 20 m: a bright door in the far wall = open; drawers = shut. Four `SightDoor`s.
- First visit: a dead end of gold and red, or a corridor of books. Later: enter with a mask 6–10 m behind, turn, leave to the side.
- Lamps: four arms (±4, 3.0) 3, none in the drum. Sounds: wood on iron, grinding 1.2 s, pawl. 5,500 / 2,300 + drum 2,000 / 900 in the movers. May stand under a deck (flat roof 4.4). At most one in a district with a turning panel of the corridor crew (**CHECK**). Map: circle with a slot, turned as it stands.
- Skins: サーカス 鏡の回転木馬 (never in the ring |x|,|z| ≤ 8 cells) · 紅玉旅館 回転扉, brass and glass (glass = sight passes, `SightDoor`s stay open) · 深淵 sluice drum · オーケストラ organ case · 霧嶺 ore turntable · パラレル white, no marks at all.

## 2.5 太鼓橋 — the drum bridge
*A black arch with red rails; with the still water it is a full circle.*
```
 plan  → o o o o →      section  crest h ____            h = min(1.4, .4 per cell): 1.2 / 1.4 / 1.4 m for 3 / 4 / 5 cells
        ~~~~~~~~~        0 ___.-'        '-.___ 0        four tiers of leaning timbers under it (猿橋), each with a little roof
```
- Straight, 12/16/20 m, water on both long sides, joins two lanes ≥ 10 cells apart. Never a link the sector plan needs. Boxes: two strips |across| 1.36…2.0, maxY .95. Deck 2.72 m clear.
- Sprint 1.3 / 1.7 / 2.2 s [m]. Price: a lamp at each end (diagonal, 5 cd), nothing hides you; running is heard 1.3 × as far on the hollow boards.
- **Crest.** With 1.4 m the flat line of sight of a mask is still true. A crest of 1.6 / 2.0 / 2.2 hides a standing man on the far bank from a mask (−.16 / +.23 / +.43 m [m]) and would be the better picture and the better game: raise the constant `CREST` when `reliefBlocked` (corridor crew) is asked by masks, flash and lamps. Not before.
- 3,000 / 1,300. May stand under a deck. Sounds: steps hollow. Map: an arch.
- Skins: 外縁 earth bridge without rails (boxes stay, as reeds) · 深淵 natural rock arch · サーカス tightrope frame over a plank way · オーケストラ keys as treads · 霧嶺 ore bridge, only on level ground · パラレル footbridge · 紅玉旅館 glazed passage.

## 2.6 懸け舞台 — the stage from which one jumps
*A lit stage on crossed stilts over black water, one gap in its rail.*
```
 v  %  %   landing −.5 → 0      section   10.4 roof ridge over the rear half
 S  S  2.6                               3.9 ══════╗ gap 1.6 in the rail
 S  S| 1.3                                 ╫ ╫ ╫ ╫ ║   4.4 m, .95 s
 %  %  0  →                              −.5 ~~~~~~~~v~~~ steps to the lane
```
- 3×4 cells. Ramp (2,3) 0→1.3, (2,2) →2.6, (2,1) turns west →3.9, stage (0..1, 1..2) 3.9, landing (0,0). `|` = shut (rail). Foot mouth S or E, landing mouth N or W: four plans (`butaiSN` …), all walked [m]. Newel 1.0 at (2,0).
- **Rule** (`Drop`): lean against the gap .25 s, or 「飛び降りる」: .95 s of fall to the centre of the landing, .5 s stagger at 55 % pace, splash heard 60 m (2 masks). Nobody falls by accident: rail everywhere, lamp under the gap, three hanging boards.
- **The one behind you follows.** A chasing mask ≤ 3 m from the edge within 4 s of your drop is carried by the same device: stands 1.1 s, falls .95 s, goes on. You gain 1.1 s, no more [m]. All others walk back: 56–72 m = 7–9 s [m].
- Water cells: visitor and masks ×.45 in the landing cell; steps count as running; 泥這い is not slowed. The landing is not a dead end for the graph (its lane) and the ramp has its own mouth, so no node is lost.
- Foot to gap 17 m: walk 5.2, sprint 1.9, mask 2.0 s [m]. Lookout on the stage. Lamps: hall (−4,5.6,0) 5, gap (−4,3.3,−3) 2.5, foot 4. 5,000 / 2,100, 1,600 above 4.5. Map: stage on stilts with an arrow down.
- Skins: 霧嶺 投入堂 on a crag, landing in fog · 深淵 pump gallery · サーカス diving tower · オーケストラ the opera box · 外縁 tree house · パラレル balcony without house · 紅玉旅館 broken gallery over the winter garden.

## 2.7 大屋根 — over the hall
*A stair leads up on to the tiles; there is the sky, the ridge turret, and every step can be heard.*
```
              R    R    R    1.4  0 →      7 × 3 cells. R = roof ring: 3.6 at the eaves, pyramid of pitch .375, up to 5.1 at the turret
              R    T    R                  T = 太鼓楼, 4 × 4, eave 8.6, finial 10.5 (body)
 → 0→1.4  →3.6  R    R    R                section: a closed hall 12 × 12 under R; nobody walks in it, a lamp burns behind its paper
```
- Replaces the roof over 百柱の間 of the vertical proposal, which needed two floors over one point.
- Boxes: outer edges rail; turret and shut inner edges wall; newels 1.2 at (−10,6) and (10,−6) when the stair turns. Lift ≤ 5.1, continuous everywhere [m].
- Foot to foot 34 m: walk 11, sprint 4.1, mask 4.3 s [m]. Two ways round the turret (a lap is 32 m): one mask alone cannot corner you there, but every lap on the tiles calls the next one, and two close both stairs.
- **Rule**: tiles talk: every step not crouched counts as a run for `hear` (zone `loud`). Lookout along all four eaves. Open sky; exposure as under the moon.
- Lamps: turret (0,7.4,0) 5, feet 2×4. 6,000 / 2,500, 2,000 above 4.5. Not under the decks. Sounds: tiles, two pitches, one loose tile per side. Map: a wide roof with a knob.
- Skins: 紅玉旅館, オーケストラ, 深淵 have no sky: 小屋裏, the same floor under a second vault with trusses · サーカス tent roof on masts · 霧嶺 ore shed, tin · パラレル flat roof with aerials.

## 2.8 校倉の床下 — under the store that nobody may open
*A black log hull floats a metre above the ground; under it forty-odd posts and the feet of whoever walks round it.*
```
   o ↑ o     hull floor 1.10 (clear 1.05), hull to 4.4, ridge 9.9      posts 8 × 8, .30 thick, pitch 1.333 (±.667 … ±4.667):
 → o o o →   skirts between the outer posts, mouth 1.6 × 1.05          the cell lines x, z = −4, 0, 4 stay free
   o ↓ o     one lamp at the great lock                                (7 × 7 at 1.5 m puts a post into the axis: refused)
```
- 3×3 cells, all floor, mouths up to 4, way round between any two ≥ 14 cells. Only for the crouched: 12 m = 7.1 s; round it 56 m = 6.9 s for a mask [m]. So it is no short cut but a vanishing. All pairs joined, no corner traps with 64 posts [m].
- Zone `low`: `posture.forced`, sprint ignored, .5 m beyond the mouth too. A standing visitor meets the gate boxes 1.8 × .36 in the mouths.
- **Masks.** Skirts are solid for *their* sight; for the drawing they are open (the visitor sees feet and lamplight pass: that is the scene). The searcher goes to the mouth you were last heading for, bends 3 s, looks along its row (8 m), waits 6 s, takes the next. After 10 s of you inside the boards creak and masks may come in (≤ 1.9 m/s, drawn bent).
  They leave when you have been out 10 s; gates shut only when the place is empty. 泥這い comes in at once.
- Before a mouth shut to it a mask runs to the nearest reachable mouth instead of losing its target (`standIn`).
- Lamps: lock (0,2.6,5.6) 3; none below. Sounds: hull creak (once, at 10 s), dust. 4,500 / 1,900; flat roof 4.4 under a deck. Map: hull on legs.
- Skins: 紅玉旅館 kitchen store on brass wheels · 外縁 thatched 高倉 · 深淵 pump house · オーケストラ under the raised seats · サーカス wagon · 霧嶺 tank on legs · パラレル a container.

## 2.9 水車小屋 — the wheel that drowns your steps
*Wet black spokes turn in lamplight behind a rail; it never stops.*
```
 → o  o  o →    passage 12 × 3.6, node line z −2        wheel Ø 4.2, .8 wide, 16 paddles, 7 turns a minute, axis (0,1.9,2.4)
   %  W  %      rail box z 0 (12 × .4, maxY .95 before the wheel, wall beside it); mouth also N of the middle
```
- **Rule (first version)**: always on. Within 14 m of the axis your steps, doors and slams count ×.25 for `hear` (zone `hush`); thrown bells, light and sight as always. It drowns the wooden rattle of gates for you too.
- **Second step, only if the first is too weak on people**: a sluice 「樋をあける」, 40 s with 40 m reach and a 14 m cap, 75 s to refill, calls one mask within 70 m (masks setting out 1.36 → .14 [c]). Same file, constant `SLUICE=false`.
- Masks stop in the passage and look at the wheel 1.4 s (existing manner).
- Lamps: (0,2.9,−2) 5 and (3,2.4,2) 2.5 behind the spokes. Sounds: water noise, a paddle every .54 s, both loops, volume by distance; no beat changes. 3,500 / 1,500 + wheel 700 in the movers. Roof 5.4, 4.3 under a deck. Map: wheel.
- Skins: 外縁 揚水風車 · 深淵 bucket wheel · サーカス barrel organ · オーケストラ bellows room · 霧嶺 snow fan · パラレル air conditioner as big as a house · 紅玉旅館 boiler room · エラー the wheel turns backwards, the water runs up.

## 2.10 大座敷 / 遠い家 — for somebody four times your size
*A small lit hut stands about twelve metres off; you walk and it does not come nearer, it only gets bigger.*
```
 u −5.85 …5.85, v −7.8…7.8 (an existing 3 × 4 room)      section: ridge 13.4, eave 8.4, ceiling 9.6, lintel 7.0, your door 2.1
 ┌──┤door├────┐  L lamp 1.1 × 1.1 × 3.2   bed 3.8 × 8, +.32 with .3 m ramps
 │ L ▒quilt▒  │  Q hollow under the turned quilt: 2.4 wide, 3.0 deep, 1.15 high, open at two sides (E, S)
 ┤   ▒▒Q▒▒  T │  T tray with bowl 1.2 × 1.2 × .45, H fire box 1.8 × 1.1 × 1.2
 │ H ▒▒▒▒▒    │  east side = court: four giant shoji, no door
 └──┤door├────┘  all 12 nodes joined [c]
```
- Site: a 3×4 room, one long side facing ≥ 3 cells of court or moat, clear of decks and stairs, not the altar room, no red or gold bead, but **always one blue bead or a note in it**: the detour pays. 1–6 such rooms per world [c]. None → left out.
- **Rule**: Q is `low`: a crouched body in it is not seen from outside its two openings and masks search it only when they saw you go in. It is **gone after toll 2**. No prompt.
- 遠い家 (外縁, always): the same inside; outside a thatched farmhouse 4:1, veranda at 1.7 m, sandals a metre long, toes outward. 48 m away it covers the same 13.7° as a 3.35 m hut at 12 m [c]. Fallback when no room fits in 外縁: 鐘楼 alone greets.
- Lamps: L 12 cd at (−4.6,3.0,−5.2). Sound: none; −6 dB of house tone inside. A breath of steam over the bowl (3 quads). 4,000 / 1,700 inside plus roof 2,000 (遠い家 +2,500 / +1,000). Map: a house drawn too large.
- 紅玉旅館: 特別室, a bed with a bell cord. パラレル: a room of plastic furniture.

## 2.11 入子の家 / 同じ小屋
**入子の家 (祭殿, 外縁)** — *Five houses in a row, each a little smaller; the last light belongs to a house the size of a matchbox.*
```
 → [1] [2] [3] [4] [5]·6·7      scale 1.0 .86 .74 .64 .55, seen only .30 .12     lintel 2.10 1.81 1.75 1.45 1.20
                      ↓         clear width 2.72 … 1.52, doors 1.72 … 1.36       lamps 7 5 4 3 2 cd, one per house
```
- 7×1 cells, 5 walked, 2 body; mouths W and S of cell 5; saves ≥ 8 cells. `low` only in houses 4 and 5 (8 m, 4.7 s). Entered by day pace it costs nothing; with a mask < 8 m behind you are caught in house 5, with ≥ 10 m you are out ahead [c, recomputed for the shorter low part: e]. Never on the shortest way to a bead. Rows of narrow boxes .12.
- 4,000 / 1,700. Sound: cloth against wall, crouched only. Map: five shrinking squares.

**同じ小屋 (霧嶺, always, built first)** — *Out of the back door of each hut you see one lit square in the fog: the next hut, the same one.*
```
 → [1]━━[2]━━[3]━━[4]━━[5] →    9 × 1 cells, huts on the odd cells, rope between red poles; 5 × 1 with three huts where nine cells do not fit: the usual case
```
- 1:1, no crouch, walls of the huts full, between them rail. Doors 1.72. Signs 一号小屋 … 四号小屋, the fifth again 一号小屋. Book in hut 3 (`note` interface): 「一名、通過。異状なし」. Shelter: fog does not thin the torch inside. 36 m: sprint 4.3 s [m].
- Level ground only (|z − 76k| ≤ 26 m): 12 of 44 legal draws of the long, 45 of 65 of the short form [m]. 4,500 / 2,200. Map: five equal squares.

## 2.12 水昇り — the water hoist
*A rope, a barrel under a dripping pipe, a wooden plate; when the bamboo has said "kon", a storey takes 2.5 seconds.*
```
 7.6 arm ══╤══      one alcove cell under the edge of the second deck (rows 3–4, columns 1–3), open to one lane
 4.8 barrel│ ═deck  plate 1.6 × 1.6 at the centre (no box), shaft box x 1.1…1.85, z ±.5, posts .14 in the corners
   0 lane  ▭        gate in the deck rail: never open, the ride passes it
```
- **Rule.** Up, barrel full: 「歯止めを外す」, .4 s, 2.5 s, swung .7 s on to the deck; `elevation` 0 → 4.8 like `HotelElevator`. Down 5 s, silent. Call 4 s. Refill 40 / 60 / 90 s by phase; not full: 「水が、まだ満ちない」. Crash on arrival: `hear(radius 45, limit 1)` on both storeys.
- A pursuer ≥ 11 m behind misses you; before 1.3 s he still has you [c]. Shut in finale and during the first 3 min. Stairs instead: ≥ 112 m [c]. This is the only structure that changes the storey.
- The cell is reserved (no bead, no home, no waking point): the only dead end we add, one cell.
- Lamp (0,3.4,1.2) 4. Sounds: drip, *kon* once at full, rope, crash. 1,200 / 700 + plate, barrel, rope in the movers. Map: barrel and rope. Skins: cage in サーカス, stage lift in オーケストラ, goods lift in パラレル.

# 3. The system

## 3.1 Files
```
app/structures/types.ts     system    all types below, nothing else
app/structures/place.ts     system    byte tables, broad pass, detail, choice, greeting
app/structures/shell.ts     system    cells, joined(), edge boxes, reserved set → what the layout and the lead's loop need
app/structures/runtime.ts   system    StructureRuntime: states, gates, prompts, drops, zones, bells, snapshot
app/structures/index.ts     system    KINDS (the only list), planStructures, buildStructures, createStructureRuntime
app/structures/lift.ts      heights   height(), structureLift, pace       (reference: lab/final/lift.ts)
app/structures/look.ts      heights   lookout sets, roofscape
app/structures/crouch.ts    heights   low zones: forced posture, speed caps, bent drawing
app/structures/joinery.ts   towers    from lab/carpenter/joinery.ts
app/structures/movers.ts    machines  the two instanced draws
app/structures/ride.ts      leaps     Drop, Carry, Hoist
app/structures/water.ts     courts-a  the transparent plane and what hangs below it
app/structures/kinds/<id>.ts          one file per kind, default export `Kind`; courts: kinds/court-<name>.ts
```

## 3.2 `types.ts` (binding, verbatim)
```ts
import type {Kit} from '../build-kit.ts';
import type {Obstacle,Position} from '../movement.ts';
import type {StageId} from '../stage-profile.ts';
import type {SightDoor} from '../sightlines.ts';
import type {Cell,Room} from '../shrine-layout.ts';

export type KindId='court'|'taiko'|'butai'|'shoro'|'sazae'|'yane'|'rinzo'|'azekura'|'suisha'|'grand'|'narabi'|'hoist';
export type Dir=0|1|2|3;                                  // 0 east, 1 south, 2 west, 3 north
export type Edge='wall'|'lattice'|'rail';                 // maxY 3.4 / .95 / .95
export type CellAt=readonly [i:number,j:number];
/** Cell of the structure and the side it opens on. */
export type Mouth=readonly [i:number,j:number,to:Dir];
/** Heights of the drawn floor over one cell. winder: comes in by `from`, leaves by `to`, hinge = the corner they share. */
export type Shape={k:'flat';h:number}|{k:'ramp';to:Dir;h0:number;h1:number}|{k:'winder';from:Dir;to:Dir;h0:number;h1:number}
  |{k:'arch';axis:0|1;length:number;crest:number}|{k:'hip';eave:number;pitch:number;half:number;cx:number;cz:number};
/** low: crouch only (value = clear height); hush: factor on the noise of steps; loud: steps count as running; wade: factor on pace;
 * lookout: seconds to stand still; reserved: nothing may be placed, wake or live here. low, wade and gate cells are always reserved. */
export type ZoneKind='low'|'hush'|'loud'|'wade'|'lookout'|'reserved';
export type Zone={kind:ZoneKind;value:number;rects:readonly (readonly [x1:number,z1:number,x2:number,z2:number])[]};
/** A way with no return: lean against `edge` for `hold` seconds or press; the runtime moves the body, no gate opens. */
export type DropSpec={edge:readonly [x:number,z:number,out:Dir,width:number];to:readonly [x:number,z:number];hold:number;fall:number;
  stagger:number;noise:number;prompt:string;/** may a chasing mask on the heels follow */carries:boolean};
/** One footprint variant. rows: 'o' floor, '#' body, 'v' landing, ' ' nothing. */
export type Plan={rows:readonly string[];mouths:readonly Mouth[];need:number;/** stepping cells a mouth may add */stub:0|1|2|3;turns:readonly number[];
  shut:readonly (readonly [CellAt,CellAt,Edge])[];/** closing of open edges per cell, default 'wall' */outer:(i:number,j:number,to:Dir)=>Edge;
  /** by "i,j", default flat 0 */lifts:Readonly<Record<string,Shape>>;boxes:readonly Obstacle[];/** moving collision per state, local */gates:readonly (readonly Obstacle[])[];
  /** gates only for a standing visitor / only for masks */crawl?:readonly Obstacle[];zones:readonly Zone[];drop?:DropSpec;
  /** least walk round between two mouths, longest one, in cells */gain:number;within?:number;water?:boolean};
export type Tris={high:number;phone:number;/** above 4.5 m, High */crown:number};
export type Kind={id:KindId;name:(stage:StageId)=>string;plans:readonly Plan[];/** 0 switches the kind off without moving any other */max:number;
  top:number;underDeck:boolean;tris:Tris;/** 12 × 12 cells of 1 px, for the ink map */mark:(stage:StageId)=>readonly string[];
  /** yields at least every 1,500 triangles */build:(kit:Kit,p:Placed,skin:Skin)=>Generator<void>;
  movers?:(p:Placed,skin:Skin)=>readonly MoverSpec[];rule?:(p:Placed,ctx:RuleContext)=>Rule};
export type Skin={stage:StageId;fine:boolean;random:()=>number};
export type Placed={index:number;kind:KindId;plan:Plan;name:string;/** world cell of (0,0) and quarter turns, >=4 mirrored */x:number;z:number;turn:number;
  centre:Position;/** world cells, same order as local */cells:readonly {x:number;z:number;i:number;j:number;floor:boolean}[];
  mouths:readonly {cell:CellAt;lane:CellAt;stub:readonly CellAt[];to:Dir}[];/** longest way round between mouths, metres */way:number;
  sector:number;top:number;point:(u:number,v:number)=>Position;local:(x:number,z:number)=>Position;box:(o:Obstacle)=>Obstacle};
export type MoverSpec={part:'beam'|'lathe';key:'wood'|'red'|'gold'|'steel';size:readonly [number,number,number];group:string};
/** What a kind may do while the night runs. No kind sees enemies, scene or camera directly. */
export type RuleContext={random:()=>number;hear:(at:Position,o:{radius:number;limit:number;cause:'drum'|'leap'|'hoist'|'sluice'})=>void;
  strike:(at:Position)=>boolean;rest:(seconds:number)=>void;power:(lamp:string,candela:number,seconds:number)=>void;cue:(name:StructureCue,at:Position)=>void;
  say:(line:string,oncePerRun?:boolean)=>void;masksNear:(at:Position,metres:number)=>number;phase:()=>0|1|2};
export type StructureCue='drum-turn'|'drum-pawl'|'rope'|'log'|'leap'|'splash'|'tile'|'hollow'|'creak'|'cord'|'hoist-up'|'hoist-crash'|'kon';
export type Rule={state:()=>number;prompt?:(p:Position,floor:number)=>string;use?:(p:Position,floor:number)=>boolean;
  step?:(dt:number,p:Position,floor:number)=>Ride|null;toll?:(count:1|2|3)=>void;pose?:(group:string,out:Float32Array)=>void;reset?:()=>void};
export type Ride={x:number;y:number;z:number;floor:number;done:boolean};
export type StructurePlan={stage:StageId;seed:number;placed:readonly Placed[];/** world cells to add to the layout */cells:readonly {x:number;z:number;h:number;structure:number}[];
  joined:(ax:number,az:number,bx:number,bz:number)=>boolean;reserved:(x:number,z:number)=>boolean;tris:number};
/** What look.ts reads of the finished layout. */
export type LayoutView={cells:readonly Cell[];grid:ReadonlyMap<string,Cell>;courts:readonly {x:number;z:number}[]};
```
`grand` and `hoist` have a `Plan` too, but are placed by their own finder (`place.ts` `findRoom`, `findDeckEdge`). The court kinds are one `Kind` `court` whose plan is chosen by stage.

## 3.3 Entry points
```ts
// index.ts
export const KINDS:readonly Kind[];
export function planStructures(input:{stage:StageId;seed:number;salt:number;grid:ReadonlyMap<string,Cell>;free:(x:number,z:number)=>boolean;rooms:readonly Room[];
  avoid:(x:number,z:number)=>boolean;spawn:Position;budget:number}):StructurePlan;
export function* buildStructures(kit:Kit,plan:StructurePlan):Generator<void>;
export function createStructureRuntime(plan:StructurePlan,ctx:RuleContext):StructureRuntime;
// lift.ts
export function height(s:Shape,u:number,v:number,U:number,W:number):number;
export function createStructureLift(plan:StructurePlan):(x:number,z:number)=>number|null;       // null: ask the relief
export function slopePace(rise:number,run:number):number;                                       // 1/(1+1.1*max(0,|rise/run|-.3))
// look.ts
export function lookoutSets(plan:StructurePlan,layout:LayoutView,roof:number):readonly {placed:number;cells:Uint32Array}[];
export function* buildRoofscape(kit:Kit,layout:LayoutView):Generator<void>;
// crouch.ts
export function lowAt(plan:StructurePlan):(x:number,z:number)=>number;                          // clear height, 0 = open
export const LOW_MASK_PACE=1.9,LOW_DROP=1.2;                                                    // m/s; figure drawn 1.2 m lower, bent
// runtime.ts
export class StructureRuntime{
  readonly riding:boolean;readonly revision:number;                                             // revision changes with any gate
  gates(who:'visitor'|'visitor-low'|'masks'):Obstacle[];                                        // same array until revision changes
  readonly sightDoors:readonly SightDoor[];
  zone(kind:ZoneKind,x:number,z:number):number;                                                 // byte table, no allocation; 0 = none
  hush(x:number,z:number):number;                                                               // factor for `hear` scale
  prompt(p:Position,floor:number,standing:boolean):string;interact(p:Position,floor:number):boolean;
  step(dt:number,p:Position,floor:number,move:Position):Ride|null;                              // as HotelElevator.step
  standIn(p:Position):Position|null;                                                            // where masks should run while the visitor is behind a gate
  toll(count:1|2|3):void;settle(seen:(cell:number)=>boolean,p:Position,dt:number):void;         // bell changes, carried out unseen
  evict(p:Position,dt:number):Position|null;                                                    // 2.5 m/s out of a closing gate
  finale():void;reset():void;snapshot():{states:number[];used:number[];tolls:number}
}
```

## 3.4 Placing (`place.ts`), called by the layout generator after courts, moats and bridges are known and **before** `encloseLayout`
Streams: `sub(f)=seededRandom((seed^salt^0x5c0e7a^fnv(f))>>>0)`, one per family plus `'mix'`. No other stream of the game is touched; `max:0` for a kind changes no other kind's draw, only its neighbours by the distance rule.
```
1  tables      119×119 bytes: F free (court, moat, grove, mass; not reserved, not avoid), L lane (corridor or bridge; no room, stair, railway, finale lane)
               reserved: moon axis x −2…2, z −14…−4; trolley ring; landform courts; two cells beside the railway; 霧嶺: |4z−76k| > 26
2  court       fixed, by stage (table §1)
3  order       shoro → [霧嶺: narabi9, else narabi5] → sazae (r<.62) or yane → taiko or butai (r<.5, second one r<.5) → rinzo or azekura (r<.5) → suisha (r<.7)
               → narabi (祭殿, 外縁, r<.4) → grand (findRoom; always 外縁, else r<.5) → hoist (findDeckEdge; only where suisha was not drawn; not in 霧嶺, 紅玉旅館)
               a family already in the court is skipped; a family without a site is replaced by its partner, else left out
4  broad       per plan and turn: all body cells F, ≥ need mouths meet L within stub+1 cells; two byte reads per test
5  detail      at most 120 drawn spots per family (240 for a greeting): stubs run beside no other lane; no straight run over 13 cells through a mouth;
               way round ≥ gain, ≤ within (BFS, lanes only, limit 40); water plans have water on both long sides;
               ≤ 60 % of the free cells of the court it stands in; cells with one way out become body
6  choose      first 5 legal spots at ≥ 13 cells from every other centre → the one seen from most lanes within 44 m (crowns: 40–90 m)
7  greeting    外縁, サーカス: shoro within 24 cells of the start, its crown visible from a lane ≤ 14 walking cells away; if none, within 30, unseen
8  budget      Σ tris.high ≤ 36,000, else the last optional one (suisha, second water one, narabi) goes; then `fine:false` for the last one placed
```
`joined(a,b)` is false if exactly one of the two belongs to a structure and the edge is not a mouth, or the pair is in `shut`; `encloseLayout` treats such neighbours as if there were none, but puts no wall there: `shell.ts` returns the edge boxes with the right `Edge`.
Output cells carry `structure:index` and the `kind` of their sector (bead colour depends on it). Structure cells get no ceiling, wall or lamp from `app/house/*`. The planned cost is ≤ 30 ms in a slice of its own; the prototype takes 28–280 ms CPU with string keys [m], so typed arrays are not optional.

**Checked in whole worlds** (`mix.ts`: this order, plans raised with `encloseLayout`, both gate states): 27 worlds, seeds 1–3 of all nine stages: **ways lost 0, nodes unreached 0**, 6–8 placed (mean 7.0), nearest two centres 53 m apart, the greeting in view in 6 of 6 worlds of 外縁 and サーカス [m] (`out-mix.txt`).
Seed 4 of all stages, run from the same script by somebody else on the machine, says the same (`out-mix-by-others.txt`). **Not covered**: 大座敷 (drawn by lot, not raised), 水昇り and 入子の家 (never drawn in these worlds), 霧嶺 with the long row of huts (it found no level place in any of the four worlds, the short one always did); more than four seeds; the final corridor generator.

## 3.5 Height
`liftAt(x,z) = structureLift(x,z) ?? relief(x,z)` is the one function of floor, camera, figures, items, lamps and flash; the lead composes it. Lookup: cell → `Int16Array owner` → local cell → `height()`; no allocation. Outside of the lanes (beams, water, roofs) structures write absolute y.
- Mouth lane and stubs are level pads at 0: `planStructures` hands their cells to the relief as `levelPads` (**CHECK** name). In 霧嶺 the terrace height is a constant over the footprint (level rule in step 1).
- **Continuity is a type test**: every open edge ≤ .02 m, every mouth ≤ .02 m, slope ≤ 60 % at 2 m from a hinge. All plans of §2 pass [m]: largest step 0.000, steepest walking line 55 % (大屋根 second ramp), inside a hinge up to 90 %, which the newels keep to the last .6 m.
- Pace: `slopePace` on the step actually taken, for visitor and masks. Eye speed at a sprint ≤ 4.0 m/s everywhere [m]; the camera filter of the relief crew smooths it, reduced motion halves the lag.
- Drops and rides return an absolute y; `elevation` stays 0 except for 水昇り.

## 3.6 Paths
Structure cells are ordinary nodes. Gates enter through `setMechanismBlockers` (circus list + `gates('masks')`, a new array only when `revision` moved). Drops are **not** graph edges; `Enemies.carry` covers the only case that needs one.
```ts
// wanted from the gameplay unit, shrine-gameplay.ts
standIn:((p:Position)=>Position|null)|null;                    // asked when the target has no reachable node; result replaces it, chase goes on
carry(id:number,to:Position,wait:number,seconds:number):boolean;// no steering for wait+seconds, drawn on the parabola, then planIn=0
paceAt:((x:number,z:number)=>number)|null;                     // factor or cap ≤1: slope, wade, low
quiet:((x:number,z:number)=>number)|null;                      // extra factor on `scale` in hear() for steps, doors, slams
avoid:((x:number,z:number)=>boolean)|null;                     // homes, patrol stops, hunt spots, beginFinale, sleepers' waking points
// night-clock.ts
strike(origin:Position,floor:number):boolean;                  // calm|lull → warning(warnSeconds, origin); warning → origin; else false. Keeps calmHold, stopped
```

## 3.7 Sight
- Edge `wall` → a `SightWall`; `lattice`, `rail` → none. Shut gates → `SightDoor.progress` 0. 校倉 skirts: solid in the masks' obstacle list only.
- **Lookouts** (`sazae` c, `shoro` deck, `butai` stage, `yane` ring): one fixed bit set per structure, computed once in a slice: from 5 eye points at lift + 1.68, a cell is in if a line to its roof edge (4.6) or, for courts, to its floor passes over all roofs ≤ 4.6; range 90 m. `Sightlines.alsoSee(set|null)` adds it while the visitor stands in the zone.
  It only adds what is *drawn*; masks keep the flat sight, in both directions. Nobody up there is seen from a lane unless a rail edge gives the line.
- **Roofscape**: one pitched cap of 12 triangles per roofed cell, its own range, drawn only while a lookout set is active, ≈ 8,000 in view [c]. If the corridor crew's far eaves already cover roofs from above, drop it (**CHECK**).
- 霧嶺 has no `Sightlines`, only fog: the sets are skipped there. サーカス: pass the runtime's `sightDoors` as well, today it passes none.
- Marks and names for the map: `seen` = own cells listed by `look()` within 40 m, or in the lookout set within 96 m.

## 3.8 Lamps
Through `bench.fixture`, which passes `floor` 0 / 4.8 / 9.6 for lamps below 4.62 / below 9.42 / above: the lamp field has three layers by world height, so every storey of a crown needs its own entry (as listed in §2). 1–5 per structure, ≤ 24 per world. Lamps never sit in a mover. `Kind.build` names them with
`kit.lampName(name)` (new, two lines) so that `RuleContext.power` finds them. The field takes `liftAt`. Shut gates shade the field only through `SightDoor`; the drum's change is one relight of its cell (≤ 1 per 8 s).

## 3.9 Movers
Two `InstancedMesh`: **beam** (chamfered unit box) and **lathe** (unit profile: bell, barrel, rings), ≤ 200 instances, ≤ 3,000 triangles, colours per instance. `pose(group,out)` writes one matrix per group, children are fixed offsets. Matrices are uploaded only for groups that moved and whose cells are in view; the wheel sleeps out of view, its angle is a function of time.

## 3.10 Finale and first night
At the omen: bell rope, hoist and sluice are tied up with a red cord (`finale()`). **Bridge, stairs, roof, drum, store and leap stay usable**: they are the visitor's knowledge of the house. The pursuers may enter the store at once, and the drum's pawl is 8 s flat. The lit way home gives cells of `low`, `wade` and the drum cost ×5, so it never leads through them.
First 3 minutes of a first night: drum, bell, hoist and leap refuse with 「まだ、固く縛られている」.

## 3.11 Words
Names: 鐘楼 栄螺堂 輪蔵 太鼓橋 舞台 大屋根 校倉 水車小屋 大座敷 入子の家 水昇り 無い塔 水底の家 空の客席 さかさの家 遠見の橋 遠い家 同じ小屋 投入堂 回転扉 火の見櫓 力試しの塔 道成寺.
Prompts (`[use]` + text): 鐘を撞く (small 影は、鐘のもとへ集まる) · 押して回す · 飛び降りる · 縄をつたう · 紐を引く · 歯止めを外す / 水昇りを呼ぶ.
Lines, each once per run: 見渡した · 一巡。ひと通り読んだことになった。 · 低い。屈めば入れる。 · 水が、まだ満ちない · 鐘は、まだ鳴り終わらない · まだ、固く縛られている. No line ever names an enemy.
Sounds: all synthesised in `soundscape.ts` from `StructureCue`; loops (wheel, water) by distance; the house tone sinks 6 dB within 8 m of 無い塔 and 大座敷. No sound of a structure depends on where a mask is.

# 4. Tests

Every package brings its own file `tests/structures-<package>.test.ts`; all run without a browser and without a world unless marked W (generator needed).

| package | must prove |
|---|---|
| system | each plan, each gate state: all mouths joined except shut arms and the drop; a .42 m body walks every pair with `movePlayer`; pushed in 16 directions from each node it gets back; .9 m free before each closing gate · same seed twice = same plan · `max:0` of one kind leaves every other kind's stream untouched · bell change never while a cell is listed or < 20 m · **W** 9 stages × 20 seeds: ways lost 0, nodes unreached 0, new dead ends 0 (hoist: 1), 6–8 placed (≥ 5 allowed in ≤ 5 %), no run > 13, budget ≤ 36,000, ≤ 30 ms |
| heights | edges ≤ .02 m, mouths ≤ .02 m, slopes; `structureLift` = null outside; mirrored turns give the same heights; lookout set contains no cell whose line is cut; forced crouch ends .5 m outside; sprint ignored in `low` |
| towers | strike: calm, warning, lull, hunt, finale, calmHold, stopped · once per run · rope: from every point of the gap, ends in the free centre, never with a mask as rider · after toll 2 no bell mover |
| machines | drum: visitor and mask inside each closing gate are free after ≤ .7 s; pawl ≥ way/8.1+1; **stall test**: an endless turner is reached by one mask within 30 s; hush factor only for steps, doors, slams |
| leaps | landing free for every plan and turn; carried mask never within .8 m of the visitor before 1 s after landing; hoist: both storeys, pursuer < 11 m still catches, never two riders |
| low | walk every pair crouched; mask reaches an endless croucher ≤ 30 s; gates never close on a body; `standIn` always returns a reachable node; same huts are equal to the vertex except the sign |
| courts-a, -b | nodes (0,2)…(0,−3) joined; seat banks hide 1.0 m and not 1.68 m from an eye at 2.05; no piece above y −.45 inside the pond except slabs; lamp toggles; table and bed leave 12 of 12 room nodes; hollow gone after toll 2 |
| all kinds | triangle count from a counting `Kit` ≤ `tris` at both qualities; no piece > 7.9 m; one yield per ≤ 1,500 triangles; one mark of 12×12; every string on the list of §3.11 |

Browser, by the lead, in this order: 無い塔 from the spawn at Low, Medium, High · eye motion in 栄螺堂 at a sprint · 鐘楼 crown at 60 m through fog · drum from 20 m, both states · roof tiles and roofscape · 校倉 from inside with a mask walking round · the bridge at both ends · the hut at 48 m.
