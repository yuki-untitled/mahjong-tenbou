import type React from 'react';
import type { FC } from 'react';
import { MdChevronRight } from 'react-icons/md';
import { Segment } from './Segment';
import { Switch } from './Switch';

/** 設定の見出し付きグループ（角の丸いカード）。仕様: docs/spec/settings.md#詳細の中の見た目 */
export const SettingsGroup: FC<{
  heading?: React.ReactNode;
  /** true のとき、メニューなどがカードの外にはみ出せる */
  overflowVisible?: boolean;
  children?: React.ReactNode;
}> = ({ heading, overflowVisible = false, children }) => (
  <section className="flex flex-col gap-1">
    {heading !== undefined && (
      <h2 className="px-3 text-xs font-bold text-neutral-600 uppercase dark:text-neutral-400">
        {heading}
      </h2>
    )}
    <div
      className={`divide-y divide-neutral-200 rounded-xl bg-white shadow-sm dark:divide-neutral-700 dark:bg-neutral-800 ${overflowVisible ? '' : 'overflow-hidden'}`}
    >
      {children}
    </div>
  </section>
);

const rowClasses = 'flex min-h-11 w-full items-center gap-3 px-3 py-2';

interface RowProps {
  label: React.ReactNode;
  /** 名前の下の、小さな説明 */
  caption?: React.ReactNode;
  icon?: React.ReactNode;
  /** 右に表示する値 */
  value?: React.ReactNode;
  /** true のとき、押すと進むことを示す「›」を出す */
  chevron?: boolean;
  /** true のとき、開いている行として強調する */
  active?: boolean;
  onClick?: () => void;
  /** 行の識別（テスト・計測用） */
  id?: string;
}

/** 左に名前、右に値と「›」を置く、押せる行。 */
export const SettingsRow: FC<RowProps> = ({
  label,
  caption,
  icon,
  value,
  chevron = false,
  active = false,
  onClick,
  id
}) => {
  const inner = (
    <>
      {icon !== undefined && (
        <span className="text-xl text-neutral-600 dark:text-neutral-300">
          {icon}
        </span>
      )}
      <span
        className={`flex flex-col text-left ${value === undefined ? 'min-w-0 flex-1' : 'shrink-0'}`}
      >
        <span className="truncate">{label}</span>
        {caption !== undefined && (
          <span className="text-xs text-neutral-600 dark:text-neutral-400">
            {caption}
          </span>
        )}
      </span>
      {value !== undefined && (
        <span className="flex min-w-0 flex-1 items-center justify-end gap-1 text-neutral-600 dark:text-neutral-400">
          <span className="truncate">{value}</span>
        </span>
      )}
      {chevron && (
        <MdChevronRight className="shrink-0 text-xl text-neutral-400" />
      )}
    </>
  );
  const cls = `${rowClasses} ${active ? 'bg-blue-100 dark:bg-blue-900' : ''}`;
  return onClick === undefined ? (
    <div className={cls} data-settings-row={id}>
      {inner}
    </div>
  ) : (
    <button
      type="button"
      className={`${cls} transition hover:bg-neutral-100 dark:hover:bg-neutral-700`}
      aria-current={active ? 'true' : undefined}
      data-settings-row={id}
      onClick={onClick}
    >
      {inner}
    </button>
  );
};

/** 左に名前、右にスイッチを置く行。 */
export const SettingsSwitchRow: FC<{
  label: string;
  caption?: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, caption, checked, onChange }) => (
  <div className={rowClasses} data-settings-row="switch">
    <span className="flex min-w-0 flex-1 flex-col">
      <span>{label}</span>
      {caption !== undefined && (
        <span className="text-xs text-neutral-600 dark:text-neutral-400">
          {caption}
        </span>
      )}
    </span>
    <Switch checked={checked} label={label} onChange={onChange} />
  </div>
);

/** 名前の下に、横に並んだ選択肢（セグメント）を置く行。 */
export const SettingsSegmentRow: FC<{
  label: string;
  items: React.ReactNode[];
  index: number;
  disabled?: boolean;
  onChange: (index: number) => void;
}> = ({ label, items, index, disabled = false, onChange }) => (
  <div
    className="flex min-h-11 flex-col gap-1.5 px-3 py-2"
    data-settings-row="segment"
  >
    <span>{label}</span>
    <Segment
      items={items}
      index={index}
      disabled={disabled}
      onChange={onChange}
    />
  </div>
);
