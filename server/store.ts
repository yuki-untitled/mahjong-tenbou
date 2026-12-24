// ルームの保存・参加・操作の適用。状態の唯一の正をここで持つ。
// 仕様: docs/spec/room-server.md#責務, #保存と削除
import {
  createHash,
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual
} from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { join } from 'node:path';
import { isIcon } from '../src/lib/profile';
import {
  type ApplyResult,
  applyEvent,
  createRoomState,
  normalizeName
} from '../src/lib/room/engine';
import type { SeatIcons } from '../src/lib/room/protocol';
import {
  type RoomConfig,
  type RoomEvent,
  type RoomState,
  roomCodeAlphabet,
  roomCodeLength
} from '../src/lib/room/types';

const roomTtlMs = 48 * 60 * 60 * 1000;
const recordVersion = 1;
const processedLimit = 100;
/** 覚えておく、表示専用の端末の鍵の数。超えたら古いものから忘れる。 */
const displayTokenLimit = 16;

export interface RoomRecord {
  version: number;
  code: string;
  passSalt: string;
  passHash: string;
  /** 席ごとの、端末の鍵の確認用の値。鍵そのものは保存しない。 */
  tokenHashes: (string | null)[];
  /** 表示専用の端末の鍵の確認用の値（古いものから消す）。この項目がない記録は、空として扱う。 */
  displayTokenHashes?: string[];
  /** 引き継ぎで無効になった鍵の確認用の値（古いものから消す）。仕様: docs/spec/game-room.md#参加 */
  replacedTokenHashes?: string[];
  /** 席ごとのアイコン画像。この項目がない記録は、すべてなしとして扱う。仕様: docs/spec/profile.md#サーバー */
  icons?: SeatIcons;
  state: RoomState;
  lastActive: number;
  /** 最近処理した操作の ID（重複して届いても 1 回だけ反映するため） */
  processed: string[];
}

const hashPass = (pass: string, salt: string): string =>
  scryptSync(pass, salt, 32, { N: 4096 }).toString('hex');

const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const safeEqual = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const randomCode = (): string =>
  Array.from(
    { length: roomCodeLength },
    () => roomCodeAlphabet[randomInt(roomCodeAlphabet.length)]
  ).join('');

export type JoinResult =
  | { ok: true; record: RoomRecord; seat: number; token: string }
  | { ok: false; error: 'seat-taken' | 'invalid-name' | 'bad-request' };

export class RoomStore {
  private readonly rooms = new Map<string, RoomRecord>();

  constructor(
    private readonly dir: string,
    private readonly now: () => number = Date.now
  ) {
    mkdirSync(dir, { recursive: true });
    this.load();
  }

  get size(): number {
    return this.rooms.size;
  }

  private file(code: string): string {
    return join(this.dir, `${code}.json`);
  }

  private load(): void {
    for (const f of readdirSync(this.dir)) {
      if (!/^[A-Z0-9]+\.json$/.test(f)) continue;
      try {
        const rec = JSON.parse(
          readFileSync(join(this.dir, f), 'utf8')
        ) as RoomRecord;
        if (rec.version === recordVersion) this.rooms.set(rec.code, rec);
      } catch {
        // 壊れたファイルは読み飛ばす。
      }
    }
  }

