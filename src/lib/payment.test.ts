// 仕様: docs/spec/score-calculation.md, docs/spec/refactoring.md#1-点数計算の一元化
import { describe, expect, test } from 'vitest';
import type { Hora } from './hora';
import {
  horaBasePoint,
  horaFu,
  horaHan,
  paymentDetail,
  pointDiffs,
  settle
} from './payment';
import { generateResult } from './result';
import { calculateBasePoint, ceil10, ceil100 } from './score';
import { defaultOptions, defaultRule, defaultTable, input } from './testing';

const base = { continue: 0, deposit: 0, honbaBonus: 100 };

describe('calculateBasePoint', () => {
  test.each([
    // fu, han, roundedMangan, accumlatedYakuman, expected
    [30, 1, false, false, 240],
    [30, 3, false, false, 960],
    [30, 4, false, false, 1920],
    [30, 4, true, false, 2000],
    [60, 3, true, false, 2000],
    [60, 3, false, false, 1920],
    [40, 3, true, false, 1280],
    [40, 4, false, false, 2000],
    [25, 2, false, false, 400],
    [25, 4, true, false, 1600],
    [20, 5, false, false, 2000],
    [30, 6, false, false, 3000],
    [30, 8, false, false, 4000],
    [30, 11, false, false, 6000],
    [30, 13, false, false, 6000],
    [30, 13, false, true, 8000]
  ] as const)(
    '%i符%i飜 切り上げ満貫=%s 数え役満=%s',
    (fu, han, rounded, accum, expected) => {
      expect(calculateBasePoint(fu, han, rounded, accum)).toBe(expected);
    }
  );
});

describe('ceil', () => {
  test('ceil10', () => {
    expect(ceil10(21)).toBe(30);
    expect(ceil10(30)).toBe(30);
  });
  test('ceil100', () => {
    expect(ceil100(7680)).toBe(7700);
    expect(ceil100(7700)).toBe(7700);
  });
});

describe('settle', () => {
  test('子・ロン 30 符 4 飜 → 7700', () => {
    const s = settle(1920, { ...base, by: 'ron', isDealer: false });
    expect(s.total).toBe(7700);
    expect(s.gain).toBe(7700);
  });
  test('子・ロン 満貫', () => {
    expect(settle(2000, { ...base, by: 'ron', isDealer: false }).total).toBe(
      8000
    );
  });
  test('親・ロン 満貫', () => {
    expect(settle(2000, { ...base, by: 'ron', isDealer: true }).total).toBe(
      12000
    );
  });
  test('子・ツモ 満貫 → 2000 · 4000', () => {
    const s = settle(2000, { ...base, by: 'tsumo', isDealer: false });
    expect(s.payers.map(p => [p.role, p.amount, p.count])).toEqual([
      ['non-dealer', 2000, 2],
      ['dealer', 4000, 1]
    ]);
    expect(s.total).toBe(8000);
  });
  test('親・ツモ 満貫 → 4000 オール', () => {
    const s = settle(2000, { ...base, by: 'tsumo', isDealer: true });
    expect(s.payers.map(p => [p.role, p.amount, p.count])).toEqual([
      ['non-dealer', 4000, 3]
    ]);
    expect(s.total).toBe(12000);
  });
  test('親・ツモ 30 符 4 飜、2 本場、供託 1 本', () => {
    const s = settle(1920, {
      by: 'tsumo',
      isDealer: true,
      continue: 2,
      deposit: 1,
      honbaBonus: 100
    });
    expect(s.payers[0]?.amount).toBe(3900);
    expect(s.payers[0]?.bonus).toBe(200);
    expect(s.total).toBe(3900 * 3);
    expect(s.bonusTotal).toBe(600);
    expect(s.depositPoints).toBe(1000);
    expect(s.gain).toBe(3900 * 3 + 600 + 1000);
  });
  test('子・ロン 2 本場（1500 点ルール）', () => {
    const s = settle(2000, {
      by: 'ron',
      isDealer: false,
      continue: 2,
      deposit: 0,
      honbaBonus: 500
    });
    expect(s.payers[0]?.bonus).toBe(3000);
    expect(s.gain).toBe(8000 + 3000);
  });
  test('100 点未満は切り上げる', () => {
    // 基本点 320（20 符 3 飜）、子ツモ → 子 400、親 700
    const s = settle(320, { ...base, by: 'tsumo', isDealer: false });
    expect(s.payers.map(p => p.amount)).toEqual([400, 700]);
  });
});

describe('pointDiffs', () => {
  test('ロン: (支払額 + 本場) × 2 + 供託', () => {
    const s = settle(2000, {
      by: 'ron',
      isDealer: false,
      continue: 1,
      deposit: 2,
      honbaBonus: 100
    });
    expect(pointDiffs(s)).toEqual([
      { role: 'discarder', diff: (8000 + 300) * 2 + 2000 }
    ]);
  });
  test('親のツモ: 子との点差', () => {
    const s = settle(2000, {
      by: 'tsumo',
      isDealer: true,
      continue: 1,
      deposit: 1,
      honbaBonus: 100
    });
    expect(pointDiffs(s)).toEqual([
      { role: 'non-dealer', diff: (4000 + 100) * 4 + 1000 }
    ]);
  });
  test('子のツモ: 子との点差・親との点差', () => {
    const s = settle(2000, {
      by: 'tsumo',
      isDealer: false,
      continue: 1,
      deposit: 1,
      honbaBonus: 100
    });
    expect(pointDiffs(s)).toEqual([
      { role: 'non-dealer', diff: 2000 * 3 + 4000 + 100 * 4 + 1000 },
      { role: 'dealer', diff: 2000 * 2 + 4000 * 2 + 100 * 4 + 1000 }
    ]);
  });
});

