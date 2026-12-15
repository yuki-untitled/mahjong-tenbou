// CHANGELOG.md を、更新履歴の画面で表示できる形に読み取る。
// 仕様: docs/spec/changelog.md

/** 1 行の中の、文字・リンク・太字・コード。 */
export type Inline =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; href: string };

export interface ChangelogItem {
  inlines: Inline[];
  children: ChangelogItem[];
}

export interface ChangelogEntry {
  /** 見出し（例: `6.5.1 (2026-12-16)`、`5.0.x (2026-12-12〜12-13)`） */
  title: string;
  /** 見出しの先頭の版（例: `6.5.1`、`5.0.x`） */
  version: string;
  /** 見出しの `(` `)` の中（なければ空） */
  date: string;
  /** 項目の前の文 */
  paragraphs: Inline[][];
  items: ChangelogItem[];
}

const repoBlob = 'https://github.com/yuki-untitled/mahjong-tenbou/blob/main/';

/** リポジトリ内の相対リンクを、GitHub のリンクにする。 */
export const resolveHref = (href: string): string =>
  href.startsWith('./') ? `${repoBlob}${href.slice(2)}` : href;

const inlinePattern = /\*\*(.+?)\*\*|`(.+?)`|\[(.+?)\]\((.+?)\)/g;

/** `**太字**`・`` `コード` ``・`[文字](リンク)` を読み取る。 */
export const parseInline = (s: string): Inline[] => {
  const out: Inline[] = [];
  let last = 0;
  for (const m of s.matchAll(inlinePattern)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ type: 'text', text: s.slice(last, at) });
    if (m[1] !== undefined) out.push({ type: 'bold', text: m[1] });
    else if (m[2] !== undefined) out.push({ type: 'code', text: m[2] });
    else
      out.push({
        type: 'link',
        text: m[3] as string,
        href: resolveHref(m[4] as string)
      });
    last = at + m[0].length;
  }
  if (last < s.length) out.push({ type: 'text', text: s.slice(last) });
  return out;
};

const titlePattern = /^(\S+)(?:\s+\((.*)\))?$/;

/**
 * CHANGELOG.md の、`## ` で始まる見出しごとの内容を、新しい版から順に返す。
 * 最初の見出しより前の文と、「バージョンの付け方」の節は含めない。
 */
export const parseChangelog = (markdown: string): ChangelogEntry[] => {
  const entries: ChangelogEntry[] = [];
  let current: ChangelogEntry | null = null;
  // インデントの深さごとの、直近の項目
  const stack: ChangelogItem[] = [];
  for (const line of markdown.split('\n')) {
    const heading = /^## (.+)$/.exec(line);
    if (heading !== null) {
      const title = (heading[1] as string).trim();
      const m = titlePattern.exec(title);
      current = /^\d/.test(title)
        ? {
            title,
            version: m?.[1] ?? title,
            date: m?.[2] ?? '',
            paragraphs: [],
            items: []
          }
        : null;
      if (current !== null) entries.push(current);
      stack.length = 0;
      continue;
    }
    if (current === null || line.trim() === '') continue;
    const bullet = /^(\s*)- (.+)$/.exec(line);
    if (bullet === null) {
      current.paragraphs.push(parseInline(line.trim()));
      continue;
    }
    const depth = Math.floor((bullet[1] as string).length / 2);
    const item: ChangelogItem = {
      inlines: parseInline(bullet[2] as string),
      children: []
    };
    const parent = depth > 0 ? stack[depth - 1] : undefined;
    (parent === undefined ? current.items : parent.children).push(item);
    stack.length = depth;
    stack[depth] = item;
  }
  return entries;
};
