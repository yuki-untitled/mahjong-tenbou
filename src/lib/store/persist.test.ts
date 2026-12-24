// 仕様: docs/spec/refactoring.md#4-保存状態
import { describe, expect, test } from 'vitest';
import { createRule } from '../rule';
import { input, tiles } from '../testing';
import {
  CURRENT_REVISION,
  STORE_KEY,
  loadState,
  sanitizeState,
  saveState
} from './persist';
import { initialState } from './state';

const storageOf = (value: string | null) => ({ getItem: () => value });
const load = (stored: unknown) => loadState(storageOf(JSON.stringify(stored)));

// 一元化前に、そのまま書き込まれていた形式（版数 1）のデータ
const v1 = {
  revision: 1,
  store: {
    currentScreen: 'settings',
    currentScoringTableTab: 'diff',
    currentSettingsTab: 'appearance', // 旧版が保存した項目（読み捨てる）
    appConfig: { theme: 'dark', tileColor: 'auto-inverted', showBazoro: true },
    savedRules: {
      自作: createRule({ honbaBonus: 500, red: { m: 0, p: 2, s: 0 } })
    },
    currentRule: createRule({ doubleWindFu: 4, red: { m: 0, p: 0, s: 0 } }),
    table: { round: 'south', seat: 'west', continue: 3, deposit: 2 },
    input: {
      hand: tiles('123m456p789s11z'),
      melds: [
        { type: 'pon', tile: { type: 'z', n: 5 } },
        { type: 'chii', tile: { type: 'm', n: 3 }, includeRed: false },
        { type: 'kan', tile: null, closed: true }
      ],
      dora: tiles('5p')
    },
    inputFocus: { type: 'meld', i: 1 },
    handOptions: {
      riichi: 'riichi',
      ippatsu: true,
      rinshan: false,
      chankan: false,
      haitei: true,
      tenho: false
    }
  }
};

describe('loadState', () => {
  test('保存データが無ければ初期状態', () => {
    expect(loadState(storageOf(null))).toEqual(initialState);
  });

  test('現行版（版数 1）で保存されたデータを、そのまま読み込める', () => {
    // 手牌 1 + 副露 3 つで 14 枚を超えないよう、入力は妥当なものにしてある
    const loaded = load({
      ...v1,
      store: { ...v1.store, input: { ...v1.store.input, hand: tiles('1m') } }
    });
    // 後から足した項目（抜きドラ・人数・ツモ精算・放銃者・ルールブックのタブ）は、標準の値で補われる
    const { currentSettingsTab: _legacyTab, ...rest } = v1.store;
    expect(loaded).toEqual({
      ...rest,
      currentRulebookTab: 'rules',
      defaultRuleNames: {},
      profile: { name: '', icon: null },
      currentSettingsPage: 'list',
      handOptions: {
        ...v1.store.handOptions,
        discarderRiichi: false,
        firstTurn: false,
        kanDiscard: false,
        riichiDiscard: false,
        consecutiveKan: false,
        eighthWin: false,
        renchanBreak: false
      },
      currentRule: {
        ...v1.store.currentRule,
        players: 4,
        tsumoSettlement: 'tsumo-loss'
      },
      input: { ...v1.store.input, hand: tiles('1m'), uraDora: [], nuki: 0 }
    });
  });

  test('書き込んだデータを、そのまま読み込める', () => {
    const written: Record<string, string> = {};
    const state = {
      ...initialState,
      table: { ...initialState.table, continue: 2 },
      input: input('123m456p'),
      currentRule: createRule({ roundedMangan: false })
    };
    saveState(
      {
        setItem: (k, v) => {
          written[k] = v;
        }
      },
      state
    );
    expect(JSON.parse(written[STORE_KEY] as string).revision).toBe(
      CURRENT_REVISION
    );
    expect(loadState(storageOf(written[STORE_KEY] as string))).toEqual(state);
  });

  test('壊れた JSON は初期状態', () => {
    expect(loadState(storageOf('{broken'))).toEqual(initialState);
    expect(loadState(storageOf('null'))).toEqual(initialState);
    expect(loadState(storageOf('"x"'))).toEqual(initialState);
  });

  test('版数が無いデータは初期状態', () => {
    expect(load({ store: v1.store })).toEqual(initialState);
  });

  test('読み出しで例外が出ても、初期状態で起動する', () => {
    expect(
      loadState({
        getItem: () => {
          throw new Error('denied');
        }
      })
    ).toEqual(initialState);
  });

  test('項目が欠けていれば、欠けた項目だけ初期値で補う', () => {
    const { appConfig, ...rest } = v1.store;
    const loaded = load({ revision: 1, store: rest });
    expect(loaded.appConfig).toEqual(initialState.appConfig);
    expect(loaded.currentRule).toEqual(v1.store.currentRule);
    expect(loaded.table).toEqual(v1.store.table);
  });

  test('ルールに項目が足されても、既存の保存データを読める', () => {
    const { pureChurenDoubleYakuman, ...old } = v1.store.currentRule;
    const loaded = load({
      revision: 1,
      store: { ...v1.store, currentRule: old, savedRules: { 古い: old } }
    });
    expect(loaded.currentRule.pureChurenDoubleYakuman).toBe(
      createRule().pureChurenDoubleYakuman
    );
    expect(loaded.savedRules.古い?.pureChurenDoubleYakuman).toBe(false);
  });
});

