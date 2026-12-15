# 麻雀点棒 (Mahjong Tenbou)

[![CI](https://github.com/yuki-untitled/mahjong-tenbou/workflows/CI/badge.svg)](https://github.com/yuki-untitled/mahjong-tenbou/actions?query=workflow%3ACI)
[![LICENSE](https://img.shields.io/github/license/yuki-untitled/mahjong-tenbou)](./LICENSE)

<p>
  <img alt="昼の深海 (ライト) - Light theme (1/3)" src="./docs/images/screenshot-light-1.png" width="270">
  <img alt="昼の深海 (ライト) - Light theme (2/3)" src="./docs/images/screenshot-light-2.png" width="270">
  <img alt="昼の深海 (ライト) - Light theme (3/3)" src="./docs/images/screenshot-light-3.png" width="270">
</p>

<p>
  <img alt="夜の深海 (ダーク) - Dark theme (1/3)" src="./docs/images/screenshot-dark-1.png" width="270">
  <img alt="夜の深海 (ダーク) - Dark theme (2/3)" src="./docs/images/screenshot-dark-2.png" width="270">
  <img alt="夜の深海 (ダーク) - Dark theme (3/3)" src="./docs/images/screenshot-dark-3.png" width="270">
</p>

麻雀の手牌を入力すると、待ち牌・得点や牌効率の計算をすることができる Web アプリケーション (PWA) です。スマートフォンと PC の Web ブラウザ上で動作します。

Riichi-Mahjong score calculator app in the web browser.

## 実行 - Run

**[https://mahjong.irulog.me/](https://mahjong.irulog.me/)** で、そのまま使えます。スマートフォンでは、ブラウザの「ホーム画面に追加」で、アプリとして使えます。

[![Open the app](https://img.shields.io/badge/app-mahjong.irulog.me-0b7a90)](https://mahjong.irulog.me/)
[![Release notes](https://img.shields.io/badge/release%20notes-CHANGELOG-blue)](./CHANGELOG.md)

アプリの中でも、設定の「更新履歴」から、各版の更新内容を読めます。 / Release notes are also available in the app: Settings → Release notes.

This app is available in Japanese, English, Simplified Chinese, and Korean. To translate the app to a new language, see [CONTRIBUTING.md](./CONTRIBUTING.md).

## このリポジトリについて - About this project

[livewing/mahjong-calc](https://github.com/livewing/mahjong-calc) (MIT License) をもとに、次の機能を足した独立したプロジェクトです。仕様は [docs/spec/](./docs/spec/README.md) にあります。

- 三人麻雀 (3 麻): [仕様](./docs/spec/sanma.md)
- オープン立直 (ローカルルール): [仕様](./docs/spec/open-riichi.md)
- ルールのカスタマイズ (赤ドラの枚数など): [使用方法](./docs/how-to-use-4p.md#ルール設定)
- 対局ルーム (複数の端末で点数を共有): [仕様](./docs/spec/game-room.md) / [サーバーの構築手順](./docs/server-setup.md) / [Docker での起動](./docs/docker-setup.md)

変更の履歴 (もとにした 2.1.4 から最新版まで) は [CHANGELOG.md](./CHANGELOG.md) にあります。

This project is based on [livewing/mahjong-calc](https://github.com/livewing/mahjong-calc) (MIT License) and adds sanma (3-player), open riichi, customizable rules, and a self-hosted game room.

## 使用方法 - How to use

[使用方法](./docs/how-to-use.md) (Japanese)

## 開発 - Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## ライセンス - License

[The MIT License](./LICENSE)

## クレジット - Credits

麻雀牌の画像は [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles) のものを使用しています ([CC BY](https://github.com/FluffyStuff/riichi-mahjong-tiles/blob/master/LICENSE.md)) 。
