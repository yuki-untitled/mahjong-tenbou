// ローカル役の判定。役の一覧と飜数は local-yaku.ts。
// 仕様: docs/spec/local-yaku.md#役の表
import { type HandOptions, type Input, nukiTiles } from '../input';
import { type LocalYakuId, localYakuTable } from '../local-yaku';
import type { Rule } from '../rule';
import type { Table } from '../table';
import {
  type Tile,
  type TileCounts,
  type TileCountsIndex,
  chinitsuColor,
  colorStats,
  tileCountsFirstIndex,
  tileToCountsIndex,
  tilesToCounts,
  windTileIndex
} from '../tile';
import { minShanten, waitingTiles } from '../tile/shanten';
import type { Yaku, Yakuman } from '../yaku';
import type { Entry, MentsuContext } from './types';

export type LocalEntry = Entry<Yaku>;

/** 和了の形によらず使う情報。`counts` は抜きドラの北を含む、和了牌を含む全ての牌。 */
export interface LocalContext {
  table: Table;
  options: HandOptions;
  rule: Rule;
  input: Input;
  horaTile: Tile;
  counts: TileCounts;
}

const z = tileCountsFirstIndex.z;
const [east, south, west, north, white, green, red] = [0, 1, 2, 3, 4, 5, 6].map(
  i => z + i
) as [number, number, number, number, number, number, number];
const m = (n: number) => tileCountsFirstIndex.m + n - 1;
const p = (n: number) => tileCountsFirstIndex.p + n - 1;
const s = (n: number) => tileCountsFirstIndex.s + n - 1;
const suitFirst = [m(1), p(1), s(1)] as const;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const winds = [east, south, west, north];

const at = (counts: TileCounts, i: number) =>
  counts[i as TileCountsIndex] as number;
/** 使っている牌の種類がすべて `allowed` に含まれるか。 */
const onlyUses = (counts: TileCounts, allowed: readonly number[]) =>
  counts.every((n, i) => n === 0 || allowed.includes(i));

/** 役 1 つ。飜数は表の値（`menzen` が false なら鳴きの値）。 */
const entry = (
  id: LocalYakuId,
  menzen: boolean,
  ron = true,
  tsumo = true
): LocalEntry => {
  const { han } = localYakuTable[id];
  const value: Yaku =
    han.kind === 'yakuman'
      ? { type: 'yakuman', name: id as Yakuman['name'], point: 1 }
      : {
          type: 'yaku',
          name: id as never,
          han: han.kind === 'kui' ? (menzen ? han.menzen : han.open) : han.han
        };
  return { value, ron, tsumo };
};

/** ルールで有効な役だけを返す補助。門前のみの役は、鳴いていれば除く。 */
const collector = (rule: Rule, menzen: boolean) => {
  const list: LocalEntry[] = [];
  const has = (id: LocalYakuId) => rule.localYaku.includes(id);
  const add = (
    id: LocalYakuId,
    condition: boolean,
    by: { ron?: boolean; tsumo?: boolean } = {}
  ): boolean => {
    const { kind } = localYakuTable[id].han;
    if (!has(id) || !condition || (kind === 'menzen-only' && !menzen))
      return false;
    list.push(entry(id, menzen, by.ron ?? true, by.tsumo ?? true));
    return true;
  };
  return { list, add, has };
};

/** 門前清一色の 13 枚の待ちの種類の数。清一色でなければ 0。 */
const chinitsuWaits = (c: LocalContext): number => {
  const hand = tilesToCounts(c.input.hand);
  if (
    c.input.melds.length > 0 ||
    c.input.hand.length !== 13 ||
    chinitsuColor(colorStats(c.counts)) === null
  )
    return 0;
  const { shanten, results } = minShanten(hand, 0);
  return shanten === 0 ? waitingTiles(results, hand).length : 0;
};

