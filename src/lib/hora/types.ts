import type { Fu } from '../fu';
import type { HandOptions, Input, Meld } from '../input';
import type { Rule } from '../rule';
import type { Table } from '../table';
import type { Tile, TileCounts, TileCountsIndex } from '../tile';
import type { Block } from '../tile/block';
import type { DecomposeResult } from '../tile/shanten';
import type { Yaku, Yakuman } from '../yaku';

export interface MentsuHora {
  type: 'mentsu';
  by: 'tsumo' | 'ron';
  horaTile: Tile;
  melds: Meld[];
  fu: Fu[];
  yaku: Yaku[];
}

export interface SpecialHora {
  /** irregular は、南北戦争などの、面子手でも七対子でもないローカル役の形 */
  type: 'chitoitsu' | 'kokushi' | 'irregular';
  by: 'tsumo' | 'ron';
  horaTile: Tile;
  yaku: Yaku[];
}

export type Hora = MentsuHora | SpecialHora;

/** 面子手（一般形）の 1 つの分解・1 つの和了牌について、役の判定に使う情報。 */
export interface MentsuContext {
  table: Table;
  options: HandOptions;
  rule: Rule;
  input: Input;
  decomposeResult: DecomposeResult;
  /** 待ちの形。単騎のときは和了牌の添字。 */
  tatsu: Block | TileCountsIndex;
  horaTile: Tile;
  /** 手牌の分解結果と副露を合わせた面子・対子の一覧 */
  handAndMeldBlocks: Block[];
  /** 和了牌と副露を含む全ての牌 */
  allTiles: Tile[];
  allTilesCounts: TileCounts;
  /**
   * 抜きドラの北を含む全ての牌。牌の種類で決まる役（断么九・混一色・清一色・混老頭など）と、ドラの数え方に使う。
   * 面子・刻子で決まる役（大四喜など）には使わない。
   */
  typeTiles: Tile[];
  typeTilesCounts: TileCounts;
  /** 待ちを完成させたものを含む、刻子・順子の一覧 */
  allMentsu: { type: 'kotsu' | 'shuntsu'; tile: TileCountsIndex }[];
  head: TileCountsIndex;
  honitsu: 'm' | 'p' | 's' | null;
  chinitsu: 'm' | 'p' | 's' | null;
  menzen: boolean;
}

/** ロン・ツモそれぞれで成立するかを持つ、役または役満。 */
export interface Entry<T extends Yaku> {
  value: T;
  ron: boolean;
  tsumo: boolean;
}
export type YakuEntry = Entry<Extract<Yaku, { type: 'yaku' }>>;
export type YakumanEntry = Entry<Yakuman>;

/** 1 つの役（または関連する数個の役）を判定する関数。 */
export type YakuDetector = (c: MentsuContext) => YakuEntry[];
export type YakumanDetector = (c: MentsuContext) => YakumanEntry[];
