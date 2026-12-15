import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { MdSettings } from 'react-icons/md';
import { useStore } from '../contexts/store';
import { RulePicker } from './ui/RulePicker';

/** 計算画面の、ルールを選ぶプルダウン。現在の人数のルールだけを並べる。 */
// 仕様: docs/spec/rule-select.md#計算画面のプルダウン
export const RuleSelect: FC = () => {
  const [{ currentRule, savedRules, defaultRuleNames }, dispatch] = useStore();
  const { t } = useTranslation();
  return (
    <RulePicker
      rule={currentRule}
      savedRules={savedRules}
      defaultRuleNames={defaultRuleNames}
      onSelect={rule => dispatch({ type: 'set-current-rule', payload: rule })}
      footer={close => (
        <button
          type="button"
          className="flex items-center gap-2 p-2 hover:bg-blue-500 hover:text-white"
          onClick={() => {
            close();
            dispatch({ type: 'set-current-screen', payload: 'settings' });
            dispatch({ type: 'set-current-settings-page', payload: 'rule' });
          }}
        >
          <MdSettings className="shrink-0" />
          <div className="flex-1 truncate text-left">
            {t('settings.open-rule-settings')}
          </div>
        </button>
      )}
    />
  );
};
