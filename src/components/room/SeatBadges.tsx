// 席のしるし（風・親・立直・割れ目・焼き鳥）。対局画面と、表示専用の画面で使う。
// 仕様: docs/spec/game-room.md#対局画面, docs/spec/room-options.md, docs/spec/room-display.md#表示画面
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { dealerSeat, warimeSeat, winCounts } from '../../lib/room/engine';
import type { RoomState } from '../../lib/room/types';
import { seatWindOf } from '../../lib/room/view';

export const SeatBadges: FC<{
  room: RoomState;
  seat: number;
  /** 文字の大きさのクラス（標準は text-sm）。表示専用の画面は、周りの大きさに合わせる。 */
  textClass?: string;
}> = ({ room, seat, textClass = 'text-sm' }) => {
  const { t } = useTranslation();
  const { game } = room;
  const players = room.config.rule.players;
  const dealer = dealerSeat(room);
  const wind = seatWindOf(seat, dealer, players);
  // 一度も和了していない人。仕様: docs/spec/room-options.md#焼き鳥
  const yakitori =
    ((room.config.yakitoriPoints ?? 0) > 0 ||
      (room.config.yakitoriPt ?? 0) > 0) &&
    (winCounts(room)[seat] ?? 0) === 0;
  const base = `whitespace-nowrap rounded px-1 ${textClass}`;
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      <span className={`${base} bg-neutral-200 dark:bg-neutral-700`}>
        {t(`table-settings.${wind}`)}
      </span>
      {seat === dealer && (
        <span className={`${base} bg-red-600 text-white`}>
          {t('room.dealer')}
        </span>
      )}
      {game.riichi[seat] === true && (
        <span className={`${base} bg-amber-500 text-white`}>
          {t('room.riichi')}
        </span>
      )}
      {warimeSeat(room) === seat && (
        <span
          data-badge="warime"
          className={`${base} bg-purple-600 text-white`}
        >
          {t('room.warime')}
        </span>
      )}
      {yakitori && (
        <span
          data-badge="yakitori"
          className={`${base} bg-orange-600 text-white`}
        >
          {t('room.yakitori')}
        </span>
      )}
    </div>
  );
};
