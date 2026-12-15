// 仕様: docs/spec/yaku-hints.md
import { describe, expect, test } from 'vitest';
import type { Input, Meld } from './input';
import { createRule } from './rule';
import { type Tile, parseTiles, tilesToCounts } from './tile';
import { minShanten } from './tile/shanten';
import { maxYakuHints, shapeShanten, yakuHints } from './yaku-hints';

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
      han: 2
    });
    const names = h.map(x => x.id);
    for (const id of ['tanyao', 'toitoi', 'chinitsu'])
      expect(names).not.toContain(id);
  });

  test('2. 断么九と平和の聴牌（1 飜）。役一覧の並び順。混一色・清一色は出ない', () => {
    const h = hints('234m56788p34567s');
    expect(h.slice(0, 2)).toEqual([
      { id: 'tanyao', shanten: 0, han: 1 },
      { id: 'pinfu', shanten: 0, han: 1 }
    ]);
    const names = h.map(x => x.id);
    expect(names).not.toContain('honitsu');
    expect(names).not.toContain('chinitsu');
  });

  test('3. 染め手と役牌: 清一色 2 向聴（6 飜）、混一色は出ない、役牌は白', () => {
    const h = hints('1112345688m4p9s5z');
    expect(h.find(x => x.id === 'chinitsu')).toEqual({
      id: 'chinitsu',
      shanten: 2,
      han: 6
    });
    expect(h.map(x => x.id)).not.toContain('honitsu');
    expect(h.find(x => x.id === 'white')).toEqual({
      id: 'white',
      shanten: 2,
      han: 1
    });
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

  test('8. 向聴数が同じなら、飜数の大きい役が上', () => {
    const h = hints('11477m3399p2255s');
    for (let i = 1; i < h.length; i++) {
      const a = h[i - 1];
      const b = h[i];
      if (a && b && a.shanten === b.shanten)
        expect(a.han).toBeGreaterThanOrEqual(b.han);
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

describe('shapeShanten の形の指定', () => {
  test('対々和: 刻子と雀頭だけで数える', () => {
    const c = tilesToCounts(parseTiles('111m222p33s4s5z6z7z'));
    expect(
      shapeShanten(c, 0, {
        shuntsu: false,
        koutsu: true,
        tatsuSeq: false,
        toitsuTatsu: true,
        jantou: () => true
      })
    ).toBeGreaterThanOrEqual(1);
  });
});
