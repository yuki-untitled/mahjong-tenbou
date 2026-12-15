// 仕様: docs/spec/game-room.md
import { describe, expect, test } from 'vitest';
import { createRule } from '../rule';
import {
  type ApplyResult,
  applyEvent,
  createRoomState,
  currentRound,
  dealerSeat,
  defaultRoomConfig,
  isValidBase,
  normalizeName,
  standings,
  totalRounds,
  validateRoomConfig
} from './engine';
import type { RoomEvent, RoomState } from './types';
import { maxLogEntries } from './types';

const now = 1_700_000_000_000;

// 順位とポイントの例は、ウマ +20 +10 −10 −20 で書いてある。
const startedRoom = (
  rule = createRule({ uma: [20, 10, -10, -20] }),
  patch: Partial<ReturnType<typeof defaultRoomConfig>> = {}
): RoomState => {
  const config = { ...defaultRoomConfig(rule), ...patch };
  let state = createRoomState(config, 'A', 0);
  state = {
    ...state,
    members: state.members.map((m, i) => m ?? { name: `P${i}` })
  };
  return ok(applyEvent(state, { type: 'start' }, 0, now));
};

const ok = (r: ApplyResult): RoomState => {
  if (!r.ok) throw new Error(`error: ${r.error}`);
  return r.state;
};
const apply = (state: RoomState, event: RoomEvent, actor = 0) =>
  applyEvent(state, event, actor, now);
const run = (state: RoomState, ...events: RoomEvent[]) =>
  events.reduce((s, e) => ok(apply(s, e)), state);
const withGame = (state: RoomState, patch: Partial<RoomState['game']>) => ({
  ...state,
  game: { ...state.game, ...patch }
});

const ron = (
  winner: number,
  discarder: number,
  base: number
): Extract<RoomEvent, { type: 'hora' }> => ({
  type: 'hora',
  by: 'ron',
  discarder,
  winners: [{ seat: winner, base }]
});
const tsumo = (
  winner: number,
  base: number
): Extract<RoomEvent, { type: 'hora' }> => ({
  type: 'hora',
  by: 'tsumo',
  winners: [{ seat: winner, base }]
});

describe('設定', () => {
  // 仕様: docs/spec/room-rule.md#受入基準
  test('設定の値は、ルールの値（標準は Mリーグ / 3 人は 3 人の標準）と同じ', () => {
    const four = defaultRoomConfig(createRule());
    expect(four).toMatchObject({
      length: 'tonnan',
      startPoints: 25000,
      returnPoints: 30000,
      uma: [30, 10, -10, -30],
      notenPenalty: 3000,
      bustEnds: true
    });
    const three = defaultRoomConfig(createRule({ players: 3 }));
    expect(three).toMatchObject({
      startPoints: 35000,
      returnPoints: 40000,
      uma: [15, 0, -15],
      notenPenalty: 2000
    });
  });

  test('ルールを変えると、設定の値も変わる（受入基準 11）', () => {
    const c = defaultRoomConfig(
      createRule({
        startPoints: 30000,
        returnPoints: 30000,
        uma: [10, 5, -5, -10],
        notenPenalty: 1000,
        bustEnds: false
      })
    );
    expect(c).toMatchObject({
      startPoints: 30000,
      returnPoints: 30000,
      uma: [10, 5, -5, -10],
      notenPenalty: 1000,
      bustEnds: false
    });
  });

  test('標準の設定は検証を通る', () => {
    expect(validateRoomConfig(defaultRoomConfig(createRule()))).not.toBeNull();
    expect(
      validateRoomConfig(defaultRoomConfig(createRule({ players: 3 })))
    ).not.toBeNull();
  });

  test('不正な設定は拒否する', () => {
    const c = defaultRoomConfig(createRule());
    expect(validateRoomConfig(null)).toBeNull();
    expect(validateRoomConfig({ ...c, length: 'x' })).toBeNull();
    expect(validateRoomConfig({ ...c, startPoints: 25050 })).toBeNull();
    expect(validateRoomConfig({ ...c, startPoints: -100 })).toBeNull();
    expect(validateRoomConfig({ ...c, uma: [20, 10, -10] })).toBeNull();
    expect(validateRoomConfig({ ...c, uma: [20, 10, -10, -10] })).toBeNull();
    expect(validateRoomConfig({ ...c, bustEnds: 1 })).toBeNull();
  });

  test('名前は 1〜12 文字', () => {
    expect(normalizeName(' 東 ')).toBe('東');
    expect(normalizeName('')).toBeNull();
    expect(normalizeName('   ')).toBeNull();
    expect(normalizeName('あ'.repeat(12))).toBe('あ'.repeat(12));
    expect(normalizeName('あ'.repeat(13))).toBeNull();
    expect(normalizeName('a\nb')).toBeNull();
    expect(normalizeName(3)).toBeNull();
  });

  test('局の数', () => {
    const rule = createRule();
    expect(totalRounds({ ...defaultRoomConfig(rule), length: 'tonpu' })).toBe(
      4
    );
    expect(totalRounds(defaultRoomConfig(rule))).toBe(8);
    expect(totalRounds(defaultRoomConfig(createRule({ players: 3 })))).toBe(6);
  });

  test('基本点は、符・飜から決まる値か満貫以上の値だけ', () => {
    expect(isValidBase(1920)).toBe(true);
    expect(isValidBase(960)).toBe(true);
    expect(isValidBase(2000)).toBe(true);
    expect(isValidBase(16000)).toBe(true);
    expect(isValidBase(1500)).toBe(false);
    expect(isValidBase(-2000)).toBe(false);
    expect(isValidBase('2000')).toBe(false);
  });
});

