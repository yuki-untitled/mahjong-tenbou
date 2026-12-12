import copy from 'copy-to-clipboard';
import React, { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { IoMdCopy } from 'react-icons/io';
import { MdKeyboard, MdMenu, MdRefresh, MdShuffle } from 'react-icons/md';
import { useStore } from '../../contexts/store';
import { useTileInputAreaHotkeys } from '../../hooks/hotkeys';
import {
  type Meld,
  doraLimit,
  instantiateMeld,
  northTile
} from '../../lib/input';
import { formatKeys } from '../../lib/os';
import { isSanma } from '../../lib/rule';
import { type Tile, isAvailableTiles, tilesToMpsz } from '../../lib/tile';
import { KeyboardHelp } from '../KeyboardHelp';
import { Button } from './Button';
import { ConfigItem } from './ConfigItem';
import { Dropdown } from './Dropdown';
import { TileButton } from './TileButton';

export const TileInputArea: FC = () => {
  const [openTileMenu, setOpenTileMenu] = useState(false);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [
    {
      currentRule,
      input: { hand, melds, dora, uraDora, nuki },
      inputFocus
    },
    dispatch
  ] = useStore();
  const { red } = currentRule;
  const [inputString, helpTrigger] = useTileInputAreaHotkeys();
  useEffect(() => setShowKeyboardHelp(helpTrigger > 0), [helpTrigger]);
  const { t } = useTranslation();
  return (
    <>
      <div className="flex flex-col gap-2">
        {/* 仕様: docs/spec/ura-dora.md#入力 */}
        <div className="grid grid-cols-14 gap-x-px gap-y-1">
          <div className="col-span-5 font-bold">
            {t('tile-input.dora-indicators')}
          </div>
          <div className="col-span-8 col-start-7 font-bold">
            {t('tile-input.ura-dora-indicators')}
          </div>
          <DoraRow
            kind="dora"
            tiles={dora}
            inputString={inputString}
            className="col-span-5"
          />
          <DoraRow
            kind="ura-dora"
            tiles={uraDora}
            inputString={inputString}
            className="col-span-5 col-start-7"
          />
        </div>
        {isSanma(currentRule) && (
          // 仕様: docs/spec/sanma.md#抜きドラ
          <div className="grid grid-cols-14 items-center gap-px">
            <div className="col-span-5 font-bold">{t('tile-input.nuki')}</div>
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className={`col-span-1 ${i === 0 ? 'col-start-7' : ''}`}
              >
                {i < nuki ? (
                  <TileButton
                    tile={northTile}
                    onClick={() =>
                      dispatch({ type: 'set-nuki', payload: nuki - 1 })
                    }
                  />
                ) : (
                  <TileButton
                    dim
                    onClick={() =>
                      dispatch({ type: 'set-nuki', payload: nuki + 1 })
                    }
                  />
                )}
              </div>
            ))}
          </div>
        )}
        <ConfigItem label={t('tile-input.hand')}>
          <div className="flex flex-1 gap-px">
            {[...Array(14 - Math.min(4, melds.length) * 3)].map((_, i) =>
              i >= hand.length ? (
                <TileButton
                  key={i}
                  dim
                  focusIndicator={
                    inputFocus.type === 'hand' && i === hand.length
                  }
                  overlayText={
                    inputFocus.type === 'hand'
                      ? inputString[i - hand.length]
                      : void 0
                  }
                  onClick={() =>
                    dispatch({
                      type: 'set-input-focus',
                      payload: { type: 'hand' }
                    })
                  }
                />
              ) : (
                <TileButton
                  key={i}
                  tile={hand[i]}
                  tsumoIndicator={
                    hand.length % 3 === 2 && i === hand.length - 1
                  }
                  onClick={() =>
                    dispatch({ type: 'remove-hand-tile', payload: i })
                  }
                />
              )
            )}
            {[...melds].reverse().map((meld, i) => (
              <React.Fragment key={i}>
                <div className="basis-1/3" />
                <MeldTiles
                  meld={meld}
                  index={melds.length - 1 - i}
                  inputString={inputString}
                />
              </React.Fragment>
            ))}
          </div>
        </ConfigItem>
        <div className="flex flex-wrap items-center gap-1">
          <Dropdown
            label={
              <div className="py-1">
                <MdMenu />
              </div>
            }
            open={openTileMenu}
            onSetOpen={setOpenTileMenu}
          >
            <div className="flex flex-col py-1">
              <button
                type="button"
                className="flex flex-1 items-center gap-2 overflow-hidden p-2 hover:bg-red-500 hover:text-white disabled:cursor-not-allowed disabled:text-neutral-500 disabled:hover:bg-transparent"
                onClick={() => {
                  dispatch({ type: 'clear-input', payload: null });
                  setOpenTileMenu(false);
                }}
                disabled={
                  hand.length === 0 &&
                  melds.length === 0 &&
                  dora.length === 0 &&
                  uraDora.length === 0 &&
                  nuki === 0
                }
              >
                <MdRefresh />
                <div className="flex-1 truncate text-left">
                  {t('tile-input.clear-inputs')}
                </div>
                <div className="text-sm opacity-70">
                  {formatKeys('Ctrl+Backspace', 'Cmd+Backspace')}
                </div>
              </button>
              <div className="my-1 border-t border-neutral-300 dark:border-neutral-700" />
              {([5, 8, 11, 14] as const).map(n => (
                <button
                  type="button"
                  key={n}
                  className="flex flex-1 items-center gap-2 overflow-hidden p-2 hover:bg-blue-500 hover:text-white"
                  onClick={() => {
                    dispatch({ type: 'set-input-random', payload: n });
                    setOpenTileMenu(false);
                  }}
                >
                  <MdShuffle />
                  <div className="flex-1 truncate text-left">
                    {t('tile-input.random', { count: n })}
                  </div>
                  <div className="text-sm opacity-70">
                    {formatKeys(
                      n === 5
                        ? 'Shift+S'
                        : n === 8
                          ? 'Shift+D'
                          : n === 11
                            ? 'Shift+F'
                            : 'Shift+G'
                    )}
                  </div>
                </button>
              ))}
              <button
                type="button"
                className="flex flex-1 items-center gap-2 overflow-hidden p-2 hover:bg-blue-500 hover:text-white"
                onClick={() => {
                  dispatch({ type: 'set-input-random', payload: 'chinitsu' });
                  setOpenTileMenu(false);
                }}
              >
                <MdShuffle />
                <div className="flex-1 truncate text-left">
                  {t('tile-input.random-chinitsu')}
                </div>
                <div className="text-sm opacity-70">
                  {formatKeys('Shift+Z')}
                </div>
              </button>
              <div className="my-1 border-t border-neutral-300 dark:border-neutral-700" />
              <button
                type="button"
                className="flex flex-1 items-center gap-2 overflow-hidden p-2 hover:bg-blue-500 hover:text-white disabled:cursor-not-allowed disabled:text-neutral-500 disabled:hover:bg-transparent"
                onClick={() => {
                  if (hand.length % 3 === 2) {
                    const a = [...hand];
                    const b = a.splice(a.length - 1, 1);
                    copy(`${tilesToMpsz(a)}${tilesToMpsz(b)}`);
                  } else copy(tilesToMpsz(hand));
                  setOpenTileMenu(false);
                }}
                disabled={hand.length === 0}
              >
                <IoMdCopy />
                <div className="flex-1 truncate text-left">
                  {t('tile-input.copy-hand-as-mpsz')}
                </div>
              </button>
              <div className="my-1 border-t border-neutral-300 dark:border-neutral-700" />
              <button
                type="button"
                className="flex flex-1 items-center gap-2 overflow-hidden p-2 hover:bg-blue-500 hover:text-white disabled:cursor-not-allowed disabled:text-neutral-500 disabled:hover:bg-transparent"
                onClick={() => {
                  setOpenTileMenu(false);
                  setShowKeyboardHelp(true);
                }}
              >
                <MdKeyboard />
                <div className="flex-1 truncate text-left">
                  {t('tile-input.keyboard-shortcuts')}
                </div>
                <div className="text-sm opacity-70">{formatKeys('?')}</div>
              </button>
            </div>
          </Dropdown>
          <Button
            disabled={
              melds.length >= 4 || 14 - melds.length * 3 - hand.length < 3
            }
            title={formatKeys('Shift+P')}
            onClick={() =>
              dispatch({
                type: 'add-meld',
                payload: { type: 'pon', tile: null }
              })
            }
          >
            {t('tile-input.pon')}
          </Button>
          <Button
            disabled={
              isSanma(currentRule) ||
              melds.length >= 4 ||
              14 - melds.length * 3 - hand.length < 3
            }
            title={formatKeys('Shift+C')}
            onClick={() =>
              dispatch({
                type: 'add-meld',
                payload: { type: 'chii', tile: null, includeRed: false }
              })
            }
          >
            {t('tile-input.chii')}
          </Button>
          <Button
            disabled={
              melds.length >= 4 || 14 - melds.length * 3 - hand.length < 3
            }
            title={formatKeys('Shift+M')}
            onClick={() =>
              dispatch({
                type: 'add-meld',
                payload: { type: 'kan', tile: null, closed: false }
              })
            }
          >
            {t('tile-input.minkan')}
          </Button>
          <Button
            disabled={
              melds.length >= 4 || 14 - melds.length * 3 - hand.length < 3
            }
            title={formatKeys('Shift+A')}
            onClick={() =>
              dispatch({
                type: 'add-meld',
                payload: { type: 'kan', tile: null, closed: true }
              })
            }
          >
            {t('tile-input.ankan')}
          </Button>
          {!(
            (red.m === 0 || red.m === 4) &&
            (red.p === 0 || red.p === 4) &&
            (red.s === 0 || red.s === 4)
          ) && (
            <Button
              disabled={(() => {
                if (inputFocus.type !== 'meld') return true;
                const meld = melds[inputFocus.i] as Meld;
                if (meld.tile === null) return true;
                if (meld.type === 'kan') return true;
                const toSwap: Meld | null =
                  meld.type === 'pon' &&
                  meld.tile.type !== 'z' &&
                  meld.tile.n === 5
                    ? {
                        ...meld,
                        tile: { ...meld.tile, red: !meld.tile.red }
                      }
                    : meld.type === 'chii'
                      ? meld.tile.n === 5
                        ? {
                            ...meld,
                            tile: { ...meld.tile, red: !meld.tile.red }
                          }
                        : meld.tile.n === 3 || meld.tile.n === 4
                          ? { ...meld, includeRed: !meld.includeRed }
                          : null
                      : null;
                return (
                  toSwap === null ||
                  !isAvailableTiles(
                    currentRule,
                    [
                      ...hand,
                      ...melds.flatMap((m, i) =>
                        i === inputFocus.i ? [] : instantiateMeld(m, red)
                      ),
                      ...dora,
                      ...uraDora,
                      ...Array.from({ length: nuki }, () => northTile)
                    ],
                    instantiateMeld(toSwap, red)
                  )
                );
              })()}
              title={formatKeys('Shift+R')}
              onClick={() =>
                dispatch({ type: 'toggle-current-meld-red', payload: null })
              }
            >
              {t('tile-input.toggle-red')}
            </Button>
          )}
        </div>
      </div>
      {showKeyboardHelp && (
        <KeyboardHelp onClose={() => setShowKeyboardHelp(false)} />
      )}
    </>
  );
};

