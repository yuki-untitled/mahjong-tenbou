// 仕様: docs/spec/default-rules.md#受入基準
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  compareRules,
  createRule,
  findRuleName,
  presetRules,
  resolveDefaultRule,
  rulesForPlayers,
  standardDefaultRuleNames
} from './rule';
import { reducer } from './store';
import type { Action } from './store/action';
import { type AppState, initialState } from './store/state';
import { tile, tiles } from './testing';

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => void 0 });
});

const run = (state: AppState, ...actions: Action[]) =>
  actions.reduce(reducer, state);
const players = (n: 3 | 4): Action => ({ type: 'set-players', payload: n });
const nameOf = (s: AppState) => findRuleName(s.savedRules, s.currentRule);
const tenhou3 = '天鳳 三麻 (Tenhou 3-player)';
const soul3 = standardDefaultRuleNames[3];
const mleague = standardDefaultRuleNames[4];

describe('resolveDefaultRule', () => {
  test('指定がないときは、標準（4 人は M リーグ、3 人は雀魂 三麻）', () => {
    expect(resolveDefaultRule(presetRules, {}, 4).name).toBe(mleague);
    expect(resolveDefaultRule(presetRules, {}, 3).name).toBe(soul3);
  });

  test('指定したルールを使う（受入基準 3）', () => {
    expect(resolveDefaultRule(presetRules, { 3: tenhou3 }, 3).name).toBe(
      tenhou3
    );
  });

  test('人数が違うルールの指定は、使わない（その人数の先頭になる）', () => {
    const r = resolveDefaultRule(presetRules, { 3: mleague }, 3);
    expect(presetRules[r.name as string]?.players).toBe(3);
  });

  test('指定したルールがないとき、その人数の名前の昇順で先頭（受入基準 9）', () => {
    const { [tenhou3]: _, [soul3]: __, ...saved } = presetRules;
    const only = {
      ...saved,
      'b 三麻': createRule({ players: 3 }),
      'a 三麻': createRule({ players: 3, honbaBonus: 500 })
    };
    expect(resolveDefaultRule(only, { 3: tenhou3 }, 3).name).toBe('a 三麻');
    const noStandard = { ...presetRules };
    delete noStandard[tenhou3];
    expect(resolveDefaultRule(noStandard, { 3: tenhou3 }, 3).name).toBe(soul3);
  });

  test('その人数のルールが 0 件のとき、標準の内容で、名前なし（受入基準 10）', () => {
    const fours = Object.fromEntries(rulesForPlayers(presetRules, 4));
    const r = resolveDefaultRule(fours, {}, 3);
    expect(r.name).toBeUndefined();
    expect(compareRules(r.rule, presetRules[soul3] as never)).toBe(true);
  });
});

describe('人数の切り替え（set-players）', () => {
  test('4 → 3: 雀魂 三麻になり、「無題のルール」にならない（受入基準 1）', () => {
    expect(nameOf(run(initialState, players(3)))).toBe(soul3);
  });

  test('3 → 4: M リーグになる（受入基準 2）', () => {
    expect(nameOf(run(initialState, players(3), players(4)))).toBe(mleague);
  });

  test('指定を変えると、次の切り替えで使う（受入基準 3）', () => {
    const s = run(
      initialState,
      { type: 'set-default-rule', payload: { players: 3, name: tenhou3 } },
      players(3)
    );
    expect(nameOf(s)).toBe(tenhou3);
    expect(s.currentRule.tsumoSettlement).toBe('tsumo-loss');
  });

  test('編集中のルールは消える（受入基準 5）', () => {
    const edited = run(initialState, {
      type: 'set-current-rule',
      payload: createRule({ honbaBonus: 500 })
    });
    expect(nameOf(edited)).toBeUndefined();
    expect(nameOf(run(edited, players(3), players(4)))).toBe(mleague);
  });

  test('同じ人数への切り替えは、何も変えない', () => {
    expect(run(initialState, players(4))).toBe(initialState);
  });

  test('2 萬を入力していれば、4 → 3 で入力が消える（受入基準 8）', () => {
    const withInput: AppState = {
      ...initialState,
      input: { ...initialState.input, hand: tiles('2m3m4m') }
    };
    expect(run(withInput, players(3)).input.hand).toEqual([]);
  });

  test('2 萬〜8 萬・チーがなく、赤牌が同じなら、入力は残る（受入基準 8）', () => {
    const withInput: AppState = {
      ...initialState,
      // 3 人用のデフォルト（赤五筒 2・赤五索 1）に合わせ、赤牌が変わらない 4 人のルールで始める
      currentRule: createRule({ red: { m: 0, p: 2, s: 1 } }),
      input: { ...initialState.input, hand: [tile('1m'), tile('9p')] }
    };
    expect(run(withInput, players(3)).input.hand).toHaveLength(2);
  });

  test('削除してもデフォルトの指定は残り、使えるルールが代わりに選ばれる', () => {
    const s = run(
      initialState,
      { type: 'set-default-rule', payload: { players: 3, name: tenhou3 } },
      { type: 'delete-saved-rule', payload: tenhou3 },
      players(3)
    );
    expect(nameOf(s)).toBe(soul3);
  });
});