/** 牌の種類・枚数だけで決まる役と、指定で決まる役。どの和了の形にも使う。 */
const commonYaku = (
  c: LocalContext,
  menzen: boolean,
  shape: { chitoitsu: boolean; toitoi: boolean }
): LocalEntry[] => {
  const { counts, rule, options, input, table } = c;
  const { list, add, has } = collector(rule, menzen);
  const stats = colorStats(counts);
  const noCall = input.melds.length === 0;

  add(
    'umensai',
    stats.m > 0 &&
      stats.p > 0 &&
      stats.s > 0 &&
      winds.some(i => at(counts, i) > 0) &&
      [white, green, red].some(i => at(counts, i) > 0)
  );
  const greens = [s(2), s(3), s(4), s(6), s(8)];
  add(
    'tanhonho',
    onlyUses(counts, [p(2), p(4), p(8), ...greens, ...winds, white, green])
  );
  add('benikujaku', onlyUses(counts, [s(1), s(5), s(7), s(9), red]));
  add('koitten', onlyUses(counts, [...greens, red]) && at(counts, red) > 0);
  add(
    'heiiso',
    (shape.toitoi || shape.chitoitsu) &&
      onlyUses(counts, [p(2), p(4), p(8), ...winds])
  );
  add(
    'hyakumangoku',
    stats.p + stats.s + stats.z === 0 &&
      // 槓子は 4 枚とも数える。
      counts.reduce((acc: number, n, i) => acc + n * (i + 1), 0) >= 100
  );

  const pairs = (indices: readonly number[]) =>
    noCall &&
    onlyUses(counts, indices) &&
    indices.every(i => at(counts, i) === 2);
  const twoToEight = (first: (n: number) => number) =>
    range(7).map(i => first(i + 2));
  add('daisharin', pairs(twoToEight(p)));
  add('daichikurin', pairs(twoToEight(s)));
  add('daisurin', pairs(twoToEight(m)));
  add(
    'shosharin',
    pairs(range(7).map(i => p(i + 1))) || pairs(range(7).map(i => p(i + 3)))
  );

  const waits =
    has('chiiren-poto') || has('paaren-poto') ? chinitsuWaits(c) : 0;
  add('chiiren-poto', waits === 7);
  add('paaren-poto', waits === 8);

  add(
    'renho',
    options.firstTurn && table.seat !== 'east' && noCall && input.nuki === 0,
    { tsumo: false }
  );
  add('kanfuri', options.kanDiscard, { tsumo: false });
  add('tsubame-gaeshi', options.riichiDiscard, { tsumo: false });
  add('paarenchan', options.eighthWin);
  add('pohoi-paarenchan', options.renchanBreak);
  return list;
};

/** 七対子のローカル役。 */
export const chitoitsuLocalYaku = (c: LocalContext): LocalEntry[] => {
  const { counts, rule } = c;
  const { list, add } = collector(rule, true);
  add(
    'sangen-chitoi',
    [white, green, red].every(i => at(counts, i) >= 2)
  );
  add(
    'sushi-chitoi',
    winds.every(i => at(counts, i) >= 2)
  );
  add(
    'daichisei',
    range(7).every(i => at(counts, z + i) === 2)
  );
  return [...commonYaku(c, true, { chitoitsu: true, toitoi: false }), ...list];
};

