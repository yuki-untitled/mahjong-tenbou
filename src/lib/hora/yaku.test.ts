// 全ての役・役満について、成立する手と成立しない手の代表例を固定する。
// 仕様: docs/spec/refactoring.md#2-役判定の分割
import { describe, expect, test } from 'vitest';
import type { HandOptions, Meld } from '../input';
import { isLocalYakuId } from '../local-yaku';
import { generateResult } from '../result';
import type { Table } from '../table';
import {
  ankan,
  chii,
  defaultOptions,
  defaultRule,
  defaultTable,
  input,
  minkan,
  pon
} from '../testing';
import { yakuNames, yakumanNames } from '../yaku';

interface Scenario {
  hand: string;
  melds?: Meld[];
  dora?: string;
  uraDora?: string;
  nuki?: number;
  options?: Partial<HandOptions>;
  table?: Partial<Table>;
  rule?: Partial<ReturnType<typeof defaultRule>>;
}

/** 手を評価して、ロン・ツモそれぞれで成立する役の名前の集合を返す。 */
const yakuOf = (s: Scenario) => {
  const result = generateResult(
    { ...defaultTable(), ...s.table },
    input(s.hand, s.melds, s.dora, s.nuki, s.uraDora),
    { ...defaultOptions(), ...s.options },
    { ...defaultRule(), ...s.rule }
  );
  const ron = new Set<string>();
  const tsumo = new Set<string>();
  if (
    result !== null &&
    result.type === 'hora-shanten' &&
    result.info.type === 'hora'
  ) {
    for (const h of result.info.hora) {
      for (const y of h.yaku) (h.by === 'ron' ? ron : tsumo).add(y.name);
    }
  }
  return { ron, tsumo };
};

const base = '234m567p345s6799s';

/** 役名 → 成立する手。ron・tsumo は、成立するはずの和了方法（省略時は両方）。 */
const positive: Record<
  string,
  { s: Scenario; ron?: boolean; tsumo?: boolean }
