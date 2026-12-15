import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import type { Hora } from '../lib/hora';
import {
  horaBasePoint,
  horaDisplayFu,
  horaHan,
  paymentDetail,
  settle,
  settleRuleParams
} from '../lib/payment';
import { LimitBadge } from './LimitBadge';
import { YakuChips } from './YakuList';
import { Tile } from './tile';

interface HoraItemProps {
  info: Hora;
}

export const HoraItemSummary: FC<HoraItemProps> = ({ info }) => {
  const [
    {
      appConfig: { showBazoro },
      currentRule,
      table
    }
  ] = useStore();
  const { t } = useTranslation();

  const isDealer = table.seat === 'east';
  const base = horaBasePoint(info, currentRule);
  const settlement = settle(base, {
    by: info.by,
    isDealer,
    continue: table.continue,
    deposit: table.deposit,
    ...settleRuleParams(currentRule)
  });
  const detail = paymentDetail(settlement, isDealer, table.continue);

  const hasChips = info.yaku.length > 0 || showBazoro;
  const showFuHan = base > 0 && info.yaku.every(y => y.type !== 'yakuman');

  // 牌・点数・（役のチップ）・符飜の順に横に並べる。幅が足りないと、チップは次の行に折り返す。
  // 仕様: docs/spec/result-yaku-chips.md
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md p-2 transition hover:bg-neutral-200 dark:hover:bg-neutral-800">
      <div className="relative w-12">
        <Tile tile={info.horaTile} />
        <div className="absolute -top-2 -right-3 text-xs text-white">
          <div
            className={
              info.by === 'tsumo'
                ? 'rounded-full bg-red-500/80 px-1 backdrop-blur-sm'
                : 'rounded-full bg-blue-500/80 px-1 backdrop-blur-sm'
            }
          >
            {t(`result.${info.by}`)}
          </div>
        </div>
      </div>
      {base === 0 && (
        <div className="text-xl italic text-neutral-500">
          {t('result.no-yaku')}
        </div>
      )}
      {base > 0 && (
        <div className="flex flex-1 flex-col items-start sm:flex-none">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl">{settlement.total}</span>
            {(table.continue > 0 || table.deposit > 0) && (
              <span className="text-lg">
                (+{settlement.bonusTotal + settlement.depositPoints})
              </span>
            )}
            <span>{t('result.points')}</span>
            <div className="ml-1 self-center">
              <LimitBadge base={base} />
            </div>
          </div>
          {detail !== null && <div>{t(detail.key, detail.params)}</div>}
        </div>
      )}
      {hasChips && (
        <div
          data-yaku-chips
          className="order-2 flex basis-full flex-wrap items-center justify-start gap-1 sm:order-none sm:basis-0 sm:flex-1"
        >
          <YakuChips yaku={info.yaku} compact />
        </div>
      )}
      {showFuHan && (
        <div
          data-fu-han
          className="order-1 ml-auto whitespace-nowrap text-sm sm:order-none sm:text-base"
        >
          {t('result.fu-han', {
            a: horaDisplayFu(info),
            b: horaHan(info) + (showBazoro ? 2 : 0)
          })}
        </div>
      )}
    </div>
  );
};
