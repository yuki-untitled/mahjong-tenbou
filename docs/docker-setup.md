# Docker での起動

アプリと対局ルームのサーバーを、Docker で起動します。Node.js・Rust・wasm-pack をホストに入れる必要はありません。仕様は [spec/docker.md](./spec/docker.md) です。Docker を使わない手順は [server-setup.md](./server-setup.md) です。

## 起動

Docker と Docker Compose を用意して、リポジトリの直下で次を実行します。初回は、WASM とアプリのビルドが入るため、数分かかります。

```sh
docker compose up --build
```

起動したら、ブラウザで <http://127.0.0.1:8787/> を開きます。バックグラウンドで動かすときは `-d` を付けます。

```sh
docker compose up --build -d
```

### コミットのハッシュ

アプリの「情報」には、ビルドしたコミットのハッシュが表示されます。Docker のビルドには git がないため、渡さないと `unknown` になります。表示したいときは、環境変数 `COMMIT_HASH` で渡します。

```sh
COMMIT_HASH=$(git rev-parse HEAD) docker compose up --build -d
```

## 設定

環境変数で指定します。シェルで指定するか、リポジトリの直下に `.env` ファイルを置きます。

| 環境変数 | 内容 | 標準 |
|---|---|---|
| `HOST_PORT` | ホスト側のポート | `8787` |
| `HOST_BIND` | ホスト側で受け付けるアドレス | `127.0.0.1` |
| `CLIENT_IP_HEADER` | 接続元の IP アドレスを読むヘッダー。空にすると、接続元のアドレスをそのまま使う | `cf-connecting-ip` |

`.env` の例です。

```sh
HOST_PORT=9000
```

`PORT`・`DATA_DIR`・`DIST_DIR` は、コンテナの中で固定です (8787・`/app/data`・`/app/dist`)。ポートを変えるときは、`HOST_PORT` を使ってください。

## 公開

標準では、ホスト自身 (`127.0.0.1`) からしかつながりません。外部に公開するときは、次のどちらかを選びます。

### Cloudflare Tunnel (推奨)

ホストで、[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) を起動して、ホストのポートを公開します。設定は標準のままで使えます。

```sh
cloudflared tunnel --url http://localhost:8787
```

### 直接公開

`HOST_BIND` を `0.0.0.0` に、`CLIENT_IP_HEADER` を空にします。

```sh
HOST_BIND=0.0.0.0 CLIENT_IP_HEADER= docker compose up --build -d
```

`CLIENT_IP_HEADER` を空にしないと、ヘッダーを偽装されて、合言葉の試行回数の制限を回避されます。

## データ

ルームのデータは、Docker のボリューム `room-data` に保存され、コンテナを作り直しても残ります。ルームは、最後の操作から 48 時間後に自動で削除されます。

## 更新・停止・削除

```sh
git pull
docker compose up --build -d   # 更新 (ビルドし直して起動し直す)
docker compose logs -f         # ログを見る
docker compose down            # 停止 (データは残る)
docker compose down -v         # 停止してデータも削除する (全てのルームが消える)
```
