import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoom } from '../../contexts/room';
import type { RoomEvent } from '../../lib/room/types';
import {
  type ScoreView,
  defaultScoreView,
  isScoreView,
  nextScoreView
} from '../../lib/room/view';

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

const scoreViewKey = 'room-score-view';

/** 対局画面の数字の種類。端末に保存し、開き直しても保つ。仕様: docs/spec/room-score-view.md#切り替え */
export const useScoreView = (): [ScoreView, () => void] => {
  const [view, setView] = useState<ScoreView>(() => {
    try {
      const v = localStorage.getItem(scoreViewKey);
      return isScoreView(v) ? v : defaultScoreView;
    } catch {
      return defaultScoreView;
    }
  });
  const next = useCallback(() => {
    const n = nextScoreView(view);
    setView(n);
    try {
      localStorage.setItem(scoreViewKey, n);
    } catch {
      // 保存できなくても、この画面の間は使える。
    }
  }, [view]);
  return [view, next];
};
