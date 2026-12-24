// 仕様: docs/spec/yaku-toggle.md#受入基準
import { describe, expect, test } from 'vitest';
import type { HandOptions } from './input';
import { generateResult } from './result';
import { type Rule, createRule, sanitizeRule } from './rule';
import { defaultOptions, defaultTable, input } from './testing';
import type { ToggleYakuId } from './yaku-toggle';

const yakuOf = (
  hand: string,
  disabledYaku: ToggleYakuId[],
  options: Partial<HandOptions> = {},
  dora = ''
): string[] => {
  const rule: Rule = createRule({ disabledYaku });
  const result = generateResult(
    { ...defaultTable(), round: 'east', seat: 'south' },
    { ...input(hand), ...(dora === '' ? {} : { dora: input(dora).hand }) },
    { ...defaultOptions(), ...options },
    rule
  );
  if (result?.type !== 'hora-shanten' || result.info.type !== 'hora')
    throw new Error('和了形でない');
  const h = result.info.hora.find(h => h.by === 'ron');
  return (h?.yaku ?? []).map(y => y.name);
};

describe('役のオン・オフ', () => {
  test('1. 保存データに項目がなければ、すべてオン', () => {
    expect(sanitizeRule({}).disabledYaku).toEqual([]);
  });
  test('2. 断么九をオフにすると、断么九だけの手は役なし', () => {
    expect(yakuOf('234m567p345s678s8p', [])).toContain('tanyao');
    expect(yakuOf('234m567p345s678s8p', ['tanyao', 'pinfu'])).toEqual([]);
  });
  test('3. ドラをオフにすると、ドラを数えない', () => {
    expect(yakuOf('234m567p345s678s8p', [], {}, '7p')).toContain('dora');
    expect(yakuOf('234m567p345s678s8p', ['dora'], {}, '7p')).not.toContain(
      'dora'
    );
  });
  test('4. 大三元をオフにすると、役牌で数える', () => {
    const hand = '555666777z123m9p';
    expect(yakuOf(hand, [])).toContain('daisangen');
    expect(yakuOf(hand, ['daisangen'])).toEqual(
      expect.arrayContaining(['white', 'green', 'red'])
    );
  });
  test('5. ダブル立直をオフにすると、立直になる', () => {
    const yaku = yakuOf('234m567p345s678s8p', ['double-riichi'], {
      riichi: 'double-riichi'
    });
    expect(yaku).toContain('riichi');
    expect(yaku).not.toContain('double-riichi');
  });
  test('国士無双をオフにすると、役なし', () => {
    expect(yakuOf('19m19p19s1234567z', ['kokushi', 'kokushi-13'])).toEqual([]);
  });
});