describe('開始', () => {
  test('全席が埋まるまで、開始できない', () => {
    const state = createRoomState(defaultRoomConfig(createRule()), 'A', 0);
    expect(apply(state, { type: 'start' })).toEqual({
      ok: false,
      error: 'seats-not-full'
    });
  });

  test('作成者だけが開始できる', () => {
    const state = createRoomState(defaultRoomConfig(createRule()), 'A', 0);
    const full = {
      ...state,
      members: state.members.map((m, i) => m ?? { name: `P${i}` })
    };
    expect(apply(full, { type: 'start' }, 1)).toEqual({
      ok: false,
      error: 'not-creator'
    });
    expect(apply(full, { type: 'start' }, 0).ok).toBe(true);
  });

  test('開始前は、和了などを受け付けない', () => {
    const state = createRoomState(defaultRoomConfig(createRule()), 'A', 0);
    expect(apply(state, { type: 'riichi', seat: 0 })).toEqual({
      ok: false,
      error: 'not-started'
    });
  });

  test('開始後に、再び開始できない', () => {
    expect(apply(startedRoom(), { type: 'start' })).toEqual({
      ok: false,
      error: 'already-started'
    });
  });

  test('開始した時点では、全員が開始点で東 1 局', () => {
    const s = startedRoom();
    expect(s.game.scores).toEqual([25000, 25000, 25000, 25000]);
    expect(currentRound(s.game, 4)).toEqual({ wind: 'east', number: 1 });
    expect(dealerSeat(s)).toBe(0);
  });
});

describe('立直', () => {
  test('立直 2 人 → 各 −1000、供託 2', () => {
    const s = run(
      startedRoom(),
      { type: 'riichi', seat: 1 },
      { type: 'riichi', seat: 2 }
    );
    expect(s.game.scores).toEqual([25000, 24000, 24000, 25000]);
    expect(s.game.deposit).toBe(2);
    expect(s.game.riichi).toEqual([false, true, true, false]);
  });

  test('同じ局で 2 回は立直できない', () => {
    const s = run(startedRoom(), { type: 'riichi', seat: 1 });
    expect(apply(s, { type: 'riichi', seat: 1 })).toEqual({
      ok: false,
      error: 'already-riichi'
    });
  });

  test('1000 点未満では立直できない', () => {
    const s = withGame(startedRoom(), { scores: [25000, 900, 25000, 25000] });
    expect(apply(s, { type: 'riichi', seat: 1 })).toEqual({
      ok: false,
      error: 'insufficient-points'
    });
    const exact = withGame(startedRoom(), {
      scores: [25000, 1000, 25000, 25000]
    });
    expect(apply(exact, { type: 'riichi', seat: 1 }).ok).toBe(true);
  });

  test('存在しない席は拒否する', () => {
    expect(apply(startedRoom(), { type: 'riichi', seat: 4 }).ok).toBe(false);
    expect(apply(startedRoom(), { type: 'riichi', seat: -1 }).ok).toBe(false);
    expect(apply(startedRoom(), { type: 'riichi', seat: 1.5 }).ok).toBe(false);
  });
});

