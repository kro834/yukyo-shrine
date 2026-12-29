# 道具と画面の設計

> この設計書は、改修を始めるときに決めた約束と数値です（英語）。作るあいだに変わった所もあります。**コードと食い違うときは、コードが正しいとみなしてください。**
> 「(prototype)」は、手元に残っていない試作を指します。

## 1. The look

1. Everything the visitor can own is a **made thing**, told by its outline at 28 px: a round-headed comma of cobalt glass, a square hook of banded carnelian, a gilt-bronze parent carrying three children, a cast mirror, a brass bell, a folded talisman, three scrolls in their authors' covers.
2. Each hangs out of the dark on **one hemp cord**, and the cord means "you may take this"; nothing glows, spins or bobs.
3. The interface is **紺紙金泥**, indigo sutra paper written in gold and silver, without boxes: things are pictures, powers are single kanji, what somebody wrote stands on washi, a commitment is a seal.
4. **Vermilion** is only a seal or a danger; **gold leaf** is only the one action a screen is there for.
5. Movement has six verbs: ink seeps in (滲む), fades (消える), a line is drawn (引く), a seal is pressed (捺す), paper burns (燃える), a page turns (繰る).

**What the client will notice first, in this order.** (a) The title: a painted corridor that bends away, the brushed 幽境, one column of gold leaf はじめる. (b) The veil: the picture of the chosen place grows from real loading progress while its prologue stands in vertical lines. (c) The first blue bead twelve metres away in the dark: glass with light inside it, on a cord. (d) The same bead a second later on the cord at the top left, as a picture and not as a dot. (e) The end of a night: a goshuin page, stamped.

---

## 2. Items

### 2.0 Rules that hold for all of them

**Node.** One item = one `THREE.Mesh`, a direct child of the scene (the mountain pass lifts root objects by the ground height). No group, no sprite, no light, no halo, no floor decal, no `InstancedMesh`. `castShadow=false`, `receiveShadow=false`, `frustumCulled=true`, `surfaceTag(m,0)`.
Names stay: `magatama-<id>`, `mirror-pickup`, `item-pickup`, `item-bell`, `item-ward`, `note-pickup`. New: `item-bundle`, `ward-ring`, `relic-hand`.

**Attributes.** `position, normal, uv, tone u8×4 (√rgb, occlusion), trait u8×4 (roughness, metalness, fibre, fade), aux f32×4 (kind, half thickness, bore ring or line knot)`. Colour, roughness and kind live in the vertices, so one material draws every object.

**Geometry cache.** One `BufferGeometry` per (name, detail), made once per page, kept across nights in a module-level `Map`. `dispose()` of a night disposes materials only. World creation makes meshes with the far geometry (2–4 ms each, 8 far ones ≈ 24 ms once per page, on the title screen in idle time, one object per idle callback); the near geometry of the names present in this night is built the same way behind the veil. Whole cache ≤ 3.1 MB.

**Materials of a night.** `hang` (all hanging items), `bundle` (`call:1`), `offer-blue/red/gold` (`rest`, `gain:.85`), `burn-0…3` (one per ward place), `hand` (`held` set per frame), `ring` ×4 and `bell-ring` ×1 (`ringMaterial`). Programs on a page: `relic-v1`, `relic-v1` instanced (altar), `ward-ring`. Three, no more. Every mesh that can appear later (`item-bundle`, one `item-ward` with its `ward-ring`, one `item-bell`, `bell-ring`, `relic-hand`) is in the scene with `visible=false` before `prepare()`: `compileAsync` looks at hidden meshes too and builds all programs behind the veil. `lit` may run twice on a material (`finiteSceneFixtures`): `composeFinish` knows its ids.

**Finish order.** `relicFinish` → `finiteFixture` → `lampFieldFinish` (= `lit`) → `surfaceTag(m,0)`.

**Hanging.** Origin = middle of the body at `ground + .95 m`. Line: hemp `#cdbf9c`, radius 3.4 mm, ends in a trefoil knot (far: a turned knot), length above the knot .62 m (gold .75, scroll .50), never thinner than .72 px, upper half fades to nothing, so it comes out of the dark and needs no hook. Constant length in the world at every size.
Top of the line at the largest size: blue 1.93, red 1.93, gold 2.08, mirror 1.95, bell 1.87, ward 1.98, scroll 1.79 m. Lowest point: .75 .69 .69 .33 .79 .60 .72 m.

**Size over distance.** `relicScale(kind,d) = min(cap, max(1.15, (d/2.2)^.7))`; cap 3 for beads and bell, 2.6 mirror, ward, scroll, 2 gold. `scale/d` falls strictly, so nothing seems to grow while one walks away.

| distance | 1 m | 3 m | 5 m | 8 m | 12 m | 20 m |
|---|---|---|---|---|---|---|
| scale (cap 3) | 1.15 | 1.24 | 1.78 | 2.47 | 3.00 | 3.00 |
| blue at 720 p, fov 70 | 103 px | 37 px | 32 px | 28 px | 22 px | 14 px |

**Swing.** A torsion pendulum, no spin, no bob: yaw .55 rad with period 5.2 s (beads, bell) or .42 rad with 6.4 s (mirror, ward, scroll), plus .06 rad at 2.3 s; sway .035 rad at 3.7 s about the top of the line. Everything but the bell keeps its broad side to the visitor (`followBearing`, τ 1.2 s). Within 3.2 m it calms to a quarter (`.25 + .75·smoothstep(1.2,3.2,d)`). Time = `environmentTime`: in a time stop it stands still. Reduced motion halves the amplitude.

**Detail.** Desktop: near under 6.5 m (back to far beyond 7.5 m), else far. Phone: beads mid under 4 m (4.5 m), everything else far. Limits: near ≤ 7,600 triangles, far ≤ 1,700.

**Light.** Two parts. (1) The scene's own lamps through `lit`, with the usual specular. (2) A small analytic night, the same for all: four paper lamps on the horizon in the stage's lamp colour (`RELIC_TINT` 1,.79,.53; 外縁 and 霧嶺 .62,.74,1), a cold ceiling (.050,.062,.084), a warm floor. Its share rises with distance: ×.42 up to 2.5 m → ×1 from 14 m (`relicGain`). Glass and stone see it refracted, metal reflected, paper as a glow through the fibre. That is what makes an item visible with the torch off; it is not an emission and has no halo.
The three beads answer the visitor's eyes: `gain × mix(.62, 1, search.eyes)`. Nothing else does.

**Brightness that must be met** (8-bit, 1280×720, torch off, `eyes`=1): mean of the item's pixels 40–95, highlights ≤ 205 on hanging items, item at least 2× its background beyond 10 m. Measured: blue 2.8 m 40 on 31, blue 12.1 m 60 on 33, gold 13 m 61 on 24, red 20.1 m 53 on 15, bell 5.5 m 59 on 30. If the game's own lamp field pushes the values out, tune `relicGain` and nothing else.

**Out of sight.** `mesh.visible = !collected && sees(x,z,floor)`: 0 draws, 0 updates. A visible item costs 1 draw.

**Phone version.** Program `relic-v1-phone`: no bubbles, no fibre noise, no room inside the mirror; sheet 512 px; details as above. Outlines, colours, line, swing and size are the same. A pixel ratio below 1.5 needs no other change, because the line width is kept in pixels.

**Seen in**: `relics/items-a.png` (青 赤 金, 手鏡 face and back), `items-b.png` (the three beads close, 金 also turned), `items-c.png` (鈴 twice, 御札 front, back and beginning to burn, 手鏡 back, the three 手記), `scene-off.png`, `scene-torch.png`, `scene-outer.png`, `scene-phone.png`. All come from the final sources; `relics/shoot.sh [name]` takes them again.

### 2.1 青の勾玉 — cobalt glass
- **Size** 17.4 cm tall, head 8.7 cm wide, 6.1 cm thick, bore 7 mm radius. `size .174`, outline span .90, flat .70, round section.
- **Profile** spine (−.095,.235) (.045,.262) (.165,.165) (.205,.010) (.155,−.150) (.030,−.245) (−.105,−.262); radii .226 .216 .190 .166 .138 .104 .066; caps .14/.10; three engraved grooves fan from the bore over the crown (1.7 mm, shader only).
- **Mesh** nets 30×44 / 18×26 / 12×16; with line and knot 4,240 / 1,128 / 576 triangles.
- **Surface** `#1c5fae`, roughness .13, diffuse ×(.05,.09,.13). Inside: refraction η .66, absorption (118,44,10) per metre on a path of twice the half thickness, swirl of the pour, seed bubbles .4–1.6 mm that only darken, scatter (.002,.013,.058). One old chip of 2.4 mm on the shoulder of the tail; the bore is worn grey.
- **States** hanging; lying on the bundle; offered; in the hand. Dropped beads look the same as fresh ones.
- **Dark** thin tail lighter than the heart of the head; at 12 m a blue comma of 22 px, mean ≥ 50.
- **Accept** head round and larger than the tail in greyscale at 28 px; light shows through the tail, not the head; no white rim, no bloom around it.

### 2.2 赤の勾玉 — banded carnelian
- **Size** 18.8 cm tall, limbs 6 cm, 4.8 cm thick, bore 6.6 mm radius. `size .188`, span .94, flat .62, squared section (exponent .60): sawn from a slab, where the glass was poured.
- **Profile** コ: spine (−.150,.300) (−.010,.318) (.118,.285) (.168,.150) (.172,−.020) (.164,−.185) (.105,−.300) (−.020,−.322) (−.150,−.306); radii .150 .154 .150 .143 .138 .134 .126 .114 .096; caps .09/.07.
- **Mesh** 32×46 / 20×28 / 14×18; 4,472 / 1,296 / 680 triangles.
- **Surface** `#a5281a`, roughness .24, specular ×.55 (wax, not glass). Three tight packs of hairlines at 70, 104 and 139 mm round a centre outside the stone (−.074,.052,.010), milk ≤ .70, broken by a mask; core oxblood; absorption (15,120,215) per metre, so thin arms burn orange at the rim.
- **Dark** at 20 m a red hook of 14–16 px, mean ≥ 45.
- **Accept** straight back and two arms: never read as the blue one in greyscale; bands cross the outline and are not concentric rings on the front.

