// 仕様: docs/spec/game-room.md#画面
import { describe, expect, test } from 'vitest';
import {
  diffFrom,
  displaySeats,
  formatDiff,
  formatPoints,
  inviteLink,
  isValidCode,
  isValidPass,
  normalizeCode,
  parseInviteHash,
  randomPass,
  roundOf,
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
