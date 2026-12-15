import { describe, expect, test } from 'vitest';
import changelog from '../../CHANGELOG.md?raw';
import packageJSON from '../../package.json';
import { parseChangelog, parseInline, resolveHref } from './changelog';

// 仕様: docs/spec/changelog.md
describe('parseInline', () => {
  test('太字・コード・リンクを読み取る', () => {
    expect(
      parseInline('**5.0.8**: `a` を直した。([仕様](./docs/spec/x.md))')
    ).toEqual([
      { type: 'bold', text: '5.0.8' },
      { type: 'text', text: ': ' },
      { type: 'code', text: 'a' },
      { type: 'text', text: ' を直した。(' },
      {
        type: 'link',
        text: '仕様',
        href: 'https://github.com/yuki-untitled/mahjong-tenbou/blob/main/docs/spec/x.md'
      },
      { type: 'text', text: ')' }
    ]);
  });
  test('絶対のリンクは、そのまま', () => {
    expect(resolveHref('https://example.com/')).toBe('https://example.com/');
  });
});

describe('parseChangelog', () => {
  const md = `# リリースノート

前置き

## バージョンの付け方

- 外す

## 6.0.0 (2026-12-15)

説明の文。

- 一つ目
  - 入れ子
- 二つ目

## 5.0.x (2026-12-12〜12-13)

- **5.0.8**: 直した

## 2.1.4

- もとの版
`;
  const entries = parseChangelog(md);
  test('版の見出しだけを、書かれた順に読み取る', () => {
    expect(entries.map(e => e.version)).toEqual(['6.0.0', '5.0.x', '2.1.4']);
    expect(entries.map(e => e.date)).toEqual([
      '2026-12-15',
      '2026-12-12〜12-13',
      ''
    ]);
  });
  test('文・項目・入れ子を読み取る', () => {
    const e = entries[0];
    expect(e?.paragraphs).toHaveLength(1);
    expect(e?.items).toHaveLength(2);
    expect(e?.items[0]?.children).toHaveLength(1);
  });
});

describe('実際の CHANGELOG.md', () => {
  const entries = parseChangelog(changelog);
  test('先頭が、今の版である', () => {
    expect(entries[0]?.version).toBe(packageJSON.version);
  });
  test('もとにした版（2.1.4）から、最新版までが、新しい順に並ぶ', () => {
    expect(entries.at(-1)?.version).toBe('2.1.4');
    const numeric = entries
      .map(e => e.version)
      .filter(v => /^\d+\.\d+\.\d+$/.test(v))
      .map(v => v.split('.').map(Number));
    for (let i = 1; i < numeric.length; i++) {
      const a = numeric[i - 1] as number[];
      const b = numeric[i] as number[];
      const cmp =
        (a[0] ?? 0) - (b[0] ?? 0) ||
        (a[1] ?? 0) - (b[1] ?? 0) ||
        (a[2] ?? 0) - (b[2] ?? 0);
      expect(cmp).toBeGreaterThan(0);
    }
  });
  test('すべての版に、内容がある', () => {
    for (const e of entries)
      expect(e.items.length + e.paragraphs.length).toBeGreaterThan(0);
  });
});