/** 面子手のローカル役。 */
export const mentsuLocalYaku = (c: MentsuContext): LocalEntry[] => {
  const { rule, menzen, head, allMentsu, table, tatsu } = c;
  const counts = c.typeTilesCounts;
  const { list, add, has } = collector(rule, menzen);
  const kotsu = allMentsu.flatMap(x => (x.type === 'kotsu' ? [x.tile] : []));
  const shuntsu = allMentsu.flatMap(x =>
    x.type === 'shuntsu' ? [x.tile] : []
  );
  const toitoi = shuntsu.length === 0;
  const k = (i: number) => kotsu.includes(i as TileCountsIndex);
  const sj = (i: number) => shuntsu.includes(i as TileCountsIndex);
  const suits = [0, 1, 2] as const;
  /** 3 色に 1 つずつ当てはめる、すべての順番 */
  const orders = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0]
  ] as const;
  const sameSuit = (
    starts: readonly number[],
    steps: readonly number[],
    pred: (i: number) => boolean
  ) =>
    suitFirst.some(first =>
      starts.some(n => steps.every(d => pred(first + n + d)))
    );

  // 刻子の役
  const four = sameSuit(range(6), [0, 1, 2, 3], k);
  add('surenko', four);
  if (!(four && has('surenko')))
    add('sanrenko', sameSuit(range(7), [0, 1, 2], k));
  const sameShuntsu = Math.max(
    0,
    ...shuntsu.map(t => shuntsu.filter(u => u === t).length)
  );
  const yonjun = add('isshoku-yonjun', sameShuntsu === 4);
  if (!yonjun) add('isshoku-sanjun', sameShuntsu >= 3);
  const windKotsu = winds.filter(k);
  const otakaze =
    windKotsu.length === 3 &&
    !windKotsu.includes(windTileIndex(table.round)) &&
    !windKotsu.includes(windTileIndex(table.seat)) &&
    add('otakaze-sanko', true);
  if (!otakaze) add('sanfonko', windKotsu.length === 3);
  add('suutsuko', kotsu.filter(t => t >= z).length === 4);
  add(
    'sanshoku-renko',
    range(7).some(n =>
      orders.some(order =>
        order.every((suit, i) => k((suitFirst[suit] as number) + n + i))
      )
    )
  );
  add('chosanko', sameSuit([0], [0, 4, 8], k));
  add('chopaiko', sameSuit(range(5), [0, 2, 4], k));
  add('sujipaiko', sameSuit(range(3), [0, 3, 6], k));

  const sanshokuDoko = range(9).some(n => suits.every(t => k(t * 9 + n)));
  const shotate = add(
    'shotate',
    head < z &&
      suits
        .filter(t => t !== Math.floor(head / 9))
        .every(t => k(t * 9 + (head % 9)))
  );
  if (!shotate)
    add(
      'nidoko',
      !sanshokuDoko &&
        range(9).some(n => suits.filter(t => k(t * 9 + n)).length === 2)
    );

  // 順子の役
  const pairs = [...new Set(shuntsu)].filter(
    t => shuntsu.filter(u => u === t).length === 2
  );
  const chinpeko = add(
    'chinpeko',
    pairs.length === 2 && (pairs[0] as number) % 9 === (pairs[1] as number) % 9
  );
  const of = (suit: number) =>
    shuntsu.filter(t => Math.floor(t / 9) === suit).sort((a, b) => a - b);
  const [man, sou] = [of(0), of(2)];
  const shanron = add(
    'shanron-chonchu',
    head >= p(1) &&
      head <= p(9) &&
      man.length === 2 &&
      sou.length === 2 &&
      man.every((t, i) => t % 9 === (sou[i] as number) % 9) &&
      (man[1] as number) - (man[0] as number) >= 3
  );
  const sanshokuDojun = range(7).some(n => suits.every(t => sj(t * 9 + n)));
  if (!sanshokuDojun && !chinpeko && !shanron)
    add(
      'kyandonho',
      range(7).some(n => suits.filter(t => sj(t * 9 + n)).length === 2)
    );
  const tsukan = orders.some(order =>
    order.every((suit, i) => sj((suitFirst[suit] as number) + i * 3))
  );
  const tanron = add('tanron', tsukan && typeof tatsu === 'number');
  if (!tanron) add('sanshoku-tsukan', tsukan);
  add(
    'ushin-tsukan',
    typeof tatsu !== 'number' &&
      tatsu.type === 'kanchan' &&
      tatsu.tile % 9 === 3 &&
      [0, 3, 6].every(d => sj(Math.floor(tatsu.tile / 9) * 9 + d))
  );
  add('kinmonkyo', sameSuit([0], [0, 2, 4, 6], sj));

  // 特定の形の役
  const groups = [...kotsu, head];
  const exactly = (indices: readonly number[]) =>
    toitoi &&
    groups.length === indices.length &&
    indices.every(i => groups.includes(i as TileCountsIndex));
  const greens = [s(2), s(3), s(4), s(6), s(8), green];
  add(
    'ryuisorin',
    head === s(5) &&
      at(counts, s(5)) === 2 &&
      onlyUses(counts, [...greens, s(5)])
  );
  add(
    'ao-no-domon',
    winds.some(w => exactly([w, p(2), p(4), p(8), green]))
  );
  add('tohoku-jidoshado', exactly([p(2), p(4), p(6), east, north]));
  const yakuhaiWind = [table.round, table.seat].some(w => k(windTileIndex(w)));
  add('fuka-setsugetsu', yakuhaiWind && k(p(5)) && k(white) && k(p(1)));
  add('kacho-fugetsu', yakuhaiWind && k(p(5)) && k(s(1)) && k(p(1)));
  add(
    'tohoku-shinkansen',
    ((k(east) && head === north) || (k(north) && head === east)) &&
      sameSuit([0], [0, 3, 6], sj)
  );

  // 副露の状況で決まる役
  const hora = tileToCountsIndex(c.horaTile);
  const fourCalls =
    c.input.melds.length === 4 &&
    c.input.melds.every(x => !(x.type === 'kan' && x.closed));
  add('shiaru-raotai', fourCalls, { tsumo: false });
  add('kinkei-dokuritsu', fourCalls && hora === s(1));
  add('dokucho-kankosetsu', fourCalls && hora === white);

  return [
    ...commonYaku({ ...c, counts }, menzen, { chitoitsu: false, toitoi }),
    ...list
  ];
};

/**
 * ロン・ツモを決めたあとに、通常の役の有無で決まる役を足し、置き換えられる役を除く。
 * `yaku` は、役満でないときの役の一覧。
 */
