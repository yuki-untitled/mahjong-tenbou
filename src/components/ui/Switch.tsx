import type { FC } from 'react';

interface SwitchProps {
  checked: boolean;
  /** 読み上げ用の名前 */
  label: string;
  onChange: (checked: boolean) => void;
}

/** オン・オフのスイッチ。仕様: docs/spec/settings.md#詳細の中の見た目 */
export const Switch: FC<SwitchProps> = ({ checked, label, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    className={`relative h-7 w-12 shrink-0 rounded-full border transition focus:outline-none focus-visible:ring-2 ${
      checked
        ? 'border-emerald-600 bg-emerald-500 dark:border-emerald-400 dark:bg-emerald-500'
        : 'border-neutral-400 bg-neutral-300 dark:border-neutral-500 dark:bg-neutral-600'
    }`}
    onClick={() => onChange(!checked)}
  >
    <span
      aria-hidden
      className={`absolute top-0.5 left-0.5 size-5.5 rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);