### 2.3 金の勾玉 — gilt bronze, parent and children
- **Size** 34 cm tall, 17 cm wide, flat .50, bore 13 mm radius. `size .34`, span .94. One in the night. Cap 2 → 68 cm from 6 m on.
- **Profile** spine (−.135,.262) (.010,.290) (.130,.212) (.176,.045) (.146,−.130) (.034,−.258) (−.118,−.296); radii .186 .182 .166 .152 .132 .104 .062; flat cheeks with a ridge. Three children of size .108 sit on the back at t .32, .545, .77, sunk to 60 %.
- **Mesh** 34×48 / 20×28 / 14×18, children 12×18 / 8×12 / 6×8; 6,600 / 1,944 / 1,040 triangles.
- **Surface** `#d9a440`, metal; head and rim polished (.34), field sunk .9 mm and punched with 3 mm grains (.60), ring-and-dot marks of 4 mm every 23 mm along the back of the rim, red bole where the gilding is handled away. Night ×1.3, `base ×.070` so that the far side never goes black.
- **Cord** the only one with a pair of folded paper streamers, 15 cm above the knot, ×1.45. They say "this one is different" at 25 m.
- **Accept** the three children break the outline like knuckles at 28 px; polished, not yellow plastic: the field is darker than the rim.

### 2.4 手鏡 — cast bronze mirror
- **Size** disc 22 cm, grip 12.4 cm, 36 cm overall; rim 6.2 mm deep; grip wound with split rattan `#5a3a1f`, pitch 4.2 mm; ring 8.5 mm; two madder tassels.
- **Mesh** 56 / 22 segments round; 5,400 / 1,172 triangles.
- **Surface** back: relief from the sheet, crescent moon, pine, six rows of waves, 幽境, ring; bronze night ×2.6; verdigris (.060,.150,.112) in the hollows only. Face: roughness .09, tarnish from the rim inward, polishing hairlines.
- **The face** shows a corridor within 2.6–4 m (desktop): walls, posts, a ceiling lamp, worked out in the shader. **Nobody stands in it**, not the visitor, never an enemy. No text mentions it.
- **States** hanging (the face turns past the visitor with the swing), in the hand; used: see 3.4.
- **Accept** pine and moon readable at 1.5 m; the face is a dark mirror and not a white disc.

### 2.5 鈴 — brass bell
- **Size** 11 cm, two shells with a 1.2 mm joint, flange +5.4 mm, slot 5.2 mm wide, two round eyes of 8.8 mm radius at (±52.5, −14.5) mm; dark inside.
- **Mesh** 5,320 / 1,216 triangles.
- **Surface** `#d09a38`, roughness .30 → .78 with patina; band of lotus petals over a key fret, 1.1 mm.
- **Hanging** the only thing that turns freely; its own yaw shows an eye and the slot most of the time.
- **Thrown** the `none` tie at true size, name `item-bell`, flight unchanged (16 and 5 rad/s); landed: centre .055 m over the floor (its radius; .065 of the old mesh floated 1 cm), tilt .45 rad, in the last 1.5 s of `THROW.restSeconds` it shrinks to nothing. For the first .28 s of the flight `throwOffset(t)` moves the picture from the lower right of the view to the true path. One pale ring from the first contact: `bellRadius` 0 → 2.6 m in .9 s, `rgb(.62,.58,.48)` alpha .34 → 0.
- **Accept** "ball with a slit" at 30 px; one ring per throw.

### 2.6 御札 — folded talisman
- **Size** 8.8 × 27 cm, pointed top 26 mm, folds at 34 % and 67 %, one corner lifted 12 mm.
- **Mesh** 12×36 on both faces near, 4×12 far; 3,144 / 464 triangles.
- **Surface** sheet: 奉 small in vermilion, one coiling stroke, **封** in brushed strokes, a closing stroke, seal 幽境之印 at 84 px, 幽境祭殿 as a small column; ink shows through at the back. Fibre .16.
- **States** hanging; **laid** and **burning** in 3.5.
- **Accept** 封 readable at 2 m; it is paper: at the edge light comes through.

### 2.7 手記 — three scrolls
- **Size** 24 cm wide, 5.4 cm thick, on a hemp sling; madder cord round it, title slip on it.
- **Which cover** the rule of the note card: `ひより` → 1; starts with `調査員` → 2; everybody else → 0. The same function serves card, reader, slips and mesh.

| n | who | cover | knobs | slip | colour in the interface |
|---|---|---|---|---|---|
| 0 | 宮司と神職 | green brocade, chrysanthemum scroll | `#1a0c08` | 宮司覚書 | `#1d2f2e` |
| 1 | ひより | red printed plum paper | `#7a1c14` | ひより日記 | `#8e3a2c` |
| 2 | 調査員 | oiled wrapper with a map on it | `#2a2622` | 民俗調査 | `#6f5836` |

- **Mesh** 5,716 / 830 triangles. Cover fibre .42.
- **Accept** the three covers are told apart at 4 m; the slip stands upright to the reader when the scroll hangs.

### 2.8 落とした勾玉 — the bundle after a capture
- An aubergine cloth `#5c2a3c` (lining `#c9c2b4`), 86 cm square, a torn cord on it, one upright line of 1.75 m with two pairs of paper streamers at 1.30 and .96 m, ×2.6. 4,820 / 740 triangles, one draw, name `item-bundle`, scale always 1. `relicCall=1`: every 6.5 s a drop of light runs down the line in 1.1 s. It is the only item that calls.
- **Place** the mean of all positions with `dropped && !collected`. The beads lie on it: tie `none`, flat side up (`rotation.x = −π/2 + .10`, yaw `i·2.1`), drawn at the mean + direction × min(.20 m, own distance), height over the floor .042 blue, .036 red, .066 gold, scale 1. Reach and rules use the true positions.
- The cloth goes when the last bead is taken. Nothing else marks it: no sprite, no drift.
- **Accept** `relics/floor.png`: white double streamers readable at 20 m, colours of the beads countable at 4 m.

### 2.9 供え玉 — the beads on the altar
- `createGoalMeshes(…,{bead: color=>relics.offered(color)})`; geometry one metre tall, upright, centred, no cord (`offeredBead(kind,'mid')`), 968 / 1,152 / 1,728 triangles; the altar unit applies .135 / .15 / .19 m. Three instanced draws, 9,840 triangles with all nine.
- The altar itself (three lacquered steps, bronze mirror, straw hoop with six blue on top, two red at the sides, gold on its cord, brass hooks and red loops while empty, candles, salt line, burst fan) belongs to the places unit and stays as built. Own near gain .85: here the thing is meant to be looked at.
- **Accept** `relics/altar.png`: six, two and one can be counted from 5 m; an empty hook looks like the empty outline in the interface.

### 2.10 Triangle and time table (tests use these numbers)

| | near | mid | far | build near (this machine, busy) |
|---|---|---|---|---|
| blue | 4,240 | 1,128 | 576 | 34 ms |
| red | 4,472 | 1,296 | 680 | 16 |
| gold | 6,600 | 1,944 | 1,040 | 53 |
| mirror | 5,400 | – | 1,172 | 11 |
| bell | 5,320 | – | 1,216 | 7 |
| ward | 3,144 | – | 464 | 11 |
| scroll | 5,716 | – | 830 | 7–17 |
| bundle | 4,820 | – | 740 | 7 |

Cost of the shader against a standard lit material: glass ×1.6, red ×1.1, gold ×1.2, mirror ×1.3, bell and paper ×1.7, on pixels that cover < 1 % of the picture except in the hand.

---

## 3. Pickup, carrying, use, offering

### 3.1 The take
Rules stay as they are (contact, or a press for the gold); the picture follows. `createHand` watches `collected` turn true between two frames while the visitor is within 2.5 m: no new event, no change to the rules, no wait for input.

| | calm | in danger |
|---|---|---|
| comes off the cord | 0 – .09 s | 0 – .04 s |
| drawn to the show spot | – .30 s | – .16 s |
| looked at | – .42 s | none |
| away into its slot | – .62 s | – .30 s |

Danger = running, seen, chased, finale, or another take waiting (`takeMode`).
- **Show spot** landscape (.61 W, .65 H), height min(.20 H, 170 px); portrait (.68 W, .60 H), .28 W. It never covers more than 10 % of the middle W .42–.58, H .40–.58.
- **Pose** `SHOW_POSE`; depth −.34 m; direct light on it ×`heldLight(cd)` = 2.52 / max(16, candela), so the torch cannot burn it out.
- **Queue** of one: a second find waits, a third replaces the second. Several at once (the bundle, two beads together): one object flies, the count is right.
- **Node** `relic-hand`: a `Group` at the camera's position and rotation, a direct child of the scene, one mesh inside. In the list `hidden` of `app/view/passes.ts` (floor mirror, water). 1 draw while it lasts, 0 otherwise. `takePose` writes into one preallocated object.
- **Reduced motion** no flight: the item fades in place in .15 s.
- **Sound** one dry knock of wood at the moment it reaches the slot (existing pickup cue; no new file).

**Slots** (CSS px, T/R/B/L = safe areas, i = place of the new bead in its row, 0 first)

| | desktop, u = scale of the HUD | portrait | landscape phone |
|---|---|---|---|
| blue bead | (L+41u+26u·i, T+44u) | (35+22·i, T+85) | (max(L,12)+23+22·i, 33) |
| red bead | (L+207u+26u·i, T+44u) | (175+22·i, T+85) | (max(L,12)+163+22·i, 33) |
| gold bead | (L+269u, T+44u) | (227, T+85) | (max(L,12)+215, 33) |
| picture height there | 34u | 28 | 28 |
| bell, ward | (W−R−105u, H−B−75u) | centre of the 道具 key | centre of the 道具 key |
| mirror | (W−R−48u, H−B−75u) | same | same |
| picture height there | 41u | 40 | 40 |
| scroll | top band of the note card (W−R−70u, T+200u) | (W−58, T+138) | (max(L,12)+22, 84) |

