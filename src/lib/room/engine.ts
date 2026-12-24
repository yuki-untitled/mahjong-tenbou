// 対局ルームの進行の計算。サーバーが唯一の正としてこの関数を使い、画面は結果を表示する。
// ブラウザ・Node.js の機能に依存しない。
// 仕様: docs/spec/game-room.md
import {
  type Rule,
  isValidYakitoriPoints,
  isValidYakitoriPt,
  sanitizeRule
} from '../rule';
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
  | 'warime-off'
  | 'already-riichi'
  | 'log-full'
  | 'nothing-to-undo';

export type ApplyResult =
  | { ok: true; state: RoomState }
  | { ok: false; error: RoomErrorCode };

const fail = (error: RoomErrorCode): ApplyResult => ({ ok: false, error });

/** ルールの値から作る、ルームの設定の初期値。長さは東南戦。 */
// 仕様: docs/spec/room-rule.md#ルーム作成画面
export const defaultRoomConfig = (rule: Rule): RoomConfig => ({
  rule,
  length: 'tonnan',
  startPoints: rule.startPoints,
  returnPoints: rule.returnPoints,
  uma: [...rule.uma],
  notenPenalty: rule.notenPenalty,
  bustEnds: rule.bustEnds,
  riichiBelow1000: rule.riichiBelow1000,
  warime: rule.warime,
  yakitoriPoints: rule.yakitoriPoints,
  yakitoriPt: rule.yakitoriPt
});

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
  // この版より前の設定は、新しい項目がない（なし）。ある場合は、値を検査する。
  const flag = (v: unknown): boolean | null =>
    v === undefined ? false : typeof v === 'boolean' ? v : null;
  const riichiBelow1000 = flag(r.riichiBelow1000);
  const warime = flag(r.warime);
  if (riichiBelow1000 === null || warime === null) return null;
  const yakitoriPoints = r.yakitoriPoints ?? 0;
  const yakitoriPt = r.yakitoriPt ?? 0;
  if (!isValidYakitoriPoints(yakitoriPoints)) return null;
  if (!isValidYakitoriPt(yakitoriPt)) return null;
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
    bustEnds: r.bustEnds,
    riichiBelow1000,
    warime,
    yakitoriPoints: yakitoriPoints as number,
    yakitoriPt: yakitoriPt as number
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
    endReason: null,
    warime: null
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

/** 割れ目が「あり」のルームの、この局の割れ目の席。未設定・「なし」のルームは null。 */
export const warimeSeat = (state: RoomState): number | null =>
  state.config.warime === true ? (state.game.warime ?? null) : null;

/** 立直を宣言できるか（持ち点・立直済みか）。 */
// 仕様: docs/spec/room-options.md#箱下リーチ
export const canDeclareRiichi = (state: RoomState, seat: number): boolean =>
  state.game.riichi[seat] !== true &&
  (state.config.riichiBelow1000 === true ||
    (state.game.scores[seat] ?? 0) >= 1000);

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
  /** 割れ目で 2 倍になった移動があるか（和了のとき） */
  doubled?: boolean;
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

  // 割れ目: 支払う人または和了者が割れ目の席なら、その移動（基本の支払い + 本場）を 2 倍にする。供託は 2 倍にしない。
  // 仕様: docs/spec/room-options.md#割れ目
  const warime = warimeSeat(state);
  let doubled = false;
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
    const payments: [number, number][] =
      by === 'ron'
        ? (() => {
            const p = findPayer(s, 'discarder');
            return [[discarder, p.amount + p.bonus]];
          })()
        : Array.from({ length: players }, (_, seat) => seat)
            .filter(seat => seat !== w.seat)
            .map(seat => {
              const p = findPayer(s, seat === dealer ? 'dealer' : 'non-dealer');
              return [seat, p.amount + p.bonus];
            });
    let received = s.depositPoints;
    for (const [seat, amount] of payments) {
      const twice = warime !== null && (warime === w.seat || warime === seat);
      const paid = twice ? amount * 2 : amount;
      doubled = doubled || twice;
      deltas[seat] = (deltas[seat] ?? 0) - paid;
      received += paid;
    }
    deltas[w.seat] = (deltas[w.seat] ?? 0) + received;
  }
  return {
    deltas,
    renchan: seats.has(dealer),
    clearDeposit: true,
    doubled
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
    // 割れ目は、1 局が終わるたびに未設定に戻る。
    warime: null,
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

  // 仕様: docs/spec/game-room.md#ルールの共有
  if (event.type === 'rule') {
    if (actor !== state.creator) return fail('not-creator');
    if (game.phase === 'ended') return fail('ended');
    const rule = sanitizeRule(event.rule);
    if (rule.players !== players) return fail('invalid');
    return {
      ok: true,
      state: { ...state, config: { ...state.config, rule } }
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
      if (!canDeclareRiichi(state, event.seat))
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
            winners,
            ...(outcome.doubled === true ? { doubled: true } : {})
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
    case 'warime': {
      // 仕様: docs/spec/room-options.md#割れ目
      if (state.config.warime !== true) return fail('warime-off');
      if (event.seat !== null && !isSeat(event.seat, players))
        return fail('invalid');
      return {
        ok: true,
        state: withEntry(
          state,
          { ...game, warime: event.seat },
          { kind: 'warime', seat: event.seat },
          Array<number>(players).fill(0),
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

/** 局の記録の中で、席ごとに和了者になった回数（取り消した記録は数えない）。 */
// 仕様: docs/spec/room-options.md#焼き鳥
export const winCounts = (state: RoomState): number[] => {
  const wins = Array<number>(state.config.rule.players).fill(0);
  for (const e of state.log) {
    if (e.detail.kind !== 'hora') continue;
    for (const w of e.detail.winners) wins[w.seat] = (wins[w.seat] ?? 0) + 1;
  }
  return wins;
};

/** 焼き鳥の人が、ほかの全員へ amount ずつ払ったときの、席ごとの増減。 */
const yakitoriDeltas = (wins: number[], amount: number): number[] => {
  const burnt = wins.map(w => w === 0);
  return wins.map((_, seat) => {
    const others = wins.length - 1;
    const burntOthers = burnt.filter((b, i) => b && i !== seat).length;
    // 自分が焼き鳥なら、ほかの全員へ払う。ほかの焼き鳥の人から、1 人ずつ受け取る。
    return (burnt[seat] ? -amount * others : 0) + amount * burntOthers;
  });
};

/** 順位とポイント。終局後に使う。 */
// 仕様: docs/spec/game-room.md#順位とポイント, docs/spec/room-options.md#焼き鳥
export const standings = (state: RoomState): Standing[] => {
  const { config, game } = state;
  const players = config.rule.players;
  const wins = winCounts(state);
  const scoreDeltas = yakitoriDeltas(wins, config.yakitoriPoints ?? 0);
  const ptDeltas = yakitoriDeltas(wins, config.yakitoriPt ?? 0);
  const order = game.scores
    .map((score, seat) => ({ score: score + (scoreDeltas[seat] ?? 0), seat }))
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
        points: Math.round((raw + (ptDeltas[seat] ?? 0)) * 10) / 10,
        wins: wins[seat] ?? 0,
        yakitoriScore: scoreDeltas[seat] ?? 0,
        yakitoriPt: ptDeltas[seat] ?? 0
      };
    })
    .sort((a, b) => a.seat - b.seat);
};
