// 精算（支払い・本場・供託・点差）。画面とサーバーの両方が使う。ブラウザ・Node.js の機能に依存しない。
// 仕様: docs/spec/score-calculation.md, docs/spec/sanma.md#点数計算
import type { Rule } from './rule';
import { ceil100 } from './score';
import { sumBy } from './util';

/** ルールから決まる精算の条件（本場の額・人数・ツモ精算）。 */
export const settleRuleParams = (
  rule: Pick<Rule, 'honbaBonus' | 'players' | 'tsumoSettlement'>
): Pick<SettleParams, 'honbaBonus' | 'players' | 'tsumoSettlement'> => ({
  honbaBonus: rule.honbaBonus,
  players: rule.players,
  tsumoSettlement: rule.tsumoSettlement
});

export interface SettleParams {
  by: 'ron' | 'tsumo';
  isDealer: boolean;
  /** 積棒（本場数） */
  continue: number;
  /** 供託の本数 */
  deposit: number;
  /** 本場 1 本あたりの加算額（支払者 1 人あたり） */
  honbaBonus: number;
  /** 人数。省略すると 4 人麻雀。 */
  players?: Rule['players'];
  /** 3 人麻雀のツモ精算。省略するとツモ損。 */
  tsumoSettlement?: Rule['tsumoSettlement'];
}

export interface Payer {
  role: 'discarder' | 'dealer' | 'non-dealer';
  /** 基本点に掛ける倍率 */
  mult: number;
  /** 100 点単位に切り上げる前の支払額 */
  raw: number;
  /** 100 点単位に切り上げた支払額（本場を含まない） */
  amount: number;
  /** この支払者が追加で支払う本場分 */
  bonus: number;
  /** この条件の支払者の人数 */
  count: number;
}

export interface Settlement {
  by: 'ron' | 'tsumo';
  payers: Payer[];
  /** 供託の点数 */
  depositPoints: number;
  /** 本場を除く、受け取る点数の合計 */
  total: number;
  /** 本場による追加分の合計 */
  bonusTotal: number;
  /** 本場と供託を含む、受け取る点数の合計 */
  gain: number;
}

const payer = (
  role: Payer['role'],
  base: number,
  mult: number,
  count: number,
  bonus: number
): Payer => ({
  role,
  mult,
  raw: base * mult,
  amount: ceil100(base * mult),
  bonus,
  count
});

// 仕様: docs/spec/score-calculation.md#支払い, docs/spec/sanma.md#点数計算
export const settle = (base: number, p: SettleParams): Settlement => {
  const players = p.players ?? 4;
  // 本場は、支払者 1 人あたりの額。ロンは放銃者 1 人が、他の全員分を払う。
  const honba = p.continue * p.honbaBonus;
  const split = players === 3 && p.tsumoSettlement === 'north-split';
  const tsumoPayers = (): Payer[] => {
    if (p.isDealer) {
      // 親のツモ。3 人麻雀の北家折半は、欠けた 1 人分（2 倍）を子 2 人で折半する。
      return players === 3
        ? [payer('non-dealer', base, split ? 3 : 2, 2, honba)]
        : [payer('non-dealer', base, 2, 3, honba)];
    }
    // 子のツモ。北家折半は、欠けた 1 人分（子の 1 倍）を親と子で折半する。
    return players === 3
      ? [
          payer('non-dealer', base, split ? 1.5 : 1, 1, honba),
          payer('dealer', base, split ? 2.5 : 2, 1, honba)
        ]
      : [
          payer('non-dealer', base, 1, 2, honba),
          payer('dealer', base, 2, 1, honba)
        ];
  };
  const payers: Payer[] =
    p.by === 'ron'
      ? [payer('discarder', base, p.isDealer ? 6 : 4, 1, honba * (players - 1))]
      : tsumoPayers();
  const total = sumBy(payers, x => x.amount * x.count);
  const bonusTotal = sumBy(payers, x => x.bonus * x.count);
  const depositPoints = p.deposit * 1000;
  return {
    by: p.by,
    payers,
    depositPoints,
    total,
    bonusTotal,
    gain: total + bonusTotal + depositPoints
  };
};

/** 支払者の役割ごとの点差（和了者の受取額 + その支払者の支払額）。 */
// 仕様: docs/spec/score-calculation.md#点差
export const pointDiffs = (
  s: Settlement
): { role: Payer['role']; diff: number }[] =>
  s.payers.map(x => ({ role: x.role, diff: s.gain + x.amount + x.bonus }));

export const findPayer = (s: Settlement, role: Payer['role']): Payer => {
  const found = s.payers.find(x => x.role === role);
  if (typeof found === 'undefined') throw new Error(`No payer: ${role}`);
  return found;
};
