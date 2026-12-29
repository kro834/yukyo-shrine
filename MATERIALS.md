# 素材の出典

写真の素材と走査モデルは、すべて [Poly Haven](https://polyhaven.com/) が CC0 1.0 で公開しているものです。ゲームに同梱しているので、遊んでいる間に外部へ取りに行くことはありません。ライセンスは [polyhaven.com/license](https://polyhaven.com/license)、法線の向きなどの決まりは [公式の技術資料](https://docs.polyhaven.com/en/technical-standards/textures) にあります。色の絵は sRGB、法線（OpenGL 形式）と粗さの絵は線形の値です。

## 写真の質感

| 置き場所（`public/materials/`） | 出典と作者 | 一枚の実寸 | 使いどころ |
| --- | --- | --- | --- |
| `wood_planks` | [Wood Planks](https://polyhaven.com/a/wood_planks)、Amal Kumar | 1.5 m | 床板、柱と梁、襖の枠 |
| `clay_plaster` | [Clay Plaster](https://polyhaven.com/a/clay_plaster)、Amal Kumar | 2 m | 土壁、客室の壁、甕 |
| `rock_face_03` | [Rock Face 03](https://polyhaven.com/a/rock_face_03) | 2.7 m | 洞窟、石垣、霧嶺の岩 |
| `rust_coarse_01` | [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01)、Dimitrios Savva、Rico Cilliers | 2.2 m | 錆びた鉄、金属の屋根 |
| `cobblestone_floor_001` | [Cobblestone Floor 001](https://polyhaven.com/a/cobblestone_floor_001)、Rob Tuytel | 2.4 m | 石畳 |
| `concrete_floor_worn_001` | [Concrete Floor Worn 001](https://polyhaven.com/a/concrete_floor_worn_001) | 3 m | コンクリートの床 |
| `urban/concrete_wall_007` | [Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007)、Charlotte Baglioni、Dario Barresi、Rico Cilliers | 2.16 m | コンクリートの壁 |
| `interior/decrepit_wallpaper` | [Decrepit Wallpaper](https://polyhaven.com/a/decrepit_wallpaper)、Rob Tuytel | 2.5 m | 古びた襖紙。和紙そのものの写真ではありません |
| `interior/tatami_mat` | [Tatami Mat](https://polyhaven.com/a/tatami_mat)、Charlotte Baglioni | 1.8 m | 畳表。縁は別の布で作っています |
| `outer/grass_path_2` | [Grass Path 2](https://polyhaven.com/a/grass_path_2)、Rob Tuytel | 1 m | あぜ道と庭の土 |
| `bank/aerial_grass_rock` | [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock)、Rob Tuytel | 15 m | 外縁の土手 |
| `parallel/dirty_carpet` | [Dirty Carpet](https://polyhaven.com/a/dirty_carpet)、Rohit Seervi | | 絨毯、天鵞絨 |
| `parallel/interior_tiles` | [Interior Tiles](https://polyhaven.com/a/interior_tiles)、Charlotte Baglioni | | タイル |
| `hotel/dark_wood` | [Dark Wood](https://polyhaven.com/a/dark_wood)、Dimitrios Savva、Dario Barresi、Rico Cilliers | | ホテルの木部。WebP に変換しています |
| `textile/rough_linen` | [Rough Linen](https://polyhaven.com/a/rough_linen)、colormass、Rico Cilliers | 0.27 m | 天幕、寝具、影の衣。明暗だけを使い、染め直しています |

取得した日、元の URL、大きさ、MD5 は、それぞれのフォルダーの `provenance.json`、`SOURCES.md`、`*-files*.json` に残してあります。ただし `public/materials/` の直下にある六組の 1K の絵（2026-09-07 に取得）と `parallel/` には、大きさと MD5 の記録がありません。`ultra/` は、上の四つ（床板、土壁、錆、石畳）の 2K 版です。

画質ごとに読み込む絵が違います。低は縮めた色の絵だけ、中は 1K の色の絵、高は 1K の色、法線、粗さ、最高は 2K までを使います。足りない絵は、選んだときに初めて読み込みます。

## 走査モデル

椅子、丸椅子、壺、低木の出典は [public/models/SOURCES.md](public/models/SOURCES.md)、ホテルの寝台は [public/models/hotel/SOURCES.md](public/models/hotel/SOURCES.md) にあります。`public/models/error/pull.glb` は襖の引手で、`scripts/build-error-models.py` が Blender で作る自作のモデルです。

## 自作の素材

- `public/cedar.webp`、`public/weathered-concrete.webp`、`public/rusted-steel.webp` は、このゲームのために生成した質感の絵です。梁、石材、設備の金具に使っています。
- `public/relics/` と `public/ui/relics.webp` は、`scripts/bake-relics.mjs` が描く勾玉、鈴、御札、鏡、手記の絵と、画面用の肖像です。もとの形と色は `app/relics/` と `scripts/relic-paint.ts` にあり、同じソースからは同じ絵ができます。変更したら必ず焼き直してください。試験がソースのハッシュを照合します。
- 建物、庭、影の体、顔、衣、空と月と雲は、すべてコードが組み立てる形と陰影です。写真や、ほかのゲームの画像は使っていません。
- 書体は Noto Sans JP と Noto Serif JP から、使う文字だけを抜き出したものです（SIL Open Font License 1.1）。作り方は [public/fonts/SOURCES.md](public/fonts/SOURCES.md) にあります。文言を足したら `scripts/build-game-fonts.py` で作り直してください。
- 音はすべてブラウザの中で合成しています。録音した素材はありません。

## 同梱のライブラリ

公開する JavaScript には three.js、React、vinext が入っています。どれも MIT ライセンスです。著作権の表示と全文は `public/licenses.txt` にあり、公開したページからも読めます。
