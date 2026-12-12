// 「対局」画面。ルームに入っていないときは作成・参加、入っているときは対局画面。
// 仕様: docs/spec/game-room.md#画面
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoom } from '../../contexts/room';
import { GameView } from './GameView';
import { Lobby } from './Lobby';
import { WaitingRoom } from './WaitingRoom';

export const RoomScreen: FC = () => {
  const { t } = useTranslation();
  const { state } = useRoom();
  if (state.session === null) return <Lobby />;
  if (state.room === null) {
    return (
      <div className="p-4 text-center opacity-70">
        {state.status === 'offline' ? t('room.offline') : t('room.connecting')}
      </div>
    );
  }
  return state.room.game.phase === 'waiting' ? <WaitingRoom /> : <GameView />;
};
