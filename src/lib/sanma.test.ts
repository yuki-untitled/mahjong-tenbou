// 3 人麻雀。受け入れ条件は仕様の「受け入れ条件」と対応させている。
// 仕様: docs/spec/sanma.md
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { nukiTiles } from './input';
import { horaBasePoint, settle } from './payment';
import { generateResult } from './result';
import { createRule, withPlayers } from './rule';
import type { Action } from './store/action';
import { reducer } from './store/index';
import { type AppState, initialState } from './store/state';
import {
  defaultOptions,
  defaultTable,
  input,
  pon,
  summarize,
  tile,
  tiles
} from './testing';
import { isAvailableTiles, isTileInGame, nextIndex } from './tile';

const sanma = (diff: Parameters<typeof createRule>[0] = {}) =>
  createRule({ players: 3, red: { m: 0 }, ...diff });

beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});

const run = (state: AppState, ...actions: Action[]) =>
  actions.reduce(reducer, state);
const sanmaState = (patch: Partial<AppState> = {}): AppState => ({
  ...initialState,
  currentRule: sanma(),
  ...patch
});
const click = (s: string): Action => ({
  type: 'click-tile-keyboard',
  payload: tile(s)
});

/** 手を評価して、和了ごとの「牌・ロン/ツモ・役」の要約を返す。 */
const horaOf = (
  hand: string,
  opts: {
    dora?: string;
    nuki?: number;
    options?: Partial<ReturnType<typeof defaultOptions>>;
    rule?: ReturnType<typeof sanma>;
  } = {}
) => {
  const result = generateResult(
    defaultTable(),
    input(hand, [], opts.dora, opts.nuki),
    { ...defaultOptions(), ...opts.options },
    opts.rule ?? sanma()
  );
  const s = summarize(result) as {
    tile: string;
    by: 'ron' | 'tsumo';
    yaku: string[];
  }[];
  return s;
};
const yakuOf = (
  list: ReturnType<typeof horaOf>,
  tileName: string,
  by: 'ron' | 'tsumo'
) => list.find(h => h.tile === tileName && h.by === by)?.yaku ?? [];

describe('牌', () => {
  test('3 人麻雀では、2 萬〜8 萬は存在しない', () => {
    expect(isTileInGame(3, tile('1m'))).toBe(true);
    expect(isTileInGame(3, tile('9m'))).toBe(true);
    for (const n of [2, 3, 4, 5, 6, 7, 8]) {
      expect(isTileInGame(3, tile(`${n}m`))).toBe(false);
    }
    expect(isTileInGame(3, tile('2p'))).toBe(true);
    expect(isTileInGame(4, tile('2m'))).toBe(true);
  });

  test('2 萬は入力できない。1 萬・9 萬は 4 枚まで入力できる', () => {
    const rule = sanma();
    expect(isAvailableTiles(rule, [], tiles('2m'))).toBe(false);
    expect(isAvailableTiles(rule, [], tiles('1111m'))).toBe(true);
    expect(isAvailableTiles(rule, [], tiles('11111m'))).toBe(false);
  });

  test('キーボードから 2 萬を入力しても、手牌は変わらない', () => {
    const s = run(sanmaState(), click('2m'), click('1m'), click('9m'));
    expect(s.input.hand).toEqual(tiles('19m'));
  });

  test('ドラ表示牌 1 萬 → ドラ 9 萬、9 萬 → 1 萬', () => {
    expect(nextIndex(0, 3)).toBe(8);
    expect(nextIndex(8, 3)).toBe(0);
    expect(nextIndex(0, 4)).toBe(1);
    expect(nextIndex(8, 4)).toBe(0);
    expect(nextIndex(9, 3)).toBe(10);
  });
});

describe('チーと風', () => {
  test('チーは追加できない', () => {
    const s = run(sanmaState(), {
      type: 'add-meld',
      payload: { type: 'chii', tile: null, includeRed: false }
    });
    expect(s.input.melds).toHaveLength(0);
    // ポンは追加できる
    const p = run(sanmaState(), {
      type: 'add-meld',
      payload: { type: 'pon', tile: null }
    });
    expect(p.input.melds).toHaveLength(1);
  });
});

