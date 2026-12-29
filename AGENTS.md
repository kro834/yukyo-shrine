# AGENTS.md：このリポジトリを直す人とAIのための手引き

幽境 / YUKYO は、一人称視点のブラウザホラーゲームです。夜ごとに組み替わる回廊で勾玉を探し、祭壇へ捧げて封門から出ます。
TypeScript、three.js 0.185.1、React 19、vinext（Vite 8）で書かれ、サーバーはありません。建物も影も音も、ほとんどをコードから作ります。

- 公開先：https://kro834.github.io/yukyo-shrine/
- 遊び方と決まり：`README.md`　素材の出典：`MATERIALS.md`
- いまの状態と残っている仕事：`docs/HANDOVER.md`（直し始める前に必ず読む）
- 設計のときの約束と数値：`docs/design/`（遊び、回廊、建物、道具と画面。英語。必要な所だけ引く）

## 1. 準備と起動

Node.js 22.13 以上（公開の処理は 24）、pnpm 11.19.0。

```sh
pnpm install --frozen-lockfile
pnpm dev                      # 開発サーバー
pnpm exec tsc --noEmit        # 型検査。約一分
node --experimental-transform-types --no-warnings --test tests/hud-css.test.ts    # テスト一つ
node --experimental-transform-types --test --test-concurrency=2 tests/*.test.ts   # 全部。約十分
pnpm build                    # 静的ビルド。出力は dist/client
```

`--experimental-transform-types` は必ず付けます。世界を丸ごと建てるテストは、一つで数十秒かかります。

## 2. 変更の出し方

1. `main` から新しいブランチを作る。`main` への直接の push は GitHub の規則で止まる。
2. 直した所に関係するテスト（第6節）と型検査を通す。
3. プルリクエストを出す。何を、なぜ、どう確かめたかを日本語で書く。確かめていないことは、確かめていないと書く。
4. **`main` に取り込むと、そのまま公開される。** 取り込む前に、持ち主の許可を得る。

利用者に見える文章と、持ち主への報告は日本語です。コードの注釈は英語で、「何をしているか」ではなく「なぜか」を書きます。

## 3. 壊してはいけない決まり

**遊び**
1. 影（敵）は音を立てない。見えていない影の居場所を、絵、光、音、文字、絵図、振動のどれでも知らせない。例外は手鏡だけ。
2. 影の目は光らない。影は灯りを持たない。最後の夜の憎悪と憤怒にだけ、かすかな熾火がある。
3. DualSense、キーボードとマウス、タッチで、同じことがすべてできる。
4. ギャラリー（影のいない散策）に、影の処理を一切入れない。
5. 捧げた勾玉は、捕まっても失わない。閉じ込められる場所、出られない段差を作らない。

**同じ種なら同じ夜**

6. `Math.random` を使わない。新しい乱数は `seededRandom(seed ^ 定数)` で別の流れを作る。既にある流れの引く回数や順番を変えない。
   変えると、同じ種でも勾玉や家の形が変わる。
7. 規則は平らな図の上で計算する。床の高低差は絵だけのもの。高さが要るときは `layout.land`、`layout.raised`、`layout.ground` を使う。

**軽さ**

8. 新しい本物の光源、影の地図、後処理の段を足さない。見える光源の数が変わると、すべてのシェーダーが作り直されて止まる。
9. 夜が始まったあとにシェーダーを作らせない。新しい材質は `app/warm-up.ts` の準備に入るようにする。
10. 毎フレーム、物を新しく作らない（配列、ベクトル、文字列）。使い回す。
11. 動かない形は `Kit`（`app/build-kit.ts` の `add`、`box`）でまとめ描きに入れる。一つずつ `scene.add` しない。
12. 目安。高画質で一場面の描画 200 回、三角形 40 万。スマートフォンで 90 回、20 万。
13. 実行時の依存、外からの取得、解析、cookie を足さない。保存は `localStorage` だけ。

**見た目と文字**