> = {
  riichi: { s: { hand: base, options: { riichi: 'riichi' } } },
  ippatsu: {
    s: { hand: base, options: { riichi: 'riichi', ippatsu: true } }
  },
  tsumo: { s: { hand: base }, ron: false },
  tanyao: { s: { hand: '234m567m34p567s88s' } },
  pinfu: { s: { hand: base } },
  iipeko: { s: { hand: '112233m456p789s4z' } },
  'field-wind': { s: { hand: '111z123m456p78s99s' } },
  'seat-wind': {
    s: { hand: '222z123m456p78s99s', table: { seat: 'south' } }
  },
  white: { s: { hand: '555z123m456p78s99s' } },
  green: { s: { hand: '666z123m456p78s99s' } },
  red: { s: { hand: '777z123m456p78s99s' } },
  rinshan: {
    s: {
      hand: '234m567p34s88s',
      melds: [minkan('1z')],
      options: { rinshan: true }
    },
    ron: false
  },
  chankan: { s: { hand: base, options: { chankan: true } }, tsumo: false },
  haitei: { s: { hand: base, options: { haitei: true } }, ron: false },
  hotei: { s: { hand: base, options: { haitei: true } }, tsumo: false },
  'sanshoku-dojun': { s: { hand: '234m234p234s56m77z' } },
  'sanshoku-doko': { s: { hand: '555m555p555s56m77z' } },
  ittsu: { s: { hand: '123456789m23p77z' } },
  chanta: { s: { hand: '123789m123p11s77z' } },
  chitoitsu: { s: { hand: '1133m5577p2288s4z' } },
  toitoi: { s: { hand: '222p333s44z55z', melds: [pon('1m')] } },
  // 双碰待ちのロンは、待ちの刻子が明刻になるため三暗刻にならない
  sananko: {
    s: { hand: '222p333s44z55z', melds: [pon('1m')] },
    ron: false
  },
  honroto: { s: { hand: '999p111s11z22z', melds: [pon('1m')] } },
  sankantsu: {
    s: { hand: '23m55p', melds: [ankan('1p'), ankan('2p'), minkan('3s')] }
  },
  shosangen: { s: { hand: '555z66z77z123m456m' } },
  'double-riichi': {
    s: { hand: base, options: { riichi: 'double-riichi' } }
  },
  honitsu: { s: { hand: '123456789m11z22z' } },
  junchan: { s: { hand: '123789m123789p1s' } },
  ryampeko: { s: { hand: '112233m778899p4z' } },
  chinitsu: { s: { hand: '234567m23456m99m' } },
  dora: { s: { hand: base, dora: '1m' } },
  // 裏ドラは、立直しているときだけ数える（仕様: docs/spec/ura-dora.md）
  'ura-dora': {
    s: { hand: base, uraDora: '1m', options: { riichi: 'riichi' } }
  },
  'red-dora': { s: { hand: '234m067p345s6799s' } },
  'nuki-dora': {
    s: { hand: base, nuki: 1, rule: { players: 3 } }
  },
  'open-riichi': {
    s: {
      hand: base,
      options: { riichi: 'open-riichi' },
      rule: { openRiichi: true }
    },
    // ロンは役満（open-riichi-ron）になる
    ron: false
  },
  'double-open-riichi': {
    s: {
      hand: base,
      options: { riichi: 'double-open-riichi' },
      rule: { openRiichi: true }
    },
    ron: false
  },
  // 役満
  kokushi: { s: { hand: '119m19p19s123456z' } },
  'kokushi-13': { s: { hand: '19m19p19s1234567z' } },
  suanko: { s: { hand: '111m222p333s4455z' }, ron: false },
  'suanko-tanki': { s: { hand: '111m222p333s444z5z' } },
  daisangen: { s: { hand: '555666777z12m33p' } },
  tsuiso: { s: { hand: '1122334455667z' } },
  shosushi: { s: { hand: '111222333z44z12m' } },
  daisushi: { s: { hand: '111222333444z5z' } },
  ryuiso: { s: { hand: '234234666888s6z' } },
  chinroto: { s: { hand: '111999m111999p1s' } },
  sukantsu: {
    s: {
      hand: '1m',
      melds: [ankan('1p'), ankan('2p'), minkan('3p'), minkan('4p')]
    }
  },
  churen: { s: { hand: '1122345678999m' } },
  'pure-churen': { s: { hand: '1112345678999m' } },
  tenho: { s: { hand: base, options: { tenho: true } }, ron: false },
  chiho: {
    s: { hand: base, options: { tenho: true }, table: { seat: 'south' } },
    ron: false
  },
  'open-riichi-ron': {
    s: {
      hand: base,
      options: { riichi: 'open-riichi' },
      rule: { openRiichi: true }
    },
    tsumo: false
  }
};

