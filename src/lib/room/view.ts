// 対局画面の表示に使う、画面に依存しない補助関数。
// 仕様: docs/spec/game-room.md#画面, #ルームの作成
import {
  type RoomState,
  passphraseLength,
  roomCodeAlphabet,
  roomCodeLength
} from './types';

import { type Wind, winds } from '../table';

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
