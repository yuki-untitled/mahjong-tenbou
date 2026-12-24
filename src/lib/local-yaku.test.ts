// 仕様: docs/spec/local-yaku.md#受入基準
import { describe, expect, test } from 'vitest';
import type { HandOptions, Meld } from './input';
import { type LocalYakuId, localYakuIds, localYakuTable } from './local-yaku';
import { generateResult } from './result';
import { type Rule, compareRules, createRule, sanitizeRule } from './rule';
import type { Table } from './table';
import {
  ankan,
  chii,
  defaultOptions,
  defaultTable,
  input,
  minkan,
  pon,
  tile
} from './testing';
import { tilesToMpsz } from './tile';

interface Case {
  hand: string;
  hora: string;
  melds?: Meld[];
  by?: 'tsumo' | 'ron';
  options?: Partial<HandOptions>;
  table?: Partial<Table>;
  rule?: Partial<Rule>;
}

/** 指定の和了牌・和了方法で成立する役を、`名前:飜` の形で返す。待ちでなければ null。 */
const yakuOf = (ids: readonly LocalYakuId[], c: Case): string[] | null => {
  const rule = { ...createRule({ localYaku: [...ids] }), ...c.rule };
  const result = generateResult(
    { ...defaultTable(), round: 'east', seat: 'south', ...c.table },
    input(c.hand, c.melds),
    { ...defaultOptions(), ...c.options },
    rule
  );
  if (result?.type !== 'hora-shanten' || result.info.type !== 'hora')
    return null;
  const h = result.info.hora.find(
    h =>
      h.by === (c.by ?? 'ron') &&
      tilesToMpsz([h.horaTile]) === tilesToMpsz([tile(c.hora)])
  );
  if (h === undefined) return null;
  return h.yaku.map(y =>
    y.type === 'yaku' ? `${y.name}:${y.han}` : `${y.name}:y${y.point}`
  );
};

describe('牌の例がある役', () => {
  test.each(
    localYakuIds.flatMap(id => {
      const { example, han } = localYakuTable[id];
      return example === undefined ? [] : [[id, example, han] as const];
    })
  )('%s: 有効にすると表の飜数で成立し、無効なら出ない', (id, example, han) => {
    const expected =
      han.kind === 'yakuman'
        ? `${id}:y1`
        : `${id}:${han.kind === 'kui' ? han.menzen : han.han}`;
    expect(yakuOf([id], example)).toContain(expected);
    expect(
      yakuOf([], example)?.some(y => y.startsWith(`${id}:`)) ?? false
    ).toBe(false);
  });
});

const call = [pon('2p'), pon('5s'), chii('6p')];

