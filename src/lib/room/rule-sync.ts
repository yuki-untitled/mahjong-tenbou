// ルームのルールと、端末の点数計算のルールを、どちらに合わせるかを決める。
// 仕様: docs/spec/game-room.md#ルールの共有

export interface RuleSyncState {
  code: string;
  /** 最後に見た、ルームのルール */
  room: string;
  /** 最後に扱った、端末のルール */
  local: string;
}

export interface RuleSyncInput {
  /** ルールを共有しているルームのコード。共有していなければ null。 */
  code: string | null;
  room: string;
  local: string;
  /** この端末が、ルームを作った人か */
  host: boolean;
  online: boolean;
  /** 端末のルールの人数が、ルームと同じか */
  samePlayers: boolean;
}

/**
 * apply: ルームのルールを端末に入れる。send: 端末のルールをルームへ送る。
 * ルールは、比べられる文字列で受け取る。
 */
export const syncRule = (
  prev: RuleSyncState | null,
  input: RuleSyncInput
): { next: RuleSyncState | null; action: 'apply' | 'send' | null } => {
  const { code, room, local, host, online, samePlayers } = input;
  if (code === null) return { next: null, action: null };
  // 入ったとき・ルームのルールが変わったときは、ルームに合わせる。
  if (prev === null || prev.code !== code || prev.room !== room)
    return {
      next: { code, room, local: room },
      action: room === local ? null : 'apply'
    };
  if (local === prev.local) return { next: prev, action: null };
  if (!host || !samePlayers || local === room)
    return { next: { code, room, local }, action: null };
  // つながっていない間の変更は、つながってから送る。
  if (!online) return { next: prev, action: null };
  return { next: { code, room, local }, action: 'send' };
};
