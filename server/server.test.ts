// 仕様: docs/spec/room-server.md
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { WebSocket } from 'ws';
import { defaultRoomConfig } from '../src/lib/room/engine';
import type { ClientMessage, ServerMessage } from '../src/lib/room/protocol';
import { createRule } from '../src/lib/rule';
import { type RunningServer, createRoomServer } from './app';

let dir: string;
let clock: number;
let running: RunningServer | null = null;
const sockets: WebSocket[] = [];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'room-test-'));
  mkdirSync(join(dir, 'dist'));
  writeFileSync(join(dir, 'dist', 'index.html'), '<html>app</html>');
  writeFileSync(join(dir, 'dist', 'app.js'), 'console.log(1)');
  writeFileSync(join(dir, 'secret.txt'), 'secret');
  clock = 1_700_000_000_000;
});

afterEach(async () => {
  for (const s of sockets) s.terminate();
  sockets.length = 0;
  await running?.close();
  running = null;
  rmSync(dir, { recursive: true, force: true });
});

const start = async (
  opts: { maxRooms?: number; header?: string } = {}
): Promise<number> => {
  running = createRoomServer({
    distDir: join(dir, 'dist'),
    dataDir: join(dir, 'data'),
    now: () => clock,
    ...(typeof opts.maxRooms === 'number' ? { maxRooms: opts.maxRooms } : {}),
    ...(typeof opts.header === 'string' ? { clientIpHeader: opts.header } : {})
  });
  return running.listen(0, '127.0.0.1');
};

const restart = async (): Promise<number> => {
  for (const s of sockets) s.terminate();
  sockets.length = 0;
  await running?.close();
  return start();
};

interface Client {
  ws: WebSocket;
  send: (m: ClientMessage) => void;
  next: <T extends ServerMessage['type']>(
    type: T
  ) => Promise<Extract<ServerMessage, { type: T }>>;
  /** 次のメッセージ（種類を問わない） */
  any: () => Promise<ServerMessage>;
}

const connect = async (
  port: number,
  headers: Record<string, string> = {}
): Promise<Client> => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers });
  sockets.push(ws);
  const queue: ServerMessage[] = [];
  const waiters: (() => void)[] = [];
  ws.on('message', d => {
    queue.push(JSON.parse(d.toString()) as ServerMessage);
    for (const w of waiters.splice(0)) w();
  });
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });
  const take = async (pred: (m: ServerMessage) => boolean) => {
    const deadline = Date.now() + 3000;
    for (;;) {
      const i = queue.findIndex(pred);
      if (i >= 0) return queue.splice(i, 1)[0] as ServerMessage;
      if (Date.now() > deadline) throw new Error('timeout');
      await new Promise<void>(r => {
        waiters.push(r);
        setTimeout(r, 50);
      });
    }
  };
  return {
    ws,
    send: m => ws.send(JSON.stringify(m)),
    next: (async (type: string) =>
      take(m => m.type === type)) as Client['next'],
    any: () => take(() => true)
  };
};

const config3 = () => defaultRoomConfig(createRule({ players: 3 }));

const createRoom = async (
  port: number,
  pass = '1234'
): Promise<{ c: Client; code: string; token: string }> => {
  const c = await connect(port);
  c.send({ type: 'create', config: config3(), pass, name: '東', seat: 0 });
  const m = await c.next('created');
  return { c, code: m.code, token: m.token };
};

const joinRoom = async (
  port: number,
  code: string,
  seat: number,
  name: string,
  pass = '1234'
) => {
  const c = await connect(port);
  c.send({ type: 'join', code, pass, name, seat });
  const m = await c.next('joined');
  // 参加すると、本人にも最新の状態が届く
  await c.next('room');
  return { c, token: m.token };
};

const http = async (port: number, path: string) => {
  const res = await fetch(`http://127.0.0.1:${port}${path}`);
  return { status: res.status, text: await res.text(), res };
};

