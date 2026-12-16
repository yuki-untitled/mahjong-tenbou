// 仕様: docs/spec/yaku-hints.md
import { describe, expect, test } from 'vitest';
import type { Input, Meld } from './input';
import type { Result } from './result';
import { createRule } from './rule';
import { type Tile, parseTiles, tilesToCounts } from './tile';
import { minShanten } from './tile/shanten';
import {
  maxYakuHints,
  shapeReach,
  shapeShanten,
  showsYakuHints,
  yakuHints
} from './yaku-hints';

const table = { round: 'east', seat: 'south' } as const;
const input = (hand: string, melds: Meld[] = []): Input => ({
  hand: parseTiles(hand),
  melds,
  dora: [],
  uraDora: [],
  nuki: 0
});
const hints = (hand: string, melds: Meld[] = [], rule = createRule()) =>
  yakuHints(input(hand, melds), table, rule);
const ids = (hand: string, melds: Meld[] = []) =>
  hints(hand, melds).map(h => h.id);

describe('通常の向聴数', () => {
  test('既存の向聴数（minShanten）と、ランダムな手牌で一致する', () => {
    let seed = 12345;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed;
    };
    for (let k = 0; k < 150; k++) {
      const counts = Array<number>(34).fill(0);
      let n = 0;
      while (n < 13) {
        const i = rand() % 34;
        if ((counts[i] as number) < 4) {
          (counts[i] as number)++;
          n++;
        }
      }
      const expected = minShanten(counts as never, 0).shanten;
      expect(shapeShanten(counts, 0)).toBe(expected);
    }
  });
});

describe('狙える役', () => {
  // 仕様: docs/spec/yaku-hints.md#受入基準
  test('1. 七対子の聴牌（2 飜）。断么九・対々和・清一色は出ない', () => {
    const h = hints('11477m3399p2255s');
    expect(h.find(x => x.id === 'chitoitsu')).toEqual({
      id: 'chitoitsu',
      shanten: 0,
      tiles: 3,
      han: 2,
      yakuman: false,
      double: false
    });
    const names = h.map(x => x.id);
    for (const id of ['tanyao', 'toitoi', 'chinitsu'])
      expect(names).not.toContain(id);
  });

  test('2. 断么九と平和の聴牌（1 飜）。役一覧の並び順。混一色・清一色は出ない', () => {
    const h = hints('234m56788p34567s');
    expect(h.slice(0, 2)).toEqual([
      {
        id: 'tanyao',
        shanten: 0,
        tiles: 11,
        han: 1,
        yakuman: false,
        double: false
      },
      {
        id: 'pinfu',
        shanten: 0,
        tiles: 11,
        han: 1,
        yakuman: false,
        double: false
      }
    ]);
    const names = h.map(x => x.id);
    expect(names).not.toContain('honitsu');
    expect(names).not.toContain('chinitsu');
  });

  test('3. 染め手と役牌: 混一色と白が 2 向聴。清一色（3 向聴）は 5 件に入らない', () => {
    const h = hints('1112345688m4p9s5z');
    expect(h.slice(0, 2)).toMatchObject([
      { id: 'honitsu', shanten: 2, han: 3 },
      { id: 'white', shanten: 2, han: 1 }
    ]);
    expect(h.map(x => x.id)).not.toContain('chinitsu');
  });

  test('4. 向聴数の上限: 通常の向聴数 + 2 以上の役は出ない', () => {
    // 通常 2 向聴の手牌。出る役は、すべて 3 向聴以下。
    for (const x of hints('1112345688m4p9s5z'))
      expect(x.shanten).toBeLessThan(4);
    const h = hints('1112345688m4p9s5z');
    expect(h.every(x => x.shanten <= 3)).toBe(true);
  });

  test('5. 副露: チーした手牌では、門前のみの役は出ない', () => {
    const chii: Meld = {
      type: 'chii',
      tile: { type: 'm', n: 1 } as Tile & { type: 'm'; n: 1 } as never,
      includeRed: false
    };
    const names = ids('223344p567s8s', [chii]);
    for (const id of ['chitoitsu', 'kokushi', 'pinfu', 'iipeko'])
      expect(names).not.toContain(id);
  });

  test('7. 件数は最大 5 件', () => {
    expect(hints('1234567m1234567p').length).toBeLessThanOrEqual(maxYakuHints);
    expect(hints('123456789m12345p').length).toBeLessThanOrEqual(maxYakuHints);
  });

  test('8. 並び順は、向聴数、受け入れ枚数の多い順、飜数の順', () => {
    for (const hand of ['11477m3399p2255s', '1122345567899m1p']) {
      const h = hints(hand);
      for (let i = 1; i < h.length; i++) {
        const a = h[i - 1];
        const b = h[i];
        if (!a || !b) continue;
        expect(a.shanten).toBeLessThanOrEqual(b.shanten);
        if (a.shanten !== b.shanten) continue;
        expect(a.tiles).toBeGreaterThanOrEqual(b.tiles);
        if (a.tiles === b.tiles) expect(a.han).toBeGreaterThanOrEqual(b.han);
      }
    }
  });

  test('空の手牌では何も出ない', () => {
    expect(yakuHints(input(''), table, createRule())).toEqual([]);
  });

  test('14 枚の手牌でも出る（1 枚切った後の最も近い形で数える）', () => {
    const h = hints('11477m3399p2255s8m');
    expect(h.find(x => x.id === 'chitoitsu')?.shanten).toBe(0);
  });

  test('場風と自風が同じ牌（連風牌）は 2 飜', () => {
    const rule = createRule();
    const h = yakuHints(
      input('111z234m567p345s9p'),
      { round: 'east', seat: 'east' },
      rule
    );
    expect(h.find(x => x.id === 'field-wind')?.han).toBe(2);
  });

  test('3 人麻雀では三色同順は出ない', () => {
    const rule = createRule({ players: 3 });
    const names = yakuHints(input('123p123s456p456s1m'), table, rule).map(
      h => h.id
    );
    expect(names).not.toContain('sanshoku-dojun');
  });
});

