// 接続元（IP アドレス）ごとの制限。
// 仕様: docs/spec/room-server.md#認証と制限

/** 合言葉の失敗が続いた接続元の参加を、一定時間拒否する。 */
export class FailureLimiter {
  private readonly records = new Map<
    string,
    { count: number; lockedUntil: number }
  >();

  constructor(
    private readonly now: () => number,
    private readonly maxFailures = 5,
    private readonly lockMs = 10 * 60 * 1000
  ) {}

  isLocked(ip: string): boolean {
    const r = this.records.get(ip);
    if (typeof r === 'undefined') return false;
    if (r.lockedUntil > this.now()) return true;
    if (r.lockedUntil !== 0) this.records.delete(ip);
    return false;
  }

  fail(ip: string): void {
    const r = this.records.get(ip) ?? { count: 0, lockedUntil: 0 };
    r.count += 1;
    if (r.count >= this.maxFailures) {
      r.lockedUntil = this.now() + this.lockMs;
      r.count = 0;
    }
    this.records.set(ip, r);
  }

  succeed(ip: string): void {
    const r = this.records.get(ip);
    if (typeof r !== 'undefined' && r.lockedUntil === 0)
      this.records.delete(ip);
  }

  /** 期限切れの記録を捨てる。 */
  sweep(): void {
    for (const [ip, r] of this.records) {
      if (r.lockedUntil !== 0 && r.lockedUntil <= this.now())
        this.records.delete(ip);
    }
  }
}

/** 一定時間あたりに許す回数を数える（ルームの作成、メッセージの送信など）。 */
export class CountLimiter {
  private readonly times = new Map<string, number[]>();

  constructor(
    private readonly now: () => number,
    private readonly max: number,
    private readonly windowMs: number
  ) {}

  /** 回数を数えて、上限以内なら true。 */
  take(key: string): boolean {
    const t = this.now();
    const list = (this.times.get(key) ?? []).filter(x => x > t - this.windowMs);
    if (list.length >= this.max) {
      this.times.set(key, list);
      return false;
    }
    list.push(t);
    this.times.set(key, list);
    return true;
  }

  sweep(): void {
    const t = this.now();
    for (const [key, list] of this.times) {
      if (list.every(x => x <= t - this.windowMs)) this.times.delete(key);
    }
  }
}
