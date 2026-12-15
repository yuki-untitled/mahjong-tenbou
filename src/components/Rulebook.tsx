import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { MdListAlt, MdMenuBook, MdTableView } from 'react-icons/md';
import { useStore } from '../contexts/store';
import { type RulebookTab, rulebookTabs } from '../lib/store/state';
import { RulebookRules } from './RulebookRules';
import { ScoringTable } from './ScoringTable';
import { YakuReference } from './YakuReference';
import { MenuTab } from './ui/MenuTab';

const tabItems = [
  { id: 'rules', Icon: MdMenuBook, label: 'rulebook.tab-rules' },
  { id: 'scoring-table', Icon: MdTableView, label: 'header.scoring-table' },
  { id: 'yaku-list', Icon: MdListAlt, label: 'header.yaku-list' }
] as const satisfies readonly {
  id: RulebookTab;
  Icon: FC;
  label: string;
}[];

/**
 * ルールブックの画面。「ルール」「得点早見表」「役一覧」の 3 つのタブを持つ。
 * タブの行は、画面の上部に置き、スクロールしても固定しない。
 */
// 仕様: docs/spec/rulebook.md
export const Rulebook: FC = () => {
  const [{ currentRulebookTab }, dispatch] = useStore();
  const { t } = useTranslation();
  return (
    <div>
      <div className="p-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))] sm:container sm:mx-auto">
        <MenuTab
          row
          items={tabItems.map(({ id, Icon, label }) => (
            <div key={id} className="flex items-center gap-2">
              <Icon />
              <div>{t(label)}</div>
            </div>
          ))}
          index={tabItems.findIndex(item => item.id === currentRulebookTab)}
          onSetIndex={i => {
            const tab = tabItems[i]?.id;
            if (tab === undefined || !rulebookTabs.includes(tab)) return;
            dispatch({ type: 'set-current-rulebook-tab', payload: tab });
            // タブを切り替えたとき、画面を、いちばん上までスクロールする。
            window.scrollTo({ top: 0 });
          }}
        />
      </div>
      {currentRulebookTab === 'rules' && <RulebookRules />}
      {currentRulebookTab === 'scoring-table' && <ScoringTable />}
      {currentRulebookTab === 'yaku-list' && <YakuReference />}
    </div>
  );
};
