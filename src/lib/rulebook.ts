// ルールブックの「ルール」のタブの内容。
// 仕様: docs/spec/rulebook.md#ルールのタブ
export const rulebookSections = [
  'basic',
  'calls',
  'abortive',
  'other',
  'penalty'
] as const;
export type RulebookSection = (typeof rulebookSections)[number];

/** 説明を切り替える、麻雀の人数。 */
export type RulebookPlayers = 3 | 4;

export interface RulebookEntry {
  id: string;
  section: RulebookSection;
  /** この人数のときだけ表示する。省略したときは、どちらでも表示する。 */
  only?: RulebookPlayers;
  /** 3 人のとき、名前を差し替える。 */
  name3?: true;
  /** 3 人のとき、説明を差し替える。 */
  desc3?: true;
  /** 途中流局のカードの、「欄の表示」。 */
  badge?: 'draw' | 'nagashi';
  /** 「罰則になる行為の例」の項目。 */
  example?: true;
}

// 仕様: docs/spec/rulebook.md#基本的なルール
const basic = [
  { id: 'tiles', desc3: true },
  { id: 'win' },
  { id: 'deal' },
  { id: 'round', desc3: true },
  { id: 'renchan' },
  { id: 'honba' },
  { id: 'riichi-deposit' },
  { id: 'exhaustive', desc3: true },
  { id: 'tenpai' },
  { id: 'menzen' }
] as const;

// 仕様: docs/spec/rulebook.md#鳴き
const calls = [
  { id: 'overview', desc3: true },
  { id: 'pon' },
  { id: 'chii', only: 4 },
  { id: 'nuki', only: 3 },
  { id: 'daiminkan' },
  { id: 'kakan' },
  { id: 'ankan' },
  { id: 'after-kan' },
  { id: 'priority', desc3: true },
  { id: 'kuikae', desc3: true }
] as const;

// 仕様: docs/spec/rulebook.md#途中流局
const abortive = [
  { id: 'nine-kinds', badge: 'draw' },
  { id: 'four-winds', badge: 'draw', only: 4 },
  { id: 'four-kans', badge: 'draw' },
  { id: 'four-riichi', badge: 'draw', only: 4 },
  { id: 'nagashi', badge: 'nagashi' }
] as const;

// 仕様: docs/spec/rulebook.md#その他のルール
const other = [
  { id: 'furiten' },
  { id: 'double-ron', name3: true, desc3: true },
  { id: 'atamahane', desc3: true },
  { id: 'pao' }
] as const;

// 仕様: docs/spec/rulebook.md#チョンボと罰則
const penalty = [
  { id: 'chombo' },
  { id: 'agari-houki' },
  { id: 'fine-1000' }
] as const;
const penaltyExamples = [
  { id: 'ex-mis-ron' },
  { id: 'ex-furiten-ron' },
  { id: 'ex-no-yaku' },
  { id: 'ex-wall' },
  { id: 'ex-noten-riichi' },
  { id: 'ex-wrong-ankan' },
  { id: 'ex-tile-count' },
  { id: 'ex-mis-call', name3: true, desc3: true },
  { id: 'ex-kuikae', desc3: true },
  { id: 'ex-mis-voice' }
] as const;

type Raw = { id: string } & Partial<
  Pick<RulebookEntry, 'only' | 'name3' | 'desc3' | 'badge'>
>;
const entriesOf = (
  section: RulebookSection,
  raws: readonly Raw[],
  example = false
): RulebookEntry[] =>
  raws.map(r => ({ ...r, section, ...(example ? { example: true } : {}) }));

export const rulebookEntries: readonly RulebookEntry[] = [
  ...entriesOf('basic', basic),
  ...entriesOf('calls', calls),
  ...entriesOf('abortive', abortive),
  ...entriesOf('other', other),
  ...entriesOf('penalty', penalty),
  ...entriesOf('penalty', penaltyExamples, true)
];

export interface RulebookSectionData {
  section: RulebookSection;
  entries: RulebookEntry[];
  /** 「罰則になる行為の例」。「チョンボと罰則」だけにある。 */
  examples: RulebookEntry[];
}

const listed = (e: RulebookEntry, players: RulebookPlayers) =>
  e.only === undefined || e.only === players;

/** 人数に合わせて、見出しごとの項目を返す。 */
// 仕様: docs/spec/rulebook.md#人数による表示の違い
export const rulebookFor = (players: RulebookPlayers): RulebookSectionData[] =>
  rulebookSections.map(section => ({
    section,
    entries: rulebookEntries.filter(
      e => e.section === section && e.example !== true && listed(e, players)
    ),
    examples: rulebookEntries.filter(
      e => e.section === section && e.example === true && listed(e, players)
    )
  }));

const variant = (flag: true | undefined, players: RulebookPlayers) =>
  flag === true && players === 3 ? '-3p' : '';

/** 項目の名前の翻訳キー。3 人のときに差し替える項目は、「-3p」の付いたキー。 */
export const rulebookNameKey = (
  e: RulebookEntry,
  players: RulebookPlayers
): string => `rulebook.entry.${e.id}.name${variant(e.name3, players)}`;

/** 項目の説明の翻訳キー。 */
export const rulebookDescKey = (
  e: RulebookEntry,
  players: RulebookPlayers
): string => `rulebook.entry.${e.id}.desc${variant(e.desc3, players)}`;

/**
 * 項目名の読み（ルビ）。日本語のときだけ使う。`{漢字|カタカナ}` の部分に、ルビを付ける。
 * ルビを除いた文字は、日本語の項目名（locales/ja.yml の rulebook.entry）と同じ。
 */
// 仕様: docs/spec/rulebook.md#ルビの一覧
export const rulebookReadings: Readonly<Record<string, string>> = {
  win: '{和了|ホーラ}',
  renchan: '{連荘|レンチャン}',
  honba: '{本場|ホンバ}',
  'riichi-deposit': '立直と{供託|キョウタク}',
  exhaustive: '流局（{荒牌平局|コウハイヘイキョク}）',
  tenpai: '{聴牌|テンパイ}',
  menzen: '{門前|メンゼン}',
  nuki: '{北抜き|キタヌキ}',
  daiminkan: '{大明槓|ダイミンカン}',
  kakan: '{加槓|カカン}',
  ankan: '{暗槓|アンカン}',
  kuikae: '{喰い替え|クイカエ}',
  'nine-kinds': '{九種九牌|キュウシュキュウハイ}',
  'four-winds': '{四風連打|スーフーレンダ}',
  'four-kans': '{四槓流れ|スーカンナガレ}',
  'four-riichi': '{四家立直|スーチャリーチ}',
  nagashi: '{流し満貫|ナガシマンガン}',
  atamahane: '{頭|アタマ}ハネ'
};

/** 項目名の読み。読みがない項目（漢字がない・読みにくくない項目）は undefined。 */
export const rulebookReading = (id: string): string | undefined =>
  rulebookReadings[id];
