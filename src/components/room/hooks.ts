import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoom } from '../../contexts/room';
import type { RoomEvent } from '../../lib/room/types';

/** 操作をサーバーへ送る。失敗したときは、理由を文章にして返す。 */
export const useRoomSend = () => {
  const { client } = useRoom();
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = useCallback(
    async (event: RoomEvent): Promise<boolean> => {
      setPending(true);
      setError(null);
      const r = await client.send(event);
      setPending(false);
      if (!r.ok) {
        setError(t(`room.errors.${r.error}`));
        return false;
      }
      return true;
    },
    [client, t]
  );
  return { send, pending, error, clearError: () => setError(null) };
};

/** 席の名前。未着席のときは「席 n」。 */
export const useSeatName = (
  members: ({ name: string } | null)[]
): ((seat: number) => string) => {
  const { t } = useTranslation();
  return (seat: number) =>
    members[seat]?.name ?? t('room.seat-number', { count: seat + 1 });
};
