import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdCheck, MdSettings } from 'react-icons/md';
import { useStore } from '../contexts/store';
import { findRuleName, resolveDefaultRule, rulesForPlayers } from '../lib/rule';
import { DefaultBadge } from './ui/DefaultBadge';
import { Dropdown } from './ui/Dropdown';
import { PlayersBadge } from './ui/PlayersBadge';

/** 計算画面の、ルールを選ぶプルダウン。現在の人数のルールだけを並べる。 */
// 仕様: docs/spec/rule-select.md#計算画面のプルダウン
export const RuleSelect: FC = () => {
  const [{ currentRule, savedRules, defaultRuleNames }, dispatch] = useStore();
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const ruleName = findRuleName(savedRules, currentRule);
  const rules = rulesForPlayers(savedRules, currentRule.players);
  const defaultName = resolveDefaultRule(
    savedRules,
    defaultRuleNames,
    currentRule.players
  ).name;

  return (
    <Dropdown
      fullWidth
      label={
        <div
          className="flex-1 truncate text-left"
          title={ruleName ?? t('settings.untitled-rule')}
        >
          {ruleName ?? t('settings.untitled-rule')}
        </div>
      }
      open={open}
      onSetOpen={setOpen}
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
          <button
            key={name}
            type="button"
            className="group flex items-center gap-2 p-2 hover:bg-blue-500 hover:text-white"
            onClick={() => {
              dispatch({ type: 'set-current-rule', payload: rule });
              setOpen(false);
            }}
          >
            <MdCheck
              className={
                name === ruleName
                  ? 'visible shrink-0 text-blue-600 group-hover:text-white dark:text-blue-400'
                  : 'invisible shrink-0'
              }
            />
            <div className="flex-1 truncate text-left" title={name}>
              {name}
            </div>
            {name === defaultName && <DefaultBadge />}
            <PlayersBadge players={rule.players} />
          </button>
        ))}
        <div className="my-1 border-t border-neutral-300 dark:border-neutral-700" />
        <button
          type="button"
          className="flex items-center gap-2 p-2 hover:bg-blue-500 hover:text-white"
          onClick={() => {
            setOpen(false);
            dispatch({ type: 'set-current-screen', payload: 'settings' });
            dispatch({ type: 'set-current-settings-page', payload: 'rule' });
          }}
        >
          <MdSettings className="shrink-0" />
          <div className="flex-1 truncate text-left">
            {t('settings.open-rule-settings')}
          </div>
        </button>
      </div>
    </Dropdown>
  );
};