/** 鳴きを、未入力（点線）か牌で表示する。 仕様: docs/spec/refactoring.md#8-機能追加後の整理第-2-弾 */
const MeldTiles: FC<{
  meld: Meld;
  index: number;
  inputString: string;
}> = ({ meld, index, inputString }) => {
  const [
    {
      currentRule: { red },
      inputFocus
    },
    dispatch
  ] = useStore();
  const focused = inputFocus.type === 'meld' && inputFocus.i === index;
  const empty = meld.tile === null;
  const tiles = empty
    ? [...Array(meld.type === 'kan' ? 4 : 3)].map(() => void 0)
    : instantiateMeld(meld, red);
  const onClick = () => {
    if (!focused) {
      dispatch({
        type: 'set-input-focus',
        payload: { type: 'meld', i: index }
      });
    } else if (empty) {
      dispatch({ type: 'remove-meld', payload: index });
    } else {
      dispatch({
        type: 'update-meld',
        payload: { i: index, meld: emptyMeldOf(meld) }
      });
    }
  };
  return tiles.map((tile, j) => (
    <TileButton
      key={j}
      tile={
        meld.type === 'kan' && meld.closed && !empty
          ? j === 0 || j === 3
            ? { type: 'back' }
            : tiles[j + 1]
          : tile
      }
      dim={empty}
      focusIndicator={focused && (meld.type !== 'chii' || !empty || j === 0)}
      overlayText={focused && j === 0 ? inputString[0] : void 0}
      onClick={onClick}
    />
  ));
};