describe('和了', () => {
  test('子の満貫ロン（基本点 2000）→ 和了者 +8000、放銃者 −8000', () => {
    const s = run(startedRoom(), ron(1, 2, 2000));
    expect(s.game.scores).toEqual([25000, 33000, 17000, 25000]);
    // 子の和了なので、親が次の席に移り、本場は 0
    expect(dealerSeat(s)).toBe(1);
    expect(s.game.honba).toBe(0);
  });

  test('親の満貫ロン → +12000、親は続き、本場 1', () => {
    const s = run(startedRoom(), ron(0, 3, 2000));
    expect(s.game.scores).toEqual([37000, 25000, 25000, 13000]);
    expect(dealerSeat(s)).toBe(0);
    expect(s.game.honba).toBe(1);
  });

  test('子が 2000・4000 をツモ、供託 1 → 和了者 +8000 + 1000、親 −4000、他の子 各 −2000', () => {
    const s = run(startedRoom(), { type: 'riichi', seat: 3 }, tsumo(1, 2000));
    // 立直した 3 番は −1000 から −2000
    expect(s.game.scores).toEqual([21000, 34000, 23000, 22000]);
    expect(s.game.deposit).toBe(0);
  });

  test('本場は和了者が受け取る（ロン 1 本場: +300）', () => {
    const s0 = withGame(startedRoom(), { honba: 1 });
    const s = run(s0, ron(1, 2, 2000));
    expect(s.game.scores).toEqual([25000, 33300, 16700, 25000]);
  });

  test('本場のツモは、支払者 1 人あたり +100', () => {
    const s0 = withGame(startedRoom(), { honba: 2 });
    const s = run(s0, tsumo(0, 2000));
    // 親の満貫 4000 オール + 200 ずつ
    expect(s.game.scores).toEqual([
      25000 + 12000 + 600,
      25000 - 4200,
      25000 - 4200,
      25000 - 4200
    ]);
  });

  test('ダブロン: 供託と本場は、放銃者の下家に近い和了者だけが受け取る', () => {
    const s0 = withGame(startedRoom(), { honba: 1, deposit: 2 });
    const s = run(s0, {
      type: 'hora',
      by: 'ron',
      discarder: 1,
      winners: [
        { seat: 0, base: 2000 },
        { seat: 3, base: 2000 }
      ]
    });
    // 放銃者 1 の下家は 2、その次が 3、0 の順。3 が先頭。
    // 0（親）: 12000、3（子）: 8000 + 300 + 2000
    expect(s.game.scores[3]).toBe(25000 + 8000 + 300 + 2000);
    expect(s.game.scores[0]).toBe(25000 + 12000);
    expect(s.game.scores[1]).toBe(25000 - 12000 - 8000 - 300);
    expect(s.game.deposit).toBe(0);
    // 親が和了したので連荘
    expect(dealerSeat(s)).toBe(0);
    expect(s.game.honba).toBe(2);
  });

  test('点数の合計は変わらない（供託を含む）', () => {
    const s = run(
      startedRoom(),
      { type: 'riichi', seat: 0 },
      { type: 'riichi', seat: 1 },
      ron(2, 1, 3000)
    );
    expect(
      s.game.scores.reduce((a, b) => a + b, 0) + s.game.deposit * 1000
    ).toBe(100000);
  });

  test('無効な入力は拒否して、状態を変えない', () => {
    const s = startedRoom();
    const invalid: RoomEvent[] = [
      { type: 'hora', by: 'ron', winners: [{ seat: 0, base: 2000 }] },
      ron(0, 0, 2000),
      ron(0, 1, 1234),
      { type: 'hora', by: 'tsumo', winners: [] },
      {
        type: 'hora',
        by: 'tsumo',
        winners: [
          { seat: 0, base: 2000 },
          { seat: 1, base: 2000 }
        ]
      },
      {
        type: 'hora',
        by: 'ron',
        discarder: 0,
        winners: [
          { seat: 1, base: 2000 },
          { seat: 1, base: 2000 }
        ]
      },
      ron(7, 1, 2000)
    ];
    for (const e of invalid) {
      expect(apply(s, e)).toEqual({ ok: false, error: 'invalid' });
    }
  });

  test('トリプルロンは 4 人のルームで入力できる', () => {
    const e: RoomEvent = {
      type: 'hora',
      by: 'ron',
      discarder: 0,
      winners: [1, 2, 3].map(seat => ({ seat, base: 2000 }))
    };
    expect(apply(startedRoom(), e).ok).toBe(true);
  });
});

