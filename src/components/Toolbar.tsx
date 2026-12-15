import { type FC, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MdCalculate,
  MdGroups,
  MdListAlt,
  MdSettings,
  MdTableView
} from 'react-icons/md';
import { useStore } from '../contexts/store';
import { useUpdateAvailable } from '../hooks/update';
import type { AppState } from '../lib/store/state';

type Screen = AppState['currentScreen'];

const items = [
  { screen: 'main', Icon: MdCalculate, label: 'header.calculator' },
  { screen: 'scoring-table', Icon: MdTableView, label: 'header.scoring-table' },
  { screen: 'yaku-list', Icon: MdListAlt, label: 'header.yaku-list' },
  { screen: 'room', Icon: MdGroups, label: 'header.room' },
  { screen: 'settings', Icon: MdSettings, label: 'header.settings' }
] as const satisfies readonly {
  screen: Screen;
  Icon: FC<{ size?: string }>;
  label: string;
}[];

/**
 * スマホ向けのツールバー（幅 640px 未満）。画面の下端に浮かせた、リキッドグラスの板。
 * 背景を半透明にしてぼかし、縁に光の線と影をつける。ぼかしに対応していない環境では、不透明にする。
 */
// 仕様: docs/spec/toolbar.md
export const Toolbar: FC = () => {
  const { t } = useTranslation();
  const [{ currentScreen }, dispatch] = useStore();
  const updateAvailable = useUpdateAvailable();
  const ref = useRef<HTMLElement>(null);
  // 名前が 2 行に折り返すと、高さが変わる。ツールバーの上に置くものが重ならないよう、実際の高さを共有する。
  // 仕様: docs/spec/toolbar.md#ほかの要素との関係
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const root = document.documentElement;
    const update = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 0) root.style.setProperty('--toolbar-height', `${h}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <nav
      ref={ref}
      aria-label={t('header.navigation')}
      className="fixed right-[max(var(--toolbar-gap),env(safe-area-inset-right))] bottom-[var(--toolbar-gap)] left-[max(var(--toolbar-gap),env(safe-area-inset-left))] z-30 mx-auto max-w-md sm:hidden"
    >
      <div className="relative flex gap-1 overflow-hidden rounded-full border border-white/60 bg-white/90 p-1.5 shadow-[0_8px_32px_rgba(2,11,24,0.28),inset_0_1px_0_rgba(255,255,255,0.7)] supports-[backdrop-filter]:bg-white/30 supports-[backdrop-filter]:backdrop-blur-2xl supports-[backdrop-filter]:backdrop-saturate-200 dark:border-white/15 dark:bg-neutral-900/90 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.18)] dark:supports-[backdrop-filter]:bg-neutral-900/35">
        {/* 光が当たったような、上側のつや */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/40 via-white/5 to-transparent dark:from-white/12 dark:via-transparent"
        />
        {items.map(({ screen, Icon, label }) => {
          const active = currentScreen === screen;
          return (
            <button
              key={screen}
              type="button"
              aria-current={active ? 'page' : void 0}
              className={`relative flex min-w-0 flex-1 basis-0 flex-col items-center gap-0.5 rounded-full px-0.5 py-1.5 text-[0.6rem] font-semibold leading-tight transition ${
                active
                  ? 'bg-white/60 text-blue-700 shadow-[0_2px_10px_rgba(2,11,24,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] dark:bg-white/15 dark:text-blue-300 dark:shadow-[0_2px_10px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'text-neutral-800 active:bg-white/30 dark:text-neutral-100 dark:active:bg-white/10'
              }`}
              onClick={() =>
                dispatch({ type: 'set-current-screen', payload: screen })
              }
            >
              <span className="relative">
                <Icon size="1.5rem" />
                {/* 新しい版があるとき、設定に緑の点を出す */}
                {screen === 'settings' && updateAvailable && (
                  <span
                    aria-hidden
                    className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border border-white bg-emerald-500 dark:border-neutral-900"
                  />
                )}
              </span>
              <span className="text-center">{t(label)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
