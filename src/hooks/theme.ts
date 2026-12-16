import { useStore } from '../contexts/store';
import { usePrefersColorScheme } from './dom';

/** 今、夜の深海（ダーク）で表示しているか。テーマが「自動」のときは、端末の設定に従う。 */
export const useIsDark = (): boolean => {
  const [
    {
      appConfig: { theme }
    }
  ] = useStore();
  const systemColor = usePrefersColorScheme();
  return theme === 'dark' || (theme === 'auto' && systemColor === 'dark');
};
