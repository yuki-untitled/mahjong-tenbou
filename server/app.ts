// アプリの静的ファイルと、ルームの通信（WebSocket）を同じアドレスで提供するサーバー。
// 仕様: docs/spec/room-server.md
import { type IncomingMessage, type Server, createServer } from 'node:http';
import { type WebSocket, WebSocketServer } from 'ws';
import { normalizeName, validateRoomConfig } from '../src/lib/room/engine';
import type {
  ClientMessage,
  ServerErrorCode,
  ServerMessage
} from '../src/lib/room/protocol';
import {
  passphraseLength,
  roomCodeAlphabet,
  roomCodeLength
} from '../src/lib/room/types';
import { isRecord } from '../src/lib/util';
import { CountLimiter, FailureLimiter } from './limits';
import { createStaticHandler } from './static';
import { type RoomRecord, RoomStore } from './store';

export interface ServerOptions {
  /** 配信するアプリ（ビルド済み）のディレクトリ */
  distDir: string;
  /** ルームの保存先ディレクトリ */
  dataDir: string;
  /** 接続元の IP アドレスを読むヘッダー名。空なら、接続元のアドレスをそのまま使う。 */
  clientIpHeader?: string;
  now?: () => number;
  maxRooms?: number;
}

const codePattern = new RegExp(`^[${roomCodeAlphabet}]{${roomCodeLength}}$`);
const passPattern = new RegExp(`^[0-9]{${passphraseLength}}$`);
const maxPayload = 64 * 1024;
const idPattern = /^[A-Za-z0-9_-]{1,64}$/;
/** 1 つのルームに同時に参加できる、表示専用の端末の台数。仕様: docs/spec/room-display.md#参加 */
const maxDisplays = 4;

interface Connection {
  ws: WebSocket;
  ip: string;
  record: RoomRecord | null;
  /** 席。表示専用の端末は -1。 */
  seat: number;
  /** 表示専用の端末の鍵（同じ端末の古い接続を切るために使う）。席の接続では null。 */
  displayKey: string | null;
}

export interface RunningServer {
  server: Server;
  store: RoomStore;
  listen: (port: number, host?: string) => Promise<number>;
  close: () => Promise<void>;
}

