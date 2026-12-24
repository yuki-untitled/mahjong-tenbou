# 仕様書

麻雀点棒の仕様書です。利用者向けの使い方は [../how-to-use.md](../how-to-use.md) にあります (4 人麻雀と 3 人麻雀で、文書が分かれています)。この `docs/spec/` は、挙動の Why（なぜ）と What（何を満たすか）を記録します。実装方法（How）は書きません。

## 一覧

| 仕様 | 内容 | 状態 |
|---|---|---|
| [score-calculation.md](score-calculation.md) | 点数計算（基本点・支払い・本場・供託・点差）の現状 | 現状を記述 |
| [refactoring.md](refactoring.md) | 計算ロジック・保存形式・テスト・ロケールの整理 | 実装済み |
| [sanma.md](sanma.md) | 三人麻雀（3 麻） | 実装済み（プリセットの値は要確認） |
| [open-riichi.md](open-riichi.md) | オープン立直（ローカルルール） | 実装済み |
| [yaku-toggle.md](yaku-toggle.md) | 通常の役・役満・ドラのオン・オフ | 実装済み |
| [local-yaku.md](local-yaku.md) | ローカル役（61 役）と、ローカル役・役満縛り | 実装済み |
| [game-room.md](game-room.md) | 対局ルーム（複数端末で点数を管理） | 実装済み |
| [room-server.md](room-server.md) | 対局ルームのサーバー（自前運用） | 実装済み |
| [theme.md](theme.md) | テーマ（昼の深海・夜の深海） | 実装済み |
| [credits.md](credits.md) | 著作権表示（もとの作者と改変した側。設定の「情報」にまとめ、フッターは置かない） | 実装済み |
| [layout.md](layout.md) | 計算画面のレイアウト（1 列と 2 列の切り替え） | 実装済み |
| [share-meta.md](share-meta.md) | 共有のプレビュー画像（正方形）とマニフェスト | 実装済み |
| [toolbar.md](toolbar.md) | スマホ向けのツールバー（画面下部、リキッドグラス） | 実装済み |
| [zoom.md](zoom.md) | 拡大縮小（アプリ全体は不可。得点早見表の表だけ、画面に収めて、ピンチで拡大縮小できる） | 実装済み |
| [ura-dora.md](ura-dora.md) | 裏ドラ表示牌（ドラと分けて入力し、立直のときだけ数える） | 実装済み |
| [yakuman-options.md](yakuman-options.md) | 發なし緑一色と四槓子のダブル役満（ローカルルール） | 実装済み |
| [docker.md](docker.md) | Docker での起動（アプリとサーバーを 1 イメージで提供） | 実装済み |
| [rule-select.md](rule-select.md) | ルールの選択（計算画面のプルダウンで選び、人数ごとのタグ（4 麻 / 3 麻）で絞り込む） | 実装済み |
| [yaku-list.md](yaku-list.md) | 役一覧（役の名前・飜数・読み方・説明・牌の例を、現在のルールに合わせて見る新しい画面。流局・流し満貫を含む） | 実装済み（読み方・ペードラ。流局・流し満貫はルールブックのルールのタブへ移動） |
| [rulebook.md](rulebook.md) | ルールブック（得点早見表・役一覧・ルールを 1 つの画面にまとめる。ツールバーは 点数計算・ルールブック・対局・設定 の 4 つ） | 実装済み（未リリース。6.0.0 予定） |
| [scoring-table-reference.md](scoring-table-reference.md) | 得点早見表の補足（満貫〜六倍役満の点数を親と子で、符の数え方を、表の下に置く） | 実装済み（未リリース） |
| [default-rules.md](default-rules.md) | 人数ごとのデフォルトのルール（4 麻・3 麻を切り替えると、決めたルールになる。「無題のルール」にならない） | 実装済み（未リリース） |
| [settings.md](settings.md) | 設定画面（一覧と詳細に分けた、スマホアプリらしい画面。スイッチ・44px 以上の行） | 実装済み（未リリース） |
| [room-rule.md](room-rule.md) | 対局のルール項目（開始点・返し点・ウマ・ノーテン罰符・トビ終了をルールにし、ルーム作成画面でルールと人数を選ぶ） | 実装済み（未リリース） |
| [room-options.md](room-options.md) | 対局の追加ルール（箱下リーチ・割れ目・焼き鳥。一番街の設定に合わせる） | 実装済み（未リリース） |
| [room-display.md](room-display.md) | 点数表示専用の端末（卓の中央に置き、全員の点数を 4 方向に並べて表示する。操作はできない） | 実装済み（未リリース） |
| [room-score-view.md](room-score-view.md) | 対局画面の点数の見せ方（実際の点数・開始点からの増減・自分との差・トップとの差を、点数のタップで切り替える） | 実装済み（未リリース） |
| [profile.md](profile.md) | プロフィール（設定で名前とアイコン画像を登録し、対局ルームで使う） | 実装済み（未リリース） |
| [changelog.md](changelog.md) | 更新履歴（もとにした 2.1.4 から最新版まで。設定の「更新履歴」と README から読める） | 実装済み（未リリース） |
| [yaku-hints.md](yaku-hints.md) | 狙える役（今の手牌の形から、近い役を近い順に、入力の列の「海底/河底・天和」の下と、結果が隠れているときの帯に出す。行・チップのタップで、役の説明の窓を開く） | 実装済み（未リリース） |
| [result-yaku-chips.md](result-yaku-chips.md) | 結果の行の役チップ（点数と符・飜の間に、成立した役とドラ類をチップで並べる） | 実装済み（未リリース） |
| [pwa-invite-link.md](pwa-invite-link.md) | 招待リンクをホーム画面のアプリで開く（リンクのタップでアプリを開く。開けない端末は、招待文の貼り付けでコードと合言葉を入れる） | 実装済み（未リリース） |
| [flower.md](flower.md) | 花牌・季節牌（ローカルルール。引き直し / 万能牌をルールで選ぶ） | 仕様のみ（未実装） |

## バグ修正

| 仕様 | 内容 |
|---|---|
| [bugs/fast-tap-wrong-tile.md](bugs/fast-tap-wrong-tile.md) | 素早いタップで、前の牌がもう一度入る |
| [bugs/tap-handled-twice.md](bugs/tap-handled-twice.md) | 1 回のタップが 2 回処理される（抜きドラが 0 枚に戻らない・4 枚にできない） |
| [bugs/room-invite-missing.md](bugs/room-invite-missing.md) | 対局ルームの待機画面に、招待（参加リンク）が表示されない |
| [bugs/room-passphrase-field.md](bugs/room-passphrase-field.md) | 合言葉の欄が太く、「再生成」が 2 行になる |
| [bugs/room-code-duplicate-input.md](bugs/room-code-duplicate-input.md) | ルームコードを英字で入力すると、文字が重複する |

## 書き方

- 受け入れ条件は「入力 → 期待する出力」の形で書き、テストにそのまま転記できる粒度にします。
- コードには、対応する仕様へのリンクをコメントで残します（例: `// 仕様: docs/spec/sanma.md#ツモ精算`）。
- 実装を変えたら、同じ変更で仕様も更新します。
