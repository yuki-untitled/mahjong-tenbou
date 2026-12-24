// 狙える役。点数計算の結果の欄で、向聴数・受け入れ・打牌候補の下に出す。
// 仕様: docs/spec/yaku-hints.md
import { type FC, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import { useIsDark } from '../hooks/theme';
import { isLocalYakuId } from '../lib/local-yaku';
import {
  type YakuHint,
  maxGlanceYakuHints,
  yakuHints
} from '../lib/yaku-hints';
import { yakuListEntries } from '../lib/yaku-list';
import { YakuCard } from './YakuReference';

/**
 * 狙える役の説明の窓。役一覧のその役のカードを、今のルールで表示する。
 * 場風牌と自風牌が同じ牌（連風牌）のときは、場風牌と自風牌の 2 枚。
 * 帯は、ぼかしの背景で固定の位置の基準になるため、窓は画面の最上位（body の直下）に出す。
 * そのため、夜の深海の色は、窓の外側で指定し直す。
 * 見出しと閉じるボタンはなく、窓の外のタップ・Escape で閉じる。
 */
// 仕様: docs/spec/yaku-hints.md#役の説明の窓
const YakuHintDetail: FC<{ id: string; onClose: () => void }> = ({
  id,
  onClose
}) => {
  const { t } = useTranslation();
  const [{ currentRule, table }] = useStore();
  const isDark = useIsDark();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const ids =
    id === 'field-wind' && table.round === table.seat
      ? ['field-wind', 'seat-wind']
      : [id];
  return createPortal(
    <div className={isDark ? 'dark' : ''}>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
        onClick={onClose}
        onKeyDown={() => void 0}
        role="presentation"
      >
        <div
          data-yaku-hint-detail
          className="flex max-h-full w-full max-w-md flex-col gap-2 overflow-y-auto rounded-3xl bg-neutral-100 p-2 text-neutral-900 shadow-xl dark:bg-neutral-900 dark:text-neutral-100"
          onClick={e => e.stopPropagation()}
          onKeyDown={() => void 0}
          // biome-ignore lint/a11y/useSemanticElements: 独自の重ね表示にするため
          role="dialog"
          aria-modal="true"
          aria-label={t('result.yaku-hints')}
        >
          {ids.map(i => {
            const entry = yakuListEntries.find(e => e.id === i);
            return entry === undefined ? null : (
              <YakuCard
                key={i}
                entry={entry}
                rule={currentRule}
                rounded="rounded-2xl"
              />
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
};

/** 狙える役の行の並び。 */
const HintRows: FC<{
  hints: YakuHint[];
  onSelect: (id: string) => void;
}> = ({ hints, onSelect }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1">
      {hints.map(h => (
        <button
          type="button"
          key={h.id}
          data-yaku-hint={h.id}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md bg-white px-3 py-2 text-left shadow transition active:bg-neutral-200 dark:bg-black dark:active:bg-neutral-700"
          onClick={() => onSelect(h.id)}
        >
          <div className="font-bold">{t(`yaku.${h.id}`)}</div>
          <div className="flex items-center gap-2 text-sm">
            <span>
              {h.yakuman
                ? t(h.double ? 'result.double-yakuman' : 'result.yakuman')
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
              {' · '}
              {t('result.yaku-hints-tiles', { count: h.tiles })}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
};

export const YakuHints: FC = () => {
  const { t } = useTranslation();
  const [detail, setDetail] = useState<string | null>(null);
  const [{ currentRule, table, input }] = useStore();
  const hints = useMemo(
    () => yakuHints(input, table, currentRule),
    [input, table, currentRule]
  );
  // 仕様: docs/spec/yaku-hints.md#ローカル役
  const localHints = hints.filter(h => isLocalYakuId(h.id));
  return (
    <div data-yaku-hints className="flex flex-col gap-2">
      <div className="text-xl font-bold">{t('result.yaku-hints')}</div>
      {hints.length === 0 ? (
        <div className="italic text-neutral-500">
          {t('result.yaku-hints-none')}
        </div>
      ) : (
        <HintRows
          hints={hints.filter(h => !isLocalYakuId(h.id))}
          onSelect={setDetail}
        />
      )}
      {localHints.length > 0 && (
        <>
          <div className="text-xl font-bold">
            {t('result.yaku-hints-local')}
          </div>
          <HintRows hints={localHints} onSelect={setDetail} />
        </>
      )}
      {detail !== null && (
        <YakuHintDetail id={detail} onClose={() => setDetail(null)} />
      )}
    </div>
  );
};

/** 結果が隠れているときの帯に出す、狙える役のチップ（上位 3 件）。 */
// 仕様: docs/spec/yaku-hints.md#結果が隠れているときの帯
export const YakuHintChips: FC = () => {
  const { t } = useTranslation();
  const [detail, setDetail] = useState<string | null>(null);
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
        <button
          type="button"
          key={h.id}
          data-yaku-hint-chip={h.id}
          className="mx-0.5 flex min-h-8 items-stretch overflow-hidden rounded-full border border-neutral-100 text-sm transition active:opacity-60 dark:border-neutral-800"
          onClick={() => setDetail(h.id)}
        >
          <span className="flex items-center bg-neutral-200 px-2 dark:bg-neutral-700">
            {t(`yaku.${h.id}`)}
          </span>
          <span
            className={`flex items-center px-2 ${
              h.shanten === 0
                ? 'bg-emerald-600 text-white'
                : 'bg-neutral-300 dark:bg-neutral-600'
            }`}
          >
            {h.shanten === 0
              ? t('result.tempai')
              : t('result.shanten', { count: h.shanten })}
            {' · '}
            {t('result.yaku-hints-tiles', { count: h.tiles })}
          </span>
        </button>
      ))}
      {detail !== null && (
        <YakuHintDetail id={detail} onClose={() => setDetail(null)} />
      )}
    </div>
  );
};
