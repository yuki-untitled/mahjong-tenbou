import { isDoubleRiichi, isOpenRiichiRonYakuman, riichiHan } from '../input';
// 面子手の役の判定。1 つの関数が 1 つの役（または関連する数個の役）を判定する。
// 仕様: docs/spec/refactoring.md#2-役判定の分割
import {
  type TileCountsIndex,
  nextIndex,
  tileCountsFirstIndex,
  tileToCountsIndex,
  windTileIndex
} from '../tile';
import { countBy, countGroupBy, sumBy } from '../util';
import type { NormalYaku } from '../yaku';
import type { MentsuContext, YakuDetector, YakuEntry } from './types';

const entry = (
  name: NormalYaku['name'],
  han: number,
  ron = true,
  tsumo = true
): YakuEntry => ({ value: { type: 'yaku', name, han }, ron, tsumo });

const countAt = (c: MentsuContext, index: number) =>
  c.allTilesCounts[index as TileCountsIndex];

const isTerminalOrHonor = (tile: number) =>
  tile >= tileCountsFirstIndex.z || tile % 9 === 0 || tile % 9 === 8;

/** 立直・ダブル立直・オープン立直・Wオープン立直（と一発） */
export const riichi: YakuDetector = c =>
  c.menzen && c.options.riichi !== 'none'
    ? [
        // オープン立直のロン和了が役満（yakuman.ts）になるときは、役としてはツモのみ。
        entry(
          c.options.riichi,
          riichiHan(c.options.riichi),
          !isOpenRiichiRonYakuman(c.options, c.rule),
          true
        ),
        ...(c.options.ippatsu ? [entry('ippatsu', 1)] : [])
      ]
    : [];

/** 門前清自摸和 */
export const tsumo: YakuDetector = c =>
  c.menzen ? [entry('tsumo', 1, false, true)] : [];

export const tanyao: YakuDetector = c =>
  c.typeTiles.every(t => t.type !== 'z' && t.n !== 1 && t.n !== 9)
    ? [entry('tanyao', 1)]
    : [];

export const pinfu: YakuDetector = c => {
  const { tatsu, head, table } = c;
  return c.input.melds.length === 0 &&
    typeof tatsu !== 'number' &&
    tatsu.type === 'ryammen' &&
    c.decomposeResult.blocks.every(
      b =>
        (b.type === 'shuntsu' || b.type === 'ryammen' || b.type === 'toitsu') &&
        head < tileCountsFirstIndex.z + 4 &&
        head !== windTileIndex(table.round) &&
        head !== windTileIndex(table.seat)
    )
    ? [entry('pinfu', 1)]
    : [];
};

/** 同じ順子の組の数。一盃口なら 1、二盃口なら 2。 */
const peko = (c: MentsuContext) =>
  sumBy(
    Object.values(
      countGroupBy(c.allMentsu, m => (m.type === 'shuntsu' ? m.tile : null))
    ),
    n => Math.floor(n / 2)
  );

export const iipeko: YakuDetector = c =>
  c.menzen && peko(c) === 1 ? [entry('iipeko', 1)] : [];

const fieldWind: YakuDetector = c =>
  countAt(c, windTileIndex(c.table.round)) >= 3 ? [entry('field-wind', 1)] : [];

const seatWind: YakuDetector = c =>
  countAt(c, windTileIndex(c.table.seat)) >= 3 ? [entry('seat-wind', 1)] : [];

/** 白・發・中 */
const dragons: YakuDetector = c =>
  ([0, 1, 2] as const).flatMap(i =>
    countAt(c, tileCountsFirstIndex.z + 4 + i) >= 3
      ? [entry((['white', 'green', 'red'] as const)[i], 1)]
      : []
  );

// 仕様: docs/spec/sanma.md#抜きドラ
export const rinshan: YakuDetector = c =>
  (c.input.melds.some(m => m.type === 'kan') || c.input.nuki > 0) &&
  c.options.rinshan
    ? [entry('rinshan', 1, false, true)]
    : [];

export const chankan: YakuDetector = c =>
  c.options.chankan &&
  !isDoubleRiichi(c.options.riichi) &&
  typeof c.tatsu !== 'number' &&
  (c.tatsu.type === 'kanchan' ||
    c.tatsu.type === 'penchan' ||
    c.tatsu.type === 'ryammen')
    ? [entry('chankan', 1, true, false)]
    : [];

/** 海底摸月・河底撈魚 */
export const haitei: YakuDetector = c =>
  c.options.haitei &&
  (isDoubleRiichi(c.options.riichi) ? !c.options.ippatsu : true)
    ? [entry('haitei', 1, false, true), entry('hotei', 1, true, false)]
    : [];

const sanshokuDojun: YakuDetector = c =>
  [0, 1, 2, 3, 4, 5, 6].some(s =>
    [0, 1, 2].every(t =>
      c.allMentsu.some(m => m.type === 'shuntsu' && m.tile === t * 9 + s)
    )
  )
    ? [entry('sanshoku-dojun', c.menzen ? 2 : 1)]
    : [];

const sanshokuDoko: YakuDetector = c =>
  [0, 1, 2, 3, 4, 5, 6, 7, 8].some(s =>
    [0, 1, 2].every(t =>
      c.allMentsu.some(m => m.type === 'kotsu' && m.tile === t * 9 + s)
    )
  )
    ? [entry('sanshoku-doko', 2)]
    : [];

