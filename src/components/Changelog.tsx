import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import changelogMarkdown from '../../CHANGELOG.md?raw';
import {
  type ChangelogEntry,
  type ChangelogItem,
  type Inline,
  parseChangelog
} from '../lib/changelog';

const entries = parseChangelog(changelogMarkdown);

const InlineText: FC<{ inlines: Inline[] }> = ({ inlines }) => (
  <>
    {inlines.map((n, i) => {
      const key = `${i}-${n.type}`;
      switch (n.type) {
        case 'text':
          return <span key={key}>{n.text}</span>;
        case 'bold':
          return <b key={key}>{n.text}</b>;
        case 'code':
          return (
            <code
              key={key}
              className="rounded bg-neutral-200 px-1 font-mono text-[0.9em] dark:bg-neutral-700"
            >
              {n.text}
            </code>
          );
        case 'link':
          return (
            <a
              key={key}
              href={n.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 transition hover:text-blue-500 dark:text-blue-300 hover:dark:text-blue-500"
            >
              {n.text}
            </a>
          );
      }
    })}
  </>
);

const Items: FC<{ items: ChangelogItem[] }> = ({ items }) => (
  <ul className="ml-5 flex list-disc flex-col gap-1">
    {items.map((item, i) => (
      <li key={`${i}-${item.inlines.length}`}>
        <InlineText inlines={item.inlines} />
        {item.children.length > 0 && (
          <div className="mt-1">
            <Items items={item.children} />
          </div>
        )}
      </li>
    ))}
  </ul>
);

const Entry: FC<{ entry: ChangelogEntry; open: boolean }> = ({
  entry,
  open
}) => (
  <details
    data-changelog-entry={entry.version}
    open={open}
    className="overflow-hidden rounded-xl bg-white shadow-sm dark:bg-neutral-800"
  >
    <summary className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
      <span className="font-bold">{entry.version}</span>
      <span className="text-sm text-neutral-600 dark:text-neutral-400">
        {entry.date}
      </span>
    </summary>
    <div className="flex flex-col gap-2 border-t border-neutral-200 p-3 text-sm dark:border-neutral-700">
      {entry.paragraphs.map((p, i) => (
        <p key={`${i}-${p.length}`}>
          <InlineText inlines={p} />
        </p>
      ))}
      <Items items={entry.items} />
    </div>
  </details>
);

/**
 * 更新履歴。CHANGELOG.md の内容を、新しい版から順に、版ごとに開閉できる形で表示する。
 * 最新の版だけ、開いた状態で表示する。
 */
// 仕様: docs/spec/changelog.md
export const Changelog: FC = () => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2" data-changelog>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        {t('settings.changelog-note')}
      </p>
      {entries.map((entry, i) => (
        <Entry key={entry.title} entry={entry} open={i === 0} />
      ))}
    </div>
  );
};
