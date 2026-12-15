import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { Rule } from '../../lib/rule';

/** ルールのタグ（4 麻 / 3 麻）のバッジ。 */
// 仕様: docs/spec/rule-select.md#ルールのタグ4-麻--3-麻
export const PlayersBadge: FC<{ players: Rule['players'] }> = ({ players }) => {
  const { t } = useTranslation();
  return (
    <span className="shrink-0 rounded-full bg-neutral-200 px-2 text-xs text-neutral-700 group-hover:bg-white/30 group-hover:text-white dark:bg-neutral-700 dark:text-neutral-200">
      {t('settings.rule-tag', { count: players })}
    </span>
  );
};
