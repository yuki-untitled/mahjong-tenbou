import { type FC, Suspense, lazy, useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import { usePrefersColorScheme } from '../hooks/dom';
import { AppContentLoading } from './AppContentLoading';
import { Footer } from './Footer';
import { Header } from './Header';
import { Toolbar } from './Toolbar';

const wrapperClasses = {
  light: 'flex flex-col min-h-screen',
  dark: 'flex flex-col min-h-screen dark'
} as const;

// ページの一番外側の色。コンテンツの背景（青灰 100 / 青灰 900）と同じ。
// 仕様: docs/spec/theme.md#アプリの外側の色、docs/spec/layout.md#画面の上端ステータスバーのぼかし
const outerColor = { light: '#dcebf1', dark: '#0a2230' } as const;

// 拡大縮小は、得点早見表だけできる。ほかの画面では、ピンチもダブルタップも使えない。
// 仕様: docs/spec/zoom.md
const viewportBase = 'width=device-width, initial-scale=1, viewport-fit=cover';
const viewportFixed = `${viewportBase}, maximum-scale=1, user-scalable=no`;

const AppContent = lazy(() => import('./AppContent'));

export const App: FC = () => {
  const [
    {
      appConfig: { theme },
      currentScreen
    }
  ] = useStore();
  const zoomable = currentScreen === 'scoring-table';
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
  useLayoutEffect(() => {
    document
      .querySelector('meta[name="viewport"]')
      ?.setAttribute('content', zoomable ? viewportBase : viewportFixed);
    // iOS の Safari は user-scalable=no を無視することがあるので、ピンチの開始も止める
    if (zoomable) return;
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', prevent);
    return () => document.removeEventListener('gesturestart', prevent);
  }, [zoomable]);
  return (
    <div
      className={`${isDark ? wrapperClasses.dark : wrapperClasses.light} ${
        zoomable ? 'touch-manipulation' : 'touch-pan-x touch-pan-y'
      }`}
    >
      <Header />
      <Suspense fallback={<AppContentLoading />}>
        <AppContent />
      </Suspense>
      <Footer />
      <Toolbar />
    </div>
  );
};
