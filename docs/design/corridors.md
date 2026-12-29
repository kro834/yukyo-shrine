# 回廊の設計

> この設計書は、改修を始めるときに決めた約束と数値です（英語）。作るあいだに変わった所もあります。**コードと食い違うときは、コードが正しいとみなしてください。**
> 「(prototype)」は、手元に残っていない試作を指します。
> 立ち姿（`beats`）は、作って測り、外しました。八晩に一度しか見られず、影の動きを乱したためです。

## 1. The idea

1. Twenty-five buildings (殿), each with a plan that you recognise on the map, stand in one dark moat garden (堀) and are joined by bridges that bend.
2. Every walk is low and dark for eight metres and then opens: into a columned hall, into a lane of red gates, or on one side onto a cold court that you
   see and never enter.
3. The ground climbs and sinks in terraces between −3 and +4.5 m, so that you look down on the stair you came from and up at the stage you are going to.
4. Three things move, and each has one master: moon doors obey your step, white and black gates obey the night bell, blinds are taken away by the night;
   when the end begins the house opens everything and hides nothing any more.
5. What looks open is open to eyes, light and bells alike, and a standing figure on the far side of a court is always an enemy.

### 1.1 The first minute (祭殿回廊, walking at 3.4 m/s) [m `eye-check`, `first-frame`]

| s | m | what the visitor sees |
|---|---|---|
| 0 | 0 | What the title has painted, now as a place. Under the last beams of the nave, across black water: a dark 鳥居 7 m high, 18 m away, standing in the water; behind it a gallery with six lit paper bays, three on each hand of a closed door, 28 m away; over its roof the moon, 26° high and 12° west of north. |
| 0–12 | 0–40 | To the left or right round the court, one hand always on an open rail, the gate turning against the lit wall. |
| 12 | 40 | The gallery at the back: the same picture from behind, the nave now the dark side. |
| 19 | 64 | 月見橋: 20 m of bridge without a roof, the first open sky over your own head. |
| 26 | 88 | The first pair of moon doors, a thin crescent on them. It parts before you touch it, and behind it is the next, a little fuller. |
| 33 | 112 | The crossing in the middle of the hall, half moon, the only place where you can turn aside. |
| about 40 | 136 | Full moon. Behind you the doors have closed again: whoever follows cannot see you, and you cannot see him. |

### 1.2 What changes in one screenshot, on the map, and while running

- **Screenshot.** Today: one-point perspective down a brown tube with a lantern in the middle. New: one closed hand and one open hand, warm paper against
  a cold court, bars of moonlight on the boards, and a floor that rises or falls ahead.
- **Map.** Today 25 equal grids. New: a serpent of gates, a nave with 48 columns, a Y of planks over a pond, a spiral, twelve small moons in a file, and
  47 bridges over water, 46 of them bent. In any shrine world 13–14 different buildings appear, never two equal ones side by side [m `report`].
- **Running.** The longest corridor without a bend falls from 93 cells to 13 (median 5). Longer lines remain only where they are meant: through the stair hall (16), the ring of
  サーカス (17), the open country of 外縁 (30) and along the railway of 霧嶺 (93, as today) [m `exp/longest`]. You are out of a pursuer's sight after 4 cells in the median and after 7 in nine
  cases of ten [m]. Crouched close behind a rail you are hidden from everybody farther than 3 m.

### 1.3 The conflicts between the papers, settled

| question | settled as | why |
|---|---|---|
| Plans or a thinned lattice | the plans of `proposal-plans`, redrawn as 15 drawings | both judges; the map test |
| Relief: art judge in, engineering judge out | **in**, as build step 4, switchable per stage | lead's decision 4. The three objections are answered in §4.4: tall tiles are judged by local height, sight asks `relief.blocked`, the mirror plane follows the floor and fades on slopes |
| Home of the moon run | an eleventh building 月送り fixed as sector 7, twelve pairs of doors 4 m apart; 月見橋 leads to it, five cells, straight | lead's decision 2 and both judges |
| 登廊 | stays in the pool | it needs the relief, and the relief is in |
| Ports at height 0 | dropped; every bridge lands on a level terrace of any height | walking home to zero at every bridge would flatten the world again |
| Open sides | 55 % of the corridor cells closed, 35 % open on one side, 9 % on two (bridges and planks only) [m] | restraint of view; cost |
| Buildings below the decks | their own list 縁の下, without the forms that need sky or height | art judge, missing 2 |
| Gates that swap at the bell | on both mouths of every second bridge, nowhere else | both judges |
| An extra 参道 that opens only at the omen | not built | lead's decision 5 forbids movers on the last way. The choice of the altar does the work: in the shrine 3.9 corners per 100 m in the median and 6.7 at most, in 外縁 4.8 and 8.5 [m] |
| Turning panels 返し板, drawn bridges 引橋, S6, S7 | not built | three kinds of movers are enough; both judges cut them |
| Moonlight per texel or per cell | per texel, but as the alpha of the lamp map that already exists: no new texture and no new pass | satisfies both judges |
| Blinds by search or by rule | by a fixed rule (§6.2) | cost of world creation |
| Low passages of 2.30 m (vista) | 2.80 m over the middle strip, 2.30 m at the walls | the tallest masks stand 2.73 m high, enemy spec §4 |
| Altar within 100–180 m of every bead room | not attainable; the altar lies 25–45 cells from the start | lead's decision 6. From a bead room the way is 260 m in the mean and 532 m at most in the shrine [m]; the pursuer of the finale is **not** scaled by distance in this release (§8.7) |
| Courts in パラレルワールド and 霧嶺 | closed | the engineering judge's cost; those stages have no sight culling to spare |

---

## 2. Data model

### 2.1 Conventions, for everybody

- **Cells** are 4 m. Cell (x, z) covers 4x−2…4x+2 and 4z−2…4z+2 metres. North is −z. The world is x, z ∈ −46…46.
- **Buildings** are numbered row·5+col, 0…24, row 0 in the north. Middle of a building: ((col−2)·19, (row−2)·19). A building is 17×17 cells, middle ±8. Between two
  buildings lie two cells of moat and the two outermost lines, which are mass too: the band is four cells wide (`band(v)`).
- **Directions.** `DIR` in `corridor-plans.ts` is 0 east, 1 west, 2 south, 3 north; the opposite is `d^1`. The structures crew counts east, south, west, north. **Never pass a
  direction number between the two; pass [dx, dz].**
- **Edge frame**, used in every recipe below: `u` = metres from the middle of the walkable cell outwards along the edge's normal (the edge is at u = 2.00),
  `t` = metres along the edge (−2…2), `y` = metres above the floor of that cell.
- **Local heights.** Every piece is written as if its cell stood at height 0. The kit adds the ground (§4.4). Game logic (collision, ways, distances, rules) never sees the ground at all.
- **Random numbers.** Every choice has a stream of its own, `seededRandom(seed ^ CONST)`; nothing below draws from a stream that exists today, with one exception that must stay: the altar
  still takes exactly one number from the night's stream.

| stream | constant | file |
|---|---|---|
| plan | seed ^ stage salt ^ `0x0c0221d0` (a second drawing: salt ^ n·`0x9e3779b1`) | `corridor-plans.ts` |
| contents of the gardens | `0x6a7de1` | `corridor-plans.ts` |
| relief | `0x3e11ef` | `relief.ts` |
| movers | `0x5ea35` | `movers.ts` |
| honest twins and 見付 | `0x7e15` | `house/ends.ts` |

Constants already taken elsewhere, never to be used again: `0x918237 0x5231 0x7a11 0x51ee9 0x4e07e5 0x1e3a 0x0b3e 0x72851 0x1a4b7 0x9a7e 0x714ee2 0x692ccd 0x5c0e7a 0x5b1d2f 0x7c0a7`.

### 2.2 Types of the plan — owner `app/corridor-plans.ts` (pure, no three.js)

```ts
export type Kind=CellKind;                           // of shrine-layout.ts
export type Dir=0|1|2|3;                             // east, west, south, north
export type At=readonly [x:number,z:number];
/** What a walkable cell is built as. */
export type Section='room'|'corridor'|'low'|'lane'|'hall'|'torii'|'climb'|'crossing'|'gallery'|'bridge'|'stair'|'rail'|'land'|'structure';
export type PlanCell={x:number;z:number;h:number;kind:Kind;section:Section;building:number;/** Carries the lamp of its stretch. */lamp:boolean;/** Nothing above it but the night. */sky:boolean};
export type PlanRoom={x1:number;x2:number;z1:number;z2:number;building:number};
export type Building={index:number;row:number;col:number;cx:number;cz:number;kind:Kind;form:string;turn:number;/** Below the upper decks. */under:boolean;/** On the 絵図, on the 関 boards, in the place line. */name:string};
export type BridgeStyle='bare'|'roofed'|'half'|'moon';
export type Bridge={a:number;b:number;second:boolean;style:BridgeStyle;cells:readonly At[];jog:number;/** The building cells it lands on. */from:At;to:At};
export type GardenType='court'|'yard'|'side'|'moat';
export type Motif='torii'|'shaft'|'well'|'pond'|'moat'|'cherry'|'vermilion'|'gravel'|'bamboo'|'jizo'|'stone'|'basin'|'moss'|'tsubo'|'light';
export type Garden={id:number;building:number;type:GardenType;sky:boolean;cells:readonly At[];motif:Motif;/** Its stone lantern, always on the northern rim. */lamp:At|null;/** 大庭: the only one of its motif in this world. */great:boolean};
/** One side of a walkable cell that faces a garden. */
export type GardenEdge={x:number;z:number;dir:Dir;garden:number;bay:'rail'|'lattice'};
/** A side of a garden cell where nothing walkable stands. */
export type GardenBack={x:number;z:number;dir:Dir;/** −1: the open country of 外縁 itself looks at it. */garden:number;/** Beyond lies lowered land: a low dyke instead of a wall. */dyke?:true};
/** 見付: the wall at the end of a straight view of `run` ≥ 10 cells. */
export type ViewEnd={x:number;z:number;dir:Dir;run:number};
export type PlanInput={seed:number;salt:number;stage:string;kinds:readonly Kind[];connections:ReadonlySet<string>;fourRooms:ReadonlySet<number>;deck:(x:number,z:number)=>boolean;
 land?:(cells:Map<string,PlanCell>,fields:readonly Building[],rooms:readonly PlanRoom[])=>{grid:Map<string,PlanCell>;lowered:readonly {x:number;z:number}[]}};
export type CorridorPlan={cells:PlanCell[];grid:Map<string,PlanCell>;rooms:PlanRoom[];buildings:Building[];bridges:Bridge[];gardens:Garden[];edges:GardenEdge[];backs:GardenBack[];
 connections:ReadonlySet<string>;ends:ViewEnd[];/** One crossing per building, for the 辻行灯. */lanterns:readonly At[];/** The pool of the old cistern, metres. */pool:{x:number;z:number}|null;
 /** Cells of the open country that the terrain has lowered: no floor, no garden. */lowered:readonly {x:number;z:number;/** No upper deck above it. */sky:boolean}[];notes:string[];attempt:number};
```

Functions: `raiseCorridors(input):Generator<void,CorridorPlan>` (in steps, for a world that is raised behind a picture), `planCorridors(input)` (the same at once), `adopt(plan,cells)` (floor of the structures crew),
`key, band, buildingAt, stairSide, turned, clearHeight, roomHeight`.

### 2.3 Types that change — owner `app/shrine-layout.ts`, `app/layout-envelope.ts`

```ts
// shrine-layout.ts: every new field is optional, so that small layouts built by hand in tests stay valid
export type Cell={x:number;z:number;h:number;kind:…;section?:Section;building?:number;lamp?:boolean;sky?:boolean};
export type Wall={x:number;z:number;alongX:boolean;h:number;insideX:number;insideZ:number;twoSided?:boolean;kind?:Cell['kind'];
 /** What stands here instead of a wall: a rail, boarded to 1.1 m and open above it, or a lattice up to the eaves. */open?:'rail'|'lattice';
 /** Number of the garden on the far side: this wall has an outside. */garden?:number};
// layout-envelope.ts
export type Narrow={x:number;z:number;alongX:boolean;/** Underside of its ceiling over the middle: 3.00 in a lane, 2.80 in a low passage. */h:number};
export const RAIL={height:1.1,half:.18} as const;
/** 土手: a dyke in `backs` has this height and `open:'rail'`; it is no obstacle to anything. */
export const DYKE=.1;
```

