// 仕様: docs/spec/yaku-hints.md
import { describe, expect, test } from 'vitest';
import type { Input, Meld } from './input';
import type { Result } from './result';
import { createRule } from './rule';
import { type Tile, parseTiles, tilesToCounts } from './tile';
import { minShanten } from './tile/shanten';
import {
  maxYakuHints,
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
      han: 2,
      yakuman: false
    });
    const names = h.map(x => x.id);
    for (const id of ['tanyao', 'toitoi', 'chinitsu'])
      expect(names).not.toContain(id);
  });

  test('2. 断么九と平和の聴牌（1 飜）。役一覧の並び順。混一色・清一色は出ない', () => {
    const h = hints('234m56788p34567s');
    expect(h.slice(0, 2)).toEqual([
      { id: 'tanyao', shanten: 0, han: 1, yakuman: false },
      { id: 'pinfu', shanten: 0, han: 1, yakuman: false }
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
      han: 6,
      yakuman: false
    });
    expect(h.map(x => x.id)).not.toContain('honitsu');
    expect(h.find(x => x.id === 'white')).toEqual({
      id: 'white',
      shanten: 2,
      han: 1,
      yakuman: false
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

describe('役満', () => {
  // 仕様: docs/spec/yaku-hints.md#1-つの役の表示
  test('国士無双は役満として出る（飜数の 0 ではない）。ほかの役より上に並ぶ', () => {
    const h = hints('19m19p19s1234567z');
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