describe('配信', () => {
  test('アプリを表示できる', async () => {
    const port = await start();
    expect((await http(port, '/')).text).toBe('<html>app</html>');
    expect(
      (await http(port, '/app.js')).res.headers.get('content-type')
    ).toMatch(/javascript/);
    // アプリの画面の道は、アプリ本体を返す
    expect((await http(port, '/room/ABC')).text).toBe('<html>app</html>');
    expect((await http(port, '/healthz')).text).toBe('ok');
    expect((await http(port, '/missing.js')).status).toBe(404);
  });

  test('配信ディレクトリの外のファイルは返さない', async () => {
    const port = await start();
    const r = await http(port, '/..%2fsecret.txt');
    expect(r.text).not.toBe('secret');
    const r2 = await http(port, '/%2e%2e/secret.txt');
    expect(r2.text).not.toBe('secret');
  });
});

describe('作成と参加', () => {
  test('ルームを作ると、コードと端末の鍵が返る', async () => {
    const port = await start();
    const { code, token } = await createRoom(port);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(token.length).toBeGreaterThan(20);
  });

  test('不正な設定・名前・合言葉での作成は拒否する', async () => {
    const port = await start();
    const c = await connect(port);
    c.send({
      type: 'create',
      config: { x: 1 },
      pass: '1234',
      name: 'a',
      seat: 0
    });
    expect((await c.next('error')).code).toBe('invalid-config');
    c.send({
      type: 'create',
      config: config3(),
      pass: '1234',
      name: '',
      seat: 0
    });
    expect((await c.next('error')).code).toBe('invalid-name');
    c.send({
      type: 'create',
      config: config3(),
      pass: '12',
      name: 'a',
      seat: 0
    });
    expect((await c.next('error')).code).toBe('bad-request');
    c.send({
      type: 'create',
      config: config3(),
      pass: '1234',
      name: 'a',
      seat: 3
    });
    expect((await c.next('error')).code).toBe('bad-request');
  });

  test('確認すると、席の状況が分かる', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const c = await connect(port);
    c.send({ type: 'preview', code, pass: '1234' });
    expect(await c.next('previewed')).toMatchObject({
      code,
      players: 3,
      members: ['東', null, null],
      started: false
    });
  });

  test('コードが存在しない場合と合言葉が違う場合は、区別できない', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const c = await connect(port);
    c.send({ type: 'preview', code, pass: '9999' });
    const wrongPass = await c.next('error');
    c.send({ type: 'preview', code: 'ZZZZZZ', pass: '1234' });
    const noRoom = await c.next('error');
    expect(wrongPass).toEqual(noRoom);
    expect(wrongPass.code).toBe('join-failed');
  });

  test('参加すると、全員に最新の状態が届く', async () => {
    const port = await start();
    const { c: a, code } = await createRoom(port);
    const { c: b } = await joinRoom(port, code, 1, '南');
    const room = (await a.next('room')).room;
    expect(room.members.map(m => m?.name ?? null)).toEqual(['東', '南', null]);
    expect(b.ws.readyState).toBe(WebSocket.OPEN);
  });

  test('埋まっている席は、引き継ぎを指定しなければ選べない', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const c = await connect(port);
    c.send({ type: 'join', code, pass: '1234', name: 'x', seat: 0 });
    expect((await c.next('error')).code).toBe('seat-taken');
    c.send({ type: 'join', code, pass: '1234', seat: 0, takeover: true });
    const j = await c.next('joined');
    expect(j.seat).toBe(0);
    expect(j.room.members[0]?.name).toBe('東');
  });

  test('席を引き継ぐと、古い端末は切られる', async () => {
    const port = await start();
    const { c: old, code } = await createRoom(port);
    const c = await connect(port);
    c.send({ type: 'join', code, pass: '1234', seat: 0, takeover: true });
    await c.next('joined');
    expect((await old.next('error')).code).toBe('replaced');
  });

  test('名前が不正なら参加できない', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const c = await connect(port);
    c.send({
      type: 'join',
      code,
      pass: '1234',
      name: 'あ'.repeat(13),
      seat: 1
    });
    expect((await c.next('error')).code).toBe('invalid-name');
  });

  test('同じ端末は、鍵で同じ席に戻れる', async () => {
    const port = await start();
    const { code, token } = await createRoom(port);
    const c = await connect(port);
    c.send({ type: 'join', code, token });
    const j = await c.next('joined');
    expect(j.seat).toBe(0);
    const bad = await connect(port);
    bad.send({ type: 'join', code, token: 'nope' });
    expect((await bad.next('error')).code).toBe('join-failed');
  });
});

