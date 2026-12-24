// 七対子・国士無双の和了の生成と、和了の重複の除去。
// 仕様: docs/spec/refactoring.md#2-役判定の分割
import { sumOfFu } from '../fu';
import {
  type HandOptions,
  type Input,
  isDoubleRiichi,
  isOpenRiichiRonYakuman,
  nukiTiles,
  riichiHan
} from '../input';
import type { Rule } from '../rule';
import { calculateBasePoint } from '../score';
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
  nextIndex,
  tileCountsFirstIndex,
  tileToCountsIndex,
  tilesToCounts
} from '../tile';
import { countBy, product2, sumBy, uniqueSorted } from '../util';
import type { Yaku, Yakuman } from '../yaku';
import { enabledYaku } from '../yaku-toggle';
import { resolveHoraTiles } from './context';
import {
  chitoitsuLocalYaku,
  finishLocalYaku,
  irregularLocalYaku,
  localContextCounts,
  situationalLocalYakuman
} from './local';
import type { Hora } from './types';

const ronAndTsumo: ('ron' | 'tsumo')[] = ['ron', 'tsumo'];

export const generateChitoitsuHora = (
  table: Table,
  input: Input,
  options: HandOptions,
  rule: Rule
): Hora[] => {
  const { hand, dora, uraDora, nuki } = input;
  const counts = tilesToCounts(hand);
  // 抜きドラの北も、牌の種類で決まる役（断么九・混一色・清一色・混老頭）とドラの数に含める。
  // 仕様: docs/spec/sanma.md#抜きドラ
  const typeCounts = tilesToCounts([...hand, ...nukiTiles(nuki)]);
  const stats = colorStats(typeCounts);
  const honitsu = honitsuColor(stats);
  const chinitsu = chinitsuColor(stats);

  const horaTiles: Tile[] = (() => {
    const tile = counts.flatMap((c, i) =>
      c === 1 ? countsIndexToTile(i as TileCountsIndex) : []
    )[0] as Tile;
    if (tile.type !== 'z' && tile.n === 5) {
      const r = rule.red[tile.type];
      if (
        r === 0 ||
        (r === 1 &&
          hand.some(t => compareTiles(t, { ...tile, red: true }) === 0))
      )
        return [{ ...tile, red: false }];
      if (
        r === 4 ||
        (r === 3 &&
          hand.some(t => compareTiles(t, { ...tile, red: false }) === 0))
      )
        return [{ ...tile, red: true }];
      return [
        { ...tile, red: false },
        { ...tile, red: true }
      ];
    }
    return [tile];
  })();

  return horaTiles.flatMap(horaTile => {
    const context = {
      table,
      options,
      rule,
      input,
      horaTile,
      counts: localContextCounts(input, horaTile)
    };
    const local = chitoitsuLocalYaku(context);
    const yakuman: Yakuman[] = [];
    // 大七星は、字一色に代える。仕様: docs/spec/local-yaku.md#七対子の形特殊な形の役
    if (
      !local.some(e => e.value.name === 'daichisei') &&
      typeCounts.every((c, i) => (i < tileCountsFirstIndex.z ? c === 0 : true))
    ) {
      yakuman.push({ type: 'yakuman', name: 'tsuiso', point: 1 });
    }
    // オープン立直へ放銃されたロン和了は役満。ツモ和了には影響しない。
    // 仕様: docs/spec/open-riichi.md#得点
    const yakumanBy = (by: 'ron' | 'tsumo'): Yakuman[] => [
      ...yakuman,
      ...local.flatMap(e =>
        e[by] && e.value.type === 'yakuman' ? [e.value] : []
      ),
      ...(by === 'ron' && isOpenRiichiRonYakuman(options, rule)
        ? [
            {
              type: 'yakuman' as const,
              name: 'open-riichi-ron' as const,
              point: 1
            }
          ]
        : [])
    ];

    const yaku: { yaku: Yaku; ron: boolean; tsumo: boolean }[] = [];
    if (options.riichi !== 'none') {
      yaku.push({
        yaku: {
          type: 'yaku',
          name: options.riichi,
          han: riichiHan(options.riichi)
        },
        ron: !isOpenRiichiRonYakuman(options, rule),
        tsumo: true
      });
      if (options.ippatsu) {
        yaku.push({
          yaku: { type: 'yaku', name: 'ippatsu', han: 1 },
          ron: true,
          tsumo: true
        });
      }
    }
    yaku.push({
      yaku: { type: 'yaku', name: 'tsumo', han: 1 },
      ron: false,
      tsumo: true
    });
    if (
      typeCounts.every((c, i) =>
        i % 9 === 0 || i % 9 === 8 || i >= tileCountsFirstIndex.z
          ? c === 0
          : true
      )
    ) {
      yaku.push({
        yaku: { type: 'yaku', name: 'tanyao', han: 1 },
        ron: true,
        tsumo: true
      });
    }
    if (options.rinshan && nuki > 0) {
      yaku.push({
        yaku: { type: 'yaku', name: 'rinshan', han: 1 },
        ron: false,
        tsumo: true
      });
    }
    if (
      options.haitei &&
      (isDoubleRiichi(options.riichi) ? !options.ippatsu : true)
    ) {
      yaku.push(
        {
          yaku: { type: 'yaku', name: 'hotei', han: 1 },
          ron: true,
          tsumo: false
        },
        {
          yaku: { type: 'yaku', name: 'haitei', han: 1 },
          ron: false,
          tsumo: true
        }
      );
    }
    yaku.push({
      yaku: { type: 'yaku', name: 'chitoitsu', han: 2 },
      ron: true,
      tsumo: true
    });
    if (
      typeCounts.every((c, i) =>
        i % 9 === 0 || i % 9 === 8 || i >= tileCountsFirstIndex.z
          ? true
          : c === 0
      )
    ) {
      yaku.push({
        yaku: { type: 'yaku', name: 'honroto', han: 2 },
        ron: true,
        tsumo: true
      });
    }
    if (honitsu !== null) {
      yaku.push({
        yaku: { type: 'yaku', name: 'honitsu', han: 3 },
        ron: true,
        tsumo: true
      });
    }
    if (chinitsu !== null) {
      yaku.push({
        yaku: { type: 'yaku', name: 'chinitsu', han: 6 },
        ron: true,
        tsumo: true
      });
    }
    const all = [...hand, horaTile];
    const allTypeCounts = tilesToCounts([...all, ...nukiTiles(nuki)]);
    const d = sumBy(
      dora,
      t => allTypeCounts[nextIndex(tileToCountsIndex(t), rule.players)] ?? 0
    );
    if (d > 0) {
      yaku.push({
        yaku: { type: 'yaku', name: 'dora', han: d },
        ron: true,
        tsumo: true
      });
    }
    // 裏ドラは、立直しているときだけ数える（七対子は門前）。
    // 仕様: docs/spec/ura-dora.md#数え方
    const u =
      options.riichi === 'none'
        ? 0
        : sumBy(
            uraDora,
            t =>
              allTypeCounts[nextIndex(tileToCountsIndex(t), rule.players)] ?? 0
          );
    if (u > 0) {
      yaku.push({
        yaku: { type: 'yaku', name: 'ura-dora', han: u },
        ron: true,
        tsumo: true
      });
    }
    const r = countBy(all, t => t.type !== 'z' && t.n === 5 && t.red);
    if (r > 0) {
      yaku.push({
        yaku: { type: 'yaku', name: 'red-dora', han: r },
        ron: true,
        tsumo: true
      });
    }
    if (nuki > 0) {
      yaku.push({
        yaku: { type: 'yaku', name: 'nuki-dora', han: nuki },
        ron: true,
        tsumo: true
      });
    }

    yaku.push(
      ...local.flatMap(e =>
        e.value.type === 'yaku'
          ? [{ yaku: e.value, ron: e.ron, tsumo: e.tsumo }]
          : []
      )
    );

    // 北を抜いた直後の嶺上開花は、ツモ和了のみ。
    return (
      options.tenho || (options.rinshan && nuki > 0)
        ? (['tsumo'] as ('ron' | 'tsumo')[])
        : ronAndTsumo
    ).map(by => {
      const finished = finishLocalYaku(
        yaku.flatMap(y => (y[by] ? [y.yaku] : [])),
        by,
        context
      );
      const all = enabledYaku(
        [
          ...yakumanBy(by),
          ...finished.yakuman,
          ...(options.tenho
            ? [
                {
                  type: 'yakuman' as const,
                  name:
                    table.seat === 'east'
                      ? ('tenho' as const)
                      : ('chiho' as const),
                  point: 1
                }
              ]
            : [])
        ],
        rule.disabledYaku
      );
      return {
        type: 'chitoitsu' as const,
        by,
        horaTile,
        yaku:
          all.length > 0 ? all : enabledYaku(finished.yaku, rule.disabledYaku)
      };
    });
  });
};