describe('sanitizeState', () => {
  test('定義にない画面・タブは、メイン画面・既定のタブ', () => {
    const s = sanitizeState({
      currentScreen: 'unknown',
      currentScoringTableTab: 1,
      currentSettingsTab: 'x'
    });
    expect(s.currentScreen).toBe('main');
    expect(s.currentScoringTableTab).toBe('score');
    expect(s.currentSettingsPage).toBe('list');
  });

  // 仕様: docs/spec/rulebook.md#再読み込みと保存
  test.each([
    ['scoring-table', 'scoring-table'],
    ['yaku-list', 'yaku-list']
  ] as const)(
    '6.0.0 より前の画面「%s」は、ルールブックの同じ名前のタブに読み替える',
    (screen, tab) => {
      const s = sanitizeState({ currentScreen: screen });
      expect(s.currentScreen).toBe('rulebook');
      expect(s.currentRulebookTab).toBe(tab);
    }
  );

  test('ルールブックのタブは、保存された値を復元する。不正な値は「ルール」', () => {
    expect(
      sanitizeState({
        currentScreen: 'rulebook',
        currentRulebookTab: 'yaku-list'
      }).currentRulebookTab
    ).toBe('yaku-list');
    expect(
      sanitizeState({ currentScreen: 'rulebook', currentRulebookTab: 'x' })
        .currentRulebookTab
    ).toBe('rules');
    expect(sanitizeState({}).currentRulebookTab).toBe('rules');
  });

  test('現在の画面・タブは、現状どおり復元する', () => {
    const s = sanitizeState(v1.store);
    expect(s.currentScreen).toBe('settings');
    expect(s.currentScoringTableTab).toBe('diff');
    // 開いていた設定の画面は保存せず、一覧から始める（settings.md 受入基準 8）
    expect(s.currentSettingsPage).toBe('list');
  });

  // 仕様: docs/spec/room-rule.md#受入基準（5）
  describe('対局の項目がない、この版より前の保存データ', () => {
    const roomKeys = [
      'startPoints',
      'returnPoints',
      'uma',
      'notenPenalty',
      'bustEnds',
      'riichiBelow1000',
      'warime',
      'yakitoriPoints',
      'yakitoriPt'
    ];
    const legacy = (rule: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(rule).filter(([k]) => !roomKeys.includes(k))
      );
    const mleague = initialState.savedRules['Mリーグ (M.LEAGUE)'];
    const tenhou3 = initialState.savedRules['天鳳 三麻 (Tenhou 3-player)'];

    test('名前が標準のプリセットと同じ保存済みルールは、そのプリセットの値で補う', () => {
      const s = sanitizeState({
        savedRules: {
          '天鳳 三麻 (Tenhou 3-player)': legacy(tenhou3 as never),
          自作: legacy(createRule({ honbaBonus: 500 }) as never)
        }
      });
      expect(s.savedRules['天鳳 三麻 (Tenhou 3-player)']?.uma).toEqual([
        20, 0, -20
      ]);
      // 名前がプリセットでないルールは、その人数の標準値
      expect(s.savedRules.自作?.uma).toEqual([30, 10, -10, -30]);
    });

    test('現在のルールが Mリーグと同じ内容なら、補ったあとも Mリーグと一致する', () => {
      const s = sanitizeState({ currentRule: legacy(mleague as never) });
      expect(s.currentRule).toEqual(mleague);
    });

    test('現在のルールが 天鳳 赤あり と同じ内容なら、天鳳のウマで補う', () => {
      const tenhou = initialState.savedRules['天鳳 赤あり (Tenhou with red)'];
      const s = sanitizeState({ currentRule: legacy(tenhou as never) });
      expect(s.currentRule.uma).toEqual([20, 10, -10, -20]);
    });
  });

  // 仕様: docs/spec/default-rules.md#受入基準
  test('デフォルトのルールの指定は復元する。型が違う・空の値は指定なし', () => {
    expect(
      sanitizeState({
        defaultRuleNames: { 3: '天鳳 三麻 (Tenhou 3-player)', 4: 'x' }
      }).defaultRuleNames
    ).toEqual({ 3: '天鳳 三麻 (Tenhou 3-player)', 4: 'x' });
    expect(
      sanitizeState({ defaultRuleNames: { 3: 1, 4: '' } }).defaultRuleNames
    ).toEqual({});
    expect(sanitizeState({}).defaultRuleNames).toEqual({});
  });

  test('型が違う値は初期値', () => {
    const s = sanitizeState({
      table: { round: 'up', seat: 3, continue: -1, deposit: 'a' },
      handOptions: { riichi: 'open', ippatsu: 1 },
      appConfig: { theme: 'blue', tileColor: null, showBazoro: 'yes' }
    });
    expect(s.table).toEqual(initialState.table);
    expect(s.handOptions).toEqual(initialState.handOptions);
    expect(s.appConfig).toEqual(initialState.appConfig);
  });

  test('不正な牌・枚数超過の入力は、入力を空にする', () => {
    const empty = { hand: [], melds: [], dora: [], uraDora: [], nuki: 0 };
    expect(
      sanitizeState({
        input: { hand: [{ type: 'q', n: 1 }], melds: [], dora: [] }
      }).input
    ).toEqual(empty);
    expect(
      sanitizeState({
        input: { hand: tiles('1111m1m'), melds: [], dora: [] }
      }).input
    ).toEqual(empty);
    expect(
      sanitizeState({
        input: { hand: tiles('12345678m1234567p'), melds: [], dora: [] }
      }).input
    ).toEqual(empty);
    expect(sanitizeState({ input: 'x' }).input).toEqual(empty);
  });

  test('ルールの赤牌の枚数を超える赤牌が入力されていれば、入力を空にする', () => {
    const s = sanitizeState({
      currentRule: createRule({ red: { m: 0, p: 0, s: 0 } }),
      input: { hand: tiles('0m'), melds: [], dora: [] }
    });
    expect(s.input.hand).toEqual([]);
  });

  test('存在しない副露へのフォーカスは、手牌にする', () => {
    expect(
      sanitizeState({ inputFocus: { type: 'meld', i: 2 } }).inputFocus
    ).toEqual({ type: 'hand' });
    expect(sanitizeState({ inputFocus: { type: 'x' } }).inputFocus).toEqual({
      type: 'hand'
    });
  });

  test('保存済みルールの不正な値は直し、ルールでないものは捨てる', () => {
    const s = sanitizeState({
      savedRules: { ok: createRule(), bad: { honbaBonus: 7 }, trash: 3 }
    });
    expect(s.savedRules.ok).toEqual(createRule());
    expect(s.savedRules.bad).toEqual(createRule());
    expect(s.savedRules.trash).toBeUndefined();
  });

  test('オブジェクトでなければ初期状態', () => {
    expect(sanitizeState(undefined)).toEqual(initialState);
    expect(sanitizeState([])).toEqual(initialState);
  });
});