describe('操作', () => {
  const full = async (port: number) => {
    const { c: a, code } = await createRoom(port);
    const { c: b } = await joinRoom(port, code, 1, '南');
    const { c } = await joinRoom(port, code, 2, '西');
    // 参加の通知を読み捨てる
    await a.next('room');
    await a.next('room');
    await b.next('room');
    return { a, b, c, code };
  };

  test('一方で記録した立直が、他方に反映される', async () => {
    const port = await start();
    const { a, b, c } = await full(port);
    a.send({ type: 'event', id: 'start-1', event: { type: 'start' } });
    expect((await a.next('room')).ackId).toBe('start-1');
    await b.next('room');
    await c.next('room');
    b.send({ type: 'event', id: 'r1', event: { type: 'riichi', seat: 1 } });
    const seen = await a.next('room');
    expect(seen.room.game.scores).toEqual([35000, 34000, 35000]);
    expect(seen.room.game.deposit).toBe(1);
    expect(seen.ackId).toBeUndefined();
    const ack = await b.next('room');
    expect(ack.ackId).toBe('r1');
  });

  test('開始は、全席が埋まった後に作成者だけができる', async () => {
    const port = await start();
    const { c: a, code } = await createRoom(port);
    a.send({ type: 'event', id: 's0', event: { type: 'start' } });
    expect((await a.next('error')).code).toBe('seats-not-full');
    const { c: b } = await joinRoom(port, code, 1, '南');
    await joinRoom(port, code, 2, '西');
    b.send({ type: 'event', id: 's1', event: { type: 'start' } });
    expect((await b.next('error')).code).toBe('not-creator');
  });

  test('参加していない接続の操作は拒否する', async () => {
    const port = await start();
    const c = await connect(port);
    c.send({ type: 'event', id: 'x', event: { type: 'end' } });
    expect((await c.next('error')).code).toBe('not-joined');
  });

  test('同じ ID の操作が重複して届いても、1 回だけ反映される', async () => {
    const port = await start();
    const { a } = await full(port);
    a.send({ type: 'event', id: 's', event: { type: 'start' } });
    await a.next('room');
    const e = {
      type: 'event',
      id: 'dup',
      event: { type: 'riichi', seat: 0 }
    } as const;
    a.send(e);
    await a.next('room');
    a.send(e);
    const again = await a.next('room');
    expect(again.room.game.deposit).toBe(1);
    expect(again.room.log).toHaveLength(1);
  });

  test('無効な操作は、状態を変えず、端末にエラーが返る', async () => {
    const port = await start();
    const { a } = await full(port);
    a.send({ type: 'event', id: 's', event: { type: 'start' } });
    await a.next('room');
    a.send({ type: 'event', id: 'e', event: { type: 'end' } });
    const ended = await a.next('room');
    expect(ended.room.game.phase).toBe('ended');
    a.send({
      type: 'event',
      id: 'h',
      event: {
        type: 'hora',
        by: 'ron',
        discarder: 1,
        winners: [{ seat: 0, base: 2000 }]
      }
    });
    const err = await a.next('error');
    expect(err).toEqual({ type: 'error', code: 'ended', id: 'h' });
    // 状態は変わらない
    a.send({ type: 'event', id: 'u', event: { type: 'undo' } });
    expect((await a.next('room')).room.game.phase).toBe('playing');
  });

  test('不正な形式のメッセージでも、サーバーは動き続ける', async () => {
    const port = await start();
    const c = await connect(port);
    c.ws.send('not json');
    expect((await c.next('error')).code).toBe('bad-request');
    c.ws.send(JSON.stringify({ type: 'unknown' }));
    expect((await c.next('error')).code).toBe('bad-request');
    c.ws.send(JSON.stringify([1, 2]));
    expect((await c.next('error')).code).toBe('bad-request');
    c.send({ type: 'ping' });
    await c.next('pong');
  });
});

