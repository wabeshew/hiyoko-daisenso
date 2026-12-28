# 画面の 動きの 型表

`index.html` の `:root` に まとめた CSS 変数と、UI の 動きの きまり。見た目を かえず、あとから そろえやすい ように おく。

| 型 | いつ 使うか | 長さ | 緩急（変数） | コードの 場所 | よわめ（`#app.calm`）の とき |
|---|---|---|---|---|---|
| 出る | パネル（`.overlay` の `.card`）が ひらく・だいめいが かわる | `--t-panel`（0.2s） | `--ease-out` | `.overlay:not(.hidden) .card` / `cardIn` | とめる |
| ならんで出る | 選択カード（`.pick`）が 1〜4枚目まで ずれて 出る（全体 0.35s いない） | `--t-pick`（0.2s）、ずれ `--t-pick-step`（0.05s、4枚目以降は 0.15s どめ） | `--ease-out` | `.pick` / `pickIn`（かえない 品は うすい まま） | とめる |
| おす | ボタンの おしこみ（`.pressed`・`:active`） | `--t-press`（0.06s） | なし（既定） | `.ctl, .unit` | そのまま（状態が わかる ように） |
| できた | 出撃できた ときの ボタン絵／えさばこの レベルアップ | `--t-pop`（0.28s）／`--t-grow`（0.5s） | `--ease-out` | `.unit .uimg.pop`（`unitPop`）／`.purse .ico.grow`（`grow`） | とめる |
| よぶ | えさ いっぱい（ふちの 色だけ。もじの こさは かえない）・コケコッコー！ 準備OK・ゆび ヒント・進める マス・タイトルの きらめき | 0.5s / 0.7s / 0.6s / 0.8s / 1.6s | `--ease-call`（`ease-in-out`） | `.grain.full` / `.cannon.ready` / `.hint::after` / `.node.avail` / `.sparkle` | とめる |
| 消える | パネルを とじる | なし（すぐ `display:none`） | — | `showOverlay()` | そのまま |
| 動かさないもの | おみせの 買い直し（`#pickScreen.still`）、HP の 数字、ヒント文の 板（`drawSub()`） | — | — | `choose()` / `drawBars()` / `drawSub()` | そのまま |

- たたかいの なかの 手ごたえ（`STOP`・`SHAKE`・`SHAKE_GAP`・`FRZ`・`WAVE_FRZ`・`KB_DIST`）は、二重管理を さける ため ここには かかず、`index.html` の `// ===== DATA =====` 区切りを みる。
- スロー確認：URL に `?slow=0.2` を つけると ぜんたいの じかんが 0.2ばいに なる（省略すると 0.25、範囲は 0.05〜1。`?debug&slow=0.2` や `?fx=heavy&slow=0.2` も できる）。
