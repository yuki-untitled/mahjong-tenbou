import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MdAutoAwesome,
  MdListAlt,
  MdMenuBook,
  MdTableView
} from 'react-icons/md';
import { useStore } from '../contexts/store';
import { type RulebookTab, rulebookTabs } from '../lib/store/state';
import { LocalYakuReference } from './LocalYakuReference';
import { RulebookRules } from './RulebookRules';
import { ScoringTable } from './ScoringTable';
import { YakuReference } from './YakuReference';
import { MenuTab } from './ui/MenuTab';

const tabItems = [
  { id: 'rules', Icon: MdMenuBook, label: 'rulebook.tab-rules' },
  { id: 'scoring-table', Icon: MdTableView, label: 'header.scoring-table' },
  { id: 'yaku-list', Icon: MdListAlt, label: 'header.yaku-list' },
  { id: 'local-yaku', Icon: MdAutoAwesome, label: 'rulebook.tab-local-yaku' }
] as const satisfies readonly {
  id: RulebookTab;
  Icon: FC;
  label: string;
}[];

/**
 * ルールブックの画面。「ルール」「得点早見表」「役一覧」「ローカル役」の 4 つのタブを持つ。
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
            <div
              key={id}
              className="flex flex-col items-center gap-1 whitespace-nowrap text-sm sm:flex-row sm:gap-2 sm:text-base"
            >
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
      {currentRulebookTab === 'local-yaku' && <LocalYakuReference />}
    </div>
  );
};