describe('人数の切り替え', () => {
  test('3 人に変えると、北家・北場は東になり、赤五萬は 0 枚になる', () => {
    const s = run(
      stateWith({
        table: { ...initialState.table, seat: 'north', round: 'north' }
      }),
      {
        type: 'set-current-rule',
        payload: withPlayers(initialState.currentRule, 3)
      }
    );
    expect(s.currentRule.players).toBe(3);
    expect(s.currentRule.red.m).toBe(0);
    expect(s.table.seat).toBe('east');
    expect(s.table.round).toBe('east');
  });

  test('3 人に変えたとき、2 萬〜8 萬やチーが入力にあれば入力を消す', () => {
    const s = run(stateWith({ input: input('123m456p') }), switchTo3());
    expect(s.input.hand).toEqual([]);
  });

  test('3 人に変えたとき、2 萬〜8 萬もチーもなければ、入力を保つ', () => {
    const s = run(
      stateWith({ input: input('19m456p', [pon('1z')]) }),
      switchTo3()
    );
    expect(s.input.hand).toEqual(tiles('19m456p'));
    expect(s.input.melds).toHaveLength(1);
  });

  test('4 人に戻すと入力を保ち、抜きドラは 0 になる。赤五萬は標準の 1 枚に戻る', () => {
    const s = run(sanmaState({ input: input('19m456p', [], '', 2) }), {
      type: 'set-current-rule',
      payload: withPlayers(sanma(), 4)
    });
    expect(s.currentRule.players).toBe(4);
    expect(s.currentRule.red.m).toBe(1);
    expect(s.input.hand).toEqual(tiles('19m456p'));
    expect(s.input.nuki).toBe(0);
  });
});

const stateWith = (patch: Partial<AppState>): AppState => ({
  ...initialState,
  ...patch
});
const switchTo3 = (): Action => ({
  type: 'set-current-rule',
  payload: withPlayers(initialState.currentRule, 3)
});

describe('抜きドラの入力', () => {
  const setNuki = (n: number): Action => ({ type: 'set-nuki', payload: n });

  test('0〜4 枚の範囲で設定できる', () => {
    expect(run(sanmaState(), setNuki(2)).input.nuki).toBe(2);
    expect(run(sanmaState(), setNuki(9)).input.nuki).toBe(4);
    expect(run(sanmaState(), setNuki(-1)).input.nuki).toBe(0);
  });

  test('4 人麻雀では設定できない', () => {
    expect(run(initialState, setNuki(1)).input.nuki).toBe(0);
  });

  test('北の合計が 4 枚を超える入力は受け付けない', () => {
    // 手牌に北が 2 枚、ドラ表示牌に北が 1 枚 → 抜きドラは残り 1 枚まで
    const s = run(
      sanmaState({
        input: { ...input('44z19m', [], '4z'), nuki: 0 }
      }),
      setNuki(3)
    );
    expect(s.input.nuki).toBe(1);
  });

  test('抜きドラがあると、北は手牌に入力できる枚数が減る', () => {
    const s = run(sanmaState({ input: input('', [], '', 4) }), click('4z'));
    expect(s.input.hand).toEqual([]);
  });

  test('抜きドラを入力すると、天和・地和は外れる', () => {
    const s = run(
      sanmaState({
        handOptions: { ...initialState.handOptions, tenho: true }
      }),
      setNuki(1)
    );
    expect(s.handOptions.tenho).toBe(false);
  });
});

