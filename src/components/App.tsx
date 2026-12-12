import { type FC, Suspense, lazy, useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import { usePrefersColorScheme } from '../hooks/dom';
import { AppContentLoading } from './AppContentLoading';
import { Footer } from './Footer';
import { Header } from './Header';
import { Toolbar } from './Toolbar';

const wrapperClasses = {
  light:
    'flex flex-col min-h-screen touch-manipulation pt-[env(safe-area-inset-top)] sm:pt-0',
  dark: 'flex flex-col min-h-screen touch-manipulation pt-[env(safe-area-inset-top)] sm:pt-0 dark'
} as const;

// ページの一番外側の色。コンテンツの背景（青灰 100 / 青灰 900）と同じ。
// 仕様: docs/spec/theme.md#アプリの外側の色
const outerColor = { light: '#dcebf1', dark: '#0a2230' } as const;

const AppContent = lazy(() => import('./AppContent'));

export const App: FC = () => {
  const [
    {
      appConfig: { theme }
    }
  ] = useStore();
  const systemColor = usePrefersColorScheme();
  const isDark =
    theme === 'dark' || (theme === 'auto' && systemColor === 'dark');
  const {
    i18n: { resolvedLanguage }
  } = useTranslation();
  useLayoutEffect(() => {
    const html = document.querySelector('html');
    if (html === null) return;
    html.lang = resolvedLanguage ?? 'ja';
  }, [resolvedLanguage]);
  useLayoutEffect(() => {
    const color = outerColor[isDark ? 'dark' : 'light'];
    document.documentElement.style.backgroundColor = color;
    for (const meta of document.querySelectorAll('meta[name="theme-color"]'))
      meta.setAttribute('content', color);
  }, [isDark]);
  return (
    <div className={isDark ? wrapperClasses.dark : wrapperClasses.light}>
      {/* iOS の PWA で、時計・ノッチの裏にかかるぼかしから内容を守る帯。仕様: docs/spec/layout.md#画面の上端ステータスバーの裏 */}
      <div
        aria-hidden
        className="fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top)] bg-neutral-100 sm:hidden dark:bg-neutral-900"
      />
      <Header />
      <Suspense fallback={<AppContentLoading />}>
        <AppContent />
      </Suspense>
      <Footer />
      <Toolbar />
    </div>
  );
};
