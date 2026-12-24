import { useStore } from '../contexts/store';
import { type Tile, compareTiles } from '../lib/tile';

/** 手牌から 1 枚切る。ドラなどを入力中なら、入力先はそのままにする。 */
export const useDiscard = (): ((tile: Tile) => void) => {
  const [
    {
      input: { hand },
      inputFocus
    },
    dispatch
  ] = useStore();
  return tile => {
    dispatch({
      type: 'remove-hand-tile',
      payload: hand.findIndex(h => compareTiles(h, tile) === 0)
    });
    if (inputFocus.type !== 'hand')
      dispatch({ type: 'set-input-focus', payload: inputFocus });
  };
};