(The dock leaves out 時止め, 道具 and 鏡 while they do not exist; the numbers are for the full dock 閃 止 道具 鏡, 48u seals, 9u apart.)
The picture in the cord or seal seeps in from .26 s after the find (`animation: hang 420ms var(--ease) .26s both`), so it is there when the thing arrives.

### 3.2 Carrying
Nothing is held in view. What one owns is on the cord (beads) and in the dock or on the 道具 key (bell, ward, mirror).

### 3.3 The bell
Throw as today; 2.5 shows what is seen. The key shows the count; at 0 the picture stays at 40 %.

### 3.4 The mirror
For 12 s the enemies' outlines show as today. The seal carries the countdown (frost line, seconds in figures, fill falling). No second camera, no mirror in the view.

### 3.5 The ward
- **Laid** the sheet lies .016 m over the floor, turned by `n·2.1+.3`, tilted with the ground (`grade`). Material `burn-n`.
- **The circle** one quad of 2.86 m, radius 1.30 m, .02 m over the floor. While the ward arms (.6 s) a brush draws it clockwise from the far side, 34 mm wide and wet at the start, 10 mm and dry at the end, 4° overlap: `arm = ringArm(arming)`. **It closes in the frame in which `armed` turns true.** Ink linear (.300,.036,.020), alpha .80 → .46 in 1.2 s (`ringRest`). 2 draws per ward.
- **Burning** 1.4 s, eased out: from the foot up, char, then an ember edge (1,.27,.045)×3.2; the circle burns from its start. Then nothing is left. With 札の結界 up to four wards.
- **Burnt** in the interface: the cell `burnt` (singed foot) while the returned ward is on its way back.

### 3.6 The offering
One press: every held bead leaves the hand (0,−.35,−.60 in the camera), starts .12 s apart (`ONE_BY_ONE`), .70 s each, arc +.35 m, to its hook; the outline there is filled when it lands. The candle of that bead lights. The places unit owns this (`goal.offer(color,index,start,seconds)`); nothing is added here.
In the interface a bead that is offered gets a gold line of 2u under it at the same moment.

### 3.7 Refusals
A press that cannot work: the seal moves ±3 px for 180 ms (`shakeSeal`), the reason stands in 手元. No red, no sound but the dull existing one.

### 3.8 What it costs

| in view | draws | triangles |
|---|---|---|
| a room with four items (today: bead 1, gold 2, bell 6, ward 6, note 5, mirror 3 → up to 20) | 4 | ≤ 24,000 near, ≤ 4,000 far |
| laid ward | 2 (today 6) | 3,146 |
| bundle with six beads | 7 (today 12) | ≤ 14,000 |
| the take | +1 for ≤ .62 s | ≤ 6,600 |
| altar beads | 3 | ≤ 9,840 |

CPU: `relics.step` ≤ .10 ms with 25 items (only those in sight are moved), no allocation.

---

## 4. The identity of the interface: 紺紙金泥

### 4.1 Five rules
1. **No boxes on indigo.** On the live picture words stand on a pool of ink (`.afloat`), lines and pictures on a dark under-stroke. On a page, sections are parted by space and by one gold hairline.
2. **Things are pictures, powers are kanji.** Beads, bell, ward, mirror, scrolls: the baked pictures of the real objects. 閃 止 灯 屈 立 背 走 使: Mincho, one sign. Never the other way round.
3. **Washi only for what a hand wrote**: notes, the goshuin, the two pact cards, archive leaves, keys in the binding table. Never as the ground of a menu.
4. **One gold leaf per screen**, on the one action it exists for. Everything else that can be pressed has a gold line with stepped-in corners (入隅).
5. **Vermilion is ink**: a seal, the slash under a danger, a number that hurts. Never a button, never a decoration, never a colour of a corridor in a menu.

### 4.2 Token sheet (the first block of `app/hud.css`)

The only place in which a colour, a time or an inset gets its value. Below it, and in `map.css`, `touch.css` and `screens.css`, stand only `var(…)`, shades of the tokens with alpha, `#000`/`#fff` in masks, and these six colours of matter: `#fff3cf` (light on a pressed leaf), `#f0b45a` and `#f2c77c` (lamp light in pictures), `#f3e8ce` on `#7a5a1e` (chip 授), `#0a0d14` (the gap round a card in focus).

```css
@layer reset,tokens,parts,hud,touch,screens,state;
@property --u{syntax:'<length>';inherits:true;initial-value:1px}
@property --ts{syntax:'<number>';inherits:true;initial-value:1}
@layer tokens{:root{
 /* 紺紙 */        --konshi-0:#060a13;--konshi-1:#0c1424;--konshi-2:#141f37;--konshi-3:#22304e;
 /* words */       --washi:#f0e6d0;--washi-2:#aeb7c2;--washi-3:#8f99a8;
 /* 生成りの紙 */   --paper:#ddd3be;--on-paper:#1a1510;--on-paper-2:#5a4932;--on-paper-shu:#8e2414;
                   --on-paper-2-night:#3b2e1d;--on-paper-shu-night:#6b150a;
 /* 金泥 */        --gilt-hi:#f6e3b0;--gilt:#e0bc72;--gilt-2:#8e7341;--gilt-line:#8e734199;--gilt-veil:#e0bc722e;
 /* 金箔 */        --leaf:#cba35a;--on-leaf:#14100a;--on-leaf-line:#4a3513cc;
 /* 朱 */          --shu:#c23a26;--shu-text:#f0866c;--shu-ink:#a32c1b;--shu-deep:#8e2414;--ember:#f2a55c;
 /* incense */     --stick:#a9692f;--ember-hi:#ffe0ae;--stick-bed:#4a3a28;
 /* others */      --frost:#a9d6e5;--frost-veil:#a9d6e533;--hemp:#cdbf9c;--drop:#dcd8cc;
                   --bead-blue:#7fc0ee;--bead-red:#ef8089;--bead-gold:#efc86a;
 /* three covers of the notes */ --cover-priest:#1d2f2e;--cover-girl:#8e3a2c;--cover-scholar:#6f5836;
 /* on the picture */ --scrim:#060a13c7;--under:#060a13d9;--plate:#0a101ddb;--night:#05070de8;
 --serif:'Yukyo Mincho','Hiragino Mincho ProN','Yu Mincho',serif;--sans:'Yukyo UI','Hiragino Sans','Noto Sans JP',sans-serif;
 --t-answer:90ms;--t-in:220ms;--t-out:140ms;--t-draw:260ms;--t-turn:180ms;
 --ease:cubic-bezier(.2,.7,.2,1);--ease-in:cubic-bezier(.6,0,.9,.5);
 --safe-t:env(safe-area-inset-top,0px);--safe-r:env(safe-area-inset-right,0px);--safe-b:env(safe-area-inset-bottom,0px);--safe-l:env(safe-area-inset-left,0px);
 --iri-line:…;--iri-lift:…;--iri-leaf:…;   /* 40 px SVG, slice 10: lab/final/ui/tokens.css */
 --tex-stain:…;                            /* 128 px SVG, slice 40: lab/final/ui/tokens.css */
 --tex-relics:url(/ui/relics.webp);
}}
```
`--tex-konshi`, `--tex-washi`, `--tex-leaf`, `--tex-leaf-tall` are set on `documentElement` by `layPapers()` once per page (object URLs); every use has the flat colour behind it, so nothing waits for them. CSS `url(/…)` of files in `public/` and three's loader both receive the sub-path of the published site by themselves (`vite.config.ts` `base`, `setURLModifier`); a path in TSX goes through `assetPath()`.

**Who may use which colour**

| colour | is | is never |
|---|---|---|
| `--washi` | every sentence, every kanji | a surface |
| `--washi-2` | second line, unit, author | the only text of a button |
| `--washi-3` | switched off, a place not yet found | information that matters |
| `--gilt-hi` | focus ring, key legends as words, the filling line | a paragraph |
| `--gilt` | rules, seal lines, "you can go/do this" | a warning |
| `--gilt-2`, `--gilt-line` | hairlines | words |
| `--shu` | ink of seals, slash | words |
| `--shu-text` | small words of danger ≤ 18u: 囚われ, 夜半, a guard that is sharp | big words (those are `--washi` with a vermilion stroke under them) |
| `--ember` | the lesson of a capture, incense, a full lantern | a frame |
| `--frost` | time stop, mirror, crouch: something is running | a rest state |
| `--drop` | the lost bundle, on strip and map | anything else |

**Contrast** (computed by `lab/final/contrast.py`; the test repeats it): on konshi-1 washi 14.8, washi-2 9.1, washi-3 6.4, gilt 10.2, shu-text 7.3; on konshi-3 washi 10.6, washi-2 6.5; paper at its darkest: ink 10.7, second 5.1, vermilion words 5.2; paper at night 7.2 / 5.2 / 4.8; leaf at its darkest spot 6.0; stain over a lit paper wall: washi 10.1, washi-2 6.2, shu-text 5.0, ember 6.1; plate over white: washi 10.4, gilt 7.1. Lines: gilt 10.2, gilt-2 4.1.
More contrast wanted (`prefers-contrast: more`): `--scrim:#060a13f2; --washi-2:#e2e6ec; --washi-3:#c8cfd8; --gilt-2:#e0bc72; --gilt-line:#e0bc72`.

### 4.3 Type

Two families, no new font file. **Yukyo Mincho 600** for everything that is said or named, **Yukyo UI 400–700** for figures, settings, long help. The lead has rebuilt both as v67 with `vert, vrt2, vkrn, vpal` and the glyphs listed in 6.6 (`lead/public/fonts`, 18:21); with v66 、。ー（） stand wrong in vertical lines, so nothing vertical is judged with the old files.

