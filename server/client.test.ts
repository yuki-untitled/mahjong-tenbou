// 仕様: docs/spec/room-server.md#通信, docs/spec/game-room.md#参加
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { type ClientState, RoomClient } from '../src/lib/room/client';
import { defaultRoomConfig } from '../src/lib/room/engine';
import { createRule } from '../src/lib/rule';
import { type RunningServer, createRoomServer } from './app';

let dir: string;
let running: RunningServer;
let port: number;
const clients: RoomClient[] = [];

const memoryStorage = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    map: m
  };
};

const newClient = (storage = memoryStorage()) => {
  const c = new RoomClient({
    url: () => `ws://127.0.0.1:${port}/ws`,
    storage,
    reconnectMs: 30,
    requestTimeoutMs: 2000
  });
  clients.push(c);
  return { c, storage };
};

const waitFor = async (
  c: RoomClient,
  pred: (s: ClientState) => boolean
): Promise<ClientState> => {
  const deadline = Date.now() + 3000;
  while (!pred(c.getState())) {
    if (Date.now() > deadline)
      throw new Error(`timeout: ${JSON.stringify(c.getState().status)}`);
    await new Promise(r => setTimeout(r, 10));
  }
  return c.getState();
};

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'room-client-test-'));
  mkdirSync(join(dir, 'dist'));
  writeFileSync(join(dir, 'dist', 'index.html'), 'x');
  running = createRoomServer({
    distDir: join(dir, 'dist'),
    dataDir: join(dir, 'data')
  });
  port = await running.listen(0, '127.0.0.1');
});

afterEach(async () => {
  for (const c of clients.splice(0)) c.leave();
  await running.close();
  rmSync(dir, { recursive: true, force: true });
});

const config = () => defaultRoomConfig(createRule({ players: 3 }));

