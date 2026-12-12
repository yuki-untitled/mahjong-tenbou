import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { MdArrowForward } from 'react-icons/md';
import { useStore } from '../contexts/store';
import type { Hora } from '../lib/hora';
import {
  type Payer,
  findPayer,
  hasNoYaku,
  horaBasePoint,
  horaDisplayFu,
  horaHan,
  settle,
  settleRuleParams
} from '../lib/payment';
import { limitTextKey } from '../lib/score';

interface ScoreProps {
  info: Hora;
}

/** 切り上げ前の値と、切り上げ後の値（異なる場合のみ矢印つき）を表示する。 */
const Rounded: FC<{ raw: number; amount: number }> = ({ raw, amount }) => (
  <>
    <span className={raw === amount ? 'font-bold' : void 0}>{raw}</span>
    {raw !== amount && (
      <>
        {' '}
        <MdArrowForward style={{ display: 'inline' }} />{' '}
        <span className="font-bold">{amount}</span>
      </>
    )}
  </>
);

/** 「ラベル = 基本点 × 倍率 = 基本点の値 × 倍率 = 支払額」の 1 行。 */
const PayerLine: FC<{
  label: string;
  base: number;
  payer: Payer;
}> = ({ label, base, payer }) => {
  const { t } = useTranslation();
  return (
    <div>
      {label} = <span className="italic">{t('result.base-point')}</span>
      {payer.mult !== 1 && (
        <>
          {' '}
          &times; {payer.mult} = {base} &times; {payer.mult}
        </>
      )}{' '}
      = <Rounded raw={payer.raw} amount={payer.amount} />
    </div>
  );
};

export const Score: FC<ScoreProps> = ({ info }) => {
  const [
    {
      appConfig: { showBazoro },
      currentRule,
      table
    }
  ] = useStore();
  const { t } = useTranslation();

  if (hasNoYaku(info)) return null;

  const base = horaBasePoint(info, currentRule);
  const isDealer = table.seat === 'east';
  const settlement = settle(base, {
    by: info.by,
    isDealer,
    continue: 0,
    deposit: 0,
    ...settleRuleParams(currentRule)
  });

  return (
    <div className="flex flex-col gap-2 p-2">
      <div className="text-xl font-bold">{t('result.score')}</div>
      <div>
        {t('result.base-point')}
        {base < 2000 && (
          <>
            {' '}
            = <span className="italic">{t('result.fu-var')}</span> &times; 2
            <sup>
              {!showBazoro && '('}
              <span className="italic">{t('result.han-var')}</span>
              {!showBazoro && ' + 2)'}
            </sup>{' '}
            = {horaDisplayFu(info)} &times; 2
            <sup>
              {!showBazoro && '('}
              {horaHan(info) + (showBazoro ? 2 : 0)}
              {!showBazoro && ' + 2)'}
            </sup>
          </>
        )}{' '}
        = {base > 8000 && <>8000 &times; {Math.floor(base / 8000)} = </>}
        <span className="font-bold">{base}</span>
        {base >= 2000 && ` (${t(limitTextKey(base))})`}
      </div>
      {info.by === 'ron' && (
        <PayerLine
          label={t('result.score')}
          base={base}
          payer={findPayer(settlement, 'discarder')}
        />
      )}
      {info.by === 'tsumo' && isDealer && (
        <PayerLine
          label={t('result.non-dealer-pay')}
          base={base}
          payer={findPayer(settlement, 'non-dealer')}
        />
      )}
      {info.by === 'tsumo' && !isDealer && (
        <>
          <PayerLine
            label={t('result.non-dealer-pay')}
            base={base}
            payer={findPayer(settlement, 'non-dealer')}
          />
          <PayerLine
            label={t('result.dealer-pays')}
            base={base}
            payer={findPayer(settlement, 'dealer')}
          />
        </>
      )}
    </div>
  );
};