describe('horaBasePoint', () => {
  const hora = (hand: string, opts = {}, rule = {}) => {
    const r = generateResult(
      defaultTable(),
      input(hand),
      { ...defaultOptions(), ...opts },
      { ...defaultRule(), ...rule }
    );
    if (r === null || r.type !== 'hora-shanten' || r.info.type !== 'hora')
      throw new Error('not hora');
    return r.info.hora;
  };
  const rule = defaultRule();

  test('役満は 8000 の倍数', () => {
    const h = hora('555666777z12m33p');
    expect(horaBasePoint(h[0] as Hora, rule)).toBe(8000);
  });
  test('ダブル役満は 16000', () => {
    const h = hora(
      '111m222p333s444z5z',
      {},
      { suankoTankiDoubleYakuman: true }
    );
    expect(horaBasePoint(h[0] as Hora, rule)).toBe(16000);
  });
  test('役無しは 0', () => {
    const h = hora('234m234p234s56m77z', {}, {});
    const noYaku = h.find(x => x.yaku.length === 0);
    expect(noYaku).toBeDefined();
    expect(horaBasePoint(noYaku as Hora, rule)).toBe(0);
  });
  test('七対子は 25 符 2 飜 → 基本点 400', () => {
    const h = hora('1133m5577p2288s4z');
    const ron = h.find(x => x.by === 'ron') as Hora;
    expect(horaFu(ron)).toBe(25);
    expect(horaHan(ron)).toBe(2);
    expect(horaBasePoint(ron, rule)).toBe(400);
  });
  test('複合しないルールでは役満の最大値を使う', () => {
    const h = hora('111222333444z5z', {}, {});
    const ron = h.find(x => x.by === 'ron') as Hora;
    expect(horaBasePoint(ron, { ...rule, multipleYakuman: true })).toBe(24000);
    expect(horaBasePoint(ron, { ...rule, multipleYakuman: false })).toBe(8000);
  });
});

// 一元化前に各画面へ直接書かれていた式。新しい実装と全組み合わせで一致することを確認する。
describe('一元化前の式との一致', () => {
  const bases = [
    0, 240, 480, 960, 1280, 1920, 2000, 3000, 4000, 6000, 8000, 16000, 24000
  ];
  for (const base of bases) {
    for (const seat of ['east', 'south'] as const) {
      for (const cont of [0, 1, 3]) {
        for (const deposit of [0, 2]) {
          for (const honbaBonus of [100, 500] as const) {
            test(`base=${base} seat=${seat} continue=${cont} deposit=${deposit} bonus=${honbaBonus}`, () => {
              const isDealer = seat === 'east';
              const ron = settle(base, {
                by: 'ron',
                isDealer,
                continue: cont,
                deposit,
                honbaBonus
              });
              const tsumo = settle(base, {
                by: 'tsumo',
                isDealer,
                continue: cont,
                deposit,
                honbaBonus
              });
              // 結果の一覧（HoraItemSummary）
              const oldRon = ceil100(base * (isDealer ? 6 : 4));
              const oldTsumo = isDealer
                ? ceil100(base * 2) * 3
                : ceil100(base) * 2 + ceil100(base * 2);
              expect(ron.total).toBe(oldRon);
              expect(tsumo.total).toBe(oldTsumo);
              expect(ron.bonusTotal + ron.depositPoints).toBe(
                cont * honbaBonus * 3 + deposit * 1000
              );
              expect(tsumo.bonusTotal + tsumo.depositPoints).toBe(
                cont * honbaBonus * 3 + deposit * 1000
              );
              // 申告の文言
              expect(paymentDetail(ron, isDealer, cont)).toEqual(
                cont > 0
                  ? {
                      key: 'result.ron-detail',
                      params: { a: oldRon, b: oldRon + cont * honbaBonus * 3 }
                    }
                  : null
              );
              expect(paymentDetail(tsumo, isDealer, cont)).toEqual(
                isDealer
                  ? cont === 0
                    ? {
                        key: 'result.tsumo-east-detail',
                        params: { count: ceil100(base * 2) }
                      }
                    : {
                        key: 'result.tsumo-east-continue-detail',
                        params: {
                          a: ceil100(base * 2),
                          b: ceil100(base * 2) + cont * honbaBonus
                        }
                      }
                  : cont === 0
                    ? {
                        key: 'result.tsumo-other-detail',
                        params: { a: ceil100(base), b: ceil100(base * 2) }
                      }
                    : {
                        key: 'result.tsumo-other-continue-detail',
                        params: {
                          a: ceil100(base),
                          b: ceil100(base * 2),
                          c: ceil100(base) + cont * honbaBonus,
                          d: ceil100(base * 2) + cont * honbaBonus
                        }
                      }
              );
              // 点差（PointDiff・得点早見表）
              expect(pointDiffs(ron)).toEqual([
                {
                  role: 'discarder',
                  diff: (oldRon + cont * 3 * honbaBonus) * 2 + 1000 * deposit
                }
              ]);
              const td = pointDiffs(tsumo);
              if (isDealer) {
                expect(td).toEqual([
                  {
                    role: 'non-dealer',
                    diff:
                      (ceil100(base * 2) + cont * honbaBonus) * 4 +
                      1000 * deposit
                  }
                ]);
              } else {
                expect(td).toEqual([
                  {
                    role: 'non-dealer',
                    diff:
                      ceil100(base) * 3 +
                      ceil100(base * 2) +
                      cont * honbaBonus * 4 +
                      1000 * deposit
                  },
                  {
                    role: 'dealer',
                    diff:
                      ceil100(base) * 2 +
                      ceil100(base * 2) * 2 +
                      cont * honbaBonus * 4 +
                      1000 * deposit
                  }
                ]);
              }
            });
          }
        }
      }
    }
  }
});