describe('3 人のルーム', () => {
  const rule = (t: 'tsumo-loss' | 'north-split' = 'tsumo-loss') =>
    createRule({ players: 3, tsumoSettlement: t });

  test('子のツモ・ツモ損 → 親 −4000、子 −2000、和了者 +6000', () => {
    const s = run(startedRoom(rule()), tsumo(1, 2000));
    expect(s.game.scores).toEqual([31000, 41000, 33000]);
  });

  test('子のツモ・北家折半 → 親 −5000、子 −3000、和了者 +8000', () => {
    const s = run(startedRoom(rule('north-split')), tsumo(1, 2000));
    expect(s.game.scores).toEqual([30000, 43000, 32000]);
  });

  test('親のツモ → 子 4000 オール（ツモ損）／6000 オール（北家折半）', () => {
    expect(run(startedRoom(rule()), tsumo(0, 2000)).game.scores).toEqual([
      43000, 31000, 31000
    ]);
    expect(
      run(startedRoom(rule('north-split')), tsumo(0, 2000)).game.scores
    ).toEqual([47000, 29000, 29000]);
  });

  test('2 本場のロンは、放銃者が 400 追加、ツモは各 200 追加', () => {
    const s0 = withGame(startedRoom(rule()), { honba: 2 });
    expect(run(s0, ron(1, 2, 2000)).game.scores).toEqual([35000, 43400, 26600]);
    const t = run(s0, tsumo(1, 2000));
    expect(t.game.scores).toEqual([
      35000 - 4200,
      35000 + 6000 + 400,
      35000 - 2200
    ]);
  });

  test('3 人のルームの席は 3 つで、東 3 局の次は南 1 局', () => {
    const s = startedRoom(rule());
    expect(s.game.scores).toHaveLength(3);
    const after = run(s, ron(1, 0, 2000), ron(2, 0, 2000), ron(0, 1, 2000));
    expect(currentRound(after.game, 3)).toEqual({ wind: 'south', number: 1 });
  });

  test('3 人のルームでは、四風連打・四家立直・三家和は入力できない', () => {
    const s = startedRoom(rule());
    for (const reason of ['four-winds', 'four-riichi', 'triple-ron'] as const) {
      expect(apply(s, { type: 'ryukyoku', kind: 'abortive', reason }).ok).toBe(
        false
      );
    }
    expect(
      apply(s, { type: 'ryukyoku', kind: 'abortive', reason: 'nine-terminals' })
        .ok
    ).toBe(true);
  });

  test('ダブロンは 2 人まで', () => {
    const e: RoomEvent = {
      type: 'hora',
      by: 'ron',
      discarder: 0,
      winners: [1, 2].map(seat => ({ seat, base: 2000 }))
    };
    expect(apply(startedRoom(rule()), e).ok).toBe(true);
    expect(
      apply(startedRoom(rule()), {
        ...e,
        winners: [0, 1, 2].map(seat => ({ seat, base: 2000 }))
      }).ok
    ).toBe(false);
  });
});

