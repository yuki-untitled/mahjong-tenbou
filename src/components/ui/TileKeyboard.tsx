import React, { type FC } from 'react';
import { useStore } from '../../contexts/store';
import { doraLimit, instantiateMeld, usedTiles } from '../../lib/input';
import { type Tile, isAvailableTiles, isTileInGame } from '../../lib/tile';
import { TileButton } from './TileButton';

export const TileKeyboard: FC = () => {
  const [{ input, currentRule, inputFocus }, dispatch] = useStore();

  const { red } = currentRule;
  const showNonRed = red.m !== 4 || red.p !== 4 || red.s !== 4;
  const showRed = red.m !== 0 || red.p !== 0 || red.s !== 0;

  const allInputTiles = usedTiles(input, red);
  const isDisabled = (tile: Tile) =>
    inputFocus.type === 'hand'
      ? !isAvailableTiles(currentRule, allInputTiles, [tile]) ||
        input.hand.length >= 14 - input.melds.length * 3
      : inputFocus.type === 'dora'
        ? !isAvailableTiles(currentRule, allInputTiles, [tile]) ||
          input.dora.length >= doraLimit
        : inputFocus.type === 'ura-dora'
          ? !isAvailableTiles(currentRule, allInputTiles, [tile]) ||
            input.uraDora.length >= doraLimit
          : input.melds[inputFocus.i]?.tile !== null ||
            (input.melds[inputFocus.i]?.type === 'chii'
              ? tile.type === 'z' ||
                tile.n >= 8 ||
                !isAvailableTiles(
                  currentRule,
                  allInputTiles,
                  instantiateMeld(
                    { type: 'chii', tile, includeRed: false },
                    red
                  )
                )
              : input.melds[inputFocus.i]?.type === 'pon'
                ? !isAvailableTiles(
                    currentRule,
                    allInputTiles,
                    instantiateMeld({ type: 'pon', tile }, red)
                  )
                : input.melds[inputFocus.i]?.type === 'kan'
                  ? !isAvailableTiles(
                      currentRule,
                      allInputTiles,
                      instantiateMeld({ type: 'kan', tile, closed: true }, red)
                    )
                  : true);
  const sanma = currentRule.players === 3;
  const plainButton = (tile: Tile) => (
    <TileButton
      key={`${tile.type}${tile.n}`}
      tile={tile}
      disabled={isDisabled(tile)}
      onClick={() => dispatch({ type: 'click-tile-keyboard', payload: tile })}
    />
  );
  return (
    <div className="flex max-w-lg select-none flex-col gap-px">
      {/* 仕様: docs/spec/sanma.md#牌と入力 */}
      {(sanma ? (['p', 's'] as const) : (['m', 'p', 's'] as const)).map(
        type => (
          <div key={type} className="flex gap-px">
            {([1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map(n =>
              !isTileInGame(currentRule.players, { type, n } as Tile) ? (
                <div key={n} className="w-full" />
              ) : (
                <React.Fragment key={n}>
                  {n === 5 && showNonRed && (
                    <TileButton
                      tile={{ type, n, red: false }}
                      disabled={
                        red[type] === 4 || isDisabled({ type, n, red: false })
                      }
                      onClick={() =>
                        dispatch({
                          type: 'click-tile-keyboard',
                          payload: { type, n, red: false }
                        })
                      }
                    />
                  )}
                  {n === 5 && showRed && (
                    <TileButton
                      tile={{ type, n, red: true }}
                      disabled={
                        red[type] === 0 || isDisabled({ type, n, red: true })
                      }
                      onClick={() =>
                        dispatch({
                          type: 'click-tile-keyboard',
                          payload: { type, n, red: true }
                        })
                      }
                    />
                  )}
                  {n !== 5 && (
                    <TileButton
                      tile={{ type, n }}
                      disabled={isDisabled({ type, n })}
                      onClick={() =>
                        dispatch({
                          type: 'click-tile-keyboard',
                          payload: { type, n }
                        })
                      }
                    />
                  )}
                </React.Fragment>
              )
            )}
            {/* 3 人麻雀は、最後の行が 10 枠なので、赤牌が 1 種類のときも 10 枠に揃える */}
            {sanma && !(showNonRed && showRed) && <div className="w-full" />}
          </div>
        )
      )}
      <div className="flex gap-px">
        {sanma && (
          <>
            {([1, 9] as const).map(n => plainButton({ type: 'm', n } as Tile))}
            <div className="w-full" />
          </>
        )}
        {([1, 2, 3, 4, 5, 6, 7] as const).map(n =>
          plainButton({ type: 'z', n })
        )}
        {!sanma && (
          <>
            <div className="w-full" />
            <div className="w-full" />
          </>
        )}
        {!sanma && showNonRed && showRed && <div className="w-full" />}
      </div>
    </div>
  );
};
