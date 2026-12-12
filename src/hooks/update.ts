import { useSyncExternalStore } from 'react';

// 新しい版があるかどうか。ヘッダー・設定の「情報」・ツールバーで同じ値を使う。
// 仕様: docs/spec/toolbar.md#ヘッダー
let available = false;
let started = false;
const listeners = new Set<() => void>();

const start = async () => {
  if (started || !('serviceWorker' in navigator)) return;
  started = true;
  const registration = await navigator.serviceWorker.getRegistration();
  registration?.addEventListener('updatefound', () => {
    available = true;
    for (const f of listeners) f();
  });
};

const subscribe = (f: () => void) => {
  listeners.add(f);
  start();
  return () => {
    listeners.delete(f);
  };
};

export const useUpdateAvailable = () =>
  useSyncExternalStore(
    subscribe,
    () => available,
    () => false
  );