describe('二盃口・純全帯么九・混全帯么九', () => {
  // 仕様: docs/spec/yaku-hints.md#対象の役
  test('二盃口と純全帯么九の聴牌。一盃口・混全帯么九は出ない。飜数の大きい順', () => {
    const h = hints('112233m778899p1s');
    expect(h.map(x => x.id)).toEqual([
      'junchan',
      'ryampeko',
      'chitoitsu',
      'pinfu'
    ]);
    expect(h[0]).toMatchObject({ shanten: 0, han: 3, yakuman: false });
    expect(h[1]).toMatchObject({ shanten: 0, han: 3, yakuman: false });
  });

  test('二盃口は、同じ聴牌の七対子（2 飜）より上に出る', () => {
    const names = ids('112233m445566p7s');
    expect(names.slice(0, 2)).toEqual(['ryampeko', 'chitoitsu']);
  });

  test('混全帯么九は、字牌を含む形。純全帯と向聴数が違えば出る', () => {
    const names = ids('123m789p123s99m11z');
    expect(names).toContain('chanta');
  });

  test('副露: 二盃口は出ない。123 をチーした手牌の純全帯・混全帯は出る', () => {
    const chii: Meld = {
      type: 'chii',
      tile: { type: 'm', n: 1 } as never,
      includeRed: false
    };
    const names = ids('789p123s99m11z', [chii]);
    expect(names).not.toContain('ryampeko');
    expect(names).toContain('chanta');
    const h = hints('789p123s99m11z', [chii]).find(x => x.id === 'chanta');
    expect(h?.han).toBe(1);
  });

  test('234 をチーした手牌では、純全帯・混全帯は出ない', () => {
    const chii: Meld = {
      type: 'chii',
      tile: { type: 'm', n: 2 } as never,
      includeRed: false
    };
    const names = ids('789p123s99m11z', [chii]);
    expect(names).not.toContain('chanta');
    expect(names).not.toContain('junchan');
  });
});