describe('流局', () => {
  test('親が 1 本場でテンパイ流局（1 人テンパイ）→ +3000、他の 3 人が各 −1000。本場 2、親は続く', () => {
    const s0 = withGame(startedRoom(), { honba: 1 });
    const s = run(s0, { type: 'ryukyoku', kind: 'exhaustive', tenpai: [0] });
    expect(s.game.scores).toEqual([28000, 24000, 24000, 24000]);
    expect(s.game.honba).toBe(2);
    expect(dealerSeat(s)).toBe(0);
  });

  test('親がノーテンなら、親が移る。本場は 1 増える', () => {
    const s = run(startedRoom(), {
      type: 'ryukyoku',
      kind: 'exhaustive',
      tenpai: [1, 2]
    });
    expect(s.game.scores).toEqual([23500, 26500, 26500, 23500]);
    expect(dealerSeat(s)).toBe(1);
    expect(s.game.honba).toBe(1);
  });

  test('全員テンパイ・全員ノーテンのときは、点数が動かない', () => {
    const all = run(startedRoom(), {
      type: 'ryukyoku',
      kind: 'exhaustive',
      tenpai: [0, 1, 2, 3]
    });
    expect(all.game.scores).toEqual([25000, 25000, 25000, 25000]);
    expect(dealerSeat(all)).toBe(0);
    const none = run(startedRoom(), {
      type: 'ryukyoku',
      kind: 'exhaustive',
      tenpai: []
    });
    expect(none.game.scores).toEqual([25000, 25000, 25000, 25000]);
    expect(dealerSeat(none)).toBe(1);
  });

  test('3 人のルームのノーテン罰符は 2000 点', () => {
    const rule = createRule({ players: 3 });
    const s = run(startedRoom(rule), {
      type: 'ryukyoku',
      kind: 'exhaustive',
      tenpai: [0]
    });
    expect(s.game.scores).toEqual([37000, 34000, 34000]);
    const two = run(startedRoom(rule), {
      type: 'ryukyoku',
      kind: 'exhaustive',
      tenpai: [0, 1]
    });
    expect(two.game.scores).toEqual([36000, 36000, 33000]);
  });

  test('供託は、流局で次の局に持ち越す', () => {
    const s = run(
      startedRoom(),
      { type: 'riichi', seat: 1 },
      { type: 'ryukyoku', kind: 'exhaustive', tenpai: [1] }
    );
    expect(s.game.deposit).toBe(1);
    expect(s.game.riichi).toEqual([false, false, false, false]);
  });

  test('途中流局: 点数は動かず、本場が 1 増え、親は変わらない', () => {
    const s = run(startedRoom(), {
      type: 'ryukyoku',
      kind: 'abortive',
      reason: 'four-winds'
    });
    expect(s.game.scores).toEqual([25000, 25000, 25000, 25000]);
    expect(s.game.honba).toBe(1);
    expect(dealerSeat(s)).toBe(0);
  });

  test('テンパイの席が不正なら拒否する', () => {
    const s = startedRoom();
    for (const tenpai of [[4], [0, 0], [-1]]) {
      expect(
        apply(s, { type: 'ryukyoku', kind: 'exhaustive', tenpai })
      ).toEqual({ ok: false, error: 'invalid' });
    }
  });
});

