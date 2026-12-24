import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../../contexts/store';
import {
  type LocalHan,
  localYakuIds,
  localYakuTable,
  sortLocalYaku
} from '../../lib/local-yaku';
import {
  type Rule,
  isSanma,
  isValidNotenPenalty,
  isValidStartPoints,
  isValidUma,
  isValidYakitoriPoints,
  isValidYakitoriPt
} from '../../lib/rule';
import {
  type ToggleGroup,
  sortToggleYaku,
  toggleGroups
} from '../../lib/yaku-toggle';
import { Button } from './Button';
import {
  SettingsGroup,
  SettingsNumberRow,
  SettingsSegmentRow,
  SettingsSwitchRow,
  SettingsUmaRow
} from './SettingsList';

interface RuleEditorProps {
  rule: Rule;
  onChange?: (rule: Rule) => void;
  /** 人数を切り替える（新しい人数のデフォルトのルールに置き換わる）。仕様: docs/spec/default-rules.md */
  onSetPlayers?: (players: Rule['players']) => void;
}

type Red = 0 | 1 | 2 | 3 | 4;
type DoubleYakumanKey =
  | 'kokushi13DoubleYakuman'
  | 'suankoTankiDoubleYakuman'
  | 'daisushiDoubleYakuman'
  | 'pureChurenDoubleYakuman'
  | 'noHatsuRyuisoDoubleYakuman'
  | 'sukantsuDoubleYakuman';

const doubleYakumanItems: { key: DoubleYakumanKey; label: string }[] = [
  { key: 'kokushi13DoubleYakuman', label: 'settings.kokushi-13' },
  { key: 'suankoTankiDoubleYakuman', label: 'settings.suanko-tanki' },
  { key: 'daisushiDoubleYakuman', label: 'settings.daisushi' },
  { key: 'pureChurenDoubleYakuman', label: 'settings.pure-churen' },
  // 仕様: docs/spec/yakuman-options.md#ルール設定
  { key: 'noHatsuRyuisoDoubleYakuman', label: 'settings.no-hatsu-ryuiso' },
  { key: 'sukantsuDoubleYakuman', label: 'settings.sukantsu' }
];

/**
 * ルールの項目を、見出し付きのグループに分けて並べる。項目の内容・選べる値は、これまでと同じ。
 */
