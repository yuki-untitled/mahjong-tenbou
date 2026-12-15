import type { Rule } from '../rule';
import { type Wind, winds } from '../table';
import { countBy } from '../util';

export type NumberTile = {
  type: 'm' | 'p' | 's';
} & (
  | {
      n: 1 | 2 | 3 | 4 | 6 | 7 | 8 | 9;
    }
  | {
      n: 5;
      red: boolean;
    }
);
export interface WindTile {
  type: 'z';
  n: 1 | 2 | 3 | 4;
}
export interface DragonTile {
  type: 'z';
  n: 5 | 6 | 7;
}
export interface Back {
  type: 'back';
}
export type CharacterTile = WindTile | DragonTile;
export type Tile = NumberTile | CharacterTile;
export type TileOrBack = Tile | Back;

export type TileCount = 0 | 1 | 2 | 3 | 4;
type TC = TileCount;
export type NumberTileCounts = [TC, TC, TC, TC, TC, TC, TC, TC, TC];
export type CharacterTileCounts = [TC, TC, TC, TC, TC, TC, TC];
export type TileCounts = [
  ...NumberTileCounts,
  ...NumberTileCounts,
  ...NumberTileCounts,
  ...CharacterTileCounts
];
export type TileCountsIndex =
  | 0
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20
  | 21
  | 22
  | 23
  | 24
  | 25
  | 26
  | 27
  | 28
  | 29
  | 30
  | 31
  | 32
  | 33;
export type NumberTileCountsIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type CharacterTileCountsIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type ColorStats = { m: number; p: number; s: number; z: number };

export interface TileAvailability {
  tile: Tile;
  count: number;
}

export const tileCountsFirstIndex = {
  m: 0,
  p: 9,
  s: 18,
  z: 27
} as const;

export const compareTiles = (a: Tile, b: Tile) =>
  a.type !== b.type
    ? a.type.localeCompare(b.type)
    : a.type !== 'z' && b.type !== 'z' && a.n === 5 && b.n === 5
      ? (a.red ? 1 : 0) - (b.red ? 1 : 0)
      : a.n - b.n;

/** 牌の存在判定に使うルールの項目。 */
export type TileRule = Pick<Rule, 'red' | 'players'>;

/** その人数の麻雀に存在する牌か。3 人麻雀には、2 萬〜8 萬がない。 */
// 仕様: docs/spec/sanma.md#牌と入力
export const isTileInGame = (players: Rule['players'], tile: Tile) =>
  !(players === 3 && tile.type === 'm' && tile.n >= 2 && tile.n <= 8);

export const isAvailableTiles = (
  { red, players }: TileRule,
  existing: Tile[],
  toUse: Tile[]
): boolean => {
  const merged = [...existing, ...toUse];
  if (merged.some(t => !isTileInGame(players, t))) return false;
  const counts = [...Array(34)].map(() => 0) as TileCounts;
  for (const t of merged) {
    counts[tileToCountsIndex(t)] += 1;
  }
  if (counts.some(c => c > 4)) return false;
  const fiveCounts = merged.reduce(
    (acc, cur) =>
      cur.type === 'z' || cur.n !== 5
        ? acc
        : {
            ...acc,
            [cur.type]: cur.red
              ? [acc[cur.type][0], (acc[cur.type][1] as number) + 1]
              : [(acc[cur.type][0] as number) + 1, acc[cur.type][1]]
          },
    { m: [0, 0], p: [0, 0], s: [0, 0] }
  );
  return (['m', 'p', 's'] as const).every(
    type =>
      (fiveCounts[type][0] as number) <= 4 - red[type] &&
      (fiveCounts[type][1] as number) <= red[type]
  );
};

export const tileAvailableCount = (
  { red, players }: TileRule,
  existing: Tile[],
  toUse: Tile
): number | null => {
  if (!isTileInGame(players, toUse)) return null;
  const count = countBy(existing, t => compareTiles(t, toUse) === 0);
  if (toUse.type !== 'z' && toUse.n === 5) {
    const r = red[toUse.type];
    if ((r === 4 && !toUse.red) || (r === 0 && toUse.red)) return null;
    return toUse.red ? r - count : 4 - r - count;
  }
  return 4 - count;
};

