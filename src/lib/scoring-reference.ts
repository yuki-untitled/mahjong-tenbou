// 得点早見表の補足: 満貫以上の点数と、符の数え方。
// 仕様: docs/spec/scoring-table-reference.md
import type { Rule } from './rule';
import { ceil100, limitTextKey } from './score';

export interface LimitRow {
  id:
    | 'mangan'
    | 'haneman'
    | 'baiman'
    | 'sambaiman'
    | 'yakuman'
    | 'double'
    | 'triple'
    | 'quadruple'
    | 'quintuple'
    | 'sextuple';
  /** 基本点 */
  base: number;
  /** 名前の翻訳キー（点数計算の結果の呼び名と同じ） */
  nameKey: string;
  /** 条件の翻訳キーと、その変数 */
  condition: { key: string; params: Record<string, number> };
  /** 子のロン和了の点数 */
  child: number;
  /** 親のロン和了の点数 */
  dealer: number;
}

const yakumanTuples = [
  'yakuman',
  'double',
  'triple',
  'quadruple',
  'quintuple',
  'sextuple'
] as const;

/**
 * 満貫以上の点数の行（上から順）。切り上げ満貫・数え役満・役満の複合で、条件の表記と行が変わる。
 * 点数は、点数計算と同じ（ロン: 子は基本点 × 4、親は基本点 × 6。100 点未満は切り上げ）。
 */
// 仕様: docs/spec/scoring-table-reference.md#満貫以上の点数
export const limitRowsFor = (
  rule: Pick<Rule, 'roundedMangan' | 'accumlatedYakuman' | 'multipleYakuman'>
): LimitRow[] => {
  const row = (
    id: LimitRow['id'],
    base: number,
    key: string,
    params: Record<string, number> = {}
  ): LimitRow => ({
    id,
    base,
    nameKey: limitTextKey(base),
    condition: { key: `scoring-reference.cond.${key}`, params },
    child: ceil100(base * 4),
    dealer: ceil100(base * 6)
  });
  const rows: LimitRow[] = [
    row('mangan', 2000, rule.roundedMangan ? 'mangan-rounded' : 'mangan'),
    row('haneman', 3000, 'han-range', { a: 6, b: 7 }),
    row('baiman', 4000, 'han-range', { a: 8, b: 10 }),
    row(
      'sambaiman',
      6000,
      rule.accumlatedYakuman ? 'han-range' : 'gte-han',
      rule.accumlatedYakuman ? { a: 11, b: 12 } : { count: 11 }
    ),
    row(
      'yakuman',
      8000,
      rule.accumlatedYakuman ? 'yakuman-accumulated' : 'yakuman'
    )
  ];
  // 役満の複合がオフのとき、ダブル役満（ルールの設定で成立）までにする。
  yakumanTuples.slice(1).forEach((id, i) => {
    const n = i + 2;
    if (n >= 3 && !rule.multipleYakuman) return;
    rows.push(row(id, 8000 * n, 'multiple', { count: n }));
  });
  return rows;
};

/** 符の数え方の表の行。名前と内容は、ロケールの `scoring-reference.fu.<id>`。 */
export const fuReferenceRows = [
  'base',
  'win',
  'meld-small',
  'meld-large',
  'pair',
  'wait'
] as const;

/** 符の数え方の特例。名前と内容は、ロケールの `scoring-reference.special.<id>`。 */
export const fuSpecialCases = ['chiitoi', 'pinfu-tsumo', 'kui-pinfu'] as const;
