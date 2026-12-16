// プロフィール（名前とアイコン画像）の値の条件と、画像の調整の計算。端末とサーバーの両方で使う。
// 仕様: docs/spec/profile.md
import { nameMaxLength } from './room/types';

export interface Profile {
  /** 未設定は空文字 */
  name: string;
  /** JPEG のデータ URL。未設定は null */
  icon: string | null;
}

export const emptyProfile: Profile = { name: '', icon: null };

/** 保存する画像の 1 辺（ピクセル） */
export const iconSize = 128;
/** 保存・送信する画像（データ URL の文字列）の上限 */
export const iconMaxBytes = 32 * 1024;

// 中身の先頭 /9j/ は、JPEG の先頭 FF D8 FF を Base64 にしたもの。
const iconPattern = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/;

/** 受け取れるアイコン画像か（JPEG のデータ URL で、32 KB 以下）。 */
// 仕様: docs/spec/profile.md#サーバー
export const isIcon = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= iconMaxBytes && iconPattern.test(v);

const isControlChar = (c: string): boolean => {
  const code = c.codePointAt(0) ?? 0;
  return code < 0x20 || (code >= 0x7f && code <= 0x9f);
};

/** 入力欄の文字列を、13 文字目が入らないように切る。 */
export const limitName = (text: string): string =>
  [...text].slice(0, nameMaxLength).join('');

/** 保存する名前にする（制御文字を除き、前後の空白を除いて、12 文字まで）。 */
// 仕様: docs/spec/profile.md#プロフィールの詳細
export const profileName = (text: string): string =>
  limitName([...text].filter(c => !isControlChar(c)).join('')).trim();

/** 画像がないときに丸の中に出す、名前の 1 文字目。名前がなければ空文字。 */
export const initialOf = (name: string): string => [...name.trim()][0] ?? '';

export const sanitizeProfile = (raw: unknown): Profile => {
  if (typeof raw !== 'object' || raw === null) return emptyProfile;
  const { name, icon } = raw as Record<string, unknown>;
  return {
    name: typeof name === 'string' ? profileName(name) : '',
    icon: isIcon(icon) ? icon : null
  };
};

/** 切り抜く位置と大きさ。cx・cy は、切り抜く正方形の中心（元の画像のピクセル）。 */
export interface Crop {
  zoom: number;
  cx: number;
  cy: number;
}

export interface Size {
  width: number;
  height: number;
}

export const maxZoom = 4;

/** 切り抜く正方形の 1 辺（元の画像のピクセル）。 */
export const cropSide = (image: Size, zoom: number): number =>
  Math.min(image.width, image.height) / zoom;

/** 大きさを 1〜4 倍に、位置を画像の中に収める（枠の中に、写真のない部分を作らない）。 */
// 仕様: docs/spec/profile.md#プロフィールの詳細
export const clampCrop = (image: Size, crop: Crop): Crop => {
  const zoom = Math.min(maxZoom, Math.max(1, crop.zoom));
  const half = cropSide(image, zoom) / 2;
  const clamp = (v: number, length: number) =>
    Math.min(length - half, Math.max(half, v));
  return {
    zoom,
    cx: clamp(crop.cx, image.width),
    cy: clamp(crop.cy, image.height)
  };
};

export const initialCrop = (image: Size): Crop => ({
  zoom: 1,
  cx: image.width / 2,
  cy: image.height / 2
});

/** 枠（1 辺 frame の画面上の長さ）の上で、写真を dx・dy だけ動かす。 */
export const panCrop = (
  image: Size,
  crop: Crop,
  frame: number,
  dx: number,
  dy: number
): Crop => {
  const k = cropSide(image, crop.zoom) / frame;
  return clampCrop(image, {
    zoom: crop.zoom,
    cx: crop.cx - dx * k,
    cy: crop.cy - dy * k
  });
};