export const generateKokushiHora = (
  table: Table,
  counts: TileCounts,
  options: HandOptions,
  rule: Rule,
  input: Input
): Hora[] => {
  const { nuki } = input;
  const local = (horaTile: Tile, by: 'tsumo' | 'ron') =>
    situationalLocalYakuman(
      { table, options, rule, input, horaTile, counts },
      by
    );
  const lack = counts.flatMap((c, i) =>
    (i % 9 === 0 || i % 9 === 8 || i >= tileCountsFirstIndex.z) && c === 0
      ? [i as TileCountsIndex]
      : []
  );
  const wait13 = lack.length === 0;
  const horaTiles = wait13
    ? [...Array(34)].flatMap((_, i) =>
        i % 9 === 0 || i % 9 === 8 || i >= tileCountsFirstIndex.z
          ? [countsIndexToTile(i as TileCountsIndex)]
          : []
      )
    : [countsIndexToTile(lack[0] as TileCountsIndex)];

  if (options.tenho) {
    return horaTiles.map(horaTile => ({
      type: 'kokushi',
      by: 'tsumo',
      horaTile,
      yaku: [
        {
          type: 'yakuman',
          name: wait13 ? 'kokushi-13' : 'kokushi',
          point: wait13 && rule.kokushi13DoubleYakuman ? 2 : 1
        },
        {
          type: 'yakuman',
          name: table.seat === 'east' ? 'tenho' : 'chiho',
          point: 1
        },
        ...local(horaTile, 'tsumo')
      ]
    }));
  }

  // 北を抜いた直後の嶺上開花は、ツモ和了のみ。
  const bys =
    options.rinshan && nuki > 0
      ? (['tsumo'] as ('ron' | 'tsumo')[])
      : ronAndTsumo;
  return product2(horaTiles, bys).map(([horaTile, by]) => ({
    type: 'kokushi',
    by,
    horaTile,
    yaku: [
      {
        type: 'yakuman',
        name: wait13 ? 'kokushi-13' : 'kokushi',
        point: wait13 && rule.kokushi13DoubleYakuman ? 2 : 1
      },
      ...(by === 'ron' && isOpenRiichiRonYakuman(options, rule)
        ? [
            {
              type: 'yakuman' as const,
              name: 'open-riichi-ron' as const,
              point: 1
            }
          ]
        : []),
      ...local(horaTile, by)
    ]
  }));
};

