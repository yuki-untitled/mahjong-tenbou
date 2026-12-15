import type React from 'react';
import type { FC } from 'react';

const buttonClasses = {
  none: 'inline-flex items-center gap-1 px-2 py-1 border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-black hover:bg-neutral-200 dark:hover:bg-neutral-800 disabled:hover:bg-white dark:disabled:hover:bg-black disabled:opacity-30 disabled:cursor-not-allowed rounded-md shadow select-none focus:outline-none focus:ring-2 transition',
  danger:
    'inline-flex items-center gap-1 px-2 py-1 border border-red-300 dark:border-red-700 bg-red-500 hover:bg-red-600 disabled:hover:bg-red-500 disabled:opacity-30 disabled:cursor-not-allowed text-white rounded-md shadow select-none focus:outline-none focus:ring-2 transition'
} as const;

interface ButtonProps {
  id?: string | undefined;
  children?: React.ReactNode;
  color?: 'none' | 'danger' | undefined;
  disabled?: boolean | undefined;
  /** 幅いっぱいに広げる */
  fullWidth?: boolean | undefined;
  title?: string | undefined;
  /** 文字がないボタンの名前（読み上げ用） */
  label?: string | undefined;
  onClick?: (() => void) | undefined;
}
export const Button: FC<ButtonProps> = ({
  id,
  children,
  color = 'none',
  disabled,
  fullWidth = false,
  title,
  label,
  onClick = () => void 0
}) => (
  <button
    type="button"
    id={id}
    className={
      fullWidth ? `${buttonClasses[color]} w-full` : buttonClasses[color]
    }
    disabled={disabled}
    title={title}
    aria-label={label}
    onClick={onClick}
  >
    {children}
  </button>
);
