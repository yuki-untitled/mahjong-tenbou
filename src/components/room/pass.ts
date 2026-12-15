// 招待文を後から作り直せるように、合言葉をこの端末にだけ保存する。サーバーには保存しない。
// 仕様: docs/spec/game-room.md#ルームの作成
import { useSyncExternalStore } from 'react';

const KEY = 'room-pass';
const listeners = new Set<() => void>();

/** 合言葉を保存する。保存を待っている画面があれば、描き直す。 */
// 仕様: docs/spec/bugs/room-invite-missing.md
export const rememberPass = (code: string, pass: string): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, pass }));
  } catch {
    // 保存できなくても、対局には影響しない。
  }
  for (const l of listeners) l();
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** 保存した合言葉。保存されたとき、画面を描き直す。 */
export const usePass = (code: string): string | null =>
  useSyncExternalStore(subscribe, () => recallPass(code));

export const recallPass = (code: string): string | null => {
  try {
    const raw = localStorage.getItem(KEY);
    const v: unknown = raw === null ? null : JSON.parse(raw);
    if (
      typeof v === 'object' &&
      v !== null &&
      (v as { code?: unknown }).code === code &&
      typeof (v as { pass?: unknown }).pass === 'string'
    )
      return (v as { pass: string }).pass;
  } catch {
    // 読めなければ、無いものとして扱う。
  }
  return null;
};