/** 状況で決まる役。成立する手と、条件を 1 つ外した手。 */
const situations: [string, LocalYakuId, Case, string, Case][] = [
  [
    '客風三刻（東場の東家）',
    'otakaze-sanko',
    { hand: '222333444z45p99s', hora: '6p', table: { seat: 'east' } },
    'otakaze-sanko:3',
    { hand: '222333444z45p99s', hora: '6p' }
  ],
  [
    '七連宝燈',
    'chiiren-poto',
    { hand: '1112233445566p', hora: '1p' },
    'chiiren-poto:y1',
    { hand: '2345678p222s99p', hora: '2p' }
  ],
  [
    '八連宝燈',
    'paaren-poto',
    { hand: '2223445566777p', hora: '1p' },
    'paaren-poto:y1',
    { hand: '1112233445566p', hora: '1p' }
  ],
  [
    '十三不塔',
    'shisan-puto',
    {
      hand: '19m258p369s12345z',
      hora: '1z',
      by: 'tsumo',
      options: { tenho: true }
    },
    'shisan-puto:y1',
    { hand: '19m258p369s12345z', hora: '1z', by: 'tsumo' }
  ],
  [
    '十三無靠',
    'shisan-uushii',
    {
      hand: '19m258p369s12345z',
      hora: '6z',
      by: 'tsumo',
      options: { tenho: true }
    },
    'shisan-uushii:y1',
    {
      hand: '19m258p369s12345z',
      hora: '2m',
      by: 'tsumo',
      options: { tenho: true }
    }
  ],
  [
    '五筒開花',
    'upin-kaiho',
    {
      hand: '234s678s99s46p',
      melds: [ankan('1z')],
      hora: '5p',
      by: 'tsumo',
      options: { rinshan: true }
    },
    'upin-kaiho:5',
    {
      hand: '234s678s99s46p',
      melds: [ankan('1z')],
      hora: '5p',
      by: 'tsumo'
    }
  ],
  [
    '二索槍槓',
    'ryanzo-chankan',
    { hand: '13s234p567p789p99m', hora: '2s', options: { chankan: true } },
    'ryanzo-chankan:5',
    { hand: '13s234p567p789p99m', hora: '2s' }
  ],
  [
    '一筒摸月',
    'iipin-moyue',
    {
      hand: '23p234s567s789s99m',
      hora: '1p',
      by: 'tsumo',
      options: { haitei: true }
    },
    'iipin-moyue:5',
    { hand: '23p234s567s789s99m', hora: '1p', by: 'tsumo' }
  ],
  [
    '九筒撈魚',
    'chupin-raoyui',
    { hand: '78p234s567s789s99m', hora: '9p', options: { haitei: true } },
    'chupin-raoyui:5',
    { hand: '78p234s567s789s99m', hora: '6p', options: { haitei: true } }
  ],
  [
    '十二落抬',
    'shiaru-raotai',
    { hand: '9s', melds: [...call, minkan('1z')], hora: '9s' },
    'shiaru-raotai:1',
    { hand: '9s', melds: [...call, ankan('1z')], hora: '9s' }
  ],
  [
    '金鶏独立',
    'kinkei-dokuritsu',
    { hand: '1s', melds: [...call, pon('1z')], hora: '1s' },
    'kinkei-dokuritsu:5',
    { hand: '9s', melds: [...call, pon('1z')], hora: '9s' }
  ],
  [
    '独釣寒江雪',
    'dokucho-kankosetsu',
    { hand: '5z', melds: [...call, pon('1z')], hora: '5z' },
    'dokucho-kankosetsu:5',
    { hand: '6z', melds: [...call, pon('1z')], hora: '6z' }
  ],
  [
    '人和',
    'renho',
    { hand: '234m567p345s6799s', hora: '8s', options: { firstTurn: true } },
    'renho:y1',
    {
      hand: '234m567p345s6799s',
      hora: '8s',
      options: { firstTurn: true },
      table: { seat: 'east' }
    }
  ],
  [
    '頭槓和',
    'tokan-ho',
    {
      hand: '234p567p34s88s',
      melds: [ankan('1z')],
      hora: '5s',
      by: 'tsumo',
      options: { firstTurn: true, rinshan: true }
    },
    'tokan-ho:y1',
    {
      hand: '234p567p34s88s',
      melds: [ankan('1z')],
      hora: '5s',
      by: 'tsumo',
      options: { rinshan: true }
    }
  ],
  [
    '槓振り',
    'kanfuri',
    { hand: '234m567p345s6799s', hora: '8s', options: { kanDiscard: true } },
    'kanfuri:1',
    { hand: '234m567p345s6799s', hora: '8s' }
  ],
  [
    '燕返し',
    'tsubame-gaeshi',
    {
      hand: '234m567p345s6799s',
      hora: '8s',
      options: { riichiDiscard: true }
    },
    'tsubame-gaeshi:1',
    { hand: '234m567p345s6799s', hora: '8s' }
  ],
  [
    '連開花',
    'renkaiho',
    {
      hand: '234p34s88s',
      melds: [ankan('1z'), ankan('2z')],
      hora: '5s',
      by: 'tsumo',
      options: { consecutiveKan: true, rinshan: true }
    },
    'renkaiho:2',
    {
      hand: '234p567p34s88s',
      melds: [ankan('1z')],
      hora: '5s',
      by: 'tsumo',
      options: { consecutiveKan: true, rinshan: true }
    }
  ],
  [
    '八連荘',
    'paarenchan',
    { hand: '234m567p345s6799s', hora: '8s', options: { eighthWin: true } },
    'paarenchan:y1',
    { hand: '234m567p345s6799s', hora: '8s' }
  ],
  [
    '破回八連荘',
    'pohoi-paarenchan',
    { hand: '234m567p345s6799s', hora: '8s', options: { renchanBreak: true } },
    'pohoi-paarenchan:y1',
    { hand: '234m567p345s6799s', hora: '8s' }
  ]
];