### 2.4 The layout — owner `app/sector-layout.ts`

```ts
export type Sector={id:string;row:number;col:number;x1:number;x2:number;z1:number;z2:number;kind:Cell['kind'];rotation:number;variant:number;form:string;turn:number;name:string};
export type SectorLayout={
 /** What the house builds. */cells:Cell[];/** That and the floors of the structures: for whoever walks, sees or draws a map. */walked:Cell[];grid:Map<string,Cell>;
 /** False between two neighbouring cells that a structure keeps apart. */joined:Joined;
 walls:Wall[];doors:DoorSpec[];/** Walls, rails, the boxes of the structures, the boards beside the bell gates. */obstacles:Obstacle[];narrows:Narrow[];
 /** The far sides of the gardens: solid for eyes, lamps and bells; those with `open` are dykes and are not. */backs:Wall[];
 rooms:Room[];expansionAreas:Room[];sectors:Sector[];stages:Sector[];stage:StageId;connections:ReadonlySet<string>;landforms:Region[];
 plan:CorridorPlan;relief:Relief;movers:Movers;structures:StructurePlan;
 /** Metres: terraces and slopes alone, the floors that structures raise above them, and both together. */land:GroundHeight;raised:(x:number,z:number)=>number|null;ground:GroundHeight;
 /** Whether the ground hides one body from another, asked after the walls; null where it is level everywhere. */hill:Hill|null;
 /** Always empty; they belonged to the lattice. */courts:[];paddies:[]};
```

`createSectorLayout(seed,stage)` stays the only name that tests and tools call. `raiseSectorLayout(seed,stage)` is the same in steps. There is no old lattice any more and no fallback to it: `plan` is always there. パラレルワールド and 霧嶺 have a plan with empty `gardens`, `edges` and `backs`.

### 2.5 Relief, movers, beats

```ts
// app/relief.ts
export type Relief={lift(x:number,z:number):number;plane(cx:number,cz:number):(x:number,z:number)=>number;slope(x:number,z:number):number;
 gardens:readonly {ground:number;eaves:number}[];climbs:readonly {x:number;z:number;alongX:boolean;from:number;to:number}[];blocked:Hill;flat:boolean};
// app/movers.ts
export type Plane={x:number;z:number;alongX:boolean};                       // metres, on the edge between two cells
export type MoonDoor=Plane&{index:number};                                  // 0 crescent in the south … 11 full moon in the north
export type Gate=Plane&{id:string;colour:'white'|'black';pair:number;passage:number;bridge:number;/** From the mouth into the building. */out:readonly [number,number]};
export type Blind=Plane&{lot:0|1|2;building:number};
export type Movers={moons:MoonDoor[];gates:Gate[];blinds:Blind[];pairs:readonly {a:number;b:number;white:number;black:number}[]};
// app/mover-motion.ts
export type Body={x:number;z:number;vx:number;vz:number;visitor:boolean;wait?:number;/** The gated passage in which a mask's way ends, −1 for none. */into?:number;/** Stunned, asleep or held by stopped time: in the way, but pushing nothing. */still?:boolean};
export type NightState={live:number;firstNight:boolean;tolls:number;phase:0|1|2;warning:boolean;origin:{x:number;z:number}|null;chased:boolean;finale:boolean};
export type HouseCue={kind:'house';what:'leaf'|'gate'|'blind';by:'visitor'|'bell'|'house';x:number;z:number};      // there is no `by:'enemy'`, on purpose
// class MoverRuntime(movers): step(dt,live,bodies,night):readonly HouseCue[]; walls: one constant list of boxes that move in place; veils(); sightDoors(); open:'white'|'black'|'both'; revision; ended; reset(firstNight)
// app/beats.ts
export type Beat={building:number;kind:'rim'|'level'|'landing'|'above'|'pillar';watch:At;stand:At;leave:At;metres:number};
```

### 2.6 Who makes it and who reads it

| data | made by | read by |
|---|---|---|
| `plan.cells / grid`, `section`, `h`, `lamp`, `sky` | corridor-plans | layout-envelope, house/cells, house/sections, world-sight, enemies' graph, map |
| `plan.rooms / buildings` | corridor-plans | sector-layout (rooms get ids, themes, beads as today), place-names, 関 boards, map |
| `plan.bridges` | corridor-plans | movers, house/bridges (planks, stilts, skirts, roofs), house/boards |
| `plan.lowered` | corridor-plans, from the landform planner | relief, open-air, beats, `railNear`, structures' `avoid`, view/outlook |
| `plan.gardens / edges / backs` | corridor-plans | relief, layout-envelope, house/gardens, house/eaves, world-sight, open-air, run-tools (`railNear`) |
| `plan.ends` | corridor-plans | house/ends (見付, twins) |
| `plan.lanterns` | corridor-plans | relief (level pads), structures' `avoid`, and `lanternSites`, which tries these cells before all others (§7.2) |
| `walls[].open/garden`, `backs`, `narrows[].h` | layout-envelope | house/walls, house/gardens, house/eaves, house/narrows, world-sight |
| `relief` | relief | build-kit, ground-render, lamp-field, passes, sight and flash, run-tools |
| `movers` | movers | mover-motion, house/movers, enemies' passages, view/lamps, map |
| `beats` | beats (after the relief) | run-beats |

Nothing outside this table reads the plan. A consumer that needs only cells, rooms, doors or sectors keeps reading the layout, as today.

---
## 3. Plans

### 3.1 The site

A 5×5 grid of buildings in a garden of 93×93 cells. A building is a drawing of 17×17 cells in one of eight positions (`turn` 0–7: first mirrored x→−x if turn ≥ 4, then turned `turn%4` times by
(x, z)→(−z, x)). The outermost lines of nearly every drawing are mass, so no corridor runs along the edge of a building or beside a corridor of the next one. The strip between is the moat; where two strips
cross stands a grove of cedars, 4×4 cells.

### 3.2 The drawings, final

One character is one cell, north is up, row 1 is z −8, column 1 is x −8.

| sign | is | section it becomes |
|---|---|---|
| `·` | mass, or moat on the outermost line | – |
| `o` | court, always a garden | – |
| `~` | side garden, opened by the seed; closed it is mass | – |
| `.` | corridor | gallery beside a garden, crossing with three ways or more, low before an opening, else corridor |
| `,` | lane, lined to 2.72 m | lane; beside a garden gallery |
| `=` | hall, 5.6 m high, columns on its inner corners | hall |
| `T` | lane of gates | torii |
| `^` | gallery that is meant to climb | climb; gallery beside a garden |
| `b` | planks over water, without a roof | bridge |
| `A`–`D` | rooms. Twelve buildings have a room D; in the others its place is a 坪庭 (yard), and 大階段 was drawn without one | room |

```text
中庭 nakaniwa        百柱の間 ohiroma     雁行 ganko           双廊 soro
·················    ·················    ·················    ·················
·····.....·~~~~··    ···········~~~~~·    ··.....·~~~~~~~~·    ·~~~~~~~~·····~~·
·~~~·.AAA.·~~~~··    ··....=====~~~~~·    ··.AAA.·~~~~~~~~·    ·~~~~~~~~.....~~·
·~~~·.AAA.·~~~~··    ··.AAA=====~~~~~·    ··.AAA......~~~~·    ··......~.BBB.~~·
·~~~·.AAA.·.....·    ··.AAA=====.....·    ··.AAA.BBBB.~~~~·    ··.AAAA.~.BBB.~~·
···.........BBB.·    ··.AAA=====BBBB.·    ··.....BBBB.....·    ··.AAAA.~.BBB.~~·
···.ooooooo.BBB.·    ··....=====BBBB.·    ··.ooo.BBBB.CCC.·    ··.AAAA.~.BBB.~~·
···.ooooooo.BBB.·    ·~~~~~=====BBBB.·    ··.ooo......CCC.·    ··=============··
···.ooooooo.BBB.·    ·~~~~~=====.....·    ··.ooooooo·.CCC.·    ··=ooooo=ooooo=··
···.ooooooo.....·    ·.....=====~~~~~·    ··...oo.........·    ··=============··
···.ooooooo.·····    ·.CCCC=====....~·    ····.oo.DDD.~~.··    ·~~.CCC.~.DDDD.··
·............·~~·    ·.CCCC=====DDD.~·    ·~~~.oo.DDD....··    ·~~.CCC.~.DDDD.··
·.CCC.·.DDDD.·~~·    ·.CCCC=====DDD.~·    ·~~~....DDD.~~.··    ·~~.CCC.~.DDDD.··
·.CCC.·.DDDD.·~~·    ·.....=====DDD.~·    ·~~~~~~.....~~.··    ·~~.......DDDD.··
·.CCC.·.DDDD.·~~·    ·~~~~~=====....~·    ·~~~~~~··.··~~.··    ·~~~~~~~~......··
·.....·......·~~·    ·~~~~~···········    ·~~~~~~··......··    ·~~~~~~~~········
·················    ·················    ·················    ·················

橋掛り hashigakari   千本鳥居 senbon      渦 uzu               登廊 noboriro
·················    ·················    ·················    ·················
·.....~~~~......·    ·^^^^TTTTTTTTT~~·    ·~~~............·    ·~~~~·····======·
·.AAA.~~~~.BBBB.·    ·^~~·~~~~~AAAT~~·    ·~~~.~~~~~~~AAA.·    ·~~~~.....======·
·.AAA......BBBB.·    ·^~~·DDD~~AAAT~~·    ·~~~.~~~~~~~AAA.·    ·~~~~.DDDD^~~~~.·
·.AAA.oboo.BBBB.·    ·^...DDD~~AAA^^^·    ·...,,,,,···AAA.·    ·~~~~.DDDD^CCCC.·
·.....oboo......·    ·^·o.DDD~~~~~T~^·    ·.DDD~~~,~~~~~~.·    ·~~~~.DDDD^CCCC.·
·oobooobooooooob·    ·^·oTTTTTTTTTT~^·    ·.DDD~=====~~~~.·    ·~~~~.~~~~^CCCC.·
·oobooobbbbbooob·    ·^·oTBBBB~~~~·~^·    ·.DDD~=ooo=~~~~.·    ·~~~~.~~~~^CCCC.·
·bbbooobooobooob·    ·^^oTBBBB~~~~·~^·    ·.DDD~=ooo=~BBB.·    ··^^^^^^^^^~~~~.·
·booooobooobobbb·    ··^.TBBBB~~~~·~^·    ·.~~~~=ooo=~BBB.·    ··^oooooooo~~~~.·
·boooooboooboboo·    ··^oT~~~~~~~~·~^·    ·.~~~~=====~BBB.·    ··^oAAAoooo.....·
·boo.....o.....o·    ··^oTTTTTTTTTT~^·    ·.~~~~~~,~~~BBB.·    ··^oAAA.....~~~~·
·boo.CCC.o.DDD.o·    ··^o~~~.~~CCCT~^·    ·.CCC···,,,,,...·    ··^oAAA.BBB.~~~~·
·bbb.CCC.b.DDD.o·    ··^o~~~.~~CCC^^^·    ·.CCC~~~~~~~.~~~·    ··^o....BBB.~~~~·
·ooo.CCC.o.DDD.o·    ··^o~~~.~~CCCT~~·    ·.CCC~~~~~~~.~~~·    ··^o.··.BBB.~~~~·
·ooo.....o.....o·    ··^TTTTTTTTTTT~~·    ·............~~~·    ··^.........~~~~·
·················    ·················    ·················    ·················

迷い路地 meiro       洲浜 suhama          参道 sando           拝殿 haiden
·················    ·················    ·················    ·················
·,,,,,···········    ·.....~~~········    ·.....·oo~~~~~~~·    ·~~~~~.....~~~~~·
·,AAA,·,,,,,,····    ·.AAA.~~~......··    ·.AAA..==~~~~~~~·    ·~~~~~.CCC.~~~~~·
·,AAA,·,BBBB,,,,·    ·.AAA.....BBBB.··    ·.AAA.~==......··    ·~~~~~.CCC.~~~~~·
·,AAA,,,BBBB,··,·    ·.AAA.~~~.BBBB.··    ·.AAA.~==~.BBB.··    ·~~~~~.CCC.~~~~~·
·,,,,,·,BBBB,··,·    ·.....===.BBBB.··    ·......==~.BBB.··    ·~~~~...........·
·,·,···,,,,,,··,·    ·.··===oo......··    ·~~~~~~==~.BBB.··    ·~~~~.ooooo.BBB.·
·,·,···,····,··,·    ·...===ooo===~~~·    ·~~~~~~==......··    ·.....ooooo.BBB.·
·,·,,,,,····,,,,·    ·~~~=========~~~·    ·......==~~~~~~~·    ·.AAA.ooooo.BBB.·
·,·,CCC,·····,·,·    ·~~~===ooo===...·    ·.CCC.~==......··    ·.AAA.ooooo.BBB.·
·,,,CCC,·,,,,,·,·    ·......ooo===~~.·    ·.CCC.~==~.DDD.··    ·.AAA.ooooo.....·
···,CCC,·,DDD,,,·    ·.CCCC.====.....·    ·.CCC.~==~.DDD.··    ·....=======~~~~·
···,,,,,,,DDD,···    ·.CCCC.~~~.DDD..·    ·......==~.DDD.··    ·.DDD=======~~~~·
···,·····,DDD,···    ·.CCCC.....DDD.··    ·~~~~~~==~.DDD.··    ·.DDD=======~~~~·
···,,,,,,,,,,,···    ·......~~~.DDD.··    ·~~~~~~==......··    ·.DDD.·····.~~~~·
·················    ·······~~~.....··    ·~~~~~~oo········    ·...........~~~~·
·················    ·················    ·················    ·················

月送り tsukimichi    大階段 annex         大天幕 ring
·················    ·················    .....=..=..=.....
···········.....·    ·····.....·~~~~~·    .····=··=··=····.
·.......,...BBB.·    ·.....BBB.....···    .·AAA=··=··=BBB·.
·.AAA.··,··.BBB.·    ·.AAA.BBB.CCC.···    .·AAA=··=··=BBB·.
·.AAA.··,··.BBB.·    ·.AAA.BBB.CCC...·    .·AAA=··=··=BBB·.
·.AAA.··,··.BBB.·    ·.AAA.....CCC.~.·    =================
·.....··,··.....·    ·.....·.~.....~.·    .····=··=··=····.
·~~.~~~·,·~~~.~~·    ···.~~~.~~~.·~~.·    .····=··=··=····.
·~~.....,.....~~·    ·============~~.·    =================
·~~.~~~·,·~~~.~~·    ·============~~.·    .····=··=··=····.
·.....··,·~~~.~~·    ·============~~.·    .····=··=··=····.
·.CCC.··,··.....·    ·============~~.·    =================
·.CCC.··,··.DDD.·    ·============~~.·    .·CCC=··=··=DDD·.
·.CCC.··,··.DDD.·    ·============...·    .·CCC=··=··=DDD·.
·.......,...DDD.·    ·============~~~·    .·CCC=··=··=DDD·.
···········.....·    ·============~~~·    .····=··=··=····.
·················    ·============~~~·    .....=..=..=.....

```

