// ルール。項目を足すときは、`Rule`・`defaultRule`（と、選択肢のある項目は `allowedValues`）を直す。
// 比較・保存データの検証・プリセットは、これらから導かれる。
// 仕様: docs/spec/refactoring.md#3-ルール項目の定義の集約
import { isRecord } from './util';

export interface Rule {
  red: {
    m: 0 | 1 | 2 | 3 | 4;
    p: 0 | 1 | 2 | 3 | 4;
    s: 0 | 1 | 2 | 3 | 4;
  };
  honbaBonus: 100 | 500;
  roundedMangan: boolean;
  doubleWindFu: 2 | 4;
  accumlatedYakuman: boolean;
  multipleYakuman: boolean;
  kokushi13DoubleYakuman: boolean;
  suankoTankiDoubleYakuman: boolean;
  daisushiDoubleYakuman: boolean;
  pureChurenDoubleYakuman: boolean;
  // 仕様: docs/spec/yakuman-options.md#ルール設定
  noHatsuRyuisoDoubleYakuman: boolean;
  sukantsuDoubleYakuman: boolean;
  /** オープン立直（ローカルルール）を使うか */
  openRiichi: boolean;
  /** 放銃者が立直中のロン和了は、オープン立直を役満にしないか */
  // 仕様: docs/spec/open-riichi.md#放銃者が立直中の扱い
  openRiichiExemptsRiichiDiscarder: boolean;
  /** 人数（3 人麻雀 / 4 人麻雀） */
  players: 3 | 4;
  /** 3 人麻雀のツモ精算。ツモ損: 欠けた 1 人分は受け取れない。北家折半: 欠けた 1 人分を支払者 2 人で折半する。 */
  tsumoSettlement: 'tsumo-loss' | 'north-split';
}

/** 標準のルール（M リーグ）。 */
export const defaultRule: Rule = {
  red: { m: 1, p: 1, s: 1 },
  honbaBonus: 100,
  roundedMangan: true,
  doubleWindFu: 2,
  accumlatedYakuman: false,
  multipleYakuman: true,
  kokushi13DoubleYakuman: false,
  suankoTankiDoubleYakuman: false,
  daisushiDoubleYakuman: false,
  pureChurenDoubleYakuman: false,
  noHatsuRyuisoDoubleYakuman: false,
  sukantsuDoubleYakuman: false,
  openRiichi: false,
  openRiichiExemptsRiichiDiscarder: false,
  players: 4,
  tsumoSettlement: 'tsumo-loss'
};

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

export const isSanma = (rule: Pick<Rule, 'players'>) => rule.players === 3;

/** 項目どうしの整合をとる。3 人麻雀では、赤五萬は存在しない。 */
// 仕様: docs/spec/sanma.md#人数の切り替え
export const normalizeRule = (rule: Rule): Rule =>
  isSanma(rule) && rule.red.m !== 0
    ? { ...rule, red: { ...rule.red, m: 0 } }
    : rule;

/** 人数を切り替えたルールを返す。4 人に戻すとき、赤五萬が 0 枚なら標準の枚数に戻す。 */
// 仕様: docs/spec/sanma.md#人数の切り替え
export const withPlayers = (rule: Rule, players: Rule['players']): Rule =>
  normalizeRule({
    ...rule,
    players,
    red: {
      ...rule.red,
      m: players === 4 && rule.red.m === 0 ? defaultRule.red.m : rule.red.m
    }
  });

/** 標準のルールとの差分から、ルールを作る。 */
export const createRule = (diff: DeepPartial<Rule> = {}): Rule =>
  normalizeRule({
    ...defaultRule,
    ...diff,
    red: { ...defaultRule.red, ...diff.red }
  });

/** 選択肢が決まっている数値の項目の、取りうる値。ここに無い項目は、型だけを検査する。 */
const allowedValues: { [K in keyof Rule]?: readonly unknown[] } = {
  honbaBonus: [100, 500],
  doubleWindFu: [2, 4],
  players: [3, 4],
  tsumoSettlement: ['tsumo-loss', 'north-split']
};
const redCounts = [0, 1, 2, 3, 4];

/** 保存データなど、信頼できない値から、ルールを復元する。欠けた項目・不正な値は、標準のルールで補う。 */
export const sanitizeRule = (
  raw: unknown,
  fallback: Rule = defaultRule
): Rule => {
  if (!isRecord(raw)) return fallback;
  const ret: Record<string, unknown> = {};
  for (const [key, def] of Object.entries(fallback)) {
    const v = raw[key];
    if (key === 'red') {
      const r = isRecord(v) ? v : {};
      ret[key] = Object.fromEntries(
        Object.entries(fallback.red).map(([k, d]) => [
          k,
          redCounts.includes(r[k] as number) ? r[k] : d
        ])
      );
    } else if (typeof v !== typeof def) {
      ret[key] = def;
    } else {
      const allowed = allowedValues[key as keyof Rule];
      ret[key] =
        typeof allowed === 'undefined' || allowed.includes(v) ? v : def;
    }
  }
  return normalizeRule(ret as unknown as Rule);
};

