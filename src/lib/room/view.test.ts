// 仕様: docs/spec/game-room.md#画面
import { describe, expect, test } from 'vitest';
import {
  diffFrom,
  displaySeats,
  extractInvite,
  formatDiff,
  formatPoints,
  inviteLink,
  isScoreView,
  isValidCode,
  isValidPass,
  nextScoreView,
  normalizeCode,
  parseInviteHash,
  randomPass,
  roomTable,
  roundOf,
  scoreViewValue,
  seatWindOf
} from './view';

describe('表示', () => {
  test('点差は符号つき', () => {
    expect(formatDiff(12000)).toBe('+12000');
    expect(formatDiff(-8000)).toBe('−8000');
    expect(formatDiff(0)).toBe('0');
  });

  test('他家の点数 − 自分の点数', () => {
    const scores = [25000, 37000, 17000, 25000];
    expect(diffFrom(scores, 0, 1)).toBe(12000);
    expect(diffFrom(scores, 0, 2)).toBe(-8000);
    expect(diffFrom(scores, 1, 1)).toBe(0);
  });

  test('ポイントは小数第 1 位まで', () => {
    expect(formatPoints(50)).toBe('+50.0');
    expect(formatPoints(-20)).toBe('−20.0');
    expect(formatPoints(1.3)).toBe('+1.3');
    expect(formatPoints(0)).toBe('0.0');
  });

  test('席の風は、親が東', () => {
    expect(seatWindOf(0, 0, 4)).toBe('east');
    expect(seatWindOf(1, 1, 4)).toBe('east');
    expect(seatWindOf(0, 1, 4)).toBe('north');
    expect(seatWindOf(0, 1, 3)).toBe('west');
    expect(seatWindOf(2, 0, 3)).toBe('west');
  });

  test('局の表示', () => {
    expect(roundOf(0, 4)).toEqual({ wind: 'east', number: 1 });
    expect(roundOf(5, 4)).toEqual({ wind: 'south', number: 2 });
    expect(roundOf(3, 3)).toEqual({ wind: 'south', number: 1 });
  });
});

describe('参加リンク', () => {
  test('合言葉は、# 以降に入る', () => {
    const link = inviteLink('https://example.com/', 'ABC234', '1234');
    expect(link).toBe('https://example.com/#/room/ABC234?pass=1234');
    const url = new URL(link);
    expect(url.search).toBe('');
    expect(url.hash).toBe('#/room/ABC234?pass=1234');
  });

  test('# 以降から、コードと合言葉を取り出す', () => {
    expect(parseInviteHash('#/room/ABC234?pass=1234')).toEqual({
      code: 'ABC234',
      pass: '1234'
    });
    expect(parseInviteHash('#/room/ABC234')).toEqual({
      code: 'ABC234',
      pass: ''
    });
  });

  test('形式が違うものは無視する', () => {
    for (const h of [
      '',
      '#/room/abc234?pass=1234',
      '#/room/ABC10O?pass=1234',
      '#/room/ABC234?pass=12',
      '#/room/ABC234?pass=12345',
      '#/other',
      '#/room/ABC234?pass=1234&x=1'
    ]) {
      expect(parseInviteHash(h)).toBeNull();
    }
  });

  test('ルームコードと合言葉の形式', () => {
    expect(isValidCode('ABC234')).toBe(true);
    expect(isValidCode('ABC10O')).toBe(false);
    expect(isValidCode('ABC23')).toBe(false);
    expect(isValidPass('0123')).toBe(true);
    expect(isValidPass('123')).toBe(false);
    expect(isValidPass('12a4')).toBe(false);
    expect(normalizeCode(' abc 234 ')).toBe('ABC234');
  });

  test('ランダムな合言葉は数字 4 桁', () => {
    for (let i = 0; i < 20; i++) expect(isValidPass(randomPass())).toBe(true);
  });
});

describe('表示専用の端末の配置', () => {
  // 仕様: docs/spec/room-display.md#受入基準
  const sides = (players: number, base: number) =>
    Object.fromEntries(displaySeats(players, base).map(d => [d.side, d.seat]));

  test('4 人: 基準の席が下、下家が右、対面が上、上家が左', () => {
    expect(sides(4, 0)).toEqual({ bottom: 0, right: 1, top: 2, left: 3 });
    expect(sides(4, 1)).toEqual({ bottom: 1, right: 2, top: 3, left: 0 });
  });

  test('3 人: 上の辺は使わない（下・右・左）', () => {
    expect(sides(3, 0)).toEqual({ bottom: 0, right: 1, left: 2 });
    expect(sides(3, 2)).toEqual({ bottom: 2, right: 0, left: 1 });
  });

  test('文字の向き: 下は 0 度、右は −90 度、上は 180 度、左は 90 度', () => {
    const r = Object.fromEntries(
      displaySeats(4, 0).map(d => [d.side, d.rotation])
    );
    expect(r).toEqual({ bottom: 0, right: -90, top: 180, left: 90 });
  });
});

