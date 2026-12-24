// 役一覧画面の、載せる役・飜数の表記・牌の例。ルールに合わせて、載せる役と表記を変える。
// 仕様: docs/spec/yaku-list.md
import { type Meld, instantiateMeld } from './input';
import {
  type LocalHan,
  isLocalYakuId,
  localYakuIds,
  localYakuTable
} from './local-yaku';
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
/** `local` は、有効なローカル役があるときだけ、最後に出す。仕様: docs/spec/local-yaku.md#表示 */
export type YakuListSection = (typeof yakuListSections)[number] | 'local';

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

const localHanSpec = (han: LocalHan): HanSpec =>
  han.kind === 'yakuman' ? yakuman() : han;

const localEntries: YakuListEntry[] = localYakuIds.map(id => {
  const { han, example } = localYakuTable[id];
  return {
    id,
    section: 'local',
    han: localHanSpec(han),
    ...(example === undefined ? {} : { example })
  };
});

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
  { id: 'nuki-dora', section: 'dora', han: { kind: 'per-tile' } },
  // ローカル役
  ...localEntries
];

/** 現在のルールで、一覧に載せる役か。 */
// 仕様: docs/spec/yaku-list.md#ルールで変わる表示
export const isYakuListed = (
  entry: Pick<YakuListEntry, 'id'>,
  rule: Rule
): boolean => {
  if (isLocalYakuId(entry.id)) {
    return (
      rule.localYaku.includes(entry.id) &&
      !(rule.players === 3 && localYakuTable[entry.id].yonmaOnly)
    );
  }
  // 仕様: docs/spec/yaku-toggle.md#オフにした役の扱い
  if ((rule.disabledYaku as readonly string[]).includes(entry.id)) return false;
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
export const yakuListFor = (rule: Rule): YakuListSectionData[] => {
  const listed = (section: YakuListSection): YakuListSectionData => ({
    section,
    entries: yakuListEntries.filter(
      e => e.section === section && isYakuListed(e, rule)
    )
  });
  const local = listed('local');
  return [
    ...yakuListSections.map(listed),
    ...(local.entries.length > 0 ? [local] : [])
  ];
};

/** 役の名前の翻訳キー。ほとんどは点数計算の結果の役の名前と同じ。 */
export const yakuNameKey = (id: string): string =>
  id === 'open-riichi-ron' ? 'yaku-list.open-riichi-ron' : `yaku.${id}`;

/**
 * 役名の読み（ルビ）。日本語のときだけ使う。`{漢字|カタカナ}` の部分に、ルビを付ける。
 * ルビを除いた文字は、日本語の役名（locales/ja.yml の yaku）と同じ。
 */
// 仕様: docs/spec/yaku-list.md#役名の読み方ルビ
export const yakuReadings: Readonly<Record<string, string>> = {
  riichi: '{立直|リーチ}',
  ippatsu: '{一発|イッパツ}',
  tsumo: '{門前清自摸和|メンゼンツモ}',
  tanyao: '{断么九|タンヤオ}',
  pinfu: '{平和|ピンフ}',
  iipeko: '{一盃口|イーペーコー}',
  'field-wind': '{場風牌|バカゼハイ}',
  'seat-wind': '{自風牌|ジカゼハイ}',
  white: '{白|ハク}',
  green: '{發|ハツ}',
  red: '{中|チュン}',
  rinshan: '{嶺上開花|リンシャンカイホウ}',
  chankan: '{搶槓|チャンカン}',
  haitei: '{海底摸月|ハイテイツモ}',
  hotei: '{河底撈魚|ホウテイロン}',
  'double-riichi': 'ダブル{立直|リーチ}',
  'open-riichi': 'オープン{立直|リーチ}',
  'sanshoku-dojun': '{三色同順|サンショクドウジュン}',
  'sanshoku-doko': '{三色同刻|サンショクドウコウ}',
  ittsu: '{一気通貫|イッキツウカン}',
  chanta: '{混全帯么九|チャンタ}',
  chitoitsu: '{七対子|チートイツ}',
  toitoi: '{対々和|トイトイホー}',
  sananko: '{三暗刻|サンアンコ}',
  honroto: '{混老頭|ホンロウトウ}',
  sankantsu: '{三槓子|サンカンツ}',
  shosangen: '{小三元|ショウサンゲン}',
  'double-open-riichi': '{W|ダブル}オープン{立直|リーチ}',
  honitsu: '{混一色|ホンイツ}',
  junchan: '{純全帯么九|ジュンチャン}',
  ryampeko: '{二盃口|リャンペーコー}',
  chinitsu: '{清一色|チンイツ}',
  kokushi: '{国士無双|コクシムソウ}',
  'kokushi-13': '{国士無双十三面待ち|コクシムソウジュウサンメンマチ}',
  suanko: '{四暗刻|スーアンコ}',
  'suanko-tanki': '{四暗刻単騎待ち|スーアンコタンキ}',
  daisangen: '{大三元|ダイサンゲン}',
  tsuiso: '{字一色|ツーイーソー}',
  shosushi: '{小四喜|ショウスーシー}',
  daisushi: '{大四喜|ダイスーシー}',
  ryuiso: '{緑一色|リューイーソー}',
  chinroto: '{清老頭|チンロウトウ}',
  churen: '{九蓮宝燈|チューレンポートウ}',
  'pure-churen': '{純正九蓮宝燈|ジュンセイチューレンポートウ}',
  sukantsu: '{四槓子|スーカンツ}',
  tenho: '{天和|テンホー}',
  chiho: '{地和|チーホー}',
  'open-riichi-ron': 'オープン{立直|リーチ} (ロン)',
  'ura-dora': '{裏|ウラ}ドラ',
  'red-dora': '{赤|アカ}ドラ',
  'nuki-dora': '{抜き|ヌキ}ドラ'
};

/** 役の読み。読みがない役（名前に漢字がない役）は undefined。 */
export const yakuReading = (id: string): string | undefined =>
  isLocalYakuId(id) ? localYakuTable[id].reading : yakuReadings[id];

export interface NameSegment {
  text: string;
  /** ルビ（カタカナ）。付けない部分は undefined。 */
  ruby?: string;
}

/** `ダブル{立直|リーチ}` のような表記を、ルビ付き・なしの部分に分ける。 */
// 仕様: docs/spec/yaku-list.md#役名の読み方ルビ
export const parseReading = (reading: string): NameSegment[] => {
  const segments: NameSegment[] = [];
  const pattern = /\{([^|{}]+)\|([^|{}]+)\}/g;
  let last = 0;
  for (const m of reading.matchAll(pattern)) {
    const index = m.index ?? 0;
    if (index > last) segments.push({ text: reading.slice(last, index) });
    segments.push({ text: m[1] ?? '', ruby: m[2] ?? '' });
    last = index + m[0].length;
  }
  if (last < reading.length) segments.push({ text: reading.slice(last) });
  return segments;
};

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

/** 「ローカル役」のタブの見出し（飜数）。 */
export const localYakuSections = [
  'han-1',
  'han-2',
  'han-3',
  'han-5',
  'yakuman'
] as const;
export type LocalYakuSection = (typeof localYakuSections)[number];

const localSectionOf = (han: HanSpec): LocalYakuSection => {
  if (han.kind === 'fixed' || han.kind === 'menzen-only')
    return `han-${han.han}` as LocalYakuSection;
  if (han.kind === 'kui') return `han-${han.menzen}` as LocalYakuSection;
  return 'yakuman';
};

/** オン・オフに関係なく、全てのローカル役（オープン立直を含む）を、飜数の見出しごとに返す。 */
// 仕様: docs/spec/local-yaku.md#ローカル役のタブ
export const allLocalYaku = () =>
  localYakuSections.map(section => ({
    section,
    entries: yakuListEntries.filter(
      e =>
        (e.section === 'local' ||
          e.id === 'open-riichi' ||
          e.id === 'double-open-riichi') &&
        localSectionOf(e.han) === section
    )
  }));

/** 現在のルールで、そのローカル役がオンか。 */
export const isLocalYakuOn = (id: string, rule: Rule): boolean =>
  isLocalYakuId(id) ? rule.localYaku.includes(id) : rule.openRiichi;
