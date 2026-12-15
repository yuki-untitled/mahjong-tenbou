// 役一覧画面の、載せる役・飜数の表記・牌の例。ルールに合わせて、載せる役と表記を変える。
// 仕様: docs/spec/yaku-list.md
import { type Meld, instantiateMeld } from './input';
import type { Rule } from './rule';
import { type Tile, parseTiles } from './tile';

export const yakuListSections = [
  'han-1',
  'han-2',
  'han-3',
  'han-6',
  'yakuman',
  'dora'
] as const;
export type YakuListSection = (typeof yakuListSections)[number];

/** ダブル役満の設定を持つ、ルールの項目。 */
export type DoubleYakumanKey = keyof Pick<
  Rule,
  | 'kokushi13DoubleYakuman'
  | 'suankoTankiDoubleYakuman'
  | 'daisushiDoubleYakuman'
  | 'pureChurenDoubleYakuman'
  | 'sukantsuDoubleYakuman'
>;

/** 飜数の表記の種類。 */
export type HanSpec =
  /** 鳴いても同じ飜数 */
  | { kind: 'fixed'; han: number }
  /** 門前と鳴きで飜数が違う */
  | { kind: 'kui'; menzen: number; open: number }
  /** 門前のみ（鳴くと成立しない） */
  | { kind: 'menzen-only'; han: number }
  /** ドラ類（1 枚につき 1 飜） */
  | { kind: 'per-tile' }
  /** 役満。`double` のルール項目がオンならダブル役満。 */
  | { kind: 'yakuman'; double?: DoubleYakumanKey }
  /** 緑一色。發なしだけ、ルールでダブル役満になる。 */
  | { kind: 'ryuiso' };

export interface ExampleMeld {
  /** 槓子の牌（`2p` など） */
  tile: string;
  closed: boolean;
}

/** 和了形の例。手牌は和了牌を除いた枚数。 */
export interface YakuExample {
  hand: string;
  melds?: ExampleMeld[];
  hora: string;
  /** 指定がなければロン和了 */
  by?: 'tsumo';
}

export interface YakuListEntry {
  /** 役の名前。点数計算の結果の役の名前（`yaku.<id>`）と同じ。 */
  id: string;
  section: YakuListSection;
  han: HanSpec;
  example?: YakuExample;
}

const fixed = (han: number): HanSpec => ({ kind: 'fixed', han });
const kui = (menzen: number, open: number): HanSpec => ({
  kind: 'kui',
  menzen,
  open
});
const menzenOnly = (han: number): HanSpec => ({ kind: 'menzen-only', han });
const yakuman = (double?: DoubleYakumanKey): HanSpec =>
  double === undefined ? { kind: 'yakuman' } : { kind: 'yakuman', double };

