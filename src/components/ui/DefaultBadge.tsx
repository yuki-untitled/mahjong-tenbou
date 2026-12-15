import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

/** デフォルトのルールの印。仕様: docs/spec/default-rules.md#指定のしかた */
export const DefaultBadge: FC = () => {
  const { t } = useTranslation();
  return (
    <span
      data-default-badge
      className="shrink-0 rounded-full bg-emerald-100 px-2 text-xs text-emerald-800 group-hover:bg-white/30 group-hover:text-white dark:bg-emerald-900 dark:text-emerald-200"
    >
      {t('settings.default-badge')}
    </span>
  );
};
