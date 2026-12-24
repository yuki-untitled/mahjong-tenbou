// 対局画面の表示に使う、画面に依存しない補助関数。
// 仕様: docs/spec/game-room.md#画面, #ルームの作成
import type { Table, Wind } from '../table';
import {
  type RoomState,
  passphraseLength,
  roomCodeAlphabet,
  roomCodeLength
} from './types';

import { winds } from '../table';

/** その局での、席の風（親が東）。 */
export const seatWindOf = (
  seat: number,
  dealer: number,
  players: number
): Wind => winds[(seat - dealer + players) % players] as Wind;

/** 点差の表示（符号つき）。0 は符号なし。 */
export const formatDiff = (n: number): string =>
  n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';

/** ポイントの表示（符号つき、小数第 1 位まで）。 */
export const formatPoints = (p: number): string =>
  `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toFixed(1)}`;

/** 他家の点数 − 自分の点数。 */
export const diffFrom = (scores: number[], me: number, seat: number): number =>
  (scores[seat] ?? 0) - (scores[me] ?? 0);

/** 参加リンク。合言葉は、サーバーに送られない `#` 以降に入れる。 */
export const inviteLink = (base: string, code: string, pass: string): string =>
  `${base}#/room/${code}?pass=${pass}`;

const hashPattern = new RegExp(
  `^#/room/([${roomCodeAlphabet}]{${roomCodeLength}})(?:\\?pass=([0-9]{${passphraseLength}}))?$`
);

/** 参加リンクの `#` 以降から、ルームコードと合言葉を取り出す。 */
export const parseInviteHash = (
  hash: string
): { code: string; pass: string } | null => {
  const m = hashPattern.exec(hash);
  if (m === null) return null;
  return { code: m[1] as string, pass: m[2] ?? '' };
};

const inviteTextPattern = new RegExp(
  `#/room/([${roomCodeAlphabet}]{${roomCodeLength}})(?![${roomCodeAlphabet}])(?:\\?pass=([0-9]{${passphraseLength}})(?![0-9]))?`,
  'i'
);

/**
 * 貼り付けた文（招待文全体・リンクだけ）から、招待リンクのルームコードと合言葉を取り出す。
 * リンクを含まない文は null。
 */
// 仕様: docs/spec/pwa-invite-link.md#招待文の貼り付けで入力する
export const extractInvite = (
  text: string
): { code: string; pass: string } | null => {
  const m = inviteTextPattern.exec(text);
  if (m === null) return null;
  return { code: (m[1] as string).toUpperCase(), pass: m[2] ?? '' };
};

/** 入力されたルームコードを、検索しやすい形（大文字・空白なし）にそろえる。 */
export const normalizeCode = (s: string): string =>
  s.replace(/\s/g, '').toUpperCase();

export const isValidCode = (s: string): boolean =>
  new RegExp(`^[${roomCodeAlphabet}]{${roomCodeLength}}$`).test(s);

export const isValidPass = (s: string): boolean =>
  new RegExp(`^[0-9]{${passphraseLength}}$`).test(s);

/** ランダムな合言葉（数字 4 桁）。 */
export const randomPass = (): string => {
  const bytes = new Uint32Array(passphraseLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => (b % 10).toString()).join('');
};

/** 全席が埋まっているか。 */
export const isFull = (room: RoomState): boolean =>
  room.members.every(m => m !== null);

/** 局の通し番号から、場風と局数（1 始まり）。 */
export const roundOf = (
  roundIndex: number,
  players: number
): { wind: 'east' | 'south'; number: number } => ({
  wind: roundIndex < players ? 'east' : 'south',
  number: (roundIndex % players) + 1
});

/** 点数計算の画面に入れる、場の設定。 */
// 仕様: docs/spec/game-room.md#点数計算との連動
export const roomTable = (room: RoomState, me: number): Table => {
  const { players } = room.config.rule;
  const { roundIndex, honba, deposit } = room.game;
  return {
    round: roundOf(roundIndex, players).wind,
    seat: seatWindOf(me, roundIndex % players, players),
    continue: honba,
    deposit
  };
};

export type DisplaySide = 'bottom' | 'right' | 'top' | 'left';

/**
 * 表示専用の端末で、席を置く辺。基準の席が下、その下家が右、対面が上、上家が左。
 * 3 人のときは、上の辺を使わない（基準の席・その下家・その次の席が、下・右・左）。
 * 点数は、辺ごとに、その席の人が読める向き（rotation: 度）で表示する。
 */
// 仕様: docs/spec/room-display.md#表示画面
export const displaySeats = (
  players: number,
  base: number
): { seat: number; side: DisplaySide; rotation: number }[] => {
  const sides: { side: DisplaySide; rotation: number }[] =
    players === 3
      ? [
          { side: 'bottom', rotation: 0 },
          { side: 'right', rotation: -90 },
          { side: 'left', rotation: 90 }
        ]
      : [
          { side: 'bottom', rotation: 0 },
          { side: 'right', rotation: -90 },
          { side: 'top', rotation: 180 },
          { side: 'left', rotation: 90 }
        ];
  return sides.map((s, i) => ({ ...s, seat: (base + i) % players }));
};

/** 対局画面の、全員の欄に出す数字の種類。 */
export type ScoreView = 'actual' | 'from-start' | 'from-me' | 'from-top';

/** 切り替えの順番。 */
export const scoreViews: readonly ScoreView[] = [
  'actual',
  'from-start',
  'from-me',
  'from-top'
];

/** 標準の種類（今までの表示と同じ）。 */
export const defaultScoreView: ScoreView = 'from-me';

export const isScoreView = (v: unknown): v is ScoreView =>
  scoreViews.includes(v as ScoreView);

export const nextScoreView = (view: ScoreView): ScoreView =>
  scoreViews[(scoreViews.indexOf(view) + 1) % scoreViews.length] as ScoreView;

/**
 * 欄に出す数字。signed は、増減・差（符号つき・色つき）か、実際の点数か。
 * 「自分との差」の自分の欄は、差が常に 0 なので、実際の点数にする。
 */
// 仕様: docs/spec/room-score-view.md#見せ方の種類
export const scoreViewValue = (
  view: ScoreView,
  scores: number[],
  startPoints: number,
  me: number,
  seat: number
): { value: number; signed: boolean } => {
  const score = scores[seat] ?? 0;
  switch (view) {
    case 'actual':
      return { value: score, signed: false };
    case 'from-start':
      return { value: score - startPoints, signed: true };
    case 'from-me':
      return seat === me
        ? { value: score, signed: false }
        : { value: diffFrom(scores, me, seat), signed: true };
    case 'from-top':
      return { value: score - Math.max(...scores), signed: true };
  }
};
