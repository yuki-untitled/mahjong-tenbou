import React, { type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { MdArrowForward } from 'react-icons/md';
import { useStore } from '../contexts/store';
import type { Hora } from '../lib/hora';
import {
  hasNoYaku,
  horaFu,
  horaHan,
  paymentDetail,
  settle,
  settleRuleParams
} from '../lib/payment';
import { calculateBasePoint } from '../lib/score';
import { LimitBadge } from './LimitBadge';

interface ScorePlusListProps {
  info: Hora;
}

export const ScorePlusList: FC<ScorePlusListProps> = ({ info }) => {
  const [{ currentRule, table }] = useStore();
  const { roundedMangan, accumlatedYakuman } = currentRule;
  const { t } = useTranslation();

  if (
    info.type === 'kokushi' ||
    info.yaku.some(y => y.type === 'yakuman') ||
    hasNoYaku(info)
  )
    return null;

  const fu = horaFu(info);
  const han = horaHan(info);
  if (han > 13) return null;
  const isDealer = table.seat === 'east';
  const orig = calculateBasePoint(fu, han, roundedMangan, accumlatedYakuman);
  const points = [...Array(13 - han)]
    .map((_, i) => ({
      plus: i + 1,
      base: calculateBasePoint(
        fu,
        han + i + 1,
        roundedMangan,
        accumlatedYakuman
      )
    }))
    .reduce(
      (acc, { plus, base }) =>
        base === orig
          ? acc
          : acc.length === 0 || acc[acc.length - 1]?.base !== base
            ? [...acc, { start: plus, end: plus, base }]
            : acc.flatMap((e, i) =>
                i === acc.length - 1 ? { ...e, end: plus } : e
              ),
      [] as { start: number; end: number; base: number }[]
    );
  if (points.length === 0) return null;
  (points[points.length - 1] as (typeof points)[number]).end =
    Number.POSITIVE_INFINITY;

  const plusDetail = (base: number) => {
    const settlement = settle(base, {
      by: info.by,
      isDealer,
      continue: table.continue,
      deposit: 0,
      ...settleRuleParams(currentRule)
    });
    const detail = paymentDetail(settlement, isDealer, table.continue);
    if (detail !== null) return <div>{t(detail.key, detail.params)}</div>;
    return (
      <div>
        {settlement.total} {t('result.points')}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-2 p-2">
      <div className="text-xl font-bold">{t('result.change-in-score')}</div>
      <div className="overflow-x-auto">
        <div className="grid grid-cols-[max-content_max-content_max-content] gap-2">
          {points.map((p, i) => (
            <React.Fragment key={i}>
              <div className="text-right">
                {p.start === p.end && (
                  <span>{t('result.plus-han', { count: p.start })}</span>
                )}
                {p.end - p.start === 1 && (
                  <span>
                    {t('result.plus-han-2', { a: p.start, b: p.end })}
                  </span>
                )}
                {p.end - p.start > 1 && Number.isFinite(p.end) && (
                  <span>
                    {t('result.plus-han-range', { a: p.start, b: p.end })}
                  </span>
                )}
                {!Number.isFinite(p.end) && (
                  <span>{t('result.plus-gte-han', { count: p.start })}</span>
                )}
              </div>
              <div className="flex items-center justify-center">
                <MdArrowForward />
              </div>
              <div className="flex items-center gap-2">
                {plusDetail(p.base)}
                <LimitBadge base={p.base} />
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
