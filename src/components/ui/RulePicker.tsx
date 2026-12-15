import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdCheck } from 'react-icons/md';
import {
  type DefaultRuleNames,
  type Rule,
  findRuleName,
  resolveDefaultRule,
  rulesForPlayers
} from '../../lib/rule';
import { DefaultBadge } from './DefaultBadge';
import { Dropdown } from './Dropdown';
import { PlayersBadge } from './PlayersBadge';

interface RulePickerProps {
  /** 選んでいるルール。人数も、これで決まる。 */
  rule: Rule;
  savedRules: { [name: string]: Rule };
  defaultRuleNames: DefaultRuleNames;
  onSelect: (rule: Rule) => void;
  /** メニューの末尾（区切り線の下）に置く項目。引数は、メニューを閉じる関数。 */
  footer?: (close: () => void) => React.ReactNode;
  id?: string;
}

/** ルールを選ぶプルダウン。選んでいるルールの人数のルールだけを、名前の昇順で並べる。 */
// 仕様: docs/spec/rule-select.md#計算画面のプルダウン, docs/spec/room-rule.md#ルーム作成画面
export const RulePicker: FC<RulePickerProps> = ({
  rule: current,
  savedRules,
  defaultRuleNames,
  onSelect,
  footer,
  id
}) => {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const ruleName = findRuleName(savedRules, current);
  const rules = rulesForPlayers(savedRules, current.players);
  const defaultName = resolveDefaultRule(
    savedRules,
    defaultRuleNames,
    current.players
  ).name;

  return (
    <Dropdown
      {...(id === undefined ? {} : { id })}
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
              onSelect(rule);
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
        {footer !== undefined && (
          <>
            <div className="my-1 border-t border-neutral-300 dark:border-neutral-700" />
            {footer(() => setOpen(false))}
          </>
        )}
      </div>
    </Dropdown>
  );
};