describe('制限', () => {
  test('合言葉を 5 回誤ると、正しい合言葉でも 10 分間拒否する', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const c = await connect(port);
    for (let i = 0; i < 5; i++) {
      c.send({ type: 'preview', code, pass: '0000' });
      expect((await c.next('error')).code).toBe('join-failed');
    }
    c.send({ type: 'preview', code, pass: '1234' });
    expect((await c.next('error')).code).toBe('locked');
    // 別の接続でも、同じ接続元なら拒否する
    const d = await connect(port);
    d.send({ type: 'join', code, pass: '1234', name: 'x', seat: 1 });
    expect((await d.next('error')).code).toBe('locked');
    // 10 分後に解除
    clock += 10 * 60 * 1000 + 1;
    c.send({ type: 'preview', code, pass: '1234' });
    await c.next('previewed');
  });

  test('5 回未満の失敗は、成功すると数え直す', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const c = await connect(port);
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 4; i++) {
        c.send({ type: 'preview', code, pass: '0000' });
        await c.next('error');
      }
      c.send({ type: 'preview', code, pass: '1234' });
      await c.next('previewed');
    }
  });

  test('接続元は、設定したヘッダーで見分ける', async () => {
    const port = await start({ header: 'cf-connecting-ip' });
    const { code } = await createRoom(port);
    const bad = await connect(port, { 'cf-connecting-ip': '203.0.113.5' });
    for (let i = 0; i < 5; i++) {
      bad.send({ type: 'preview', code, pass: '0000' });
      await bad.next('error');
    }
    bad.send({ type: 'preview', code, pass: '1234' });
    expect((await bad.next('error')).code).toBe('locked');
    // 別の接続元は影響を受けない
    const other = await connect(port, { 'cf-connecting-ip': '203.0.113.6' });
    other.send({ type: 'preview', code, pass: '1234' });
    await other.next('previewed');
  });

  test('1 つの接続元が 1 時間に作れるルームは 10 個まで', async () => {
    const port = await start();
    const c = await connect(port);
    for (let i = 0; i < 10; i++) {
      c.send({
        type: 'create',
        config: config3(),
        pass: '1234',
        name: 'a',
        seat: 0
      });
      await c.next('created');
    }
    c.send({
      type: 'create',
      config: config3(),
      pass: '1234',
      name: 'a',
      seat: 0
    });
    expect((await c.next('error')).code).toBe('rate-limited');
    clock += 60 * 60 * 1000 + 1;
    c.send({
      type: 'create',
      config: config3(),
      pass: '1234',
      name: 'a',
      seat: 0
    });
    await c.next('created');
  });

  test('同時に存在できるルームの上限を超えると、新規作成を拒否する', async () => {
    const port = await start({ maxRooms: 2 });
    await createRoom(port);
    await createRoom(port);
    const c = await connect(port);
    c.send({
      type: 'create',
      config: config3(),
      pass: '1234',
      name: 'a',
      seat: 0
    });
    expect((await c.next('error')).code).toBe('server-full');
  });

  test('異なるオリジンからの接続は拒否する', async () => {
    const port = await start();
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, {
      headers: { origin: 'https://evil.example' }
    });
    sockets.push(ws);
    const failed = await new Promise<boolean>(resolve => {
      ws.once('open', () => resolve(false));
      ws.once('error', () => resolve(true));
    });
    expect(failed).toBe(true);
  });
});

describe('保存と削除', () => {
  test('再起動しても、点数・記録・席が残る', async () => {
    let port = await start();
    const { c: a, code, token } = await createRoom(port);
    const { c: b } = await joinRoom(port, code, 1, '南');
    await joinRoom(port, code, 2, '西');
    // 参加の通知を読み捨てる
    await a.next('room');
    await a.next('room');
    await b.next('room');
    a.send({ type: 'event', id: 's', event: { type: 'start' } });
    expect((await a.next('room')).ackId).toBe('s');
    await b.next('room');
    b.send({ type: 'event', id: 'r', event: { type: 'riichi', seat: 1 } });
    expect((await b.next('room')).ackId).toBe('r');

    port = await restart();
    const c = await connect(port);
    c.send({ type: 'join', code, token });
    const j = await c.next('joined');
    expect(j.seat).toBe(0);
    expect(j.room.members.map(m => m?.name)).toEqual(['東', '南', '西']);
    expect(j.room.game.scores).toEqual([35000, 34000, 35000]);
    expect(j.room.game.deposit).toBe(1);
    expect(j.room.log).toHaveLength(1);
    // 合言葉も保存されている
    const d = await connect(port);
    d.send({ type: 'preview', code, pass: '1234' });
    await d.next('previewed');
  });

  test('最後の操作から 48 時間後に、ルームを削除する', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    clock += 47 * 60 * 60 * 1000;
    expect(running?.store.sweep()).toEqual([]);
    clock += 2 * 60 * 60 * 1000;
    expect(running?.store.sweep()).toEqual([code]);
    const c = await connect(port);
    c.send({ type: 'preview', code, pass: '1234' });
    expect((await c.next('error')).code).toBe('join-failed');
  });

  test('操作すると、削除までの期限が延びる', async () => {
    const port = await start();
    const { c: a, code } = await createRoom(port);
    clock += 40 * 60 * 60 * 1000;
    a.send({ type: 'event', id: 'x', event: { type: 'undo' } });
    await a.next('error');
    // undo は状態を変えないが、他の操作と同様に参加は期限を延ばす
    const c = await connect(port);
    c.send({ type: 'join', code, pass: '1234', name: 'n', seat: 1 });
    await c.next('joined');
    clock += 40 * 60 * 60 * 1000;
    expect(running?.store.sweep()).toEqual([]);
  });
});

