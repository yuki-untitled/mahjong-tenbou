// 点数計算（基本点・支払い・本場・供託・点差）。画面はこの結果を表示するだけにする。
// 仕様: docs/spec/score-calculation.md
import { sumOfFu } from './fu';
import type { Hora } from './hora';
import type { Rule } from './rule';
import { calculateBasePoint, ceil10 } from './score';
import { type Settlement, findPayer } from './settlement';
import { sumBy } from './util';

export * from './settlement';

type ScoreRule = Pick<
  Rule,
  'multipleYakuman' | 'roundedMangan' | 'accumlatedYakuman'
>;

const isDoraOnly = (hora: Hora) =>
  hora.yaku.every(
    y => y.name === 'dora' || y.name === 'red-dora' || y.name === 'nuki-dora'
  );

/** 役がドラ・赤ドラだけ（役無し）のとき true。 */
export const hasNoYaku = isDoraOnly;

export const horaHan = (hora: Hora): number =>
  sumBy(hora.yaku, y => (y.type === 'yaku' ? y.han : 0));

/** 符。七対子・国士無双は 25 符として扱う。 */
export const horaFu = (hora: Hora): number =>
  hora.type === 'mentsu' ? sumOfFu(hora.fu) : 25;

/** 和了の基本点。役無しは 0。 */
// 仕様: docs/spec/score-calculation.md#基本点
export const horaBasePoint = (hora: Hora, rule: ScoreRule): number => {
  if (hora.type === 'kokushi' || hora.yaku.some(y => y.type === 'yakuman')) {
    return (
      hora.yaku.reduce((acc, cur) => {
        const p = cur.type === 'yakuman' ? cur.point : 0;
        return rule.multipleYakuman ? acc + p : Math.max(acc, p);
      }, 0) * 8000
    );
  }
  if (isDoraOnly(hora)) return 0;
  return calculateBasePoint(
    horaFu(hora),
    horaHan(hora),
    rule.roundedMangan,
    rule.accumlatedYakuman
  );
};

/** 表示用の符。七対子・国士無双は 25、それ以外は 10 符単位に切り上げる。 */
export const horaDisplayFu = (hora: Hora): number =>
  hora.type === 'mentsu' ? ceil10(sumOfFu(hora.fu)) : 25;

export interface PaymentDetail {
  key: string;
  params: Record<string, number>;
}

/**
 * 点数申告の文言（「8000 は 8600」「2000 · 4000 は 2200 · 4200」など）のキーと値。
 * ロンで本場が 0 のときは、点数だけで十分なので null を返す。
 */
// 仕様: docs/spec/score-calculation.md#本場と供託
export const paymentDetail = (
  s: Settlement,
  isDealer: boolean,
  honbaCount: number
): PaymentDetail | null => {
  if (s.by === 'ron') {
    return honbaCount > 0
      ? {
          key: 'result.ron-detail',
          params: { a: s.total, b: s.total + s.bonusTotal }
        }
      : null;
  }
  if (isDealer) {
    const p = findPayer(s, 'non-dealer');
    return honbaCount === 0
      ? { key: 'result.tsumo-east-detail', params: { count: p.amount } }
      : {
          key: 'result.tsumo-east-continue-detail',
          params: { a: p.amount, b: p.amount + p.bonus }
        };
  }
  const n = findPayer(s, 'non-dealer');
  const d = findPayer(s, 'dealer');
  return honbaCount === 0
    ? { key: 'result.tsumo-other-detail', params: { a: n.amount, b: d.amount } }
    : {
        key: 'result.tsumo-other-continue-detail',
        params: {
          a: n.amount,
          b: d.amount,
          c: n.amount + n.bonus,
          d: d.amount + d.bonus
        }
      };
};
