# 共有とホーム画面追加の情報

## 目的（Why）

iOS の Safari などでページを共有したとき、共有のプレビューに、横長の画像が使われて、アイコンのように見えてしまう。共有のプレビュー画像を正方形にして、アイコンと同じ見た目にする。また、アプリの名前・アイコン・色を書いたマニフェストが使われておらず、既定の（名前が `mahjong-calc`、アイコンなしの）マニフェストが配信されていたため、使われるマニフェストを 1 つにそろえる。

## アプリの名前

アプリの名前は、フォルダ名のままの `mahjong-calc` や、説明的な「麻雀得点計算機」ではなく、「麻雀点棒」とする。アイコンの点棒と名前を一致させ、「麻雀」で検索に掛かるようにするため。

| 場所 | 名前 |
|---|---|
| 日本語・簡体字中国語（ヘッダー、About） | 麻雀点棒 |
| 英語（ヘッダー、About） | Mahjong Tenbou |
| 韓国語（ヘッダー、About） | 마작 텐보 |
| `<title>` | 麻雀点棒 |
| `og:title` | 麻雀点棒 (Mahjong Tenbou) |
| マニフェストの `name` | 麻雀点棒 |
| マニフェストの `short_name`、`apple-mobile-web-app-title`（ホーム画面のアイコンの下） | 麻雀点棒 |
| README の見出し | 麻雀点棒 (Mahjong Tenbou) |

- ホーム画面のアイコンの下にも、短くせず、4 文字の「麻雀点棒」を出す（「点棒」だけでは、何のアプリか分からないため）。
- 画面と共有に出る名前に合わせて、GitHub のリポジトリ名は `mahjong-tenbou` とする（もとの livewing/mahjong-calc と区別するためでもある）。`package.json` の `name` と Docker の名前は、`mahjong-calc` のままとする。
- もとのプロジェクト（livewing/mahjong-calc）への言及は、元の名前のまま残す（[credits.md](credits.md)）。

## 共有のプレビュー

- 共有のプレビュー画像（`og:image`）は、正方形（1200×1200）とする。絵は、アイコン（`apple-touch-icon.png` など）と同じである（[theme.md](theme.md#アプリの外側の色)）。
- ファイル名は `ogp-square.png` とする。共有する側（iOS・各種 SNS）が、古い横長の画像をキャッシュしていても、新しい画像が使われるようにするため、これまでの `ogp.png` とは別の名前にする。
- `og:image` の大きさ（`og:image:width`・`og:image:height`）と種類（`og:image:type`）を、`index.html` に書く。
- 共有のカードの種類は、小さい正方形の画像と文を並べる形（`twitter:card` が `summary`）にする。大きい横長のカードは使わない。
- 古い `ogp.png` は、削除する。

## マニフェスト

- 配信するマニフェストは、`public/app.webmanifest` の 1 つだけとする。ビルド時に、既定のマニフェストを自動で作らない。
- `index.html` の `<link rel="manifest">` は、`/app.webmanifest` を指す。
- マニフェストには、アプリの名前・短い名前・アイコン（192×192 と 512×512）・開始する場所・表示の仕方（`standalone`）・テーマ色・背景色（[theme.md](theme.md#アプリの外側の色)）を書く。
- マニフェストには、リンクをインストール済みのアプリで開くための宣言（範囲・リンクをアプリで開く希望・開いているウィンドウで受け取る指定）も書く（[pwa-invite-link.md](pwa-invite-link.md)）。
- アプリの名前を変えるときは、`index.html`・ロケールの名前と同じ変更で、マニフェストの `name` と `short_name` も変える。名前の一覧は[アプリの名前](#アプリの名前)に書く。

## 受け入れ条件

- ビルドした `dist/index.html` に、`<link rel="manifest" href="/app.webmanifest">` があり、`manifest.webmanifest` というファイルが作られない。
- `dist/app.webmanifest` の内容が、`public/app.webmanifest` と同じで、アイコンの項目が 2 つある。
- `dist/ogp-square.png` が 1200×1200 で、`dist/ogp.png` がない。
- `index.html` の `og:image` が `https://mahjong.irulog.me/ogp-square.png`、`og:image:width` が 1200、`og:image:height` が 1200、`twitter:card` が `summary`。

- `dist/index.html` の `<title>` が `麻雀点棒`、`apple-mobile-web-app-title` が `麻雀点棒`。
- `dist/app.webmanifest` の `name` が `麻雀点棒`、`short_name` が `麻雀点棒`。
- 4 言語の `header.title` が、[アプリの名前](#アプリの名前)の表のとおりである。

## 変えないもの

- アイコンの画像（`apple-touch-icon.png`・`favicon-*`・`android-chrome-*`）。
- 説明の文。
