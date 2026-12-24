import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import { isLocalYakuId, localYakuTable } from '../lib/local-yaku';
import {
  type LocalYakuSection,
  allLocalYaku,
  isLocalYakuOn
} from '../lib/yaku-list';
import { YakuCard } from './YakuReference';
import { SectionNav } from './ui/SectionNav';

const anchorPrefix = 'local-yaku-section-';

const SectionTitle: FC<{ section: LocalYakuSection }> = ({ section }) => {
  const { t } = useTranslation();
  return section === 'yakuman'
    ? t('result.yakuman')
    : t('result.han', { count: Number(section.slice('han-'.length)) });
};

/** 全てのローカル役と、現在のルールでのオン・オフ。 */
// 仕様: docs/spec/local-yaku.md#ローカル役のタブ
export const LocalYakuReference: FC = () => {
  const [{ currentRule: rule }] = useStore();
  const { t } = useTranslation();
  const list = allLocalYaku();
  return (
    <div className="pb-20">
      <SectionNav
        label={t('rulebook.tab-local-yaku')}
        anchorPrefix={anchorPrefix}
        items={list.map(({ section }) => ({
          id: section,
          label: <SectionTitle section={section} />
        }))}
      />
      <div className="flex flex-col gap-4 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:container sm:mx-auto">
        <div className="text-sm text-neutral-600 dark:text-neutral-400">
          {t('rulebook.local-yaku-note')}
        </div>
        {list.map(({ section, entries }) => (
          <div key={section} className="flex flex-col gap-2">
            <h2
              id={`${anchorPrefix}${section}`}
              className="scroll-mt-4 border-b border-neutral-300 pb-1 text-lg font-bold sm:scroll-mt-16 dark:border-neutral-600"
            >
              <SectionTitle section={section} />
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {entries.map(entry => {
                const on = isLocalYakuOn(entry.id, rule);
                const impossible =
                  rule.players === 3 &&
                  isLocalYakuId(entry.id) &&
                  localYakuTable[entry.id].yonmaOnly === true;
                return (
                  <YakuCard
                    key={entry.id}
                    entry={entry}
                    rule={rule}
                    footer={
                      <div className="flex flex-wrap gap-2 text-sm">
                        <span
                          className={
                            on
                              ? 'rounded-full bg-emerald-600 px-2 text-white'
                              : 'rounded-full bg-neutral-200 px-2 dark:bg-neutral-700'
                          }
                        >
                          {t(on ? 'settings.on' : 'settings.off')}
                        </span>
                        {impossible && (
                          <span>{t('rulebook.local-yaku-yonma-only')}</span>
                        )}
                      </div>
                    }
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
