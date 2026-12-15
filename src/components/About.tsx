import type { FC } from 'react';
import type React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { FaGithub } from 'react-icons/fa';
import { MdHelp, MdUpdate } from 'react-icons/md';
import packageJSON from '../../package.json';
import { useUpdateAvailable } from '../hooks/update';

declare global {
  const COMMIT_HASH: string;
}

const Link: FC<{ href: string; children?: React.ReactNode }> = ({
  href,
  children
}) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="text-blue-700 transition hover:text-blue-500 dark:text-blue-300 hover:dark:text-blue-500"
  >
    {children}
  </a>
);

export const About: FC = () => {
  const { t, i18n } = useTranslation();
  const updateAvailable = useUpdateAvailable();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col">
        <h1 className="text-4xl font-bold">{t('header.title')}</h1>
        <div className="flex items-baseline gap-4">
          <h2 className="text-xl text-neutral-700 dark:text-neutral-300">
            {packageJSON.version}
          </h2>
          <h3 className="truncate font-mono text-sm text-neutral-600 dark:text-neutral-400">
            {COMMIT_HASH}
          </h3>
        </div>
      </div>
      {/* 幅 640px 未満では、ヘッダーがないので、更新ボタンをここに置く。仕様: docs/spec/toolbar.md#ヘッダー */}
      {updateAvailable && (
        <button
          type="button"
          className="flex w-fit items-center gap-2 rounded bg-emerald-600 px-3 py-1.5 text-white transition hover:bg-emerald-500 sm:hidden"
          onClick={() => location.reload()}
        >
          <MdUpdate size="1.8rem" />
          {t('header.update')}
        </button>
      )}
      <div className="flex flex-wrap gap-4">
        <Link href="https://github.com/yuki-untitled/mahjong-tenbou">
          <div className="flex items-center gap-2">
            <FaGithub size="1.8rem" />
            GitHub
          </div>
        </Link>
        {/* 幅 640px 未満では、ヘッダーにヘルプがない。仕様: docs/spec/toolbar.md#ヘッダー */}
        <Link href="https://github.com/yuki-untitled/mahjong-tenbou/blob/main/docs/how-to-use.md">
          <div className="flex items-center gap-2">
            <MdHelp size="1.8rem" />
            {t('header.help')}
          </div>
        </Link>
      </div>
      {/* 著作権・ライセンス・出典は、フッターではなく、ここに表示する。仕様: docs/spec/credits.md#表示 */}
      <p>
        &copy; <Link href="https://livewing.net/">livewing.net</Link>,{' '}
        <Link href="https://irulog.me/">irulog.me</Link>
      </p>
      <p>
        <Trans i18n={i18n} i18nKey="about.license">
          {''}
          <Link href="https://github.com/yuki-untitled/mahjong-tenbou/blob/main/LICENSE" />
        </Trans>
      </p>
      <p>
        <Trans i18n={i18n} i18nKey="about.credit">
          {''}
          <Link href="https://github.com/FluffyStuff/riichi-mahjong-tiles" />
          <Link href="https://github.com/FluffyStuff/riichi-mahjong-tiles/blob/master/LICENSE.md" />
        </Trans>
      </p>
    </div>
  );
};