describe('RoomClient', () => {
  test('ルームを作ると、ルームに入った状態になり、セッションが保存される', async () => {
    const { c, storage } = newClient();
    expect(c.getState().status).toBe('idle');
    const r = await c.create({
      config: config(),
      pass: '1234',
      name: '東',
      seat: 0
    });
    expect(r.ok).toBe(true);
    const s = c.getState();
    expect(s.status).toBe('online');
    expect(s.session?.seat).toBe(0);
    expect(s.room?.members[0]?.name).toBe('東');
    expect(storage.map.get('room-session')).toContain(s.session?.code);
  });

  // 仕様: docs/spec/profile.md#対局ルームでの使い方
  test('アイコン画像が、ほかの端末にも届き、抜けると消える', async () => {
    const icon = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const a = newClient().c;
    const created = await a.create({
      config: config(),
      pass: '1234',
      name: 'A',
      seat: 0
    });
    if (!created.ok) throw new Error();
    const { code } = created.value;
    const b = newClient().c;
    await b.join({ code, pass: '1234', name: 'B', seat: 1, icon });
    expect(b.getState().icons).toEqual([null, icon, null]);
    await waitFor(a, s => s.icons[1] === icon);
    b.leave();
    expect(b.getState().icons).toEqual([]);
  });

  test('2 台の端末が参加し、一方の操作が他方に反映される', async () => {
    const a = newClient().c;
    const created = await a.create({
      config: config(),
      pass: '1234',
      name: 'A',
      seat: 0
    });
    if (!created.ok) throw new Error();
    const { code } = created.value;
    const b = newClient().c;
    const pv = await b.preview(code, '1234');
    expect(pv).toMatchObject({
      ok: true,
      value: { players: 3, started: false }
    });
    expect((await b.join({ code, pass: '1234', name: 'B', seat: 1 })).ok).toBe(
      true
    );
    const c = newClient().c;
    expect((await c.join({ code, pass: '1234', name: 'C', seat: 2 })).ok).toBe(
      true
    );
    await waitFor(a, s => s.room?.members.every(m => m !== null) === true);

    expect((await a.send({ type: 'start' })).ok).toBe(true);
    const r = await b.send({ type: 'riichi', seat: 1 });
    expect(r.ok).toBe(true);
    const seen = await waitFor(a, s => s.room?.game.deposit === 1);
    expect(seen.room?.game.scores).toEqual([35000, 34000, 35000]);
  });

  test('無効な操作は、エラーが返り、状態は変わらない', async () => {
    const a = newClient().c;
    await a.create({ config: config(), pass: '1234', name: 'A', seat: 0 });
    const r = await a.send({ type: 'start' });
    expect(r).toEqual({ ok: false, error: 'seats-not-full' });
    expect(a.getState().room?.game.phase).toBe('waiting');
  });

  test('合言葉が違うと、エラーが返る', async () => {
    const a = newClient().c;
    const created = await a.create({
      config: config(),
      pass: '1234',
      name: 'A',
      seat: 0
    });
    if (!created.ok) throw new Error();
    const b = newClient().c;
    const r = await b.join({
      code: created.value.code,
      pass: '0000',
      name: 'B',
      seat: 1
    });
    expect(r).toEqual({ ok: false, error: 'join-failed' });
    expect(b.getState().status).toBe('idle');
  });

  test('通信が切れたら自動で再接続し、最新の状態を受け取る', async () => {
    const a = newClient().c;
    const created = await a.create({
      config: config(),
      pass: '1234',
      name: 'A',
      seat: 0
    });
    if (!created.ok) throw new Error();
    const b = newClient().c;
    await b.join({
      code: created.value.code,
      pass: '1234',
      name: 'B',
      seat: 1
    });
    await waitFor(a, s => s.room?.members[1] !== null);
    // a の通信を切る
    // biome-ignore lint/suspicious/noExplicitAny: テストで内部の接続を切る
    (a as any).socket.close();
    await waitFor(a, s => s.status === 'offline' || s.status === 'connecting');
    // 切れている間は、操作を受け付けない
    if (a.getState().status === 'offline') {
      expect(await a.send({ type: 'riichi', seat: 0 })).toEqual({
        ok: false,
        error: 'offline'
      });
    }
    // 切れている間に、他の端末が操作する
    const cc = newClient().c;
    await cc.join({
      code: created.value.code,
      pass: '1234',
      name: 'C',
      seat: 2
    });
    await waitFor(a, s => s.status === 'online' && s.room?.members[2] !== null);
    expect(a.getState().room?.members.map(m => m?.name)).toEqual([
      'A',
      'B',
      'C'
    ]);
  });

  test('保存されたセッションから、ルームに戻れる', async () => {
    const first = newClient();
    const created = await first.c.create({
      config: config(),
      pass: '1234',
      name: 'A',
      seat: 0
    });
    if (!created.ok) throw new Error();
    // 画面を開き直した（同じストレージで新しいクライアント）
    const second = newClient(first.storage).c;
    expect(second.getState().session?.code).toBe(created.value.code);
    expect(second.getState().room).toBeNull();
    second.resume();
    await waitFor(second, s => s.status === 'online' && s.room !== null);
    expect(second.getState().session?.seat).toBe(0);
  });

  test('ルームが削除されていたら、セッションを破棄する', async () => {
    const first = newClient();
    const created = await first.c.create({
      config: config(),
      pass: '1234',
      name: 'A',
      seat: 0
    });
    if (!created.ok) throw new Error();
    first.c.leave();
    // 無効な鍵が保存されている状態を作る
    first.storage.setItem(
      'room-session',
      JSON.stringify({ code: created.value.code, token: 'stale', seat: 0 })
    );
    const second = newClient(first.storage).c;
    second.resume();
    await waitFor(second, s => s.session === null);
    expect(second.getState().lost).toBe('gone');
    expect(first.storage.getItem('room-session')).toBeNull();
  });

  test('別の端末が席を引き継ぐと、この端末は席を失う', async () => {
    const a = newClient().c;
    const created = await a.create({
      config: config(),
      pass: '1234',
      name: 'A',
      seat: 0
    });
    if (!created.ok) throw new Error();
    const other = newClient().c;
    await other.join({
      code: created.value.code,
      pass: '1234',
      seat: 0,
      takeover: true
    });
    await waitFor(a, s => s.lost === 'replaced');
    expect(a.getState().session).toBeNull();
    expect(other.getState().session?.seat).toBe(0);
  });

  test('ルームから出ると、セッションを忘れる', async () => {
    const { c, storage } = newClient();
    await c.create({ config: config(), pass: '1234', name: 'A', seat: 0 });
    c.leave();
    expect(c.getState().status).toBe('idle');
    expect(storage.getItem('room-session')).toBeNull();
  });

  // 仕様: docs/spec/room-display.md#参加
  test('表示専用で参加すると、席なし（−1）のセッションが保存され、再読み込みしても戻る', async () => {
    const { c: host } = newClient();
    const created = await host.create({
      config: config(),
      pass: '1234',
      name: '東',
      seat: 0
    });
    if (!created.ok) throw new Error('create failed');
    const { c, storage } = newClient();
    const r = await c.join({
      code: created.value.code,
      pass: '1234',
      display: true
    });
    expect(r.ok).toBe(true);
    expect(c.getState().session?.seat).toBe(-1);
    expect(c.getState().room?.members[0]?.name).toBe('東');
    // 操作は、サーバーに拒否される
    const sent = await c.send({ type: 'riichi', seat: 0 });
    expect(sent).toEqual({ ok: false, error: 'display-only' });
    // 同じ保存データで開き直すと、表示専用として戻る
    const { c: again } = newClient(storage);
    again.resume();
    const back = await waitFor(again, s => s.status === 'online');
    expect(back.session?.seat).toBe(-1);
  });
});

