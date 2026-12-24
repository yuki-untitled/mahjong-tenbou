// 対局中の値を、点数計算の画面に入れる。
// 仕様: docs/spec/game-room.md#点数計算との連動
import { useEffect, useRef } from 'react';
import type { ClientState, RoomClient } from '../lib/room/client';
import { type RuleSyncState, syncRule } from '../lib/room/rule-sync';
import { roomTable } from '../lib/room/view';
import { type Rule, sanitizeRule } from '../lib/rule';
import { useStore } from './store';

const sendDelayMs = 800;

/** 項目の順をそろえて、ルールを比べられる文字列にする。 */
const ruleKey = (rule: Rule): string => JSON.stringify(sanitizeRule(rule));

export const useRoomSync = (
  client: RoomClient,
  { session, room, status }: ClientState
): void => {
  const [{ handOptions, currentRule }, dispatch] = useStore();
  const options = useRef(handOptions);
  options.current = handOptions;

  const me = session?.seat ?? -1;
  const active = me >= 0 && room !== null && room.game.phase === 'playing';
  const code = active ? (session?.code ?? null) : null;
  // ルールの共有（開始前の待機中も）。作成者の変更は、全員に反映する。
  const joined =
    me >= 0 && room !== null && room.game.phase !== 'ended'
      ? (session?.code ?? null)
      : null;
  const roomRule = room?.config.rule;
  const roomKey = roomRule === undefined ? '' : ruleKey(roomRule);
  const localKey = ruleKey(currentRule);
  const host = me >= 0 && me === room?.creator;
  const online = status === 'online';
  const samePlayers = roomRule?.players === currentRule.players;
  const synced = useRef<RuleSyncState | null>(null);
  useEffect(() => {
    const { next, action } = syncRule(synced.current, {
      code: joined,
      room: roomKey,
      local: localKey,
      host,
      online,
      samePlayers
    });
    if (action !== 'send') {
      synced.current = next;
      if (action === 'apply')
        dispatch({
          type: 'set-current-rule',
          payload: JSON.parse(roomKey) as Rule
        });
      return;
    }
    // 続けて変えている間は、送らずに待つ。
    const timer = setTimeout(() => {
      synced.current = next;
      void client.send({ type: 'rule', rule: JSON.parse(localKey) as Rule });
    }, sendDelayMs);
    return () => clearTimeout(timer);
  }, [joined, roomKey, localKey, host, online, samePlayers, client, dispatch]);

  const table = active ? roomTable(room, me) : null;
  const round = table?.round;
  const seat = table?.seat;
  const honba = table?.continue;
  const deposit = table?.deposit;
  useEffect(() => {
    if (
      code === null ||
      round === undefined ||
      seat === undefined ||
      honba === undefined ||
      deposit === undefined
    )
      return;
    dispatch({
      type: 'set-table',
      payload: { round, seat, continue: honba, deposit }
    });
  }, [code, round, seat, honba, deposit, dispatch]);

  const riichi = active && room.game.riichi[me] === true;
  const hand = active ? `${room.game.roundIndex}/${room.game.honba}` : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: 局が変わったときも入れ直す
  useEffect(() => {
    if (code === null) return;
    const current = options.current;
    dispatch({
      type: 'set-hand-options',
      payload: riichi
        ? {
            ...current,
            riichi: current.riichi === 'none' ? 'riichi' : current.riichi
          }
        : { ...current, riichi: 'none', ippatsu: false }
    });
  }, [code, hand, riichi, dispatch]);
};
