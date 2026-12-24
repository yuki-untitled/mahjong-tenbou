// 対局ルームの接続を、画面から使えるようにする。
// 仕様: docs/spec/game-room.md, docs/spec/room-server.md#通信
import {
  type FC,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '../components/room/Modal';
import { type ClientState, RoomClient } from '../lib/room/client';
import { parseInviteHash } from '../lib/room/view';
import { useRoomSync } from './room-sync';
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
  /** 受け取るたびに変わる番号。参加の画面が、入力をやり直すために使う。 */
  nonce: number;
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
  const [invite, setInvite] = useState<Invite | null>(null);
  // ルームに入っているときに届いた招待。確認に答えるまで、画面は切り替えない。
  const [pending, setPending] = useState<Invite | null>(null);
  const [, dispatch] = useStore();
  useRoomSync(client, state);
  const nonce = useRef(0);
  const last = useRef<{ key: string; at: number } | null>(null);

  const accept = useCallback(
    (v: { code: string; pass: string }) => {
      nonce.current += 1;
      setInvite({ ...v, nonce: nonce.current });
      dispatch({ type: 'set-current-screen', payload: 'room' });
    },
    [dispatch]
  );

  // 招待リンクを受け取る（起動時・開いているアプリに渡されたとき）。合言葉は、アドレスから消す。
  // 仕様: docs/spec/pwa-invite-link.md#リンクを受け取ったときの動き
  const receive = useCallback(
    (hash: string) => {
      const v = parseInviteHash(hash);
      if (v === null) return;
      if (location.hash !== '')
        history.replaceState(null, '', location.pathname + location.search);
      // アドレスの変更と起動キューの両方で届いても、1 回として扱う。
      const key = `${v.code}/${v.pass}`;
      const now = Date.now();
      if (last.current?.key === key && now - last.current.at < 2000) return;
      last.current = { key, at: now };
      if (client.getState().session !== null) {
        nonce.current += 1;
        setPending({ ...v, nonce: nonce.current });
      } else accept(v);
    },
    [client, accept]
  );

  useEffect(() => {
    client.resume();
    receive(location.hash);
    const onHash = () => receive(location.hash);
    window.addEventListener('hashchange', onHash);
    // インストール済みのアプリで、リンクから開かれたとき
    const lq = (
      window as unknown as {
        launchQueue?: {
          setConsumer: (cb: (p: { targetURL?: string }) => void) => void;
        };
      }
    ).launchQueue;
    lq?.setConsumer(p => {
      if (p.targetURL === undefined) return;
      try {
        receive(new URL(p.targetURL).hash);
      } catch {
        // 読めないアドレスは無視する。
      }
    });
    return () => window.removeEventListener('hashchange', onHash);
  }, [client, receive]);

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
      {pending !== null && (
        <InviteSwitchConfirm
          onConfirm={() => {
            client.leave();
            accept(pending);
            setPending(null);
          }}
          onClose={() => setPending(null)}
        />
      )}
    </RoomContext.Provider>
  );
};

export const useRoom = (): RoomContextValue => {
  const v = useContext(RoomContext);
  if (v === null) throw new Error('RoomProvider is missing');
  return v;
};

/** すでにルームに入っているときに、別のルームの招待が届いた確認。 */
const InviteSwitchConfirm: FC<{
  onConfirm: () => void;
  onClose: () => void;
}> = ({ onConfirm, onClose }) => {
  const { t } = useTranslation();
  return (
    <Confirm
      title={t('room.invite-switch-title')}
      message={t('room.invite-switch-message')}
      confirmLabel={t('room.invite-switch-confirm')}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
};
