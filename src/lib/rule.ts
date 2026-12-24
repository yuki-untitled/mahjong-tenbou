// ルール。項目を足すときは、`Rule`・`defaultRule`（と、選択肢のある項目は `allowedValues`）を直す。
// 比較・保存データの検証・プリセットは、これらから導かれる。
// 仕様: docs/spec/refactoring.md#3-ルール項目の定義の集約
import { type LocalYakuId, sortLocalYaku } from './local-yaku';
import { isRecord } from './util';
import { type ToggleYakuId, sortToggleYaku } from './yaku-toggle';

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
  // 仕様: docs/spec/yaku-toggle.md#ルールの項目
  /** オフにした通常の役・役満・ドラ。表の順。 */
  disabledYaku: ToggleYakuId[];
  // 仕様: docs/spec/local-yaku.md#ルールの項目
  /** 有効なローカル役（オープン立直を除く）。表の順。 */
  localYaku: LocalYakuId[];
  /** ローカル役縛り（ローカル役か役満がないと和了れない） */
  localYakuShibari: boolean;
  /** 人数（3 人麻雀 / 4 人麻雀） */
  players: 3 | 4;
  /** 3 人麻雀のツモ精算。ツモ損: 欠けた 1 人分は受け取れない。北家折半: 欠けた 1 人分を支払者 2 人で折半する。 */
  tsumoSettlement: 'tsumo-loss' | 'north-split';
  // 対局ルームの精算と終局に使う項目。点数計算には影響しない。
  // 仕様: docs/spec/room-rule.md#ルールの新しい項目
  /** 開始点 */
  startPoints: number;
  /** 返し点 */
  returnPoints: number;
  /** 順位ごとのウマ（1 位から。単位は 1000 点）。人数分で、合計 0。 */
  uma: number[];
  /** ノーテン罰符（場の合計） */
  notenPenalty: number;
  /** トビ終了（持ち点が 0 点未満の人が出たら終局にするか） */
  bustEnds: boolean;
  // 仕様: docs/spec/room-options.md#ルールの新しい項目
  /** 箱下リーチ（持ち点が 1000 点未満でも立直できるか） */
  riichiBelow1000: boolean;
  /** 割れ目（局ごとに決めた席の人の獲得点・支払い点を 2 倍にするか） */
  warime: boolean;
  /** 焼き鳥（点棒）: 終局時に、一度も和了していない人がほかの全員へ払う点数（0 はなし） */
  yakitoriPoints: number;
  /** 焼き鳥（ポイント）: 同じく、払うポイント（0 はなし） */
  yakitoriPt: number;
}

/** 対局の項目。 */
export type RoomFields = Pick<
  Rule,
  | 'startPoints'
  | 'returnPoints'
  | 'uma'
  | 'notenPenalty'
  | 'bustEnds'
  | 'riichiBelow1000'
  | 'warime'
  | 'yakitoriPoints'
  | 'yakitoriPt'
>;

/** 人数ごとの、対局の項目の標準値。 */
// 仕様: docs/spec/room-rule.md#標準値とプリセットの値
export const standardRoomFields: Record<Rule['players'], RoomFields> = {
  4: {
    startPoints: 25000,
    returnPoints: 30000,
    uma: [30, 10, -10, -30],
    notenPenalty: 3000,
    bustEnds: true,
    riichiBelow1000: false,
    warime: false,
    yakitoriPoints: 0,
    yakitoriPt: 0
  },
  3: {
    startPoints: 35000,
    returnPoints: 40000,
    uma: [15, 0, -15],
    notenPenalty: 2000,
    bustEnds: true,
    riichiBelow1000: false,
    warime: false,
    yakitoriPoints: 0,
    yakitoriPt: 0
  }
};

const isInt = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v);
/** 100 点単位で、min 以上 max 以下か。 */
export const isValidPoints = (v: unknown, min: number, max: number): boolean =>
  isInt(v) && v >= min && v <= max && v % 100 === 0;
