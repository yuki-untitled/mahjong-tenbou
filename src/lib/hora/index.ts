// 和了（役・符・和了牌）の生成。
// 仕様: docs/spec/refactoring.md#2-役判定の分割
import { fu } from '../fu';
import {
  type HandOptions,
  type Input,
  instantiateMeld,
  nukiTiles
} from '../input';
import type { Rule } from '../rule';
import type { Table } from '../table';
import { type Tile, tileToCountsIndex, tilesToCounts } from '../tile';
import type { DecomposeResult } from '../tile/shanten';
import {
  buildMentsuContext,
  horaTileIndices,
  resolveHoraTiles,
  waitingShapes
} from './context';
import type { Hora, MentsuContext, MentsuHora } from './types';
import { yakuDetectors } from './yaku';
import { tenho, yakumanDetectors } from './yakuman';

export type { Hora, MentsuHora, SpecialHora } from './types';
export {
  generateChitoitsuHora,
  generateKokushiHora,
  uniqueHoras
} from './special';

/** 1 つの分解・1 つの和了牌について、ツモ和了とロン和了（成立する方）を生成する。 */
const horaForTile = (c: MentsuContext): Hora[] => {
  const makeHora = (
    by: 'tsumo' | 'ron',
    yaku: MentsuHora['yaku']
  ): MentsuHora => ({
    type: 'mentsu',
    by,
    horaTile: c.horaTile,
    melds: c.input.melds,
    fu: fu(
      c.decomposeResult,
      c.input.melds,
      tileToCountsIndex(c.horaTile),
      by,
      c.table,
      c.rule
    ),
    yaku
  });

  const yakuman = [...yakumanDetectors.flatMap(d => d(c)), ...tenho(c)];
  if (c.input.melds.length === 0 && c.input.nuki === 0 && c.options.tenho) {
    // 天和・地和は、ツモ和了のみ。
    return [
      makeHora(
        'tsumo',
        yakuman.flatMap(y => (y.tsumo ? [y.value] : []))
      )
    ];
  }

  const yaku = yakuDetectors.flatMap(d => d(c));
  const pick = (by: 'tsumo' | 'ron') =>
    yakuman.some(y => y[by])
      ? yakuman.flatMap(y => (y[by] ? [y.value] : []))
      : yaku.flatMap(y => (y[by] ? [y.value] : []));

  const tsumo = makeHora('tsumo', pick('tsumo'));
  const ron = makeHora('ron', pick('ron'));

  if (c.options.rinshan && tsumo.yaku.some(y => y.name === 'rinshan')) {
    return [tsumo];
  }
  if (c.options.chankan && ron.yaku.some(y => y.name === 'chankan')) {
    return [ron];
  }
  return [tsumo, ron];
};

export const generateHora = (
  table: Table,
  options: HandOptions,
  decomposeResults: DecomposeResult[],
  input: Input,
  rule: Rule
): Hora[] => {
  const meldTiles = input.melds.flatMap(meld =>
    instantiateMeld(meld, rule.red)
  );
  // 抜きドラの北も、同じ牌の 5 枚目を除くために数える。
  const handAndMelds: Tile[] = [
    ...input.hand,
    ...meldTiles,
    ...nukiTiles(input.nuki)
  ];
  const handAndMeldsCounts = tilesToCounts(handAndMelds);

  return decomposeResults.flatMap(decomposeResult =>
    waitingShapes(decomposeResult).flatMap(tatsu =>
      resolveHoraTiles(
        horaTileIndices(tatsu),
        handAndMelds,
        handAndMeldsCounts,
        rule.red
      ).flatMap(horaTile =>
        horaForTile(
          buildMentsuContext(
            table,
            options,
            rule,
            input,
            decomposeResult,
            tatsu,
            horaTile
          )
        )
      )
    )
  );
};