/** 南北戦争・七星無靠・十三不塔・十三無靠の和了の生成。`input.hand` は 13 枚。 */
// 仕様: docs/spec/local-yaku.md#七対子の形特殊な形の役
export const generateIrregularHora = (
  table: Table,
  input: Input,
  options: HandOptions,
  rule: Rule
): Hora[] => {
  if (input.hand.length !== 13 || input.melds.length > 0) return [];
  const handAndNuki = [...input.hand, ...nukiTiles(input.nuki)];
  const all = [...Array(34)].map((_, i) => i as TileCountsIndex);
  return resolveHoraTiles(
    all,
    handAndNuki,
    tilesToCounts(handAndNuki),
    rule.red
  ).flatMap(horaTile => {
    const counts = tilesToCounts([...input.hand, horaTile]);
    const ids = irregularLocalYaku(counts, rule, options.tenho);
    if (ids.length === 0) return [];
    // 天和・地和は、和了の形がある役（南北戦争・七星無靠）にだけ足す。
    const hasShape = ids.some(id => !id.startsWith('shisan-'));
    return (options.tenho ? (['tsumo'] as const) : ronAndTsumo).map(by => ({
      type: 'irregular' as const,
      by,
      horaTile,
      yaku: [
        ...ids.map(name => ({
          type: 'yakuman' as const,
          name: name as Yakuman['name'],
          point: 1
        })),
        ...(options.tenho && hasShape
          ? [
              {
                type: 'yakuman' as const,
                name:
                  table.seat === 'east'
                    ? ('tenho' as const)
                    : ('chiho' as const),
                point: 1
              }
            ]
          : []),
        ...(by === 'ron' && isOpenRiichiRonYakuman(options, rule)
          ? [
              {
                type: 'yakuman' as const,
                name: 'open-riichi-ron' as const,
                point: 1
              }
            ]
          : []),
        ...situationalLocalYakuman(
          { table, options, rule, input, horaTile, counts },
          by
        )
      ]
    }));
  });
};

export const uniqueHoras = (horas: Hora[], rule: Rule): Hora[] => {
  const ret = [...horas];
  ret.sort((a, b) => {
    const t = compareTiles(a.horaTile, b.horaTile);
    if (t !== 0) return t;
    if (a.by !== b.by) return a.by === 'tsumo' ? 1 : -1;
    // 縛りで和了れない分け方は、後ろにする。仕様: docs/spec/local-yaku.md#ローカル役縛り
    if (
      rule.localYakuShibari &&
      (a.yaku.length === 0) !== (b.yaku.length === 0)
    )
      return a.yaku.length === 0 ? 1 : -1;
    // 点数が同じ分け方は、符が高いほうを選ぶ。仕様: docs/spec/score-calculation.md#手牌の分け方が複数あるとき
    const af = a.type === 'mentsu' ? sumOfFu(a.fu) : 25;
    const bf = b.type === 'mentsu' ? sumOfFu(b.fu) : 25;
    if (
      a.yaku.some(y => y.type === 'yakuman') ||
      b.yaku.some(y => y.type === 'yakuman')
    )
      return (
        sumBy(b.yaku, y => (y.type === 'yakuman' ? y.point : 0)) -
          sumBy(a.yaku, y => (y.type === 'yakuman' ? y.point : 0)) || bf - af
      );
    const ah = sumBy(a.yaku, y => (y.type === 'yaku' ? y.han : 0));
    const bh = sumBy(b.yaku, y => (y.type === 'yaku' ? y.han : 0));
    if (ah >= 5 || bh >= 5) return bh - ah || bf - af;
    const ap = calculateBasePoint(af, ah, rule.roundedMangan, false);
    const bp = calculateBasePoint(bf, bh, rule.roundedMangan, false);
    if (ap !== bp) return bp - ap;
    return bh - ah || bf - af;
  });

  return uniqueSorted(
    ret,
    (a, b) => compareTiles(a.horaTile, b.horaTile) === 0 && a.by === b.by
  );
};
