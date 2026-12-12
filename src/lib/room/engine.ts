// 対局ルームの進行の計算。サーバーが唯一の正としてこの関数を使い、画面は結果を表示する。
// ブラウザ・Node.js の機能に依存しない。
// 仕様: docs/spec/game-room.md
import { type Rule, sanitizeRule } from '../rule';
import { calculateBasePoint } from '../score';
import { findPayer, settle } from '../settlement';
import {
  type AbortiveReason,
  type GameState,
  type HoraWinner,
  type LogDetail,
  type RoomConfig,
  type RoomEvent,
  type RoomState,
  type Standing,
  maxLogEntries,
  nameMaxLength
} from './types';

export type RoomErrorCode =
  | 'invalid'
  | 'not-started'
  | 'already-started'
  | 'ended'
  | 'not-creator'
  | 'seats-not-full'
  | 'insufficient-points'
  | 'already-riichi'
  | 'log-full'
  | 'nothing-to-undo';

export type ApplyResult =
  | { ok: true; state: RoomState }
  | { ok: false; error: RoomErrorCode };

const fail = (error: RoomErrorCode): ApplyResult => ({ ok: false, error });

/** ルールの標準値（仕様の「ルームの作成」の表）。 */
export const defaultRoomConfig = (rule: Rule): RoomConfig =>
  rule.players === 3
    ? {
        rule,
        length: 'tonnan',
        startPoints: 35000,
        returnPoints: 40000,
        uma: [15, 0, -15],
        notenPenalty: 2000,
        bustEnds: true
      }
    : {
        rule,
        length: 'tonnan',
        startPoints: 25000,
        returnPoints: 30000,
        uma: [20, 10, -10, -20],
        notenPenalty: 3000,
        bustEnds: true
      };

const isInt = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v);

/** 不正な設定は null。サーバーが受け取った値の検証に使う。 */
export const validateRoomConfig = (raw: unknown): RoomConfig | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const rule = sanitizeRule(r.rule);
  const players = rule.players;
  const points = (v: unknown, min: number, max: number): v is number =>
    isInt(v) && v >= min && v <= max && v % 100 === 0;
  if (r.length !== 'tonpu' && r.length !== 'tonnan') return null;
  if (!points(r.startPoints, 100, 200000)) return null;
  if (!points(r.returnPoints, 100, 200000)) return null;
  if (!points(r.notenPenalty, 0, 10000)) return null;
  if (typeof r.bustEnds !== 'boolean') return null;
  if (
    !Array.isArray(r.uma) ||
    r.uma.length !== players ||
    !r.uma.every(u => isInt(u) && u >= -100 && u <= 100) ||
    (r.uma as number[]).reduce((a, b) => a + b, 0) !== 0
  )
    return null;
  return {
    rule,
    length: r.length,
    startPoints: r.startPoints,
    returnPoints: r.returnPoints,
    uma: r.uma as number[],
    notenPenalty: r.notenPenalty,
    bustEnds: r.bustEnds
  };
};

/** 名前は、前後の空白を除いて 1〜12 文字。制御文字は使えない。 */
export const normalizeName = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const name = raw.trim();
  const length = [...name].length;
  const hasControlChar = [...name].some(c => {
    const code = c.codePointAt(0) ?? 0;
    return code < 0x20 || code === 0x7f;
  });
  if (length < 1 || length > nameMaxLength || hasControlChar) return null;
  return name;
};

const createGameState = (config: RoomConfig): GameState => {
  const players = config.rule.players;
  return {
    scores: Array<number>(players).fill(config.startPoints),
    roundIndex: 0,
    honba: 0,
    deposit: 0,
    riichi: Array<boolean>(players).fill(false),
    phase: 'waiting',
    endReason: null
  };
};

/** 作成者が席に着いた状態のルームを作る。 */
export const createRoomState = (
  config: RoomConfig,
  creatorName: string,
  creatorSeat: number
): RoomState => ({
  config,
  members: Array.from({ length: config.rule.players }, (_, i) =>
    i === creatorSeat ? { name: creatorName } : null
  ),
  creator: creatorSeat,
  game: createGameState(config),
  log: []
});