Unit: `--u` = one pixel of the reference picture. Night: `clamp(1px, min(100cqw/1280, 100cqh/720), 2.25px)` in all formats. Screens: wide the same; portrait (< 3:4) `clamp(.82px, 100cqw/390, 1.8px)`; low (< 480 px high) `clamp(.8px, 100cqh/390, 1.6px)`. Letters are multiplied by the reader's setting `--ts` (1, 1.25, 1.5); from 20u up only by `min(--ts, 1.25)`. Nothing is ever smaller than 12 px.

| slot | wide | portrait | low | family, spacing, use |
|---|---|---|---|---|
| `--fs-12` / `small` | 13 | 12 | 12 | UI 500; captions, seconds, authors |
| `--fs-14` / `label` | 15 | 14 | 13 (night 14) | UI 500 or Mincho 600 .1em; buttons, goal detail, 手元 |
| `--fs-16` / `body` | 17 (night 18) | 15 (16) | 14 (15) | text of notes list, prompt verb Mincho .12em |
| `--fs-20` | 20 | 18 | 17 | Mincho .2em on leaf; pact text |
| `--fs-28` / `head` | 28 | 24 (23) | 22 | Mincho .1em; headings |
| `--fs-40` | 40 | 32 | 28 | Mincho .1em; name of a place |
| `tell` | 22 | 19, ≤ 5.4cqw | 19 | Mincho .14em |
| `danger` (rank 3) | 32 | 26, ≤ 6.7cqw | 22 | Mincho .16em, slash under it |
| on a seal | .56 of its size | .37 of the key | same | one kanji Mincho; inline word on keys |
| score | 52 | 44 | 36 | UI 600 tabular figures |
| reader | 20 / line 2.05 | 17 | 15 | Mincho, vertical |
| brush | 幽境, and the tale's first sign | | | drawn, `BrushName` |

**Where a line may break.** Between phrases, never inside a word. Sentences on a page: `word-break: auto-phrase` (needs `lang="ja"` on `<html>`, it is there; engines that do not know it break as before), with `text-wrap: balance` for the prologue, for labels and for one to three lines. Labels of settings and of the veil's panel: `keep-all`, then `auto-phrase`, `overflow-wrap: anywhere`. **The prose of the notes breaks at any sign**, as on a manuscript sheet (`.scroll-text p{word-break: normal}`). Names and labels that are one long word carry their only break point in the text: `soft(name)` in `app/seals.ts` puts U+200B after パラレル, ウルトラ, 夜廻り, オーケストラ・; the setting is written フィルム(U+200B)グレイン. `line-break: strict` everywhere, inherited from `.screen` and from `.afloat`: no line begins with a small kana, ー or a closing sign (without it 18 lines of the 27 notes did, on phones).
 Vertical text: `writing-mode: vertical-rl; text-orientation: mixed`; figures of two digits `text-combine-upright: all`. The first line of a vertical block is the rightmost; DOM order = reading order.
A place name, a rank, a seal is never brushed: brush lettering exists for 幽境 and nowhere else. (My earlier brushed place name on the result looked like a digital fault and is withdrawn.)

### 4.4 Surfaces and frames

| name | recipe | where |
|---|---|---|
| **紺紙** | 512 px tile painted once: `#0c1424`, mica at 2 %, fibres 14–40 px at 3 %, two broad darker laid lines; over it nothing | every page (`.screen-book`, select, archive, pause) |
| **入隅 line** | `border-image: var(--iri-line) 10 fill / 10u`: 1.2 px gold at 55 %, corners stepped in by an arc of r 7.9, ground `#0c1424` at **.84** | every `button.quiet`, slips |
| **入隅 raised** | `--iri-lift`: ground `#22304e`, full gold line | hover |
| **chosen** | ground `#22304e`, cream words, a gold rule of 3u along the head, drawn in 260 ms | tabs, segments, tiles, slips of notes, floors of the map |
| **箔の一枚** | leaf tile 520×96 (upright 96×320): `#cba35a`, tone .95–1.04, at most 3 joints of 1 px at contrast 15–20 %, no crack inside the text box, no bevel; an inner 入隅 line `#4a3513` .8 at 4u; ink `#14100a` | `.leaf`, once per screen |
| **washi** | 256 px tile: `#ddd3be`, fibres, edge ≤ 6 % darker; a page that is stamped has a deckle of 1 px alpha noise | `.paper` |
| **washi at night** | the same under `#060a1330` | note card, reader in pause |
| **墨だまり** | stain `border-image` slice 40, ink **#060a13**, alpha .78 in the middle, uneven edge of 8–14 px, no other colour in it | `.afloat`: every sentence on the live picture |
| **double rule** | gold 2u, gap 3u, gold-2 1 px above; hairline below | head and foot of a page |
| **plate** | `#0a101d` .86, line 1.2u gold, radius 2u | dock seals, key legends |
| **ring** | exact circle, one line 1.4 px gold, dark flat fill `#0a101d` .55 | touch keys |
| **scroll** | washi sheet between two rollers of 26u in the **cover colour of its author** (`#1d2f2e` / `#8e3a2c` / `#6f5836`), knobs in the knob colour, red column rules 1 px `#8e2414` at .35 | `Scroll` |
| **seal** | canvas `Painted`: vermilion `#a32c1b` at .93, characters left as paper (solid) or drawn (outline), chipped edge, turned −2° to +1.5° | 4.6 |

Forbidden: rounded cards, drop shadows, blur, glass, gradients on buttons, gold on gold, more than one frame round one thing.

### 4.5 Icons

Two tables `INK`: `glyph.tsx` for the night, map and keys (8 signs), `place-backdrop.tsx` for the screens (26). Both come from `lab/final/ui/icons.ts`; a name that stands in both (torii, toll, flame, mask) has the same path. A new sign is drawn in the reference first and copied from there. 24-unit grid; three strokes as in Mincho: `T` uprights 2.0, `t` horizontals 1.0, `f` filled scales and dots; mitred joins, limit 6; `currentColor`. Below 22 px: `t` 1.6, `T` 2.2. Screens draw 1.3 / 2.1.

| icon | says | where |
|---|---|---|
| `torii` | 祭壇 | strip, map |
| `stairUp` `stairDown` `ladder` | 二層へ, 下へ | strip, map, prompt |
| `bridge` `cart` `lift` | crossing, 乗り場 | strip, map |
| `toll` | 鐘の場所 | strip, map |
| `bundle` | 落とした勾玉 | strip, map |
| `map` `scroll` `tune` `lantern` | 絵図 手記 設定 心得 | pause tabs |
| `menu` | メニュー | touch |
| `pouch` | 道具 while it is empty | touch, dock |
| `ward` `door` `offer` | 御札 襖 奉納 | lessons, pact, prompt captions |
| `crossing` `torch` `steps` `ring` `flame` `mask` | 辻行灯 灯り 足音 輪 追跡/火 影 | lessons, capture causes |
| `incense` | 線香 | strip, decline of a pact |
| `back` `next` `close` `again` `leave` `full` | 戻る 進む 閉じる もう一度 出る 全画面 | screens |
| `phones` `pad` `keys` `touch` | ヘッドホン, devices | title, settings |
| `here` `done` `seal` `lock` | you, done, sealed, (unused: nothing is locked) | map, results |

Lessons (心得) use: 勾玉 = the bead outline `BEADS.blue`, 辻行灯 = `crossing`, 灯り = `torch`, 足音 = `steps`, 追跡 = `mask`, 鐘 = `toll`, 奉納 = `offer`, 最後の影 = `flame`.
`KEYS` holds 17 device legends as single even-odd paths (○ × □ △, the mouse with left, right, middle, wheel, sticks, four places). `BEADS` holds the three outlines traced from the meshes with their bores.

**Pictures of things** `public/ui/relics.webp`, 4 × 3 cells of 192 px, 40.7 KB, rendered from the real meshes in the pose `SHOW_POSE`: blue, red, gold, mirror / bell, ward, scroll 0, scroll 1 / scroll 2, burnt ward, bundle, (empty). `<Relic name>` = `background-size:400% 300%`, as large as its font size. Loaded with `<link rel="preload" as="image">`.

### 4.6 Seals and structure plates

**Rank** — told by shape and sign, not by colour alone:

| rank | sign | form | reading for the ear |
|---|---|---|---|
| S | 極 | solid, **round** | 位 極 (S) |
| A | 優 | solid square | 位 優 (A) |
| B | 良 | outline square | 位 良 (B) |
| C | 可 | outline square | 位 可 (C) |
| D | 還 | outline square | 位 還 (D) |

`<Print text solid={rank==='S'||rank==='A'} round={rank==='S'}/>` on the result, on the tiles of the selector, in the record of a place, on archive leaves. The letter in brackets stands beside the seal only on the result page.
Other seals: 幽境之印 (title, goshuin), 契 (pact), 済 (offered, archive), the author's seal on a note: `signature(author)`, e.g. 日和, 民俗.
**The seal behind the name on the goshuin is 幽境之印**, never the crest of the place: the same kanji twice on top of each other is forbidden.

**Structure plates on the map** — every building or machine that moves or can be climbed: one kanji (鐘 水 廻 舟 昇 台 塔 橋) in Mincho on a flat plate `#0c1424` .9 with a gold line; sign .72 cell, box 1.2 cells, not yet used .5 opacity. On the strip: the nearest of the icons above. In the world: nothing.
**Its verb** on the 使う button: at most four signs (開ける 閉める 捧げる 乗る 呼ぶ 回す 戻す 点ける 消す 2Fへ 使う, for new ones 押す 登る 渡る 鳴らす); what the thing is stands in the 12 px line under it.

### 4.7 Pictures of the nine places

`place-picture.ts` paints them with Canvas 2D: mineral pigment on indigo, posts, gates and lamps round one path that **bends, falls or climbs**. A frame at depth t (0 far, 1 near) stands at `x = vx·w + (bend·(1−t)² + s·sin(3.6(1−t))·(1−t))·h`, `y = vy·h + drop·(1−t)²·h`. Values as built:

| place | id | bend | drop | half floor | what is only there |
|---|---|---|---|---|---|
| 祭殿回廊 | shrine | .42 | −.30 | .50 | stairs climb through red gates to a hall with its lamp still burning |
| 深淵 | abyss | −.30 | +.34 | .62 | the way sinks into teal water, a gate stands in it |
| 外縁 | outer | −.34 | .02 | .44 | moon, stones, bamboo |
| オーケストラ・ツー | orchestra | 0 | −.06 | .60 | the organ; the only symmetrical picture, because the place is |
| 夜廻りサーカス | circus | .32 | −.02 | .56 | canvas in rays, a carousel |
| 霧嶺 | mountain | .10, s .30 | −.07 | .30 | rails in an S, fog |
| エラー | error | −.52 | −.05 | .40 | frames shifted against each other, masks |
| パラレルワールド | parallel | −.22 | −.10 | .42 | frames turn by .085 rad each |
| ウルトラリアル | ultrareal | −.16 | 0 | .56 | hotel doors, a lift at the end |

18 steps, at most one per frame; the veil shows as many steps as loading has really done. A figure stands only in the picture of the title and in that of the place where one was last caught, 4 % off the centre, narrower than a post.
**Rule for the new corridors and structures:** they change places, not pictures. When a place gets a landmark (tower, bell gate, water wheel), its `far` painter gets that one shape instead of the present landmark, within the 18 steps. No picture may be built on bend 0 except オーケストラ・ツー.

### 4.8 Motion

| verb | what | time |
|---|---|---|
| 滲む | words and pages come: opacity, 4 px up | 220 ms `--ease` |
| 消える | they go: opacity | 140 ms |
| 引く | a rule or a bar is drawn: `scaleX/Y` from the brush's side | 260 ms |
| 捺す | a seal: opacity 0→1 and scale 1.06→1 in 90 ms `--ease-in`, then 110 ms rest | 200 ms |
| 燃える | incense, held card, stamina: linear with the thing itself | – |
| 繰る | tab or page: 12 px sideways and opacity | 180 ms |
| 答える | a press: brightness of the ground | 90 ms |

Only `transform` and `opacity`. Nothing loops except the lamps of the title (3.4–5.2 s), the eye while it searches (1.7 s) and the drop on the bundle. At most one thing moves in the interface at a time, except in the first second of a result: name 0, page 80, ledger 200, rank pressed at 460, buttons 560; done at 700 ms, any press ends it.
Reduced motion: everything in .01 ms, pictures whole at once, no drift; the eye, incense and stamina keep telling their value.
In the night nothing uses `filter`, `backdrop-filter`, `box-shadow` animation or a layout property.

---

## 5. Screens

### 5.0 Common ground

**Formats.** wide = 1280×720 (default), portrait = 390×844 (width/height < 3/4), low = 844×390 (height < 480 px). Numbers below are in `u` (= px at these three sizes) unless marked px. `L R T B` are the safe insets: phone portrait T 47 B 34, landscape L 47 R 47 B 21. Everything in one viewport at 100 % text; at 125 and 150 % only parts with `data-scroll` scroll.

**Skeleton.** `div[data-ui].screen[.screen-over|.screen-book|.screen-dim|.screen-clear] > main|div.view.<name>`. Names: `cover choice veil pause book reader pacts result fault`. The first thing in focus carries `data-first`.

**Focus.** Order = DOM order, printed per screen (`*` = first focus). Arrow keys and stick go to the nearest neighbour in that direction, so in columns that run right to left ← is "next". Ring: 2u `--gilt-hi`, 3u off, shown after a key or a pad press (`data-nav`), never after a finger. After opening, a press must be let go before it can confirm (release latch). What lies behind is `inert`. In the night nothing can be focused (`tabIndex -1`).

**Press.** Pointer, Enter/Space, ○/A do the same. 戻る = Esc, ×/B, the arrow. L1/R1 or PageUp/PageDown turn tabs or the difficulty. Right stick or wheel scrolls the leaf; in the reader sideways.

**States of every control**: rest; hover (`--iri-lift` or ground `#141f37`); focus (ring); down (90 ms, leaf +.32 white at 16 %, others gold-hi words); chosen (raised indigo, gold head rule); waiting (gold line fills); switched off (`--washi-3`, no line; never used for places). Contrast and size: ≥ 4.5:1, ≥ 12 px, targets ≥ 44 px.

### 5.1 Title — `.view.cover`

A painted corridor fills the screen; everything to press stands on the right third (portrait: at the foot).

| | wide | portrait | low |
|---|---|---|---|
| 幽境 (brush) | right 64 top 64, 150 wide | right 20 top T+28, min(92, 13cqh) | right 26 top 20, 96 |
| tagline, vertical, left of it | 17, .24em | 13, .1em, 3 px under-stroke | 13 |
| seal 幽境之印 | 54, under the tagline (right 48 top 330) | none | 36 (right 32 top 216) |
| slips | right 288 top 76, 80×380 each, gap 14, 26 | sides 20, bottom B+66, height min(262, 40cqh), gap 12, 22 | right 168 top 20, 64×306, gap 8, 21 |
| foot | right 64 bottom 44; lanterns 18×27 | centred, B+16; 14×21 | right 26, B+16 |
| picture (vx, vy, near) | .36 .52 1.24 | .47 .425 .74 | .35 .54 1.24 |
| shade | from the right: `#0c1424` .96 at 80 % → .75 at 70 % → 0 at 57 % | from the foot .96 → 0 at 50 %, from the top .75 → 0 at 34 % | as wide |

Copy: 幽境 · 忘れられた場所の、さらに奥へ。 · **はじめる** (small: 祭殿回廊・ノーマル; a returning visitor: last place and difficulty) · 場所と難しさを選ぶ · 記録帳 (small, once there is something: 踏破 2　手記 5) · ヘッドホン推奨.
Leaf: はじめる only. The nine lanterns appear with the first cleared place, lit = cleared.
States: newcomer (no foot lanterns, no counts), returning, night cleared in all nine places (all lanterns lit; nothing else changes).
Focus: はじめる* → 場所と難しさを選ぶ → 記録帳. 戻る does nothing.
Nothing lies behind the name in portrait: no panel, no rules. The columns of slips stand on `.84` ground.

### 5.2 Choice of place — `.view.choice`

Nine vertical slips read from right to left; the whole screen shows the chosen place.

| | wide | portrait | low |
|---|---|---|---|
| padding | 28 / 40 / 36 / 40 | T+8 / 16 / B+16 | 12 / R / B+8 / L |
| columns | 1fr + 648, gap 48 | one | 1fr + min(452, 56cqw) |
| head | back arrow 44, title 28, 記録帳 | same, 24 | same, 16 |
| place words | bottom left, ≤ 500: subtitle 17, name 40, text 17, hint, record | between picture and slips: name 24, text 14, no hint | left, name 28 |
| slips | 72 × ≤ 390; kanji 32, name 21 vertical, seal 30 at the foot | five and four per row, 20 % each, 236–352 high; kanji 25, name 16, seal 20 | 9 in one row, kanji 25, name 15 |
| difficulty | 48 high, 4 segments, line of help under it | same | same |
| leaf 踏み入れる | 60 high, full column | 56 | 50 |
| picture | .235 .50 1.16 | .5 .175 .40 (at least 20 % free above) | .21 .44 1.05 |

Order: 殿 祭殿回廊 · 縁 外縁 · 淵 深淵 · 幕 夜廻りサーカス · 楽 オーケストラ・ツー · 霧 霧嶺 · 隙 パラレルワールド · 宿 ウルトラリアル · 面 エラー. None is locked.
Copy: 場所と難しさを選ぶ · 記録帳 · subtitle, name, description, challenge from `STAGES` · 最高 A · 最短 12:21 · 踏破 3 · ギャラリー / ノーマル / ハード / 悪夢 with one line each: 影のいない回廊を、ゆっくり歩く。 / 灯りと足音に気を配り、勾玉を祭壇へ。 / 影の目と耳が鋭くなる。 / 鳥居の印は、灯りを消した時だけ。息も続かない。 · **踏み入れる**.
States of a slip: rest `#0c1424` .60; hover .80 raised; chosen = raised indigo, gold head rule, kanji gold; cleared = seal (4.6) at the foot, 済 if only the gallery was walked.
Changing the place: words change at once, the picture crosses over in 8 frames.
Focus: 戻る → 記録帳 → slips (* the chosen one) → difficulty → 踏み入れる. Focus on a slip chooses it; a second press on it goes to 踏み入れる; L1/R1 change the difficulty from anywhere, so any night is three presses away.

### 5.3 Veil and the first line — `.view.veil`

The picture of the place is painted while the night is built, step by step with the real progress.

| | wide | portrait | low |
|---|---|---|---|
| tale, vertical | right 150 top 56, 416 high, 23/1.6 | right 26 top T+72, min(262, 32cqh), 16 | right R+26 top 20, `100cqh − 92 − B` high, 15/1.55, letters grow to 1.12 at most: ≤ 8 columns, 251 wide |
| place name | left 64 top 44, 20 | left 24 top T+24 | left 26 top 18 |
| nine lanterns | left 64 bottom `92 + 14·(--tx − 1)`, 22×33 | centred, B+300 | left L+26, bottom B + `52 + 12·(--tx − 1)`, gap 4 |
| word for the work | left 64 bottom 52 | centred, B+262 | left L+26, B+20 |
| first night: ease | right 300 bottom 44, 430 wide, mark 64 | sides 20, B+70, mark 54 | right R+262, bottom B+16, 250 wide, segments 140, mark 48; labels take two lines |
| 戻る | right 64 bottom 44 | centred, B+16 | right R+30, B+16 |
| ready line | bottom 24cqh, clamp(20 px, 3.2cqh, 34 px) | same | same |