describe('ドラ・抜きドラ', () => {
  test('ドラ表示牌 1 萬、手牌に 9 萬 2 枚（和了牌は 1 萬）→ ドラ 2 飜', () => {
    const list = horaOf('11m99m123p456p789s', { dora: '1m' });
    expect(yakuOf(list, '1m', 'ron')).toContain('dora:2');
  });

  test('ドラ表示牌 1 萬、和了牌が 9 萬のとき、手牌の 9 萬と合わせてドラ 3 飜', () => {
    const list = horaOf('11m99m123p456p789s', { dora: '1m' });
    expect(yakuOf(list, '9m', 'ron')).toContain('dora:3');
  });

  test('抜きドラ 2 枚 + ドラ表示牌 西 → 抜きドラ 2 飜 + ドラ 2 飜', () => {
    const list = horaOf('234p567p789s1122z', { dora: '3z', nuki: 2 });
    const yaku = yakuOf(list, '1z', 'ron');
    expect(yaku).toContain('nuki-dora:2');
    expect(yaku).toContain('dora:2');
  });

  test('抜きドラがなければ、抜きドラの役は付かない', () => {
    const list = horaOf('234p567p789s1122z', { dora: '3z' });
    expect(yakuOf(list, '1z', 'ron').some(y => y.startsWith('nuki'))).toBe(
      false
    );
  });

  test('抜きドラの北は、牌の種類で決まる役に含まれる（断么九は成立しない）', () => {
    const hand = '234p666p234s7788p';
    expect(yakuOf(horaOf(hand), '7p', 'ron')).toContain('tanyao:1');
    expect(yakuOf(horaOf(hand, { nuki: 1 }), '7p', 'ron')).not.toContain(
      'tanyao:1'
    );
  });

  test('抜きドラの北があると、清一色は混一色になる', () => {
    const hand = '222p567p789p1199p';
    expect(yakuOf(horaOf(hand), '1p', 'ron')).toContain('chinitsu:6');
    const withNuki = yakuOf(horaOf(hand, { nuki: 1 }), '1p', 'ron');
    expect(withNuki).not.toContain('chinitsu:6');
    expect(withNuki).toContain('honitsu:3');
  });

  test('抜きドラは、役がドラのみの扱い（役無し）を変えない', () => {
    // 役がなく、ドラと抜きドラだけの手は 0 点
    const hora = generateResult(
      defaultTable(),
      input('123p456p789s3344z', [], '', 1),
      defaultOptions(),
      sanma()
    );
    if (hora?.type !== 'hora-shanten' || hora.info.type !== 'hora')
      throw new Error();
    const rons = hora.info.hora.filter(h => h.by === 'ron');
    expect(rons.length).toBeGreaterThan(0);
    for (const ron of rons) expect(horaBasePoint(ron, sanma())).toBe(0);
  });
});

describe('嶺上開花・天和', () => {
  const hand = '234p567p789s1122z';

  test('抜きドラがあれば、槓子がなくても嶺上開花が成立し、ツモ和了だけになる', () => {
    const list = horaOf(hand, { nuki: 1, options: { rinshan: true } });
    expect(yakuOf(list, '1z', 'tsumo')).toContain('rinshan:1');
    expect(list.some(h => h.by === 'ron')).toBe(false);
  });

  test('抜きドラも槓子もなければ、嶺上開花は成立しない', () => {
    const list = horaOf(hand, { options: { rinshan: true } });
    expect(yakuOf(list, '1z', 'tsumo')).not.toContain('rinshan:1');
  });

  test('抜きドラがあれば、天和は成立しない', () => {
    const list = horaOf(hand, { nuki: 1, options: { tenho: true } });
    const names = list.flatMap(h => h.yaku.map(y => y.split(':')[0]));
    expect(names).not.toContain('tenho');
    expect(names).not.toContain('chiho');
  });
});

describe('待ち牌', () => {
  test('テンパイの待ちに、2 萬〜8 萬は現れない', () => {
    const result = generateResult(
      defaultTable(),
      input('1m123p456p789s11z'),
      defaultOptions(),
      sanma()
    );
    const text = JSON.stringify(summarize(result));
    expect(text).not.toMatch(/[2-8]m/);
  });

  test('抜きドラの北は、北の残り枚数に数える', () => {
    const result = generateResult(
      defaultTable(),
      input('234p567p789s11z44z', [], '', 2),
      defaultOptions(),
      sanma()
    );
    const s = summarize(result) as { tile: string }[] | { tempai: string[] };
    // 待ちは 1z と 4z の双碰。北は抜きドラ 2 枚 + 手牌 2 枚で、和了牌にならない
    const tiles = Array.isArray(s) ? s.map(h => h.tile) : s.tempai;
    expect(tiles.some(t => t.startsWith('4z'))).toBe(false);
  });
});

