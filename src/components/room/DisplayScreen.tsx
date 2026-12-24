// 点数表示専用の端末の画面。卓の中央に置き、全員の点数を 4 辺に並べて表示する。操作はできない。
// 仕様: docs/spec/room-display.md
import { type CSSProperties, type FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdFullscreen, MdFullscreenExit, MdLogout } from 'react-icons/md';
import { useRoom } from '../../contexts/room';
import type { RoomState } from '../../lib/room/types';
import { displaySeats, roundOf } from '../../lib/room/view';
import { windsOf } from '../../lib/table';
import { Standings } from './GameView';
import { Confirm } from './Modal';
import { SeatAvatar } from './SeatAvatar';
import { SeatBadges } from './SeatBadges';
import { useSeatName } from './hooks';
import { usePass } from './pass';

const baseSeatKey = 'room-display-base-seat';

/** 画面の下に置く席。端末に覚えておく。 */
const useBaseSeat = (players: number): [number, (seat: number) => void] => {
  const [raw, setRaw] = useState(() => {
    try {
      return Number.parseInt(localStorage.getItem(baseSeatKey) ?? '0', 10);
    } catch {
      return 0;
    }
  });
  const base = Number.isInteger(raw) && raw >= 0 && raw < players ? raw : 0;
  return [
    base,
    seat => {
      setRaw(seat);
      try {
        localStorage.setItem(baseSeatKey, String(seat));
      } catch {
        // 保存できなくても、この画面の間は使える。
      }
    }
  ];
};

interface WakeLockLike {
  release: () => Promise<void>;
}

/** 表示中は、端末の画面を消さない（対応する端末のみ）。戻ってきたときも、取り直す。 */
// 仕様: docs/spec/room-display.md#端末の挙動
const useWakeLock = (): void => {
  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockLike> };
    };
    if (typeof nav.wakeLock === 'undefined') return;
    let lock: WakeLockLike | null = null;
    let disposed = false;
    const acquire = async () => {
      try {
        const l = await nav.wakeLock?.request('screen');
        if (l === undefined) return;
        if (disposed) await l.release();
        else lock = l;
      } catch {
        // 取れなくても、表示は続ける。
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, []);
};

/** 全画面表示。対応していない端末では supported が false。 */
const useFullscreen = () => {
  const supported =
    typeof document !== 'undefined' &&
    document.fullscreenEnabled === true &&
    typeof document.documentElement.requestFullscreen === 'function';
  const [active, setActive] = useState(document.fullscreenElement !== null);
  useEffect(() => {
    const on = () => setActive(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement !== null) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => void 0);
  };
  return { supported, active, toggle };
};

const boxClasses =
  'flex flex-col items-center justify-center rounded-lg border border-neutral-300 bg-white shadow dark:border-neutral-700 dark:bg-black';

/** 1 つの席。置く辺に合わせて回し、その席の人が読める向きにする。 */
const SeatCell: FC<{
  room: RoomState;
  seat: number;
  rotation: number;
  style: CSSProperties;
}> = ({ room, seat, rotation, style }) => {
  const name = useSeatName(room.members);
  const sideways = rotation === 90 || rotation === -90;
  const riichi = room.game.riichi[seat] === true;
  return (
    <div
      data-display-seat={seat}
      className="relative min-h-0 min-w-0"
      style={{ ...style, containerType: 'size' }}
    >
      <div
        className={`${boxClasses} absolute top-1/2 left-1/2 gap-[2cqh] ${
          riichi ? 'ring-4 ring-amber-500' : ''
        }`}
        style={{
          width: sideways ? '100cqh' : '100cqw',
          height: sideways ? '100cqw' : '100cqh',
          transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
          containerType: 'size'
        }}
      >
        <div
          className="flex max-w-full items-center justify-center gap-[2cqw] px-2 font-bold"
          style={{ fontSize: 'min(10cqh, 7cqw)' }}
        >
          <SeatAvatar room={room} seat={seat} size="min(16cqh, 11cqw)" />
          <span className="truncate">{name(seat)}</span>
        </div>
        <div
          data-display-score
          className="font-mono font-bold tabular-nums leading-none"
          style={{ fontSize: 'min(40cqh, 17cqw)' }}
        >
          {room.game.scores[seat] ?? 0}
        </div>
        <div style={{ fontSize: 'min(9cqh, 6cqw)' }}>
          <SeatBadges room={room} seat={seat} textClass="text-[1em]" />
        </div>
      </div>
    </div>
  );
};

const RoundInfo: FC<{ room: RoomState; style: CSSProperties }> = ({
  room,
  style
}) => {
  const { t } = useTranslation();
  const { game } = room;
  const round = roundOf(game.roundIndex, room.config.rule.players);
  return (
    <div
      data-display-round
      className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-[3cqh]"
      style={{ ...style, containerType: 'size' }}
    >
      <div className="font-bold" style={{ fontSize: 'min(20cqh, 9cqw)' }}>
        {t('room.round-title', {
          wind: t(`table-settings.${round.wind}`),
          count: round.number
        })}
      </div>
      <div style={{ fontSize: 'min(13cqh, 6cqw)' }}>
        {t('room.honba-count', { count: game.honba })}
        {' · '}
        {t('room.deposit-count', { count: game.deposit })}
      </div>
    </div>
  );
};