/** 例は、場風が東・自風が南（子）・赤牌なしの条件で成立する。 */
export const yakuListEntries: readonly YakuListEntry[] = [
  // 1 飜
  { id: 'riichi', section: 'han-1', han: menzenOnly(1) },
  { id: 'ippatsu', section: 'han-1', han: menzenOnly(1) },
  { id: 'tsumo', section: 'han-1', han: menzenOnly(1) },
  {
    id: 'tanyao',
    section: 'han-1',
    han: fixed(1),
    example: { hand: '234p456p678s35s88p', hora: '4s' }
  },
  {
    id: 'pinfu',
    section: 'han-1',
    han: menzenOnly(1),
    example: { hand: '234p567p234s67s99p', hora: '8s' }
  },
  {
    id: 'iipeko',
    section: 'han-1',
    han: menzenOnly(1),
    example: { hand: '223344p567s789s9p', hora: '9p' }
  },
  {
    id: 'field-wind',
    section: 'han-1',
    han: fixed(1),
    example: { hand: '111z234p567p345s9p', hora: '9p' }
  },
  {
    id: 'seat-wind',
    section: 'han-1',
    han: fixed(1),
    example: { hand: '222z234p567p345s9p', hora: '9p' }
  },
  {
    id: 'white',
    section: 'han-1',
    han: fixed(1),
    example: { hand: '555z234p567p345s9p', hora: '9p' }
  },
  {
    id: 'green',
    section: 'han-1',
    han: fixed(1),
    example: { hand: '666z234p567p345s9p', hora: '9p' }
  },
  {
    id: 'red',
    section: 'han-1',
    han: fixed(1),
    example: { hand: '777z234p567p345s9p', hora: '9p' }
  },
  { id: 'rinshan', section: 'han-1', han: fixed(1) },
  { id: 'chankan', section: 'han-1', han: fixed(1) },
  { id: 'haitei', section: 'han-1', han: fixed(1) },
  { id: 'hotei', section: 'han-1', han: fixed(1) },
  // 2 飜
  { id: 'double-riichi', section: 'han-2', han: menzenOnly(2) },
  { id: 'open-riichi', section: 'han-2', han: menzenOnly(2) },
  {
    id: 'sanshoku-dojun',
    section: 'han-2',
    han: kui(2, 1),
    example: { hand: '234m234p234s567p8s', hora: '8s' }
  },
  {
    id: 'sanshoku-doko',
    section: 'han-2',
    han: fixed(2),
    example: { hand: '111m111p111s345p9s', hora: '9s' }
  },
  {
    id: 'ittsu',
    section: 'han-2',
    han: kui(2, 1),
    example: { hand: '123456789p234s5s', hora: '5s' }
  },
  {
    id: 'chanta',
    section: 'han-2',
    han: kui(2, 1),
    example: { hand: '123p789p123s999s1z', hora: '1z' }
  },
  {
    id: 'chitoitsu',
    section: 'han-2',
    han: menzenOnly(2),
    example: { hand: '1155p3377s1144z6z', hora: '6z' }
  },
  {
    id: 'toitoi',
    section: 'han-2',
    han: fixed(2),
    example: { hand: '222p444p666s88s77z', hora: '7z' }
  },
  {
    id: 'sananko',
    section: 'han-2',
    han: fixed(2),
    example: { hand: '222p444p666s12s99p', hora: '3s' }
  },
  {
    id: 'honroto',
    section: 'han-2',
    han: fixed(2),
    example: { hand: '111p999p111s99s44z', hora: '4z' }
  },
  {
    id: 'sankantsu',
    section: 'han-2',
    han: fixed(2),
    example: {
      hand: '34s88s',
      melds: [
        { tile: '2p', closed: true },
        { tile: '4p', closed: true },
        { tile: '6p', closed: true }
      ],
      hora: '5s'
    }
  },
  {
    id: 'shosangen',
    section: 'han-2',
    han: fixed(2),
    example: { hand: '555z666z7z234p567p', hora: '7z' }
  },
  // 3 飜
  { id: 'double-open-riichi', section: 'han-3', han: menzenOnly(3) },
  {
    id: 'honitsu',
    section: 'han-3',
    han: kui(3, 2),
    example: { hand: '234p567p777p88p11z', hora: '8p' }
  },
  {
    id: 'junchan',
    section: 'han-3',
    han: kui(3, 2),
    example: { hand: '123p789p123s789s9m', hora: '9m' }
  },
  {
    id: 'ryampeko',
    section: 'han-3',
    han: menzenOnly(3),
    example: { hand: '223344p778899s1z', hora: '1z' }
  },
  // 6 飜
  {
    id: 'chinitsu',
    section: 'han-6',
    han: kui(6, 5),
    example: { hand: '123456789p234p5p', hora: '5p' }
  },
  // 役満
  {
    id: 'kokushi',
    section: 'yakuman',
    han: yakuman(),
    example: { hand: '19m19p19s1234566z', hora: '7z' }
  },
  {
    id: 'kokushi-13',
    section: 'yakuman',
    han: yakuman('kokushi13DoubleYakuman'),
    example: { hand: '19m19p19s1234567z', hora: '5z' }
  },
  {
    id: 'suanko',
    section: 'yakuman',
    han: yakuman(),
    example: { hand: '222p444p666s88s77z', hora: '7z', by: 'tsumo' }
  },
  {
    id: 'suanko-tanki',
    section: 'yakuman',
    han: yakuman('suankoTankiDoubleYakuman'),
    example: { hand: '222p444p666s999s7z', hora: '7z' }
  },
  {
    id: 'daisangen',
    section: 'yakuman',
    han: yakuman(),
    example: { hand: '555z666z777z234p9s', hora: '9s' }
  },
  {
    id: 'tsuiso',
    section: 'yakuman',
    han: yakuman(),
    example: { hand: '111z333z555z66z77z', hora: '6z' }
  },
  {
    id: 'shosushi',
    section: 'yakuman',
    han: yakuman(),
    example: { hand: '111z222z333z44z23p', hora: '4p' }
  },
  {
    id: 'daisushi',
    section: 'yakuman',
    han: yakuman('daisushiDoubleYakuman'),
    example: { hand: '111z222z333z44z99p', hora: '4z' }
  },
  {
    id: 'ryuiso',
    section: 'yakuman',
    han: { kind: 'ryuiso' },
    example: { hand: '234s234s666s888s4s', hora: '4s' }
  },
  {
    id: 'chinroto',
    section: 'yakuman',
    han: yakuman(),
    example: { hand: '111p999p111s99s11m', hora: '1m' }
  },
  {
    id: 'churen',
    section: 'yakuman',
    han: yakuman(),
    example: { hand: '1122345678999p', hora: '1p' }
  },
  {
    id: 'pure-churen',
    section: 'yakuman',
    han: yakuman('pureChurenDoubleYakuman'),
    example: { hand: '1112345678999p', hora: '5p' }
  },
  {
    id: 'sukantsu',
    section: 'yakuman',
    han: yakuman('sukantsuDoubleYakuman'),
    example: {
      hand: '5s',
      melds: [
        { tile: '2p', closed: false },
        { tile: '4p', closed: true },
        { tile: '6p', closed: true },
        { tile: '8s', closed: true }
      ],
      hora: '5s'
    }
  },
  { id: 'tenho', section: 'yakuman', han: yakuman() },
  { id: 'chiho', section: 'yakuman', han: yakuman() },
  { id: 'open-riichi-ron', section: 'yakuman', han: yakuman() },
  // ドラ類
  { id: 'dora', section: 'dora', han: { kind: 'per-tile' } },
  { id: 'ura-dora', section: 'dora', han: { kind: 'per-tile' } },
  { id: 'red-dora', section: 'dora', han: { kind: 'per-tile' } },
  { id: 'nuki-dora', section: 'dora', han: { kind: 'per-tile' } }
];

