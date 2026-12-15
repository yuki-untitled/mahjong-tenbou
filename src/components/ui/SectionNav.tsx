import type { FC, ReactNode } from 'react';

export interface SectionNavItem {
  /** 見出しの id の、接頭辞より後ろの部分 */
  id: string;
  label: ReactNode;
}

/** 見出しへ移動する。動きを減らす設定のときは、アニメーションなしで移動する。 */
// 仕様: docs/spec/yaku-list.md#飜数ボタン見出しへの移動
const scrollToAnchor = (anchorId: string) => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document
    .getElementById(anchorId)
    ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
};

/**
 * 画面の下端（幅 640px 未満では、ツールバーの真上）に固定する、見出しへ移動するボタンの行。
 * 役一覧の飜数ボタンと、ルールブックの「ルール」のタブで使う。
 */
// 仕様: docs/spec/yaku-list.md#飜数ボタン見出しへの移動, docs/spec/rulebook.md#下端のボタン
export const SectionNav: FC<{
  /** nav の aria-label */
  label: string;
  items: SectionNavItem[];
  /** 見出しの id の接頭辞。見出しの id は、接頭辞 + 項目の id */
  anchorPrefix: string;
}> = ({ label, items, anchorPrefix }) => (
  <nav
    data-section-nav
    aria-label={label}
    className="pointer-events-none fixed right-[max(var(--toolbar-gap),env(safe-area-inset-right))] bottom-[calc(var(--toolbar-gap)+var(--toolbar-height)+0.5rem)] left-[max(var(--toolbar-gap),env(safe-area-inset-left))] z-20 mx-auto max-w-md sm:right-0 sm:bottom-[max(0.5rem,env(safe-area-inset-bottom))] sm:left-0 sm:max-w-none"
  >
    {/* 板の背景。ボタンは、板の中で左右の中央に寄せる。収まらないときだけ、左端から並べて横にスクロールする。 */}
    <div className="pointer-events-auto mx-auto w-full rounded-full border border-white/60 bg-white/70 p-1.5 shadow-[0_8px_32px_rgba(2,11,24,0.22)] backdrop-blur-xl sm:w-fit sm:max-w-[calc(100%-2rem)] dark:border-white/15 dark:bg-neutral-900/70 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
      <div className="mx-auto flex w-fit max-w-full gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map(item => (
          <button
            key={item.id}
            type="button"
            className="h-8 shrink-0 rounded-full bg-neutral-200 px-3 text-sm font-semibold transition hover:bg-neutral-300 active:bg-neutral-400 dark:bg-neutral-700 dark:hover:bg-neutral-600 dark:active:bg-neutral-500"
            onClick={() => scrollToAnchor(`${anchorPrefix}${item.id}`)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  </nav>
);