describe('点数の見せ方', () => {
  // 仕様: docs/spec/room-score-view.md#受入基準
  // 自分(0) 28000、A(1) 33000、B(2) 25000、C(3) 14000。開始点 25000。
  const scores = [28000, 33000, 25000, 14000];
  const values = (view: Parameters<typeof scoreViewValue>[0]) =>
    scores.map((_, seat) => scoreViewValue(view, scores, 25000, 0, seat).value);

  test('実際の点数', () => {
    expect(values('actual')).toEqual([28000, 33000, 25000, 14000]);
    expect(scoreViewValue('actual', scores, 25000, 0, 1).signed).toBe(false);
  });

  test('開始点からの増減', () => {
    expect(values('from-start')).toEqual([3000, 8000, 0, -11000]);
  });

  test('自分との差（自分の欄は実際の点数）', () => {
    expect(values('from-me')).toEqual([28000, 5000, -3000, -14000]);
    expect(scoreViewValue('from-me', scores, 25000, 0, 0).signed).toBe(false);
    expect(scoreViewValue('from-me', scores, 25000, 0, 1).signed).toBe(true);
  });

  test('トップとの差。トップが複数なら、全員 0', () => {
    expect(values('from-top')).toEqual([-5000, 0, -8000, -19000]);
    const tie = [28000, 33000, 33000, 14000];
    expect(
      tie.map((_, s) => scoreViewValue('from-top', tie, 25000, 0, s).value)
    ).toEqual([-5000, 0, 0, -19000]);
  });

  test('3 人でも同じ計算（開始点 35000）', () => {
    const s3 = [40000, 35000, 30000];
    expect(
      s3.map((_, s) => scoreViewValue('from-start', s3, 35000, 1, s).value)
    ).toEqual([5000, 0, -5000]);
  });

  test('切り替えの順番', () => {
    expect(nextScoreView('actual')).toBe('from-start');
    expect(nextScoreView('from-start')).toBe('from-me');
    expect(nextScoreView('from-me')).toBe('from-top');
    expect(nextScoreView('from-top')).toBe('actual');
    expect(isScoreView('from-me')).toBe(true);
    expect(isScoreView('x')).toBe(false);
  });
});

// 仕様: docs/spec/pwa-invite-link.md#招待文の貼り付けで入力する
describe('招待文からの取り出し', () => {
  const link = 'https://example.com/#/room/ABC234?pass=1234';
  test('リンクだけ・招待文全体から、コードと合言葉を取り出す', () => {
    const expected = { code: 'ABC234', pass: '1234' };
    expect(extractInvite(link)).toEqual(expected);
    for (const text of [
      `麻雀の対局ルームに参加してください。\n参加リンク: ${link}\nルームコード: ABC234\n合言葉: 1234`,
      `Please join my mahjong room.\nLink: ${link}\nRoom code: ABC234\nPassphrase: 1234`,
      `마작 대국방에 참가해 주세요.\n링크: ${link}\n방 코드: ABC234`,
      `请加入我的麻将房间。\n链接：${link}\n房间代码：ABC234`
    ])
      expect(extractInvite(text)).toEqual(expected);
  });

  test('合言葉のないリンクは、合言葉が空', () => {
    expect(extractInvite('https://example.com/#/room/ABC234')).toEqual({
      code: 'ABC234',
      pass: ''
    });
  });

  test('リンクを含まない文は null', () => {
    for (const t of [
      'ab c d',
      'ABC234',
      'ルームコード: ABC234 合言葉: 1234',
      ''
    ])
      expect(extractInvite(t)).toBeNull();
  });

  test('コードが長すぎる・合言葉が 5 桁のときは、取り出さない部分がある', () => {
    expect(extractInvite('https://x/#/room/ABC2345?pass=1234')).toBeNull();
    expect(extractInvite('https://x/#/room/ABC234?pass=12345')?.pass).toBe('');
  });
});

// 仕様: docs/spec/game-room.md#点数計算との連動
describe('点数計算に入れる場の設定', () => {
  test('南 2 局 1 本場・供託 2、自分が起家', () => {
    const room = {
      config: { rule: { players: 4 } },
      game: { roundIndex: 5, honba: 1, deposit: 2 }
    } as unknown as Parameters<typeof roomTable>[0];
    expect(roomTable(room, 0)).toEqual({
      round: 'south',
      seat: 'north',
      continue: 1,
      deposit: 2
    });
  });
});