describe('ツモ精算・本場', () => {
  const base = 2000;
  const p = { continue: 0, deposit: 0, honbaBonus: 100, players: 3 as const };
  const pays = (s: ReturnType<typeof settle>) =>
    s.payers.map(x => `${x.role}:${x.amount}x${x.count}`);

  test('子のツモ・ツモ損 → 親 4000、子 2000（合計 6000）', () => {
    const s = settle(base, {
      ...p,
      by: 'tsumo',
      isDealer: false,
      tsumoSettlement: 'tsumo-loss'
    });
    expect(pays(s)).toEqual(['non-dealer:2000x1', 'dealer:4000x1']);
    expect(s.total).toBe(6000);
  });

  test('子のツモ・北家折半 → 親 5000、子 3000（合計 8000）', () => {
    const s = settle(base, {
      ...p,
      by: 'tsumo',
      isDealer: false,
      tsumoSettlement: 'north-split'
    });
    expect(pays(s)).toEqual(['non-dealer:3000x1', 'dealer:5000x1']);
    expect(s.total).toBe(8000);
  });

  test('親のツモ・ツモ損 → 子 4000 オール、北家折半 → 6000 オール', () => {
    expect(
      pays(
        settle(base, {
          ...p,
          by: 'tsumo',
          isDealer: true,
          tsumoSettlement: 'tsumo-loss'
        })
      )
    ).toEqual(['non-dealer:4000x2']);
    expect(
      pays(
        settle(base, {
          ...p,
          by: 'tsumo',
          isDealer: true,
          tsumoSettlement: 'north-split'
        })
      )
    ).toEqual(['non-dealer:6000x2']);
  });

  test('ロンの支払いは四人麻雀と同じ', () => {
    expect(pays(settle(base, { ...p, by: 'ron', isDealer: false }))).toEqual([
      'discarder:8000x1'
    ]);
    expect(pays(settle(base, { ...p, by: 'ron', isDealer: true }))).toEqual([
      'discarder:12000x1'
    ]);
  });

  test('2 本場（100 点）: ロンは 400（2 人分）、ツモは支払者 1 人あたり 200', () => {
    const ron = settle(base, {
      ...p,
      continue: 2,
      by: 'ron',
      isDealer: false
    });
    expect(ron.payers[0]?.bonus).toBe(400);
    expect(ron.bonusTotal).toBe(400);
    const tsumo = settle(base, {
      ...p,
      continue: 2,
      by: 'tsumo',
      isDealer: false,
      tsumoSettlement: 'tsumo-loss'
    });
    expect(tsumo.payers.map(x => x.bonus)).toEqual([200, 200]);
    expect(tsumo.bonusTotal).toBe(400);
  });

  test('4 人麻雀の支払いは、人数を省略しても変わらない', () => {
    const four = settle(base, {
      ...p,
      players: 4,
      by: 'ron',
      isDealer: false,
      continue: 2
    });
    expect(four.payers[0]?.bonus).toBe(600);
    const omitted = settle(base, {
      continue: 2,
      deposit: 0,
      honbaBonus: 100,
      by: 'tsumo',
      isDealer: true
    });
    expect(pays(omitted)).toEqual(['non-dealer:4000x3']);
  });

  test('3 人麻雀の合計: ツモ損は 4 人麻雀より少なく、北家折半は同じ', () => {
    const four = settle(base, {
      ...p,
      players: 4,
      by: 'tsumo',
      isDealer: false
    });
    const loss = settle(base, {
      ...p,
      by: 'tsumo',
      isDealer: false,
      tsumoSettlement: 'tsumo-loss'
    });
    const split = settle(base, {
      ...p,
      by: 'tsumo',
      isDealer: false,
      tsumoSettlement: 'north-split'
    });
    expect(loss.total).toBeLessThan(four.total);
    expect(split.total).toBe(four.total);
  });
});

describe('抜きドラの牌', () => {
  test('抜きドラの枚数だけ北の配列を返す', () => {
    expect(nukiTiles(0)).toEqual([]);
    expect(nukiTiles(3)).toEqual(tiles('444z'));
  });
});