14. 画面の言葉は、この家の言葉で書く。使わない語は `app/kokoroe.ts` の `BANNED` にあり、テストが見張る（「敵」は「影」、「フラッシュ」は「閃光」など）。
15. 文に新しい漢字を足したら、同梱の字形を作り直す：`scripts/build-game-fonts.py`（元の書体の入手先は `public/fonts/SOURCES.md`）。しないと、その字だけ別の書体になる。
16. スタイルシートには**バイト数**の上限がある。`hud.css` 30,720、`touch.css` 10,240、`map.css` 7,168、`screens.css` 53,248。いまはほぼ一杯なので、足すなら何かを削る。
17. `app/relics/finish.ts`、`app/relics/geometry.ts`、`scripts/relic-paint.ts` を変えたら `node scripts/bake-relics.mjs` で絵を焼き直す。テストが指紋を比べる。
18. `window.__yukyo` と、場面の中の名前 `magatama-<id>`、`horror-<種類>` は、確かめる道具が使う。変えない。

## 4. 地図：何がどこにあるか

世界は一方向に流れます。**図面 → 配置 → 造作 → 規則 → 描画 → 画面** の順です。

| 場所 | 役割 |
| --- | --- |
| `app/page.tsx`, `shrine.tsx`, `shell.ts`, `screen-flow.ts` | 入口と画面の流れ（題名、選択、夜、結果） |
| `app/raise-night.ts`, `night.ts`, `let-go.ts` | 一晩を建てる、回す、片付ける |
| `app/ahead.ts`, `warm-up.ts` | 題名のあいだの先回り、幕のあいだの準備 |
| `app/world-contract.ts` | 世界と画面の間の取り決め。型はここから読む |
| `app/shrine-world.ts` | `createWorld`：世界を組み立てる順番 |
| `app/world-rules.ts` と `app/run-*.ts` | 一歩の規則。体、扉、道具、捕獲、祭壇、最後の夜に分かれる |
| `app/world-search.ts`, `focus.ts`, `goal-rules.ts` | 探す仕組み。行灯、見つけた物、手の届く物、目標 |
| `app/world-view.ts`, `app/view/` | 描画。空、灯り、後処理の並び |

**家**

| 場所 | 役割 |
| --- | --- |
| `app/formations.ts` | 棟の図面（一文字が 4 m の一区画） |
| `app/corridor-plans.ts`, `sector-layout.ts`, `shrine-layout.ts` | 棟を選び、橋で結び、壁と庭と部屋の一覧にする |
| `app/relief.ts`, `ground-render.ts`, `ground-tilt.ts`, `eye-lift.ts` | 高低差と、絵の中での持ち上げ |
| `app/house/` | 造作。`walls` 壁、`cells` 床と天井、`gardens` 庭、`great-courts` 大きな庭、`bridges` 橋、`ends` 見付、`eaves` 軒、`rooms` 部屋、`stair-hall*` 大階段、`big-top*` 大天幕、`movers` 動く戸 |
| `app/structures/` | 建物。`kinds/` に一種類一つ、`place.ts` が置き、`runtime.ts` が動かす |
| `app/rooms/`, `horror-areas.ts`, `outer-memories-*.ts` | 部屋の中の情景。`rooms/dressing.ts`、`islands.ts`、`wares.ts` が壁ぎわと床を飾る |
| `app/room-dress/`, `hotel/room-dressing.ts` | ほかの五つの場所の部屋の飾り |
| `app/hotel/`, `parallel/`, `mountain/`, `opera/`, `circus-*.ts`, `error-stage.ts` | 場所ごとの造作 |
| `app/movers.ts`, `mover-motion.ts` | 白戸と黒戸、月の戸、御簾の動き |

場所の内部名：祭殿回廊 `shrine`、外縁 `outer`、深淵 `abyss`、夜廻りサーカス `circus`、オーケストラ・ツー `orchestra`、霧嶺 `mountain`、パラレルワールド `parallel`、ウルトラリアル（ホテル）`ultrareal`、エラー `error`。

**影**

