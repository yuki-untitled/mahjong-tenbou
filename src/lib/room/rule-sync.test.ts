// 仕様: docs/spec/game-room.md#ルールの共有
import { describe, expect, test } from 'vitest';
import { type RuleSyncInput, type RuleSyncState, syncRule } from './rule-sync';

const input = (v: Partial<RuleSyncInput> = {}): RuleSyncInput => ({
  code: 'ABC',
  room: 'r1',
  local: 'r1',
  host: true,
  online: true,
  samePlayers: true,
  ...v
});
const joined: RuleSyncState = { code: 'ABC', room: 'r1', local: 'r1' };

describe('ルールの共有', () => {
  test('入ったときは、ルームに合わせ、端末のルールは送らない', () => {
    expect(syncRule(null, input({ local: 'mine' })).action).toBe('apply');
  });
  test('作成者が変えたら送る。参加者の変更は送らない', () => {
    expect(syncRule(joined, input({ local: 'r2' })).action).toBe('send');
    expect(
      syncRule(joined, input({ local: 'r2', host: false })).action
    ).toBeNull();
  });
  test('ルームのルールが変わったら、参加者に入れる', () => {
    expect(syncRule(joined, input({ room: 'r2', host: false })).action).toBe(
      'apply'
    );
  });
  test('人数の違うルールは送らない', () => {
    expect(
      syncRule(joined, input({ local: 'r2', samePlayers: false })).action
    ).toBeNull();
  });
  test('つながっていない間の変更は、つながってから送る', () => {
    const off = syncRule(joined, input({ local: 'r2', online: false }));
    expect(off.action).toBeNull();
    expect(syncRule(off.next, input({ local: 'r2' })).action).toBe('send');
  });
});
