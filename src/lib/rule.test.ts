// 仕様: docs/spec/refactoring.md#3-ルール項目の定義の集約
import { describe, expect, test } from 'vitest';
import {
  type Rule,
  compareRules,
  createRule,
  defaultRule,
  findRuleName,
  sanitizeRule,
  withPlayers
} from './rule';
import { initialState } from './store/state';

describe('compareRules', () => {
  test('同じルールは等しい', () => {
    expect(compareRules(createRule(), createRule())).toBe(true);
  });

  // 項目を足したときに、比較関数の修正漏れが起きないことの検査
  test.each(Object.keys(defaultRule) as (keyof Rule)[])(
    '%s だけが違うルールは等しくない',
    key => {
      const other: Rule = createRule();
      if (key === 'red') other.red = { ...other.red, p: 3 };
      else if (typeof other[key] === 'boolean')
        (other[key] as boolean) = !defaultRule[key];
      else if (key === 'honbaBonus') other.honbaBonus = 500;
      else if (key === 'doubleWindFu') other.doubleWindFu = 4;
      else if (key === 'players') other.players = 3;
      else if (key === 'tsumoSettlement') other.tsumoSettlement = 'north-split';
      else throw new Error(`Unhandled key in test: ${key}`);
      expect(compareRules(defaultRule, other)).toBe(false);
    }
  );

  test('赤牌の枚数が違えば等しくない', () => {
    expect(compareRules(createRule(), createRule({ red: { m: 0 } }))).toBe(
      false
    );
  });
});

describe('createRule', () => {
  test('差分だけを上書きする', () => {
    const r = createRule({ red: { s: 2 }, honbaBonus: 500 });
    expect(r.red).toEqual({ m: 1, p: 1, s: 2 });
    expect(r.honbaBonus).toBe(500);
    expect(r.roundedMangan).toBe(true);
  });
  test('標準のルールを変更しない', () => {
    createRule({ red: { m: 0 } });
    expect(defaultRule.red.m).toBe(1);
  });
});

describe('プリセット', () => {
  // 一元化前に直接書かれていた値
  const original = {
    'Mリーグ (M.LEAGUE)': {
      red: { m: 1, p: 1, s: 1 },
      honbaBonus: 100,
      roundedMangan: true,
      doubleWindFu: 2,
      accumlatedYakuman: false,
      multipleYakuman: true,
      kokushi13DoubleYakuman: false,
      suankoTankiDoubleYakuman: false,
      daisushiDoubleYakuman: false,
      pureChurenDoubleYakuman: false
    },
    '天鳳 赤あり (Tenhou with red)': {
      red: { m: 1, p: 1, s: 1 },
      honbaBonus: 100,
      roundedMangan: false,
      doubleWindFu: 4,
      accumlatedYakuman: true,
      multipleYakuman: true,
      kokushi13DoubleYakuman: false,
      suankoTankiDoubleYakuman: false,
      daisushiDoubleYakuman: false,
      pureChurenDoubleYakuman: false
    },
    '天鳳 赤なし (Tenhou without red)': {
      red: { m: 0, p: 0, s: 0 },
      honbaBonus: 100,
      roundedMangan: false,
      doubleWindFu: 4,
      accumlatedYakuman: true,
      multipleYakuman: true,
      kokushi13DoubleYakuman: false,
      suankoTankiDoubleYakuman: false,
      daisushiDoubleYakuman: false,
      pureChurenDoubleYakuman: false
    },
    '雀魂 -じゃんたま- (Mahjong Soul)': {
      red: { m: 1, p: 1, s: 1 },
      honbaBonus: 100,
      roundedMangan: false,
      doubleWindFu: 4,
      accumlatedYakuman: true,
      multipleYakuman: true,
      kokushi13DoubleYakuman: true,
      suankoTankiDoubleYakuman: true,
      daisushiDoubleYakuman: true,
      pureChurenDoubleYakuman: true
    }
  };
  test('標準のプリセットは、変更前と同じ値（のちに足した項目は標準値）', () => {
    const withAdded = Object.fromEntries(
      Object.entries(original).map(([name, r]) => [
        name,
        {
          ...r,
          openRiichi: false,
          openRiichiExemptsRiichiDiscarder: false,
          players: 4,
          tsumoSettlement: 'tsumo-loss',
          noHatsuRyuisoDoubleYakuman: false,
          sukantsuDoubleYakuman: false
        }
      ])
    );
    const fourPlayer = Object.fromEntries(
      Object.entries(initialState.savedRules).filter(([, r]) => r.players === 4)
    );
    expect(fourPlayer).toEqual(withAdded);
    expect(initialState.currentRule).toEqual(withAdded['Mリーグ (M.LEAGUE)']);
  });
  test('現在のルールと同じプリセットの名前を返す', () => {
    expect(findRuleName(initialState.savedRules, createRule())).toBe(
      'Mリーグ (M.LEAGUE)'
    );
    expect(
      findRuleName(initialState.savedRules, createRule({ honbaBonus: 500 }))
    ).toBeUndefined();
  });
});

