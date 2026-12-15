// 立直・和了・流局の入力、記録の一覧。
// 仕様: docs/spec/game-room.md#点数の移動, #記録
import { type FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { HoraDraft } from '../../contexts/room';
import {
  applyEvent,
  canDeclareRiichi,
  warimeSeat
} from '../../lib/room/engine';
import type {
  AbortiveReason,
  HoraWinner,
  LogEntry,
  RoomEvent,
  RoomState
} from '../../lib/room/types';
import { formatDiff, roundOf } from '../../lib/room/view';
import { limitTextKey } from '../../lib/score';
import { Button } from '../ui/Button';
import { ConfigItem } from '../ui/ConfigItem';
import { Segment } from '../ui/Segment';
import { Modal } from './Modal';
import { ScorePicker } from './ScorePicker';
import { useRoomSend, useSeatName } from './hooks';
import { ErrorText, chip } from './ui';

/** 割れ目の席が決まっているときの、2 倍になる旨の案内。 */
// 仕様: docs/spec/room-options.md#割れ目
const WarimeNote: FC<{ room: RoomState }> = ({ room }) => {
  const { t } = useTranslation();
  const name = useSeatName(room.members);
  const seat = warimeSeat(room);
  if (seat === null) return null;
  return (
    <div className="text-sm text-amber-700 dark:text-amber-300">
      {t('room.warime-note', { name: name(seat) })}
    </div>
  );
};

/** 入力した結果の、席ごとの点数の増減（確定前の確認用）。 */
const useDeltas = (room: RoomState, me: number, event: RoomEvent | null) =>
  useMemo(() => {
    if (event === null) return null;
    const r = applyEvent(room, event, me, 0);
    if (!r.ok) return null;
    return r.state.log[r.state.log.length - 1]?.deltas ?? null;
  }, [room, me, event]);

const DeltaList: FC<{ room: RoomState; deltas: number[] | null }> = ({
  room,
  deltas
}) => {
  const { t } = useTranslation();
  const name = useSeatName(room.members);
  if (deltas === null) return null;
  return (
    <div className="flex flex-col gap-1 rounded-md bg-neutral-100 p-2 text-sm dark:bg-neutral-800">
      <div className="font-bold">{t('room.result-preview')}</div>
      {deltas.map((d, i) => (
        <div key={i} className="flex justify-between">
          <div>{name(i)}</div>
          <div
            className={
              d > 0
                ? 'text-blue-600 dark:text-blue-400'
                : d < 0
                  ? 'text-red-600 dark:text-red-400'
                  : ''
            }
          >
            {formatDiff(d)}
          </div>
        </div>
      ))}
    </div>
  );
};

interface DialogProps {
  room: RoomState;
  me: number;
  onClose: () => void;
}

export const RiichiDialog: FC<DialogProps> = ({ room, me, onClose }) => {
  const { t } = useTranslation();
  const { send, pending, error } = useRoomSend();
  const name = useSeatName(room.members);
  const [seat, setSeat] = useState(me);
  const players = room.config.rule.players;
  // 仕様: docs/spec/room-options.md#箱下リーチ
  const eligible = (s: number) => canDeclareRiichi(room, s);
  return (
    <Modal
      title={t('room.riichi')}
      onClose={onClose}
      footer={
        <Button
          disabled={pending || !eligible(seat)}
          onClick={async () => {
            if (await send({ type: 'riichi', seat })) onClose();
          }}
        >
          {t('room.declare-riichi')}
        </Button>
      }
    >
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: players }, (_, s) => (
          <button
            key={s}
            type="button"
            disabled={!eligible(s)}
            className={`${chip(seat === s)} disabled:opacity-30`}
            onClick={() => setSeat(s)}
          >
            {name(s)}
          </button>
        ))}
      </div>
      {!eligible(seat) && (
        <div className="text-sm opacity-70">
          {room.game.riichi[seat]
            ? t('room.already-riichi')
            : t('room.insufficient-points')}
        </div>
      )}
      <ErrorText error={error} />
    </Modal>
  );
};

/** 割れ目の席を選ぶ（局ごと）。席の一覧と「なし」から選ぶ。 */
// 仕様: docs/spec/room-options.md#割れ目
export const WarimeDialog: FC<DialogProps> = ({ room, onClose }) => {
  const { t } = useTranslation();
  const { send, pending, error } = useRoomSend();
  const name = useSeatName(room.members);
  const players = room.config.rule.players;
  const [seat, setSeat] = useState<number | null>(room.game.warime ?? null);
  return (
    <Modal
      title={t('room.warime')}
      onClose={onClose}
      footer={
        <Button
          disabled={pending}
          onClick={async () => {
            if (await send({ type: 'warime', seat })) onClose();
          }}
        >
          {t('room.warime-set')}
        </Button>
      }
    >
      <div className="text-sm opacity-70">{t('room.warime-help')}</div>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: players }, (_, s) => (
          <button
            key={s}
            type="button"
            className={chip(seat === s)}
            onClick={() => setSeat(s)}
          >
            {name(s)}
          </button>
        ))}
        <button
          type="button"
          className={chip(seat === null)}
          onClick={() => setSeat(null)}
        >
          {t('room.warime-none')}
        </button>
      </div>
      <ErrorText error={error} />
    </Modal>
  );
};

