import { execFileSync } from 'node:child_process';
import type { Plugin } from 'vite';

// コミットがない・git がない環境（最初のコミット前、アーカイブから取り出したソースなど）でも動くよう、取得できなければ 'unknown' にする。
const readCommitHash = (): string => {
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