export const isValidStartPoints = (v: unknown) => isValidPoints(v, 100, 200000);
export const isValidNotenPenalty = (v: unknown) => isValidPoints(v, 0, 10000);
/** 焼き鳥（点棒）。100 点単位、0〜10000。 */
export const isValidYakitoriPoints = isValidNotenPenalty;
/** 焼き鳥（ポイント）。整数、0〜100。 */
export const isValidYakitoriPt = (v: unknown): boolean =>
  isInt(v) && v >= 0 && v <= 100;
/** 人数分の整数（各 −100〜100）で、合計 0 か。 */
export const isValidUma = (v: unknown, players: Rule['players']): boolean =>
  Array.isArray(v) &&
  v.length === players &&
  v.every(u => isInt(u) && u >= -100 && u <= 100) &&
  v.reduce((a: number, b: number) => a + b, 0) === 0;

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
  disabledYaku: [],
  localYaku: [],
  localYakuShibari: false,
  players: 4,
  tsumoSettlement: 'tsumo-loss',
  ...standardRoomFields[4]
};

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

export const isSanma = (rule: Pick<Rule, 'players'>) => rule.players === 3;

/** 項目どうしの整合をとる。3 人麻雀では、赤五萬は存在しない。 */
// 仕様: docs/spec/sanma.md#人数の切り替え
export const normalizeRule = (rule: Rule): Rule =>
  isSanma(rule) && rule.red.m !== 0
    ? { ...rule, red: { ...rule.red, m: 0 } }
    : rule;

/**
 * 人数を切り替えたルールを返す。4 人に戻すとき、赤五萬が 0 枚なら標準の枚数に戻す。
 * 対局の項目（ウマの数など）は、新しい人数の標準値にする。
 */
// 仕様: docs/spec/sanma.md#人数の切り替え
export const withPlayers = (rule: Rule, players: Rule['players']): Rule =>
  normalizeRule({
    ...rule,
    players,
    ...standardRoomFields[players],
    red: {
      ...rule.red,
      m: players === 4 && rule.red.m === 0 ? defaultRule.red.m : rule.red.m
    }
  });

/** 標準のルールとの差分から、ルールを作る。人数が 3 人のときの対局の項目は、3 人の標準値。 */
export const createRule = (
  diff: DeepPartial<Omit<Rule, 'uma'>> & { uma?: number[] } = {}
): Rule =>
  normalizeRule({
    ...defaultRule,
    ...(diff.players === 3 ? standardRoomFields[3] : {}),
    ...diff,
    red: { ...defaultRule.red, ...diff.red }
  } as Rule);

/** 選択肢が決まっている数値の項目の、取りうる値。ここに無い項目は、型だけを検査する。 */
const allowedValues: { [K in keyof Rule]?: readonly unknown[] } = {
  honbaBonus: [100, 500],
  doubleWindFu: [2, 4],
  players: [3, 4],
  tsumoSettlement: ['tsumo-loss', 'north-split']
};
const redCounts = [0, 1, 2, 3, 4];

export const roomFieldKeys: (keyof RoomFields)[] = [
  'startPoints',
  'returnPoints',
  'uma',
  'notenPenalty',
  'bustEnds',
  'riichiBelow1000',
  'warime',
  'yakitoriPoints',
  'yakitoriPt'
];

/** ルールから、対局の項目だけを取り出す。 */
export const roomFieldsOf = (rule: Rule): RoomFields => ({
  startPoints: rule.startPoints,
  returnPoints: rule.returnPoints,
  uma: [...rule.uma],
  notenPenalty: rule.notenPenalty,
  bustEnds: rule.bustEnds,
  riichiBelow1000: rule.riichiBelow1000,
  warime: rule.warime,
  yakitoriPoints: rule.yakitoriPoints,
  yakitoriPt: rule.yakitoriPt
});

