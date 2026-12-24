import type { LocalYakuId } from './local-yaku';
import type { Rule } from './rule';
import { type NumberTile, type Tile, isTileInGame } from './tile';

export interface Pon {
  type: 'pon';
  tile: Tile | null;
}

export interface Chii {
  type: 'chii';
  tile: NumberTile | null;
  includeRed: boolean;
}

export interface Kan {
  type: 'kan';
  tile: Tile | null;
  closed: boolean;
}

export type Meld = Pon | Chii | Kan;

export interface Input {
  hand: Tile[];
  melds: Meld[];
  dora: Tile[];
  /** 裏ドラ表示牌。立直が成立するときだけ数える。 */
  // 仕様: docs/spec/ura-dora.md#数え方
  uraDora: Tile[];
  /** 抜きドラ（北）の枚数。3 人麻雀のみ。 */
  nuki: number;
}

export const northTile: Tile = { type: 'z', n: 4 };

export const instantiateMeld = (meld: Meld, red: Rule['red']): Tile[] => {
  const { type, tile } = meld;
  if (tile === null) return [];

  switch (type) {
    case 'pon':
      if (tile.type !== 'z' && tile.n === 5) {
        const r = red[tile.type];
        return [
          ...[
            ...Array(tile.red ? Math.max(0, 4 - r - 1) : Math.min(3, 4 - r))
          ].map(() => ({ ...tile, red: false })),
          ...[...Array(tile.red ? Math.min(3, r) : Math.max(0, r - 1))].map(
            () => ({ ...tile, red: true })
          )
        ];
      }
      return [...Array(3)].map(() => tile);
    case 'chii': {
      if (tile.n >= 8) throw new Error();
      const r =
        (meld.includeRed && red[tile.type] >= 1) || red[tile.type] === 4;
      return [
        tile,
        tile.n + 1 === 5
          ? { ...tile, n: 5, red: r }
          : ({ ...tile, n: tile.n + 1 } as NumberTile),
        (tile.n + 2 === 5
          ? { ...tile, n: 5, red: r }
          : { ...tile, n: tile.n + 2 }) as NumberTile
      ];
    }
    case 'kan':
      if (tile.type !== 'z' && tile.n === 5) {
        const r = red[tile.type];
        return [
          ...[...Array(4 - r)].map(() => ({ ...tile, red: false })),
          ...[...Array(r)].map(() => ({ ...tile, red: true }))
        ];
      }
      return [...Array(4)].map(() => tile);
  }
};

export type InputFocus =
  | { type: 'hand' }
  | { type: 'dora' }
  | { type: 'ura-dora' }
  | { type: 'meld'; i: number };

export const riichiKinds = [
  'none',
  'riichi',
  'double-riichi',
  'open-riichi',
  'double-open-riichi'
] as const;
export type Riichi = (typeof riichiKinds)[number];

/** 通常の立直（オープンでない）の種類。オープン立直を選べないルールでの読み替えに使う。 */
export const closedRiichiKinds = ['none', 'riichi', 'double-riichi'] as const;

export const isDoubleRiichi = (r: Riichi) =>
  r === 'double-riichi' || r === 'double-open-riichi';
export const isOpenRiichi = (r: Riichi) =>
  r === 'open-riichi' || r === 'double-open-riichi';
/** 立直の種類ごとの、ツモ和了での飜数。立直 1・ダブル立直 2・オープン立直 2・Wオープン立直 3。 */
// 仕様: docs/spec/open-riichi.md#得点
export const riichiHan = (r: Exclude<Riichi, 'none'>) =>
  (isDoubleRiichi(r) ? 2 : 1) + (isOpenRiichi(r) ? 1 : 0);

/** オープン立直のロン和了が、役満になるか。 */
// 仕様: docs/spec/open-riichi.md#放銃者が立直中の扱い
export const isOpenRiichiRonYakuman = (
  options: Pick<HandOptions, 'riichi' | 'discarderRiichi'>,
  rule: { openRiichiExemptsRiichiDiscarder: boolean }
) =>
  isOpenRiichi(options.riichi) &&
  !(rule.openRiichiExemptsRiichiDiscarder && options.discarderRiichi);

