// 対局画面。自分の点数を大きく、他家は自分との点差で表示する。
// 仕様: docs/spec/game-room.md#対局画面, #順位とポイント
import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoom } from '../../contexts/room';
import { dealerSeat, standings } from '../../lib/room/engine';
import type { RoomState } from '../../lib/room/types';
import {
  diffFrom,
  formatDiff,
  formatPoints,
  roundOf,
  seatWindOf
} from '../../lib/room/view';
import { Button } from '../ui/Button';
import { HoraDialog, LogDialog, RiichiDialog, RyukyokuDialog } from './Dialogs';
import { InviteShare } from './InviteShare';
import { Confirm } from './Modal';
import { useRoomSend, useSeatName } from './hooks';

const PlayerCard: FC<{
  room: RoomState;
  seat: number;
  me: number;
  revealed: boolean;
  onToggle: () => void;
}> = ({ room, seat, me, revealed, onToggle }) => {
  const { t } = useTranslation();
  const name = useSeatName(room.members);
  const { game } = room;
  const players = room.config.rule.players;
  const dealer = dealerSeat(room);
  const wind = seatWindOf(seat, dealer, players);
  const isMe = seat === me;
  const score = game.scores[seat] ?? 0;
  const diff = diffFrom(game.scores, me, seat);
  const badges = (
    <div className="flex items-center gap-1">
      <span className="rounded bg-neutral-200 px-1 text-sm dark:bg-neutral-700">
        {t(`table-settings.${wind}`)}
      </span>
      {seat === dealer && (
        <span className="rounded bg-red-600 px-1 text-sm text-white">
          {t('room.dealer')}
        </span>
      )}
      {game.riichi[seat] === true && (
        <span className="rounded bg-amber-500 px-1 text-sm text-white">
          {t('room.riichi')}
        </span>
      )}
    </div>
  );
  if (isMe) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-md border-2 border-blue-600 bg-white p-4 shadow dark:bg-black">
        <div className="flex items-center gap-2">
          <div className="font-bold">{name(seat)}</div>
          {badges}
        </div>
        <div className="font-mono text-6xl font-bold tabular-nums">{score}</div>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex flex-col items-center gap-1 rounded-md border border-neutral-300 bg-white p-3 shadow transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-black dark:hover:bg-neutral-800"
    >
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="font-bold">{name(seat)}</div>
        {badges}
      </div>
      <div
        className={`font-mono text-3xl font-bold tabular-nums ${
          revealed
            ? ''
            : diff > 0
              ? 'text-blue-600 dark:text-blue-400'
              : diff < 0
                ? 'text-red-600 dark:text-red-400'
                : ''
        }`}
      >
        {revealed ? score : formatDiff(diff)}
      </div>
      <div className="text-xs opacity-60">
        {revealed ? t('room.score') : t('room.difference')}
      </div>
    </button>
  );
};