export const createRoomServer = (options: ServerOptions): RunningServer => {
  const now = options.now ?? Date.now;
  const maxRooms = options.maxRooms ?? 200;
  const store = new RoomStore(options.dataDir, now);
  const failures = new FailureLimiter(now);
  const creations = new CountLimiter(now, 10, 60 * 60 * 1000);
  const messages = new CountLimiter(now, 60, 10 * 1000);
  const ipHeader = options.clientIpHeader?.toLowerCase() ?? '';
  const connections = new Set<Connection>();

  const clientIp = (req: IncomingMessage): string => {
    if (ipHeader !== '') {
      const v = req.headers[ipHeader];
      const first = (Array.isArray(v) ? v[0] : v)?.split(',')[0]?.trim();
      if (typeof first === 'string' && first !== '') return first;
    }
    return req.socket.remoteAddress ?? 'unknown';
  };

  const server = createServer(createStaticHandler(options.distDir));

  // --- WebSocket ---------------------------------------------------------
  const wss = new WebSocketServer({ noServer: true, maxPayload });

  server.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    // 別のサイトのページからの接続は受け付けない。
    const origin = req.headers.origin;
    if (typeof origin === 'string') {
      let originHost = '';
      try {
        originHost = new URL(origin).host;
      } catch {
        // 不正な Origin は拒否する。
      }
      if (originHost !== req.headers.host) {
        socket.destroy();
        return;
      }
    }
    if (pathname !== '/ws') {
      socket.destroy();
      return;
    }
    const ip = clientIp(req);
    wss.handleUpgrade(req, socket, head, ws => {
      wss.emit('connection', ws, ip);
    });
  });

  const send = (ws: WebSocket, msg: ServerMessage): void => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  };
  const sendError = (ws: WebSocket, code: ServerErrorCode, id?: string) =>
    send(ws, {
      type: 'error',
      code,
      ...(typeof id === 'string' ? { id } : {})
    });

  const broadcast = (rec: RoomRecord, ackId?: string, sender?: Connection) => {
    for (const c of connections) {
      if (c.record?.code !== rec.code) continue;
      send(c.ws, {
        type: 'room',
        room: rec.state,
        ...(c === sender && typeof ackId === 'string' ? { ackId } : {})
      });
    }
  };

  const broadcastIcons = (rec: RoomRecord, except: Connection) => {
    const icons = store.iconsOf(rec);
    for (const c of connections) {
      if (c !== except && c.record?.code === rec.code)
        send(c.ws, { type: 'icons', icons });
    }
  };

  /** 接続を、ルームと席に結びつける。同じ席に結びついていた古い接続は切る。 */
  const bind = (conn: Connection, rec: RoomRecord, seat: number): void => {
    for (const c of connections) {
      if (c !== conn && c.record?.code === rec.code && c.seat === seat) {
        sendError(c.ws, 'replaced');
        c.record = null;
        c.ws.close();
      }
    }
    conn.record = rec;
    conn.seat = seat;
    conn.displayKey = null;
  };

  /** 接続を、表示専用の端末としてルームに結びつける。同じ鍵の古い接続は切る。 */
  // 仕様: docs/spec/room-display.md#参加
  const bindDisplay = (
    conn: Connection,
    rec: RoomRecord,
    token: string
  ): boolean => {
    const others = [...connections].filter(
      c =>
        c !== conn &&
        c.record?.code === rec.code &&
        c.seat < 0 &&
        c.displayKey !== token
    );
    if (others.length >= maxDisplays) return false;
    for (const c of connections) {
      if (c !== conn && c.record?.code === rec.code && c.displayKey === token) {
        sendError(c.ws, 'replaced');
        c.record = null;
        c.ws.close();
      }
    }
    conn.record = rec;
    conn.seat = -1;
    conn.displayKey = token;
    return true;
  };

  /** 合言葉の確認。失敗は、コードが存在しない場合と区別しない。 */
  const authenticate = (
    conn: Connection,
    code: unknown,
    pass: unknown
  ): RoomRecord | null => {
    if (failures.isLocked(conn.ip)) {
      sendError(conn.ws, 'locked');
      return null;
    }
    const rec =
      typeof code === 'string' && codePattern.test(code)
        ? store.get(code)
        : undefined;
    // 合言葉の形式が不正でも、存在しないコードでも、同じ失敗として数える。
    const valid =
      typeof pass === 'string' &&
      passPattern.test(pass) &&
      store.verifyPass(rec, pass);
    if (!valid || typeof rec === 'undefined') {
      failures.fail(conn.ip);
      sendError(conn.ws, 'join-failed');
      return null;
    }
    failures.succeed(conn.ip);
    return rec;
  };

  const handleMessage = (conn: Connection, raw: unknown): void => {
    const { ws } = conn;
    if (!messages.take(conn.ip)) {
      sendError(ws, 'rate-limited');
      return;
    }
    if (!isRecord(raw) || typeof raw.type !== 'string') {
      sendError(ws, 'bad-request');
      return;
    }
    const msg = raw as unknown as ClientMessage;
    switch (msg.type) {
      case 'ping':
        send(ws, { type: 'pong' });
        return;

      case 'create': {
        if (store.size >= maxRooms) {
          sendError(ws, 'server-full');
          return;
        }
        if (!creations.take(conn.ip)) {
          sendError(ws, 'rate-limited');
          return;
        }
        const config = validateRoomConfig(msg.config);
        if (config === null) {
          sendError(ws, 'invalid-config');
          return;
        }
        const name = normalizeName(msg.name);
        if (name === null) {
          sendError(ws, 'invalid-name');
          return;
        }
        if (
          typeof msg.pass !== 'string' ||
          !passPattern.test(msg.pass) ||
          !Number.isInteger(msg.seat) ||
          msg.seat < 0 ||
          msg.seat >= config.rule.players
        ) {
          sendError(ws, 'bad-request');
          return;
        }
        const { record, token } = store.create(
          config,
          msg.pass,
          name,
          msg.seat,
          msg.icon
        );
        bind(conn, record, msg.seat);
        send(ws, {
          type: 'created',
          code: record.code,
          token,
          seat: msg.seat,
          room: record.state,
          icons: store.iconsOf(record)
        });
        return;
      }

      case 'preview': {
        const rec = authenticate(conn, msg.code, msg.pass);
        if (rec === null) return;
        send(ws, {
          type: 'previewed',
          code: rec.code,
          players: rec.state.config.rule.players,
          members: rec.state.members.map(m => m?.name ?? null),
          icons: store.iconsOf(rec),
          started: rec.state.game.phase !== 'waiting'
        });
        return;
      }

      case 'join': {
        // 同じ端末からの復帰は、端末の鍵で確かめる。
        if (typeof msg.token === 'string' && msg.token !== '') {
          const rec =
            typeof msg.code === 'string' && codePattern.test(msg.code)
              ? store.get(msg.code)
              : undefined;
          if (failures.isLocked(conn.ip)) {
            sendError(ws, 'locked');
            return;
          }
          if (
            typeof rec !== 'undefined' &&
            store.isDisplayToken(rec, msg.token)
          ) {
            failures.succeed(conn.ip);
            if (!bindDisplay(conn, rec, msg.token)) {
              sendError(ws, 'display-full');
              return;
            }
            store.touch(rec);
            send(ws, {
              type: 'joined',
              code: rec.code,
              token: msg.token,
              seat: -1,
              room: rec.state,
              icons: store.iconsOf(rec)
            });
            return;
          }
          const seat =
            typeof rec === 'undefined' ? -1 : store.seatOfToken(rec, msg.token);
          // 引き継がれた端末の復帰は、合言葉の失敗に数えない。
          if (
            typeof rec !== 'undefined' &&
            seat < 0 &&
            store.isReplacedToken(rec, msg.token)
          ) {
            sendError(ws, 'replaced');
            return;
          }
          if (typeof rec === 'undefined' || seat < 0) {
            failures.fail(conn.ip);
            sendError(ws, 'join-failed');
            return;
          }
          failures.succeed(conn.ip);
          bind(conn, rec, seat);
          store.touch(rec);
          send(ws, {
            type: 'joined',
            code: rec.code,
            token: msg.token,
            seat,
            room: rec.state,
            icons: store.iconsOf(rec)
          });
          return;
        }
        const rec = authenticate(conn, msg.code, msg.pass);
        if (rec === null) return;
        if (msg.display === true) {
          // 表示専用: 席も名前も使わない。上限を超えるときは、鍵を発行しない。
          const live = [...connections].filter(
            c => c !== conn && c.record?.code === rec.code && c.seat < 0
          ).length;
          if (live >= maxDisplays) {
            sendError(ws, 'display-full');
            return;
          }
          const token = store.addDisplay(rec);
          bindDisplay(conn, rec, token);
          send(ws, {
            type: 'joined',
            code: rec.code,
            token,
            seat: -1,
            room: rec.state,
            icons: store.iconsOf(rec)
          });
          return;
        }
        const iconBefore = store.iconsOf(rec)[msg.seat ?? -1];
        const result = store.join(
          rec,
          msg.name,
          msg.seat,
          msg.takeover === true,
          msg.icon
        );
        if (!result.ok) {
          sendError(ws, result.error);
          return;
        }
        bind(conn, rec, result.seat);
        send(ws, {
          type: 'joined',
          code: rec.code,
          token: result.token,
          seat: result.seat,
          room: rec.state,
          icons: store.iconsOf(rec)
        });
        // アイコンは、変わったときだけ、ほかの端末へ送る。仕様: docs/spec/profile.md#サーバー
        if (store.iconsOf(rec)[result.seat] !== iconBefore)
          broadcastIcons(rec, conn);
        broadcast(rec);
        return;
      }

      case 'leave': {
        const rec = conn.record;
        if (rec === null || conn.seat < 0) return;
        conn.record = null;
        if (store.release(rec, conn.seat)) {
          broadcastIcons(rec, conn);
          broadcast(rec);
        }
        return;
      }

      case 'event': {
        const rec = conn.record;
        if (rec === null) {
          sendError(ws, 'not-joined');
          return;
        }
        // 表示専用の端末は、操作できない。仕様: docs/spec/room-display.md#参加
        if (conn.seat < 0) {
          sendError(
            ws,
            'display-only',
            typeof msg.id === 'string' && idPattern.test(msg.id)
              ? msg.id
              : undefined
          );
          return;
        }
        if (typeof msg.id !== 'string' || !idPattern.test(msg.id)) {
          sendError(ws, 'bad-request');
          return;
        }
        const result = store.apply(rec, conn.seat, msg.id, msg.event);
        if (result === 'duplicate') {
          // 既に反映済み。最新の状態を返すだけにする。
          send(ws, { type: 'room', room: rec.state, ackId: msg.id });
          return;
        }
        if (!result.ok) {
          sendError(ws, result.error, msg.id);
          return;
        }
        broadcast(rec, msg.id, conn);
        return;
      }

      default:
        sendError(ws, 'bad-request');
    }
  };

  wss.on('connection', (ws: WebSocket, ip: string) => {
    const conn: Connection = {
      ws,
      ip,
      record: null,
      seat: -1,
      displayKey: null
    };
    connections.add(conn);
    ws.on('message', data => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(data.toString());
      } catch {
        sendError(ws, 'bad-request');
        return;
      }
      try {
        handleMessage(conn, parsed);
      } catch (e) {
        // 想定外のエラーでも、サーバーは止めない。合言葉などは出力しない。
        console.error('message handling failed:', (e as Error).message);
        sendError(ws, 'bad-request');
      }
    });
    ws.on('close', () => connections.delete(conn));
    ws.on('error', () => connections.delete(conn));
  });

  // 一定間隔で、期限切れのルームと制限の記録を片付ける。
  const timer = setInterval(
    () => {
      for (const code of store.sweep()) {
        for (const c of connections) {
          if (c.record?.code === code) c.ws.close();
        }
      }
      failures.sweep();
      creations.sweep();
      messages.sweep();
    },
    60 * 60 * 1000
  );
  timer.unref();

  return {
    server,
    store,
    listen: (port, host) =>
      new Promise(resolvePort => {
        server.listen(port, host, () => {
          const addr = server.address();
          resolvePort(
            typeof addr === 'object' && addr !== null ? addr.port : port
          );
        });
      }),
    close: () =>
      new Promise(resolveClose => {
        clearInterval(timer);
        for (const c of connections) c.ws.terminate();
        wss.close();
        server.close(() => resolveClose());
        server.closeAllConnections();
      })
  };
};