拝殿, 月送り, 大階段 and 大天幕 are fixed places; the other eleven are dealt from the pools of §3.5. Data form: `app/formations.ts`, `Formation={id,name,rows:string[17],wish:[x,z,metres][]}`,
copied from (prototype). A test holds every drawing to the rules of §3.3.

### 3.3 Rules of the drawings [m]

The eleven drawings of the pools, 拝殿 and 月送り keep all of these by themselves, with and without room D, before any bridge is laid:

1. 17 rows of 17 signs; no walkable cell on the outermost line.
2. Every room is a rectangle with walkable cells on at least two sides.
3. All ways hang together without passing through a room.
4. Every walkable cell has at least two ways on, and no single step splits the building.
5. No straight run over 13 cells.
6. Corridors are one cell wide; only halls are wider. (Exception: 洲浜, where corridor runs beside its islands.)
7. There is a crossing with three ways or more; the one nearest to the middle carries the 辻行灯.

The two fixed halls keep their old shape: 大階段 has walkable outermost lines on two sides and a line of 15 cells through its stair hall, 大天幕 is the ring of today with lines of 17. A new drawing is accepted only with this script.

### 3.4 What each building is

| form | landmark | what is built | garden | wish height (m, local cell) | mover, figure |
|---|---|---|---|---|---|
| 中庭 nakaniwa | cloister round one court of 28×20 m | gallery on all four sides | 大庭: 枯桜, 朱の庭, 枯山水, 竹庭 or 地蔵 | – | blinds; figure on the opposite rim |
| 百柱の間 ohiroma | nave 20×52 m, 5.6 m high, 48 columns | hall | sides | (0,0) −1.5: you enter above it and look down | figure behind a column |
| 雁行 ganko | rooms in echelon round a stepped court | corridor, gallery | 大庭 without cherry | (−5,−7) +1.5, (1,−5) +1, (5,−3) +.5: one step down per room | blinds |
| 双廊 soro | two aisles of 52 m with a garden 4 m wide between them | hall ×2 | court in two halves | – | somebody level with you on the other side |
| 橋掛り hashigakari | planks forking over a black pond | bridge | pond | (−1,−1) +2, (−1,−5) 0, (−1,3) 0: the crossing stands high over the water | figure at the far landing |
| 千本鳥居 senbon | one serpent of gates with rooms in its folds | torii, climb | 地蔵 or 竹庭 | (−6,7) 0 … (−4,−7) +4.5: it climbs all the way | – |
| 渦 uzu | a ring of hall round a shaft, reached in a spiral | hall, lane | 奈落 (a well below decks, a pond in the cistern, in 外縁 shallow and full of water) | rim +.5, (0,−2) −3: down towards the shaft | – |
| 登廊 noboriro | a long stair with a stage at its head | climb, hall | 大庭: 枯桜, 竹庭 or 枯山水 | 0 → +3 → +4.5: the stage looks down on its own stair | figure above on the stage |
| 迷い路地 meiro | lanes, no garden, never a view | lane | – | – | the most blinds |
| 洲浜 suhama | islands of floor in low water | hall, corridor | pond | (0,0) −1: the lowest water of the neighbourhood | – |
| 参道 sando | an axis two cells wide and 13 long | hall | a stone at each end | (−1,0) +.5 | – |
| 拝殿 haiden (12) | the first court | hall, gallery | black water with the 7 m gate | 0, fixed | – |
| 月送り tsukimichi (7) | twelve moons in one lane | lane, lined, no opening | sides stay closed | one level terrace | moon doors |
| 大階段 annex (13) | the great stair | stair, corridor | sides | 0, fixed | – |
| 大天幕 ring (12 in サーカス) | the ring of the trolley | as today | none | 0, fixed | – |

`land` (野) stands where 外縁 has open country: 17×17 cells of field with three or four rooms of 3–4 cells, thinned by today's `planOuterLandforms`.

### 3.5 Which building stands where

`kinds` (25 of them) and the joins are drawn exactly as today (`createSectorLayout`, `sectorConnections`), with one more fixed join, 7:12. The kind of a sector chooses its pool; the number is its weight.

| kind | pool above ground | pool 縁の下 (rows 3–4, columns 1–3: the cells below the upper decks) |
|---|---|---|
| hall | 中庭 3, 百柱 3, 参道 2, 双廊 2, 千本 2, 登廊 2, 雁行 2 | 双廊 3, 雁行 3, 渦 1, 橋掛り 1 |
| stone | 渦 3, 百柱 2, 中庭 2, 参道 2, 登廊 2, 橋掛り 2 | 渦 3, 橋掛り 2, 双廊 1, 雁行 1 |
| yokocho | 迷い路地 4, 参道 2, 雁行 2, 双廊 2, 千本 2 | 迷い路地 4, 雁行 2, 双廊 2 |
| shop | 雁行 3, 双廊 3, 参道 2, 迷い路地 2, 百柱 2 | 雁行 3, 双廊 3, 迷い路地 2 |
| cave | 洲浜 4, 渦 3, 橋掛り 2, 登廊 2, 迷い路地 1 | 洲浜 4, 渦 3, 橋掛り 2, 迷い路地 1 |
| field | 千本 3, 洲浜 2, 登廊 2, 橋掛り 2, 参道 1 | 洲浜 2, 橋掛り 2, 雁行 1, 渦 1 |
| factory | 百柱 3, 双廊 3, 雁行 2, 渦 2, 参道 1 | 双廊 3, 雁行 2, 渦 2 |
| bath | 橋掛り 3, 中庭 3, 洲浜 2, 百柱 1 | 橋掛り 3, 洲浜 2, 渦 1 |
| cistern | 橋掛り 3, 渦 3, 洲浜 2 | 橋掛り 3, 渦 3, 洲浜 2 |

Fixed: 12 拝殿 (サーカス 大天幕), 13 大階段, 7 月送り, and in 外縁 every `field` sector is 野 (then 7 may be 野 too, and there is no hall of moons in that world). No building equals its left or upper neighbour; at most four of a kind
of building in a world, five in 外縁. Order of trial: random^((1+1.5·already used)/weight), largest first; backtracking, at most 20,000 tries. In 360 worlds every one was filled at the first drawing; a shrine holds
13–14 different buildings, 外縁 11–15 [m].

**Names.** 中庭, 百柱の間, 雁行, 双廊, 橋掛り, 千本鳥居, 渦, 登廊, 迷い路地, 洲浜, 参道, 拝殿, 月送り, 大階段, 大天幕, 野. If one stands several times: 一の双廊, 二の双廊 … Below the decks with 縁の下・ in front. In ultrareal, orchestra, circus and parallel
the plain names (列柱の間, 鍵の手, 双つ廊下, 水の橋, 門の列, 登り廊下, 浮き床, 長い広間, はじまりの間) and 階下・. The name is one string, `plan.buildings[i].name`, used by the 関 boards, the 絵図 and the place line; nobody builds a second list.

### 3.6 Joins, bridges, second bridges

- **Port**: an offset −8…8 along the side of a building at which a straight stub from the outermost line meets one of the building's own corridors within five cells without touching a room or running beside another corridor.
  Ports are found, not drawn.
- **Bridge**: stub, across the two lines of the moat with a jog along one of them, stub. Jog 2 in the median, 3 in one of ten, never under 2 [m]. Never two bridges in the same cells. Cost of a pair of ports:
  (jog < 2 ? 9 : |jog − 2.5|·1.2) + stub cells·.6 + random·3; the 40 cheapest pairs are tried on moat columns 9 and 10. A bridge touches at most two other floors and has no straight run over 11 cells; a first bridge that finds no better is
  accepted up to 13.
- **Style** by one roll per bridge: bare (no roof, sky over it), half (roof, one hand closed by a lattice), roofed. Shares per stage in §3.10. 月見橋 is the only straight one: x −2, z −12…−8, five cells, style `moon`.
- **Where one bridge would be the only way** into a part of the world, two are laid first and together (30 tries, the first 15 strictly). Where that fails, and for 月見橋, which stays single, another pair of neighbours across the same cut gets a new
  bridge.
- **Second bridges**: until eight pairs of buildings have two, landings at least five cells apart on both banks. They are loops for a chase, and they carry the bell gates.
- **Long ways round**: as long as two neighbours without a bridge lie more than 100 cells apart on foot (エラー: 60), the farthest pair gets a bridge. Without this rule the ways of a night in エラー were 61 % longer than today, with it 21 % [m `walk`].