/** 現在のルールで、一覧に載せる役か。 */
// 仕様: docs/spec/yaku-list.md#ルールで変わる表示
export const isYakuListed = (
  entry: Pick<YakuListEntry, 'id'>,
  rule: Rule
): boolean => {
  switch (entry.id) {
    case 'sanshoku-dojun':
      // 3 人麻雀では、萬子の順子が作れない。
      return rule.players === 4;
    case 'open-riichi':
    case 'double-open-riichi':
    case 'open-riichi-ron':
      return rule.openRiichi;
    case 'nuki-dora':
      return rule.players === 3;
    case 'red-dora':
      return rule.red.m + rule.red.p + rule.red.s > 0;
    default:
      return true;
  }
};

export interface YakuListSectionData {
  section: YakuListSection;
  entries: YakuListEntry[];
}

/** 現在のルールに合わせた、見出しごとの役の一覧。 */
export const yakuListFor = (rule: Rule): YakuListSectionData[] =>
  yakuListSections.map(section => ({
    section,
    entries: yakuListEntries.filter(
      e => e.section === section && isYakuListed(e, rule)
    )
  }));

/** 役の名前の翻訳キー。ほとんどは点数計算の結果の役の名前と同じ。 */
export const yakuNameKey = (id: string): string =>
  id === 'open-riichi-ron' ? 'yaku-list.open-riichi-ron' : `yaku.${id}`;

/** 説明の翻訳キー（表示する順）。ルールによって、説明に文を足したり、差し替えたりする。 */
// 仕様: docs/spec/yaku-list.md#ルールで変わる表示
export const descriptionKeys = (id: string, rule: Rule): string[] => {
  if (id === 'rinshan' && rule.players === 3) {
    return ['yaku-list.desc.rinshan-sanma'];
  }
  const keys = [`yaku-list.desc.${id}`];
  if (id === 'open-riichi-ron' && rule.openRiichiExemptsRiichiDiscarder) {
    keys.push('yaku-list.desc.open-riichi-ron-exempt');
  }
  return keys;
};

/** 和了形の例の牌。 */
export interface ExampleTiles {
  hand: Tile[];
  melds: Tile[][];
  hora: Tile;
}

export const exampleTiles = (example: YakuExample): ExampleTiles => {
  const [hora] = parseTiles(example.hora);
  if (hora === undefined) throw new Error('Empty hora tile');
  return {
    hand: parseTiles(example.hand),
    melds: exampleMelds(example).map(m =>
      instantiateMeld(m, { m: 0, p: 0, s: 0 })
    ),
    hora
  };
};

/** 例の副露（点数計算の入力と同じ形）。 */
export const exampleMelds = (example: YakuExample): Meld[] =>
  (example.melds ?? []).map(m => ({
    type: 'kan',
    tile: parseTiles(m.tile)[0] ?? null,
    closed: m.closed
  }));