describe('終局', () => {
  const lastRound = (s: RoomState) =>
    withGame(s, { roundIndex: totalRounds(s.config) - 1 });

  test('最終局で親が連荘せずに交代したとき、終局', () => {
    const s = run(lastRound(startedRoom()), ron(1, 2, 2000));
    expect(s.game.phase).toBe('ended');
    expect(s.game.endReason).toBe('finished');
  });

  test('最終局でも、親が和了すれば続く', () => {
    const s = run(lastRound(startedRoom()), ron(3, 0, 2000));
    // 最終局の親は 3 番。3 番の和了は連荘
    expect(s.game.phase).toBe('playing');
    expect(s.game.honba).toBe(1);
  });

  test('東風戦は東 4 局まで', () => {
    const s = startedRoom(createRule(), { length: 'tonpu' });
    const end = run(s, ron(1, 2, 2000), ron(2, 3, 2000), ron(3, 0, 2000));
    expect(end.game.phase).toBe('playing');
    expect(run(end, ron(0, 1, 2000)).game.phase).toBe('ended');
  });

  test('最終局のノーテン流局で親が交代するとき、終局', () => {
    const s = run(lastRound(startedRoom()), {
      type: 'ryukyoku',
      kind: 'exhaustive',
      tenpai: []
    });
    expect(s.game.phase).toBe('ended');
  });

  test('持ち点が 0 点未満になったら、その局の処理後に終局（トビ）', () => {
    const s0 = withGame(startedRoom(), { scores: [30000, 30000, 5000, 35000] });
    const s = run(s0, ron(0, 2, 2000));
    expect(s.game.scores[2]).toBe(-7000);
    expect(s.game.phase).toBe('ended');
    expect(s.game.endReason).toBe('bust');
  });

  test('0 点ちょうどは、終局しない', () => {
    const s0 = withGame(startedRoom(), { scores: [30000, 20000, 8000, 42000] });
    const s = run(s0, ron(1, 2, 2000));
    expect(s.game.scores[2]).toBe(0);
    expect(s.game.phase).toBe('playing');
  });

  test('トビ終了なしの設定では、続く', () => {
    const s0 = withGame(startedRoom(createRule(), { bustEnds: false }), {
      scores: [30000, 30000, 5000, 35000]
    });
    expect(run(s0, ron(0, 2, 2000)).game.phase).toBe('playing');
  });

  test('「終局」で、その時点で終局にできる', () => {
    const s = run(startedRoom(), { type: 'end' });
    expect(s.game.phase).toBe('ended');
    expect(s.game.endReason).toBe('manual');
  });

  test('終局後は、和了・流局・立直を受け付けない', () => {
    const s = run(startedRoom(), { type: 'end' });
    for (const e of [
      ron(1, 2, 2000),
      { type: 'riichi', seat: 0 } as const,
      { type: 'ryukyoku', kind: 'abortive', reason: 'nine-terminals' } as const,
      { type: 'end' } as const
    ]) {
      expect(apply(s, e)).toEqual({ ok: false, error: 'ended' });
    }
  });
});

describe('1 つ戻す', () => {
  test('和了を記録 → 1 つ戻す → 点数・親・本場・供託が和了前に戻る', () => {
    const before = run(startedRoom(), { type: 'riichi', seat: 2 });
    const after = run(before, ron(1, 3, 2000));
    expect(after.game).not.toEqual(before.game);
    const undone = run(after, { type: 'undo' });
    expect(undone.game).toEqual(before.game);
    expect(undone.log).toHaveLength(1);
  });

  test('繰り返すと、最初の状態まで戻れる。それ以上は戻せない', () => {
    const start = startedRoom();
    const s = run(start, { type: 'riichi', seat: 0 }, ron(1, 2, 2000), {
      type: 'ryukyoku',
      kind: 'abortive',
      reason: 'four-winds'
    });
    const back = run(s, { type: 'undo' }, { type: 'undo' }, { type: 'undo' });
    expect(back.game).toEqual(start.game);
    expect(back.log).toEqual([]);
    expect(apply(back, { type: 'undo' })).toEqual({
      ok: false,
      error: 'nothing-to-undo'
    });
  });

  test('立直も 1 つ戻せる', () => {
    const s = run(startedRoom(), { type: 'riichi', seat: 1 }, { type: 'undo' });
    expect(s.game.scores[1]).toBe(25000);
    expect(s.game.deposit).toBe(0);
    expect(s.game.riichi[1]).toBe(false);
  });

  test('終局につながった記録を戻すと、終局前の状態に戻る', () => {
    const last = withGame(startedRoom(), { roundIndex: 7 });
    const ended = run(last, ron(1, 2, 2000));
    expect(ended.game.phase).toBe('ended');
    const back = run(ended, { type: 'undo' });
    expect(back.game).toEqual(last.game);
    expect(back.game.phase).toBe('playing');
    // 入力を再び受け付ける
    expect(apply(back, ron(1, 2, 2000)).ok).toBe(true);
  });

  test('「終局」で終局にした場合は、終局を取り消す操作が 1 つ戻す', () => {
    const playing = run(startedRoom(), ron(1, 2, 2000));
    const ended = run(playing, { type: 'end' });
    const back = run(ended, { type: 'undo' });
    expect(back.game).toEqual(playing.game);
    expect(back.log).toHaveLength(1);
  });

  test('開始前は戻せない', () => {
    const state = createRoomState(defaultRoomConfig(createRule()), 'A', 0);
    expect(apply(state, { type: 'undo' })).toEqual({
      ok: false,
      error: 'not-started'
    });
  });
});