// 仕様: docs/spec/game-room.md#参加
describe('着席と引き継ぎ', () => {
  const setup = async () => {
    const a = newClient();
    const created = await a.c.create({
      config: config(),
      pass: '1234',
      name: 'A',
      seat: 0
    });
    if (!created.ok) throw new Error();
    return { a, code: created.value.code };
  };
  const join = (
    c: RoomClient,
    code: string,
    seat: number,
    name?: string,
    takeover = false
  ) =>
    c.join({
      code,
      pass: '1234',
      seat,
      takeover,
      ...(name === undefined ? {} : { name })
    });

  test('開始前に出ると席が空き、作成者は残った人に移る', async () => {
    const { a, code } = await setup();
    const b = newClient().c;
    await join(b, code, 1, 'B');
    a.c.leave();
    const s = await waitFor(b, s => s.room?.members[0] === null);
    expect(s.room?.creator).toBe(1);
    const c = newClient().c;
    expect((await join(c, code, 0, 'C')).ok).toBe(true);
  });

  test('全員が出たあと、最初に座った人が作成者になる', async () => {
    const { a, code } = await setup();
    a.c.leave();
    const b = newClient().c;
    await waitFor(b, () => true);
    await new Promise(r => setTimeout(r, 50));
    await join(b, code, 2, 'B');
    expect(b.getState().room?.creator).toBe(2);
  });

  test('名前を入れて引き継ぐと名前が変わり、入れなければそのまま', async () => {
    const { code } = await setup();
    const b = newClient().c;
    await join(b, code, 0, undefined, true);
    expect(b.getState().room?.members[0]?.name).toBe('A');
    const c = newClient().c;
    await join(c, code, 0, 'C', true);
    expect(c.getState().room?.members[0]?.name).toBe('C');
  });

  test('切れている間に引き継がれた端末は、引き継ぎとして知らされる', async () => {
    const { a, code } = await setup();
    // biome-ignore lint/suspicious/noExplicitAny: テストで内部の接続を切る
    (a.c as any).socket.close();
    const b = newClient().c;
    await join(b, code, 0, 'B', true);
    const s = await waitFor(a.c, s => s.session === null);
    expect(s.lost).toBe('replaced');
    // 待たされずに、すぐ別の操作ができる。
    expect((await a.c.preview(code, '1234')).ok).toBe(true);
  });
});