  private persist(rec: RoomRecord): void {
    const path = this.file(rec.code);
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, JSON.stringify(rec));
    renameSync(tmp, path);
  }

  get(code: unknown): RoomRecord | undefined {
    return typeof code === 'string' ? this.rooms.get(code) : undefined;
  }

  verifyPass(rec: RoomRecord | undefined, pass: unknown): boolean {
    if (typeof rec === 'undefined' || typeof pass !== 'string') return false;
    return safeEqual(hashPass(pass, rec.passSalt), rec.passHash);
  }

  /** 端末の鍵が、どの席のものか。一致しなければ -1。 */
  seatOfToken(rec: RoomRecord, token: unknown): number {
    if (typeof token !== 'string' || token.length === 0) return -1;
    const h = hashToken(token);
    return rec.tokenHashes.findIndex(x => x !== null && safeEqual(x, h));
  }

  /** 引き継ぎで無効になった鍵か。 */
  isReplacedToken(rec: RoomRecord, token: unknown): boolean {
    if (typeof token !== 'string' || token.length === 0) return false;
    const h = hashToken(token);
    return (rec.replacedTokenHashes ?? []).some(x => safeEqual(x, h));
  }

  /** 開始前に席を出た人の席を空ける。開始後は何もしない。空けたら true。 */
  // 仕様: docs/spec/game-room.md#参加
  release(rec: RoomRecord, seat: number): boolean {
    const { state } = rec;
    if (state.game.phase !== 'waiting' || !state.members[seat]) return false;
    const members = state.members.map((m, i) => (i === seat ? null : m));
    // 作成者が出たら、残っている人に移す。
    const next = members.findIndex(m => m !== null);
    const creator = state.creator === seat && next >= 0 ? next : state.creator;
    rec.state = { ...state, members, creator };
    rec.tokenHashes = rec.tokenHashes.map((h, i) => (i === seat ? null : h));
    rec.icons = this.iconsOf(rec).map((x, i) => (i === seat ? null : x));
    rec.lastActive = this.now();
    this.persist(rec);
    return true;
  }

  /** 席ごとのアイコン画像。 */
  iconsOf(rec: RoomRecord): SeatIcons {
    return Array.from(
      { length: rec.state.config.rule.players },
      (_, i) => rec.icons?.[i] ?? null
    );
  }

  /** 表示専用の端末の鍵か。 */
  // 仕様: docs/spec/room-display.md#参加
  isDisplayToken(rec: RoomRecord, token: unknown): boolean {
    if (typeof token !== 'string' || token.length === 0) return false;
    const h = hashToken(token);
    return (rec.displayTokenHashes ?? []).some(x => safeEqual(x, h));
  }

  /** 表示専用の端末の鍵を発行する。合言葉の確認は済んでいること。席・点数・記録は変えない。 */
  addDisplay(rec: RoomRecord): string {
    const token = randomBytes(24).toString('base64url');
    rec.displayTokenHashes = [
      ...(rec.displayTokenHashes ?? []),
      hashToken(token)
    ].slice(-displayTokenLimit);
    rec.lastActive = this.now();
    this.persist(rec);
    return token;
  }

  create(
    config: RoomConfig,
    pass: string,
    name: string,
    seat: number,
    iconRaw?: unknown
  ): { record: RoomRecord; token: string } {
    let code = randomCode();
    while (this.rooms.has(code)) code = randomCode();
    const token = randomBytes(24).toString('base64url');
    const salt = randomBytes(16).toString('hex');
    const tokenHashes = Array<string | null>(config.rule.players).fill(null);
    tokenHashes[seat] = hashToken(token);
    // 条件に合わない画像は、捨てる。仕様: docs/spec/profile.md#サーバー
    const icons = Array<string | null>(config.rule.players).fill(null);
    icons[seat] = isIcon(iconRaw) ? iconRaw : null;
    const record: RoomRecord = {
      version: recordVersion,
      code,
      passSalt: salt,
      passHash: hashPass(pass, salt),
      tokenHashes,
      icons,
      state: createRoomState(config, name, seat),
      lastActive: this.now(),
      processed: []
    };
    this.rooms.set(code, record);
    this.persist(record);
    return { record, token };
  }

  /** 席に着く（空席に座る、または名前のついた席を引き継ぐ）。合言葉の確認は済んでいること。 */
  join(
    rec: RoomRecord,
    nameRaw: unknown,
    seat: unknown,
    takeover: boolean,
    iconRaw?: unknown
  ): JoinResult {
    const players = rec.state.config.rule.players;
    if (
      !Number.isInteger(seat) ||
      (seat as number) < 0 ||
      (seat as number) >= players
    )
      return { ok: false, error: 'bad-request' };
    const s = seat as number;
    const current = rec.state.members[s] ?? null;
    let members = rec.state.members;
    let creator = rec.state.creator;
    if (current !== null && !takeover)
      return { ok: false, error: 'seat-taken' };
    // 引き継ぐときに名前がなければ、席の名前とアイコンのままにする。
    const name = normalizeName(nameRaw);
    if (current === null && name === null)
      return { ok: false, error: 'invalid-name' };
    if (name !== null) {
      // 同じ名前のままアイコンが届かないときは、アイコンを残す。
      const keepIcon = current?.name === name && !isIcon(iconRaw);
      rec.icons = this.iconsOf(rec).map((x, i) =>
        i !== s || keepIcon ? x : isIcon(iconRaw) ? iconRaw : null
      );
      // 全員が出たあとに最初に座った人を、作成者にする。
      if (members.every(m => m === null)) creator = s;
      members = members.map((m, i) => (i === s ? { name } : m));
    }
    // 引き継がれた端末には、そのことを伝える。
    const old = rec.tokenHashes[s];
    if (old)
      rec.replacedTokenHashes = [...(rec.replacedTokenHashes ?? []), old].slice(
        -displayTokenLimit
      );
    const token = randomBytes(24).toString('base64url');
    rec.tokenHashes = rec.tokenHashes.map((h, i) =>
      i === s ? hashToken(token) : h
    );
    rec.state = { ...rec.state, members, creator };
    rec.lastActive = this.now();
    this.persist(rec);
    return { ok: true, record: rec, seat: s, token };
  }

  /** 操作を適用する。同じ ID の操作が既に処理済みなら 'duplicate'。 */
  apply(
    rec: RoomRecord,
    seat: number,
    id: string,
    event: RoomEvent
  ): ApplyResult | 'duplicate' {
    if (rec.processed.includes(id)) return 'duplicate';
    const result = applyEvent(rec.state, event, seat, this.now());
    if (!result.ok) return result;
    rec.state = result.state;
    rec.lastActive = this.now();
    rec.processed = [...rec.processed, id].slice(-processedLimit);
    this.persist(rec);
    return result;
  }

  touch(rec: RoomRecord): void {
    rec.lastActive = this.now();
    this.persist(rec);
  }

  /** 最後の操作から 48 時間を過ぎたルームを削除する。削除したルームのコードを返す。 */
  sweep(): string[] {
    const removed: string[] = [];
    for (const [code, rec] of this.rooms) {
      if (this.now() - rec.lastActive > roomTtlMs) {
        this.rooms.delete(code);
        if (existsSync(this.file(code))) rmSync(this.file(code));
        removed.push(code);
      }
    }
    return removed;
  }
}