A shrine has 47 bridges of 7.2 cells: 21 half, 14 roofed, 11 bare and 月見橋 [m `exp/facts`, `exp/inventory`].

### 3.7 Rooms and doors

87 rooms: 12 buildings have four, 13 have three, 大階段 always three. Sizes 3×3, 3×4, 4×4 as drawn. **Every room has at least two doors**, one on each side that meets a corridor, always in the middle of that side; 82 % of the rooms in the shrine have
four, 2 % three, 15 % two [m]. Ids, themes, styles, the 13 blue beads and the 30 themes are dealt as today. At least 34 rooms of 3×3 without a bead exist in every world [m]; the altar room is one of them.
Rooms on `h=min(4.2, cell.h)`.

### 3.8 Special places

| place | rule |
|---|---|
| 12 拝殿 | turn 0 or 4 only, so that the start (0, 14) m always looks north over the court at room C |
| 13 大階段 | fixed; the stair hall is x 12…23, z 0…8, the volume below its bridge x 19…21, z 8…13 |
| 18 | only positions of the drawing in which the volume of the stair bridge (local x 0…2, z −8…−5) meets corridor, meets no room and makes no line over 13 |
| 17 in ultrareal | only positions in which the lift lobby (x −8…−6, z 17…19) meets corridor, no room and no line over 13. `prepareHotelLayout` replaces cells: merge its cells **into** ours (`Object.assign(ours, theirs)`), otherwise section and lamp are lost |
| mountain | the railway stays: x = ±8 for \|z\| ≤ 46, z = ±46 for \|x\| ≤ 8, section `rail`. Every building of column 2 gets one landing to each side, at most four cells long, never in a line over 13 |
| circus | 12 is the ring, exactly as today, without gardens and with today's wall heights |
| below the decks | corridor ceilings end at 4.2 m, open alleys at 4.5 m, no sky, relief 0 |
| 外縁 野 | cells that the landform planner lowers (`plan.lowered`) stay with the terrain: no floor, never part of a garden. Rim walls 1.25 m; where a moat meets them stands a dyke (§5.3) |

### 3.9 The algorithm

`raiseCorridors(input)`; every arrow is a `yield`, so that a step of the plan takes about 6 ms at most, 9 on a busy machine [m `exp/slices-outer`; the one exception is step 6 in 外縁, §7.2]. The loop below is what (prototype) runs; port the
file, do not write it again.

1. **Assignment.** Sectors 0…24 in order, backtracking (§3.5). →
2. **Stamp.** Drawings in a legal position (§3.8); room D missing → its cells become a yard; 野 = 17×17 with rooms at (±4, ±4); stair volumes; names. → every five buildings
3. **Stage structures.** Lift lobby; railway and its landings.
4. **Bridges.** 月見橋 first; then the joins whose loss would split the world, as pairs or with a new bridge `around` the cut; then the rest in random order (§3.6). → after each critical join and after every fourth other
5. **Second bridges** until eight stand; **detours**: flood from every building that has an unjoined neighbour, stop as soon as the neighbours are found, bridge the farthest pair over the limit, repeat. →
6. **Cells.** Sign → section; `kind` of the sector, except: `hall` becomes `passage` outside rooms and halls (not in circus), railway `stone`, stair `hall`. 外縁: the landform planner thins the 野. →
7. **Gardens.** Moat = cells of the band that are neither grove nor lowered land, within ±45. Flood fill of equal signs, split at the edge of the decks. A court is always wanted, a side garden with share `side`, one whole side of a building faces the moat with share `moat`.
   At least four houses stay blind: 月送り, every 迷い路地, then below the decks 雁行, 双廊, 渦, 洲浜, 橋掛り. A cell opens to **one** side only (court before yard before side before moat, then the larger garden); planks and bridges open to both. A half bridge
   has a lattice along one hand. Sides of four bays or more: two rails, then a lattice, phase by the seed; a house side that looks at open country opens with share `LAND_VIEW` instead of `moat`; the north and south sides of the first court have rails without any lattice, because it is seen whole from the start and from its far gallery. A garden without a single rail becomes mass again, unless open country borders on it. A back that looks at lowered land is a dyke; where the open country itself borders on a grove, the grove gets a back with garden −1. Motifs (§5.5), stone lanterns, `backs`. →
8. **Sections.** Bridge without a garden → low. Corridor, climb and lane beside a garden → gallery; three ways or more → crossing. In shrine, 外縁 and エラー (`ALLEY_SKY`) yokocho and field cells outside rooms carry `sky` as well, except under a deck and on roofed or half bridges. From every hall, torii, gallery and bridge two cells of plain corridor become `low`, except in front of a door. Heights (§4.5).
   View ends for views ≥ 10 cells, unless a garden or a door is there. Lamps: (x+z) % 3 = 0; both ends of every bridge; the middle of a bridge longer than 11; every lane cell of 月送り; nothing else on bare bridges, and none at (0, −3) in front of room C, the dark bay of the first picture (§5.6). →
9. **Crossings** for the lanterns: three ways or more, at least 8 m from every door so that nobody steps out of a room into one, and among those the nearest to the middle of the building. The pool of the first cistern that has a court.

**Proof before it is handed out.** Every walkable cell must be reached from (0, 3), and `notes` must be empty: no join left out, no long way round, no missing landing, no missing crossing. Otherwise the next stream draws another plan, at most eight; the best connected one
is taken then, and only if none is connected does the function throw. In 630 worlds (seeds 1–70, nine stages) the first drawing was always good [m `report`, `attempts`].

Constants: `SPACING 19, LONGEST 13, BRIDGE_LONGEST 11, SECOND {wanted 8, apart 5}, DETOUR 100, DETOUR_OF {error 60}, BLIND_HOUSES 4, VIEW_END 10, ATTEMPTS 8, LAND_VIEW .6, ALLEY_SKY {shrine, outer, error}`.

### 3.10 Stages

| stage | courts | side gardens | moat sides | bare / half / roofed bridges | sky | corridor cells open to 0 / 1 / 2 sides [m] |
|---|---|---|---|---|---|---|
| 祭殿回廊 shrine | all | .60 | .35 | .25 / .45 / .30 | yes | 55 / 35 / 9 |
| 外縁 outer | all | .45 | .25 | .40 / .30 / .30 | yes | 60 / 29 / 11 |
| サーカス circus | all, not in 12 | .35 | .20 | .20 / .50 / .30 | yes | 64 / 28 / 8 |
| エラー error | all | .35 | .10 | .10 / .60 / .30 | yes | 62 / 30 / 9 |
| 深淵 abyss | all | .25 | 0 | 0 / .70 / .30 | no | 65 / 27 / 8 |
| オーケストラ orchestra | all | .25 | .10 | 0 / .60 / .40 | no | 65 / 27 / 7 |
| ウルトラリアル ultrareal | all | .25 | .10 | 0 / .60 / .40 | no | 64 / 28 / 8 |
| パラレルワールド parallel | none | – | – | roofed | – | 100 / 0 / 0 |
| 霧嶺 mountain | none | – | – | roofed | – | 100 / 0 / 0 |

### 3.11 What is guaranteed, and what was measured

40 seeds in each of the nine stages, 360 worlds, no problem and no second drawing; 270 further worlds with seeds never looked at before (41–70), also none. The full table is Appendix A. What the check demands of every world [m]:

- all ways hang together from the start; no dead end; no single step whose loss splits the graph (野 excepted);
- no corridor over 13 cells without a bend (stair hall, ring, railway and 野 excepted, §1.2);
- 87 rooms, 13 beads, at least two doors each; at least 34 rooms fit for the altar;
- another choice of way after at most 14 cells (霧嶺 18);
- one crossing with three ways or more in every sector;
- at least four houses without an open side; two open sides only on bridges and planks;
- a lamp place within five cells of every walkable cell;
- nothing that hangs over the middle line of a cell comes lower than 2.80 m;
- the same seed gives the same plan, cell by cell.

Three wishes of the brief are only partly met, and this is as good as it gets with these drawings [m]:

| wish | reached |
|---|---|
| sight is broken within 3 cells for half of the corridor cells (R1) | 46 % within 3 cells, half within 4, nine in ten within 7 |
| a choice at least every 9 cells (R3) | at most 14; about 2 % of the corridor cells lie in stretches longer than 9 |
| crossing lantern ≥ 12 m from any door | never nearer than 8.2 m, median 12.8 m, about 60 % at 12 m or more |

---
## 4. Relief and sections

### 4.1 What the height is

`relief.lift(x, z)` in metres is the ground under every point of the ground storey. **It exists for the eye only.** Collision, ways, distances, reach, sight ranges and the rules stay flat in x and z, exactly as in 霧嶺 today.
The ground is made of level terraces; only straight pieces of corridor between two terraces climb. Neighbouring cells always meet at the same height, so there is no step anywhere [m].

**Level at 0:** 拝殿, 大階段, everything in buildings below the decks, every cell under a deck, stair volumes, 野, railway, the ring, the hotel's lift building (17).
**Level at their own height:** rooms and every corridor cell that touches one, crossings, corners, halls wider than one cell, the landing cells and the first and last cell of every bridge, the lantern crossing with its four neighbours, all of 月送り, every cell of a structure (`section:'structure'`).
**Climbing:** a cell outside rooms with exactly two neighbours that lie opposite each other, if none of the above holds.

### 4.2 Algorithm — `planRelief(plan, seed, stage, deck)` in (prototype)

1. Mark zero cells, level cells and climbing cells.
2. **Terraces**: connected cells without a climbing cell between them. A terrace with a zero cell in it is pinned to 0.
3. **Runs**: chains of climbing cells between two terraces. What a run can climb: 1 m per cell, .5 m per cell in factory, cistern, bath, field and yokocho (bridges always 1 m).
4. **Wishes.** Each building has a base: ±`building`·(.5+random), sign alternating like a chessboard. A drawing with wish heights (§3.4) asks for half its base plus its own heights × `drawing`; the others ask for their base at the lantern crossing; 月送り asks for
   `building`+.5 (深淵: −2). Every wish is clamped to `low…high` and to what the slopes from the pinned terraces allow.
5. **Solution.** Two shortest-path floods give the highest and the lowest surface that respect every wish as far as the slopes allow; the height of a terrace is their mean, rounded to .25 m. Both keep the slopes, so their mean does.
6. Along a run the climb is shared out by what each cell can take.
7. **Gardens** lie .45 m below the lowest floor that borders on them (`gardens[id].ground`); all ponds of one building lie at one level; `gardens[id].eaves` is the highest floor on the rim: the far walls stand on it. Lowered country counts as a floor at 0, so the water beside a dyke lies at −.45 m or lower.

| stage | building | drawing | low … high (m) | reached [m] | climbing cells [m] |
|---|---|---|---|---|---|
| shrine | 1.5 | 1 | −3 … 4.5 | −3.0 … 4.5 | 234 |
| outer | .5 | .5 | −1 … 2.5 | −1.0 … 2.5 | 127 |
| abyss | 1.5 | 1 | −5 … 0: only down | −5.0 … 0 | 213 |
| orchestra | 1 | 1 | −2.5 … 3.5 | −2.5 … 3.5 | 208 |
| circus | .5 | .5 | −1 … 1.5 | −1.0 … 1.5 | 149 |
| error | 1.5 | 1 | −3 … 3.5 | −3.0 … 3.5 | 228 |
| parallel | 2 | 1 | −6 … 6 | −4.5 … 6.0 | 242 |
| ultrareal | .5 | 0 | −.5 … 1 | −.5 … 1.0 | 130 |
| mountain | `null`: its own terraces, `mountainHeight(z)` | | | | |

`AMPLITUDE[stage]=null` switches the relief of a stage off without touching anything else. 登廊 climbs 3.4 m in the mean, 千本鳥居 3.2 m, 渦 1.9 m; a bridge .8 m in the median and 5 m at most (shrine) [m].

### 4.3 One function for the ground

```ts
// sector-layout.ts
const land=groundLift(relief,mountain?mountainHeight:undefined), raised=createStructureLift(structures);      // raised: number, or null where no structure lifts a floor
const ground=(x,z,floor=0)=>land(x,z,floor)+(floor<UPSTAIRS?raised(x,z)??0:0);                                // UPSTAIRS 4.4
```