describe('記録', () => {
  test('局・本場・結果・点数の増減・入力した人・時刻を残す', () => {
    const s0 = withGame(startedRoom(), { honba: 1 });
    const s = ok(applyEvent(s0, ron(1, 2, 2000), 3, now + 5));
    expect(s.log).toHaveLength(1);
    expect(s.log[0]).toMatchObject({
      n: 1,
      at: now + 5,
      by: 3,
      roundIndex: 0,
      honba: 1,
      detail: {
        kind: 'hora',
        by: 'ron',
        discarder: 2,
        winners: [{ seat: 1, base: 2000 }]
      },
      deltas: [0, 8300, -8300, 0]
    });
  });

  test('立直は、独立した記録になる', () => {
    const s = run(startedRoom(), { type: 'riichi', seat: 1 });
    expect(s.log[0]?.detail).toEqual({ kind: 'riichi', seat: 1 });
    expect(s.log[0]?.deltas).toEqual([0, -1000, 0, 0]);
  });

  test('記録は 2000 件まで。超えたら新しい記録を拒否する', () => {
    const entry = {
      n: 1,
      at: now,
      by: 0,
      roundIndex: 0,
      honba: 0,
      detail: { kind: 'end' } as const,
      deltas: [0, 0, 0, 0],
      before: startedRoom().game
    };
    const s = {
      ...startedRoom(),
      log: Array.from({ length: maxLogEntries }, (_, i) => ({
        ...entry,
        n: i + 1
      }))
    };
    expect(apply(s, { type: 'riichi', seat: 0 })).toEqual({
      ok: false,
      error: 'log-full'
    });
    // 取り消しはできる
    expect(apply(s, { type: 'undo' }).ok).toBe(true);
  });

  test('操作した席が不正なら拒否する', () => {
    expect(applyEvent(startedRoom(), { type: 'end' }, 9, now).ok).toBe(false);
  });
});

describe('順位とポイント', () => {
  const finalState = (scores: number[]) =>
    withGame(startedRoom(), { scores, phase: 'ended', endReason: 'manual' });

  test('仕様の例: 40000/30000/20000/10000 → +50.0 / +10.0 / −20.0 / −40.0、合計 0', () => {
    const r = standings(finalState([40000, 30000, 20000, 10000]));
    expect(r.map(x => x.points)).toEqual([50, 10, -20, -40]);
    expect(r.map(x => x.rank)).toEqual([1, 2, 3, 4]);
    expect(r.reduce((a, x) => a + x.points, 0)).toBe(0);
  });

  test('同点は、起家に近い席が上位', () => {
    const r = standings(finalState([25000, 25000, 25000, 25000]));
    expect(r.map(x => x.rank)).toEqual([1, 2, 3, 4]);
  });

  test('場に残った供託は、1 位が受け取る', () => {
    const s = withGame(startedRoom(), {
      scores: [24000, 33000, 21000, 21000],
      deposit: 1,
      phase: 'ended',
      endReason: 'manual'
    });
    const r = standings(s);
    expect(r[1]?.score).toBe(34000);
    expect(r.reduce((a, x) => a + x.points, 0)).toBeCloseTo(0, 5);
  });

  test('点数が 100 点単位でも、小数第 1 位まででぴったり 0 になる', () => {
    const r = standings(finalState([31300, 27800, 22100, 18800]));
    expect(r.reduce((a, x) => a + x.points, 0)).toBeCloseTo(0, 5);
    expect(r[0]?.points).toBe(1.3 + 20 + 20);
  });

  test('3 人のルーム: 40000 返し、オカ 15、ウマ +15/0/−15', () => {
    const s = withGame(startedRoom(createRule({ players: 3 })), {
      scores: [50000, 35000, 20000],
      phase: 'ended',
      endReason: 'manual'
    });
    const r = standings(s);
    // オカ = (40000 − 35000) × 3 ÷ 1000 = 15
    expect(r.map(x => x.points)).toEqual([40, -5, -35]);
    expect(r.reduce((a, x) => a + x.points, 0)).toBe(0);
  });
});
