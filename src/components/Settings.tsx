import type { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { IconType } from 'react-icons';
import { IoMdDesktop } from 'react-icons/io';
import {
  MdArrowBackIosNew,
  MdChecklist,
  MdHistory,
  MdInfo,
  MdUpdate
} from 'react-icons/md';
import packageJSON from '../../package.json';
import { useStore } from '../contexts/store';
import { useUpdateAvailable } from '../hooks/update';
import { findRuleName } from '../lib/rule';
import type { SettingsPage } from '../lib/store/state';
import { About } from './About';
import { AppearanceSettings } from './AppearanceSettings';
import { Changelog } from './Changelog';
import { DefaultRulePage } from './DefaultRulePage';
import { ProfileSettings } from './ProfileSettings';
import { RuleSettings } from './RuleSettings';
import { Avatar } from './ui/Avatar';
import { SettingsGroup, SettingsRow } from './ui/SettingsList';

type Section = 'profile' | 'rule' | 'appearance' | 'about' | 'changelog';
/** 一覧の行。プロフィールは、行ではなく、先頭の丸いアイコンで表す。 */
const sections: { id: Exclude<Section, 'profile'>; icon: IconType }[] = [
  { id: 'rule', icon: MdChecklist },
  { id: 'appearance', icon: IoMdDesktop },
  { id: 'about', icon: MdInfo },
  { id: 'changelog', icon: MdHistory }
];

/** 開いている画面が属する、一覧の行。 */
const sectionOf = (page: SettingsPage): Section =>
  page === 'list' || page === 'default-4' || page === 'default-3'
    ? 'rule'
    : page;

/**
 * 設定画面。一覧と、その先の詳細の 2 段で構成する。
 * 幅 640px 未満は 1 画面ずつ切り替え、640px 以上は左に一覧・右に詳細を並べる。
 */
// 仕様: docs/spec/settings.md
export const Settings: FC = () => {
  const [
    { currentSettingsPage: page, currentRule, savedRules, profile },
    dispatch
  ] = useStore();
  const { t } = useTranslation();
  const updateAvailable = useUpdateAvailable();
  const isList = page === 'list';
  const section = sectionOf(page);
  const isChoice = page === 'default-4' || page === 'default-3';

  const values: Record<Exclude<Section, 'profile'>, ReactNode> = {
    rule: findRuleName(savedRules, currentRule) ?? t('settings.untitled-rule'),
    appearance: t('locale:name'),
    about: undefined,
    changelog: packageJSON.version
  };
  const go = (payload: SettingsPage) =>
    dispatch({ type: 'set-current-settings-page', payload });

  return (
    <div className="flex flex-col gap-3 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:container sm:mx-auto sm:flex-row sm:gap-8">
      <div
        data-settings-pane="list"
        className={`${isList ? 'flex' : 'hidden'} flex-col gap-3 sm:flex sm:w-72 sm:shrink-0`}
      >
        {/* アプリ名。640px 以上はヘッダーに出る。仕様: docs/spec/settings.md#構成 */}
        <h1
          data-settings-title
          className="text-center font-bold text-2xl sm:hidden"
        >
          {t('header.title')}
        </h1>
        {/* 仕様: docs/spec/profile.md#設定の一覧 */}
        <button
          type="button"
          data-settings-row="section-profile"
          aria-current={section === 'profile' ? 'true' : undefined}
          className={`flex w-full flex-col items-center gap-2 rounded-xl p-4 shadow-sm transition hover:bg-neutral-100 dark:hover:bg-neutral-700 ${section === 'profile' ? 'bg-blue-100 dark:bg-blue-900' : 'bg-white dark:bg-neutral-800'}`}
          onClick={() => go('profile')}
        >
          <Avatar name={profile.name} icon={profile.icon} size="5rem" />
          <span className="max-w-full truncate font-bold">
            {profile.name === '' ? t('profile.set') : profile.name}
          </span>
        </button>
        <SettingsGroup>
          {sections.map(item => (
            <SettingsRow
              key={item.id}
              id={`section-${item.id}`}
              icon={<item.icon />}
              label={t(`settings.${item.id}`)}
              value={values[item.id]}
              chevron
              active={section === item.id}
              onClick={() => go(item.id)}
            />
          ))}
        </SettingsGroup>
      </div>
      <div
        data-settings-pane="detail"
        className={`${isList ? 'hidden' : 'flex'} flex-col gap-3 sm:flex sm:min-w-0 sm:flex-1`}
      >
        <div className="flex min-h-11 items-center gap-2">
          <button
            type="button"
            data-settings-back
            className={`flex min-h-11 items-center gap-1 rounded-lg pr-3 text-blue-700 transition active:opacity-60 dark:text-blue-300 ${isChoice ? '' : 'sm:hidden'}`}
            onClick={() => go(isChoice ? 'rule' : 'list')}
          >
            <MdArrowBackIosNew />
            {t('settings.back')}
          </button>
          <h1 className="flex-1 truncate text-xl font-bold">
            {isChoice
              ? t(
                  `settings.${page === 'default-4' ? 'default-4' : 'default-3'}`
                )
              : t(`settings.${section}`)}
          </h1>
        </div>
        {page === 'profile' && <ProfileSettings />}
        {(page === 'rule' || page === 'list') && <RuleSettings />}
        {page === 'default-4' && <DefaultRulePage players={4} />}
        {page === 'default-3' && <DefaultRulePage players={3} />}
        {page === 'appearance' && <AppearanceSettings />}
        {page === 'about' && <About />}
        {page === 'changelog' && <Changelog />}
      </div>
      {/* 新しい版があるときは、設定を開いてすぐ更新できる。ツールバーのすぐ上に固定する。640px 以上はヘッダーにボタンがある。
          仕様: docs/spec/settings.md#構成 */}
      {updateAvailable && (
        <>
          {/* 固定したボタンに、一覧や詳細の最後が隠れないための余白 */}
          <div aria-hidden className="h-14 sm:hidden" />
          <div
            data-update-bar
            className="fixed right-[max(var(--toolbar-gap),env(safe-area-inset-right))] bottom-[calc(var(--toolbar-gap)+var(--toolbar-height)+0.5rem)] left-[max(var(--toolbar-gap),env(safe-area-inset-left))] z-20 mx-auto max-w-md sm:hidden"
          >
            <button
              type="button"
              className="flex min-h-11 w-full items-center gap-3 rounded-2xl bg-emerald-600 px-4 py-2 text-left text-white shadow-lg transition active:opacity-70"
              onClick={() => location.reload()}
            >
              <MdUpdate className="shrink-0 text-2xl" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-bold">{t('header.update')}</span>
                <span className="text-xs">{t('settings.update-caption')}</span>
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
