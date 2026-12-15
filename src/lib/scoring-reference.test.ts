// 仕様: docs/spec/scoring-table-reference.md#受入基準
import { describe, expect, test } from 'vitest';
import { getResources } from './i18n';
import { createRule } from './rule';
import {
  fuReferenceRows,
  fuSpecialCases,
  limitRowsFor
} from './scoring-reference';

const resources = getResources();
const get = (lng: string, key: string): unknown =>
  key
    .split('.')
    .reduce<unknown>(
      (acc, k) => (acc as Record<string, unknown> | undefined)?.[k],
      (resources[lng] as { translation?: unknown } | undefined)?.translation
    );

describe('満貫以上の点数', () => {
  test('標準のルール: 満貫 8000 / 12000 から六倍役満 192000 / 288000', () => {
    const rows = limitRowsFor(createRule());
    expect(rows.map(r => [r.id, r.child, r.dealer])).toEqual([
      ['mangan', 8000, 12000],
      ['haneman', 12000, 18000],
      ['baiman', 16000, 24000],
      ['sambaiman', 24000, 36000],
      ['yakuman', 32000, 48000],
      ['double', 64000, 96000],
      ['triple', 96000, 144000],
      ['quadruple', 128000, 192000],
      ['quintuple', 160000, 240000],
      ['sextuple', 192000, 288000]
    ]);
  });

  test('切り上げ満貫の有無で、満貫の条件の表記が変わる', () => {
    expect(
      limitRowsFor(createRule({ roundedMangan: true }))[0]?.condition.key
    ).toBe('scoring-reference.cond.mangan-rounded');
    expect(
      limitRowsFor(createRule({ roundedMangan: false }))[0]?.condition.key
    ).toBe('scoring-reference.cond.mangan');
  });

  test('数え役満の有無で、三倍満と役満の条件の表記が変わる', () => {
    const on = limitRowsFor(createRule({ accumlatedYakuman: true }));
    const off = limitRowsFor(createRule({ accumlatedYakuman: false }));
    expect(on[3]?.condition).toEqual({
      key: 'scoring-reference.cond.han-range',
      params: { a: 11, b: 12 }
    });
    expect(off[3]?.condition).toEqual({
      key: 'scoring-reference.cond.gte-han',
      params: { count: 11 }
    });
    expect(on[4]?.condition.key).toBe(
      'scoring-reference.cond.yakuman-accumulated'
    );
    expect(off[4]?.condition.key).toBe('scoring-reference.cond.yakuman');
  });

  test('役満の複合がオフなら、三倍役満以上の行がない', () => {
    const rows = limitRowsFor(createRule({ multipleYakuman: false }));
    expect(rows.map(r => r.id)).toEqual([
      'mangan',
      'haneman',
      'baiman',
      'sambaiman',
      'yakuman',
      'double'
    ]);
  });

  test.each(['ja', 'en', 'ko', 'zh-CN'])('%s: 名前と条件の翻訳がある', lng => {
    for (const rule of [
      createRule(),
      createRule({ roundedMangan: false, accumlatedYakuman: true })
    ]) {
      for (const r of limitRowsFor(rule)) {
        expect(typeof get(lng, r.nameKey), r.nameKey).toBe('string');
        expect(typeof get(lng, r.condition.key), r.condition.key).toBe(
          'string'
        );
      }
    }
  });
});

describe('符の数え方', () => {
  test.each(['ja', 'en', 'ko', 'zh-CN'])('%s: 表と特例の翻訳がある', lng => {
    for (const id of fuReferenceRows) {
      for (const k of ['name', 'value']) {
        const key = `scoring-reference.fu.${id}.${k}`;
        expect(typeof get(lng, key), key).toBe('string');
      }
    }
    for (const id of fuSpecialCases) {
      for (const k of ['name', 'desc']) {
        const key = `scoring-reference.special.${id}.${k}`;
        expect(typeof get(lng, key), key).toBe('string');
      }
    }
  });
});
