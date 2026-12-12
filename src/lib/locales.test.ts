// 仕様: docs/spec/refactoring.md#7-ロケールの整合
import { describe, expect, test } from 'vitest';
import { getResources } from './i18n';

type Tree = { [key: string]: string | Tree };

const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.entries(tree).reduce(
    (acc, [k, v]) =>
      typeof v === 'string'
        ? { ...acc, [prefix ? `${prefix}.${k}` : k]: v }
        : { ...acc, ...flatten(v, prefix ? `${prefix}.${k}` : k) },
    {} as Record<string, string>
  );

/** 複数形の接尾辞（_one・_other など）を取り除き、同じキーとして扱う。 */
const baseKey = (key: string) =>
  key.replace(/_(zero|one|two|few|many|other)$/, '');

const placeholders = (s: string) =>
  [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(m => m[1] as string);

/** 基本キーごとの、文言に現れるプレースホルダーの和集合 */
const byBaseKey = (flat: Record<string, string>) => {
  const ret: Record<string, Set<string>> = {};
  for (const [key, value] of Object.entries(flat)) {
    const k = baseKey(key);
    const set = ret[k] ?? new Set<string>();
    ret[k] = set;
    for (const p of placeholders(value)) set.add(p);
  }
  return ret;
};

const resources = getResources();
const translation = (lng: string) =>
  flatten(
    ((resources[lng] as { translation?: Tree } | undefined)?.translation ??
      {}) as Tree
  );

const reference = byBaseKey(translation('ja'));
const others = Object.keys(resources).filter(l => l !== 'ja');

describe('ロケール', () => {
  test('日本語を含め、4 言語が存在する', () => {
    expect(Object.keys(resources).sort()).toEqual(['en', 'ja', 'ko', 'zh-CN']);
  });

  test.each(others)(
    '%s は、日本語の全てのキーを持ち、余分なキーを持たない',
    lng => {
      const keys = Object.keys(byBaseKey(translation(lng)));
      expect(keys.sort()).toEqual(Object.keys(reference).sort());
    }
  );

  test.each(others)('%s は、日本語と同じプレースホルダーを使う', lng => {
    const target = byBaseKey(translation(lng));
    for (const [key, set] of Object.entries(reference)) {
      expect([...(target[key] ?? [])].sort(), key).toEqual([...set].sort());
    }
  });

  test.each(Object.keys(resources))('%s は、空の文言を持たない', lng => {
    for (const [key, value] of Object.entries(translation(lng))) {
      expect(value.trim(), key).not.toBe('');
    }
  });
});