/** 局の数（東風戦 = 人数、東南戦 = 人数 × 2）。 */
export const totalRounds = (config: RoomConfig): number =>
  config.rule.players * (config.length === 'tonpu' ? 1 : 2);

export const dealerSeat = (state: RoomState): number =>
  state.game.roundIndex % state.config.rule.players;

/** 現在の局。wind は場風、number は何局か（1 始まり）。 */
export const currentRound = (
  game: GameState,
  players: number
): { wind: 'east' | 'south'; number: number } => ({
  wind: game.roundIndex < players ? 'east' : 'south',
  number: (game.roundIndex % players) + 1
});

/** 受け付ける基本点の一覧。符・飜から決まる値、満貫以上の値、役満の倍数。 */
const validBases: ReadonlySet<number> = (() => {
  const set = new Set<number>([2000, 3000, 4000, 6000]);
  for (const fu of [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110]) {
    for (let han = 1; han <= 13; han++) {
      for (const rounded of [false, true]) {
        for (const accumlated of [false, true]) {
          set.add(calculateBasePoint(fu, han, rounded, accumlated));
        }
      }
    }
  }
  for (let n = 1; n <= 10; n++) set.add(8000 * n);
  return set;
})();

export const isValidBase = (base: unknown): base is number =>
  isInt(base) && validBases.has(base);

const isSeat = (v: unknown, players: number): v is number =>
  isInt(v) && v >= 0 && v < players;

const abortiveReasons: Record<AbortiveReason, number> = {
  // 理由ごとの、そのルームで使える最小人数
  'nine-terminals': 3,
  'four-winds': 4,
  'four-riichi': 4,
  'four-kans': 3,
  'triple-ron': 4
};

interface RoundOutcome {
  deltas: number[];
  /** 親が続くか */
  renchan: boolean;
  /** 供託を 0 にするか（和了のとき） */
  clearDeposit: boolean;
}

/** 和了の点数移動。 */
// 仕様: docs/spec/game-room.md#和了
const horaOutcome = (
  state: RoomState,
  event: Extract<RoomEvent, { type: 'hora' }>
): RoundOutcome | null => {
  const { rule } = state.config;
  const players = rule.players;
  const { game } = state;
  const dealer = dealerSeat(state);
  const { by, winners } = event;
  if (!Array.isArray(winners) || winners.length === 0) return null;
  if (!winners.every(w => isSeat(w.seat, players) && isValidBase(w.base)))
    return null;
  const seats = new Set(winners.map(w => w.seat));
  if (seats.size !== winners.length) return null;

  let discarder = -1;
  if (by === 'tsumo') {
    if (winners.length !== 1) return null;
  } else if (by === 'ron') {
    if (!isSeat(event.discarder, players)) return null;
    discarder = event.discarder;
    // ダブロン・トリプルロンは、放銃者以外の全員まで。
    if (seats.has(discarder) || winners.length > players - 1) return null;
    // 3 人のルームではトリプルロンがない（放銃者以外は 2 人）。
  } else return null;

  // 供託と本場は、放銃者から見て反時計回りに最も近い和了者が受け取る。
  const head =
    by === 'tsumo'
      ? (winners[0] as HoraWinner)
      : ([...winners].sort(
          (a, b) =>
            ((a.seat - discarder + players) % players) -
            ((b.seat - discarder + players) % players)
        )[0] as HoraWinner);

  const deltas = Array<number>(players).fill(0);
  for (const w of winners) {
    const isHead = w === head;
    const s = settle(w.base, {
      by,
      isDealer: w.seat === dealer,
      continue: isHead ? game.honba : 0,
      deposit: isHead ? game.deposit : 0,
      honbaBonus: rule.honbaBonus,
      players,
      tsumoSettlement: rule.tsumoSettlement
    });
    deltas[w.seat] = (deltas[w.seat] ?? 0) + s.gain;
    if (by === 'ron') {
      const p = findPayer(s, 'discarder');
      deltas[discarder] = (deltas[discarder] ?? 0) - (p.amount + p.bonus);
    } else {
      for (let seat = 0; seat < players; seat++) {
        if (seat === w.seat) continue;
        const p = findPayer(s, seat === dealer ? 'dealer' : 'non-dealer');
        deltas[seat] = (deltas[seat] ?? 0) - (p.amount + p.bonus);
      }
    }
  }
  return {
    deltas,
    renchan: seats.has(dealer),
    clearDeposit: true
  };
};

