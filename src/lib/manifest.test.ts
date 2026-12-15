import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

// 仕様: docs/spec/pwa-invite-link.md#リンクのタップでアプリを開く
describe('マニフェストの、リンクを受け取る宣言', () => {
  const manifest = JSON.parse(
    readFileSync(
      new URL('../../public/app.webmanifest', import.meta.url),
      'utf-8'
    )
  );
  test('アプリ全体を範囲とし、リンクをアプリで開く希望を出す', () => {
    expect(manifest.id).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.handle_links).toBe('preferred');
    expect(manifest.launch_handler).toEqual({
      client_mode: 'navigate-existing'
    });
  });
  test('名前・アイコン・表示の仕方は変えない', () => {
    expect(manifest.name).toBe('麻雀点棒');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons).toHaveLength(2);
  });
});
