// 対局ルームの接続を、画面から使えるようにする。
// 仕様: docs/spec/game-room.md, docs/spec/room-server.md#通信
import {
  type FC,
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore
} from 'react';
import { type ClientState, RoomClient } from '../lib/room/client';
import { parseInviteHash } from '../lib/room/view';
import { useStore } from './store';

/** 点数計算画面から、対局へ記録する和了の下書き。 */
export interface HoraDraft {
  /** 計算した基本点 */
  base: number;
  by: 'ron' | 'tsumo';
  /** 計算したルールの人数 */
  players: 3 | 4;
}

export interface Invite {
  code: string;
  pass: string;
}

interface RoomContextValue {
  client: RoomClient;
  state: ClientState;
  draft: HoraDraft | null;
  setDraft: (draft: HoraDraft | null) => void;
  /** 参加リンクで開いたときの、ルームコードと合言葉 */
  invite: Invite | null;
  clearInvite: () => void;
}

const RoomContext = createContext<RoomContextValue | null>(null);

const wsUrl = () =>
  `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`;

export const RoomProvider: FC<{ children?: ReactNode }> = ({ children }) => {
  const [client] = useState(
    () => new RoomClient({ url: wsUrl, storage: localStorage })
  );
  const state = useSyncExternalStore(client.subscribe, client.getState);
  const [draft, setDraft] = useState<HoraDraft | null>(null);
  const [invite, setInvite] = useState<Invite | null>(() =>
    parseInviteHash(location.hash)
  );
  const [, dispatch] = useStore();

  // biome-ignore lint/correctness/useExhaustiveDependencies: 起動時に 1 回だけ
  useEffect(() => {
    client.resume();
    if (parseInviteHash(location.hash) !== null) {
      // 参加リンクで開いたときは、対局画面から始める。合言葉は、アドレスから消す。
      dispatch({ type: 'set-current-screen', payload: 'room' });
      history.replaceState(null, '', location.pathname + location.search);
    }
  }, []);

  return (
    <RoomContext.Provider
      value={{
        client,
        state,
        draft,
        setDraft,
        invite,
        clearInvite: () => setInvite(null)
      }}
    >
      {children}
    </RoomContext.Provider>
  );
};

export const useRoom = (): RoomContextValue => {
  const v = useContext(RoomContext);
  if (v === null) throw new Error('RoomProvider is missing');
  return v;
};
