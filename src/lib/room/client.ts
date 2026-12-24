// サーバーとの接続を管理する。React に依存しない。
// 仕様: docs/spec/room-server.md#通信, docs/spec/game-room.md#参加
import { isIcon } from '../profile';
import type {
  ClientMessage,
  SeatIcons,
  ServerErrorCode,
  ServerMessage
} from './protocol';
import type { RoomEvent, RoomState } from './types';

export interface RoomSession {
  code: string;
  token: string;
  /** 席。表示専用の端末は -1。 */
  seat: number;
}

export type ConnectionStatus =
  /** ルームに入っていない */
  | 'idle'
  /** 接続中（最初の接続・再接続） */
  | 'connecting'
  | 'online'
  /** 通信が切れている */
  | 'offline';

export interface ClientState {
  status: ConnectionStatus;
  session: RoomSession | null;
  room: RoomState | null;
  /** 席ごとのアイコン画像。仕様: docs/spec/profile.md#対局ルームでの使い方 */
  icons: SeatIcons;
  /** セッションが失われた理由（ルームの削除、別の端末による引き継ぎ） */
  lost: 'gone' | 'replaced' | null;
}

export type RequestResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: ServerErrorCode | 'offline' | 'timeout' };

export interface SocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(): void;
  addEventListener(type: string, listener: (event: never) => void): void;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ClientOptions {
  url: () => string;
  storage: StorageLike;
  createSocket?: (url: string) => SocketLike;
  reconnectMs?: number;
  pingMs?: number;
  requestTimeoutMs?: number;
}

const SESSION_KEY = 'room-session';
const OPEN = 1;

const isSession = (v: unknown): v is RoomSession =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as RoomSession).code === 'string' &&
  typeof (v as RoomSession).token === 'string' &&
  Number.isInteger((v as RoomSession).seat);

const randomId = (): string => {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
};

/** 届いたアイコンのうち、画像として扱えるものだけを使う（外部の URL などは表示しない）。 */
const receivedIcons = (v: unknown): SeatIcons =>
  Array.isArray(v) ? v.map(x => (isIcon(x) ? x : null)) : [];

interface Pending {
  expect: ServerMessage['type'][];
  /** null は、返事の前に通信が切れたこと。 */
  resolve: (m: ServerMessage | null) => void;
}

export class RoomClient {
  private state: ClientState;
  private socket: SocketLike | null = null;
  private opening: Promise<boolean> | null = null;
  private readonly listeners = new Set<() => void>();
  private pending: Pending | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly acks = new Map<
    string,
    (r: RequestResult<RoomState>) => void
  >();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private closedByUs = false;

  constructor(private readonly options: ClientOptions) {
    this.state = {
      status: 'idle',
      session: this.loadSession(),
      room: null,
      icons: [],
      lost: null
    };
  }

