// 仕様: docs/spec/yakuman-options.md#受け入れ条件
import { describe, expect, test } from 'vitest';
import type { Meld } from './input';
import { generateResult } from './result';
import type { Rule } from './rule';
import {
  ankan,
  defaultOptions,
  defaultRule,
  defaultTable,
  input
} from './testing';

/** ツモ和了の、役満の名前と倍数。 */
const yakumanOf = (
  hand: string,
  melds: Meld[],
  rule: Partial<Rule>,
  dora = ''
) => {
  const result = generateResult(
    defaultTable(),
    input(hand, melds, dora),
    defaultOptions(),
    { ...defaultRule(), ...rule }
  );
  if (result?.type !== 'hora-shanten' || result.info.type !== 'hora')
    throw new Error('not hora');
  const hora = result.info.hora.find(h => h.by === 'tsumo');
  if (hora === undefined) throw new Error('no tsumo');
  return Object.fromEntries(
    hora.yaku.flatMap(y => (y.type === 'yakuman' ? [[y.name, y.point]] : []))
  );
};

describe('發なし緑一色', () => {
  const noHatsu = '22233344466688s';
  const withHatsu = '222333444s666z88s';
  const double = { noHatsuRyuisoDoubleYakuman: true };

  test('ダブル役満の設定なら、發なしは 2 倍', () => {
    expect(yakumanOf(noHatsu, [], double).ryuiso).toBe(2);
  });
  test('發を含めば 1 倍', () => {
    expect(yakumanOf(withHatsu, [], double).ryuiso).toBe(1);
  });
  test('ドラ表示牌の發は、發を含むと扱わない', () => {
    expect(yakumanOf(noHatsu, [], double, '6z').ryuiso).toBe(2);
  });
  test('役満の設定なら、發なしも 1 倍', () => {
    expect(yakumanOf(noHatsu, [], {}).ryuiso).toBe(1);
  });
});

describe('四槓子', () => {
  const winds = ['1z', '2z', '3z', '4z'].map(ankan);
  const doubles = {
    daisushiDoubleYakuman: true,
    suankoTankiDoubleYakuman: true
  };
  const total = (y: Record<string, number>) =>
    Object.values(y).reduce((a, b) => a + b, 0);

  test('ダブル役満の設定なら 2 倍で、合計 7 倍', () => {
    const y = yakumanOf('55z', winds, {
      ...doubles,
      sukantsuDoubleYakuman: true
    });
    expect(y.sukantsu).toBe(2);
    expect(total(y)).toBe(7);
  });
  test('役満の設定なら 1 倍で、合計 6 倍', () => {
    const y = yakumanOf('55z', winds, doubles);
    expect(y.sukantsu).toBe(1);
    expect(total(y)).toBe(6);
  });
});
