// 面子手の役満の判定。1 つの関数が 1 つの役満（またはその派生）を判定する。
// 仕様: docs/spec/refactoring.md#2-役判定の分割
import { isOpenRiichiRonYakuman } from '../input';
import {
  type NumberTileCounts,
  type TileCountsIndex,
  tileCountsFirstIndex
} from '../tile';
import { countBy } from '../util';
import type { Yakuman } from '../yaku';
import type { MentsuContext, YakumanDetector, YakumanEntry } from './types';

const entry = (value: Yakuman, ron = true, tsumo = true): YakumanEntry => ({
  value,
  ron,
  tsumo
});

const yakuman = (name: Yakuman['name'], point = 1): Yakuman => ({
  type: 'yakuman',
  name,
  point
});

const countAt = (c: MentsuContext, offsetFromZ: number) =>
  c.allTilesCounts[(tileCountsFirstIndex.z + offsetFromZ) as TileCountsIndex];

/** 四暗刻・四暗刻単騎 */
export const suanko: YakumanDetector = c => {
  if (
    !(
      c.menzen &&
      c.handAndMeldBlocks.every(b => b.type === 'kotsu' || b.type === 'toitsu')
    )
  )
    return [];
  if (typeof c.tatsu === 'number') {
    return [
      entry(yakuman('suanko-tanki', c.rule.suankoTankiDoubleYakuman ? 2 : 1))
    ];
  }
  if (c.tatsu.type === 'toitsu') {
    return [entry(yakuman('suanko'), false, true)];
  }
  return [];
};

export const daisangen: YakumanDetector = c =>
  countAt(c, 4) >= 3 && countAt(c, 5) >= 3 && countAt(c, 6) >= 3
    ? [entry(yakuman('daisangen'))]
    : [];

export const tsuiso: YakumanDetector = c =>
  c.typeTilesCounts.every((n, i) =>
    i < tileCountsFirstIndex.z ? n === 0 : true
  )
    ? [entry(yakuman('tsuiso'))]
    : [];

/** 大四喜・小四喜 */
const suushi: YakumanDetector = c => {
  if (
    countAt(c, 0) >= 3 &&
    countAt(c, 1) >= 3 &&
    countAt(c, 2) >= 3 &&
    countAt(c, 3) >= 3
  ) {
    return [entry(yakuman('daisushi', c.rule.daisushiDoubleYakuman ? 2 : 1))];
  }
  if (
    countAt(c, 0) >= 2 &&
    countAt(c, 1) >= 2 &&
    countAt(c, 2) >= 2 &&
    countAt(c, 3) >= 2
  ) {
    return [entry(yakuman('shosushi'))];
  }
  return [];
};

/** 緑一色。ルールによって、發がないものはダブル役満。 */
// 仕様: docs/spec/yakuman-options.md#数え方
export const ryuiso: YakumanDetector = c => {
  if (
    !c.typeTiles.every(
      t =>
        (t.type === 'z' && t.n === 6) ||
        (t.type === 's' &&
          (t.n === 2 || t.n === 3 || t.n === 4 || t.n === 6 || t.n === 8))
    )
  )
    return [];
  const noHatsu = c.typeTiles.every(t => t.type === 's');
  return [
    entry(
      yakuman('ryuiso', noHatsu && c.rule.noHatsuRyuisoDoubleYakuman ? 2 : 1)
    )
  ];
};

export const chinroto: YakumanDetector = c =>
  c.typeTiles.every(t => t.type !== 'z' && (t.n === 1 || t.n === 9))
    ? [entry(yakuman('chinroto'))]
    : [];

// 仕様: docs/spec/yakuman-options.md#数え方
export const sukantsu: YakumanDetector = c =>
  countBy(c.input.melds, m => m.type === 'kan') === 4
    ? [entry(yakuman('sukantsu', c.rule.sukantsuDoubleYakuman ? 2 : 1))]
    : [];

/** 九蓮宝燈・純正九蓮宝燈 */
export const churen: YakumanDetector = c => {
  if (!(c.input.melds.length === 0 && c.chinitsu !== null)) return [];
  const cc = c.allTilesCounts.slice(
    tileCountsFirstIndex[c.chinitsu],
    tileCountsFirstIndex[c.chinitsu] + 9
  ) as NumberTileCounts;
  if (
    !(
      cc[0] >= 3 &&
      cc[1] >= 1 &&
      cc[2] >= 1 &&
      cc[3] >= 1 &&
      cc[4] >= 1 &&
      cc[5] >= 1 &&
      cc[6] >= 1 &&
      cc[7] >= 1 &&
      cc[8] >= 3
    )
  )
    return [];
  if (c.horaTile.type === 'z') return [];
  // 和了牌を除いた 13 枚が 1112345678999 の形なら純正
  // biome-ignore lint/style/noNonNullAssertion:
  cc[c.horaTile.n - 1]! -= 1;
  const pure =
    cc[0] === 3 &&
    cc[1] === 1 &&
    cc[2] === 1 &&
    cc[3] === 1 &&
    cc[4] === 1 &&
    cc[5] === 1 &&
    cc[6] === 1 &&
    cc[7] === 1 &&
    cc[8] === 3;
  return [
    pure
      ? entry(yakuman('pure-churen', c.rule.pureChurenDoubleYakuman ? 2 : 1))
      : entry(yakuman('churen'))
  ];
};

/** オープン立直へ放銃されたロン和了（オープン立直・Wオープン立直のどちらも役満 1 倍）。 */
// 仕様: docs/spec/open-riichi.md#得点
const openRiichiRon: YakumanDetector = c =>
  c.menzen && isOpenRiichiRonYakuman(c.options, c.rule)
    ? [entry(yakuman('open-riichi-ron'), true, false)]
    : [];

/** 天和・地和（門前でのツモ和了のみ）。親なら天和、子なら地和。 */
export const tenho: YakumanDetector = c =>
  c.input.melds.length === 0 && c.input.nuki === 0 && c.options.tenho
    ? [entry(yakuman(c.table.seat === 'east' ? 'tenho' : 'chiho'), false, true)]
    : [];

/** 天和・地和以外の役満の判定順（出力の並び順になる）。 */
export const yakumanDetectors: YakumanDetector[] = [
  suanko,
  daisangen,
  tsuiso,
  suushi,
  ryuiso,
  chinroto,
  sukantsu,
  churen,
  openRiichiRon
];