Copy: the prologue of the place, line by line (`data-told` at 0, .28, .56, .84 of the progress) · 回廊を組んでいます · 襖を立てています · 闇を満たしています · 灯りをともしています · 戻る · first night only: かすかに見える明るさに, 文字の大きさ 100 125 150, 閃光を弱める 切 入 · ready: 動けば、始まる / クリックで、踏み入れる / 触れると動き出す.
The brightness mark is a torii that must be barely visible: `opacity = clamp(.03, .16 + (value − 1)·.42, 1)`; nothing but the mark changes while the slider moves.
Measured for all nine prologues at 100, 125 and 150 % in the three layouts, on low screens also with a notch on both sides (`merge/bench/veil.cjs`): nothing comes nearer to the tale than 6 px beside it or 4 px under it.
States: working, ready (lifts in .7 s: opacity, the picture 1.02 → 1), cancelled, slow (> 12 s: the word alone keeps breathing, nothing is invented).
Focus: 明るさ → 文字の大きさ → 閃光を弱める → 戻る; without the ease part 戻る*. No leaf: there is nothing to press.

### 5.4 The night — `.hud`, `.touch`

What is shown and when: `design/spec.md` §4.1. Positions as built (`kit/app/hud.css`, 18:43); in the column "low" the values in brackets are for W < 740:

| part | wide | portrait (px) | low (px) |
|---|---|---|---|
| 方位の帯 | top 12, 360×52, centred | T+12, min(264, W−124)×44 | 10, 260×44 (220) |
| 勾玉の緒 | left 24 top 22; pitch 26, bead 34, groups 10 apart | left 20 top T+66; 22, 28, 8 | left max(L,12)+8 top 14; 22, 28 (17, 24) |
| goal | left 12 top 74, ≤ 330 | left 8 top T+106, ≤ W−100 (W < 360: W−122) | left max(L,12)−2 top 56, ≤ W/2−176 (W < 740: W/2−122) |
| place | right 20 top 20, vertical 24 | right 10 top T+66 (W < 360: T+102), 18 | right max(R,12)+60 top 4, horizontal 18 (15) |
| 告げ | top 18 %, 22 | top T+100, ≤ 15.5em, 19 | top 60, sides 176, 19 (left 120, right 192, 17) |
| 目 | centre +38, 44×18 | centre +38, never lower than B+350 | centre +38 |
| prompt | centre +64 | centre +64, never lower than B+324 | centre +64, ≤ W−400 (W−420, 20 to the left) |
| 手元 | bottom 72 | top T+176 (H < 720: T+164) | bottom B+14, ≤ W−400 (W−340) |
| stamina | 160×2 above 手元 | in the ring of the stick | same |
| dock | right 24 bottom 24, seals 48, gap 9 | – | – |
| note card | right 24 top 190, 330 high, vertical | right 14 top T+128, 326 high; H < 720: top T+104, 262 wide, horizontal | left max(L,12)+8 top 62, 262 wide, horizontal; title 17 at most, the author by the seal alone (the name stays in the page for a screen reader) |
| carried map | left 24 bottom 24, 300 square | centred, top T+112, clamp(200, min(300, W−24, H−438−T), …) | centred, top 52, min(256, H−60) |
| intro, 4 s | top 30 %, name 40, subtitle | top 30 %, name min(32, 8cqw), two lines from the eighth sign on, subtitle; H < 720: standing on the keys (bottom B+276), the name alone | top 60, name 24 (to 27.6 at 150 %), alone; W < 740: 21, .06em. A 告げ takes its place |
| 囚 | whole screen; touch keys and carried map are not drawn while it stands | same | same |

**方位の帯** one hairline of gold, letters of the districts in Mincho 600 18, marks above the line pointing down (torii, bundle, stairs, 乗り場, toll), pointer 8 above the letters; ends fade within 24. In the last 45 s before the bell the line burns down in ember from both ends; in the warning it is vermilion.
**勾玉の緒** a hemp cord, slightly sagging; not yet found = outline, cream at .62, 1.15 wide, on the dark under-stroke; found = the picture, hanging at −3…+3°; offered = the picture with a gold line of 2 under it. Red and gold groups appear once one owns one, near the altar, with the map or with すべて.
**目** two lid strokes and a dot; opening = how nearly one is seen; gold while nearly seen, dot vermilion when seen; half shut and sweeping while they search; not there in a chase.
**告げ** rank 0–2 cream on a stain; rank 3 larger, with one vermilion brush slash of 230×… under it; goal and place step back while it stands (portrait, narrow low).
**dock** plate, kanji or picture, count at the lower right, key legend under it; the word above it (閃光 時止め 鏡 鈴 御札) until it was used three times. Recharging: the sign moves small into the corner, seconds stand in the middle, the well fills from below in 48 steps. Running: frost. Struck out by a pact: vermilion diagonal, sign at 40 %. None left: picture at 40 %.
**prompt** key legend + verb of ≤ 4 signs; while it is held a gold line runs under the verb; second line 12: what it is or what follows (取れば、最後の夜が始まる).
**note card** washi at night, cover band of 20 in the author's colour with a gold hairline, title 19, author 12, clue in `--on-paper-shu-night`, the author's seal at the lower left; 6 s.
**囚** ground `--night`; 人 is pressed at 0 ms, the enclosure at 180 / 250 / 320 ms in vermilion, 250 wide (200, 150); 囚われた 28 .34em; what was lost; the lesson in ember. 3.2 s, any press after .8 s.
**touch keys** exact circles on the places of §3.6; line 1.4 gold, flat ground `#0a101d` .55, sign .56, inline word .37 for the two that need one; 使う wears the leaf only while there is something to use; lamp on = `--gilt-hi` line and gold veil; crouched = frost line; stick = ring .5 px line, knob 26, the arc between ±60° above 76 pt lights up in gold when running is reached; ≡ at the upper right.
Focus: none. Live regions: `role=status` for 告げ 0–2, 手元, note card; `role=alert` for rank 3 and 囚.

### 5.5 Pause — `.view.pause`, the book of the night

A page of 紺紙 with a double gold rule above and a hairline below; tabs stand like the leaves of a book at its right edge.

| | wide | portrait | low |
|---|---|---|---|
| page | inset 34, sides max(64, 50 %−640) | whole screen | whole screen |
| tabs | right edge inside, 72 × ≤ 142, vertical 21 | bottom row 56 | right column 64 |
| 絵図 | map ≤ 500, beside it 今 / key / actions; key three columns | map min(310, 36cqh), its row never shrinks; the rest scrolls under the actions, which stay at the foot; the last 18 px above them fade | map min(326, 44cqw, 100cqh−66), no key; 今 scrolls, its last 18 px fade |
| 心得 | eight vertical columns: sign 34, h3 19, text 15/1.7; controls under them in six columns | list, sign 28 | 2 × 4 |
| 手記 | upright slips 76 wide, sheet beside | slips 34 % high, sheet under them | slips 58 |
| 設定 | two columns, gap 44 | one, scrolls | one, scrolls |

**Head** 祭殿回廊 · ノーマル (・再訪) · × (探索に戻る).
**絵図** the whole map (5.10); 今: goal and detail; 時間 · 夜 (宵 / 夜半 / 丑三つ時) · 囚われ · 振り切り · 鐘 · 手記; pacts with 授/代 lines, もう果たされた when spent; omens. Actions: **探索に戻る** (leaf) · 最初からやり直す → もう一度押すと、新しい配置で最初から (in a replay もう一度押すと、同じ夜を最初から) · タイトルへ戻る → もう一度押すと、タイトルへ戻る. Without a map: 絵図はまだ白い.
**心得** eight lines (`design/spec.md` §2.16); a lesson that was lived has a gold line at its head. Under them 操作 with 手元: キーとマウス / コントローラー / 指 (only devices seen so far) and the table of what each does. The four lines for the finger: 左の親指 歩く。輪の外まで押すと走る · 右の余白 見回す。中ほどを軽く触れると使う · 道具 押したまま滑らせて選ぶ · 方位の帯 触れると絵図.
**手記** three upright slips, one per note of the place, each with the picture of its scroll (found) or the line icon at .6 and まだ見つからない; the chosen one lies open beside them; a second press opens the reader. Empty: 手記は、夜のどこかに落ちている。
**設定**, all labels and values:
- 画面: 文字の大きさ 100 125 150 · 画面表示 おまかせ すべて · 明るさ .7–1.8 · 視野角 55–95° · 描画品質 低 標準 高画質 最高画質 · フィルムグレイン · 閃光を弱める · 動きを減らす · 歩行時の揺れ (切 / 入)
- 音: 全体 · 環境音 · 効果音 (0–100 %)
- 操作: マウスの速さ · スティックの速さ · 指の速さ · 上下を反転 · 走る 押している間 / 切り替え · 屈む 切り替え / 押している間 · スタミナ (悪夢では常に入) · 振動 · ボタン表記 自動 / ○ × / A B / 位置 · 左右を入れ替える · ボタンの大きさ 80–130 % · 走り方 輪の外へ押す / ボタン
- 割り当て: 枠を選び、使いたいものを押す。 — table action × (キーとマウス, コントローラー), two slots, 押す… while waiting, ＋ when empty · 決定と戻るを入れ替える · 割り当てを初めに戻す
- 手ほどき: 切 入 · 手ほどきを初めから · 設定を初めに戻す

Switches are two segments, never a sliding pill; sliders a gold line with a bead of 18 as handle, value at the right in tabular figures.
Focus: × → tabs → leaf. On 絵図: 探索に戻る*. Only 絵図 has a leaf button.
State: while the browser still holds the pointer back (`resumeWait`), the leaf reads カーソルを固定しています… and cannot be pressed; it lies under a veil of `--konshi-1` .20, no other change.

### 5.6 Reader — `.view.reader`

The sheet between its two rollers, over the page it came from (`#060a13` .90).
Size min(100cqw − 2·pad, 780) × min(500, 100cqh − 130); rollers 26; text 20/2.05 vertical, margins 38 and 44 (portrait 17, margins 26 and 14, sheet 600 high; low 15, margins 20 and 28); title 28 .14em, author 15 `--on-paper-2`, body, the author's seal 54 / 42 / 38 at the end of the last line; clue under it in vermilion words.
Rollers, knobs and head line in the author's colour; between the lines thin red rules. At 100 % all 27 notes lie on their sheet without scrolling, on the three reference sizes (measured, `merge/bench/notes.cjs`); in larger letters sideways by drag, wheel, right stick, ← →. The smaller sheet inside the pause scrolls in portrait at 100 % too (17 of 27 notes, by at most 94); a second press on the slip opens the large one.
Opening: the left roller travels 24 to the left while the sheet seeps in (260 ms). Copy: 巻き戻す*. 戻る does the same.

