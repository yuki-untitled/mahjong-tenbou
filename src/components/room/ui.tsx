// 対局ルーム画面で共通の見た目。
// 仕様: docs/spec/refactoring.md#8-機能追加後の整理第-2-弾
import type { FC } from 'react';

/** 選択式のチップ（席・飜・理由など）のクラス。 */
export const chip = (active: boolean) =>
  `rounded-md border px-2 py-1 ${
    active
      ? 'border-blue-600 bg-blue-600 text-white'
      : 'border-neutral-300 bg-white hover:bg-neutral-200 dark:border-neutral-700 dark:bg-black dark:hover:bg-neutral-800'
  }`;

/** テキスト入力欄の、幅を除いたクラス。 */
export const inputBaseClasses =
  'rounded-md border border-neutral-300 bg-white p-1 dark:border-neutral-700 dark:bg-black';

/** テキスト入力欄のクラス（幅いっぱい）。 */
export const inputClasses = `w-full ${inputBaseClasses}`;

/** 送信失敗などのエラー表示。エラーがなければ何も出さない。 */
export const ErrorText: FC<{ error: string | null }> = ({ error }) =>
  error === null ? null : (
    <div className="text-red-600 dark:text-red-400">{error}</div>
  );
