import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import {
  fuReferenceRows,
  fuSpecialCases,
  limitRowsFor
} from '../lib/scoring-reference';

const cardClasses =
  'flex flex-col gap-2 rounded-md bg-neutral-50 p-3 dark:bg-neutral-800';
const headingClasses =
  'border-b border-neutral-300 pb-1 text-lg font-bold dark:border-neutral-600';
const noteClasses = 'text-sm text-neutral-600 dark:text-neutral-400';

/**
 * 得点早見表の表の下に置く、満貫以上の点数と、符の数え方。
 * 表（ピンチで拡大縮小する部分）の外に置くため、拡大縮小の対象ではない。
 */
// 仕様: docs/spec/scoring-table-reference.md
export const ScoringReference: FC = () => {
  const [{ currentRule: rule }] = useStore();
  const { t } = useTranslation();
  const rows = limitRowsFor(rule);
  return (
    <div className="flex flex-col gap-6 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:container sm:mx-auto">
      <section data-scoring-reference="limit" className="flex flex-col gap-2">
        <h2 className={headingClasses}>
          {t('scoring-reference.heading-limit')}
        </h2>
        <p className={noteClasses}>{t('scoring-reference.limit-note')}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {rows.map(row => (
            <div key={row.id} data-limit-row={row.id} className={cardClasses}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="text-lg font-bold">
                  {t(row.nameKey)}
                  {row.id === 'sextuple' &&
                    t('scoring-reference.sextuple-alias')}
                </h3>
                <div className={noteClasses}>
                  {t(row.condition.key, row.condition.params)}
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-2">
                <div>
                  <dt className={noteClasses}>
                    {t('scoring-table.non-dealer')}
                  </dt>
                  <dd data-role="child" className="text-lg font-bold">
                    {t('result.point', { count: row.child })}
                  </dd>
                </div>
                <div>
                  <dt className={noteClasses}>{t('scoring-table.dealer')}</dt>
                  <dd data-role="dealer" className="text-lg font-bold">
                    {t('result.point', { count: row.dealer })}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>
      <section data-scoring-reference="fu" className="flex flex-col gap-2">
        <h2 className={headingClasses}>{t('scoring-reference.heading-fu')}</h2>
        <p className={noteClasses}>{t('scoring-reference.fu-formula')}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {fuReferenceRows.map(id => (
            <div key={id} data-fu-row={id} className={cardClasses}>
              <h3 className="font-bold">
                {t(`scoring-reference.fu.${id}.name`)}
              </h3>
              <p className="text-sm">
                {t(`scoring-reference.fu.${id}.value`, {
                  wind: rule.doubleWindFu
                })}
              </p>
            </div>
          ))}
        </div>
        <h3 className="font-bold">{t('scoring-reference.special-title')}</h3>
        <ul className="flex flex-col gap-1">
          {fuSpecialCases.map(id => (
            <li
              key={id}
              data-fu-special={id}
              className="rounded-md bg-neutral-50 px-3 py-2 text-sm dark:bg-neutral-800"
            >
              <span className="font-bold">
                {t(`scoring-reference.special.${id}.name`)}
              </span>
              {': '}
              {t(`scoring-reference.special.${id}.desc`)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