`layout.land` is what walls, lamps and the pads of buildings stand on, `layout.ground` what everybody and everything stands on. The second storey and the third never move.

### 4.4 How everything is treated

| thing | treatment |
|---|---|
| static geometry | `StaticBatch.lift:((x,z)=>number)\|null` is added to the y of every vertex; `StaticBatch.tilt:[sx,sz]` turns the normals: n′ = normalize(n.x − sx·n.y, n.y, n.z − sz·n.y). `kit.stand(cx,cz)` sets both from `relief.plane(cx,cz)`; `kit.level(y)` sets a level height; `kit.level(0)` clears them. UVs come from the height before the lift, so boards stay continuous |
| … tall and deep tiles | `placing`, `UNDER_DECK` and `deep` are judged by **local** heights, before the lift. That answers the first objection of the engineering judge: a lifted corridor does not become a tall tile. Bounds of a region come from the lifted corners |
| … length | on a climbing cell no piece is longer than 4.2 m: `plane` is held at the edges of its cell, so a longer member would bend there. Longer members are cut at the cell |
| cells | `kit.stand(c.x,c.z)` before `buildCell` |
| walls, posts, narrows | `kit.stand` of the cell on the wall's inside |
| rooms | `kit.level(relief.lift(middle of the room))`; furniture stands only on level cells |
| gardens, water, far walls | `kit.level(relief.gardens[id].ground)`, far walls `kit.level(relief.gardens[id].eaves)` |
| decks, stairs, annex | `kit.level(0)`: they never move, and what stands below them is level at 0 too |
| floors on a climb | climb of a cell ≤ .5 m: sloping boards. More: six level treads of .667 m, each at the height that the plane has in its middle, so no foot is ever more than 8 cm off; riser ≤ .167 m; +110 triangles per cell |
| lamps | written in local heights. The lamp field samples `ground` at every texel (its `lift` layer exists), light falls over slopes correctly |
| doors, movers, items, figures, the altar, crossing lanterns | logic flat; the picture adds `layout.ground(x,z,floor)` to the root for the length of one picture (`createGroundRender(…)` in `ground-render.ts`: `raise`, `lower`, `eye`). A figure that is drawn standing on a slope gets `ground=(x,z)=>e.floor+lift(x,z)−lift(e.x,e.z)`; without that its feet are ignored as soon as the ground differs by .5 m |
| instanced meshes | write their own matrices with `layout.ground` and set `userData.mountainLifted=true` |
| camera and torch | `eyeLift(relief,floor,x,z)` in (prototype): the ground, evened out over ±1.2 m along the slope and only over floor. Sharpest change of slope within 5 cm falls from .250 to .031, the eye is never more than 9.4 cm off its true height [m `eye-check`] |
| thrown bell | the arc flies in lifted space: start and landing add `ground`; in a garden the landing height is the garden's ground |
| floor mirror | plane = storey + ground under the camera. Strength × (1 − smoothstep(.02, .08, slope)): it is gone on every climb. The picture is valid only within .10–.22 m of the plane anyway, so other terraces show none |
| water | always level: the surface lies at `gardens[id].ground − .15`, .60 m below the lowest floor on its rim |
| sight, flash, capture | `layout.hill(ax,az,ay,bx,bz,by)`: samples the line of sight every metre; ground that rises above it or a ceiling that hangs below it hides, with 2 cm of tolerance. It is asked **after** the flat test has said yes, so it costs nothing where a wall already hides |

Where the picture shows a figure, the figure sees you, and the other way round: both ask the same two functions. Only 1.7 % of the pairs of cells within 40 m that see each other flat are hidden by the ground in the shrine, 11 % in 深淵 [m].

### 4.5 Sections

Clear height over the middle line; walls stand at u 1.82, linings at u 1.36.

| section | shrine (outer, circus, error) | 深淵 | オーケストラ | clear width | what makes it |
|---|---|---|---|---|---|
| corridor | 3.50 | 3.45 | 4.60 | 3.64 | today's passage |
| low | 2.80; factory, bath, cistern 2.90; cave 3.45 | 2.80 | 3.20 | 2.72 in passage, hall, stone, yokocho; else 3.64 | 船底天井: level at 2.80 over the middle ±.68 m, sloping down to 2.30 at u ±1.36 |
| lane | 3.00 | 2.90 | 4.10 | 2.72 | today's inner lining |
| hall | 5.60 | 4.40 | 5.60 | open | columns Ø .44, coffers, lamps on long cords |
| torii | 4.20 | 3.80 | 4.60 | 2.96 | three gates per cell |
| climb | 3.50 | 3.50 | 4.60 | 3.64 | beams every 1.33 m |
| crossing | 4.40 | 3.80 | 5.40 | 3.64 | a raised coffer with the lamp in it |
| gallery | 3.45 | 3.45 | 4.20 | 3.64 | one hand open: rail, posts, eaves |
| bridge | 3.45; cells with `sky` have no ceiling | 3.45 | 4.20 | 3.64 | planks, stilts, both hands open or one |
| 野 / stair / railway | 7.50 / 9.00 / 4.00 | – | – | as today | as today |

Exceptions, in this order: open kinds keep their sky (yokocho 4.5, field 7.5; not in 深淵 and オーケストラ); cave 4.8 except low; below a deck nothing over 4.2 m (open kinds 4.5). Rooms keep the heights they always had (`roomHeight`). One function decides: `clearHeight(stage,kind,section,under)`; it is
in the plan, so `c.h` is always right. ultrareal, parallel and mountain draw their own ceilings (`hotelRoomHeight`, `parallelHeight`, 4.0/3.8) and take only plan, relief and garden sides from here.

**Nothing over a middle line comes lower than 2.80 m** (`HEADROOM`). The masks are up to 2.73 m tall (遠見の厨子 2.72, 枯枝 with its boughs 2.73, 憎悪 2.70) and walk on the middle line. That is why the low ceiling has the shape of a boat's bottom instead of being flat at 2.30 m. A mask that is pushed more than .5 m aside dips
into the slope by up to .2 m; that is accepted.

**Eight metres of low before every opening.** 98–99 % of all openings into hall, torii, gallery and bridge have it [m]; the rest are places where a door frame needs 3.45 m.

### 4.6 What each section is built of — package P2, `app/house/sections.ts` and `app/house/cells.ts`

Who draws what, so that nothing is built twice. `cells` = `house/cells.ts`, `narrows` = `house/narrows.ts` with `narrow-interior.ts` (P2); `walls` = `house/walls.ts` (P3); `sections` = `house/sections.ts` (P2); `gardens` = `house/gardens.ts`, `eaves` = `house/eaves.ts` (P3).

| section | floor | ceiling | closed sides | open side | lamp |
|---|---|---|---|---|---|
| corridor, climb | cells | cells | walls | – | cells |
| crossing | cells | sections (coffer) | walls | gardens | cells |
| gallery | cells | cells, no beams over the open side | walls | gardens | cells |
| lane, and low with a `Narrow` | cells | narrows, sections (boat bottom) | narrows | – | narrows |
| low without a `Narrow` | cells | sections (passage, hall, stone) or cells | walls | – | cells |
| hall | cells | sections | walls | gardens | sections |
| torii | cells | cells | walls | gardens | sections |
| bridge | gardens (planks) | cells, none where `c.sky` | – | gardens | cells; on a bare bridge gardens |
| room, land, rail, stair, ring | as today | as today | as today | – | as today |
| structure | the structures crew | – | – | – | – |

**A cell with a `Narrow` draws only its floor in `buildCell`**: its own ceiling would lie in the same plane as the one of the lining. Where a neighbour is in another section, the panel between the two ceilings belongs to the higher cell.

All measures in the edge frame, triangles for desktop / phone.

| piece | recipe | triangles |
|---|---|---|
| hall column | at every corner whose four cells are all `hall`: Ø .44, 12-sided, `red` in 百柱の間, `wood` elsewhere, base .60×.12, bracket arms .9×.18×.18 crossed under the beam; `kit.block(x,z,.5,.5,c.h)`. About 135 per shrine | 54 / 38 |
| coffers | beams .24×.32 on every cell line of a hall at c.h−.16, cross beams .12×.16 at half cells (desktop) | 40 / 16 per cell |
| hall lamp | paper drum Ø .6×.5 on a cord, bottom at 3.15 m, lamp y 3.4 | 48 |
| torii gate | posts Ø .26 standing 1.64 m to either side of the middle line, 0–3.29 m, black feet .35 m; 貫 .14×.20 with its underside at 2.80, length 3.7; 笠木 .24×.26 at 3.29–3.55, length 3.9, ends lifted .10; 額束 between. Straight cells: at −1.33, 0, +1.33 m along the way (phone −1, +1). Corner cells: only at their two open edges, .67 m inside. On a side without floor behind it: one `kit.block` strip along the cell, 1.48–1.82 m from the middle, 3.1 m high | 96 / 60 each |
| boat-bottom ceiling | every `low` cell of passage, hall, stone (in 深淵 yokocho too): plank ±.68 at 2.80; slopes to 2.30 at ±1.36, boards along the run, ribs .05×.07 every .667 m; end plates .06 m thick from the slope up to 3.04 wherever the neighbour is not low. Corners have no lining: there the slopes reach 2.30 at 1.82 on the closed sides. Every other kind: today's flat ceiling at c.h (shop 2.80, factory, bath and cistern 2.90, cave 3.45), no pipe or beam below 2.80 within .68 m of the middle | 60 / 28 |
| lane | `buildNarrowInterior` as today, `n.h` for its ceiling | as today |
| crossing coffer | frame at 3.60, opening 2.4×2.4 m, sides up to 4.40, `gold` nail covers at the corners; lamp in it | 64 / 40 |
| climb beams | one every 1.33 m, .12×.16, following the floor | 24 |
| step panel | where a neighbour is lower, today's panel in `buildCell` from the lower ceiling to the higher one, now for every kind | 4–12 |

Stage skins go through `kit.finish`. Exceptions, final: torii gates keep red posts and black feet in shrine, outer, error and abyss; オーケストラ builds pointed stone frames, サーカス hoop frames (`circusPaint`), ultrareal plain oak portals, parallel steel portals, mountain mine timber. Columns are round
wood in shrine, outer, error, round `stone` in abyss and orchestra, `circusIvoryPaint` in circus, square `parallelTiles` in ultrareal and parallel, mine timber in mountain.

### 4.7 Lamps

`c.section ? c.lamp===true : <today's rule>` replaces the modulo in every branch of `buildCell` and in `buildHotelCell`, `buildMountainCell`, `buildParallelCell`, `buildCircusCell`. A shrine has about 975 lamp places in its plan [m `exp/inventory`]; today the engineering judge counted about 1,510 lamps.
Today's hanging lantern ends 2.52 m above the floor of a 3.5 m corridor, in the way of every tall mask. So:

| cell | lamp | y | power |
|---|---|---|---|
| corridor, climb, gallery, roofed and half bridge below 3.8 m | today's lantern on a bracket .85 m beside the middle; sides alternate by ((x+z)/3)&1; in a gallery always on the inner side | c.h − .68 | 7 |
| crossing and anything ≥ 3.8 m | lantern over the middle | min(3.4, c.h − .68) | 8 |
| hall | paper drum on its cord | 3.4 | 9 |
| torii | andon on a post in the strip, 1.62 m beside the middle, between the first and the middle gate | .95 | 6 |
| lane and lined low | andon .26×.45×.26 in a niche .42 wide, .62 high, .30 deep in the lining, sides alternating; nothing stands out of the 1.36 m plane | .38 | 4.5 |
| low without lining (factory, bath, cistern) | bracket on the wall, 1.45 m beside the middle | 2.1 | 5 |
| cave | today's lantern, .85 m aside | 2.6 | 5 |
| yokocho, shop, 野 posts, ceiling fixtures of ultrareal and parallel | as today: they hang at 2.8 m or higher, or on posts | – | – |
| ends (and middle) of a bare bridge, 月見橋 | andon on the post of the rail | 1.25 | 5 |
| 見付 | the flame in it | see below | 4 |
| room side behind an open gallery (§5.3) | one hidden lamp .35 m in front of the lit paper | 1.4 | 2.5 |
| stone lantern in a garden | its fire box | .72 | 3.5 |