export const ittsu: YakuDetector = c =>
  [0, 1, 2].some(t =>
    [0, 3, 6].every(s =>
      c.allMentsu.some(m => m.type === 'shuntsu' && m.tile === t * 9 + s)
    )
  )
    ? [entry('ittsu', c.menzen ? 2 : 1)]
    : [];

/** 全ての面子と雀頭が么九牌を含み、順子が 1 つ以上ある形（混全帯么九・純全帯么九の共通条件） */
const isChantaShape = (c: MentsuContext) =>
  c.allMentsu.every(
    m =>
      (m.type === 'kotsu' && isTerminalOrHonor(m.tile)) ||
      (m.type === 'shuntsu' && (m.tile % 9 === 0 || m.tile % 9 === 6))
  ) &&
  c.allMentsu.some(m => m.type === 'shuntsu') &&
  isTerminalOrHonor(c.head);

const hasNoHonor = (c: MentsuContext) => c.typeTiles.every(t => t.type !== 'z');

/** 混全帯么九（字牌を含むもの） */
export const chanta: YakuDetector = c =>
  isChantaShape(c) && !hasNoHonor(c) ? [entry('chanta', c.menzen ? 2 : 1)] : [];

/** 純全帯么九（字牌を含まないもの） */
export const junchan: YakuDetector = c =>
  isChantaShape(c) && hasNoHonor(c) ? [entry('junchan', c.menzen ? 3 : 2)] : [];

export const toitoi: YakuDetector = c =>
  c.allMentsu.every(m => m.type === 'kotsu') ? [entry('toitoi', 2)] : [];

/** 三暗刻。ロンで待ちが刻子になる形は、ツモ和了のときだけ成立する。 */
export const sananko: YakuDetector = c => {
  const anko =
    countBy(c.decomposeResult.blocks, b => b.type === 'kotsu') +
    countBy(c.input.melds, m => m.type === 'kan' && m.closed);
  if (anko === 3) return [entry('sananko', 2)];
  if (anko === 2 && typeof c.tatsu !== 'number' && c.tatsu.type === 'toitsu') {
    return [entry('sananko', 2, false, true)];
  }
  return [];
};

export const honroto: YakuDetector = c =>
  c.typeTiles.every(t => t.type === 'z' || t.n === 1 || t.n === 9)
    ? [entry('honroto', 2)]
    : [];

export const sankantsu: YakuDetector = c =>
  countBy(c.input.melds, m => m.type === 'kan') === 3
    ? [entry('sankantsu', 2)]
    : [];

export const shosangen: YakuDetector = c =>
  countAt(c, tileCountsFirstIndex.z + 4) >= 2 &&
  countAt(c, tileCountsFirstIndex.z + 5) >= 2 &&
  countAt(c, tileCountsFirstIndex.z + 6) >= 2
    ? [entry('shosangen', 2)]
    : [];

export const honitsu: YakuDetector = c =>
  c.honitsu !== null ? [entry('honitsu', c.menzen ? 3 : 2)] : [];

export const ryampeko: YakuDetector = c =>
  c.menzen && peko(c) === 2 ? [entry('ryampeko', 3)] : [];

export const chinitsu: YakuDetector = c =>
  c.chinitsu !== null ? [entry('chinitsu', c.menzen ? 6 : 5)] : [];

/** ドラ。抜きドラの北も、ドラ表示牌が指す牌なら通常のドラとして数える。 */
export const dora: YakuDetector = c => {
  const d = sumBy(
    c.input.dora,
    t => c.typeTilesCounts[nextIndex(tileToCountsIndex(t), c.rule.players)] ?? 0
  );
  return d > 0 ? [entry('dora', d)] : [];
};

/** 裏ドラ。立直が成立するとき（立直の役と同じ条件）だけ数える。 */
// 仕様: docs/spec/ura-dora.md#数え方
const uraDora: YakuDetector = c => {
  if (!c.menzen || c.options.riichi === 'none') return [];
  const d = sumBy(
    c.input.uraDora,
    t => c.typeTilesCounts[nextIndex(tileToCountsIndex(t), c.rule.players)] ?? 0
  );
  return d > 0 ? [entry('ura-dora', d)] : [];
};

/** 抜きドラ（北 1 枚につき 1 飜） */
// 仕様: docs/spec/sanma.md#抜きドラ
const nukiDora: YakuDetector = c =>
  c.input.nuki > 0 ? [entry('nuki-dora', c.input.nuki)] : [];

const redDora: YakuDetector = c => {
  const r = countBy(c.allTiles, t => t.type !== 'z' && t.n === 5 && t.red);
  return r > 0 ? [entry('red-dora', r)] : [];
};

/** 役の判定順（出力の並び順になる）。 */
export const yakuDetectors: YakuDetector[] = [
  riichi,
  tsumo,
  tanyao,
  pinfu,
  iipeko,
  fieldWind,
  seatWind,
  dragons,
  rinshan,
  chankan,
  haitei,
  sanshokuDojun,
  sanshokuDoko,
  ittsu,
  chanta,
  toitoi,
  sananko,
  honroto,
  sankantsu,
  shosangen,
  honitsu,
  junchan,
  ryampeko,
  chinitsu,
  dora,
  uraDora,
  redDora,
  nukiDora
];
