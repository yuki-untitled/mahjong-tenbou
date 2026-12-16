// 席の丸いアイコン。
// 仕様: docs/spec/profile.md#対局ルームでの使い方
import type { FC } from 'react';
import { useRoom } from '../../contexts/room';
import type { RoomState } from '../../lib/room/types';
import { Avatar } from '../ui/Avatar';

/** 空席は、点線の丸にして、名前の位置をそろえる。 */
export const EmptyAvatar: FC<{ size: string }> = ({ size }) => (
  <span
    aria-hidden
    className="shrink-0 rounded-full border border-neutral-400 border-dashed"
    style={{ width: size, height: size }}
  />
);

export const SeatAvatar: FC<{
  room: RoomState;
  seat: number;
  size: string;
}> = ({ room, seat, size }) => {
  const { state } = useRoom();
  const name = room.members[seat]?.name;
  return name === undefined ? (
    <EmptyAvatar size={size} />
  ) : (
    <Avatar name={name} icon={state.icons[seat] ?? null} size={size} />
  );
};
