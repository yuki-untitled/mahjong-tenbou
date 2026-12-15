import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import {
  type RulebookEntry,
  type RulebookPlayers,
  type RulebookSection,
  rulebookDescKey,
  rulebookFor,
  rulebookNameKey,
  rulebookReading
} from '../lib/rulebook';
import { RubyText } from './ui/RubyText';
import { SectionNav } from './ui/SectionNav';

const sectionId = (section: RulebookSection) => `rulebook-section-${section}`;

const noteClasses = 'text-sm text-neutral-600 dark:text-neutral-400';

/** 項目の名前。日本語のときは、読みにくい漢字の上にルビを付ける。 */
const EntryName: FC<{ entry: RulebookEntry; players: RulebookPlayers }> = ({
  entry,
  players
}) => {
  const { t } = useTranslation();
  const name = t(rulebookNameKey(entry, players));
  // 3 人のときに名前を差し替える項目（ダブロン・誤ポン）は、ルビがない。
  const reading =
    entry.name3 === true && players === 3
      ? undefined
      : rulebookReading(entry.id);
  return <RubyText name={name} reading={reading} />;
};

const RuleCard: FC<{
  entry: RulebookEntry;
  players: RulebookPlayers;
  honba: number;
}> = ({ entry, players, honba }) => {
  const { t } = useTranslation();
  return (
    <section
      data-rulebook={entry.id}
      className="flex flex-col gap-2 rounded-md bg-neutral-50 p-3 dark:bg-neutral-800"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-lg font-bold">
          <EntryName entry={entry} players={players} />
        </h3>
        {entry.badge !== undefined && (
          <div className="rounded-full bg-neutral-200 px-2 text-sm dark:bg-neutral-700">
            {t(`rulebook.badge.${entry.badge}`)}
          </div>
        )}
      </div>
      <p className="text-sm">{t(rulebookDescKey(entry, players), { honba })}</p>
    </section>
  );
};

/** ルールブックの「ルール」のタブ。点数計算で選んでいる人数に合わせて、内容を差し替える。 */
// 仕様: docs/spec/rulebook.md#ルールのタブ
export const RulebookRules: FC = () => {
  const [{ currentRule }] = useStore();
  const { t } = useTranslation();
  const players: RulebookPlayers = currentRule.players;
  const sections = rulebookFor(players);
  return (
    <div className="pb-20">
      <SectionNav
        label={t('header.rulebook')}
        anchorPrefix="rulebook-section-"
        items={sections.map(({ section }) => ({
          id: section,
          label: t(`rulebook.nav-label.${section}`)
        }))}
      />
      <div className="flex flex-col gap-4 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:container sm:mx-auto">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">{t('rulebook.tab-rules')}</h2>
          <div data-rulebook-players={players} className={noteClasses}>
            {t(players === 3 ? 'rulebook.players-3' : 'rulebook.players-4')}
          </div>
        </div>
        {sections.map(({ section, entries, examples }) => (
          <div key={section} className="flex flex-col gap-2">
            <h2
              id={sectionId(section)}
              className="scroll-mt-4 border-b border-neutral-300 pb-1 text-lg font-bold sm:scroll-mt-16 dark:border-neutral-600"
            >
              {t(`rulebook.section.${section}`)}
            </h2>
            {section === 'abortive' && (
              <div className={noteClasses}>
                <p>{t('rulebook.abortive-note-1')}</p>
                <p>{t('rulebook.abortive-note-2')}</p>
              </div>
            )}
            {section === 'penalty' && (
              <p className={noteClasses}>{t('rulebook.penalty-note')}</p>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {entries.map(entry => (
                <RuleCard
                  key={entry.id}
                  entry={entry}
                  players={players}
                  honba={currentRule.honbaBonus}
                />
              ))}
            </div>
            {examples.length > 0 && (
              <div className="flex flex-col gap-1">
                <h3 className="font-bold">{t('rulebook.examples-title')}</h3>
                <ul className="flex flex-col gap-1">
                  {examples.map(entry => (
                    <li
                      key={entry.id}
                      data-rulebook={entry.id}
                      className="rounded-md bg-neutral-50 px-3 py-2 text-sm dark:bg-neutral-800"
                    >
                      <span className="font-bold">
                        <EntryName entry={entry} players={players} />
                      </span>
                      {' — '}
                      {t(rulebookDescKey(entry, players))}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