/** 牌を取り除いた、同じ種類の鳴き。 */
const emptyMeldOf = (meld: Meld): Meld =>
  meld.type === 'pon'
    ? { type: 'pon', tile: null }
    : meld.type === 'chii'
      ? { type: 'chii', tile: null, includeRed: false }
      : { type: 'kan', tile: null, closed: meld.closed };

/** ドラ表示牌・裏ドラ表示牌の 5 枠。入力済みの牌をタップすると消え、空き枠をタップするとフォーカスする。 */
const DoraRow: FC<{
  kind: 'dora' | 'ura-dora';
  tiles: Tile[];
  inputString: string;
  className: string;
}> = ({ kind, tiles, inputString, className }) => {
  const [{ inputFocus }, dispatch] = useStore();
  const focused = inputFocus.type === kind;
  return (
    <div className={`grid grid-cols-5 gap-px ${className}`}>
      {[...Array(doraLimit)].map((_, i) =>
        i >= tiles.length ? (
          <TileButton
            key={i}
            dim
            focusIndicator={focused && i === tiles.length}
            overlayText={focused ? inputString[i - tiles.length] : void 0}
            onClick={() =>
              dispatch({ type: 'set-input-focus', payload: { type: kind } })
            }
          />
        ) : (
          <TileButton
            key={i}
            tile={tiles[i]}
            onClick={() =>
              dispatch({
                type:
                  kind === 'dora' ? 'remove-dora-tile' : 'remove-ura-dora-tile',
                payload: i
              })
            }
          />
        )
      )}
    </div>
  );
};
