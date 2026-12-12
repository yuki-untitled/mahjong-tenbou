// 端末とサーバーの通信（WebSocket で JSON を送受信する）。
// 仕様: docs/spec/room-server.md#通信
import type { RoomErrorCode } from './engine';
import type { RoomEvent, RoomState } from './types';

export type ClientMessage =
  | {
      type: 'create';
      config: unknown;
      pass: string;
      name: string;
      seat: number;
    }
  /** 合言葉を確かめて、席の状況を受け取る（参加する前の確認）。 */
  | { type: 'preview'; code: string; pass: string }
  | {
      type: 'join';
      code: string;
      /** 新しく参加するとき、または席を引き継ぐときに必要 */
      pass?: string;
      /** 同じ端末から戻るときに使う */
      token?: string;
      name?: string;
      seat?: number;
      /** 名前のついた席を引き継ぐ */
      takeover?: boolean;
    }
  | { type: 'event'; id: string; event: RoomEvent }
  | { type: 'ping' };

export type ServerErrorCode =
  | RoomErrorCode
  | 'bad-request'
  /** ルームコードが存在しない、または合言葉が違う（区別しない）。 */
  | 'join-failed'
  /** 合言葉の失敗が続いたため、一定時間拒否している。 */
  | 'locked'
  | 'rate-limited'
  | 'server-full'
  | 'seat-taken'
  | 'invalid-name'
  | 'invalid-config'
  | 'not-joined'
  /** 別の端末が同じ席を引き継いだ。 */
  | 'replaced';

export type ServerMessage =
  | {
      type: 'created';
      code: string;
      token: string;
      seat: number;
      room: RoomState;
    }
  | {
      type: 'previewed';
      code: string;
      players: number;
      members: (string | null)[];
      started: boolean;
    }
  | {
      type: 'joined';
      code: string;
      token: string;
      seat: number;
      room: RoomState;
    }
  /** 状態が変わるたびに、接続している全端末へ送る。ackId は、操作した端末にだけ付く。 */
  | { type: 'room'; room: RoomState; ackId?: string }
  | { type: 'error'; code: ServerErrorCode; id?: string }
  | { type: 'pong' };
