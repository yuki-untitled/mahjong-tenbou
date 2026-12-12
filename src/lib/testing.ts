import { sumOfFu } from './fu';
// テスト用の補助関数。本番コードからは読み込まない。
// 仕様: docs/spec/refactoring.md#5-テスト
import type { HandOptions, Input, Meld } from './input';
import type { Result } from './result';
import type { Rule } from './rule';
import { initialState } from './store/state';
import type { Table } from './table';
import { type Tile, tilesToMpsz } from './tile';

/** `123m055p77z` 形式（0 は赤五）の文字列を牌の配列にする。 */
export const tiles = (s: string): Tile[] => {
  const ret: Tile[] = [];
  let digits = '';
  for (const c of s.replace(/\s/g, '')) {
    if (/[0-9]/.test(c)) {
      digits += c;
    } else if (/[mpsz]/.test(c)) {
      for (const d of digits) {
        const n = Number.parseInt(d);
        const type = c as 'm' | 'p' | 's' | 'z';
        ret.push(
          (type !== 'z' && (n === 0 || n === 5)
            ? { type, n: 5, red: n === 0 }
            : { type, n }) as Tile
        );
      }
      digits = '';
    } else {
      throw new Error(`Invalid char: ${c}`);
    }
  }
  if (digits !== '') throw new Error(`Missing suit: ${digits}`);
  return ret;
};

export const tile = (s: string): Tile => {
  const [t] = tiles(s);
  if (typeof t === 'undefined') throw new Error('Empty');
  return t;
};

export const pon = (s: string): Meld => ({ type: 'pon', tile: tile(s) });
export const chii = (s: string, includeRed = false): Meld =>
  ({ type: 'chii', tile: tile(s), includeRed }) as Meld;
export const minkan = (s: string): Meld => ({
  type: 'kan',
  tile: tile(s),
  closed: false
});
export const ankan = (s: string): Meld => ({
  type: 'kan',
  tile: tile(s),
  closed: true
});

export const defaultRule = (): Rule =>
  structuredClone(initialState.currentRule);
export const defaultTable = (): Table => structuredClone(initialState.table);
export const defaultOptions = (): HandOptions =>
  structuredClone(initialState.handOptions);

export const input = (
  hand: string,
  melds: Meld[] = [],
  dora = '',
  nuki = 0,
  uraDora = ''
): Input => ({
  hand: tiles(hand),
  melds,
  dora: tiles(dora),
  uraDora: tiles(uraDora),
  nuki
});

/** 結果を、比較しやすい文字列の配列に要約する。 */
export const summarize = (result: Result): unknown => {
  if (result === null) return null;
  const availabilities = (list: { tile: Tile; count: number }[]): string[] =>
    list.map(a => `${tilesToMpsz([a.tile])}x${a.count}`);
  switch (result.type) {
    case 'just-hora':
      return 'just-hora';
    case 'tempai':
      return { tempai: availabilities(result.tileAvailabilities) };
    case 'discard-shanten':
      return {
        discards: result.discards.map(d => ({
          discard: tilesToMpsz([d.tile]),
          next: summarize(
            d.next.type === 'tempai'
              ? d.next
              : { type: 'hora-shanten', info: d.next.info }
          )
        }))
      };
    case 'hora-shanten':
      if (result.info.type === 'shanten') {
        return {
          shanten: result.info.shanten,
          tiles: availabilities(result.info.tileAvailabilities)
        };
      }
      return result.info.hora.map(h => ({
        tile: tilesToMpsz([h.horaTile]),
        by: h.by,
        type: h.type,
        fu: h.type === 'mentsu' ? sumOfFu(h.fu) : 25,
        yaku: h.yaku.map(y =>
          y.type === 'yaku' ? `${y.name}:${y.han}` : `${y.name}:y${y.point}`
        )
      }));
  }
};
