// 端末とサーバーの通信（WebSocket で JSON を送受信する）。
// 仕様: docs/spec/room-server.md#通信
import type { RoomErrorCode } from './engine';
import type { RoomEvent, RoomState } from './types';

/**
 * 席ごとのアイコン画像（JPEG のデータ URL）。点数などの更新で送り直さないように、RoomState とは分ける。
 * 仕様: docs/spec/profile.md#サーバー
 */
export type SeatIcons = (string | null)[];

export type ClientMessage =
  | {
      type: 'create';
      config: unknown;
      pass: string;
      name: string;
      seat: number;
      icon?: string;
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
      /** 空いた席に着くときのアイコン画像 */
      icon?: string;
      seat?: number;
      /** 名前のついた席を引き継ぐ */
      takeover?: boolean;
      /** 席に着かず、表示だけの端末として参加する（pass が必要）。仕様: docs/spec/room-display.md#参加 */
      display?: boolean;
    }
  | { type: 'event'; id: string; event: RoomEvent }
  /** 席に着いた端末がルームを出る。開始前なら、席を空ける。 */
  | { type: 'leave' }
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
  | 'replaced'
  /** 表示専用の端末の台数が上限に達している。 */
  | 'display-full'
  /** 表示専用の端末は、操作を送れない。 */
  | 'display-only';

export type ServerMessage =
  | {
      type: 'created';
      code: string;
      token: string;
      seat: number;
      room: RoomState;
      /** icons は、アイコンに対応していない版のサーバーからは届かない。 */
      icons?: SeatIcons;
    }
  | {
      type: 'previewed';
      code: string;
      players: number;
      members: (string | null)[];
      icons?: SeatIcons;
      started: boolean;
    }
  | {
      type: 'joined';
      code: string;
      token: string;
      seat: number;
      room: RoomState;
      icons?: SeatIcons;
    }
  /** アイコン画像のある人が席に着いたときだけ、ほかの端末へ送る。 */
  | { type: 'icons'; icons: SeatIcons }
  /** 状態が変わるたびに、接続している全端末へ送る。ackId は、操作した端末にだけ付く。 */
  | { type: 'room'; room: RoomState; ackId?: string }
  | { type: 'error'; code: ServerErrorCode; id?: string }
  | { type: 'pong' };