describe('状況で決まる役', () => {
  test.each(situations)('%s', (_, id, ok, expected, ng) => {
    expect(yakuOf([id], ok)).toContain(expected);
    expect(yakuOf([id], ng)?.some(y => y.startsWith(`${id}:`)) ?? false).toBe(
      false
    );
  });

  test('真似満を除く全ての役に、成立する例がある', () => {
    const covered = new Set<string>([
      ...situations.map(s => s[1]),
      ...localYakuIds.filter(id => localYakuTable[id].example !== undefined)
    ]);
    expect(localYakuIds.filter(id => !covered.has(id))).toEqual(['manemangan']);
    expect(localYakuIds).toHaveLength(60);
  });
});

describe('飜数と複合', () => {
  test('鳴くと下がる役', () => {
    expect(
      yakuOf(['tanhonho'], {
        hand: '444p234s66s88s',
        melds: [pon('2p')],
        hora: '8s'
      })
    ).toContain('tanhonho:2');
  });
  test('大七星は、字一色に代える', () => {
    const y = yakuOf(['daichisei'], { hand: '1122334455667z', hora: '7z' });
    expect(y).toContain('daichisei:y1');
    expect(y).not.toContain('tsuiso:y1');
  });
});

describe('ローカル役縛り', () => {
  const rule = { localYakuShibari: true };
  test('通常の役とドラだけでは、役なし', () => {
    expect(
      yakuOf(['nidoko'], {
        hand: '234m567p345s6799s',
        hora: '8s',
        options: { riichi: 'riichi' },
        rule
      })
    ).toEqual([]);
  });
  test('ローカル役があれば、通常の役も足す', () => {
    const y = yakuOf(['nidoko'], {
      hand: '222p222s456p78s99s',
      hora: '6s',
      options: { riichi: 'riichi' },
      rule
    });
    expect(y).toContain('nidoko:2');
    expect(y).toContain('riichi:1');
  });
  test('通常の役満は、和了できる', () => {
    expect(
      yakuOf([], { hand: '555z666z777z234p9s', hora: '9s', rule })
    ).toContain('daisangen:y1');
  });
  test('数え役満は、縛りを満たさない', () => {
    expect(
      yakuOf([], {
        hand: '2233445566778p',
        hora: '8p',
        options: { riichi: 'riichi' },
        rule: { ...rule, accumlatedYakuman: true }
      })
    ).toEqual([]);
  });
});

describe('ルールの項目', () => {
  test('項目のない保存データは、すべてオフ', () => {
    const r = sanitizeRule({ players: 4 });
    expect(r.localYaku).toEqual([]);
    expect(r.localYakuShibari).toBe(false);
  });
  test('知らない役は捨て、表の順に並べる', () => {
    expect(
      sanitizeRule({ localYaku: ['renho', 'x', 'sanrenko', 'renho'] }).localYaku
    ).toEqual(['sanrenko', 'renho']);
  });
  test('役の違うルールは、別のルール', () => {
    expect(compareRules(createRule(), createRule())).toBe(true);
    expect(
      compareRules(createRule(), createRule({ localYaku: ['renho'] }))
    ).toBe(false);
  });
});
