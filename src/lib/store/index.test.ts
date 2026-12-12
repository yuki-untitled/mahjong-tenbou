// 仕様: docs/spec/refactoring.md#5-テスト
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createRule } from '../rule';
import { chii, input, minkan, pon, tile, tiles } from '../testing';
import { tilesToMpsz } from '../tile';
import type { Action } from './action';
import { reducer } from './index';
import { type AppState, initialState } from './state';

const written: string[] = [];
beforeEach(() => {
  written.length = 0;
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: (_: string, v: string) => {
      written.push(v);
    }
  });
});

const run = (state: AppState, ...actions: Action[]) =>
  actions.reduce(reducer, state);
const stateWith = (patch: Partial<AppState>): AppState => ({
  ...initialState,
  ...patch
});
const click = (s: string): Action => ({
  type: 'click-tile-keyboard',
  payload: tile(s)
});
const mpsz = (s: AppState) => tilesToMpsz(s.input.hand);

describe('手牌の入力', () => {
  test('入力した牌は、手牌が 3n+2 枚になるまでソートされる', () => {
    const s = run(initialState, click('5m'), click('1m'), click('9s'));
    expect(mpsz(s)).toBe('15m9s');
  });

  test('3n+2 枚目の牌は、ツモ牌として末尾に置かれる', () => {
    const s = run(stateWith({ input: input('123456789m1234p') }), click('1s'));
    expect(tilesToMpsz(s.input.hand)).toBe('123456789m1234p1s');
    const s2 = run(stateWith({ input: input('1m') }), click('9m'));
    expect(tilesToMpsz(s2.input.hand)).toBe('19m');
  });

  test('手牌は 14 枚まで', () => {
    const s = stateWith({ input: input('123456789m12345p') });
    expect(s.input.hand).toHaveLength(14);
    expect(run(s, click('1s')).input.hand).toHaveLength(14);
  });

  test('副露があるとき、手牌は 14 − 3 × 副露数 枚まで', () => {
    const s = stateWith({
      input: input('1234567m', [pon('1p'), pon('2p')])
    });
    expect(s.input.hand).toHaveLength(7);
    expect(run(s, click('9s')).input.hand).toHaveLength(8);
    expect(
      run(
        stateWith({ input: input('12345678m', [pon('1p'), pon('2p')]) }),
        click('9s')
      ).input.hand
    ).toHaveLength(8);
  });

  test('同じ牌は 4 枚まで', () => {
    const s = run(
      initialState,
      click('1m'),
      click('1m'),
      click('1m'),
      click('1m'),
      click('1m')
    );
    expect(s.input.hand).toHaveLength(4);
  });

  test('赤牌は、ルールの枚数まで', () => {
    const s = run(initialState, click('0m'), click('0m'));
    expect(s.input.hand).toHaveLength(1);
    const s2 = run(
      stateWith({ currentRule: createRule({ red: { m: 2 } }) }),
      click('0m'),
      click('0m'),
      click('0m')
    );
    expect(s2.input.hand).toHaveLength(2);
  });

  test('赤牌の無いルールでは、赤牌を入力できない', () => {
    const s = run(
      stateWith({ currentRule: createRule({ red: { m: 0 } }) }),
      click('0m')
    );
    expect(s.input.hand).toHaveLength(0);
  });
});

describe('牌の消去', () => {
  test('手牌を消去すると、3n+2 枚でなければソートする', () => {
    const s = run(
      stateWith({ input: input('1m'), inputFocus: { type: 'hand' } }),
      click('9m'),
      click('5m'),
      { type: 'remove-hand-tile', payload: 0 }
    );
    expect(tilesToMpsz(s.input.hand)).toBe('59m');
  });

  test('ドラ表示牌を消去すると、フォーカスがドラ表示牌になる', () => {
    const s = run(
      stateWith({ input: input('', [], '12m'), inputFocus: { type: 'hand' } }),
      { type: 'remove-dora-tile', payload: 0 }
    );
    expect(tilesToMpsz(s.input.dora)).toBe('2m');
    expect(s.inputFocus).toEqual({ type: 'dora' });
  });

  test('ドラ表示牌は 5 枚まで', () => {
    const s = run(
      stateWith({ inputFocus: { type: 'dora' } }),
      ...tiles('123456789m1p').map(
        t => ({ type: 'click-tile-keyboard', payload: t }) as Action
      )
    );
    expect(s.input.dora).toHaveLength(5);
  });

  test('入力を全て消去する', () => {
    const s = run(stateWith({ input: input('123m', [pon('1p')], '1s') }), {
      type: 'clear-input',
      payload: null
    });
    expect(s.input).toEqual({
      hand: [],
      melds: [],
      dora: [],
      uraDora: [],
      nuki: 0
    });
    expect(s.inputFocus).toEqual({ type: 'hand' });
  });
});