/** 荒牌平局のノーテン罰符。 */
// 仕様: docs/spec/game-room.md#流局
const exhaustiveDeltas = (
  state: RoomState,
  tenpai: number[]
): number[] | null => {
  const players = state.config.rule.players;
  if (!Array.isArray(tenpai) || !tenpai.every(s => isSeat(s, players)))
    return null;
  const set = new Set(tenpai);
  if (set.size !== tenpai.length) return null;
  const deltas = Array<number>(players).fill(0);
  const tenpaiCount = set.size;
  const notenCount = players - tenpaiCount;
  if (tenpaiCount === 0 || notenCount === 0) return deltas;
  const penalty = state.config.notenPenalty;
  for (let seat = 0; seat < players; seat++) {
    deltas[seat] = set.has(seat)
      ? Math.floor(penalty / tenpaiCount)
      : -Math.floor(penalty / notenCount);
  }
  return deltas;
};

const addDeltas = (scores: number[], deltas: number[]): number[] =>
  scores.map((s, i) => s + (deltas[i] ?? 0));

/** 局の結果を、状態に反映する。 */
const finishRound = (
  state: RoomState,
  deltas: number[],
  { renchan, clearDeposit }: Pick<RoundOutcome, 'renchan' | 'clearDeposit'>
): GameState => {
  const { game, config } = state;
  const scores = addDeltas(game.scores, deltas);
  const last = totalRounds(config) - 1;
  const finished = !renchan && game.roundIndex >= last;
  const bust = config.bustEnds && scores.some(s => s < 0);
  return {
    scores,
    roundIndex: renchan || finished ? game.roundIndex : game.roundIndex + 1,
    honba: renchan || !clearDeposit ? game.honba + 1 : 0,
    deposit: clearDeposit ? 0 : game.deposit,
    riichi: game.riichi.map(() => false),
    phase: finished || bust ? 'ended' : 'playing',
    endReason: bust ? 'bust' : finished ? 'finished' : null
  };
};

const withEntry = (
  state: RoomState,
  game: GameState,
  detail: LogDetail,
  deltas: number[],
  by: number,
  now: number
): RoomState => ({
  ...state,
  game,
  log: [
    ...state.log,
    {
      n: (state.log[state.log.length - 1]?.n ?? 0) + 1,
      at: now,
      by,
      roundIndex: state.game.roundIndex,
      honba: state.game.honba,
      detail,
      deltas,
      before: state.game
    }
  ]
});

/**
 * 操作を適用する。無効な操作は、理由を返して状態を変えない。
 * actor は、操作した人の席。
 */