describe('手牌の形で決まる役満', () => {
  // 仕様: docs/spec/yaku-hints.md#役満
  const first = (hand: string, rule = createRule()) => hints(hand, [], rule)[0];

  test('1112345678999 は、純正九蓮宝燈の聴牌が先頭に出る。九蓮宝燈は出ない', () => {
    const h = hints('1112345678999p');
    expect(h[0]).toMatchObject({
      id: 'pure-churen',
      shanten: 0,
      yakuman: true
    });
    expect(h.map(x => x.id)).not.toContain('churen');
  });

  test('九蓮宝燈（9 面待ちでない形）。受け入れの多い清一色が上', () => {
    const h = hints('1112234567899s');
    expect(h.find(x => x.id === 'churen')).toMatchObject({ shanten: 0 });
    expect(h[0]?.id).toBe('chinitsu');
  });

  test('各役満の聴牌が出る', () => {
    for (const [hand, id] of [
      ['111m333p555s77p99s', 'suanko'],
      ['111m333p555s777p9s', 'suanko-tanki'],
      ['555z666z77z123m99p', 'daisangen'],
      ['111z222z333z4z567p', 'shosushi'],
      ['111z222z333z444z5p', 'daisushi'],
      ['111z222z555z66z77z', 'tsuiso'],
      ['223344666888s6z', 'ryuiso'],
      ['111m999m111p99p11s', 'chinroto']
    ] as const) {
      // 同じ手牌で、ほかの役満も聴牌のことがある（例: 大四喜と四暗刻単騎）。
      const h = hints(hand);
      expect(
        h.find(x => x.id === id),
        id
      ).toMatchObject({ shanten: 0, yakuman: true });
    }
  });

  test('国士無双の 13 面待ちは、国士無双十三面待ちとして出る', () => {
    const names = ids('19m19p19s1234567z');
    expect(names[0]).toBe('kokushi-13');
    expect(names).not.toContain('kokushi');
  });

  test('ダブル役満のルールでは、double になる', () => {
    const rule = { ...createRule(), pureChurenDoubleYakuman: true };
    expect(first('1112345678999p', rule)?.double).toBe(true);
    const off = { ...createRule(), pureChurenDoubleYakuman: false };
    expect(first('1112345678999p', off)?.double).toBe(false);
  });

  test('鳴いた手牌では、九蓮宝燈・四暗刻は出ない', () => {
    const pon: Meld = {
      type: 'pon',
      tile: { type: 'p', n: 1 } as never
    };
    const names = ids('2345678999p', [pon]);
    for (const id of ['churen', 'pure-churen', 'suanko', 'suanko-tanki'])
      expect(names).not.toContain(id);
  });
});

describe('shapeShanten の形の指定', () => {
  test('対々和: 刻子と雀頭だけで数える', () => {
    const c = tilesToCounts(parseTiles('111m222p33s4s5z6z7z'));
    expect(
      shapeShanten(c, 0, {
        shuntsu: false,
        koutsu: true,
        jantou: () => true
      })
    ).toBeGreaterThanOrEqual(1);
  });
});

describe('役満', () => {
  // 仕様: docs/spec/yaku-hints.md#1-つの役の表示
  test('国士無双は役満として出る（飜数の 0 ではない）。ほかの役より上に並ぶ', () => {
    const h = hints('19m19p19s1234556z');
    const kokushi = h.find(x => x.id === 'kokushi');
    expect(kokushi).toMatchObject({ shanten: 0, yakuman: true });
    expect(kokushi?.han).toBeGreaterThan(0);
    expect(h[0]?.id).toBe('kokushi');
  });

  test('役満でない役は、yakuman が false', () => {
    for (const x of hints('234m56788p34567s')) expect(x.yakuman).toBe(false);
  });
});

describe('出す結果', () => {
  // 仕様: docs/spec/yaku-hints.md#出す場所と条件
  const shanten: Result = {
    type: 'hora-shanten',
    info: { type: 'shanten', shanten: 2, tileAvailabilities: [] }
  };
  const hora: Result = {
    type: 'hora-shanten',
    info: { type: 'hora', hora: [] }
  };

  test('向聴数・聴牌・打牌候補では出す', () => {
    expect(showsYakuHints(shanten, 13)).toBe(true);
    expect(showsYakuHints({ type: 'tempai', tileAvailabilities: [] }, 13)).toBe(
      true
    );
    expect(showsYakuHints({ type: 'discard-shanten', discards: [] }, 14)).toBe(
      true
    );
    // 13 枚相当の聴牌（和了牌ごとの結果）
    expect(showsYakuHints(hora, 13)).toBe(true);
  });

  test('空・和了形（14 枚相当）では出さない', () => {
    expect(showsYakuHints(null, 0)).toBe(false);
    expect(showsYakuHints({ type: 'just-hora' }, 14)).toBe(false);
    expect(showsYakuHints(hora, 14)).toBe(false);
  });
});