describe('副露', () => {
  test('副露を追加すると、フォーカスが移る', () => {
    const s = run(initialState, {
      type: 'add-meld',
      payload: { type: 'pon', tile: null }
    });
    expect(s.input.melds).toHaveLength(1);
    expect(s.inputFocus).toEqual({ type: 'meld', i: 0 });
  });

  test('副露は 4 つまで', () => {
    const add: Action = {
      type: 'add-meld',
      payload: { type: 'pon', tile: null }
    };
    expect(run(initialState, add, add, add, add, add).input.melds).toHaveLength(
      4
    );
  });

  test('手牌が多いと、副露を追加できない', () => {
    const s = run(stateWith({ input: input('1234567891m') }), {
      type: 'add-meld',
      payload: { type: 'pon', tile: null }
    });
    // 手牌 11 枚: 14 − 11 = 3 ならば追加できる
    expect(s.input.melds).toHaveLength(1);
    const full = run(stateWith({ input: input('123456789m12345p') }), {
      type: 'add-meld',
      payload: { type: 'pon', tile: null }
    });
    expect(full.input.melds).toHaveLength(0);
  });

  test('ポンの牌を入力する', () => {
    const s = run(
      stateWith({
        input: {
          hand: [],
          dora: [],
          uraDora: [],
          nuki: 0,
          melds: [{ type: 'pon', tile: null }]
        },
        inputFocus: { type: 'meld', i: 0 }
      }),
      click('5z')
    );
    expect(s.input.melds[0]).toEqual({ type: 'pon', tile: tile('5z') });
  });

  test('チーは、8・9・字牌を入力できない', () => {
    const base = stateWith({
      input: {
        hand: [],
        dora: [],
        uraDora: [],
        nuki: 0,
        melds: [{ type: 'chii', tile: null, includeRed: false }]
      },
      inputFocus: { type: 'meld', i: 0 }
    });
    expect(run(base, click('8m')).input.melds[0]?.tile).toBeNull();
    expect(run(base, click('9p')).input.melds[0]?.tile).toBeNull();
    expect(run(base, click('1z')).input.melds[0]?.tile).toBeNull();
    expect(run(base, click('7m')).input.melds[0]?.tile).toEqual(tile('7m'));
  });

  test('ポンの牌が 4 枚目になる入力は受け付けない', () => {
    const s = run(
      stateWith({
        input: {
          hand: tiles('11m'),
          dora: [],
          uraDora: [],
          nuki: 0,
          melds: [{ type: 'pon', tile: null }]
        },
        inputFocus: { type: 'meld', i: 0 }
      }),
      click('1m')
    );
    expect(s.input.melds[0]?.tile).toBeNull();
  });

  test('副露を消去する', () => {
    const s = run(stateWith({ input: input('', [pon('1p'), chii('1s')]) }), {
      type: 'remove-meld',
      payload: 0
    });
    expect(s.input.melds).toEqual([chii('1s')]);
    expect(s.inputFocus).toEqual({ type: 'hand' });
  });

  test('赤牌の切り替え: ポン', () => {
    const s = run(
      stateWith({
        input: input('', [pon('5p')]),
        inputFocus: { type: 'meld', i: 0 }
      }),
      { type: 'toggle-current-meld-red', payload: null }
    );
    expect(s.input.melds[0]).toEqual({ type: 'pon', tile: tile('0p') });
  });

  test('赤牌の切り替え: チー（含む・含まない）', () => {
    const base = stateWith({
      input: input('', [chii('3p')]),
      inputFocus: { type: 'meld', i: 0 }
    });
    const s = run(base, { type: 'toggle-current-meld-red', payload: null });
    expect(s.input.melds[0]).toEqual(chii('3p', true));
  });

  test('赤牌の切り替え: 槓は何も起きない', () => {
    const s = stateWith({
      input: input('', [minkan('5p')]),
      inputFocus: { type: 'meld', i: 0 }
    });
    expect(run(s, { type: 'toggle-current-meld-red', payload: null })).toEqual(
      s
    );
  });

  test('赤牌の切り替え: 赤牌の枚数を超える場合は何も起きない', () => {
    const s = stateWith({
      input: input('0p', [pon('5p')]),
      inputFocus: { type: 'meld', i: 0 }
    });
    expect(run(s, { type: 'toggle-current-meld-red', payload: null })).toEqual(
      s
    );
  });
});

