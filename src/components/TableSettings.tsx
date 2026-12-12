import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import Stick100 from '../images/point-stick/100.svg?react';
import Stick1000 from '../images/point-stick/1000.svg?react';
import { isSanma, withPlayers } from '../lib/rule';
import { type Wind, windsOf } from '../lib/table';
import { ConfigItem } from './ui/ConfigItem';
import { Segment } from './ui/Segment';
import { Stepper } from './ui/Stepper';

export const TableSettings: FC = () => {
  const [{ table, currentRule }, dispatch] = useStore();
  const { t } = useTranslation();
  // 3 人麻雀に北家・北場はない。
  // 仕様: docs/spec/sanma.md#人数の切り替え
  const winds = windsOf(currentRule.players);

  return (
    <div className="flex flex-col gap-2">
      <ConfigItem label={t('table-settings.players')}>
        <Segment
          items={([4, 3] as const).map(count =>
            t('settings.players-count', { count })
          )}
          index={isSanma(currentRule) ? 1 : 0}
          onChange={i =>
            dispatch({
              type: 'set-current-rule',
              payload: withPlayers(currentRule, i === 0 ? 4 : 3)
            })
          }
        />
      </ConfigItem>
      <div className="flex flex-wrap gap-2">
        <div className="flex-1">
          <ConfigItem label={t('table-settings.round-wind')}>
            <Segment
              items={winds.map(w => t(`table-settings.${w}`))}
              index={winds.indexOf(table.round)}
              onChange={i =>
                dispatch({
                  type: 'set-table',
                  payload: { ...table, round: winds[i] as Wind }
                })
              }
            />
          </ConfigItem>
        </div>
        <div className="flex-1">
          <ConfigItem label={t('table-settings.seat-wind')}>
            <Segment
              items={winds.map(w => t(`table-settings.${w}`))}
              index={winds.indexOf(table.seat)}
              onChange={i =>
                dispatch({
                  type: 'set-table',
                  payload: { ...table, seat: winds[i] as Wind }
                })
              }
            />
          </ConfigItem>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="flex-1">
          <ConfigItem
            label={
              <div className="flex items-center gap-2">
                {t('table-settings.deposit')}
                <Stick1000 className="w-16 drop-shadow" />
              </div>
            }
          >
            <Stepper
              value={table.deposit}
              canDecrement={table.deposit > 0}
              onChange={value =>
                dispatch({
                  type: 'set-table',
                  payload: { ...table, deposit: value }
                })
              }
            />
          </ConfigItem>
        </div>
        <div className="flex-1">
          <ConfigItem
            label={
              <div className="flex items-center gap-2">
                {t('table-settings.continue')}
                <Stick100 className="w-16 drop-shadow" />
              </div>
            }
          >
            <Stepper
              value={table.continue}
              canDecrement={table.continue > 0}
              onChange={value =>
                dispatch({
                  type: 'set-table',
                  payload: { ...table, continue: value }
                })
              }
            />
          </ConfigItem>
        </div>
      </div>
    </div>
  );
};