// 仕様: docs/spec/game-room.md, docs/spec/room-server.md#責務
export const applyEvent = (
  state: RoomState,
  event: RoomEvent,
  actor: number,
  now: number
): ApplyResult => {
  const players = state.config.rule.players;
  if (!isSeat(actor, players) || typeof event !== 'object' || event === null)
    return fail('invalid');
  const { game } = state;

  if (event.type === 'start') {
    if (actor !== state.creator) return fail('not-creator');
    if (game.phase !== 'waiting') return fail('already-started');
    if (state.members.some(m => m === null)) return fail('seats-not-full');
    return {
      ok: true,
      state: { ...state, game: { ...game, phase: 'playing' } }
    };
  }

  if (event.type === 'undo') {
    if (game.phase === 'waiting') return fail('not-started');
    const last = state.log[state.log.length - 1];
    if (typeof last === 'undefined') return fail('nothing-to-undo');
    return {
      ok: true,
      state: { ...state, game: last.before, log: state.log.slice(0, -1) }
    };
  }

  if (game.phase === 'waiting') return fail('not-started');
  if (game.phase === 'ended') return fail('ended');
  if (state.log.length >= maxLogEntries) return fail('log-full');

  switch (event.type) {
    case 'riichi': {
      if (!isSeat(event.seat, players)) return fail('invalid');
      if (game.riichi[event.seat]) return fail('already-riichi');
      if ((game.scores[event.seat] ?? 0) < 1000)
        return fail('insufficient-points');
      const deltas = Array<number>(players).fill(0);
      deltas[event.seat] = -1000;
      const next: GameState = {
        ...game,
        scores: addDeltas(game.scores, deltas),
        deposit: game.deposit + 1,
        riichi: game.riichi.map((r, i) => r || i === event.seat)
      };
      return {
        ok: true,
        state: withEntry(
          state,
          next,
          { kind: 'riichi', seat: event.seat },
          deltas,
          actor,
          now
        )
      };
    }
    case 'hora': {
      const outcome = horaOutcome(state, event);
      if (outcome === null) return fail('invalid');
      const next = finishRound(state, outcome.deltas, outcome);
      const winners = event.winners.map(w => ({
        seat: w.seat,
        base: w.base,
        ...(typeof w.label === 'string' ? { label: w.label.slice(0, 24) } : {})
      }));
      return {
        ok: true,
        state: withEntry(
          state,
          next,
          {
            kind: 'hora',
            by: event.by,
            discarder: event.by === 'ron' ? (event.discarder ?? null) : null,
            winners
          },
          outcome.deltas,
          actor,
          now
        )
      };
    }
    case 'ryukyoku': {
      if (event.kind === 'exhaustive') {
        const deltas = exhaustiveDeltas(state, event.tenpai);
        if (deltas === null) return fail('invalid');
        const renchan = event.tenpai.includes(dealerSeat(state));
        const next = finishRound(state, deltas, {
          renchan,
          clearDeposit: false
        });
        return {
          ok: true,
          state: withEntry(
            state,
            next,
            {
              kind: 'ryukyoku',
              type: 'exhaustive',
              tenpai: [...new Set(event.tenpai)].sort((a, b) => a - b)
            },
            deltas,
            actor,
            now
          )
        };
      }
      if (
        event.kind !== 'abortive' ||
        !(event.reason in abortiveReasons) ||
        players < abortiveReasons[event.reason] ||
        (event.reason === 'triple-ron' && players < 4)
      )
        return fail('invalid');
      const deltas = Array<number>(players).fill(0);
      const next = finishRound(state, deltas, {
        renchan: true,
        clearDeposit: false
      });
      return {
        ok: true,
        state: withEntry(
          state,
          next,
          { kind: 'ryukyoku', type: 'abortive', reason: event.reason },
          deltas,
          actor,
          now
        )
      };
    }
    case 'end': {
      const next: GameState = { ...game, phase: 'ended', endReason: 'manual' };
      return {
        ok: true,
        state: withEntry(
          state,
          next,
          { kind: 'end' },
          Array<number>(players).fill(0),
          actor,
          now
        )
      };
    }
    default:
      return fail('invalid');
  }
};

/** 順位とポイント。終局後に使う。 */
// 仕様: docs/spec/game-room.md#順位とポイント
export const standings = (state: RoomState): Standing[] => {
  const { config, game } = state;
  const players = config.rule.players;
  const order = game.scores
    .map((score, seat) => ({ score, seat }))
    // 点数の多い順。同点は、起家に近い席が上位。
    .sort((a, b) => b.score - a.score || a.seat - b.seat);
  const oka = ((config.returnPoints - config.startPoints) * players) / 1000;
  return order
    .map(({ score, seat }, i) => {
      // 場に残った供託は、1 位が受け取る。
      const final = i === 0 ? score + game.deposit * 1000 : score;
      const raw =
        (final - config.returnPoints) / 1000 +
        (config.uma[i] ?? 0) +
        (i === 0 ? oka : 0);
      return {
        seat,
        rank: i + 1,
        score: final,
        points: Math.round(raw * 10) / 10
      };
    })
    .sort((a, b) => a.seat - b.seat);
};