export const tileToCountsIndex = (tile: Tile): TileCountsIndex =>
  (tileCountsFirstIndex[tile.type] + tile.n - 1) as TileCountsIndex;

export const countsIndexToTile = (index: TileCountsIndex): Tile => {
  const type = (() => {
    if (index < 9) return 'm';
    if (index < 18) return 'p';
    if (index < 27) return 's';
    return 'z';
  })();
  const n = ((index % 9) + 1) as Tile['n'];
  if (type !== 'z' && n === 5) {
    return { type, n, red: false };
  }
  return { type, n } as Tile;
};

export const tilesToCounts = (tiles: Tile[]): TileCounts => {
  const counts = [...Array(34)].map(() => 0) as TileCounts;
  for (const t of tiles) {
    counts[tileToCountsIndex(t)] += 1;
  }
  if (counts.some(c => c > 4)) throw new Error();
  return counts;
};

/** ドラ表示牌の添字から、ドラの添字を求める。3 人麻雀では、1 萬の次は 9 萬（9 萬の次は 1 萬）。 */
// 仕様: docs/spec/sanma.md#ドラ
export const nextIndex = (
  index: TileCountsIndex,
  players: Rule['players'] = 4
): TileCountsIndex =>
  (players === 3 && index === 0
    ? 8
    : players === 3 && index === 8
      ? 0
      : index < tileCountsFirstIndex.z
        ? ((index + 1) % 9) + Math.floor(index / 9) * 9
        : index < tileCountsFirstIndex.z + 4
          ? tileCountsFirstIndex.z + ((index - tileCountsFirstIndex.z + 1) % 4)
          : tileCountsFirstIndex.z +
            4 +
            ((index - (tileCountsFirstIndex.z + 4) + 1) %
              3)) as TileCountsIndex;

export const colorStats = (counts: TileCounts): ColorStats =>
  counts.reduce(
    (acc, cur, i) =>
      i < tileCountsFirstIndex.p
        ? { ...acc, m: acc.m + cur }
        : i < tileCountsFirstIndex.s
          ? { ...acc, p: acc.p + cur }
          : i < tileCountsFirstIndex.z
            ? { ...acc, s: acc.s + cur }
            : { ...acc, z: acc.z + cur },
    { m: 0, p: 0, s: 0, z: 0 }
  );

export const honitsuColor = ({
  m,
  p,
  s,
  z
}: ColorStats): 'm' | 'p' | 's' | null => {
  if (m > 0 && p === 0 && s === 0 && z > 0) return 'm';
  if (m === 0 && p > 0 && s === 0 && z > 0) return 'p';
  if (m === 0 && p === 0 && s > 0 && z > 0) return 's';
  return null;
};

export const chinitsuColor = ({
  m,
  p,
  s,
  z
}: ColorStats): 'm' | 'p' | 's' | null => {
  if (m > 0 && p === 0 && s === 0 && z === 0) return 'm';
  if (m === 0 && p > 0 && s === 0 && z === 0) return 'p';
  if (m === 0 && p === 0 && s > 0 && z === 0) return 's';
  return null;
};

/** `123m055p77z` 形式（0 は赤五）の文字列を牌の配列にする。 */
export const parseTiles = (s: string): Tile[] => {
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

export const tilesToMpsz = (tiles: Tile[]) =>
  [...tiles, null].reduce(
    (acc, cur) =>
      cur === null
        ? { ...acc, s: acc.s + (acc.last === null ? '' : acc.last.type) }
        : {
            last: cur,
            s:
              acc.s +
              (acc.last !== null && acc.last.type !== cur.type
                ? acc.last.type
                : '') +
              (cur.type !== 'z' && cur.n === 5 && cur.red ? '0' : `${cur.n}`)
          },
    {
      last: null as Tile | null,
      s: ''
    }
  ).s;

/** 風牌（東・南・西・北）の牌の添字。 */
export const windTileIndex = (wind: Wind): TileCountsIndex =>
  (tileCountsFirstIndex.z + winds.indexOf(wind)) as TileCountsIndex;
