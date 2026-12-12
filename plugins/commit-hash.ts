import { execFileSync } from 'node:child_process';
import type { Plugin } from 'vite';

// 環境変数 COMMIT_HASH があれば、それを使う（git がない Docker のビルドなど）。
// コミットがない・git がない環境（最初のコミット前、アーカイブから取り出したソースなど）でも動くよう、取得できなければ 'unknown' にする。
// 仕様: docs/spec/docker.md#バージョン情報
const readCommitHash = (): string => {
  const { COMMIT_HASH: fromEnv } = process.env;
  if (fromEnv?.trim()) return fromEnv.trim();
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
  } catch {
    return 'unknown';
  }
};

const plugin = (): Plugin => ({
  name: 'commit-hash',
  config: () => ({
    define: {
      COMMIT_HASH: JSON.stringify(readCommitHash())
    }
  })
});
export default plugin;