interface HoraDialogProps extends DialogProps {
  draft: HoraDraft | null;
  onDraftUsed: () => void;
}

export const HoraDialog: FC<HoraDialogProps> = ({
  room,
  me,
  draft,
  onDraftUsed,
  onClose
}) => {
  const { t } = useTranslation();
  const { send, pending, error } = useRoomSend();
  const name = useSeatName(room.members);
  const players = room.config.rule.players;
  const [by, setBy] = useState<'ron' | 'tsumo'>(draft?.by ?? 'tsumo');
  const [winners, setWinners] = useState<number[]>([]);
  const [discarder, setDiscarder] = useState<number | null>(null);
  const [bases, setBases] = useState<Record<number, number | null>>({});
  // 計算結果から引き継いだ基本点は、最初に選んだ和了者に使う。
  const [draftUsed, setDraftUsed] = useState(false);

  const toggleWinner = (s: number) => {
    if (by === 'tsumo') {
      setWinners([s]);
    } else if (winners.includes(s)) {
      setWinners(winners.filter(w => w !== s));
    } else {
      setWinners([...winners, s]);
    }
    if (draft !== null && !draftUsed && !winners.includes(s)) {
      setBases(b => ({ ...b, [s]: draft.base }));
      setDraftUsed(true);
    }
    if (discarder === s) setDiscarder(null);
  };

  const eventValue = useMemo((): RoomEvent | null => {
    if (winners.length === 0) return null;
    const list: HoraWinner[] = [];
    for (const s of winners) {
      const base = bases[s];
      if (typeof base !== 'number') return null;
      list.push({ seat: s, base });
    }
    if (by === 'ron') {
      return discarder === null
        ? null
        : { type: 'hora', by, discarder, winners: list };
    }
    return { type: 'hora', by, winners: list };
  }, [by, winners, discarder, bases]);
  const deltas = useDeltas(room, me, eventValue);

  return (
    <Modal
      title={t('room.hora')}
      onClose={onClose}
      footer={
        <Button
          disabled={pending || eventValue === null}
          onClick={async () => {
            if (eventValue !== null && (await send(eventValue))) {
              if (draft !== null) onDraftUsed();
              onClose();
            }
          }}
        >
          {t('room.record')}
        </Button>
      }
    >
      {draft !== null && (
        <div className="rounded-md bg-blue-50 p-2 text-sm dark:bg-blue-950">
          {t('room.from-calculator', {
            base: draft.base
          })}
        </div>
      )}
      <Segment
        items={[t('room.ron'), t('room.tsumo')]}
        index={by === 'ron' ? 0 : 1}
        onChange={i => {
          setBy(i === 0 ? 'ron' : 'tsumo');
          setWinners(w => (i === 1 ? w.slice(0, 1) : w));
          setDiscarder(null);
        }}
      />
      <ConfigItem label={t('room.winner')}>
        <div className="flex flex-wrap gap-1">
          {Array.from({ length: players }, (_, s) => (
            <button
              key={s}
              type="button"
              className={chip(winners.includes(s))}
              onClick={() => toggleWinner(s)}
            >
              {name(s)}
            </button>
          ))}
        </div>
        {by === 'ron' && (
          <div className="text-sm opacity-70">{t('room.double-ron-hint')}</div>
        )}
      </ConfigItem>
      {by === 'ron' && (
        <ConfigItem label={t('room.discarder')}>
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: players }, (_, s) => (
              <button
                key={s}
                type="button"
                disabled={winners.includes(s)}
                className={`${chip(discarder === s)} disabled:opacity-30`}
                onClick={() => setDiscarder(s)}
              >
                {name(s)}
              </button>
            ))}
          </div>
        </ConfigItem>
      )}
      {winners.map(s => (
        <ConfigItem key={s} label={t('room.score-of', { name: name(s) })}>
          <ScorePicker
            // 点数を選び直したときに、選択の表示を合わせる
            key={`${s}-${bases[s] === draft?.base ? 'draft' : 'manual'}`}
            value={bases[s] ?? null}
            onChange={b => setBases(prev => ({ ...prev, [s]: b }))}
            rule={room.config.rule}
          />
        </ConfigItem>
      ))}
      <WarimeNote room={room} />
      <DeltaList room={room} deltas={deltas} />
      <ErrorText error={error} />
    </Modal>
  );
};

const abortiveReasons: { reason: AbortiveReason; minPlayers: number }[] = [
  { reason: 'nine-terminals', minPlayers: 3 },
  { reason: 'four-winds', minPlayers: 4 },
  { reason: 'four-riichi', minPlayers: 4 },
  { reason: 'four-kans', minPlayers: 3 },
  { reason: 'triple-ron', minPlayers: 4 }
];