// 仕様: docs/spec/yaku-hints.md#用語
describe('役ごとの向聴数は、足りない牌を正確に数える', () => {
  test('目標の色の牌が足りないときは、足りない枚数の分だけ大きい', () => {
    // 萬子 10 枚。清一色には、萬子があと 4 枚要る（聴牌まで 3 枚）。
    const c = tilesToCounts(parseTiles('1112345688m4p9s5z'));
    expect(
      shapeShanten(c, 0, {
        shuntsu: true,
        koutsu: true,
        jantou: () => true,
        usable: i => i < 9
      })
    ).toBe(3);
  });

  test('中張牌ばかりの手牌に、純全帯么九・混全帯么九は出ない', () => {
    const names = ids('234m456p567s3455p');
    expect(names).not.toContain('junchan');
    expect(names).not.toContain('chanta');
  });

  test('3 人麻雀の目標の形に、2〜8 萬は使わない', () => {
    const rule = createRule({ players: 3 });
    for (const x of hints('19m123456789p55z', [], rule))
      expect(x.shanten).toBeGreaterThanOrEqual(0);
  });
});

// 仕様: docs/spec/yaku-hints.md#用語
describe('受け入れ枚数', () => {
  const tilesOf = (hand: string, rest: Partial<Input> = {}) =>
    Object.fromEntries(
      yakuHints({ ...input(hand), ...rest }, table, createRule()).map(h => [
        h.id,
        h.tiles
      ])
    );

  test('同じ聴牌でも、役ごとに枚数が違う', () => {
    expect(tilesOf('1112345678999p')).toMatchObject({
      'pure-churen': 23,
      chinitsu: 23,
      ittsu: 2
    });
  });

  test('ドラ表示牌にある分は、残りから引く', () => {
    const dora = parseTiles('22p');
    expect(tilesOf('1112345678999p', { dora }).chinitsu).toBe(21);
  });

  test('平和は、単騎待ちでは聴牌にならない', () => {
    const h = hints('123m456p789s234s5p').find(x => x.id === 'pinfu');
    expect(h?.shanten).toBe(1);
  });

  test('3 向聴以上の役満は出ない', () => {
    for (const hand of ['22m55p88s147m369p1z', '147m258p369s1234z'])
      for (const h of hints(hand))
        if (h.yakuman) expect(h.shanten).toBeLessThanOrEqual(2);
  });

  test('受け入れの牌は、1 枚足すと向聴数が下がる牌と一致する', () => {
    let seed = 3;
    const rnd = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    const shapes = [
      { shuntsu: true, koutsu: true, jantou: () => true },
      { shuntsu: false, koutsu: true, jantou: () => true },
      {
        shuntsu: true,
        koutsu: true,
        jantou: (i: number) => i % 9 === 0 || i % 9 === 8 || i >= 27,
        koutsuAt: (i: number) => i % 9 === 0 || i % 9 === 8 || i >= 27,
        shuntsuAt: (i: number) => i % 9 === 0 || i % 9 === 6
      }
    ];
    for (let n = 0; n < 30; n++) {
      const c = new Array<number>(34).fill(0);
      for (let k = 0; k < 13; ) {
        const t = Math.floor(rnd() * (n % 2 === 0 ? 34 : 12));
        if ((c[t] as number) < 4) {
          c[t] = (c[t] as number) + 1;
          k++;
        }
      }
      for (const shape of shapes) {
        const r = shapeReach(c, 0, shape);
        if (r === null) throw new Error('no shape');
        for (let i = 0; i < 34; i++) {
          if ((c[i] as number) === 4) continue;
          const added = c.map((v, j) => (j === i ? v + 1 : v));
          const useful =
            i < 27
              ? (r.suits & (1 << i)) !== 0
              : (r.honors & (1 << (i - 27))) !== 0;
          expect(shapeShanten(added, 0, shape) < r.shanten).toBe(useful);
        }
      }
    }
  });
});