// 仕様: docs/spec/ura-dora.md#保存データ
describe('裏ドラ表示牌の保存データ', () => {
  test('ドラ表示牌が 1 つの一覧だった保存データは、先頭 5 枚をドラ表示牌、残りを裏ドラ表示牌にする', () => {
    const s = sanitizeState({
      input: { hand: [], melds: [], dora: tiles('1m2p3p4p5p6p7p') }
    });
    expect(s.input.dora).toEqual(tiles('1m2p3p4p5p'));
    expect(s.input.uraDora).toEqual(tiles('6p7p'));
  });

  test('ドラ表示牌が 5 枚以下で、裏ドラ表示牌の項目がない保存データは、裏ドラ表示牌なしにする', () => {
    const s = sanitizeState({
      input: { hand: [], melds: [], dora: tiles('1m2p') }
    });
    expect(s.input.dora).toEqual(tiles('1m2p'));
    expect(s.input.uraDora).toEqual([]);
  });

  test('裏ドラ表示牌は、そのまま読み込める', () => {
    const s = sanitizeState({
      input: { hand: [], melds: [], dora: tiles('1m'), uraDora: tiles('2m3m') }
    });
    expect(s.input.uraDora).toEqual(tiles('2m3m'));
  });

  test('裏ドラ表示牌が 5 枚を超える、または不正な牌のときは、入力を空にする', () => {
    const empty = { hand: [], melds: [], dora: [], uraDora: [], nuki: 0 };
    expect(
      sanitizeState({
        input: { hand: [], melds: [], dora: [], uraDora: tiles('123456p') }
      }).input
    ).toEqual(empty);
    expect(
      sanitizeState({
        input: { hand: [], melds: [], dora: [], uraDora: [{ type: 'q', n: 1 }] }
      }).input
    ).toEqual(empty);
  });

  test('裏ドラ表示牌へのフォーカスを復元できる', () => {
    expect(
      sanitizeState({ inputFocus: { type: 'ura-dora' } }).inputFocus
    ).toEqual({ type: 'ura-dora' });
  });
});
