# 対局ルームのサーバーの構築

対局ルーム (複数の端末で点数を共有する機能) を使うには、アプリと同じアドレスでルームの通信を受け付けるサーバーが必要です。サーバーは、ビルド済みのアプリ (`dist/`) も配信します。仕様は [spec/room-server.md](./spec/room-server.md) です。 Docker で起動する場合は、[docker-setup.md](./docker-setup.md) を参照してください。

## 起動

1. 依存パッケージをインストールします。
2. WASM をビルドします (Rust と wasm-pack が必要です)。
3. アプリをビルドします。
4. サーバーを起動します (標準ポートは 8787)。

```sh
npm ci
npm run build:wasm
npm run build
npm run server
```

## 公開

[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) でサーバーのポートを公開します。

```sh
cloudflared tunnel --url http://localhost:8787
```

## 環境変数

| 環境変数 | 内容 | 標準 |
|---|---|---|
| `PORT` | 待ち受けポート | `8787` |
| `DATA_DIR` | ルームの保存先 | `./data` |
| `DIST_DIR` | 配信するアプリのディレクトリ | `./dist` |
| `CLIENT_IP_HEADER` | 接続元の IP アドレスを読むヘッダー。空にすると、接続元のアドレスをそのまま使う | `cf-connecting-ip` |

Cloudflare Tunnel を使わずにサーバーを直接公開する場合は、`CLIENT_IP_HEADER` を空にしてください。空にしないと、ヘッダーを偽装されて、合言葉の試行回数の制限を回避されます。

## 開発中

`npm run server` と `npm run dev` を同時に起動すると、開発サーバーが `/ws` をルームのサーバーへ中継します。
