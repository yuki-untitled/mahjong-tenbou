import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../contexts/store';
import {
  type Riichi,
  closedRiichiKinds,
  isOpenRiichi,
  localOptionKeys,
  localOptionYaku,
  riichiKinds
} from '../lib/input';
import { ConfigItem } from './ui/ConfigItem';
import { Segment } from './ui/Segment';

export const HandOptions: FC = () => {
  const [{ table, handOptions, currentRule }, dispatch] = useStore();
  const { t } = useTranslation();
  // オープン立直は、ルールで有効なときだけ選べる。
  const riichiOptions: readonly Riichi[] = currentRule.openRiichi
    ? riichiKinds
    : closedRiichiKinds;

  // 仕様: docs/spec/local-yaku.md#状況で決まる役画面で指定するもの
  const localOptions = localOptionKeys.filter(key =>
    localOptionYaku[key].some(id => currentRule.localYaku.includes(id))
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <div className="flex-1">
          <ConfigItem label={t('hand-options.riichi')}>
            <Segment
              items={riichiOptions.map(o => t(`hand-options.${o}`))}
              index={riichiOptions.indexOf(handOptions.riichi)}
              onChange={i =>
                dispatch({
                  type: 'set-hand-options',
                  payload: {
                    ...handOptions,
                    riichi: riichiOptions[i] ?? 'none'
                  }
                })
              }
            />
          </ConfigItem>
        </div>
        <div className="flex-1">
          <ConfigItem label={t('hand-options.ippatsu')}>
            <Segment
              items={[t('hand-options.none'), t('hand-options.ippatsu')]}
              index={handOptions.ippatsu ? 1 : 0}
              onChange={i =>
                dispatch({
                  type: 'set-hand-options',
                  payload: { ...handOptions, ippatsu: i === 1 }
                })
              }
            />
          </ConfigItem>
        </div>
      </div>
      {currentRule.openRiichi &&
        currentRule.openRiichiExemptsRiichiDiscarder &&
        isOpenRiichi(handOptions.riichi) && (
          // 仕様: docs/spec/open-riichi.md#放銃者が立直中の扱い
          <ConfigItem label={t('hand-options.discarder')}>
            <Segment
              items={[
                t('hand-options.discarder-no-riichi'),
                t('hand-options.discarder-riichi')
              ]}
              index={handOptions.discarderRiichi ? 1 : 0}
              onChange={i =>
                dispatch({
                  type: 'set-hand-options',
                  payload: { ...handOptions, discarderRiichi: i === 1 }
                })
              }
            />
          </ConfigItem>
        )}
      <div className="flex flex-wrap gap-2">
        <div className="flex-1">
          <ConfigItem label={t('hand-options.rinshan')}>
            <Segment
              items={[t('hand-options.none'), t('hand-options.rinshan')]}
              index={handOptions.rinshan ? 1 : 0}
              onChange={i =>
                dispatch({
                  type: 'set-hand-options',
                  payload: { ...handOptions, rinshan: i === 1 }
                })
              }
            />
          </ConfigItem>
        </div>
        <div className="flex-1">
          <ConfigItem label={t('hand-options.chankan')}>
            <Segment
              items={[t('hand-options.none'), t('hand-options.chankan')]}
              index={handOptions.chankan ? 1 : 0}
              onChange={i =>
                dispatch({
                  type: 'set-hand-options',
                  payload: { ...handOptions, chankan: i === 1 }
                })
              }
            />
          </ConfigItem>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="flex-1">
          <ConfigItem label={t('hand-options.haitei-hotei')}>
            <Segment
              items={[t('hand-options.none'), t('hand-options.haitei-hotei')]}
              index={handOptions.haitei ? 1 : 0}
              onChange={i =>
                dispatch({
                  type: 'set-hand-options',
                  payload: { ...handOptions, haitei: i === 1 }
                })
              }
            />
          </ConfigItem>
        </div>
        <div className="flex-1">
          <ConfigItem
            label={t(
              table.seat === 'east'
                ? 'hand-options.tenho'
                : 'hand-options.chiho'
            )}
          >
            <Segment
              items={[
                t('hand-options.none'),
                t(
                  table.seat === 'east'
                    ? 'hand-options.tenho'
                    : 'hand-options.chiho'
                )
              ]}
              index={handOptions.tenho ? 1 : 0}
              onChange={i =>
                dispatch({
                  type: 'set-hand-options',
                  payload: { ...handOptions, tenho: i === 1 }
                })
              }
            />
          </ConfigItem>
        </div>
      </div>
      {localOptions.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {localOptions.map(key => (
            <ConfigItem key={key} label={t(`hand-options.${key}`)}>
              <Segment
                items={[t('hand-options.none'), t(`hand-options.${key}`)]}
                index={handOptions[key] ? 1 : 0}
                onChange={i =>
                  dispatch({
                    type: 'set-hand-options',
                    payload: { ...handOptions, [key]: i === 1 }
                  })
                }
              />
            </ConfigItem>
          ))}
        </div>
      )}
    </div>
  );
};
