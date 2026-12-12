// 点数計算画面の和了結果を、対局に記録する。ルームに入っているときだけ表示する。
// 仕様: docs/spec/game-room.md#点数計算画面の結果を記録する
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoom } from '../../contexts/room';
import { useStore } from '../../contexts/store';
import type { Hora } from '../../lib/hora';
import { hasNoYaku, horaBasePoint } from '../../lib/payment';
import { Button } from '../ui/Button';

export const RecordToRoom: FC<{ info: Hora }> = ({ info }) => {
  const { t } = useTranslation();
  const { state, setDraft } = useRoom();
  const [{ currentRule }, dispatch] = useStore();
  const { room, session } = state;
  if (session === null || room === null) return null;
  if (room.game.phase !== 'playing' || hasNoYaku(info)) return null;
  // ルームの人数と異なるルールの結果は、記録できない。
  const sameRule = currentRule.players === room.config.rule.players;
  return (
    <div className="flex flex-col gap-1 p-2">
      <Button
        disabled={!sameRule}
        onClick={() => {
          setDraft({
            base: horaBasePoint(info, currentRule),
            by: info.by,
            players: currentRule.players
          });
          dispatch({ type: 'set-current-screen', payload: 'room' });
        }}
      >
        {t('room.record-to-room')}
      </Button>
      {!sameRule && (
        <div className="text-sm opacity-70">
          {t('room.record-players-mismatch')}
        </div>
      )}
    </div>
  );
};
