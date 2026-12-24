import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MdCheck,
  MdDelete,
  MdMenu,
  MdSave,
  MdStarBorder
} from 'react-icons/md';
import { useStore } from '../contexts/store';
import { findRuleName, resolveDefaultRule, rulesForPlayers } from '../lib/rule';
import { Button } from './ui/Button';
import { DefaultBadge } from './ui/DefaultBadge';
import { Dropdown } from './ui/Dropdown';
import { PlayersBadge } from './ui/PlayersBadge';
import { RuleEditor } from './ui/RuleEditor';
import { SettingsGroup, SettingsRow } from './ui/SettingsList';

export const RuleSettings: FC = () => {
  const [{ currentRule, savedRules, defaultRuleNames }, dispatch] = useStore();
  const [openPresetMenu, setOpenPresetMenu] = useState(false);
  const [newRuleName, setNewRuleName] = useState('');
  const [saving, setSaving] = useState(false);
  const name = newRuleName.trim();
  const { t } = useTranslation();

  const ruleName = findRuleName(savedRules, currentRule);
  // 現在の人数のルールだけを並べる。仕様: docs/spec/rule-select.md#設定画面のプリセットメニュー
  const rules = rulesForPlayers(savedRules, currentRule.players);
  const defaultName = resolveDefaultRule(
    savedRules,
    defaultRuleNames,
    currentRule.players
  ).name;
  const untitled = t('settings.untitled-rule');

  return (
    <div className="flex flex-col gap-4">
      {/* 保存済みルール。メニューが開くので、カードの外にはみ出せるようにする。仕様: docs/spec/settings.md#各詳細の内容 */}
      <section className="flex flex-col gap-1">
        <h2 className="px-3 text-xs font-bold text-neutral-600 uppercase dark:text-neutral-400">
          {t('settings.group-saved')}
        </h2>
        <div className="flex flex-col gap-2 rounded-xl bg-white p-3 shadow-sm dark:bg-neutral-800">
          <div className="text-sm text-neutral-600 dark:text-neutral-400">
            {t('settings.current-rule')}
          </div>
          <Dropdown
            fullWidth
            label={
              <div className="flex flex-1 items-center gap-2 truncate p-1 font-bold">
                <MdMenu className="shrink-0" />
                <span className="truncate" title={ruleName ?? untitled}>
                  {ruleName ?? untitled}
                </span>
              </div>
            }
            open={openPresetMenu}
            onSetOpen={setOpenPresetMenu}
          >
            <div className="flex flex-col py-1">
              {rules.length === 0 && (
                <div className="flex items-center gap-2 p-2">
                  <MdCheck className="invisible" />
                  <div className="select-none text-neutral-500">
                    {t('settings.empty')}
                  </div>
                </div>
              )}
              {rules.map(([name, rule]) => (
                <div key={name} className="flex">
                  <button
                    type="button"
                    className="group peer flex flex-1 items-center gap-2 overflow-hidden p-2 hover:bg-blue-500 hover:text-white"
                    onClick={() => {
                      dispatch({ type: 'set-current-rule', payload: rule });
                      setOpenPresetMenu(false);
                    }}
                  >
                    <MdCheck
                      className={
                        name === ruleName
                          ? 'visible text-blue-600 group-hover:text-white dark:text-blue-400'
                          : 'invisible'
                      }
                    />
                    <div className="flex-1 truncate text-left" title={name}>
                      {name}
                    </div>
                    {name === defaultName && <DefaultBadge />}
                    <PlayersBadge players={rule.players} />
                  </button>
                  {/* デフォルトでない項目の星。押すと、このルールがデフォルトになる。仕様: docs/spec/default-rules.md#指定のしかた */}
                  {name !== defaultName && (
                    <button
                      type="button"
                      data-set-default
                      className="flex items-center justify-center px-2 text-neutral-500 hover:bg-emerald-500 hover:text-white peer-hover:bg-blue-500 peer-hover:text-white"
                      title={t('settings.set-default') as string}
                      aria-label={t('settings.set-default') as string}
                      onClick={() =>
                        dispatch({
                          type: 'set-default-rule',
                          payload: { players: rule.players, name }
                        })
                      }
                    >
                      <MdStarBorder />
                    </button>
                  )}
                  <button
                    type="button"
                    className="flex items-center justify-center px-3 hover:bg-red-500 hover:text-white peer-hover:bg-blue-500 peer-hover:text-white"
                    onClick={() =>
                      dispatch({ type: 'delete-saved-rule', payload: name })
                    }
                  >
                    <MdDelete />
                  </button>
                </div>
              ))}
            </div>
          </Dropdown>
          {/* 仕様: docs/spec/settings.md#新しいルールとして保存 */}
          <Button
            fullWidth
            onClick={() => {
              setSaving(saving => !saving);
              setNewRuleName('');
            }}
          >
            <span className="w-full">{t('settings.save-new')}</span>
          </Button>
          {saving && (
            <form
              className="flex flex-col gap-1"
              onSubmit={e => {
                e.preventDefault();
                if (name.length === 0) return;
                dispatch({ type: 'save-current-rule', payload: name });
                setNewRuleName('');
                setSaving(false);
              }}
            >
              {ruleName !== undefined && (
                <div className="text-sm text-neutral-600 dark:text-neutral-400">
                  {t('settings.same-as', { name: ruleName })}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  size={1}
                  aria-label={t('settings.name')}
                  placeholder={t('settings.name')}
                  className="min-h-9 w-full rounded-md border border-neutral-300 bg-white px-2 transition dark:border-neutral-700 dark:bg-black"
                  value={newRuleName}
                  onChange={e => setNewRuleName(e.target.value)}
                />
                <button
                  type="submit"
                  className="flex min-h-9 shrink-0 items-center gap-1 rounded-md bg-blue-600 px-3 text-white transition hover:bg-blue-700 disabled:opacity-40"
                  disabled={name.length === 0}
                >
                  <MdSave />
                  {t(
                    Object.hasOwn(savedRules, name)
                      ? 'settings.overwrite-save'
                      : 'settings.save-as'
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
      {/* 人数ごとのデフォルトのルール。仕様: docs/spec/default-rules.md#指定のしかた */}
      <SettingsGroup heading={t('settings.group-default')}>
        {([4, 3] as const).map(players => (
          <SettingsRow
            key={players}
            id={`default-${players}`}
            label={t(`settings.default-${players}`)}
            value={
              resolveDefaultRule(savedRules, defaultRuleNames, players).name ??
              untitled
            }
            chevron
            onClick={() =>
              dispatch({
                type: 'set-current-settings-page',
                payload: `default-${players}`
              })
            }
          />
        ))}
      </SettingsGroup>
      <RuleEditor
        rule={currentRule}
        onChange={rule => dispatch({ type: 'set-current-rule', payload: rule })}
        onSetPlayers={players =>
          dispatch({ type: 'set-players', payload: players })
        }
      />
    </div>
  );
};