const smallButton =
  'flex h-9 min-w-9 items-center justify-center gap-1 rounded-md border border-neutral-300 bg-white/70 px-2 text-sm opacity-80 hover:opacity-100 dark:border-neutral-700 dark:bg-black/50';

export const DisplayScreen: FC = () => {
  const { t } = useTranslation();
  const { client, state } = useRoom();
  const { room, session, status } = state;
  const players = room?.config.rule.players ?? 4;
  const [base, setBase] = useBaseSeat(players);
  const [leaving, setLeaving] = useState(false);
  // あとから来た人が参加できるように、合言葉も出す。仕様: docs/spec/room-display.md#ルームコードと合言葉
  const pass = usePass(session?.code ?? '');
  const fullscreen = useFullscreen();
  useWakeLock();
  if (room === null || session === null) return null;
  const waiting = room.game.phase === 'waiting';
  const ended = room.game.phase === 'ended';
  const seats = displaySeats(players, base);
  const place = (side: string): CSSProperties =>
    side === 'bottom'
      ? { gridColumn: 2, gridRow: 3 }
      : side === 'top'
        ? { gridColumn: 2, gridRow: 1 }
        : side === 'left'
          ? { gridColumn: 1, gridRow: '1 / 4' }
          : { gridColumn: 3, gridRow: '1 / 4' };

  return (
    <div
      data-display-screen
      className="fixed inset-0 z-[35] flex flex-col bg-neutral-100 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 px-2 pt-1">
        <div data-display-invite className="flex gap-3 text-sm opacity-70">
          <div className="font-mono">{session.code}</div>
          {pass !== null && (
            <div>
              {t('room.display-passphrase')}{' '}
              <span className="font-mono">{pass}</span>
            </div>
          )}
        </div>
        {status !== 'online' && (
          <div
            data-display-offline
            className="rounded-md bg-red-100 px-2 py-1 text-sm text-red-900 dark:bg-red-900 dark:text-red-100"
          >
            {t('room.offline')}
          </div>
        )}
        <div className="flex items-center gap-1">
          <label className="flex items-center gap-2 whitespace-nowrap text-sm opacity-80">
            {t('room.display-base-seat')}
            <select
              data-display-base
              className="h-9 min-w-16 rounded-md border border-neutral-300 bg-white/70 px-2 dark:border-neutral-700 dark:bg-black/50"
              value={base}
              onChange={e => setBase(Number.parseInt(e.target.value, 10))}
            >
              {windsOf(players).map((w, i) => (
                <option key={w} value={i}>
                  {t(`table-settings.${w}`)}
                </option>
              ))}
            </select>
          </label>
          {fullscreen.supported && (
            <button
              type="button"
              data-display-fullscreen
              className={smallButton}
              aria-label={
                fullscreen.active
                  ? t('room.display-exit-fullscreen')
                  : t('room.display-fullscreen')
              }
              onClick={fullscreen.toggle}
            >
              {fullscreen.active ? (
                <MdFullscreenExit size="1.4em" />
              ) : (
                <MdFullscreen size="1.4em" />
              )}
            </button>
          )}
          <button
            type="button"
            data-display-leave
            className={smallButton}
            aria-label={t('room.leave')}
            onClick={() => setLeaving(true)}
          >
            <MdLogout size="1.3em" />
          </button>
        </div>
      </div>
      {waiting ? (
        <WaitingView room={room} />
      ) : (
        <div className="relative min-h-0 flex-1">
          <div className="grid h-full grid-cols-[1fr_2fr_1fr] grid-rows-3 gap-2 p-2">
            {seats.map(s => (
              <SeatCell
                key={s.seat}
                room={room}
                seat={s.seat}
                rotation={s.rotation}
                style={place(s.side)}
              />
            ))}
            <RoundInfo
              room={room}
              style={{ gridColumn: 2, gridRow: players === 3 ? '1 / 3' : 2 }}
            />
          </div>
          {ended && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-neutral-100/60 p-4 dark:bg-neutral-900/60">
              <div
                data-display-result
                className="max-h-full w-[min(32rem,70%)] overflow-auto shadow-xl"
              >
                <Standings room={room} me={-1} />
              </div>
            </div>
          )}
        </div>
      )}
      {leaving && (
        <Confirm
          title={t('room.leave')}
          message={t('room.display-leave-message')}
          confirmLabel={t('room.leave')}
          danger
          onConfirm={() => client.leave()}
          onClose={() => setLeaving(false)}
        />
      )}
    </div>
  );
};

/** 対局が始まるまでの画面。ルームコードと、着席済みの席の名前を出す。 */
const WaitingView: FC<{ room: RoomState }> = ({ room }) => {
  const { t } = useTranslation();
  const { state } = useRoom();
  const pass = usePass(state.session?.code ?? '');
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-4">
      <div className="font-mono text-5xl font-bold tracking-widest">
        {state.session?.code}
      </div>
      {pass !== null && (
        <div className="text-2xl">
          {t('room.display-passphrase')}{' '}
          <span className="font-mono font-bold tracking-widest">{pass}</span>
        </div>
      )}
      <div className="flex flex-col gap-1">
        {room.members.map((m, i) => (
          <div key={i} className="flex items-center gap-2 text-xl">
            <SeatAvatar room={room} seat={i} size="2.5rem" />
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
        ))}
      </div>
      <div className="opacity-70">{t('room.display-waiting')}</div>
    </div>
  );
};
