import type { CSSProperties, FC } from 'react';
import { MdPerson } from 'react-icons/md';
import { initialOf } from '../../lib/profile';

/**
 * 丸いアイコン。画像がなければ名前の 1 文字目、名前もなければ人の形の絵を出す。
 * 名前は隣に出すので、読み上げの対象にしない。
 */
// 仕様: docs/spec/profile.md#設定の一覧, #対局ルームでの使い方
export const Avatar: FC<{
  name: string;
  icon: string | null;
  /** 直径（CSS の長さ） */
  size: string;
}> = ({ name, icon, size }) => {
  const style: CSSProperties = { width: size, height: size };
  if (icon !== null)
    return (
      <img
        data-avatar="image"
        src={icon}
        alt=""
        className="shrink-0 rounded-full object-cover"
        style={style}
      />
    );
  const initial = initialOf(name);
  return (
    <span
      data-avatar={initial === '' ? 'empty' : 'initial'}
      aria-hidden
      className="flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-neutral-300 font-bold leading-none text-neutral-800 dark:bg-neutral-600 dark:text-neutral-100"
      style={{ ...style, fontSize: `calc(${size} * 0.5)` }}
    >
      {initial === '' ? <MdPerson size="1.4em" /> : initial}
    </span>
  );
};