// 仕様: docs/spec/room-display.md
describe('表示専用の端末', () => {
  const joinDisplay = async (port: number, code: string, pass = '1234') => {
    const c = await connect(port);
    c.send({ type: 'join', code, pass, display: true });
    const m = await c.next('joined');
    return { c, m };
  };

  test('席・名前なしで参加でき、席の状況は変わらない', async () => {
    const port = await start();
    const { c: a, code } = await createRoom(port);
    const { m, c: d } = await joinDisplay(port, code);
    expect(m.seat).toBe(-1);
    expect(m.token).not.toBe('');
    expect(m.room.members.map(x => x?.name ?? null)).toEqual([
      '東',
      null,
      null
    ]);
    // 席は、表示専用の端末が入っても空いたまま
    const p = await connect(port);
    p.send({ type: 'preview', code, pass: '1234' });
    expect((await p.next('previewed')).members).toEqual(['東', null, null]);
    // 席に参加すると、表示専用の端末にも最新の状態が届く
    await joinRoom(port, code, 1, '南');
    expect((await d.next('room')).room.members[1]?.name).toBe('南');
    a.ws.terminate();
  });

  test('合言葉が違うと参加できない', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const c = await connect(port);
    c.send({ type: 'join', code, pass: '9999', display: true });
    expect((await c.next('error')).code).toBe('join-failed');
  });

  test('操作を送ると、エラーが返り、状態は変わらない', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const { c: d } = await joinDisplay(port, code);
    d.send({ type: 'event', id: 'x1', event: { type: 'riichi', seat: 0 } });
    const err = await d.next('error');
    expect(err.code).toBe('display-only');
    expect(err.id).toBe('x1');
    const p = await connect(port);
    p.send({ type: 'join', code, pass: '1234', name: '南', seat: 1 });
    const j = await p.next('joined');
    expect(j.room.log).toHaveLength(0);
  });

  test('開始後・対局中でも参加でき、操作の結果が届く', async () => {
    const port = await start();
    const { c: a, code } = await createRoom(port);
    const { c: b } = await joinRoom(port, code, 1, '南');
    await joinRoom(port, code, 2, '西');
    await a.next('room');
    await a.next('room');
    await b.next('room');
    a.send({ type: 'event', id: 's', event: { type: 'start' } });
    await a.next('room');
    const { c: d, m } = await joinDisplay(port, code);
    expect(m.room.game.phase).toBe('playing');
    b.send({ type: 'event', id: 'r', event: { type: 'riichi', seat: 1 } });
    expect((await d.next('room')).room.game.deposit).toBe(1);
  });

  test('同じ鍵で戻れ、古い接続は切られる', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const { c: d1, m } = await joinDisplay(port, code);
    const d2 = await connect(port);
    d2.send({ type: 'join', code, token: m.token });
    const j = await d2.next('joined');
    expect(j.seat).toBe(-1);
    expect((await d1.next('error')).code).toBe('replaced');
  });

  test('同時に参加できるのは 4 台まで。切れると空く', async () => {
    const port = await start();
    const { code } = await createRoom(port);
    const ds = [] as Awaited<ReturnType<typeof joinDisplay>>[];
    for (let i = 0; i < 4; i++) ds.push(await joinDisplay(port, code));
    const c = await connect(port);
    c.send({ type: 'join', code, pass: '1234', display: true });
    expect((await c.next('error')).code).toBe('display-full');
    // 参加済みの端末は、鍵で戻れる
    const back = await connect(port);
    back.send({ type: 'join', code, token: ds[0]?.m.token ?? '' });
    expect((await back.next('joined')).seat).toBe(-1);
    // 1 台切れると、新しい端末が入れる
    ds[1]?.c.ws.close();
    await new Promise(r => setTimeout(r, 100));
    const again = await connect(port);
    again.send({ type: 'join', code, pass: '1234', display: true });
    expect((await again.next('joined')).seat).toBe(-1);
  });

  test('再起動しても、鍵で表示専用として戻れる。席・点数は変わらない', async () => {
    let port = await start();
    const { code } = await createRoom(port);
    const { m } = await joinDisplay(port, code);
    port = await restart();
    const c = await connect(port);
    c.send({ type: 'join', code, token: m.token });
    const j = await c.next('joined');
    expect(j.seat).toBe(-1);
    expect(j.room.members.map(x => x?.name ?? null)).toEqual([
      '東',
      null,
      null
    ]);
  });
});