| 場所 | 役割 |
| --- | --- |
| `app/shrine-gameplay.ts` | 影の目、耳、道の探し方、追跡（`Enemies`） |
| `app/enemy-traits.ts` | 種類ごとの速さ、視界、聴力。最後の二体の数値 |
| `app/enemy-manner.ts`, `enemy-rules.ts`, `notice.ts` | 追い方、近づき方、気づき方 |
| `app/encounter-director.ts`, `attention.ts`, `night-clock.ts` | 出会いの間合い、一度に来る数、鐘 |
| `app/run-finale.ts`, `finale-room.ts`, `altar-ring.ts` | 最後の夜 |
| `app/figures/` | 体の作り。骨、衣、歩き方。`kinds/` に一体一つ |
| `app/enemy-figures.ts`, `enemy-shade.ts` | 体を世界に立たせる、床の陰 |

**道具と勾玉**：`app/relics/`（形と質感）、`magatama.ts`、`item-bag.ts`、`lore.ts`、`mirror-inventory.ts`（数と決まり）、`find-places.ts`（どこに落ちているか）、`placement.ts`（置く順番）、`crossing-lanterns.ts`（辻行灯）、`pacts.ts`（契り）。

**光と材質**：`lamp-field*.ts`（灯りの地図）、`sightlines.ts` と `world-sight.ts`（見えるものだけ描く、灯りの届く所）、`static-field.ts`（まとめ描き）、`stage-look.ts` と `stage-grade.ts`（場所ごとの色と明るさ）、`torch.ts`（懐中の灯り）、`world-materials.ts` と `world-surfaces.ts`（材質と写真）、`material-finish.ts`、`frame-*.ts`（後処理と負荷の調整）。

**画面**：`hud*.ts(x)` と `hud.css`（夜の表示）、`map-*.ts(x)`・`ink-*.ts`・`carried-map.ts`（絵図）、`pause-book.tsx`、`settings-panel.tsx`、`pact-cards.tsx`、`result.tsx`、`archive.tsx`、`screens.css`。

**操作**：`bindings.ts`（割り当て）、`play-hands.ts`、`gamepad-input.ts`、`look-response.ts`、`locomotion.ts`、`touch-*.ts(x)`、`menu-input.ts`、`haptics.ts`。

**音**：`soundscape.ts`（すべて合成）、`structure-sounds.ts`、`world-cues.ts`（いつ何を鳴らすか）。

## 5. よくある直し方

| したいこと | 触る所 | 気をつけること |
| --- | --- | --- |
| 文を直す | 手ほどき `guidance.ts`、心得 `kokoroe.ts`、手記と序文 `lore.ts`、知らせ `notices.ts`、契り `pacts.ts`、地名 `place-names.ts` | 新しい漢字は字形の作り直し |
| 難しさ全体 | `play-mode.ts` | 三つの難しさを必ず比べる |
| 影が多い、少ない | `encounter-director.ts`、`night-clock.ts`、`attention.ts` | `scripts/night-sim.ts` で前と後を測る |
| 影が速い、遅い | `enemy-traits.ts` | 走る速さ（`movement.ts`）を超える影には、必ず止まる間を残す |
| 影の見た目 | `figures/kinds/<種類>.ts` | `KIND=<種類>` を付けて `tests/figure-kinds.test.ts` |
| 道具の数や働き | `item-bag.ts`、`run-tools.ts` | 三つの操作方法すべてで使えるか |
| 部屋の中身 | `rooms/`、`horror-areas.ts` | 扉と勾玉のまわりを空ける |
| 建物を足す | `structures/kinds/` に一つ、`structures/types.ts` の `KindId`、`structures/index.ts` の `KINDS`、`structures/place.ts`（どの夜のどこに建つか） | 出口が二つあるか、落ちて戻れるか |
| 明るさ、色 | `stage-look.ts`、`stage-grade.ts` | 暗い所は深く、濁らせない。`scripts/picture-gate.py` |
| 配置が崩れた画面 | 各 `.css` | `scripts/page-layout.mjs` で大きさごとに測る |
| 公開の処理 | `.github/workflows/pages.yml`、`scripts/prepare-pages.mjs` | 公開先は `/yukyo-shrine` の下 |

## 6. 確かめ方

**規則**はテストで、**絵**は必ず実際の画面で確かめます。絵に関わる変更を、画面を見ずに終えないでください。

