// 和了の点数（基本点）の選択。飜・符、または満貫以上の区分から選ぶ。
// 仕様: docs/spec/game-room.md#和了
import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Rule } from '../../lib/rule';
import { calculateBasePoint, limitTextKey } from '../../lib/score';
import { Segment } from '../ui/Segment';
import { chip } from './ui';

const fuList = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110] as const;
const limits = [2000, 3000, 4000, 6000] as const;

interface ScorePickerProps {
  value: number | null;
  onChange: (base: number | null) => void;
  rule: Pick<Rule, 'roundedMangan' | 'accumlatedYakuman'>;
}

export const ScorePicker: FC<ScorePickerProps> = ({
  value,
  onChange,
  rule
}) => {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'fuhan' | 'limit'>(
    value !== null && value >= 2000 ? 'limit' : 'fuhan'
  );
  const [han, setHan] = useState(1);
  const [fu, setFu] = useState(30);

  const pickFuHan = (h: number, f: number) => {
    setHan(h);
    setFu(f);
    onChange(
      calculateBasePoint(f, h, rule.roundedMangan, rule.accumlatedYakuman)
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <Segment
        items={[t('room.fu-han'), t('room.limit')]}
        index={mode === 'fuhan' ? 0 : 1}
        onChange={i => {
          setMode(i === 0 ? 'fuhan' : 'limit');
          onChange(null);
        }}
      />
      {mode === 'fuhan' ? (
        <>
          <div className="flex flex-wrap gap-1">
            {[1, 2, 3, 4].map(h => (
              <button
                key={h}
                type="button"
                className={chip(value !== null && value < 2000 && han === h)}
                onClick={() => pickFuHan(h, fu)}
              >
                {t('room.han', { count: h })}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {fuList.map(f => (
              <button
                key={f}
                type="button"
                className={chip(value !== null && value < 2000 && fu === f)}
                onClick={() => pickFuHan(han, f)}
              >
                {t('settings.fu', { count: f })}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-1">
          {limits.map(b => (
            <button
              key={b}
              type="button"
              className={chip(value === b)}
              onClick={() => onChange(b)}
            >
              {t(limitTextKey(b))}
            </button>
          ))}
          {[1, 2, 3, 4, 5, 6].map(n => (
            <button
              key={n}
              type="button"
              className={chip(value === 8000 * n)}
              onClick={() => onChange(8000 * n)}
            >
              {t(limitTextKey(8000 * n))}
            </button>
          ))}
        </div>
      )}
      {value !== null && (
        <div className="text-sm opacity-70">
          {t('room.base-point', { count: value })}
          {value >= 2000 && ` (${t(limitTextKey(value))})`}
        </div>
      )}
    </div>
  );
};
