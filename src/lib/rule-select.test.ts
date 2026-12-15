// 仕様: docs/spec/rule-select.md#受入基準
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { sumOfFu } from './fu';
import { settle, settleRuleParams } from './payment';
import { generateResult } from './result';
import { createRule, findRuleName, rulesForPlayers } from './rule';
import { calculateBasePoint } from './score';
import { reducer } from './store';
import { initialState } from './store/state';
import { defaultOptions, defaultTable, input, tiles } from './testing';

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});

const names = (players: 3 | 4, saved = initialState.savedRules) =>
  rulesForPlayers(saved, players).map(([n]) => n);

describe('保存済みルールの人数ごとの絞り込み', () => {
  test('4 人: 4 つのルールだけが、名前の昇順で並ぶ', () => {
    const list = names(4);
    expect(list).toHaveLength(4);
    expect(list).toEqual([...list].sort((a, b) => a.localeCompare(b)));
    expect(list.some(n => n.includes('三麻') || n.includes('3-player'))).toBe(
      false
    );
  });
  test('3 人: 三麻の 2 つだけが並ぶ', () => {
    expect(names(3).sort()).toEqual(
      [
        '天鳳 三麻 (Tenhou 3-player)',
        '雀魂 三麻 (Mahjong Soul 3-player)'
      ].sort()
    );
  });
  test('保存したルールは、保存したときの人数にだけ出る', () => {
    const saved = {
      ...initialState.savedRules,
      '自作 三麻': createRule({ players: 3 })
    };
    expect(names(3, saved)).toContain('自作 三麻');
    expect(names(4, saved)).not.toContain('自作 三麻');
  });
  test('同じ人数の保存済みルールがないとき、空になる', () => {
    expect(rulesForPlayers({}, 4)).toEqual([]);
  });
  test('保存データの形（ルールの項目）に、タグ用の項目を持たない', () => {
    for (const rule of Object.values(initialState.savedRules)) {
      expect(Object.keys(rule).sort()).toEqual(
        Object.keys(createRule()).sort()
      );
    }
  });
});

describe('ルールの選択', () => {
  const tenhou = initialState.savedRules['天鳳 赤あり (Tenhou with red)'];
  const noRed = initialState.savedRules['天鳳 赤なし (Tenhou without red)'];

  const ronTotal = (rule: ReturnType<typeof createRule>) => {
    const r = generateResult(
      { ...defaultTable(), seat: 'south' },
      input('2m3m4m6m7m2p3p4p2s3s4s5s5s'),
      defaultOptions(),
      rule
    );
    if (r?.type !== 'hora-shanten' || r.info.type !== 'hora')
      throw new Error('not tempai');
    const h = r.info.hora.find(
      x => x.by === 'ron' && x.horaTile.type === 'm' && x.horaTile.n === 8
    );
    if (h === undefined) throw new Error('no ron');
    const fu = h.type === 'mentsu' ? sumOfFu(h.fu) : 25;
    const han = h.yaku.reduce((a, y) => a + (y.type === 'yaku' ? y.han : 0), 0);
    const base = calculateBasePoint(fu, han, rule.roundedMangan, true);
    return settle(base, {
      isDealer: false,
      continue: 0,
      deposit: 0,
      ...settleRuleParams(rule),
      by: 'ron'
    }).total;
  };

  test('M リーグは 8000 点、天鳳 赤あり（切り上げ満貫なし）は 7700 点', () => {
    expect(ronTotal(initialState.currentRule)).toBe(8000);
    expect(ronTotal(tenhou as never)).toBe(7700);
  });

  test('選んだルールが、現在のルールになり、名前で見つかる', () => {
    const s = reducer(initialState, {
      type: 'set-current-rule',
      payload: tenhou as never
    });
    expect(findRuleName(s.savedRules, s.currentRule)).toBe(
      '天鳳 赤あり (Tenhou with red)'
    );
  });

  test('赤牌の枚数が同じルールへの切り替えでは、手牌を保つ', () => {
    const withHand = { ...initialState, input: input('123456789p1122s') };
    const s = reducer(withHand, {
      type: 'set-current-rule',
      payload: tenhou as never
    });
    expect(s.input.hand).toEqual(tiles('123456789p1122s'));
  });

  test('赤牌の枚数が変わるルールへの切り替えでは、入力を消す', () => {
    const withHand = { ...initialState, input: input('123456789p1122s') };
    const s = reducer(withHand, {
      type: 'set-current-rule',
      payload: noRed as never
    });
    expect(s.input.hand).toEqual([]);
  });

  test('ルールの項目を 1 つ変えると、保存済みのどれとも一致しない（無題のルール）', () => {
    const s = reducer(initialState, {
      type: 'set-current-rule',
      payload: { ...initialState.currentRule, honbaBonus: 500 }
    });
    expect(findRuleName(s.savedRules, s.currentRule)).toBeUndefined();
    // メニューは、変わらず 4 人のルールが並ぶ。
    expect(rulesForPlayers(s.savedRules, s.currentRule.players)).toHaveLength(
      4
    );
  });
});