### 5.7 Pact — `.view.pacts`

Two cards of washi over the standing picture (`#060a13` .80), world and clock stand still.

| | wide | portrait | low |
|---|---|---|---|
| card | 320×430, gap 34, vertical | 344 × ≥ 150, one over the other, both equally high, gap 18 | min(330, 44cqw) × ≥ 168 |
| text | 20/1.75, name 2.4em | 16, name 2em | 15 |
| 授 / 代 | chips 1.7em with a cream sign `#f3e8ce`: 授 on gold-brown `#7a5a1e`, 代 on `--shu-ink`; the sentence of 代 in `--on-paper-shu` | same | same |
| large kanji | 閂 形 閃 札 at the foot on the left (16, 14), 84, `--on-paper` .16, at 100 % only: `opacity: calc(.16 − .64·(var(--tb) − 1))` | none | none |
| 契 | 70, under the name (right 18, bottom 24), `.22` before, pressed at 1 when bound | 46, beside the name (right 14, top 12) | 40, beside the name (right 12, top 8) |
| decline | 674×56 under the cards, gold rules above and below | full width 52 | min(440, 70cqw) 48 |

The seal stands where a name is sealed on a contract: at the name. **Nothing lies under the sentences**, neither the seal nor the pale kanji, and no sentence leaves its card, at any size of the letters: on the upright card the seal is narrower than the column of the name (70 at 18 from the right, the first sentence begins at 96), the kanji narrower than what is left beside the last column. Lines have no limit of their own (`max-inline-size` pushes 最後の夜には効かない out of the card at 125 %). Measured for four cards × three layouts × 100, 125, 150 % (`merge/bench/pact.cjs`).
Copy: 祭壇が問う · 何を得て、何を差し出す · card texts of §2.13 · 契らずに祈る — 線香を立て直す · 長押しで契る（もう一度押しても結べる） → もう一度押すと結ぶ.
States: rest (under a veil of ink .14), in focus (no veil, 6 up, a gold line of 2, 4 off), held (a vermilion bar of 8 runs along the foot in .45 s), primed (a solid vermilion line of 2 round the card, 5 off; the sentence below strong), bound (契 pressed, 420 ms, then away). A synthetic click asks once and binds with the second.
Focus: right card* → left card → decline (the right one is the first in reading order and in the DOM). 戻る only moves to decline.

### 5.8 Result — `.view.result`

A page of the pilgrim's book, stamped, and beside it the ledger of the night. Picture of the place with a pale morning behind it.

| | wide | portrait | low |
|---|---|---|---|
| page | 340 × full height − 104 | 230 × clamp(150, …, 262) | 170 |
| name on it, vertical, n = number of its signs (`--n`; オーケストラ・ツー has 9) | min(84, 86 % of the page height ÷ n) | min(46, …) | min(40, …) |
| rank seal | 112, lower left, −1.5° | 66 | 56 |
| ledger | ≤ 700, gap 56, score 52, rows 17 | full width, score 44, rows 14 | 1fr, rows 13 |
| actions | leaf over the full width of the ledger, under it 1.5fr 同じ夜をもう一度, 1fr ほかの場所へ, 1fr タイトルへ | leaf full width, 同じ夜 full, two halves | column 190 |
| padding | 52 / 48 | T+20 / 20 / B+16 | 16 / R / B / L |

**On the page**: 踏破　ノーマル (vertical, small) · the name in **Mincho type** with a stroke of .02em, ink `#1a1510`, over the seal 幽境之印 (1.7× the width of a sign, opacity .78) · the rank seal (4.6) with its letter.
**Ledger**: 8,420 点 · 初めての踏破 / これまでで最も高い / これまでで最も速い · table of score lines (label, detail, points; losses in cream with −) · 掛け 難しさ・兆し ×1.32 · facts · one sentence what a next night could be · 再訪・記録には残らない when replayed. Gallery: 歩き終えた, no table.
Actions: **次の夜へ*** · 同じ夜をもう一度 (small 再訪・記録には残らない) · ほかの場所へ · タイトルへ. 戻る = タイトルへ.
Sequence: 4.8; it can be cut short by any press, focus is on 次の夜へ from the start.

### 5.9 Records — `.view.book`

| | wide | portrait | low |
|---|---|---|---|
| leaves | 3 × 3, 640 wide, gap 12, washi | 3 × 3, ≥ 210 high in all, gap 9 | 3 × 3, 1.15fr |
| on a leaf | name 20, rank seal 54, three strokes for the notes | 14, 34; a long name breaks between its words (4.3) | 14, 34, same |
| detail | right column, rows 46 | under the leaves, scrolls | right, 1fr |

Copy: 記録帳 · 踏破 3 / 9　手記 11 / 27 · per place: ギャラリー ノーマル ハード 悪夢 with rank sign and letter, 12:21, 8,420, or — (for the ear 記録なし) · 手記 of the place (found: picture + title, press opens the reader; else まだ見つからない).
A leaf not yet cleared lies under a veil of `#0c1424` .40, no lock, no question mark.
Focus: 戻る → leaves (* the last place) → notes. No leaf button.

### 5.10 The map — `MapSheet`

One picture for the carried map and the book; the recipe is `ink-raster.ts`, the colours are the `--map-*` names at the head of `map.css`, each taken from a token.
Ground 紺紙 inside a 界線: a gold line of 1.2 and a hair 3.3 inside it. A walked room is a wash of pooled gold .34, a walked corridor .19, what was only seen .075; the red districts the same in `#cd5c4c` (.46 / .30 / .13) under a fine hatch, so they differ in grey as well. Walls: gold, .20 of a cell; only seen .13 at .62. Doors: a cream stroke of .11 in the gap of the wall. **まだ見ぬ口**: solid lozenges in `--gilt-hi` with the ground's colour round them, no halo; neighbours on a small sheet are merged. A lit 辻行灯 is its kana on a disc with a gold line, its flames below, one stroke towards the next bead; a dark one only its kana in `--washi-2`. Things seen: icons in cream, beads in their outline and colour, 手記の一字 a hollow bead at the kana, the altar 1.15× in `--gilt-hi`, the lost bundle in cream, the place of the toll a dashed vermilion circle with a wash of .16. One's own place `here`, white, 1.1×. Structures: plates (4.6). Never an enemy.
Key, only what is on the sheet: まだ見ぬ口 · 祭壇 · 勾玉 · 落とした勾玉 · 手記の一字 · 鐘の場所 · 階段 · 乗り場 · 道具 · 鏡 · 手記. 階段 belongs in it: the new corridors climb and fall, and a stair is where one storey of the sheet ends. Head: name of the place, 42 / 87 室. Floors 一層 二層 三層 appear when a second one is known.
Carried: 300 square, 37 cells across, one's own place at 60 % of the height, the way one looks is up, 北 travels round the edge; opens like a folded sheet in 200 ms. In the book: north up, the whole storey.
Cost: ink is painted in strips of 12 rows, one a frame; standing still nothing is written; marks are asked for every 240 ms.

### 5.11 Fault — `.view.fault`
Black indigo, one sentence of ≤ 26em, 20, `text-wrap: balance` (3D表示を開始できませんでした。 and what to try), **ステージ選択へ戻る***.

### 5.12 Words over the page
`.page-word`: クリックしてカーソルを固定 and other lines of the shell: Mincho 600, on a stain, bottom 24 %, no frame.

---

## 6. Construction

### 6.1 Component tree (as built; keep it)

```
div.stage[data-device kbm|pad|touch][data-phase][data-grab] style --ts            shrine.tsx (shell)
├ Front (title | select)            .screen > main.view.cover | .choice           front.tsx
│  └ Archive                        .screen.screen-over > .view.book → Reader     archive.tsx
├ canvas[data-run]  (veil … pause)  the night
├ HudContext {store,bus,bindings,family}
│  ├ Hud  div.hud[data-device]                                                    hud.tsx
│  │   BeadRow .tray · BearingStrip .strip · GoalLine .goal · PlaceName .place · GazeEye .eye · Prompt .prompt
│  │   Stamina .stamina · AbilityDock .dock (not on touch) · NoteCard .note-card · Hand .hand · Tell .tell · Intro .intro · CaughtOverlay .caught
│  ├ MapSheet view=carried                                                        map-sheet.tsx
│  └ TouchLayer .touch                                                            touch-layer.tsx
├ Veil     .screen.screen-clear > .view.veil, p.ready-line                        veil.tsx
├ PauseBook .screen.screen-book > .view.pause → MapSheet view=whole, Scroll, SettingsPanel > BindingsPanel, Reader   pause-book.tsx …
├ PactCards .screen.screen-dim > .view.pacts                                      pact-cards.tsx
├ Result | Fault                                                                  result.tsx
└ p.page-word
```
Shared parts: `glyph.tsx` (`Icon`, `Relic`, `KeyCap`, `GlyphMark`, `Captive`, `Slash`), `place-backdrop.tsx` (`PlaceBackdrop`, `Sign`, `Print`, `BrushName`, `Lanterns`, `CREST`, `RANK_WORD`, `layPapers`). Both keep their exports and their tables of paths (4.5).

New in the world:
```
scene
├ Mesh magatama-<id> · mirror-pickup · item-pickup · note-pickup      one per item, relics.hang()
├ Mesh item-bundle                                                    0 or 1
├ Mesh item-bell ×≤3, item-ward ×≤4, ward-ring ×≤4, bell-ring ×1
└ Group relic-hand > Mesh                                             the take
goalMeshes (places unit): three InstancedMesh with relics.offered()
```

### 6.2 New files and what they export

