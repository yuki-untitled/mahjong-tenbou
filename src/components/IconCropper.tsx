// アイコン画像の位置と大きさの調整。
// 仕様: docs/spec/profile.md#プロフィールの詳細
import { type FC, type PointerEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type Crop,
  clampCrop,
  cropSide,
  iconSize,
  initialCrop,
  isIcon,
  maxZoom,
  panCrop
} from '../lib/profile';
import { Button } from './ui/Button';

/** 切り抜いた範囲を、128 ピクセル四方の JPEG にする。作れなければ null。 */
const renderIcon = (image: HTMLImageElement, crop: Crop): string | null => {
  const draw = (
    source: CanvasImageSource,
    sx: number,
    sy: number,
    side: number,
    size: number
  ): HTMLCanvasElement | null => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (context === null) return null;
    // 透明な部分は、白にする（JPEG は透明を持てない）。
    context.fillStyle = '#fff';
    context.fillRect(0, 0, size, size);
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, sx, sy, side, side, 0, 0, size, size);
    return canvas;
  };
  const side = cropSide(
    { width: image.naturalWidth, height: image.naturalHeight },
    crop.zoom
  );
  // 一度に縮めると粗くなるので、半分ずつ縮める。
  let size = iconSize * 4;
  let canvas = draw(image, crop.cx - side / 2, crop.cy - side / 2, side, size);
  while (canvas !== null && size > iconSize) {
    canvas = draw(canvas, 0, 0, size, size / 2);
    size /= 2;
  }
  if (canvas === null) return null;
  // 書き出し直すので、撮影場所などの情報は残らない。
  for (const quality of [0.9, 0.8, 0.7, 0.5]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (isIcon(url)) return url;
  }
  return null;
};

export const IconCropper: FC<{
  /** 読み込み済みの写真 */
  image: HTMLImageElement;
  onDecide: (icon: string | null) => void;
  onCancel: () => void;
}> = ({ image, onDecide, onCancel }) => {
  const { t } = useTranslation();
  const size = { width: image.naturalWidth, height: image.naturalHeight };
  const [crop, setCrop] = useState<Crop>(() => initialCrop(size));
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: PointerEvent) => pointers.current.delete(e.pointerId);
  const move = (e: PointerEvent) => {
    const before = pointers.current.get(e.pointerId);
    if (before === undefined) return;
    const width = frame.current?.clientWidth ?? 0;
    if (width === 0) return;
    const [a0, b0] = [...pointers.current.values()];
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a1, b1] = [...pointers.current.values()];
    if (a0 === undefined || a1 === undefined) return;
    if (b0 === undefined || b1 === undefined) {
      setCrop(c =>
        panCrop(size, c, width, e.clientX - before.x, e.clientY - before.y)
      );
      return;
    }
    // 2 本指: 指の間の開き方で大きさを、指の中点の動きで位置を変える。
    const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y);
    const d1 = Math.hypot(a1.x - b1.x, a1.y - b1.y);
    const dx = (a1.x + b1.x - a0.x - b0.x) / 2;
    const dy = (a1.y + b1.y - a0.y - b0.y) / 2;
    setCrop(c =>
      panCrop(
        size,
        clampCrop(size, { ...c, zoom: d0 > 0 ? (c.zoom * d1) / d0 : c.zoom }),
        width,
        dx,
        dy
      )
    );
  };

  const side = cropSide(size, crop.zoom);
  const percent = (v: number) => `${(v / side) * 100}%`;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div
        data-icon-cropper
        className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl bg-white p-4 text-neutral-900 shadow-lg dark:bg-neutral-900 dark:text-neutral-100"
        // biome-ignore lint/a11y/useSemanticElements: 独自の重ね表示にするため
        role="dialog"
        aria-modal="true"
        aria-label={t('profile.adjust')}
      >
        <div className="text-lg font-bold">{t('profile.adjust')}</div>
        <div
          ref={frame}
          data-crop-frame
          className="relative aspect-square w-[min(18rem,70vw,50vh)] cursor-grab touch-none select-none overflow-hidden bg-neutral-200 active:cursor-grabbing dark:bg-neutral-800"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <img
            src={image.src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{
              left: percent(side / 2 - crop.cx),
              top: percent(side / 2 - crop.cy),
              width: percent(size.width),
              height: percent(size.height)
            }}
          />
          {/* 丸い枠の外側を暗くする */}
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(0,0,0,0.55)] ring-2 ring-white" />
        </div>
        <label className="flex w-full items-center gap-3">
          <span className="text-sm">{t('profile.zoom')}</span>
          <input
            type="range"
            className="min-h-11 flex-1"
            min={1}
            max={maxZoom}
            step={0.01}
            value={crop.zoom}
            onChange={e =>
              setCrop(c =>
                clampCrop(size, { ...c, zoom: Number(e.target.value) })
              )
            }
          />
        </label>
        <div className="flex w-full justify-end gap-2">
          <Button onClick={onCancel}>{t('profile.cancel')}</Button>
          <Button onClick={() => onDecide(renderIcon(image, crop))}>
            {t('profile.apply')}
          </Button>
        </div>
      </div>
    </div>
  );
};