export const RyukyokuDialog: FC<DialogProps> = ({ room, me, onClose }) => {
  const { t } = useTranslation();
  const { send, pending, error } = useRoomSend();
  const name = useSeatName(room.members);
  const players = room.config.rule.players;
  const [kind, setKind] = useState<'exhaustive' | 'abortive'>('exhaustive');
  const [tenpai, setTenpai] = useState<number[]>([]);
  const [reason, setReason] = useState<AbortiveReason>('nine-terminals');
  const eventValue: RoomEvent =
    kind === 'exhaustive'
      ? { type: 'ryukyoku', kind, tenpai }
      : { type: 'ryukyoku', kind, reason };
  const deltas = useDeltas(room, me, eventValue);
  return (
    <Modal
      title={t('room.ryukyoku')}
      onClose={onClose}
      footer={
        <Button
          disabled={pending}
          onClick={async () => {
            if (await send(eventValue)) onClose();
          }}
        >
          {t('room.record')}
        </Button>
      }
    >
      <Segment
        items={[t('room.exhaustive'), t('room.abortive')]}
        index={kind === 'exhaustive' ? 0 : 1}
        onChange={i => setKind(i === 0 ? 'exhaustive' : 'abortive')}
      />
      {kind === 'exhaustive' ? (
        <ConfigItem label={t('room.tenpai-players')}>
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: players }, (_, s) => (
              <button
                key={s}
                type="button"
                className={chip(tenpai.includes(s))}
                onClick={() =>
                  setTenpai(
                    tenpai.includes(s)
                      ? tenpai.filter(x => x !== s)
                      : [...tenpai, s]
                  )
                }
              >
                {name(s)}
              </button>
            ))}
          </div>
        </ConfigItem>
      ) : (
        <div className="flex flex-col gap-1">
          {abortiveReasons
            .filter(r => players >= r.minPlayers)
            .map(r => (
              <button
                key={r.reason}
                type="button"
                className={`${chip(reason === r.reason)} text-left`}
                onClick={() => setReason(r.reason)}
              >
                {t(`room.abortive-${r.reason}`)}
              </button>
            ))}
        </div>
      )}
      <DeltaList room={room} deltas={deltas} />
      <ErrorText error={error} />
    </Modal>
  );
};

/** 記録の 1 行の説明。 */
const useEntryText = (room: RoomState) => {
  const { t } = useTranslation();
  const name = useSeatName(room.members);
  return (e: LogEntry): string => {
    const d = e.detail;
    switch (d.kind) {
      case 'riichi':
        return t('room.log-riichi', { name: name(d.seat) });
      case 'hora': {
        const winners = d.winners
          .map(
            w =>
              `${name(w.seat)} (${
                w.base >= 2000
                  ? t(limitTextKey(w.base))
                  : t('room.base-point', { count: w.base })
              })`
          )
          .join(', ');
        const text =
          d.by === 'tsumo'
            ? t('room.log-tsumo', { winners })
            : t('room.log-ron', {
                winners,
                discarder: name(d.discarder ?? 0)
              });
        // 割れ目で 2 倍になった移動がある。仕様: docs/spec/room-options.md#割れ目
        return d.doubled === true ? `${text} (${t('room.log-doubled')})` : text;
      }
      case 'ryukyoku':
        return d.type === 'exhaustive'
          ? t('room.log-exhaustive', {
              tenpai:
                d.tenpai.length === 0
                  ? t('room.nobody')
                  : d.tenpai.map(name).join(', ')
            })
          : t(`room.abortive-${d.reason}`);
      case 'warime':
        return d.seat === null
          ? t('room.log-warime-none')
          : t('room.log-warime', { name: name(d.seat) });
      case 'end':
        return t('room.log-end');
    }
  };
};

export const LogDialog: FC<{ room: RoomState; onClose: () => void }> = ({
  room,
  onClose
}) => {
  const { t } = useTranslation();
  const name = useSeatName(room.members);
  const text = useEntryText(room);
  const players = room.config.rule.players;
  return (
    <Modal title={t('room.log')} onClose={onClose}>
      {room.log.length === 0 && (
        <div className="opacity-70">{t('room.log-empty')}</div>
      )}
      <div className="flex flex-col gap-2">
        {[...room.log].reverse().map(e => {
          const r = roundOf(e.roundIndex, players);
          return (
            <div
              key={e.n}
              className="rounded-md border border-neutral-300 p-2 text-sm dark:border-neutral-700"
            >
              <div className="flex justify-between gap-2 opacity-70">
                <div>
                  {t('room.round-title', {
                    wind: t(`table-settings.${r.wind}`),
                    count: r.number
                  })}
                  {' · '}
                  {t('room.honba-count', { count: e.honba })}
                </div>
                <div>
                  {name(e.by)} · {new Date(e.at).toLocaleTimeString()}
                </div>
              </div>
              <div className="font-bold">{text(e)}</div>
              <div className="flex flex-wrap gap-x-3">
                {e.deltas.map((d, i) =>
                  d === 0 ? null : (
                    <span key={i}>
                      {name(i)} {formatDiff(d)}
                    </span>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
};
