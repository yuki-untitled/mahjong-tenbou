import { type LocalYakuId, localYakuIds, localYakuTable } from './local-yaku';

/** ローカル役のうち、役満でないもの・役満のもの。仕様: docs/spec/local-yaku.md */
type LocalIds<K> = {
  [I in LocalYakuId]: (typeof localYakuTable)[I]['han'] extends {
    kind: 'yakuman';
  }
    ? K extends 'yakuman'
      ? I
      : never
    : K extends 'yaku'
      ? I
      : never;
}[LocalYakuId];

const localNames = <K extends 'yaku' | 'yakuman'>(kind: K): LocalIds<K>[] =>
  localYakuIds.filter(
    id => (localYakuTable[id].han.kind === 'yakuman') === (kind === 'yakuman')
  ) as LocalIds<K>[];

export const yakuNames = [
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
  'double-riichi',
  'open-riichi',
  'double-open-riichi',
  'honitsu',
  'junchan',
  'ryampeko',
  'chinitsu',
  'dora',
  'ura-dora',
  'red-dora',
  'nuki-dora',
  ...localNames('yaku')
] as const;

/** ドラ・裏ドラ・赤ドラ・抜きドラ。これらだけのときは、役無しとして扱う。 */
// 仕様: docs/spec/ura-dora.md#数え方
export const isDoraYaku = (name: string): boolean =>
  name === 'dora' ||
  name === 'ura-dora' ||
  name === 'red-dora' ||
  name === 'nuki-dora';

export interface NormalYaku {
  type: 'yaku';
  name: (typeof yakuNames)[number];
  han: number;
}

export const yakumanNames = [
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
  'chiho',
  'open-riichi-ron',
  ...localNames('yakuman')
] as const;

export interface Yakuman {
  type: 'yakuman';
  name: (typeof yakumanNames)[number];
  point: number;
}

export type Yaku = NormalYaku | Yakuman;
