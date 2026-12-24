// 対局中の値を、点数計算の画面に入れる。
// 仕様: docs/spec/game-room.md#点数計算との連動
import { useEffect, useRef } from 'react';
import type { ClientState } from '../lib/room/client';
import { roomTable } from '../lib/room/view';
import { useStore } from './store';

export const useRoomSync = ({ session, room }: ClientState): void => {
  const [{ handOptions }, dispatch] = useStore();
  const options = useRef(handOptions);
  options.current = handOptions;

  const me = session?.seat ?? -1;
  const active = me >= 0 && room !== null && room.game.phase === 'playing';
  const code = active ? (session?.code ?? null) : null;
  const rule = useRef(room?.config.rule);
  rule.current = room?.config.rule;

  // ルールは、ルームに入ったときにだけ入れる（開始前の待機中も）。
  const joined =
    me >= 0 && room !== null && room.game.phase !== 'ended'
      ? (session?.code ?? null)
      : null;
  useEffect(() => {
    if (joined === null || rule.current === undefined) return;
    dispatch({ type: 'set-current-rule', payload: rule.current });
  }, [joined, dispatch]);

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