`kit.lantern` gets an optional last argument `power`. The low wall andon of `buildWall` (`variation===1…`) is gone: the plan places the lamps.

### 4.8 At the end of a view — package P2, `house/ends.ts` (見付, twins) and `house/boards.ts` (関)

**見付.** `plan.ends` lists the last wall of every straight view of ten cells or more: about 106 per shrine [m]. Something lit stands there, never deeper than u 1.45, without collision of its own, ≤ 160 triangles, one lamp of power 4. Five sorts, dealt by the stream `0x7e15`, never the same twice running:

1. **紋障子**: lit paper 1.9×1.9 m from .55 m up, a crest as a dark ring Ø .9 on it.
2. **床の間**: niche 1.8×2.2 m, floor at .35 m, a scroll .45×1.5 m, one candle.
3. **三つ行灯**: three andon .30×.42×.30 side by side on a shelf 1.0 m high, the middle one dark.
4. **供物棚**: a shelf with five cups and one flame.
5. **小鳥居**: a shelf with five red gates .5 m high, the last one fallen over.

**Honest twins** (enemy spec §4.5). Four of these ends per world carry a real temple bell on the floor, a mourning kimono on its rack, a cabinet with open doors, and an offering stand with something on it, built after the measures of that spec, so that the masks who pretend to be such things have
harmless brothers. At least 24 m from the home of any mask, at least three cells from a lantern crossing, never in a garden; not in ultrareal, parallel and error.

**関 boards.** On the right hand of every bridge mouth, as you walk onto the bridge: a board .36×1.6×.05 m, 1.25–2.85 m high, at u 1.72, t 1.66 (right = (−dz, dx) of your direction), with the name of the building on the other side in brush, vertical. One canvas of 1024×1024 with the 25 names, drawn at
world creation (without a document, as in the tests, a plain 4×4 texture), one material `sign`. 94 boards in a shrine, 12 triangles each.

---
## 5. Courts and vistas

### 5.1 What a garden is

