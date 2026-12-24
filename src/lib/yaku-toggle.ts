// 通常の役・役満・ドラのオン・オフ。
// 仕様: docs/spec/yaku-toggle.md
import type { Yaku } from './yaku';

export const toggleGroups = {
  normal: [
    'riichi',
    'ippatsu',
    'tsumo',
    'tanyao',
    'pinfu',
    'iipeko',
    'field-wind',
    'seat-wind',
    'white',
    'green',
    'red',
    'rinshan',
    'chankan',
    'haitei',
    'hotei',
    'double-riichi',
    'sanshoku-dojun',
    'sanshoku-doko',
    'ittsu',
    'chanta',
    'chitoitsu',
    'toitoi',
    'sananko',
    'honroto',
    'sankantsu',
    'shosangen',
    'honitsu',
    'junchan',
    'ryampeko',
    'chinitsu'
  ],
  yakuman: [
    'kokushi',
    'kokushi-13',
    'suanko',
    'suanko-tanki',
    'daisangen',
    'tsuiso',
    'shosushi',
    'daisushi',
    'ryuiso',
    'chinroto',
    'sukantsu',
    'churen',
    'pure-churen',
    'tenho',
    'chiho'
  ],
  dora: ['dora', 'ura-dora', 'red-dora', 'nuki-dora']
} as const;

export type ToggleGroup = keyof typeof toggleGroups;
export type ToggleYakuId = (typeof toggleGroups)[ToggleGroup][number];

export const toggleYakuIds: readonly ToggleYakuId[] = [
  ...toggleGroups.normal,
  ...toggleGroups.yakuman,
  ...toggleGroups.dora
];

/** 指定した id を、重複なく、表の順に並べる。 */
export const sortToggleYaku = (ids: readonly unknown[]): ToggleYakuId[] =>
  toggleYakuIds.filter(id => ids.includes(id));

/** オフのときに、代わりに数える役。 */
const fallbacks: { [name: string]: Yaku } = {
  'double-riichi': { type: 'yaku', name: 'riichi', han: 1 },
  ryampeko: { type: 'yaku', name: 'iipeko', han: 1 },
  'kokushi-13': { type: 'yakuman', name: 'kokushi', point: 1 },
  'suanko-tanki': { type: 'yakuman', name: 'suanko', point: 1 },
  'pure-churen': { type: 'yakuman', name: 'churen', point: 1 }
};

/** オフの役を除く（代わりの役がオンなら、置き換える）。 */
// 仕様: docs/spec/yaku-toggle.md#オフにした役の扱い
export const enabledYaku = <T extends Yaku>(
  yaku: readonly T[],
  disabled: readonly string[]
): T[] =>
  yaku.flatMap(y => {
    if (!disabled.includes(y.name)) return [y];
    const alt = fallbacks[y.name];
    return alt !== undefined && !disabled.includes(alt.name) ? [alt as T] : [];
  });
