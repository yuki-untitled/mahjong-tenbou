import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdCheck } from 'react-icons/md';
import { useStore } from '../contexts/store';
import { getResources } from '../lib/i18n';
import { Dropdown } from './ui/Dropdown';
import { SettingsGroup, SettingsSwitchRow } from './ui/SettingsList';
import { ThemeSwitcher } from './ui/ThemeSwitcher';
import { TileColorSwitcher } from './ui/TileColorSwitcher';

const languages = Object.keys(getResources());

export const AppearanceSettings: FC = () => {
  const [{ appConfig }, dispatch] = useStore();
  const [openLanguageMenu, setOpenLanguageMenu] = useState(false);
  const { t, i18n } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      <SettingsGroup heading={t('settings.language')} overflowVisible>
        <div className="p-3">
          <Dropdown
            id="language-button"
            label={
              <div className="flex items-baseline gap-2">
                <div>{t('locale:name')}</div>
                <div className="text-xs text-neutral-500">
                  {i18n.resolvedLanguage}
                </div>
              </div>
            }
            open={openLanguageMenu}
            onSetOpen={setOpenLanguageMenu}
          >
            <div className="flex flex-col py-1">
              {languages.map(lng => (
                <button
                  type="button"
                  key={lng}
                  className="group flex items-center gap-2 p-2 hover:bg-blue-500 hover:text-white"
                  onClick={() => {
                    i18n.changeLanguage(lng);
                    setOpenLanguageMenu(false);
                  }}
                >
                  <MdCheck
                    className={
                      lng === i18n.resolvedLanguage
                        ? 'visible text-blue-600 group-hover:text-white dark:text-blue-400'
                        : 'invisible'
                    }
                  />
                  <div className="flex items-baseline gap-2">
                    <div lang={lng}>
                      {i18n.exists('locale:name', { lng, fallbackLng: [] })
                        ? `${t('locale:name', { lng })}`
                        : '???'}
                    </div>
                    <div className="text-xs text-neutral-500 group-hover:text-neutral-300">
                      {lng}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </Dropdown>
        </div>
      </SettingsGroup>
      <SettingsGroup heading={t('settings.theme')}>
        <div className="p-3">
          <ThemeSwitcher />
        </div>
      </SettingsGroup>
      <SettingsGroup heading={t('settings.tile-color')}>
        <div className="p-3">
          <TileColorSwitcher />
        </div>
      </SettingsGroup>
      <SettingsGroup heading={t('settings.score')}>
        <SettingsSwitchRow
          label={t('settings.show-bazoro')}
          checked={appConfig.showBazoro}
          onChange={showBazoro =>
            dispatch({
              type: 'set-app-config',
              payload: { ...appConfig, showBazoro }
            })
          }
        />
      </SettingsGroup>
    </div>
  );
};
