import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import type { Hora } from '../lib/hora';
import {
  hasNoYaku,
  horaBasePoint,
  pointDiffs,
  settle,
  settleRuleParams
} from '../lib/payment';

interface PointDiffProps {
  info: Hora;
}

export const PointDiff: FC<PointDiffProps> = ({ info }) => {
  const [{ currentRule, table }] = useStore();
  const { t } = useTranslation();

  if (hasNoYaku(info)) return null;

  const isDealer = table.seat === 'east';
  const diffs = pointDiffs(
    settle(horaBasePoint(info, currentRule), {
      by: info.by,
      isDealer,
      continue: table.continue,
      deposit: table.deposit,
      ...settleRuleParams(currentRule)
    })
  );
  const diffOf = (role: 'discarder' | 'dealer' | 'non-dealer') =>
    diffs.find(d => d.role === role)?.diff ?? 0;

  return (
    <div className="flex flex-col gap-2 p-2">
      <div className="text-xl font-bold">{t('result.point-diff')}</div>
      {info.by === 'ron' && (
        <div>{t('result.point', { count: diffOf('discarder') })}</div>
      )}
      {info.by === 'tsumo' && isDealer && (
        <div>{t('result.point', { count: diffOf('non-dealer') })}</div>
      )}
      {info.by === 'tsumo' && !isDealer && (
        <>
          <div>
            {t('result.non-dealer-diff', { count: diffOf('non-dealer') })}
          </div>
          <div>{t('result.dealer-diff', { count: diffOf('dealer') })}</div>
        </>
      )}
    </div>
  );
};