Cells without floor for anybody, with night, water or a few low things in them, seen over rails. A shrine has about 226 gardens of 2,720 cells: one first court, 3–5 大庭, yards, side gardens, 90 pieces of moat of 1,660 cells, 33 ponds between planks [m `exp/inventory`]. 58 % of the enclosed voids are gardens (lead's wish .55).

**The law of the courts.** It is the scariest sentence of the design, so nobody breaks it: *nothing in a garden can be taken for a standing person (no slender thing ends between 1.2 and 2.4 m above the ground), and nothing in a garden moves except bamboo tops and water.* A standing figure over there is always an enemy.

### 5.2 The open side of a gallery — package P3, `app/house/gardens.ts`

For every entry of `plan.edges`; the cell is the walkable one, `kit.stand` on it. All in the edge frame.

**Rail bay** (`bay:'rail'`), collision u 1.82–2.18, 1.10 m high, sight open above:

| part | measure |
|---|---|
| boards | 0–.98 m at u 1.97, upright, 11 boards per bay, `wood`; behind them one dark face at u 2.03 towards the garden, down to the skirt |
| cap | .16×.09, top at 1.10, `wood` |
| posts | Ø .16 at t ±1.0, 0–3.27 m; on bare bridges 1.25 m high with a 擬宝珠 |
| lintel | .14×.18, underside 3.27, `dark` |
| fill | where c.h > 3.47: plaster from 3.45 to c.h |
| 庇 | sloping board roof from y 3.45 at u 2.0 to its lip at **y 2.75, u 2.90**; rafters .06×.08 every .5 m (phone 1 m), lip board .10 high |
| main roof | strip from u 2.35, y c.h+.08 up to the ridge over the middle of the corridor, y c.h+1.55; a strip without a neighbour along the edge is closed with a triangle |
| skirt | under the edge a stone base from the garden's ground up to the floor |

Gallery or roofed bridge ≈ 170 triangles, phone ≈ 100; bare bridge ≈ 60 / 40. A shrine has 625 rail bays on galleries, 158 along halls, 630 on bridges [m].

**In a hall** (5.6 m high) there is no 庇: lintel underside at 4.20, the rafters end at u 2.35 with the lip at 4.30. From the start one therefore sees the moon 5° below the lip.

**Lattice bay** (`bay:'lattice'`): nine bars .045×.045 from 0 to 2.75 m, three cross rails, black board behind them at u 2.06, plaster above, same roof. Closed for eyes, light and bells. ≈ 150 / 70 triangles; 190 per shrine.

**Climbs.** Boards, cap and lintel follow the floor; 庇 and main roof stand level per cell at the height of its upper end, so that a climbing gallery shows a stepped roof across the court, as at 長谷寺.

**Bridges.** Planks across the way, .22 m each with joints; two beams under them; stilts Ø .18 every 2 m down to the water; a dark skirt .30 m deep along both edges. Style decides only roof and lattice. A cell with `c.sky` has neither 庇 nor main roof, whatever its section; its posts end at 1.25 m. At a jog the corner cell has its rails on the two outer edges.

**From the middle of a gallery the lip hides the moon; one step to the rail shows it** (20° and 35° against 26°). That step is where you are seen.

### 5.3 The other sides — package P3, `app/house/eaves.ts`

1. **House walls with an outside** (`wall.garden!==undefined`, not open; 421 per shrine): plaster in a dark timber frame, 貫 at 1.1 and 2.3 m, stone base from the garden's ground, 庇 and main roof as above. ≈ 120 / 60 triangles.
2. **Outer walls of closed mass** (`layout.backs`, except groves; 674 per shrine): the same wall, 3.0 m high, standing on `relief.gardens[id].eaves`, base down to the ground, one main roof strip with its ridge 2 m inside. They make the unseen mass look like the back of a house. ≈ 120 / 50.
3. **Groves** (`backs` whose far cell satisfies `band(x)&&band(z)`; 181 per shrine): no wall. Two cedars per edge, set back 1.2–2.0 m: trunk Ø .38, 7 m, five tiers of crossed `foliage` quads, 32 triangles each; behind them a black face 7 m high.
4. **Rooms are the lanterns of the garden.** A room wall lights up if it stands behind a gallery whose opposite edge is an open rail (185 bays on 121 room sides per shrine), or if it borders on a garden itself (41 bays) [m `exp/lit`]. Such a bay shows three panels of `washiLit`, 1.02×1.9 m on a sill of .75, frames `dark`, and one hidden lamp per room
   side (§4.7). It replaces the roll of `luminous` and `screen` in `buildWall` (everybody asks `litWall(layout,w)` in `house/panels.ts`). Doors stay dark: the way in is the dark bay between bright ones.

5. **Dykes 土手** (`backs` with `open:'rail'`; about 190 per world of 外縁, none elsewhere): between a moat and the lowered country a stone bank .5 m wide, top at +.10 m, down to −2.6 m, open for eyes, light and bells. Drawn by `raiseDykes` in `house/garden-ground.ts`. At the corners of the
   country, where its own rim borders on a grove (`garden:-1`), the cedars stand behind that rim, ground at 0. 10 triangles each.

### 5.4 What decides about sight

`wall.open`, `wall.garden` and `backs` are the only things sight, light and bells need to know (§7.2, `world-sight.ts`). There is no second list of windows.

### 5.5 Motifs — package P3

Per garden, `kit.level(relief.gardens[id].ground)`, y from the garden's ground. The limit is 170 triangles per cell on a desktop and 90 on a phone, on the mean over a garden. Whatever stands between two galleries is lower than 1.2 m or slenderer than a hand; only the gate, the dead tree and the carousel are neither, and each stands alone.

| motif | where (cells per shrine) | contents | desktop / phone |
|---|---|---|---|
| `torii` | the first court (25) | §5.6 | 420 for the gate |
| `cherry` 枯桜 | 大庭 | one dead tree in the middle, 6 m, nine branches, 40 strips of paper hanging from it, none lower than 2.6 m; white sand | 900 / 380 |
| `vermilion` 朱の庭 | 大庭 | five gates 1.15 m high in a file, the last one fallen; moss | 520 / 360 |
| `gravel` 枯山水 | 大庭 | raked gravel (lines in the shader), three stones .5–.9 m | 420 / 260 |
| `bamboo` 竹庭 | 大庭, sides (179) | 28 culms per 3×3 cells, Ø .07, 7 m; tops sway | 1,150 / 480 per 3×3 |
| `jizo` 地蔵 | 大庭 | 21 stone figures ≤ .9 m in three rows, every one facing the nearest open rail; one wears a fresh red bib | 90 / 60 each |
| `pond` 黒池 | 橋掛り, 洲浜, 渦 of the cistern (206) | black water; five stepping stones from one rim that stop in the middle | 300 / 220 per 3×3 |
| `shaft` 奈落 | 渦 | a square shaft 12 m deep, brick rings every 1.5 m, one ember at −11 m, rim stone .3 m; in 外縁, where the plate of the earth lies at −2.75 m, it ends in black water | 640 / 380 |
| `well` 井戸 | 渦 below decks, 深淵 | round well Ø 1.6, rim .7 m, 4 m of shaft, black water, rope | 560 / 320 |
| `moat` 堀 | 1,660 | black water between stone banks; here and there a mooring post ≤ .9 m, never two in a line | 24 / 12 per cell |
| `stone` | sides, 参道 ends (165) | one standing stone ≤ 1.1 m, moss | 90 / 50 |
| `basin` 蹲 | yards (32) | water basin .5 m, ladle, two low stones | 160 / 90 |
| `moss` | what is left over (367) | moss with two swellings of the ground ≤ .35 m | 40 / 20 per cell |
| `tsubo` 坪庭 | every side garden and yard of エラー (434) | always the same: one stone, one fern, one stone lantern, the same rake pattern | 200 / 110 |
| `light` | stages with a roof | §5.7 | 120 / 70 per cell |

A great court (`great:true`) carries a motif that stands nowhere else in that world. **Stone lanterns** (`garden.lamp`, 34 per shrine): 石灯籠 .95 m, always on the northern rim. Whoever has noticed that has a compass; nothing in the game says so.

Shaft and well are the only things that go down more than 1 m. They are built with `kit.air='garden'` (§7.2), so they are drawn when their garden is in sight and at no other time.

### 5.6 The first frame — package P3, checked by eye before anything else is dressed

拝殿 at the start (0, 14) m, eye 1.68 m, looking north [m]:

| z in m | what |
|---|---|
| 14 → 10 | the hall, 5.6 m; the first lantern crossing is (0, 3), its 辻行灯 stands at (1.55, 10.45), 3.9 m ahead and 24° to the right: the foreground |
| 10 | edge of the hall: rail 1.10, lintel underside **4.20**. Seen from the start the moon passes this edge with its middle at 3.67 m and its upper rim at 3.78, .85 m left of the axis: **nothing hangs below the lintel in this way out**, no panel of a ceiling step and no beam |
| 10 → −10 | the first court, 5×5 cells of black water, .60 m below the boards |
| −4 | **the gate** (shrine, 外縁, エラー; in 深淵 the same at .8 of its size): pillars at x ±2.60, Ø .62 at the foot, .54 at the top, 貫 at 4.90, top 7.00, length 8.20, `outdoorTimber`, almost black; ≈ 420 triangles. 18 m away it keeps 86 % of its contrast in the fog and reaches 16.5° up |
| −10 → −14 | the far gallery with its 庇 |
| −14 | front of room C: left and right of the closed door three lit bays each, over the two cells beside the door a lit 欄間 from 2.45 to 2.85 m; the 庇 cuts the wall at 2.98 m. The door itself is dark: no 欄間 over it and no lantern in front of it (§3.9, step 8). 28 m away it keeps 70 % |
| above | the moon, 26.0° high, 12.0° west of north, over the roof of room C, and no cloud before it: a night begins at second 6,080 of the drift (`FIRST_SKY`), so the first thin veil comes after seven minutes and the first thick cloud between the tenth and the eleventh |

The stone lantern of this court stands in the water on its northern rim, on the axis of the gate: one small flame in front of the dark door, and its reflection. No stepping stones here. If the structures crew has a building here (their 無い塔 with a stone base 4.4 m wide at cell (0, −1)), the gate stands outside its base and their water and path are used: whoever draws court floors skips cells that `layout.structures` has taken, and their pond wins.
**Until 22:44 this picture was missing, for three reasons; (prototype) has mended them, in `T/` as well.** (1) `buildSteps` in `house/cells.ts` closed the step between the hall (5.6 m) and the path of the court's structure (3.5 m) with a panel from 3.50 to 5.60 m and a beam at its foot, right in front of the moon: of 37 rays from the eye to its disc none arrived, now all 37 do,
and no other part of the house touches them [m]. (2) A lantern burned in front of the dark door. (3) The clouds of `open-sky.ts` drift by a clock that goes back to 0 with every night, and at 0 a thick one stood before the moon: a veil of .92 left 40 % of the moonlight for half a minute and was gone after a minute [m]; now a night begins at second 6,080 of the drift.
Every picture of the units before that minute was taken in the first half minute of a night. So none of them shows the moon free, and the strength of the moonlight was chosen under a cloud; the script keeps the light of those pictures (§5.9) and brings the test that holds all of this (§7.7). Nobody has photographed the start since: that is the next picture to take.
What those pictures show besides and a night does not: three blue flames on the crossing lantern at (1.55, 10.45), the brightest thing in them. The studio walks in ギャラリー, where every lantern burns; when a night begins this one is dark. And in 外縁 the gate stands free between the two middle posts of the hall, which is meant so.
深淵 has the water and the smaller gate under rock, without a moon. オーケストラ and ウルトラリアル have their `light` here, サーカス, パラレルワールド and 霧嶺 no first court.
The title paints the same moment with a brush and builds no world (`place-motifs.ts`: a gate in black water, lit wings left and right, the moon left of the axis); behind its gate stands a stair, here it is the gallery. The sign of the altar on the bearing strip is the altar's own shape, not a 鳥居, so nobody walks to this gate by mistake.

### 5.7 Reading by stage

| stage | what the same data looks like |
|---|---|
| 祭殿回廊 | as written above |
| 外縁 | from the houses one looks over water and a dyke across the open country. Flat terraces, farm yards: `gravel` is a threshing floor, `stone` a stack of roof tiles, `moss` grass from `field-ground` |
| 深淵 | only downwards, no sky: shaft, well, black water; rails of iron; the moat does not open |
| オーケストラ | `light`: a light well with walls of `parallelVelvet`; the largest carries 24 empty chairs in three arcs, the second 40 organ pipes along its far wall, the rest one music stand under a pale lamp at 9 m |
| サーカス | `moss` trodden sawdust; `cherry` a still carousel with six empty poles; `vermilion` five hoops, the last fallen; `bamboo` tent poles with slack ropes; `jizo` 21 ninepins ≤ .9 m; `pond` black water under a torn net; rails in red and white |
| エラー | every side garden is the same `tsubo`, and one of them has lost its lantern |
| ウルトラリアル | `light`: a glazed light well, level, white tiles, one potted plant ≤ 1.0 m; rails with a glass panel instead of boards are **not** allowed: a rail hides a crouching body in every stage |
| パラレルワールド, 霧嶺 | no gardens: `gardens`, `edges` and `backs` are empty, corridor sides are closed walls |

**What hangs over a garden without sky** (`garden.sky===false`): below the decks the underside of the deck at 4.5 m with beams of .30 m; in 深淵 black rock at 8 m; in オーケストラ a ceiling at 9 m with the pale lamp; in ウルトラリアル a glass roof (`parallelWindow`) at 6 m. The far walls reach up to it.

### 5.8 Across a garden

| what | rule |
|---|---|
| sight of masks | a rail is an obstacle with `maxY 1.1`: a ray from an eye above it passes, a crouching body behind it is hidden from everybody farther than 3.1 m (at .6 m from the middle of the rail; 1.0 m → 6.0, 1.5 m → 9.7): the rules aim at its chest, `CROUCH_TARGET` .95 m, from an eye at 2.05 m. The constant stays as it is, every low cover of the game hangs on it [m `T/tests/across-gardens.test.ts`]. A lattice, a far wall and closed mass stop everything. Then the hill test |
| detection | nothing new: ranges and alert as today. Across a court a mask sees as far as in a corridor |
| flash | the burst reaches over rails with the same test as sight |
| torch, lamps | pass over rails, stop at lattice and wall; lamps are baked with the same grid |
| bells | fly over rails. A bell that falls into a garden lands on `gardens[id].ground`; what the masks hear and where they search is the nearest cell behind an open rail of that garden, `railNear(plan,x,z)`; what the visitor hears stays where the bell lies; on lowered land the nearest cell of the open country. Without that every one of 149 such throws was unanswerable (engineering judge) |
| capture | impossible across a rail: bodies and rail keep 1.2 m, a capture needs .8 m |
| walking | nobody enters a garden. The enemies' graph knows no garden cells |

### 5.9 Moonlight

`createOpenness(plan, relief)` ((prototype)) answers for a point: how much of the night's light reaches the ground, 0…1. One ray towards the moon (−.187, .438, −.879), over rails, under lips, against roofs (4.2 m) and groves (7 m). Under the open sky in shadow .45; behind an open rail the sky alone falls from .35 to 0
over 4 m, and where the ray gets through, 1. It is written into the alpha of the lamp map, which today carries "is this cell open to the sky"; `lampSky` adds the fill `#1b2a3a` and the moon `#8FA3BD` with it. No texture, no pass and no light are added.
Alleys and fields under the sky and lowered land ask as well; the low fences of the country cast no shadow. Share of the light that reaches the ground, on the mean of three worlds, and how much of the place lies in moonlight [m `open-air-check`]:

| stage | garden ground | boards behind rails | alleys and fields | lowered land |
|---|---|---|---|---|
| shrine | 39 % | 13 % | 7 % | – |
| outer | 43 % | 16 % | 43 % (open country 61 %) | 69 % |
| error | 39 % | 12 % | 3 % | – |

Bars of light on the floor, and on whoever walks there. Cost 149–179 ms per world on a loaded machine [m], therefore in slices, and four texels per cell on phones. The final module is `createNight` in `T/app/open-air.ts`: the same rays, and besides for every point the height from which on, and up to which, the moon reaches it, so
that a face can stand in the light while the feet do not.

**Strength.** `MOON` in `lamp-field-finish.ts` multiplies the light of the moon (.6 in the shrine, 外縁 .9, サーカス .5, エラー .15): gravel and grass by 2.0, boards under the eaves by (15, 22, 34), because boards are three times darker than gravel and a lantern always hangs beside them. Both were chosen from pictures with 40 % of the moon. Since `moon.py` the file says .8 and (6.0, 8.8, 13.6),
which is the same light under the clear moon with which a night now begins. When the first thick cloud comes, gardens fall to 40 % of that for a minute or two; look at one garden 780 s after the beginning of a night before anybody changes a number here. For every later change one rule holds: the brightest bar on the boards stays darker than the floor under the next lantern.

### 5.10 立ち姿: seen, not met

`planBeats(plan, relief)` finds in every 中庭, 双廊, 橋掛り, 登廊 and 百柱の間 one place to look from (`watch`), one to stand (`stand`, 12–30 m away) and one step out of sight (`leave`). In the shrine all 366 of 366 were found, elsewhere 94–98 %, in パラレルワールド and 霧嶺, which have no gardens, a third [m].

| building | what you see |
|---|---|
| 中庭 | one standing still on the opposite rim |
| 双廊 | one walking level with you behind the garden |
| 橋掛り | one at the far landing |
| 登廊 | one looking down from the stage |
| 百柱の間 | one column too many |

Rules for the enemy crew, who own it: only an ordinary, awake, not hunting mask is sent there with the existing `Enemies.command`; no teleport, no sound, no light; it stands until it is seen for 1.2 s or 8 s have passed, then takes its step to `leave`; once per building and at most three per night; not during a chase or the finale; not
in the first three minutes of the first night; its senses stay as they are. Whoever is afraid of it is right.

### 5.11 Budgets and the gate

Lead's limits (High, ten viewpoints): 200 draw calls in the mean, 320 at most; .60 M triangles in the mean; no new pass. The pieces of a shrine, counted, times the budgets of this file give .59 M new static triangles on a desktop and .33 M on a phone (エラー .52 / .30, 深淵 .48 / .28) [m counts, e budgets, `exp/triangles`]. The engineering judge
measured 2.15 M for the plans without dressing, 3.0 M for today: together about 2.7 M, still less than now. The largest items: open sides 231 k, house and outer walls 138 k, motifs 94 k, halls and ceilings 55 k. In 外縁 .45 M and .26 M: open sides 166 / 96 k, walls 108 / 49, gardens 76 / 39, halls, gates and ceilings 47 / 23, bridges 20 / 12, groves 14 / 14, dykes 2 / 2, the rest 20 / 20.
**What the units built costs** [m, their notes, seed 1, desktop / phone]: open sides 258–286 / 164 k instead of 231 k in a shrine (a side of a bare bridge 133 / 74, a lattice 214 / 123), inner walls 296 / 230 k (before 369 k), columns, gates, coffers and low ceilings 71 / 41 k, ground, water and stone lanterns of the gardens 86–93 / 34–37 k, great courts 34–42 / 16–19 k, frames of the gates 11 k.
Whole pictures at high quality: 42–232 draw calls and 12–395 k triangles, in サーカス up to 461 k, once 561 k in 外縁 (threshing floor of seed 1, over half the town); on a phone 40–94 calls and 13–164 k. Every one is under 320 calls and .60 M. The largest item that is left are lamps, older than this work: 888 triangles for a paper lantern, 1,530 for a circus lamp, 700–900 of them in a world, 638 k in a shrine. If a world has to become lighter, `segments` 24 → 12 in `app/lantern-body.ts` on phones comes before anything of §8.8.
What is **in view** goes up: triangles of the ground storey in view, by a headless proxy with 170 per garden cell [m]: shrine 20–23 k in the mean today, 52–59 k new, p95 56–80 k → 112–117 k; error 19 → 41 k; outer 39 → 55 k, p95 111 → 117 k, cells in view 124 → 129; circus 21 → 57 k; abyss 19 → 26 k; orchestra 19 → 27 k; ultrareal 20 → 25 k; parallel 19 → 15 k.
So:

1. Garden dressing (motifs, stones, foliage, rafters, lattice bars) ends at **56 m on a desktop and 36 m on a phone**; roofs, walls, water and lit paper end at the fog like everything else (`fogReach`).
2. **Cost gate.** The limit in every stage is the first line of this section. The lead measures the ten viewpoints in a browser twice: with grey rails and empty courts, and again with everything in. What each lever brings, by the same proxy (shrine, seeds 1 and 2) [m]:

   | lever | triangles in the mean | p95 |
   |---|---|---|
   | as specified, everything drawn to 110 m | 50 k | 111 k |
   | drawn to 90 m; `fogReach` in `T/` does about that for whatever is not bright (87 m in the shrine) | 43 k | 92 k |
   | drawn to 70 m | 37 k | 76 k |
   | dressing ends at 40 m | −2 % | −5 % |
   | `side` 0: only courts, yards, ponds and moat stay open | −10 % | −7 % |
   | `side` 0 and `moat` 0 | −13 % | −6 % |
   | no garden at all | 15 k | 35 k |

   What stands **in** a court is cheap; what stands behind it is dear. So a stage over the limit first gets the reach that the quality `low` has (72 m), then `side` 0. `moat` is not touched, because it brings nothing, and `court` stays true wherever it is true now: without courts the house costs less than today's and has lost its face.
3. New materials are exactly five: `moss`, `gravel` (rake lines in the shader), `pond` (opaque `#05080c`, roughness .12, ripples of `waterFinish`, the sky of `open-sky` by Fresnel), `foliage` (alpha-tested, double-sided, sway ≤ .12 m), `sign`.

---
## 6. Living architecture

### 6.1 Three movers, three masters

| mover | master | what it does to the visitor |
|---|---|---|
| **月送りの襖** moon doors | your step | twelve pairs in the lane of 月送り, on each a moon, crescent in the south, full in the north: the way itself counts how far you are. On the way back you see their reverse: the same moons in tarnished silver. They part before you touch them and close behind you. After the last hour (phase 2) those you passed stay open: you look back through split moons |
| **白戸・黒戸** bell gates | the night bell | every pair of buildings with two bridges has a white and a black one. Every toll changes which of them is open. The house you learned is another house after each bell |
| **御簾** blinds | the night | they hide a face at the far end of a lane, never the feet. The bell rolls them up as a wave, so that a lane suddenly is long. Every bell leaves less to hide behind |

Nothing else in the architecture moves. `HouseCue.by` is `visitor`, `bell` or `house`; there is no `enemy`: a mask that pushes a leaf makes no cue, no sound and no message.

### 6.2 Where they stand — `planMovers(plan, seed, stage)`, (prototype)

- **Moon doors**: x of 月送り, planes at local z 5.5, 4.5 … −5.5 cells, index 0 in the south. Twelve in every stage, none in a world of 外縁 whose sector 7 is open country.
- **Gates**: on both mouths (landing cell | first bridge cell) of both bridges of every pair with a second bridge. Not on building 12, not on column 2 in 霧嶺, not on 野, not where a mouth lies on planks. The first bridge is white, the second black. 4–8 pairs in the shrine, 3–14 over all stages [m].
- **Beside the leaves** of every gate stand boards from 1.36 to 2.00 m, and behind the wall or in front of the rail next to it the pocket (戸袋) into which the leaf slides. `gateFrames(movers)` gives their boxes (1.36–2.74 m, ±.09 m); they join `layout.obstacles` for good. The clear way is 2.72 m,
  and no frame touches any other way [m].
- **Blinds**: in the middle of every straight closed lane of seven cells or more, never within 8 m of a gate or 12 m of another blind, not in 月送り, 拝殿, 大階段; two per building, 24 per world, longest lanes first. Every third belongs to lot 0, 1, 2.

### 6.3 One pair of leaves — `LeafPair`, (prototype)

Two leaves on one plane, clear width 2.60 m when open (`half 1.36`, `travel 1.30`), 7 cm thick, 2.80 m high, `p` 0 shut … 1 open.

```
shut ──(somebody it obeys comes near)──▶ opening .42 s ──▶ open ──(nobody within reach for .25 s and the visitor > 2.2 m away)──▶ closing .55 s ──▶ shut
             ▲ any body in the way: the leaf stops at the smallest opening that body leaves, and opens again
```

- Visitor: parts at 1.6 m, or earlier at 2 m + .55 s · speed (moon doors only), so that a sprinter never waits. Mask: touches at 1.1 m, waits .35 s (a pursuer of the finale .18 / .12 s), then it opens.
- Moon doors in phase 2 stay open until the visitor has left the lane for 6 s.

### 6.4 The gates at the bell

| time | what happens |
|---|---|
| 12 s before the toll (`clock.state==='warning'`) | the leaves that are going to close lean in by 12 cm; the ones that will open tremble ±6 mm at 7 Hz for .4 s every 2 s (picture only) |
| toll | the called colour changes. **First** every gate of the new colour opens (2.4 s). Only when all of them stand ≥ .9 open does `open` change: from then on ways count on the new colour |
| then | the old colour closes (2.4 s) |
| while shut | a shut gate opens for whoever stands on the bridge side of it, visitor or mask, and for a mask whose way **ends** in that passage; it never opens for somebody who only wants to pass |

At every moment one of the two bridges of a pair is open to everybody.

**Ways of the masks.** The graph keeps its steps; every gated bridge is a *passage*. A route may not go **through** a shut passage, but may begin or end in one (§7.3). So nobody is locked in, nobody finds a hiding place behind a gate, and no hunter stands before a gate that he may not open. *A gate holds back ways, not errands.*

**Blinds at the bell.** 4.8 s after the first and the second toll the blinds of lot 0 and 1 roll up, in a wave that runs outwards from the visitor at 22 m/s, each in 1.6 s.

### 6.5 The end

At the omen (`finale`): all gates open and stay open; the moon doors open one after another from the north, one pair every .09 s; the last blinds roll up as a wave outwards from the visitor (never from the altar, which it would betray). After six seconds nothing in the house moves again, and nothing is hidden any more: 家はもう何も隠さない.

**Doors on the last way** (chase F3, R4). `homeTree` counts a cell of a room as `FINALE.room`=12: then none of 75,471 ways in nine stages leads through a room that is not the altar's, and they are at most 1.7 % longer; without that price half to four fifths did [m]. So only two sets of doors matter: those of the altar room and those
of the room in which the visitor stands at the omen. They open and stay open. The crossing lanterns that were lit show the way, as the main spec says. There is no other guide.

### 6.6 Rules that never bend

1. A leaf never touches a body. It cannot close on one, and it gives way within .35 s of being pushed.
2. Nothing moves by itself within 10 m of a chased visitor; the whole swap waits until he is gone or no longer chased. His own hand always opens.
3. First night ever: for 180 s nothing moves; the moon doors stand open and begin only when the visitor is 20 m away; a bell in that time changes nothing.
4. Nothing asks who stands behind a leaf, and nothing announces a mask.
5. A stopped time (時止め) stops what the bell moves; what your own hand moves goes on.
6. No bead, note, item, lantern, home, patrol goal, altar, structure or guard post lies on the inner cells of a gated bridge.
7. A gated bridge has its lamps like any other, so its inside is never dark. When its leaves move, the light follows them as it follows doors.
8. A blind blocks eyes from 1.05 to 3.0 m, nothing else, and never against a mask that already follows you within 8 m.

### 6.7 What is proved

| question | result | script |
|---|---|---|
| does a runner lose time in the lane of moons | 1.7, 3.4 and 9.2 m/s: 0.00 s, up to two pairs parting ahead | `motion-check run` |
| does it break sight | pursuer at 8.1 m/s: 4 m behind never, 6 m after door 12, 8 m after door 8, 10 m or more after door 4; at 8.9 m/s: 10 m after door 5, 14 m after door 4, nearer never | same |
| can a leaf trap, crush or enter a body | 172,800 frames of random crowding, 1,618 crossings: inside a leaf 0, unable to move 0, longest push .67 s | `motion-check fuzz` |
| whole nights | 3 worlds × 530 s, first night and later ones: gates in motion 3.5 % of the time, 88 chases beside a gate, nothing near moved, every swap followed within 6 s | `motion-check night` |
| is the world connected in both colours | every cell of 360 worlds; way round a shut gate 28 cells in the mean, 47 at most | `movers-check` |
| do masks find their way on the game's own `Enemies` class | 54 worlds, nine stages: 8,640 routes, 1,558 go round a shut gate, none through; a visitor on a shut bridge is reached 216 of 216 times (5.8 s at most, 5.2 through an open one); 216 of 216 walk round, 216 of 216 come out by themselves (6.8 s at most), 216 of 216 arrive when the bell tolls on their way | `enemies-gate-check` |
| and with the structures, frames and the edits of the final tree | 27 more worlds: 4,320 routes, 646 round a shut gate, .25–.59 ms each; caught 108 of 108 (median 3.4 s, 5.6 at most), walked round 108, came out 108 (6.8 s at most), arrived 108 | `out/take/gate-check5.ts`, §7.3 |

### 6.8 Where they meet the rest of the game

| moment | who asks | what |
|---|---|---|
| world is made | sector-layout | `planMovers` after the relief; the altar is chosen later, and the end opens every gate, so none stands in the last way |
| | placement | refuses the inner cells of gated bridges |
| | world-rules | `enemies.setPassages(passages(movers,plan))` once |
| every step, beside `stepRides`, **before** `ground.refresh()` | world-rules | `cues=run.movers.step(dt, live, bodies, nightState)`; bodies = visitor + masks with `into=enemies.boundFor(e)`; `cues.push(…)` |
| every step | run-ground | `movers.walls`, one constant list whose boxes move in place (an open leaf is parked at 1e6), stands in `visitor`, `masks`, the low walls and `enemies.leaves`. **Never in `setMechanismBlockers`**: the search for a way takes machines for closed (§7.3) |
| `movers.open` changed | world-rules | `enemies.shutPassages(p=>passageShut(p,movers.open), 2*pairs)` |
| sight | world-sight, view/outlook | `sightDoors()` are `SightDoor`s like room doors |
| light | view/lamps | the same list, after the doors. At a toll about 30 gates change. `LampField.follow` takes one per call, the nearest first; one costs 3–4.5 ms in the mean with 8 texels per cell and 1.5 ms with 4 [m]. So from `FAR` on it takes only every fourth call (§7.2) |
| sight of masks through blinds | run-threat, enemies | `enemies.veils=movers.veils()` for rays above 1.05 m; `looksPast(e,distance)` excepts whoever follows somebody within 8 m |
| flash, bells | run-tools | leaves are obstacles up to 2.8 m |
| after a capture | run-capture | beads in the hand fall on `landingOf(movers,plan,x,z)` when the visitor was caught on a gated bridge, because no gate opens to whoever wants in. Nothing else is called: the leaves close by themselves, colours and blinds stay, and a house that the end has opened stays open |
| sound and hint | world-cues, soundscape, guidance | cue `mechanism` with `house:{what:'leaf'\|'gate'\|'blind'\|'swap',distance,angle}`; a mask at a leaf is told of by nobody |
| new run, new mode | world-rules, `setMode` | `movers.reset(firstNight)`: the same object, everything as on the first evening |
| map | carried-map | ○ and ● at the mouths; a swap bleeds in within .6 s |

`NightState` is filled from what exists: `live` = seconds of the run, `tolls`, `phase`, `origin` of `NightClock`, `warning` = its state, `chased` = the flag of the threat, `finale` = the finale has begun.

### 6.9 The pictures — package P4, `app/house/movers.ts` and `mover-leaves.ts`

Four instanced meshes, one material each from the house (`paper`, `wood`, `gold`, `rope`), ≤ 260 triangles per leaf, drawn only within reach and in sight; matrices are written when `revision` changes, with `layout.ground`, `userData.mountainLifted=true`.

- **Moon doors**: dark blue-black paper (`#0d1524`), frame `wood`; on each pair a disc of radius .34 m at 1.72 m, cut by the gap between the leaves; the phase comes from one number per instance in the shader (index/11), gold in front, tarnished silver behind. One low andon per bay (§4.7), sides alternating. Lintel 2.80–2.92 under a ceiling of 3.00.
- **Gates**: 白戸 lime-white boards, 黒戸 charred cedar, iron studs; over each mouth a plate with two discs, ○ and ●, the open one lit. Above the leaves the mouth is boarded up to the ceiling of the landing cell, beside them stand the boards and pockets of `gateFrames`; these are static (`raiseGateFrames(kit)`), only the leaves are instanced.
- **Blinds**: slats from 1.05 to 3.0 m, red cords with a tassel; they sway for 1.4 s at .9 Hz when a body passes and lift towards you by 62° between 1.5 and .35 m. A blind has no collision.
- Opening is ease-out with a bounce of 6 mm; a swap is a slow, even slide. With `reducedMotion` there is no trembling, no sway and no bounce.
- Skins: wood and paper as above in shrine, 外縁, 深淵, エラー, サーカス; oak and brass in ウルトラリアル, steel in パラレルワールド and 霧嶺, stone-coloured wood in オーケストラ: `kit.finish` decides. No other variants in this release.

Sentence for the hint list (main spec, §hints): 「鐘が鳴るたび、白戸と黒戸は入れ替わる」. It is shown once, after the first swap that the visitor sees.

---
