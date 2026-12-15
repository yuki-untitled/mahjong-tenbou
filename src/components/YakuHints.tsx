// 狙える役。点数計算の結果の欄で、向聴数・受け入れ・打牌候補の下に出す。
// 仕様: docs/spec/yaku-hints.md
import { type FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import { maxGlanceYakuHints, yakuHints } from '../lib/yaku-hints';

export const YakuHints: FC = () => {
  const { t } = useTranslation();
  const [{ currentRule, table, input }] = useStore();
  const hints = useMemo(
    () => yakuHints(input, table, currentRule),
    [input, table, currentRule]
  );
  return (
    <div data-yaku-hints className="flex flex-col gap-2">
      <div className="text-xl font-bold">{t('result.yaku-hints')}</div>
      {hints.length === 0 ? (
        <div className="italic text-neutral-500">
          {t('result.yaku-hints-none')}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {hints.map(h => (
            <div
              key={h.id}
              data-yaku-hint={h.id}
              className="flex items-center justify-between gap-2 rounded-md bg-white px-3 py-2 shadow dark:bg-black"
            >
              <div className="font-bold">{t(`yaku.${h.id}`)}</div>
              <div className="flex items-center gap-2 text-sm">
                <span>
                  {h.yakuman
                    ? t('result.yakuman')
                    : t('result.han', { count: h.han })}
                </span>
                <span
                  className={`rounded-full px-2 ${
                    h.shanten === 0
                      ? 'bg-emerald-600 text-white'
                      : 'bg-neutral-200 dark:bg-neutral-700'
                  }`}
                >
                  {h.shanten === 0
                    ? t('result.tempai')
                    : t('result.shanten', { count: h.shanten })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** 結果が隠れているときの帯に出す、狙える役のチップ（上位 3 件）。 */
// 仕様: docs/spec/yaku-hints.md#結果が隠れているときの帯
export const YakuHintChips: FC = () => {
  const { t } = useTranslation();
  const [{ currentRule, table, input }] = useStore();
  const hints = useMemo(
    () => yakuHints(input, table, currentRule).slice(0, maxGlanceYakuHints),
    [input, table, currentRule]
  );
  if (hints.length === 0) return null;
  return (
    <div data-yaku-hint-chips className="flex flex-wrap items-center gap-1">
      <span className="shrink-0 text-sm font-bold">
        {t('result.yaku-hints')}
      </span>
      {hints.map(h => (
        <span
          key={h.id}
          data-yaku-hint-chip={h.id}
          className="flex overflow-hidden rounded-full border border-neutral-100 text-sm dark:border-neutral-800"
        >
          <span className="bg-neutral-200 px-2 dark:bg-neutral-700">
            {t(`yaku.${h.id}`)}
          </span>
          <span
            className={`px-2 ${
              h.shanten === 0
                ? 'bg-emerald-600 text-white'
                : 'bg-neutral-300 dark:bg-neutral-600'
            }`}
          >
            {h.shanten === 0
              ? t('result.tempai')
              : t('result.shanten', { count: h.shanten })}
          </span>
        </span>
      ))}
    </div>
  );
};