/** 役名 → 成立してはならない手 */
const negative: Record<string, Scenario[]> = {
  riichi: [
    { hand: base },
    // 副露があると立直は成立しない
    {
      hand: '234m567p3s88s',
      melds: [pon('5z')],
      options: { riichi: 'riichi' }
    }
  ],
  ippatsu: [{ hand: base, options: { ippatsu: true } }],
  tsumo: [{ hand: '234m567p34s88s', melds: [chii('1s')] }],
  tanyao: [{ hand: '123m456p789s23p44z' }],
  pinfu: [
    // 嵌張待ち
    { hand: '13m456p789s55p111z' },
    // 雀頭が役牌
    { hand: '123m456p789s23p55z' }
  ],
  iipeko: [{ hand: '123m123p456s789p44z' }],
  'field-wind': [{ hand: '222z123m456p78s99s' }],
  'seat-wind': [{ hand: '222z123m456p78s99s' }],
  white: [{ hand: '666z123m456p78s99s' }],
  green: [{ hand: '555z123m456p78s99s' }],
  red: [{ hand: '555z123m456p78s99s' }],
  rinshan: [{ hand: base, options: { rinshan: true } }],
  chankan: [
    { hand: base },
    { hand: base, options: { chankan: true, riichi: 'double-riichi' } }
  ],
  haitei: [
    { hand: base },
    {
      hand: base,
      options: { haitei: true, riichi: 'double-riichi', ippatsu: true }
    }
  ],
  hotei: [{ hand: base }],
  'sanshoku-dojun': [{ hand: base }],
  'sanshoku-doko': [{ hand: base }],
  ittsu: [{ hand: base }],
  chanta: [
    // 字牌を含まない形は純全帯么九
    { hand: '123789m123789p1s' }
  ],
  chitoitsu: [{ hand: base }],
  toitoi: [{ hand: base }],
  sananko: [{ hand: base }],
  honroto: [{ hand: '123m456p789s23p44z' }],
  sankantsu: [{ hand: base }],
  shosangen: [{ hand: base }],
  'double-riichi': [{ hand: base, options: { riichi: 'riichi' } }],
  honitsu: [
    // 清一色は混一色ではない
    { hand: '234567m23456m99m' }
  ],
  junchan: [{ hand: '123789m123p11s77z' }],
  ryampeko: [{ hand: '112233m456p789s4z' }],
  chinitsu: [{ hand: '123456789m11z22z' }],
  dora: [{ hand: base }],
  'ura-dora': [
    { hand: base },
    // 立直していなければ、裏ドラ表示牌があっても数えない
    { hand: base, uraDora: '1m' }
  ],
  // 待ちが 5 でなければ、赤牌が和了牌になることはない
  'red-dora': [{ hand: '123m456p789s23p44z' }],
  'nuki-dora': [{ hand: base, rule: { players: 3 } }],
  kokushi: [{ hand: base }],
  'kokushi-13': [{ hand: '119m19p19s123456z' }],
  suanko: [
    // ロンでは三暗刻止まり
    { hand: '111m222p333s4455z', rule: {} }
  ],
  'suanko-tanki': [{ hand: '111m222p333s4455z' }],
  daisangen: [{ hand: '555z66z77z123m456m' }],
  tsuiso: [{ hand: base }],
  shosushi: [{ hand: '111222333444z5z' }],
  daisushi: [{ hand: '111222333z44z12m' }],
  ryuiso: [{ hand: base }],
  chinroto: [{ hand: '111m999p111s11z22z' }],
  sukantsu: [
    { hand: '23m55p', melds: [ankan('1p'), ankan('2p'), minkan('3s')] }
  ],
  churen: [{ hand: base }],
  'pure-churen': [{ hand: '1122345678999m' }],
  tenho: [{ hand: base }],
  chiho: [{ hand: base, options: { tenho: true } }],
  'open-riichi': [
    { hand: base, options: { riichi: 'riichi' }, rule: { openRiichi: true } },
    // ルールでオープン立直が無効なら、通常の立直として扱う
    {
      hand: base,
      options: { riichi: 'open-riichi' },
      rule: { openRiichi: false }
    }
  ],
  'double-open-riichi': [
    {
      hand: base,
      options: { riichi: 'open-riichi' },
      rule: { openRiichi: true }
    }
  ],
  'open-riichi-ron': [
    { hand: base, options: { riichi: 'riichi' }, rule: { openRiichi: true } },
    {
      hand: base,
      options: { riichi: 'open-riichi' },
      rule: { openRiichi: false }
    },
    // 副露があるとオープン立直は成立しない
    {
      hand: '234m567p3s88s',
      melds: [pon('5z')],
      options: { riichi: 'open-riichi' },
      rule: { openRiichi: true }
    }
  ]
};

// ローカル役は、local-yaku.test.ts で確かめる。
const all = [...yakuNames, ...yakumanNames].filter(n => !isLocalYakuId(n));

describe('網羅性', () => {
  test('全ての役・役満に、成立する例がある', () => {
    expect(Object.keys(positive).sort()).toEqual([...all].sort());
  });
  test('全ての役・役満に、成立しない例がある', () => {
    expect(Object.keys(negative).sort()).toEqual([...all].sort());
  });
});

describe('成立する', () => {
  test.each(Object.entries(positive))('%s', (name, { s, ron, tsumo }) => {
    const r = yakuOf(s);
    if (ron !== false) expect(r.ron, `${name} ron`).toContain(name);
    if (tsumo !== false) expect(r.tsumo, `${name} tsumo`).toContain(name);
    if (ron === false) expect(r.ron, `${name} ron`).not.toContain(name);
    if (tsumo === false) expect(r.tsumo, `${name} tsumo`).not.toContain(name);
  });
});

describe('成立しない', () => {
  for (const [name, scenarios] of Object.entries(negative)) {
    test.each(scenarios.map((s, i) => [i, s] as const))(
      `${name} #%i`,
      (_, s) => {
        const r = yakuOf(s);
        // 成立しない例では、ロン・ツモのどちらにも現れない。
        // ただし suanko は、ツモでは成立するため、ロンだけを確認する。
        expect(r.ron).not.toContain(name);
        if (name !== 'suanko') expect(r.tsumo).not.toContain(name);
      }
    );
  }
});
