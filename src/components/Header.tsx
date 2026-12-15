import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MdGroups,
  MdHelp,
  MdListAlt,
  MdSettings,
  MdTableView,
  MdUpdate
} from 'react-icons/md';
import { useStore } from '../contexts/store';
import { useUpdateAvailable } from '../hooks/update';

const buttonClasses = {
  default: 'flex items-center gap-1 p-1 hover:bg-blue-500 rounded transition',
  active:
    'flex items-center gap-1 p-1 bg-blue-500 hover:bg-blue-400 rounded transition'
} as const;

export const Header: FC = () => {
  const showUpdateButton = useUpdateAvailable();
  const { t } = useTranslation();
  const [{ currentScreen }, dispatch] = useStore();
  return (
    // 幅 640px 未満では、ヘッダーを表示しない。仕様: docs/spec/toolbar.md#ヘッダー
    <header className="sticky top-0 z-30 hidden h-12 sm:flex items-center justify-between bg-blue-600 p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] text-white">
      <button
        type="button"
        disabled={currentScreen === 'main'}
        className="overflow-hidden"
        onClick={() =>
          dispatch({ type: 'set-current-screen', payload: 'main' })
        }
      >
        <h1 className="truncate text-2xl">{t('header.title')}</h1>
      </button>
      <div className="flex items-center gap-1">
        {showUpdateButton && (
          <button
            type="button"
            className="flex items-center gap-1 rounded bg-emerald-600 p-1 transition hover:bg-emerald-500"
            onClick={() => location.reload()}
          >
            <MdUpdate size="1.8rem" />
            <div>{t('header.update')}</div>
          </button>
        )}
        <div className="flex items-center gap-1">
          <a
            href="https://github.com/yuki-untitled/mahjong-tenbou/blob/main/docs/how-to-use.md"
            target="_blank"
            rel="noreferrer"
            className={buttonClasses.default}
          >
            <MdHelp size="1.8rem" />
            <div className="hidden sm:block">{t('header.help')}</div>
          </a>
          <button
            type="button"
            className={
              currentScreen === 'room'
                ? buttonClasses.active
                : buttonClasses.default
            }
            onClick={() =>
              dispatch({
                type: 'set-current-screen',
                payload: currentScreen === 'room' ? 'main' : 'room'
              })
            }
          >
            <MdGroups size="1.8rem" />
            <div className="hidden sm:block">{t('header.room')}</div>
          </button>
          <button
            type="button"
            className={
              currentScreen === 'scoring-table'
                ? buttonClasses.active
                : buttonClasses.default
            }
            onClick={() =>
              dispatch({
                type: 'set-current-screen',
                payload:
                  currentScreen === 'scoring-table' ? 'main' : 'scoring-table'
              })
            }
          >
            <MdTableView size="1.8rem" />
            <div className="hidden sm:block">{t('header.scoring-table')}</div>
          </button>
          <button
            type="button"
            className={
              currentScreen === 'yaku-list'
                ? buttonClasses.active
                : buttonClasses.default
            }
            onClick={() =>
              dispatch({
                type: 'set-current-screen',
                payload: currentScreen === 'yaku-list' ? 'main' : 'yaku-list'
              })
            }
          >
            <MdListAlt size="1.8rem" />
            <div className="hidden sm:block">{t('header.yaku-list')}</div>
          </button>
          <button
            type="button"
            className={
              currentScreen === 'settings'
                ? buttonClasses.active
                : buttonClasses.default
            }
            onClick={() =>
              dispatch({
                type: 'set-current-screen',
                payload: currentScreen === 'settings' ? 'main' : 'settings'
              })
            }
          >
            <MdSettings size="1.8rem" />
            <div className="hidden sm:block">{t('header.settings')}</div>
          </button>
        </div>
      </div>
    </header>
  );
};