| 触った所 | 動かすテスト（`tests/<名前>.test.ts`） |
| --- | --- |
| 夜の表示、画面 | hud-css, hud-rules, hud-loop, screens-css, ui-tokens, ui-render, touch-layout, touch-paint |
| 操作 | bindings, menu-input, touch-router, look-response, play-hands |
| 影 | gameplay, gameplay-manner, gameplay-hearing, gameplay-doors, enemy-manner, notice, patrol, enemy-stands, figure-kinds |
| 最後の夜 | finale, finale-balance, finale-pressure, finale-rite, finale-world, finale-doors |
| 道具と勾玉 | items, relics, magatama-readability, crossing-lanterns, capture |
| 回廊と庭 | corridor-plans, house-sections, house-gardens, house-eaves, house-garden-ground, outer-doors, contact-quality |
| 建物 | structures-system, structures-play, structures-heights と、名前の合う structures-* |
| 灯りと描画 | lamp-field, sightlines, static-field, material-finish, material-realism, shader-numbers |
| 一晩を通して | run-play, run-seams, world-build, night-world, mover-rules |

| 道具 | 使い道 |
| --- | --- |
| `node scripts/playthrough.mjs --base http://localhost:<番号>` | 題名から結果まで、鍵盤、指、コントローラーで自動で遊ぶ |
| `node scripts/page-edges.mjs --base …` | 夜の邪魔を一つずつ起こす：幕のあいだに画面を回す、窓を離れる、コントローラーを抜く、描画が途切れる、続けて遊ぶ |
| `node scripts/page-layout.mjs --base …` | 画面の配置を、窓と文字の大きさごとに測る |
| `node scripts/bench-views.mjs --base … --stage all` | 描画の回数、三角形、時間を測る |
| `node --experimental-transform-types scripts/night-sim.ts shrine normal typical 1 2 3` | 規則だけで夜を過ごし、出会いや時間を数える |
| `python3 scripts/picture-gate.py <フォルダー>` | 写した絵の明るさが約束の範囲にあるか |
| `node --experimental-transform-types scripts/search-walk.ts` | 九つの場所で、行灯、勾玉、手記、祭壇のすべてに歩いて届くかを確かめる |
| `node scripts/build-home-icons.mjs` | ホーム画面の印を作り直す。字形の版を上げたら、この中の書体の名前も直す |

ブラウザを使う道具には Playwright と、動いている開発サーバーが要ります。`pnpm dev` の画面では `window.__yukyo` から `store`、`world`、`flow` を読めます。

## 7. 落とし穴

- three.js は、表だけの材質の影を**裏面**で描く。薄い板は影に隙間ができる。
- 頂点の属性が無いと、値は (0,0,0,1) として読まれる。材質を足したら、属性がそろっているか見る。
- シェーダーは、描く先（画面か中間の絵か）ごとに別物になる。前もって作るときは、本番と同じ描く先を選んでおく。
- 材質に手を入れるときは `composeFinish(material, id, patch)` だけを使う。`onBeforeCompile` を直接書き換えると、前の仕上げが消える。
- 加算の材質には `sparesTag(material)` を付ける。忘れると、光る縁が黒くなる。
- GLSL の `pow()` に負の数を渡さない。`tests/shader-numbers.test.ts` が見張る。
- モジュールの外側に置いた形や材質は、夜の終わりに `dispose()` する。しないと、やり直すたびに記憶が増える。
- `hud.css` と `touch.css` は `@layer` の中、`map.css` と `screens.css` は外にある。外の規則は、弱い書き方でも中の規則に勝つ。画面用の規則は `.screen` の下に限る。
- 動きを減らす設定は `.stage[data-still]` で一度に効く。画面ごとに書かない。
- 世界の組み立ては、少しずつ進む関数（ジェネレーター）でできている。長い処理を足すときは、一切れ 12 ms を超えないように区切る。
- 霧嶺では、`kit.add` がすべての形を山の斜面に合わせて曲げる。高さを二重に足さない。
- 建物が使っている区画（`layout.structures.at(x, z) >= 0`）には、庭や床を描かない。
