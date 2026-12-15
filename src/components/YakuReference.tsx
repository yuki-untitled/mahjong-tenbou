import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import type { Rule } from '../lib/rule';
import type { Tile } from '../lib/tile';
import {
  type HanSpec,
  type YakuListEntry,
  type YakuListSection,
  descriptionKeys,
  exampleTiles,
  yakuListFor,
  yakuNameKey
} from '../lib/yaku-list';
import { Tile as TileImage } from './tile';

/** 例の牌 1 枚の最大の幅。幅が足りないときは、行全体が収まるように縮む。 */
const TileBox: FC<{ tile: Tile; hora?: boolean }> = ({
  tile,
  hora = false
}) => (
  <div
    className={
      hora
        ? 'flex min-w-0 max-w-9 flex-1 rounded-sm ring-2 ring-blue-500 ring-offset-1 ring-offset-neutral-50 dark:ring-offset-neutral-800'
        : 'flex min-w-0 max-w-9 flex-1'
    }
  >
    <TileImage tile={tile} />
  </div>
);

/** 和了形の例。手牌と和了牌の行、副露の行。 */
// 仕様: docs/spec/yaku-list.md#牌の例
const Example: FC<{ entry: YakuListEntry & { example: object } }> = ({
  entry
}) => {
  const { t } = useTranslation();
  const { example } = entry as Required<YakuListEntry>;
  const { hand, melds, hora } = exampleTiles(example);
  return (
    <div className="flex flex-col gap-1">
      <div className="text-xs text-neutral-500 dark:text-neutral-400">
        {t(
          example.by === 'tsumo'
            ? 'yaku-list.example-tsumo'
            : 'yaku-list.example'
        )}
      </div>
      <div className="flex items-end">
        {hand.map((tile, i) => (
          <TileBox key={i} tile={tile} />
        ))}
        <div className="w-2 shrink-0" />
        <TileBox tile={hora} hora />
      </div>
      {melds.length > 0 && (
        <div className="flex items-end">
          {melds.map((meld, i) => (
            <div key={i} className="flex min-w-0 flex-1 gap-0 pr-2">
              {meld.map((tile, j) => (
                <TileBox key={j} tile={tile} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const useHanText = () => {
  const { t } = useTranslation();
  const yakumanText = (rule: Rule, double?: keyof Rule) =>
    t(
      double !== undefined && rule[double] === true
        ? 'result.double-yakuman'
        : 'result.yakuman'
    );
  return (spec: HanSpec, rule: Rule): string => {
    switch (spec.kind) {
      case 'fixed':
        return t('result.han', { count: spec.han });
      case 'kui':
        return t('yaku-list.han-kui', {
          menzen: spec.menzen,
          open: spec.open
        });
      case 'menzen-only':
        return t('yaku-list.han-menzen-only', { count: spec.han });
      case 'per-tile':
        return t('yaku-list.han-per-tile');
      case 'yakuman':
        return yakumanText(rule, spec.double);
      case 'ryuiso':
        return t('yaku-list.ryuiso-han', {
          a: yakumanText(rule, 'noHatsuRyuisoDoubleYakuman'),
          b: t('result.yakuman')
        });
    }
  };
};

const YakuCard: FC<{ entry: YakuListEntry; rule: Rule }> = ({
  entry,
  rule
}) => {
  const { t } = useTranslation();
  const hanText = useHanText();
  const yakuman = entry.section === 'yakuman';
  return (
    <section
      data-yaku={entry.id}
      className="flex flex-col gap-2 rounded-md bg-neutral-50 p-3 dark:bg-neutral-800"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-lg font-bold">{t(yakuNameKey(entry.id))}</h3>
        <div
          className={
            yakuman
              ? 'rounded-full bg-purple-600 px-2 text-sm text-white'
              : 'rounded-full bg-neutral-200 px-2 text-sm dark:bg-neutral-700'
          }
        >
          {hanText(entry.han, rule)}
        </div>
      </div>
      <p className="text-sm">
        {descriptionKeys(entry.id, rule)
          .map(k => t(k))
          .join(' ')}
      </p>
      {entry.example !== undefined && (
        <Example entry={entry as YakuListEntry & { example: object }} />
      )}
    </section>
  );
};

const SectionTitle: FC<{ section: YakuListSection }> = ({ section }) => {
  const { t } = useTranslation();
  switch (section) {
    case 'han-1':
      return t('result.han', { count: 1 });
    case 'han-2':
      return t('result.han', { count: 2 });
    case 'han-3':
      return t('result.han', { count: 3 });
    case 'han-6':
      return t('result.han', { count: 6 });
    case 'yakuman':
      return t('result.yakuman');
    case 'dora':
      return t('yaku-list.section-dora');
  }
};

/** 現在のルールの要約（人数・オープン立直・役満の複合・数え役満）。 */
// 仕様: docs/spec/yaku-list.md#ルールで変わる表示
const RuleSummary: FC<{ rule: Rule }> = ({ rule }) => {
  const { t } = useTranslation();
  return (
    <div className="text-sm text-neutral-600 dark:text-neutral-400">
      {[
        t('yaku-list.summary-players', { count: rule.players }),
        t(
          rule.openRiichi
            ? 'yaku-list.summary-open-riichi-on'
            : 'yaku-list.summary-open-riichi-off'
        ),
        t(
          rule.multipleYakuman
            ? 'yaku-list.multiple-on'
            : 'yaku-list.multiple-off'
        ),
        t(
          rule.accumlatedYakuman
            ? 'yaku-list.accumlated-on'
            : 'yaku-list.accumlated-off',
          { count: 13 }
        )
      ].join(' · ')}
    </div>
  );
};

/** 飜数ボタンを押したときの移動先の見出しの id */
const sectionId = (section: YakuListSection) => `yaku-section-${section}`;

/** 見出しへ移動する。動きを減らす設定のときは、アニメーションなしで移動する。 */
// 仕様: docs/spec/yaku-list.md#飜数ボタン見出しへの移動
const scrollToSection = (section: YakuListSection) => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document
    .getElementById(sectionId(section))
    ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
};

/** 画面の下端（幅 640px 未満では、ツールバーの真上）に固定する、見出しへ移動するボタンの行。 */
// 仕様: docs/spec/yaku-list.md#飜数ボタン見出しへの移動
const SectionNav: FC<{ sections: YakuListSection[] }> = ({ sections }) => {
  const { t } = useTranslation();
  return (
    <nav
      data-yaku-nav
      aria-label={t('header.yaku-list')}
      className="pointer-events-none fixed right-[max(var(--toolbar-gap),env(safe-area-inset-right))] bottom-[calc(var(--toolbar-gap)+var(--toolbar-height)+0.5rem)] left-[max(var(--toolbar-gap),env(safe-area-inset-left))] z-20 mx-auto max-w-md sm:right-0 sm:bottom-[max(0.5rem,env(safe-area-inset-bottom))] sm:left-0 sm:max-w-none"
    >
      {/* 板の背景。ボタンは、板の中で左右の中央に寄せる。収まらないときだけ、左端から並べて横にスクロールする。 */}
      <div className="pointer-events-auto mx-auto w-full rounded-full border border-white/60 bg-white/70 p-1.5 shadow-[0_8px_32px_rgba(2,11,24,0.22)] backdrop-blur-xl sm:w-fit sm:max-w-[calc(100%-2rem)] dark:border-white/15 dark:bg-neutral-900/70 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
        <div className="mx-auto flex w-fit max-w-full gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sections.map(section => (
            <button
              key={section}
              type="button"
              className="h-8 shrink-0 rounded-full bg-neutral-200 px-3 text-sm font-semibold transition hover:bg-neutral-300 active:bg-neutral-400 dark:bg-neutral-700 dark:hover:bg-neutral-600 dark:active:bg-neutral-500"
              onClick={() => scrollToSection(section)}
            >
              <SectionTitle section={section} />
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
};

/** 役一覧の画面。現在のルールに合わせた、役の名前・飜数・説明・牌の例。 */
// 仕様: docs/spec/yaku-list.md
export const YakuReference: FC = () => {
  const [{ currentRule: rule }] = useStore();
  const { t } = useTranslation();
  const list = yakuListFor(rule);
  return (
    <div className="pb-20">
      <SectionNav
        sections={list.filter(s => s.entries.length > 0).map(s => s.section)}
      />
      <div className="flex flex-col gap-4 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:container sm:mx-auto">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">{t('header.yaku-list')}</h2>
          <RuleSummary rule={rule} />
        </div>
        {list.map(({ section, entries }) => (
          <div key={section} className="flex flex-col gap-2">
            <h2
              id={sectionId(section)}
              className="scroll-mt-4 border-b border-neutral-300 pb-1 text-lg font-bold sm:scroll-mt-16 dark:border-neutral-600"
            >
              <SectionTitle section={section} />
            </h2>
            {section === 'yakuman' && (
              <div className="text-sm text-neutral-600 dark:text-neutral-400">
                {t(
                  rule.multipleYakuman
                    ? 'yaku-list.multiple-on'
                    : 'yaku-list.multiple-off'
                )}
                {' · '}
                {t(
                  rule.accumlatedYakuman
                    ? 'yaku-list.accumlated-on'
                    : 'yaku-list.accumlated-off',
                  { count: 13 }
                )}
              </div>
            )}
            {section === 'dora' && (
              <div className="text-sm text-neutral-600 dark:text-neutral-400">
                {t('yaku-list.dora-note')}
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {entries.map(entry => (
                <YakuCard key={entry.id} entry={entry} rule={rule} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
