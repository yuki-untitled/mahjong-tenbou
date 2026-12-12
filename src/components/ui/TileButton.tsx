import { type FC, type PointerEvent, useEffect, useRef } from 'react';
import { useStore } from '../../contexts/store';
import { usePrefersColorScheme } from '../../hooks/dom';
import type { TileOrBack } from '../../lib/tile';
import { Tile as TileImage } from '../tile';

// 指がこれより動いたら、タップではなく移動（スクロール）とみなす
const tapSlop = 10;

interface TileButtonProps {
  tile?: TileOrBack | undefined;
  dim?: boolean | undefined;
  disabled?: boolean | undefined;
  focusIndicator?: boolean | undefined;
  tsumoIndicator?: boolean | undefined;
  overlayText?: string | undefined;
  onClick?: (() => void) | undefined;
}

export const TileButton: FC<TileButtonProps> = ({
  tile,
  dim = false,
  disabled = false,
  focusIndicator = false,
  tsumoIndicator = false,
  overlayText = '',
  onClick
}) => {
  const [
    {
      appConfig: { theme }
    }
  ] = useStore();
  const systemColor = usePrefersColorScheme();
  const appColor = theme === 'auto' ? systemColor : theme;

  // タッチは、クリックを待たずに、指を離した牌で反応する。iOS が、素早い 2 回目の
  // クリックを 1 回目の位置に送ることがあるため。仕様: docs/spec/bugs/fast-tap-wrong-tile.md
  const ref = useRef<HTMLButtonElement>(null);
  const down = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    // このあとのクリックを止める。要素が画面から外れても呼ばれるように、直接つける
    const stopClick = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    el?.addEventListener('touchend', stopClick, { passive: false });
    return () => el?.removeEventListener('touchend', stopClick);
  }, []);
  const onPointerDown = (e: PointerEvent) => {
    down.current =
      e.pointerType === 'mouse'
        ? null
        : { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent) => {
    const start = down.current;
    down.current = null;
    if (disabled || start === null || start.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > tapSlop) return;
    onClick?.();
  };

  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      className="relative flex w-full drop-shadow transition focus:drop-shadow-md disabled:cursor-not-allowed disabled:focus:drop-shadow"
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        down.current = null;
      }}
    >
      <TileImage
        tile={tile ?? { type: 'z', n: 5 }}
        color={
          typeof tile === 'undefined'
            ? appColor === 'light'
              ? 'dark'
              : 'light'
            : void 0
        }
        dim={dim || disabled}
      />
      {focusIndicator && (
        <div className="absolute inset-x-0 -bottom-1 animate-pulse border-b-2 border-blue-500" />
      )}
      {tsumoIndicator && (
        <div className="absolute -top-1.5 flex w-full items-center justify-center">
          <div className="h-1 w-1 rounded-full bg-blue-500" />
        </div>
      )}
      {overlayText.length > 0 && (
        <div className="absolute inset-0 flex h-full w-full select-none items-center justify-center">
          <div className="rounded bg-white px-1 font-bold leading-none text-blue-500">
            {overlayText}
          </div>
        </div>
      )}
    </button>
  );
};