// 仕様: docs/spec/settings.md#各詳細の内容
export const RuleEditor: FC<RuleEditorProps> = ({
  rule,
  onChange = () => void 0,
  onSetPlayers = () => void 0
}) => {
  const [
    {
      appConfig: { showBazoro }
    }
  ] = useStore();
  const { t } = useTranslation();
  const set = (diff: Partial<Rule>) => onChange({ ...rule, ...diff });
  const hanText = (han: LocalHan) =>
    han.kind === 'yakuman'
      ? t('result.yakuman')
      : han.kind === 'kui'
        ? t('yaku-list.han-kui', { menzen: han.menzen, open: han.open })
        : han.kind === 'menzen-only'
          ? t('yaku-list.han-menzen-only', { count: han.han })
          : t('result.han', { count: han.han });

  return (
    <div className="flex flex-col gap-4">
      <SettingsGroup heading={t('settings.group-table')}>
        <SettingsSegmentRow
          label={t('settings.players')}
          items={([4, 3] as const).map(count =>
            t('settings.players-count', { count })
          )}
          index={isSanma(rule) ? 1 : 0}
          onChange={i => onSetPlayers(i === 0 ? 4 : 3)}
        />
        {isSanma(rule) && (
          // 仕様: docs/spec/sanma.md#ツモ精算
          <SettingsSegmentRow
            label={t('settings.tsumo-settlement')}
            items={[t('settings.tsumo-loss'), t('settings.north-split')]}
            index={rule.tsumoSettlement === 'tsumo-loss' ? 0 : 1}
            onChange={i =>
              set({ tsumoSettlement: i === 0 ? 'tsumo-loss' : 'north-split' })
            }
          />
        )}
      </SettingsGroup>
      <SettingsGroup heading={t('settings.group-red')}>
        {(
          [
            ['m', 'settings.red-m'],
            ['p', 'settings.red-p'],
            ['s', 'settings.red-s']
          ] as const
        ).map(([k, label]) => (
          <SettingsSegmentRow
            key={k}
            label={t(label)}
            disabled={k === 'm' && isSanma(rule)}
            items={[0, 1, 2, 3, 4]}
            index={rule.red[k]}
            onChange={i => set({ red: { ...rule.red, [k]: i as Red } })}
          />
        ))}
      </SettingsGroup>
      <SettingsGroup heading={t('settings.group-score')}>
        <SettingsSegmentRow
          label={t('settings.honba-bonus')}
          items={[
            t('settings.point', { count: 300 }),
            t('settings.point', { count: 1500 })
          ]}
          index={rule.honbaBonus === 100 ? 0 : 1}
          onChange={i => set({ honbaBonus: i === 0 ? 100 : 500 })}
        />
        <SettingsSwitchRow
          label={t('settings.rounded-mangan')}
          caption={t('settings.round-up-basic-point', { count: 1920 })}
          checked={rule.roundedMangan}
          onChange={roundedMangan => set({ roundedMangan })}
        />
        <SettingsSegmentRow
          label={t('settings.double-wind-fu')}
          items={[
            t('settings.fu', { count: 2 }),
            t('settings.fu', { count: 4 })
          ]}
          index={rule.doubleWindFu === 2 ? 0 : 1}
          onChange={i => set({ doubleWindFu: i === 0 ? 2 : 4 })}
        />
        <SettingsSwitchRow
          label={t('settings.accumlated-yakuman')}
          caption={t('settings.gte-han', { count: showBazoro ? 15 : 13 })}
          checked={rule.accumlatedYakuman}
          onChange={accumlatedYakuman => set({ accumlatedYakuman })}
        />
        <SettingsSwitchRow
          label={t('settings.multiple-yakuman')}
          checked={rule.multipleYakuman}
          onChange={multipleYakuman => set({ multipleYakuman })}
        />
      </SettingsGroup>
      <SettingsGroup heading={t('settings.group-yakuman')}>
        {doubleYakumanItems.map(({ key, label }) => (
          <SettingsSegmentRow
            key={key}
            label={t(label)}
            items={[t('settings.yakuman'), t('settings.double-yakuman')]}
            index={rule[key] ? 1 : 0}
            onChange={i => set({ [key]: i === 1 })}
          />
        ))}
      </SettingsGroup>
      {/* 対局ルームの精算と終局に使う項目。仕様: docs/spec/room-rule.md#設定画面での編集 */}
      <SettingsGroup heading={t('settings.group-room')}>
        <SettingsNumberRow
          label={t('room.start-points')}
          value={rule.startPoints}
          valid={isValidStartPoints}
          onChange={startPoints => set({ startPoints })}
        />
        <SettingsNumberRow
          label={t('room.return-points')}
          value={rule.returnPoints}
          valid={isValidStartPoints}
          onChange={returnPoints => set({ returnPoints })}
        />
        <SettingsUmaRow
          label={t('room.uma')}
          rankLabel={rank => t('room.uma-rank', { count: rank })}
          sumHint={t('settings.uma-sum')}
          values={rule.uma}
          valid={uma => isValidUma(uma, rule.players)}
          onChange={uma => set({ uma })}
        />
        <SettingsNumberRow
          label={t('room.noten-penalty')}
          value={rule.notenPenalty}
          valid={isValidNotenPenalty}
          onChange={notenPenalty => set({ notenPenalty })}
        />
        <SettingsSwitchRow
          label={t('room.bust-ends')}
          checked={rule.bustEnds}
          onChange={bustEnds => set({ bustEnds })}
        />
        {/* 仕様: docs/spec/room-options.md#ルールの新しい項目 */}
        <SettingsSwitchRow
          label={t('settings.riichi-below-1000')}
          checked={rule.riichiBelow1000}
          onChange={riichiBelow1000 => set({ riichiBelow1000 })}
        />
        <SettingsSwitchRow
          label={t('settings.warime')}
          caption={t('settings.warime-caption')}
          checked={rule.warime}
          onChange={warime => set({ warime })}
        />
        <SettingsNumberRow
          label={t('settings.yakitori-points')}
          value={rule.yakitoriPoints}
          valid={isValidYakitoriPoints}
          onChange={yakitoriPoints => set({ yakitoriPoints })}
        />
        <SettingsNumberRow
          label={t('settings.yakitori-pt')}
          value={rule.yakitoriPt}
          step={1}
          valid={isValidYakitoriPt}
          onChange={yakitoriPt => set({ yakitoriPt })}
        />
      </SettingsGroup>
      <SettingsGroup heading={t('settings.group-local')}>
        <SettingsSwitchRow
          label={t('settings.open-riichi')}
          checked={rule.openRiichi}
          onChange={openRiichi => set({ openRiichi })}
        />
        {rule.openRiichi && (
          // 仕様: docs/spec/open-riichi.md#放銃者が立直中の扱い
          <SettingsSwitchRow
            label={t('settings.open-riichi-riichi-discarder')}
            checked={rule.openRiichiExemptsRiichiDiscarder}
            onChange={openRiichiExemptsRiichiDiscarder =>
              set({ openRiichiExemptsRiichiDiscarder })
            }
          />
        )}
      </SettingsGroup>
      {/* 仕様: docs/spec/yaku-toggle.md#ルールの項目 */}
      {(Object.keys(toggleGroups) as ToggleGroup[]).map(group => {
        const ids = toggleGroups[group];
        const rest = rule.disabledYaku.filter(
          id => !(ids as readonly string[]).includes(id)
        );
        return (
          <SettingsGroup
            key={group}
            heading={t(`settings.group-yaku-${group}`)}
          >
            <div className="flex gap-2 px-3 py-2">
              <Button fullWidth onClick={() => set({ disabledYaku: rest })}>
                <span className="w-full">{t('settings.local-all-on')}</span>
              </Button>
              <Button
                fullWidth
                onClick={() =>
                  set({ disabledYaku: sortToggleYaku([...rest, ...ids]) })
                }
              >
                <span className="w-full">{t('settings.local-all-off')}</span>
              </Button>
            </div>
            {ids.map(id => (
              <SettingsSwitchRow
                key={id}
                label={t(`yaku.${id}`)}
                checked={!rule.disabledYaku.includes(id)}
                onChange={checked =>
                  set({
                    disabledYaku: checked
                      ? rule.disabledYaku.filter(x => x !== id)
                      : sortToggleYaku([...rule.disabledYaku, id])
                  })
                }
              />
            ))}
          </SettingsGroup>
        );
      })}
      {/* 仕様: docs/spec/local-yaku.md#ルールの項目 */}
      <SettingsGroup heading={t('settings.group-local-yaku')}>
        <SettingsSwitchRow
          label={t('settings.local-shibari')}
          caption={t('settings.local-shibari-caption')}
          checked={rule.localYakuShibari}
          onChange={localYakuShibari => set({ localYakuShibari })}
        />
        <div className="flex gap-2 px-3 py-2">
          <Button
            fullWidth
            onClick={() =>
              set({ localYaku: [...localYakuIds], openRiichi: true })
            }
          >
            <span className="w-full">{t('settings.local-all-on')}</span>
          </Button>
          <Button
            fullWidth
            onClick={() => set({ localYaku: [], openRiichi: false })}
          >
            <span className="w-full">{t('settings.local-all-off')}</span>
          </Button>
        </div>
        {localYakuIds.map(id => (
          <SettingsSwitchRow
            key={id}
            label={t(`yaku.${id}`)}
            caption={hanText(localYakuTable[id].han)}
            checked={rule.localYaku.includes(id)}
            onChange={checked =>
              set({
                localYaku: sortLocalYaku(
                  checked
                    ? [...rule.localYaku, id]
                    : rule.localYaku.filter(x => x !== id)
                )
              })
            }
          />
        ))}
      </SettingsGroup>
    </div>
  );
};