  // --- 状態の購読（useSyncExternalStore 用）---------------------------
  getState = (): ClientState => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  private set(patch: Partial<ClientState>): void {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  private loadSession(): RoomSession | null {
    try {
      const raw = this.options.storage.getItem(SESSION_KEY);
      const v: unknown = raw === null ? null : JSON.parse(raw);
      return isSession(v) ? v : null;
    } catch {
      return null;
    }
  }
  private saveSession(session: RoomSession | null): void {
    try {
      if (session === null) this.options.storage.removeItem(SESSION_KEY);
      else this.options.storage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // 保存できなくても、この画面の間は使える。
    }
  }

  // --- 接続 ------------------------------------------------------------
  /** 保存されたセッションがあれば、ルームに戻る。 */
  resume(): void {
    if (this.state.session === null || this.socket !== null) return;
    void this.reconnect();
  }

  private open(): Promise<boolean> {
    if (this.socket?.readyState === OPEN) return Promise.resolve(true);
    if (this.opening !== null) return this.opening;
    this.closedByUs = false;
    const create =
      this.options.createSocket ??
      ((url: string) => new WebSocket(url) as unknown as SocketLike);
    this.opening = new Promise<boolean>(resolve => {
      let socket: SocketLike;
      try {
        socket = create(this.options.url());
      } catch {
        this.opening = null;
        resolve(false);
        return;
      }
      this.socket = socket;
      let opened = false;
      socket.addEventListener('open', () => {
        opened = true;
        this.opening = null;
        this.startPing();
        resolve(true);
      });
      socket.addEventListener('message', ((e: { data: unknown }) => {
        this.onMessage(e.data);
      }) as (event: never) => void);
      const onEnd = () => {
        const active = this.socket === socket;
        if (active) this.socket = null;
        if (!opened) {
          this.opening = null;
          resolve(false);
        }
        // 別の接続に切り替わった後に届いた古い接続の終了は、無視する。
        if (!active) return;
        this.stopPing();
        // 返事を待っていた要求は、失敗にする。
        const p = this.pending;
        this.pending = null;
        p?.resolve(null);
        this.onClosed();
      };
      socket.addEventListener('close', onEnd);
      socket.addEventListener('error', () => {
        // 'close' が続いて届くので、ここでは何もしない。
      });
    });
    return this.opening;
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.socket?.readyState === OPEN) this.rawSend({ type: 'ping' });
    }, this.options.pingMs ?? 25_000);
  }
  private stopPing(): void {
    if (this.pingTimer !== null) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  private onClosed(): void {
    // 通信が切れている間の、操作の返事待ちは失敗にする。
    for (const [id, resolve] of this.acks) {
      resolve({ ok: false, error: 'offline' });
      this.acks.delete(id);
    }
    if (this.closedByUs || this.state.session === null) return;
    this.set({ status: 'offline' });
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.reconnect();
    }, this.options.reconnectMs ?? 3000);
  }

  /** 保存されたセッションで接続し直し、最新の状態を受け取る。 */
  private async reconnect(): Promise<void> {
    const session = this.state.session;
    if (session === null) return;
    if (this.state.status !== 'online') this.set({ status: 'connecting' });
    const result = await this.request(
      { type: 'join', code: session.code, token: session.token },
      ['joined']
    );
    if (result.ok) return;
    if (result.error === 'join-failed') {
      // ルームが削除されたか、鍵が無効になった。
      this.endSession('gone');
    } else if (result.error === 'replaced') {
      this.endSession('replaced');
    } else if (this.state.session !== null) {
      this.set({ status: 'offline' });
      this.scheduleReconnect();
    }
  }

  private endSession(lost: ClientState['lost']): void {
    this.closedByUs = true;
    this.socket?.close();
    this.socket = null;
    this.saveSession(null);
    this.set({ status: 'idle', session: null, room: null, icons: [], lost });
  }

  // --- メッセージ -----------------------------------------------------
  private rawSend(msg: ClientMessage): void {
    this.socket?.send(JSON.stringify(msg));
  }

  private onMessage(data: unknown): void {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(String(data)) as ServerMessage;
    } catch {
      return;
    }
    switch (msg.type) {
      case 'room': {
        if (this.state.session !== null) this.set({ room: msg.room });
        if (typeof msg.ackId === 'string') {
          this.acks.get(msg.ackId)?.({ ok: true, value: msg.room });
          this.acks.delete(msg.ackId);
        }
        return;
      }
      case 'icons': {
        if (this.state.session !== null)
          this.set({ icons: receivedIcons(msg.icons) });
        return;
      }
      case 'error': {
        if (typeof msg.id === 'string') {
          this.acks.get(msg.id)?.({ ok: false, error: msg.code });
          this.acks.delete(msg.id);
          return;
        }
        if (msg.code === 'replaced') {
          // 返事を待っている要求があれば終わらせて、次の要求を待たせない。
          const waiting = this.pending;
          this.pending = null;
          waiting?.resolve(null);
          this.endSession('replaced');
          return;
        }
        break;
      }
      case 'pong':
        return;
      default:
        break;
    }
    const p = this.pending;
    if (p !== null && (msg.type === 'error' || p.expect.includes(msg.type))) {
      this.pending = null;
      p.resolve(msg);
    }
  }

  /** 1 件ずつ要求を送り、返事を待つ。 */
  private request<T extends ServerMessage['type']>(
    msg: ClientMessage,
    expect: T[]
  ): Promise<RequestResult<Extract<ServerMessage, { type: T }>>> {
    const run = async (): Promise<
      RequestResult<Extract<ServerMessage, { type: T }>>
    > => {
      if (!(await this.open())) return { ok: false, error: 'offline' };
      return new Promise(resolve => {
        const timeout = setTimeout(() => {
          this.pending = null;
          resolve({ ok: false, error: 'timeout' });
        }, this.options.requestTimeoutMs ?? 10_000);
        this.pending = {
          expect,
          resolve: m => {
            clearTimeout(timeout);
            if (m === null) resolve({ ok: false, error: 'offline' });
            else if (m.type === 'error') resolve({ ok: false, error: m.code });
            else {
              this.applyResponse(m);
              resolve({
                ok: true,
                value: m as Extract<ServerMessage, { type: T }>
              });
            }
          }
        };
        this.rawSend(msg);
      });
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private applyResponse(m: ServerMessage): void {
    if (m.type === 'created' || m.type === 'joined') {
      const session = { code: m.code, token: m.token, seat: m.seat };
      this.saveSession(session);
      this.set({
        status: 'online',
        session,
        room: m.room,
        icons: receivedIcons(m.icons),
        lost: null
      });
    }
  }

  // --- 公開する操作 -------------------------------------------------
  create(args: {
    config: unknown;
    pass: string;
    name: string;
    seat: number;
    icon?: string;
  }): Promise<RequestResult<{ code: string }>> {
    return this.request({ type: 'create', ...args }, ['created']).then(r =>
      r.ok ? { ok: true, value: { code: r.value.code } } : r
    );
  }

  preview(
    code: string,
    pass: string
  ): Promise<
    RequestResult<{
      players: number;
      members: (string | null)[];
      icons: SeatIcons;
      started: boolean;
    }>
  > {
    return this.request({ type: 'preview', code, pass }, ['previewed']).then(
      r =>
        r.ok
          ? {
              ok: true,
              value: {
                players: r.value.players,
                members: r.value.members,
                icons: receivedIcons(r.value.icons),
                started: r.value.started
              }
            }
          : r
    );
  }

  join(args: {
    code: string;
    pass: string;
    name?: string;
    /** 空いた席に着くときのアイコン画像 */
    icon?: string;
    /** 席に着くとき（表示専用では不要） */
    seat?: number;
    takeover?: boolean;
    /** 席に着かず、表示だけの端末として参加する。仕様: docs/spec/room-display.md#参加 */
    display?: boolean;
  }): Promise<RequestResult<null>> {
    return this.request({ type: 'join', ...args }, ['joined']).then(r =>
      r.ok ? { ok: true, value: null } : r
    );
  }

  /** 操作を送る。サーバーが反映するまで待つ。通信が切れている間は送らない。 */
  send(event: RoomEvent): Promise<RequestResult<RoomState>> {
    if (this.state.status !== 'online' || this.socket?.readyState !== OPEN)
      return Promise.resolve({ ok: false, error: 'offline' });
    const id = randomId();
    return new Promise(resolve => {
      const timeout = setTimeout(() => {
        this.acks.delete(id);
        resolve({ ok: false, error: 'timeout' });
      }, this.options.requestTimeoutMs ?? 10_000);
      this.acks.set(id, r => {
        clearTimeout(timeout);
        resolve(r);
      });
      this.rawSend({ type: 'event', id, event });
    });
  }

  /** ルームから出る（この端末の席の情報を忘れる）。 */
  leave(): void {
    this.closedByUs = true;
    if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    // 開始前なら、サーバーが席を空ける。
    if (this.socket?.readyState === OPEN) this.rawSend({ type: 'leave' });
    this.socket?.close();
    this.socket = null;
    const waiting = this.pending;
    this.pending = null;
    waiting?.resolve(null);
    this.saveSession(null);
    this.set({
      status: 'idle',
      session: null,
      room: null,
      icons: [],
      lost: null
    });
  }

  dismissLost(): void {
    this.set({ lost: null });
  }
}
