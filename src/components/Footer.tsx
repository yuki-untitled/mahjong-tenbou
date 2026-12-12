import type React from 'react';
import type { FC } from 'react';
import { Trans, useTranslation } from 'react-i18next';

const Link: FC<{ href: string; children?: React.ReactNode }> = ({
  href,
  children
}) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="text-neutral-900 transition hover:text-blue-700 hover:underline dark:text-neutral-100 dark:hover:text-blue-300"
  >
    {children}
  </a>
);

export const Footer: FC = () => {
  const { i18n } = useTranslation();
  return (
    <footer className="flex flex-col gap-2 bg-neutral-300 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pb-[calc(max(0.5rem,env(safe-area-inset-bottom))+4.75rem)] pl-[max(0.5rem,env(safe-area-inset-left))] text-xs text-neutral-700 transition sm:pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:bg-neutral-700 dark:text-neutral-300">
      <p>
        &copy; <Link href="https://livewing.net/">livewing.net</Link>,{' '}
        <Link href="https://irulog.me/">irulog.me</Link>
      </p>
      <p>
        <Trans i18n={i18n} i18nKey="footer.license">
          {''}
          <Link href="https://github.com/yuki-untitled/mahjong-tenbou/blob/main/LICENSE" />
        </Trans>
      </p>
      <p>
        <Trans i18n={i18n} i18nKey="footer.credit">
          {''}
          <Link href="https://github.com/FluffyStuff/riichi-mahjong-tiles" />
          <Link href="https://github.com/FluffyStuff/riichi-mahjong-tiles/blob/master/LICENSE.md" />
        </Trans>
      </p>
    </footer>
  );
};