describe('ルール', () => {
  test('赤牌の枚数を変えると、入力を消去する', () => {
    const s = run(stateWith({ input: input('123m') }), {
      type: 'set-current-rule',
      payload: createRule({ red: { m: 0 } })
    });
    expect(s.input.hand).toHaveLength(0);
    expect(s.currentRule.red.m).toBe(0);
  });

  test('赤牌以外を変えても、入力は消去しない', () => {
    const s = run(stateWith({ input: input('123m') }), {
      type: 'set-current-rule',
      payload: createRule({ honbaBonus: 500 })
    });
    expect(s.input.hand).toHaveLength(3);
    expect(s.currentRule.honbaBonus).toBe(500);
  });

  test('ルールを保存・削除する', () => {
    const saved = run(
      stateWith({ currentRule: createRule({ honbaBonus: 500 }) }),
      { type: 'save-current-rule', payload: '自作' }
    );
    expect(saved.savedRules.自作).toEqual(createRule({ honbaBonus: 500 }));
    const deleted = run(saved, { type: 'delete-saved-rule', payload: '自作' });
    expect(deleted.savedRules.自作).toBeUndefined();
    expect(Object.keys(deleted.savedRules)).toEqual(
      Object.keys(initialState.savedRules)
    );
  });
});

describe('ランダム配牌', () => {
  test.each([5, 8, 11, 14] as const)('%i 枚', n => {
    const s = run(initialState, { type: 'set-input-random', payload: n });
    expect(s.input.hand).toHaveLength(n);
    expect(s.input.melds).toEqual([]);
  });

  test('清一色は、14 枚が同じ色', () => {
    const s = run(initialState, {
      type: 'set-input-random',
      payload: 'chinitsu'
    });
    expect(s.input.hand).toHaveLength(14);
    expect(new Set(s.input.hand.map(t => t.type)).size).toBe(1);
    expect(s.input.hand[0]?.type).not.toBe('z');
  });

  test('赤牌は、ルールの枚数を超えない', () => {
    for (let i = 0; i < 30; i++) {
      const s = run(
        stateWith({ currentRule: createRule({ red: { m: 0, p: 0, s: 0 } }) }),
        { type: 'set-input-random', payload: 14 }
      );
      expect(s.input.hand.some(t => t.type !== 'z' && t.n === 5 && t.red)).toBe(
        false
      );
    }
  });
});

describe('保存', () => {
  test('状態を変えるたびに localStorage へ保存する', () => {
    run(initialState, click('1m'));
    expect(written).toHaveLength(1);
    expect(JSON.parse(written[0] as string).revision).toBe(1);
  });
});

// 仕様: docs/spec/ura-dora.md#入力
describe('ドラ表示牌・裏ドラ表示牌の入力', () => {
  const focus = (type: 'dora' | 'ura-dora'): AppState =>
    stateWith({ inputFocus: { type } });

  test('ドラ表示牌は 5 枚まで、裏ドラ表示牌は別に 5 枚まで入力できる', () => {
    const dora = run(
      focus('dora'),
      ...['1m', '2m', '3m', '4m', '5m', '6m'].map(click)
    );
    expect(tilesToMpsz(dora.input.dora)).toBe('12345m');
    expect(dora.input.uraDora).toEqual([]);

    const ura = run(
      focus('ura-dora'),
      ...['1p', '2p', '3p', '4p', '5p', '6p'].map(click)
    );
    expect(tilesToMpsz(ura.input.uraDora)).toBe('12345p');
    expect(ura.input.dora).toEqual([]);
  });

  test('ドラ表示牌と裏ドラ表示牌を合わせて、同じ牌は 4 枚までしか入力できない', () => {
    const s = run(
      focus('dora'),
      click('1z'),
      click('1z'),
      { type: 'set-input-focus', payload: { type: 'ura-dora' } },
      click('1z'),
      click('1z'),
      click('1z')
    );
    expect(tilesToMpsz(s.input.dora)).toBe('11z');
    expect(tilesToMpsz(s.input.uraDora)).toBe('11z');
  });

  test('裏ドラ表示牌を取り除くと、フォーカスは裏ドラ表示牌に残る', () => {
    const s = run(
      stateWith({
        input: input('', [], '', 0, '12p'),
        inputFocus: { type: 'ura-dora' }
      }),
      { type: 'remove-ura-dora-tile', payload: 0 }
    );
    expect(tilesToMpsz(s.input.uraDora)).toBe('2p');
    expect(s.inputFocus).toEqual({ type: 'ura-dora' });
  });

  test('入力の消去は、裏ドラ表示牌も消す', () => {
    const s = run(stateWith({ input: input('123m', [], '1p', 0, '2p') }), {
      type: 'clear-input',
      payload: null
    });
    expect(s.input).toEqual({
      hand: [],
      melds: [],
      dora: [],
      uraDora: [],
      nuki: 0
    });
  });

  test('ランダム配牌は、裏ドラ表示牌も消す', () => {
    const s = run(stateWith({ input: input('', [], '1p', 0, '2p') }), {
      type: 'set-input-random',
      payload: 5
    });
    expect(s.input.dora).toEqual([]);
    expect(s.input.uraDora).toEqual([]);
  });
});