/**
 * 手役オプションを、ルールと入力に合わせる。
 * - ルールでオープン立直が無効なとき、オープン立直を通常の立直に読み替える。
 * - 抜きドラがあるとき、天和・地和は選べない。
 */
// 仕様: docs/spec/open-riichi.md#ルール設定, docs/spec/sanma.md#抜きドラ
export const normalizeHandOptions = (
  options: HandOptions,
  rule: { openRiichi: boolean; localYaku?: readonly LocalYakuId[] },
  nuki = 0
): HandOptions => {
  const riichi =
    rule.openRiichi || !isOpenRiichi(options.riichi)
      ? options.riichi
      : isDoubleRiichi(options.riichi)
        ? 'double-riichi'
        : 'riichi';
  const tenho = nuki > 0 ? false : options.tenho;
  // 無効なローカル役の指定は、外す。仕様: docs/spec/local-yaku.md#状況で決まる役画面で指定するもの
  const off = localOptionKeys.filter(
    key =>
      options[key] &&
      !localOptionYaku[key].some(id => rule.localYaku?.includes(id))
  );
  return riichi === options.riichi &&
    tenho === options.tenho &&
    off.length === 0
    ? options
    : {
        ...options,
        riichi,
        tenho,
        ...Object.fromEntries(off.map(key => [key, false]))
      };
};

export interface HandOptions {
  riichi: Riichi;
  ippatsu: boolean;
  rinshan: boolean;
  chankan: boolean;
  haitei: boolean;
  tenho: boolean;
  /** 放銃者が立直中か。オープン立直のロン和了の扱いにだけ使う。 */
  discarderRiichi: boolean;
  // ローカル役の指定。仕様: docs/spec/local-yaku.md#状況で決まる役画面で指定するもの
  /** 第 1 巡（人和・頭槓和） */
  firstTurn: boolean;
  /** 槓の直後の打牌でロン（槓振り） */
  kanDiscard: boolean;
  /** 立直の宣言牌でロン（燕返し） */
  riichiDiscard: boolean;
  /** 連続の槓のあとの嶺上ツモ（連開花） */
  consecutiveKan: boolean;
  /** 8 連続目の和了（八連荘） */
  eighthWin: boolean;
  /** 八連荘を阻止する和了（破回八連荘） */
  renchanBreak: boolean;
}

/** ローカル役の指定と、その指定を使う役。どれかが有効なときだけ、指定できる。 */
export const localOptionYaku = {
  firstTurn: ['renho', 'tokan-ho'],
  kanDiscard: ['kanfuri'],
  riichiDiscard: ['tsubame-gaeshi'],
  consecutiveKan: ['renkaiho'],
  eighthWin: ['paarenchan'],
  renchanBreak: ['pohoi-paarenchan']
} as const satisfies { [K in keyof HandOptions]?: readonly LocalYakuId[] };

export type LocalOptionKey = keyof typeof localOptionYaku;

export const localOptionKeys = Object.keys(localOptionYaku) as LocalOptionKey[];

/** ドラ表示牌・裏ドラ表示牌が、それぞれ入力できる枚数の上限。 */
// 仕様: docs/spec/ura-dora.md#入力
export const doraLimit = 5;

/** 抜きドラの牌（北）の一覧。 */
export const nukiTiles = (nuki: number): Tile[] =>
  Array.from({ length: nuki }, () => northTile);

/** 入力されている全ての牌（手牌・副露・ドラ表示牌・裏ドラ表示牌・抜きドラ）。枚数の上限の判定に使う。 */
export const usedTiles = (input: Input, red: Rule['red']): Tile[] => [
  ...input.hand,
  ...input.melds.flatMap(meld => instantiateMeld(meld, red)),
  ...input.dora,
  ...input.uraDora,
  ...nukiTiles(input.nuki)
];

/** 入力が、ルールで使えない牌（3 人麻雀の 2 萬〜8 萬）やチーを含むか。 */
// 仕様: docs/spec/sanma.md#人数の切り替え
export const inputConflictsWithRule = (
  input: Input,
  rule: Pick<Rule, 'red' | 'players'>
): boolean =>
  rule.players === 3 &&
  (input.melds.some(m => m.type === 'chii') ||
    usedTiles(input, rule.red).some(t => !isTileInGame(rule.players, t)));
