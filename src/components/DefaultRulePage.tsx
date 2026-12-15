import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { MdCheck } from 'react-icons/md';
import { useStore } from '../contexts/store';
import { type Rule, resolveDefaultRule, rulesForPlayers } from '../lib/rule';
import { PlayersBadge } from './ui/PlayersBadge';
import { SettingsGroup } from './ui/SettingsList';

/** 人数ごとのデフォルトのルールを選ぶ画面。その人数の保存済みルールだけを並べる。 */
// 仕様: docs/spec/default-rules.md#指定のしかた
export const DefaultRulePage: FC<{ players: Rule['players'] }> = ({
  players
}) => {
  const [{ savedRules, defaultRuleNames }, dispatch] = useStore();
  const { t } = useTranslation();
  const current = resolveDefaultRule(
    savedRules,
    defaultRuleNames,
    players
  ).name;
  const rules = rulesForPlayers(savedRules, players);
  return (
    <SettingsGroup heading={t(`settings.default-${players}`)}>
      {rules.length === 0 && (
        <div className="flex min-h-11 items-center px-3 py-2 text-neutral-500">
          {t('settings.empty')}
        </div>
      )}
      {rules.map(([name, rule]) => (
        <button
          key={name}
          type="button"
          data-settings-row="default-choice"
          className="group flex min-h-11 w-full items-center gap-2 px-3 py-2 transition hover:bg-neutral-100 dark:hover:bg-neutral-700"
          onClick={() => {
            dispatch({ type: 'set-default-rule', payload: { players, name } });
            dispatch({ type: 'set-current-settings-page', payload: 'rule' });
          }}
        >
          <MdCheck
            className={
              name === current
                ? 'shrink-0 text-blue-600 dark:text-blue-400'
                : 'invisible shrink-0'
            }
          />
          <span className="flex-1 truncate text-left" title={name}>
            {name}
          </span>
          <PlayersBadge players={rule.players} />
        </button>
      ))}
    </SettingsGroup>
  );
};
