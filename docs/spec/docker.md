# Docker での起動

## 目的（Why）

[room-server.md](room-server.md) のサーバーは、起動までに Node.js・Rust・wasm-pack を揃え、WASM のビルド、アプリのビルドを順に行う必要がある。これを Docker に任せ、Docker が使える環境なら、1 つのコマンドで同じ状態のサーバーを起動できるようにする。

## 範囲（What）

- 対象は、アプリ本体と対局ルームのサーバーを 1 つのイメージにまとめたものである。
- イメージは、利用者が手元でビルドする。公開レジストリへの配布と、そのための CI は、対象外である。
- 開発用のコンテナ、Cloudflare Tunnel のコンテナは、対象外である。トンネルは、[server-setup.md](../server-setup.md) のとおり、ホスト側で起動する。

## 構成

- ビルドは、リポジトリのソースだけで完結する。ホストに Node.js・Rust・wasm-pack は要らない。
- 起動したコンテナは、[room-server.md](room-server.md) のサーバーと同じ動作をする。アプリの配信とルームの通信を、同じポートで提供する。
- コンテナ内のサーバーは、管理者権限を持たないユーザーで動かす。
- コンテナの待ち受けポートは 8787 である。
- ビルドに使う道具（Rust・wasm-pack・開発用の依存パッケージ）は、起動するイメージに含めない。

## 設定

- 環境変数は、[room-server.md](room-server.md#運用) の `PORT`・`DATA_DIR`・`DIST_DIR`・`CLIENT_IP_HEADER` と同じ意味である。
- docker compose では、次の値を環境変数で指定できる。

| 環境変数 | 内容 | 標準 |
|---|---|---|
| `HOST_PORT` | ホスト側のポート | `8787` |
| `HOST_BIND` | ホスト側で受け付けるアドレス | `127.0.0.1` |
| `CLIENT_IP_HEADER` | 接続元の IP アドレスを読むヘッダー | `cf-connecting-ip` |

- ホスト側で受け付けるアドレスの標準を `127.0.0.1` にするのは、Cloudflare Tunnel を使わずに、外部から直接つながる状態を、意図せず作らないためである。
- 直接公開するときは、`HOST_BIND` を `0.0.0.0`、`CLIENT_IP_HEADER` を空にする。空にしない場合は、ヘッダーを偽装されて、合言葉の試行回数の制限を回避される（[room-server.md](room-server.md#運用)）。

## バージョン情報

- 設定画面の「情報」に表示するコミットのハッシュは、ビルド時に決まる。Docker のビルドには git がないため、利用者がビルドのときに環境変数 `COMMIT_HASH` で渡す。
- `COMMIT_HASH` を渡さないときは、「unknown」と表示する（ビルドは失敗しない）。
- `COMMIT_HASH` を渡したときは、渡した値を表示する。Docker を使わないビルドでは、これまでどおり git の現在のコミットを使い、`COMMIT_HASH` が設定されていれば、そちらを優先する。

## 保存

- ルームの状態は、コンテナを作り直しても残る。
- コンテナ内の保存先は `/app/data` で、Docker のボリュームに置く。
- ボリュームを削除すると、全てのルームが消える。

## 受け入れ条件

- `docker compose up --build` で、イメージのビルドからサーバーの起動までが完了する。
- 起動後、`http://127.0.0.1:8787/` をブラウザで開くとアプリが表示され、「対局」画面でルームを作れる。
- `docker compose down` の後に `docker compose up` で起動し直しても、作成済みのルームが残っている。
- `docker compose exec` で確認すると、サーバーのプロセスのユーザーが管理者でない。
- 起動したイメージに、Rust と wasm-pack が含まれていない。
- `HOST_BIND` を指定しないとき、ホストのほかの端末からは、このサーバーにつながらない。
- `COMMIT_HASH=abc123 docker compose up --build` でビルドすると、アプリの「情報」に `abc123` が表示される。`COMMIT_HASH` を渡さないと、「unknown」が表示される。

## 変えないもの

- サーバーの動作、アプリの動作、環境変数の意味。
- Docker を使わない起動手順（[server-setup.md](../server-setup.md)）。