/** 2 つのルールが、全ての項目で等しいか。 */
export const compareRules = (a: Rule, b: Rule): boolean =>
  (Object.keys(defaultRule) as (keyof Rule)[]).every(key =>
    key === 'red'
      ? a.red.m === b.red.m && a.red.p === b.red.p && a.red.s === b.red.s
      : a[key] === b[key]
  );

/** 保存済みルールの中から、現在のルールと同じものの名前を返す。無ければ undefined。 */
export const findRuleName = (
  savedRules: { [name: string]: Rule },
  current: Rule
): string | undefined =>
  Object.entries(savedRules).find(([, r]) => compareRules(r, current))?.[0];

/** 保存済みルールのうち、指定した人数のルールを、名前の昇順で返す。 */
// 仕様: docs/spec/rule-select.md#ルールのタグ4-麻--3-麻
export const rulesForPlayers = (
  savedRules: { [name: string]: Rule },
  players: Rule['players']
): [string, Rule][] =>
  Object.entries(savedRules)
    .filter(([, rule]) => rule.players === players)
    .sort(([a], [b]) => a.localeCompare(b));

/** 標準で保存してあるルール（4 人用 4 つ・3 人用 2 つ）。名前が、保存済みルールの名前になる。 */
// 仕様: docs/spec/sanma.md#プリセット
export const presetRules: { [name: string]: Rule } = {
  'Mリーグ (M.LEAGUE)': createRule(),
  '天鳳 赤あり (Tenhou with red)': createRule({
    roundedMangan: false,
    doubleWindFu: 4,
    accumlatedYakuman: true
  }),
  '天鳳 赤なし (Tenhou without red)': createRule({
    red: { m: 0, p: 0, s: 0 },
    roundedMangan: false,
    doubleWindFu: 4,
    accumlatedYakuman: true
  }),
  '雀魂 -じゃんたま- (Mahjong Soul)': createRule({
    roundedMangan: false,
    doubleWindFu: 4,
    accumlatedYakuman: true,
    kokushi13DoubleYakuman: true,
    suankoTankiDoubleYakuman: true,
    daisushiDoubleYakuman: true,
    pureChurenDoubleYakuman: true
  }),
  '天鳳 三麻 (Tenhou 3-player)': createRule({
    players: 3,
    red: { m: 0, p: 2, s: 1 },
    roundedMangan: false,
    doubleWindFu: 4,
    accumlatedYakuman: true,
    tsumoSettlement: 'tsumo-loss'
  }),
  '雀魂 三麻 (Mahjong Soul 3-player)': createRule({
    players: 3,
    red: { m: 0, p: 2, s: 1 },
    roundedMangan: false,
    doubleWindFu: 4,
    accumlatedYakuman: true,
    kokushi13DoubleYakuman: true,
    suankoTankiDoubleYakuman: true,
    daisushiDoubleYakuman: true,
    pureChurenDoubleYakuman: true,
    tsumoSettlement: 'north-split'
  })
};

/** 人数ごとのデフォルトのルールの名前（保存済みルールの名前）。指定がないときは、標準を使う。 */
// 仕様: docs/spec/default-rules.md
export interface DefaultRuleNames {
  4?: string;
  3?: string;
}

/** 何も指定していないときの、人数ごとのデフォルトのルールの名前。 */
export const standardDefaultRuleNames: Record<Rule['players'], string> = {
  4: 'Mリーグ (M.LEAGUE)',
  3: '雀魂 三麻 (Mahjong Soul 3-player)'
};

/**
 * 人数を切り替えたときに使うルールを決める。
 * 指定したルール → 無ければ、その人数の保存済みルールのうち名前の昇順で先頭 → 1 つもなければ標準のルールの内容（名前なし）。
 */
// 仕様: docs/spec/default-rules.md#指定したルールがないとき
export const resolveDefaultRule = (
  savedRules: { [name: string]: Rule },
  names: DefaultRuleNames,
  players: Rule['players']
): { name: string | undefined; rule: Rule } => {
  const candidates = rulesForPlayers(savedRules, players);
  const wanted = names[players] ?? standardDefaultRuleNames[players];
  const found = candidates.find(([name]) => name === wanted) ?? candidates[0];
  if (found !== undefined) return { name: found[0], rule: found[1] };
  return {
    name: undefined,
    rule: presetRules[standardDefaultRuleNames[players]] as Rule
  };
};
