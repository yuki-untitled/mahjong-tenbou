// 全席が埋まるまでの待機画面。
// 仕様: docs/spec/game-room.md#参加
import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoom } from '../../contexts/room';
import { isFull } from '../../lib/room/view';
import { windsOf } from '../../lib/table';
import { Button } from '../ui/Button';
import { InviteShare } from './InviteShare';
import { Confirm } from './Modal';
import { SeatAvatar } from './SeatAvatar';
import { useRoomSend } from './hooks';

export const WaitingRoom: FC = () => {
  const { t } = useTranslation();
  const { client, state } = useRoom();
  const { send, pending, error } = useRoomSend();
  const [leaving, setLeaving] = useState(false);
  const { room, session } = state;
  if (room === null || session === null) return null;
  const isCreator = session.seat === room.creator;
  const full = isFull(room);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]">
      <div>
        <div className="text-sm opacity-70">{t('room.room-code')}</div>
        <div className="font-mono text-3xl font-bold tracking-widest">
          {session.code}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        {room.members.map((m, i) => (
          <div
            key={i}
            className="flex items-center justify-between rounded-md border border-neutral-300 bg-white p-2 dark:border-neutral-700 dark:bg-black"
          >
            <div className="flex min-w-0 items-center gap-2">
              <SeatAvatar room={room} seat={i} size="2.25rem" />
              <div>
                {t(
                  `table-settings.${windsOf(room.config.rule.players)[i] ?? 'east'}`
                )}
                {' · '}
                {m?.name ?? (
                  <span className="opacity-60">{t('room.empty-seat')}</span>
                )}
              </div>
            </div>
            <div className="text-sm opacity-70">
              {i === session.seat && t('room.you')}
              {i === room.creator && ` ${t('room.creator')}`}
            </div>
          </div>
        ))}
      </div>
      <InviteShare code={session.code} />
      {error !== null && (
        <div className="text-red-600 dark:text-red-400">{error}</div>
      )}
      {isCreator ? (
        <Button
          disabled={!full || pending}
          onClick={() => send({ type: 'start' })}
        >
          {full ? t('room.start-game') : t('room.waiting-for-seats')}
        </Button>
      ) : (
        <div className="opacity-70">{t('room.waiting-for-start')}</div>
      )}
      <Button onClick={() => setLeaving(true)}>{t('room.leave')}</Button>
      {leaving && (
        <Confirm
          title={t('room.leave')}
          message={t('room.leave-waiting-message')}
          confirmLabel={t('room.leave')}
          danger
          onConfirm={() => client.leave()}
          onClose={() => setLeaving(false)}
        />
      )}
    </div>
  );
};