// 仕様: docs/spec/local-yaku.md#状況で決まる役指定しなくてよいもの
export const finishLocalYaku = (
  yaku: Yaku[],
  by: 'tsumo' | 'ron',
  c: Pick<LocalContext, 'rule' | 'options' | 'input' | 'horaTile'>
): { yaku: Yaku[]; yakuman: Yakuman[] } => {
  const { rule, options, input, horaTile } = c;
  const { list, add } = collector(rule, true);
  const hora = tileToCountsIndex(horaTile);
  const has = (name: string) => yaku.some(y => y.name === name);
  const kans = input.melds.filter(x => x.type === 'kan').length;
  const rinshan =
    options.rinshan && by === 'tsumo' && (kans > 0 || input.nuki > 0);

  add('upin-kaiho', has('rinshan') && hora === p(5));
  add('ryanzo-chankan', has('chankan') && hora === s(2));
  add('iipin-moyue', has('haitei') && hora === p(1));
  add('chupin-raoyui', has('hotei') && hora === p(9));
  add('tokan-ho', options.firstTurn && rinshan);
  const renkaiho = add(
    'renkaiho',
    options.consecutiveKan && by === 'tsumo' && kans >= 2
  );

  let ret = [...yaku, ...list.map(e => e.value)];
  if (renkaiho) ret = ret.filter(y => y.name !== 'rinshan');
  if (has('isshoku-sanjun')) ret = ret.filter(y => y.name !== 'iipeko');
  return {
    yaku: ret.filter(y => y.type === 'yaku'),
    yakuman: ret.flatMap(y => (y.type === 'yakuman' ? [y] : []))
  };
};

const isTaatsuFree = (counts: TileCounts) =>
  suitFirst.every(first => {
    const used = range(9).filter(n => at(counts, first + n) > 0);
    return used.every((n, i) => i === 0 || n - (used[i - 1] as number) >= 3);
  });

/** 4 面子 1 雀頭でも七対子でもない形の役。14 枚の枚数から判定する。 */
// 仕様: docs/spec/local-yaku.md#七対子の形特殊な形の役
export const irregularLocalYaku = (
  counts: TileCounts,
  rule: Rule,
  firstDraw: boolean
): LocalYakuId[] => {
  const ret: LocalYakuId[] = [];
  const add = (id: LocalYakuId, condition: boolean) => {
    if (rule.localYaku.includes(id) && condition) ret.push(id);
  };
  const tiles = (indices: readonly number[]) =>
    onlyUses(counts, indices) &&
    indices.every(i => at(counts, i) === indices.filter(j => j === i).length);
  add(
    'nanboku-senso',
    suitFirst.some(a =>
      suitFirst.some(
        b =>
          a !== b &&
          tiles([
            ...[south, south, south, north, north, north],
            ...[0, 0, 5, 7].map(n => a + n),
            ...[0, 4, 5, 7].map(n => b + n)
          ])
      )
    )
  );
  const distinct = counts.every(n => n <= 1);
  add(
    'chiishin-uushii',
    distinct &&
      range(7).every(i => at(counts, z + i) === 1) &&
      [
        [0, 1, 2],
        [0, 2, 1],
        [1, 0, 2],
        [1, 2, 0],
        [2, 0, 1],
        [2, 1, 0]
      ].some(order =>
        counts.every(
          (n, i) =>
            n === 0 || i >= z || (i % 9) % 3 === order[Math.floor(i / 9)]
        )
      )
  );
  if (firstDraw) {
    add(
      'shisan-puto',
      counts.filter(n => n === 2).length === 1 &&
        counts.every(n => n <= 2) &&
        isTaatsuFree(counts)
    );
    add('shisan-uushii', distinct && isTaatsuFree(counts));
  }
  return ret;
};

/** 和了の形によらない役満（特殊な形・国士無双に足すもの）。 */
export const situationalLocalYakuman = (
  c: LocalContext,
  by: 'tsumo' | 'ron'
): Yakuman[] => {
  const { list, add } = collector(c.rule, true);
  const noCall = c.input.melds.length === 0 && c.input.nuki === 0;
  add(
    'renho',
    c.options.firstTurn && c.table.seat !== 'east' && noCall && by === 'ron'
  );
  add('paarenchan', c.options.eighthWin);
  add('pohoi-paarenchan', c.options.renchanBreak);
  return list.flatMap(e => (e.value.type === 'yakuman' ? [e.value] : []));
};

export const localContextCounts = (input: Input, horaTile: Tile) =>
  tilesToCounts([...input.hand, horaTile, ...nukiTiles(input.nuki)]);