// 仕様: docs/spec/profile.md#サーバー, #受入基準
describe('アイコン画像', () => {
  const icon = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

  const createWithIcon = async (port: number, sent: string) => {
    const c = await connect(port);
    c.send({
      type: 'create',
      config: config3(),
      pass: '1234',
      name: '東',
      seat: 0,
      icon: sent
    });
    const m = await c.next('created');
    return { c, code: m.code, icons: m.icons };
  };

  test('席に着くと、アイコンが他の端末に届き、引き継いでも変わらない', async () => {
    const port = await start();
    const { c: a, code } = await createWithIcon(port, icon);
    const b = await connect(port);
    b.send({ type: 'preview', code, pass: '1234' });
    expect((await b.next('previewed')).icons).toEqual([icon, null, null]);
    b.send({ type: 'join', code, pass: '1234', name: '南', seat: 1, icon });
    expect((await b.next('joined')).icons).toEqual([icon, icon, null]);
    expect((await a.next('icons')).icons).toEqual([icon, icon, null]);
    expect((await a.next('room')).room).not.toHaveProperty('icons');

    const c = await connect(port);
    c.send({ type: 'join', code, pass: '1234', seat: 0, takeover: true });
    expect((await c.next('joined')).icons).toEqual([icon, icon, null]);
  });

  test('操作のあとに届くデータに、画像は含まれない', async () => {
    const port = await start();
    const { c: a, code } = await createWithIcon(port, icon);
    const { c: b } = await joinRoom(port, code, 1, '南');
    await joinRoom(port, code, 2, '西');
    await a.next('room');
    await a.next('room');
    await b.next('room');
    a.send({ type: 'event', id: 's', event: { type: 'start' } });
    const m = await a.next('room');
    expect(JSON.stringify(m)).not.toContain('data:image');
  });

  test('条件に合わない画像は捨てて、参加させる', async () => {
    const port = await start();
    const big = `data:image/jpeg;base64,/9j/${'A'.repeat(33 * 1024)}`;
    const { code, icons } = await createWithIcon(port, big);
    expect(icons).toEqual([null, null, null]);
    const b = await connect(port);
    b.send({
      type: 'join',
      code,
      pass: '1234',
      name: '南',
      seat: 1,
      icon: 'data:image/png;base64,iVBORw0KGgo='
    });
    expect((await b.next('joined')).icons).toEqual([null, null, null]);
  });

  test('ルームと一緒に保存し、ルームと一緒に削除する', async () => {
    let port = await start();
    const { code } = await createWithIcon(port, icon);
    port = await restart();
    const file = join(dir, 'data', `${code}.json`);
    expect(readFileSync(file, 'utf8')).toContain(icon);
    const c = await connect(port);
    c.send({ type: 'preview', code, pass: '1234' });
    expect((await c.next('previewed')).icons).toEqual([icon, null, null]);
    clock += 49 * 60 * 60 * 1000;
    running?.store.sweep();
    expect(existsSync(file)).toBe(false);
  });
});