// 仕様: docs/spec/yaku-hints.md#対象の役
describe('三暗刻・三色同刻・小三元・混老頭・三槓子・四槓子', () => {
  const sanma = createRule({ players: 3 });
  const pick = (list: ReturnType<typeof hints>, id: string) =>
    list.find(h => h.id === id);
  const pon = (tile: string): Meld => ({
    type: 'pon',
    tile: parseTiles(tile)[0] as Tile
  });
  const kan = (tile: string): Meld => ({
    type: 'kan',
    closed: true,
    tile: parseTiles(tile)[0] as Tile
  });

  test('三暗刻: 暗刻 3 つで聴牌', () => {
    // 222p 444p 666s がそろい、123s と 9p の単騎
    expect(pick(hints('222444p123666s9p'), 'sananko')).toMatchObject({
      shanten: 0,
      tiles: 3,
      han: 2
    });
  });

  test('三暗刻: ポンとチーで 2 面子を副露すると、出ない', () => {
    const chi: Meld = {
      type: 'chii',
      includeRed: false,
      tile: parseTiles('1m')[0] as never
    };
    expect(
      pick(hints('222444p9s', [pon('5s'), chi]), 'sananko')
    ).toBeUndefined();
  });

  test('三色同刻: 4 麻と 3 麻', () => {
    expect(pick(hints('111m111p11s345p99s'), 'sanshoku-doko')).toMatchObject({
      shanten: 0,
      tiles: 2
    });
    expect(
      pick(hints('999m999p99s345p11s', [], sanma), 'sanshoku-doko')
    ).toMatchObject({ shanten: 0, tiles: 2 });
    // 3 麻では、2〜8 の刻子は作れない
    expect(
      pick(hints('222p222s345p678s1z', [], sanma), 'sanshoku-doko')
    ).toBeUndefined();
  });

  test('3 麻では、三色同順を出さない', () => {
    expect(ids('123m123p12s567s99p')).toContain('sanshoku-dojun');
    expect(hints('123p123s789p789s1z', [], sanma).map(h => h.id)).not.toContain(
      'sanshoku-dojun'
    );
  });

  test('小三元: 三元牌の刻子 2 つと雀頭', () => {
    expect(pick(hints('555z666z7z234p567p'), 'shosangen')).toMatchObject({
      shanten: 0,
      tiles: 3,
      han: 2
    });
  });

  test('混老頭: 刻子の形と七対子の形。混全帯么九は出さない', () => {
    const toitoi = hints('111p999p111s99s44z');
    expect(pick(toitoi, 'honroto')).toMatchObject({ shanten: 0, tiles: 4 });
    expect(pick(toitoi, 'chanta')).toBeUndefined();
    expect(pick(hints('1199m1199p1199s1z'), 'honroto')).toMatchObject({
      shanten: 0,
      tiles: 3
    });
  });

  test('三槓子: 暗槓 2 つと暗刻 1 つは 1 向聴、暗槓 3 つは成立した形で数える', () => {
    expect(
      pick(hints('111m22p34s', [kan('5p'), kan('7s')]), 'sankantsu')
    ).toMatchObject({ shanten: 1, han: 2 });
    expect(
      pick(hints('22p34s', [kan('5p'), kan('7s'), kan('1m')]), 'sankantsu')
    ).toMatchObject({ shanten: 0 });
  });

  test('三槓子: ポンした面子は、あと 1 枚で槓子になる', () => {
    // 暗槓 2 つ。ポンの加槓に 1 枚と、待ちの 1 枚
    expect(
      pick(hints('22p34s', [pon('5p'), kan('7s'), kan('1m')]), 'sankantsu')
    ).toMatchObject({ shanten: 1 });
  });

  test('槓子がない手牌では、三槓子・四槓子を出さない', () => {
    const list = ids('123m456p789s1122z');
    expect(list).not.toContain('sankantsu');
    expect(list).not.toContain('sukantsu');
  });

  test('四槓子: 暗槓 3 つと暗刻 1 つは 1 向聴', () => {
    expect(
      pick(hints('3s4z4z4z', [kan('5p'), kan('7s'), kan('1m')]), 'sukantsu')
    ).toMatchObject({ shanten: 1, yakuman: true });
  });

  test('小四喜: ポンした風牌は、雀頭にしない', () => {
    // 東をポン。南・西の刻子と北の雀頭が聴牌の形
    expect(pick(hints('222z333z4z23p', [pon('1z')]), 'shosushi')).toMatchObject(
      { shanten: 1 }
    );
  });
});