describe('3 人麻雀のプリセット', () => {
  // 仕様: docs/spec/sanma.md#プリセット
  const tenhou = initialState.savedRules['天鳳 三麻 (Tenhou 3-player)'];
  const soul = initialState.savedRules['雀魂 三麻 (Mahjong Soul 3-player)'];
  test('人数が 3 人で、萬子の赤牌がない', () => {
    for (const r of [tenhou, soul]) {
      expect(r?.players).toBe(3);
      expect(r?.red).toEqual({ m: 0, p: 2, s: 1 });
    }
  });
  test('天鳳はツモ損、雀魂は北家折半', () => {
    expect(tenhou?.tsumoSettlement).toBe('tsumo-loss');
    expect(soul?.tsumoSettlement).toBe('north-split');
  });
});

describe('normalizeRule / withPlayers', () => {
  test('3 人麻雀にすると、萬子の赤牌は 0 枚になる', () => {
    const r = withPlayers(createRule(), 3);
    expect(r.players).toBe(3);
    expect(r.red.m).toBe(0);
    expect(r.red.p).toBe(1);
  });
  test('4 人麻雀に戻しても、他の項目は変わらない', () => {
    const r = withPlayers(withPlayers(createRule(), 3), 4);
    expect(r.players).toBe(4);
    expect(r.tsumoSettlement).toBe('tsumo-loss');
  });
  test('3 人麻雀のルールを検証すると、萬子の赤牌が 0 枚になる', () => {
    expect(sanitizeRule({ players: 3, red: { m: 2, p: 1, s: 1 } }).red.m).toBe(
      0
    );
  });
});

describe('sanitizeRule', () => {
  test('正しいルールはそのまま', () => {
    const r = createRule({ red: { m: 2 }, doubleWindFu: 4 });
    expect(sanitizeRule(r)).toEqual(r);
  });
  test('欠けた項目は標準の値で補う', () => {
    expect(sanitizeRule({ honbaBonus: 500 })).toEqual(
      createRule({ honbaBonus: 500 })
    );
  });
  test('型が違う値・選択肢にない値は標準の値にする', () => {
    expect(
      sanitizeRule({
        roundedMangan: 'yes',
        honbaBonus: 300,
        doubleWindFu: '4',
        red: { m: 9, p: 'x', s: 2 }
      })
    ).toEqual(createRule({ red: { s: 2 } }));
  });
  test('オブジェクトでなければ標準のルール', () => {
    expect(sanitizeRule(null)).toEqual(defaultRule);
    expect(sanitizeRule('x')).toEqual(defaultRule);
    expect(sanitizeRule([])).toEqual(defaultRule);
  });
  test('定義にない項目は取り除く', () => {
    expect(sanitizeRule({ ...createRule(), unknown: 1 })).toEqual(createRule());
  });
});