const Standings: FC<{ room: RoomState; me: number }> = ({ room, me }) => {
  const { t } = useTranslation();
  const name = useSeatName(room.members);
  const rows = [...standings(room)].sort((a, b) => a.rank - b.rank);
  return (
    <div className="flex flex-col gap-2 rounded-md border border-neutral-300 bg-white p-3 dark:border-neutral-700 dark:bg-black">
      <div className="text-lg font-bold">{t('room.final-result')}</div>
      <table className="w-full">
        <thead>
          <tr className="text-left text-sm opacity-70">
            <th>{t('room.rank')}</th>
            <th>{t('room.player')}</th>
            <th className="text-right">{t('room.score')}</th>
            <th className="text-right">{t('room.points')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr
              key={r.seat}
              className={
                r.seat === me
                  ? 'font-bold text-blue-600 dark:text-blue-400'
                  : ''
              }
            >
              <td>{r.rank}</td>
              <td>{name(r.seat)}</td>
              <td className="text-right font-mono tabular-nums">{r.score}</td>
              <td className="text-right font-mono tabular-nums">
                {formatPoints(r.points)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {room.game.deposit > 0 && (
        <div className="text-sm opacity-70">
          {t('room.deposit-to-first', { count: room.game.deposit })}
        </div>
      )}
    </div>
  );
};

type DialogName =
  | 'hora'
  | 'ryukyoku'
  | 'riichi'
  | 'log'
  | 'undo'
  | 'end'
  | 'leave';

export const GameView: FC = () => {
  const { t } = useTranslation();
  const { client, state, draft, setDraft } = useRoom();
  const { room, session, status } = state;
  const [revealed, setRevealed] = useState<number[]>([]);
  const [dialog, setDialog] = useState<DialogName | null>(
    draft !== null ? 'hora' : null
  );
  const { send, pending, error, clearError } = useRoomSend();
  if (room === null || session === null) return null;
  const me = session.seat;
  const { game } = room;
  const players = room.config.rule.players;
  const ended = game.phase === 'ended';
  const online = status === 'online';
  const round = roundOf(game.roundIndex, players);
  const others = Array.from(
    { length: players - 1 },
    (_, i) => (me + 1 + i) % players
  );
  const close = () => {
    setDialog(null);
    clearError();
  };
  const sharedProps = { room, me, onClose: close };

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-3 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]">
      {!online && (
        <div className="rounded-md bg-red-100 p-2 text-red-900 dark:bg-red-900 dark:text-red-100">
          {t('room.offline')}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xl font-bold">
          {t('room.round-title', {
            wind: t(`table-settings.${round.wind}`),
            count: round.number
          })}
          {' · '}
          {t('room.honba-count', { count: game.honba })}
        </div>
        <div className="flex items-center gap-3">
          <div>{t('room.deposit-count', { count: game.deposit })}</div>
          <div className="font-mono text-sm opacity-70">{session.code}</div>
        </div>
      </div>
      {ended && (
        <div className="rounded-md bg-neutral-200 p-2 font-bold dark:bg-neutral-800">
          {t('room.ended')} (
          {t(`room.end-reason-${game.endReason ?? 'manual'}`)})
        </div>
      )}
      <div
        className={`grid gap-2 ${others.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}
      >
        {others.map(seat => (
          <PlayerCard
            key={seat}
            room={room}
            seat={seat}
            me={me}
            revealed={revealed.includes(seat)}
            onToggle={() =>
              setRevealed(r =>
                r.includes(seat) ? r.filter(x => x !== seat) : [...r, seat]
              )
            }
          />
        ))}
      </div>
      <PlayerCard
        room={room}
        seat={me}
        me={me}
        revealed={false}
        onToggle={() => void 0}
      />
      {ended && <Standings room={room} me={me} />}
      {error !== null && (
        <div className="text-red-600 dark:text-red-400">{error}</div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Button disabled={!online || ended} onClick={() => setDialog('hora')}>
          {t('room.hora')}
        </Button>
        <Button
          disabled={!online || ended}
          onClick={() => setDialog('ryukyoku')}
        >
          {t('room.ryukyoku')}
        </Button>
        <Button disabled={!online || ended} onClick={() => setDialog('riichi')}>
          {t('room.riichi')}
        </Button>
        <Button
          disabled={!online || room.log.length === 0}
          onClick={() => setDialog('undo')}
        >
          {t('room.undo')}
        </Button>
        <Button onClick={() => setDialog('log')}>{t('room.log')}</Button>
        <Button disabled={!online || ended} onClick={() => setDialog('end')}>
          {t('room.end-game')}
        </Button>
      </div>
      <InviteShare code={session.code} />
      <Button onClick={() => setDialog('leave')}>{t('room.leave')}</Button>

      {dialog === 'riichi' && <RiichiDialog {...sharedProps} />}
      {dialog === 'ryukyoku' && <RyukyokuDialog {...sharedProps} />}
      {dialog === 'hora' && (
        <HoraDialog
          {...sharedProps}
          draft={draft}
          onDraftUsed={() => setDraft(null)}
          onClose={() => {
            // 閉じたときは、下書きを破棄する。
            setDraft(null);
            close();
          }}
        />
      )}
      {dialog === 'log' && <LogDialog room={room} onClose={close} />}
      {dialog === 'undo' && (
        <Confirm
          title={t('room.undo')}
          message={t('room.undo-message')}
          confirmLabel={t('room.undo')}
          busy={pending}
          error={error}
          onConfirm={async () => {
            if (await send({ type: 'undo' })) close();
          }}
          onClose={close}
        />
      )}
      {dialog === 'end' && (
        <Confirm
          title={t('room.end-game')}
          message={t('room.end-message')}
          confirmLabel={t('room.end-game')}
          danger
          busy={pending}
          error={error}
          onConfirm={async () => {
            if (await send({ type: 'end' })) close();
          }}
          onClose={close}
        />
      )}
      {dialog === 'leave' && (
        <Confirm
          title={t('room.leave')}
          message={t('room.leave-message')}
          confirmLabel={t('room.leave')}
          danger
          onConfirm={() => client.leave()}
          onClose={close}
        />
      )}
    </div>
  );
};
