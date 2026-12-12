import { type FC, Suspense, lazy, useEffect, useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import { usePrefersColorScheme } from '../hooks/dom';
import { AppContentLoading } from './AppContentLoading';
import { Footer } from './Footer';
import { Header } from './Header';
import { Toolbar } from './Toolbar';

const wrapperClasses = {
  light: 'flex flex-col min-h-screen touch-pan-x touch-pan-y',
  dark: 'flex flex-col min-h-screen touch-pan-x touch-pan-y dark'
} as const;

// ページの一番外側の色。コンテンツの背景（青灰 100 / 青灰 900）と同じ。
// 仕様: docs/spec/theme.md#アプリの外側の色、docs/spec/layout.md#画面の上端ステータスバーのぼかし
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
    // html の背景と、index.html の見えない帯（#status-edge）が、この色を使う
    document.documentElement.style.setProperty('--outer-color', color);
    for (const meta of document.querySelectorAll('meta[name="theme-color"]'))
      meta.setAttribute('content', color);
  }, [isDark]);
  // アプリ全体は、ピンチで拡大縮小しない（得点早見表の表だけ、表の中で拡大縮小する）。
  // iOS の Safari は user-scalable=no を無視することがあるので、ピンチの開始も止める。
  // 仕様: docs/spec/zoom.md
  useEffect(() => {
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', prevent);
    return () => document.removeEventListener('gesturestart', prevent);
  }, []);
  return (
    <div className={isDark ? wrapperClasses.dark : wrapperClasses.light}>
      <Header />
      <Suspense fallback={<AppContentLoading />}>
        <AppContent />
      </Suspense>
      <Footer />
      <Toolbar />
    </div>
  );
};
