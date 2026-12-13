import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../../contexts/store';
import { type Rule, isSanma, withPlayers } from '../../lib/rule';
import { ConfigItem } from './ConfigItem';
import { Segment } from './Segment';

interface RuleEditorProps {
  rule: Rule;
  onChange?: (rule: Rule) => void;
}
export const RuleEditor: FC<RuleEditorProps> = ({
  rule,
  onChange = () => void 0
}) => {
  const [
    {
      appConfig: { showBazoro }
    }
  ] = useStore();
  const { t } = useTranslation();

  return (
    <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:gap-8">
      <div className="flex flex-1 flex-col gap-4">
        <ConfigItem label={t('settings.players')}>
          <Segment
            items={([4, 3] as const).map(count =>
              t('settings.players-count', { count })
            )}
            index={isSanma(rule) ? 1 : 0}
            onChange={i => onChange(withPlayers(rule, i === 0 ? 4 : 3))}
          />
        </ConfigItem>
        {isSanma(rule) && (
          // 仕様: docs/spec/sanma.md#ツモ精算
          <ConfigItem label={t('settings.tsumo-settlement')}>
            <Segment
              items={[t('settings.tsumo-loss'), t('settings.north-split')]}
              index={rule.tsumoSettlement === 'tsumo-loss' ? 0 : 1}
              onChange={i =>
                onChange({
                  ...rule,
                  tsumoSettlement: i === 0 ? 'tsumo-loss' : 'north-split'
                })
              }
            />
          </ConfigItem>
        )}
        <ConfigItem label={t('settings.red-m')}>
          <Segment
            disabled={isSanma(rule)}
            items={[0, 1, 2, 3, 4]}
            index={rule.red.m}
            onChange={i =>
              onChange({
                ...rule,
                red: { ...rule.red, m: i as 0 | 1 | 2 | 3 | 4 }
              })
            }
          />
        </ConfigItem>
        <ConfigItem label={t('settings.red-p')}>
          <Segment
            items={[0, 1, 2, 3, 4]}
            index={rule.red.p}
            onChange={i =>
              onChange({
                ...rule,
                red: { ...rule.red, p: i as 0 | 1 | 2 | 3 | 4 }
              })
            }
          />
        </ConfigItem>
        <ConfigItem label={t('settings.red-s')}>
          <Segment
            items={[0, 1, 2, 3, 4]}
            index={rule.red.s}
            onChange={i =>
              onChange({
                ...rule,
                red: { ...rule.red, s: i as 0 | 1 | 2 | 3 | 4 }
              })
            }
          />
        </ConfigItem>
        <ConfigItem label={t('settings.honba-bonus')}>
          <Segment
            items={[
              t('settings.point', { count: 300 }),
              t('settings.point', { count: 1500 })
            ]}
            index={rule.honbaBonus === 100 ? 0 : 1}
            onChange={i =>
              onChange({ ...rule, honbaBonus: i === 0 ? 100 : 500 })
            }
          />
        </ConfigItem>
        <ConfigItem label={t('settings.rounded-mangan')}>
          <Segment
            items={[
              t('settings.off'),
              t('settings.round-up-basic-point', { count: 1920 })
            ]}
            index={rule.roundedMangan ? 1 : 0}
            onChange={i => onChange({ ...rule, roundedMangan: i === 1 })}
          />
        </ConfigItem>
        <ConfigItem label={t('settings.double-wind-fu')}>
          <Segment
            items={[
              t('settings.fu', { count: 2 }),
              t('settings.fu', { count: 4 })
            ]}
            index={rule.doubleWindFu === 2 ? 0 : 1}
            onChange={i => onChange({ ...rule, doubleWindFu: i === 0 ? 2 : 4 })}
          />
        </ConfigItem>
      </div>
      <div className="flex flex-1 flex-col gap-4">
        <ConfigItem label={t('settings.accumlated-yakuman')}>
          <Segment
            items={[
              t('settings.off'),
              t('settings.gte-han', { count: showBazoro ? 15 : 13 })
            ]}
            index={rule.accumlatedYakuman ? 1 : 0}
            onChange={i => onChange({ ...rule, accumlatedYakuman: i === 1 })}
          />
        </ConfigItem>
        <ConfigItem label={t('settings.multiple-yakuman')}>
          <Segment
            items={[t('settings.off'), t('settings.on')]}
            index={rule.multipleYakuman ? 1 : 0}
            onChange={i => onChange({ ...rule, multipleYakuman: i === 1 })}
          />
        </ConfigItem>
        <ConfigItem label={t('settings.open-riichi')}>
          <Segment
            items={[t('settings.off'), t('settings.on')]}
            index={rule.openRiichi ? 1 : 0}
            onChange={i => onChange({ ...rule, openRiichi: i === 1 })}
          />
        </ConfigItem>
        {rule.openRiichi && (
          // 仕様: docs/spec/open-riichi.md#放銃者が立直中の扱い
          <ConfigItem label={t('settings.open-riichi-riichi-discarder')}>
            <Segment
              items={[t('settings.off'), t('settings.on')]}
              index={rule.openRiichiExemptsRiichiDiscarder ? 1 : 0}
              onChange={i =>
                onChange({
                  ...rule,
                  openRiichiExemptsRiichiDiscarder: i === 1
                })
              }
            />
          </ConfigItem>
        )}
        <ConfigItem label={t('settings.kokushi-13')}>
          <Segment
            items={[t('settings.yakuman'), t('settings.double-yakuman')]}
            index={rule.kokushi13DoubleYakuman ? 1 : 0}
            onChange={i =>
              onChange({ ...rule, kokushi13DoubleYakuman: i === 1 })
            }
          />
        </ConfigItem>
        <ConfigItem label={t('settings.suanko-tanki')}>
          <Segment
            items={[t('settings.yakuman'), t('settings.double-yakuman')]}
            index={rule.suankoTankiDoubleYakuman ? 1 : 0}
            onChange={i =>
              onChange({ ...rule, suankoTankiDoubleYakuman: i === 1 })
            }
          />
        </ConfigItem>
        <ConfigItem label={t('settings.daisushi')}>
          <Segment
            items={[t('settings.yakuman'), t('settings.double-yakuman')]}
            index={rule.daisushiDoubleYakuman ? 1 : 0}
            onChange={i =>
              onChange({ ...rule, daisushiDoubleYakuman: i === 1 })
            }
          />
        </ConfigItem>
        <ConfigItem label={t('settings.pure-churen')}>
          <Segment
            items={[t('settings.yakuman'), t('settings.double-yakuman')]}
            index={rule.pureChurenDoubleYakuman ? 1 : 0}
            onChange={i =>
              onChange({ ...rule, pureChurenDoubleYakuman: i === 1 })
            }
          />
        </ConfigItem>
        {/* 仕様: docs/spec/yakuman-options.md#ルール設定 */}
        <ConfigItem label={t('settings.no-hatsu-ryuiso')}>
          <Segment
            items={[t('settings.yakuman'), t('settings.double-yakuman')]}
            index={rule.noHatsuRyuisoDoubleYakuman ? 1 : 0}
            onChange={i =>
              onChange({ ...rule, noHatsuRyuisoDoubleYakuman: i === 1 })
            }
          />
        </ConfigItem>
        <ConfigItem label={t('settings.sukantsu')}>
          <Segment
            items={[t('settings.yakuman'), t('settings.double-yakuman')]}
            index={rule.sukantsuDoubleYakuman ? 1 : 0}
            onChange={i =>
              onChange({ ...rule, sukantsuDoubleYakuman: i === 1 })
            }
          />
        </ConfigItem>
      </div>
    </div>
  );
};
