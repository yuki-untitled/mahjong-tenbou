import type React from 'react';
import { type FC, useEffect, useState } from 'react';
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

const inputClasses =
  'min-h-9 rounded-md border bg-white px-2 text-right transition focus:outline-none focus:ring-2 dark:bg-black';
const okBorder = 'border-neutral-300 dark:border-neutral-700';
const badBorder =
  'border-red-500 text-red-700 dark:border-red-400 dark:text-red-300';

const parseInteger = (text: string): number | undefined =>
  /^[+-]?\d+$/.test(text.trim()) ? Number(text) : undefined;

/**
 * 数字を入力する行。正しい値のときだけ onChange を呼び、正しくない間は欄を赤くして、直前の値を保つ。
 * 仕様: docs/spec/room-rule.md#設定画面での編集
 */
export const SettingsNumberRow: FC<{
  label: string;
  value: number;
  step?: number;
  /** 入力した値が正しいか */
  valid: (n: number) => boolean;
  onChange: (n: number) => void;
}> = ({ label, value, step = 100, valid, onChange }) => {
  const [text, setText] = useState(String(value));
  // biome-ignore lint/correctness/useExhaustiveDependencies: 外から値が変わったときだけ、欄を合わせる
  useEffect(() => {
    if (parseInteger(text) !== value) setText(String(value));
  }, [value]);
  const n = parseInteger(text);
  const ok = n !== undefined && valid(n);
  return (
    <label className={`${rowClasses} cursor-text`} data-settings-row="number">
      <span className="flex-1">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        step={step}
        className={`${inputClasses} w-28 ${ok ? okBorder : badBorder}`}
        aria-invalid={!ok}
        value={text}
        onChange={e => {
          setText(e.target.value);
          const v = parseInteger(e.target.value);
          if (v !== undefined && valid(v)) onChange(v);
        }}
      />
    </label>
  );
};

/** ウマの行。順位ごとの欄を並べる。合計が 0 でないときは、行を赤くしてルールには反映しない。 */
export const SettingsUmaRow: FC<{
  label: string;
  rankLabel: (rank: number) => string;
  sumHint: string;
  values: number[];
  valid: (uma: number[]) => boolean;
  onChange: (uma: number[]) => void;
}> = ({ label, rankLabel, sumHint, values, valid, onChange }) => {
  const [texts, setTexts] = useState(values.map(String));
  // biome-ignore lint/correctness/useExhaustiveDependencies: 外から値が変わったときだけ、欄を合わせる
  useEffect(() => {
    const parsed = texts.map(parseInteger);
    if (
      parsed.length !== values.length ||
      parsed.some((v, i) => v !== values[i])
    )
      setTexts(values.map(String));
  }, [values.join(',')]);
  const parsed = texts.map(parseInteger);
  const ok =
    parsed.length === values.length &&
    parsed.every((v): v is number => v !== undefined) &&
    valid(parsed as number[]);
  return (
    <div
      className="flex min-h-11 flex-col gap-1.5 px-3 py-2"
      data-settings-row="uma"
    >
      <span>{label}</span>
      <div className="flex gap-2">
        {texts.map((text, i) => (
          <input
            key={i}
            type="text"
            inputMode="numeric"
            className={`${inputClasses} w-0 flex-1 ${ok ? okBorder : badBorder}`}
            aria-label={rankLabel(i + 1)}
            aria-invalid={!ok}
            value={text}
            onChange={e => {
              const next = texts.map((x, j) => (j === i ? e.target.value : x));
              setTexts(next);
              const nums = next.map(parseInteger);
              if (
                nums.every((v): v is number => v !== undefined) &&
                valid(nums as number[])
              )
                onChange(nums as number[]);
            }}
          />
        ))}
      </div>
      {!ok && (
        <span className="text-xs text-red-700 dark:text-red-300">
          {sumHint}
        </span>
      )}
    </div>
  );
};
