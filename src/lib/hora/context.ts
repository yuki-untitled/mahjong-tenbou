// 面子手の和了について、役・符の判定に使う情報を組み立てる。
// 仕様: docs/spec/refactoring.md#2-役判定の分割
import {
  type HandOptions,
  type Input,
  type Meld,
  instantiateMeld,
  nukiTiles
} from '../input';
import type { Rule } from '../rule';
import type { Table } from '../table';
import {
  type Tile,
  type TileCounts,
  type TileCountsIndex,
  chinitsuColor,
  colorStats,
  compareTiles,
  countsIndexToTile,
  honitsuColor,
  tileToCountsIndex,
  tilesToCounts
} from '../tile';
import type { Block } from '../tile/block';
import type { DecomposeResult } from '../tile/shanten';
import { countBy } from '../util';
import type { MentsuContext } from './types';

/** 分解結果から、待ちの形の候補（単騎・対子を含む）を列挙する。 */
export const waitingShapes = (
  decomposeResult: DecomposeResult
): (Block | TileCountsIndex)[] => {
  const toitsu = decomposeResult.blocks.filter(b => b.type === 'toitsu');
  const tatsu = decomposeResult.blocks.filter(
    b => b.type === 'kanchan' || b.type === 'penchan' || b.type === 'ryammen'
  )[0];
  if (toitsu.length === 2) {
    return toitsu;
  }
  return [
    tatsu ?? (decomposeResult.rest.findIndex(c => c === 1) as TileCountsIndex)
  ];
};

/** 待ちの形から、和了牌になりうる牌の添字を求める。 */
export const horaTileIndices = (
  tatsu: Block | TileCountsIndex
): TileCountsIndex[] => {
  if (typeof tatsu === 'number') return [tatsu];
  const { type, tile } = tatsu;
  if (type === 'ryammen') return [tile - 1, tile + 2] as TileCountsIndex[];
  if (type === 'penchan') {
    return tile % 9 === 0
      ? [(tile + 2) as TileCountsIndex]
      : [(tile - 1) as TileCountsIndex];
  }
  if (type === 'kanchan') return [(tile + 1) as TileCountsIndex];
  if (type === 'toitsu') return [tile];
  return [];
};

/** 和了牌の添字を、赤牌の残り枚数を考慮した牌に変換する（赤・非赤の両方がありうる場合は 2 つ）。 */
export const resolveHoraTiles = (
  indices: TileCountsIndex[],
  handAndMelds: Tile[],
  handAndMeldsCounts: TileCounts,
  red: Rule['red']
): Tile[] =>
  indices.flatMap(t => {
    if (handAndMeldsCounts[t] >= 4) return [];
    const tile = countsIndexToTile(t);
    if (tile.type !== 'z' && tile.n === 5) {
      const r = red[tile.type];
      if (
        r ===
        countBy(
          handAndMelds,
          t => compareTiles(t, { ...tile, red: true }) === 0
        )
      )
        return [{ ...tile, red: false } as Tile];
      if (
        4 - r ===
        countBy(
          handAndMelds,
          t => compareTiles(t, { ...tile, red: false }) === 0
        )
      )
        return [{ ...tile, red: true } as Tile];
      return [
        { ...tile, red: false },
        { ...tile, red: true }
      ];
    }
    return [tile];
  });

const meldToBlock = (m: Meld): Block => {
  if (m.tile === null) throw new Error();
  return {
    type: m.type === 'chii' ? 'shuntsu' : 'kotsu',
    tile: tileToCountsIndex(m.tile)
  } as Block;
};

export const buildMentsuContext = (
  table: Table,
  options: HandOptions,
  rule: Rule,
  input: Input,
  decomposeResult: DecomposeResult,
  tatsu: Block | TileCountsIndex,
  horaTile: Tile
): MentsuContext => {
  const meldTiles = input.melds.flatMap(meld =>
    instantiateMeld(meld, rule.red)
  );
  const handAndMeldBlocks = [
    ...decomposeResult.blocks,
    ...input.melds.map(meldToBlock)
  ];
  const allTiles = [...input.hand, horaTile, ...meldTiles];
  const allTilesCounts = tilesToCounts(allTiles);
  const allMentsu = [
    ...decomposeResult.blocks.filter(
      b => b.type === 'kotsu' || b.type === 'shuntsu'
    ),
    ...input.melds.flatMap(m => (m.tile === null ? [] : [meldToBlock(m)])),
    ...(typeof tatsu === 'number'
      ? []
      : tatsu.type === 'kanchan'
        ? [{ type: 'shuntsu', tile: tatsu.tile }]
        : tatsu.type === 'ryammen' || tatsu.type === 'penchan'
          ? [
              {
                type: 'shuntsu',
                tile: Math.min(tatsu.tile, tileToCountsIndex(horaTile))
              }
            ]
          : tatsu.type === 'toitsu'
            ? [{ type: 'kotsu', tile: tatsu.tile }]
            : [])
  ] as MentsuContext['allMentsu'];
  const head =
    decomposeResult.blocks.find(
      b => b.type === 'toitsu' && b.tile !== tileToCountsIndex(horaTile)
    )?.tile ?? tileToCountsIndex(horaTile);
  // 仕様: docs/spec/sanma.md#抜きドラ
  const typeTiles = [...allTiles, ...nukiTiles(input.nuki)];
  const typeTilesCounts = tilesToCounts(typeTiles);
  const stats = colorStats(typeTilesCounts);
  return {
    table,
    options,
    rule,
    input,
    decomposeResult,
    tatsu,
    horaTile,
    handAndMeldBlocks,
    allTiles,
    allTilesCounts,
    typeTiles,
    typeTilesCounts,
    allMentsu,
    head,
    honitsu: honitsuColor(stats),
    chinitsu: chinitsuColor(stats),
    menzen: input.melds.every(m => m.type === 'kan' && m.closed)
  };
};
