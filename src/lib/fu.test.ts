// 符の値を、手計算した期待値で固定する。
// 仕様: docs/spec/refactoring.md#5-テスト
import { describe, expect, test } from 'vitest';
import type { Meld } from './input';
import { horaFu } from './payment';
import { generateResult } from './result';
import {
  ankan,
  chii,
  defaultOptions,
  defaultRule,
  defaultTable,
  input,
  minkan,
  pon,
  tile
} from './testing';
import { tilesToMpsz } from './tile';

/** 指定した和了牌・和了方法の符。 */
const fuOf = (
  hand: string,
  waiting: string,
  by: 'ron' | 'tsumo',
  melds: Meld[] = [],
  rule: Partial<ReturnType<typeof defaultRule>> = {}
) => {
  const r = generateResult(
    defaultTable(),
    input(hand, melds),
    defaultOptions(),
    { ...defaultRule(), ...rule }
  );
  if (r === null || r.type !== 'hora-shanten' || r.info.type !== 'hora')
    throw new Error('not hora');
  const h = r.info.hora.find(
    x =>
      x.by === by && tilesToMpsz([x.horaTile]) === tilesToMpsz([tile(waiting)])
  );
  if (typeof h === 'undefined') throw new Error('no such hora');
  return horaFu(h);
};

describe('符', () => {
  test('平和: ロン 30 符・ツモ 20 符', () => {
    expect(fuOf('123m456p789s23p44z', '1p', 'ron')).toBe(30);
    expect(fuOf('123m456p789s23p44z', '1p', 'tsumo')).toBe(20);
  });

  test('辺張・東の暗刻（連風牌の刻子は么九牌の暗刻 8 符）', () => {
    // 20 + 暗刻 8 + 辺張 2 (+ 門前ロン 10 / ツモ 2)
    expect(fuOf('12m456p789s55p111z', '3m', 'ron')).toBe(40);
    expect(fuOf('12m456p789s55p111z', '3m', 'tsumo')).toBe(32);
  });

  test('単騎', () => {
    // 20 + 111z の暗刻 8 + 単騎 2 (+ 10 / 2)
    expect(fuOf('123m456p789s1112z', '2z', 'ron')).toBe(40);
    expect(fuOf('123m456p789s1112z', '2z', 'tsumo')).toBe(32);
  });

  test('連風牌の雀頭は、ルールにより 2 符または 4 符', () => {
    // 20 + 雀頭 (2 or 4) (+ 10 / 2)。切り上げ前の合計を返す
    expect(fuOf('123m456p789s23p11z', '1p', 'ron')).toBe(32);
    expect(
      fuOf('123m456p789s23p11z', '1p', 'ron', [], { doubleWindFu: 4 })
    ).toBe(34);
    expect(
      fuOf('123m456p789s23p11z', '1p', 'tsumo', [], { doubleWindFu: 4 })
    ).toBe(26);
  });

  test('槓・ポン: 暗槓の么九牌 32、明槓の么九牌 16、中張牌のポン 2', () => {
    const melds = [ankan('9s'), minkan('1z'), pon('2p')];
    expect(fuOf('23m77p', '1m', 'ron', melds)).toBe(70);
    expect(fuOf('23m77p', '1m', 'tsumo', melds)).toBe(72);
  });

  test('食い平和: ロンは 30 符、ツモは 22 符（20 + ツモ 2）', () => {
    const melds = [chii('1s'), chii('4m')];
    expect(fuOf('23m456p99s', '1m', 'ron', melds)).toBe(30);
    expect(fuOf('23m456p99s', '1m', 'tsumo', melds)).toBe(22);
  });

  test('七対子は 25 符', () => {
    expect(fuOf('1133m5577p2288s4z', '4z', 'ron')).toBe(25);
    expect(fuOf('1133m5577p2288s4z', '4z', 'tsumo')).toBe(25);
  });
});
