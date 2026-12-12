// 対局ルームのサーバーの起動。設定は環境変数で行う。
//   PORT                待ち受けポート（標準 8787）
//   DATA_DIR            ルームの保存先（標準 ./data）
//   DIST_DIR            配信するアプリのディレクトリ（標準 ./dist）
//   CLIENT_IP_HEADER    接続元の IP アドレスを読むヘッダー（標準 cf-connecting-ip。空にすると接続元のアドレスをそのまま使う）
// 仕様: docs/spec/room-server.md#運用
import { resolve } from 'node:path';
import { createRoomServer } from './app';

const port = Number.parseInt(process.env.PORT ?? '8787', 10);
const dataDir = resolve(process.env.DATA_DIR ?? 'data');
const distDir = resolve(process.env.DIST_DIR ?? 'dist');
const clientIpHeader = process.env.CLIENT_IP_HEADER ?? 'cf-connecting-ip';

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('PORT が不正です。');
  process.exit(1);
}

const app = createRoomServer({ distDir, dataDir, clientIpHeader });
const actual = await app.listen(port);
console.log(`listening on port ${actual}`);
console.log(`data: ${dataDir}`);
console.log(`dist: ${distDir}`);

const shutdown = () => {
  app.close().then(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