/** 保存データなど、信頼できない値から、ルールを復元する。欠けた項目・不正な値は、標準のルールで補う。 */
export const sanitizeRule = (
  raw: unknown,
  fallback: Rule = defaultRule
): Rule => {
  if (!isRecord(raw)) return fallback;
  const ret: Record<string, unknown> = {};
  const players = allowedValues.players?.includes(raw.players)
    ? (raw.players as Rule['players'])
    : fallback.players;
  // 対局の項目が欠けているとき・不正なときは、そのルールの人数の標準値で補う。
  // 仕様: docs/spec/room-rule.md#ルールの新しい項目
  const roomFallback: RoomFields =
    players === fallback.players ? fallback : standardRoomFields[players];
  for (const [key, def] of Object.entries(fallback)) {
    const v = raw[key];
    if (roomFieldKeys.includes(key as keyof RoomFields)) {
      continue;
    }
    if (key === 'red') {
      const r = isRecord(v) ? v : {};
      ret[key] = Object.fromEntries(
        Object.entries(fallback.red).map(([k, d]) => [
          k,
          redCounts.includes(r[k] as number) ? r[k] : d
        ])
      );
    } else if (key === 'disabledYaku') {
      ret[key] = Array.isArray(v) ? sortToggleYaku(v) : def;
    } else if (key === 'localYaku') {
      ret[key] = Array.isArray(v) ? sortLocalYaku(v) : def;
    } else if (typeof v !== typeof def) {
      ret[key] = def;
    } else {
      const allowed = allowedValues[key as keyof Rule];
      ret[key] =
        typeof allowed === 'undefined' || allowed.includes(v) ? v : def;
    }
  }
  const pick = <K extends keyof RoomFields>(
    key: K,
    valid: (v: unknown) => boolean
  ): RoomFields[K] =>
    valid(raw[key]) ? (raw[key] as RoomFields[K]) : roomFallback[key];
  ret.startPoints = pick('startPoints', isValidStartPoints);
  ret.returnPoints = pick('returnPoints', isValidStartPoints);
  ret.uma = pick('uma', v => isValidUma(v, players));
  ret.notenPenalty = pick('notenPenalty', isValidNotenPenalty);
  ret.bustEnds = pick('bustEnds', v => typeof v === 'boolean');
  ret.riichiBelow1000 = pick('riichiBelow1000', v => typeof v === 'boolean');
  ret.warime = pick('warime', v => typeof v === 'boolean');
  ret.yakitoriPoints = pick('yakitoriPoints', isValidYakitoriPoints);
  ret.yakitoriPt = pick('yakitoriPt', isValidYakitoriPt);
  return normalizeRule(ret as unknown as Rule);
};

/** 2 つのルールが、全ての項目で等しいか。 */
export const compareRules = (a: Rule, b: Rule): boolean =>
  (Object.keys(defaultRule) as (keyof Rule)[]).every(key =>
    key === 'red'
      ? a.red.m === b.red.m && a.red.p === b.red.p && a.red.s === b.red.s
      : key === 'uma'
        ? a.uma.length === b.uma.length && a.uma.every((u, i) => u === b.uma[i])
        : key === 'localYaku'
          ? a.localYaku.join() === b.localYaku.join()
          : key === 'disabledYaku'
            ? a.disabledYaku.join() === b.disabledYaku.join()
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
    uma: [20, 10, -10, -20],
    roundedMangan: false,
    doubleWindFu: 4,
    accumlatedYakuman: true
  }),
  '天鳳 赤なし (Tenhou without red)': createRule({
    uma: [20, 10, -10, -20],
    red: { m: 0, p: 0, s: 0 },
    roundedMangan: false,
    doubleWindFu: 4,
    accumlatedYakuman: true
  }),
  '雀魂 -じゃんたま- (Mahjong Soul)': createRule({
    uma: [15, 5, -5, -15],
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
    uma: [20, 0, -20],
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
