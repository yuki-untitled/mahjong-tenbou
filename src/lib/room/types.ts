// 対局ルームの型。サーバーと画面で共有する。ブラウザ・Node.js の機能に依存しない。
// 仕様: docs/spec/game-room.md
import type { Rule } from '../rule';

/** ルームコードに使う文字（0・1・O・I を除く）。 */
export const roomCodeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const roomCodeLength = 6;
export const passphraseLength = 4;
export const nameMaxLength = 12;
/** 1 つのルームの記録の上限。 */
export const maxLogEntries = 2000;

export type RoomLength = 'tonpu' | 'tonnan';

/** ルームの設定。作成後は変更できない。 */
export interface RoomConfig {
  /** 点数計算のルール。人数・本場の加算額・ツモ精算は、ここから決まる。 */
  rule: Rule;
  length: RoomLength;
  startPoints: number;
  returnPoints: number;
  /** 順位ごとのウマ（1 位から）。合計は 0。 */
  uma: number[];
  /** ノーテン罰符（場）の合計 */
  notenPenalty: number;
  /** 持ち点が 0 点未満になったら終局にするか */
  bustEnds: boolean;
}

export interface Member {
  name: string;
}

export type Phase = 'waiting' | 'playing' | 'ended';
export type EndReason = 'finished' | 'bust' | 'manual';

/** 対局の進行状況。席の番号は、起家を 0 として東・南・西・北の順。 */
export interface GameState {
  scores: number[];
  /** 0 始まりの局の通し番号（東 1 局 = 0、南 1 局 = 人数） */
  roundIndex: number;
  honba: number;
  /** 供託の本数 */
  deposit: number;
  /** この局で立直している席 */
  riichi: boolean[];
  phase: Phase;
  endReason: EndReason | null;
}

export type AbortiveReason =
  | 'nine-terminals'
  | 'four-winds'
  | 'four-riichi'
  | 'four-kans'
  | 'triple-ron';

export interface HoraWinner {
  seat: number;
  /** 基本点 */
  base: number;
  /** 表示用の点数の呼び名（「30 符 3 飜」など）。 */
  label?: string;
}

export type RoomEvent =
  | { type: 'start' }
  | { type: 'riichi'; seat: number }
  | {
      type: 'hora';
      by: 'ron' | 'tsumo';
      /** ロンのときの放銃者 */
      discarder?: number;
      winners: HoraWinner[];
    }
  | { type: 'ryukyoku'; kind: 'exhaustive'; tenpai: number[] }
  | { type: 'ryukyoku'; kind: 'abortive'; reason: AbortiveReason }
  | { type: 'undo' }
  | { type: 'end' };

export type LogDetail =
  | { kind: 'riichi'; seat: number }
  | {
      kind: 'hora';
      by: 'ron' | 'tsumo';
      discarder: number | null;
      winners: HoraWinner[];
    }
  | { kind: 'ryukyoku'; type: 'exhaustive'; tenpai: number[] }
  | { kind: 'ryukyoku'; type: 'abortive'; reason: AbortiveReason }
  | { kind: 'end' };

export interface LogEntry {
  /** 1 始まりの通し番号 */
  n: number;
  /** 入力した時刻（ミリ秒） */
  at: number;
  /** 入力した席 */
  by: number;
  /** 記録した時点の局と本場 */
  roundIndex: number;
  honba: number;
  detail: LogDetail;
  /** 席ごとの点数の増減（供託・本場を含む） */
  deltas: number[];
  /** 記録する前の状態。1 つ戻すときに使う。 */
  before: GameState;
}

export interface RoomState {
  config: RoomConfig;
  members: (Member | null)[];
  /** 作成者の席 */
  creator: number;
  game: GameState;
  log: LogEntry[];
}

export interface Standing {
  seat: number;
  rank: number;
  /** 終局時の点数（1 位には、残った供託を含む） */
  score: number;
  /** ウマ・オカ込みのポイント */
  points: number;
}