```ts
// app/relics/relics.ts — the only module the world talks to (as built, 18:02)
export type Pickup={position:Position;floor:number;collected:boolean;/** lies on the cloth, somebody else puts it there */dropped?:boolean};
export type RelicEye={camera:THREE.PerspectiveCamera;sees:(x:number,z:number,floor:number)=>boolean;
  /** search.eyes 0–1 */eyes:number;/** candela of the beam now, 0 = off */torch:number;lessMotion:boolean;/** rows of pixels really drawn */height:number};
export type Taken={relic:RelicName;kind:RelicKind;/** world */from:THREE.Vector3;/** height of its picture when touched */size:number;/** its place in its row, from 0 */index:number;turned:THREE.Quaternion};
export type Relics={
  readonly shared:RelicShared;readonly phone:boolean;
  /** Settles when the paint sheet is there or has failed. Until then a flat stand-in of 1×1 px (.62,.55,.45) is bound. */
  readonly arrived:Promise<unknown>;
  /** One hanging thing = one mesh, a child of the scene. Reads `at` in every step, so a dropped bead moves by itself. */
  hang(scene:THREE.Scene,name:string,relic:RelicName,kind:RelicKind,at:Pickup):THREE.Mesh;
  /** The same thing without its line: thrown, laid, on the cloth. Its owner moves it, `step` chooses its detail. */
  loose(relic:RelicName,material?:THREE.Material,tie?:'loop'|'none'):THREE.Mesh;
  /** A material of its own for a thing that burns, calls or is held. */
  material(own?:{burn?:number;call?:number;held?:number;rest?:readonly [number,number,number,number];gain?:number}):THREE.MeshStandardMaterial;
  /** For `createGoalMeshes`: `GoalOptions.bead`. */
  offered(color:'blue'|'red'|'gold'):{geometry:THREE.BufferGeometry;material:THREE.MeshStandardMaterial};
  /** Makes what this night shows, a small piece per step; `yield*` it behind the veil. */
  prepare(names:readonly RelicName[]):Generator<string|undefined,void>;
  step(seconds:number,eye:RelicEye):void;
  /** One frame with every shape of this night before the camera, so that no first sight has to load one. */
  rehearse(scene:THREE.Scene,camera:THREE.Camera,draw:()=>void):void;
  /** What was picked up since the last step, nearest first. Array and entries are reused. */
  readonly taken:readonly Taken[];
  /** Materials and the sheet of this night; the shapes stay for the next one. */
  dispose():void;
};
/** `offline`: a test brought its own renderer, no picture is fetched. */
export function createRelics(o:{stage:StageId;phone:boolean;offline?:boolean;lit:(m:THREE.MeshStandardMaterial)=>void}):Relics;
export function relicNames(beads:readonly Bead[],items:readonly ItemPickup[],mirrors:readonly MirrorPickup[],notes:readonly NotePickup[]):RelicName[];   // each once, always the three beads
export function* forgeRelics(names:readonly RelicName[],details:readonly Detail[]):Generator<undefined,void>;   // idle time of the title: one net per step

// app/relics/hand.ts — without `slots` a taken thing fades where it hung (.15 s)
export type TakeSlots=(relic:RelicName,index:number,w:number,h:number)=>{x:number;y:number;height:number};
export function takeSlots(o:{touch:boolean;safe:{top:number;right:number;bottom:number;left:number};/** touchLayout(…).slots.kit */kit?:{x:number;y:number};dock?:readonly('burst'|'stop'|'item'|'mirror')[]}):TakeSlots;   // table 3.1
export type HandView={camera:THREE.PerspectiveCamera;w:number;h:number;slots?:TakeSlots;danger:boolean;lessMotion:boolean;torch:number};   // one object of the view, filled anew in each frame
export function createHand(scene:THREE.Scene,relics:Relics,terrain?:(z:number)=>number):{readonly root:THREE.Object3D;update(seconds:number,o:HandView):void;dispose():void};
```

The four mesh files keep their names and lose everything else: `createMagatamaMeshes(scene,beads,relics,terrain?)`, `createMirrorMeshes(scene,pickups,relics)`, `createNoteMeshes(scene,notes,relics)`, `createItemMeshes(scene,pickups,relics,terrain?)`, each `{update(…), dispose()}`. **Which scroll somebody wrote on is decided once, by `cover(author):0|1|2` in `app/seals.ts`.** `relics/motion.ts` holds the same rule a second time; it becomes `import {cover as noteCover} from '../seals.ts';export {noteCover};`, so scroll, note card, slips and reader can never disagree.

### 6.3 Edits in files of others

`python3 build/relics/edits.py <tree>` makes them all and names any place it cannot find; the text of each stands in `build/notes/relics.md` §1. What they do:

| file (owner) | edit |
|---|---|
| `app/world-view.ts` (view) | `createRelics` + `yield* relics.prepare(relicNames(…))` before `createRite`; the four mesh modules get `relics` instead of `glow`; `createHand` after them; `hand.root` goes to `createPasses`; `relics.arrived` into `pictured`; `relics.rehearse` round the rehearsal of the figures |
| the same, frame | after the camera is final and the torch is carried, before `passes.allot`: `relics.step` (clock of the place) → `beadMeshes.update()` → `itemMeshes.update(seconds,bells,wards)` → `hand.update` (real clock) |
| the same, `stirring` | `lastClock` and the line about the beads go: items cast no shadow, so no lamp has to be drawn again for them |
| `app/view/passes.ts` | `hand` joins the `hidden` list: no mirror and no water shows what is held before the eye |
| `app/view/places.ts` | `createRite({relics,…})` passes `bead:relics.offered` to `createGoalMeshes` |
| `app/world-contract.ts` (lead) | `ViewNow` gets `slots?:TakeSlots` |
| `app/night.ts` (shell) | `view.slots=takeSlots({touch,safe,kit:touchLayout(…).slots.kit,dock})`, anew only on resize, on a change of device or side, and when a seal appears |
| `app/layout.tsx` (shell) | in `<head>`: preload both fonts (`crossOrigin="anonymous"`) and `/ui/relics.webp` (`as="image"`), all through `assetPath()` |

`glow` stays, the lamps' halos use it. The public files `relics/*` and `ui/relics.webp` go in before the interface asks for them: without the second one every found bead on the cord is invisible.

### 6.4 Store and per-frame channel (as built; nothing is added for the look)

- `store` (`HudState`, `hud-store.ts`): sampled every 100 ms, compared part by part; a component renders only when its own part changed. Parts the look reads: `phase device stage mode textScale full beads goal place focus seals light crouching running threat night marks rite stamina pacts notice hand caught note intro view`.
- `bus` (`MotionFrame`, `hud-motion.ts`): one reused object, `bus.emit()` once per frame: `yaw torii bundle stairs station toll notice search stamina burst stop stopLeft mirrorLeft focus incense x z floor blots blotCount`. A component writes only through `slot(el,'transform'|'opacity'|'text')`, which drops equal strings. Angles step .5°, levels 1/48, the eye 24 steps.
- A `useState` that changes more than twice a second is a mistake. Nothing measures the page in play (`getBoundingClientRect` only in `resize`).

### 6.5 Style sheets

| file | layer | may hold | limit |
|---|---|---|---|
| `app/hud.css` | tokens, reset, parts, hud, state | the token block of 4.2 on `:root`, unit and type of `.hud`, shared parts, `.hud` | 30 KB |
| `app/map.css` | none | map | 7 KB |
| `app/touch.css` | touch | keys, stick | 10 KB |
| `app/screens.css` | none (must win over the base layer of the page) | unit and type of `.view`, screens | 58 KB |

Order in `layout.tsx`: globals, hud, map, touch, screens. **One token block**: that of `hud.css`. `screens.css` repeats it at its head because its bench runs without `hud.css`; that is allowed as long as test 13 finds every name that occurs in both with the same value. When both units are finished, the copy in `screens.css` is deleted (`hud.css` is always loaded before it). `lab/final/ui/tokens.css` is the reference for the values.
Depth of nesting ≤ 4, no `:has()` that decides about reachability, only about looks.

### 6.6 Pictures, fonts, memory

| | bytes |
|---|---|
| `relics/atlas-1024.webp` (desktop) | 92,144 |
| `relics/atlas-512.webp` (phone) | 35,202 |
| `ui/relics.webp` | 40,682 |
| **own image files, all** | **168,028 of 300,000** |

Everything else is drawn: frontispieces, seals, papers, leaf, stain, frames, icons, the brush 幽境.
Texture memory of the sheet with mipmaps: 5.3 MB / 1.3 MB. One picture per idle step is made into an object URL; never awaited.
Fonts: `yukyo-mincho-v67` 202,056 B, `yukyo-ui-v67` 243,644 B (in `lead/public/fonts` since 18:21), features `vert vrt2 vkrn vpal`; v60–v66 leave `public/fonts`. Checked against the files: no sign of the copy in `lead/app` and of this list is missing, 、。ー「」（）… and all small kana have their vertical form (`merge/bench/fonts.cjs <fonts> <app>`). Glyphs that must be in Mincho besides those of all copy: 極優良可還済契囚人授代 · 殿縁淵幕楽霧隙宿面 · 鐘水廻舟昇台塔橋蔵楼堂 · 押登渡鳴 · 閂形閃札止灯屈立背走使 · 幽境之印 · 日和 and the two signs of every author · 倒傾働写割墨尽差換放滲炎絵膝裂西辻鈍力 (`SIGNS` in `scripts/build-game-fonts.py`). Notes and prologues are in the Mincho file only: nobody sets them in the UI face. Whoever adds a sentence builds again and raises `VERSION`.

### 6.7 Budgets of a running night

| | limit | now |
|---|---|---|
| draws of all items in view (4) | 4 | up to 20 |
| programs for items | 3 | 6 |
| `relics.step` + `hand.update` | .12 ms | – |
| interface script per frame | .15 ms | .1 |
| nodes in `.hud *` + `.touch *` | 140, with the carried map 150 | ≤ 145 measured with map |
| writes to the page, standing still | 0 in 5 s | 0 |
| `will-change` | 8 | ≤ 8 |
| a night's creation | not slower than today: far geometries come from the title's idle time, near ones between `yield`s, ≤ 60 ms each | |

---
