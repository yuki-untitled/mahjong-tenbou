// 狙える役のうち、ローカル役の目標の形。
// 仕様: docs/spec/yaku-hints.md#ローカル役
import type { LocalYakuId } from './local-yaku';
import type { Rule } from './rule';
import type { Table } from './table';
import { tileCountsFirstIndex, windTileIndex } from './tile';
import { eightWaitShapes, sevenWaitShapes } from './wait-shapes';
import {
  type Reach,
  type ShantenOptions,
  type Shape,
  type Target,
  merge,
  reachOf
} from './yaku-hints';

interface Env {
  rule: Rule;
  table: Pick<Table, 'round' | 'seat'>;
  melds: Shape[];
  inPlay: (i: number) => boolean;
  solve: (
    c: readonly number[],
    fixed: number,
    options?: Partial<ShantenOptions>
  ) => Reach | null;
  withNeed: (
    c: readonly number[],
    need: ReadonlyMap<number, number>,
    sets: number,
    options?: Partial<ShantenOptions>
  ) => Reach | null;
}

const z = tileCountsFirstIndex.z;
const m = (n: number) => tileCountsFirstIndex.m + n - 1;
const p = (n: number) => tileCountsFirstIndex.p + n - 1;
const s = (n: number) => tileCountsFirstIndex.s + n - 1;
const suitFirst = [m(1), p(1), s(1)] as const;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const winds = range(4).map(i => z + i);
const [east, south, , north] = winds as [number, number, number, number];
const white = z + 4;
const green = z + 5;
const red = z + 6;
const honors = range(7).map(i => z + i);
const orders = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0]
] as const;

/** 目標の面子（刻子・順子）。 */
interface Group {
  kind: 'koutsu' | 'shuntsu';
  index: number;
}
const koutsu = (index: number): Group => ({ kind: 'koutsu', index });
const shuntsu = (index: number): Group => ({ kind: 'shuntsu', index });

/** 目標の形 1 つ。`pair` は雀頭を決めるとき。 */
interface Goal {
  groups: Group[];
  pair?: number;
  options?: Partial<ShantenOptions>;
}

const needTiles = (need: Map<number, number>, i: number, n: number) =>
  need.set(i, (need.get(i) ?? 0) + n);

export const localTargets = ({
  rule,
  table,
  melds,
  inPlay,
  solve,
  withNeed
}: Env): Target[] => {
  const noMeld = melds.length === 0;
  const menzen = melds.every(x => x.closed);
  const targets: Target[] = [];
  const add = (id: LocalYakuId, reach: Target['reach']) => {
    if (rule.localYaku.includes(id)) targets.push({ id, reach });
  };

  /** 目標の形の候補のうち、最も近いもの。副露した面子は、目標の面子に当てはめる。 */
  const goals =
    (list: () => Goal[]) =>
    (c: readonly number[]): Reach | null => {
      const prepared = list().flatMap(goal => {
        const rest = [...goal.groups];
        for (const meld of melds) {
          const i = rest.findIndex(
            g => g.kind === meld.kind && g.index === meld.index
          );
          if (i >= 0) rest.splice(i, 1);
        }
        const need = new Map<number, number>();
        for (const g of rest)
          if (g.kind === 'koutsu') needTiles(need, g.index, 3);
          else for (const d of [0, 1, 2]) needTiles(need, g.index + d, 1);
        if (goal.pair !== undefined) needTiles(need, goal.pair, 2);
        let lacking = 0;
        for (const [i, n] of need) {
          if (n > 4 || !inPlay(i)) return [];
          lacking += Math.max(0, n - (c[i] as number));
        }
        return [{ goal, need, sets: rest.length, lacking }];
      });
      // 足りない枚数が少ない順に調べ、今より近くなりえない形は調べない。
      prepared.sort((a, b) => a.lacking - b.lacking);
      let best: Reach | null = null;
      for (const g of prepared) {
        if (best !== null && g.lacking - 1 > best.shanten) break;
        best = merge(
          best,
          withNeed(c, g.need, g.sets, {
            ...g.goal.options,
            ...(g.goal.pair === undefined ? {} : { noPair: true })
          })
        );
      }
      return best;
    };

  /** 決まった牌だけでできる形（`need` のすべてをそろえる）の近さ。 */
  const exact = (list: number[][]) => (c: readonly number[]) =>
    list.reduce<Reach | null>((best, tiles) => {
      if (tiles.some(i => !inPlay(i))) return best;
      const need = new Map<number, number>();
      for (const i of tiles) needTiles(need, i, 1);
      let lacking = 0;
      const missing: number[] = [];
      for (const [i, n] of need) {
        const d = n - (c[i] as number);
        if (d > 0) {
          lacking += d;
          missing.push(i);
        }
      }
      return merge(best, reachOf(lacking - 1, missing));
    }, null);

  /** 七対子のうち、`required` の各組から 1 種以上を対子にする形。`types` は使える牌。 */
  const pairs =
    (required: number[][], types: number[]) =>
    (c: readonly number[]): Reach | null => {
      const usable = types.filter(inPlay);
      if (!noMeld || usable.length < 7) return null;
      const cost = (i: number) => 2 - Math.min(2, c[i] as number);
      const chosen = new Set<number>();
      const tiles = new Set<number>();
      const accept = (candidates: number[], count: number) => {
        const sorted = candidates
          .filter(i => !chosen.has(i))
          .sort((a, b) => cost(a) - cost(b));
        if (sorted.length < count) return false;
        const limit = cost(sorted[count - 1] as number);
        for (const i of sorted)
          if (cost(i) <= limit && cost(i) > 0) tiles.add(i);
        for (const i of sorted.slice(0, count)) chosen.add(i);
        return true;
      };
      for (const group of required)
        if (!accept(group.filter(inPlay), 1)) return null;
      if (!accept(usable, 7 - chosen.size)) return null;
      const lacking = [...chosen].reduce((sum, i) => sum + cost(i), 0);
      return reachOf(lacking - 1, [...tiles]);
    };
  const either =
    (...list: Target['reach'][]) =>
    (c: readonly number[]) =>
      list.reduce<Reach | null>((best, f) => merge(best, f(c)), null);

  /** 使える牌を絞った、刻子だけ（または順子も）の 4 面子 1 雀頭。 */
  const within =
    (allowed: number[], options: Partial<ShantenOptions> = {}) =>
    (c: readonly number[]) =>
      melds.every(x =>
        x.kind === 'koutsu'
          ? allowed.includes(x.index)
          : options.shuntsu !== false &&
            [0, 1, 2].every(d => allowed.includes(x.index + d))
      )
        ? solve(c, melds.length, {
            ...options,
            usable: i => allowed.includes(i)
          })
        : null;

  // 刻子の役
  const runs = (length: number, step: number) =>
    suitFirst.flatMap(first =>
      range(9 - (length - 1) * step).map(n => ({
        groups: range(length).map(i => koutsu(first + n + i * step))
      }))
    );
  add(
    'sanrenko',
    goals(() => runs(3, 1))
  );
  add(
    'surenko',
    goals(() => runs(4, 1))
  );
  add(
    'chopaiko',
    goals(() => runs(3, 2))
  );
  add(
    'sujipaiko',
    goals(() => runs(3, 3))
  );
  add(
    'chosanko',
    goals(() => runs(3, 4))
  );
  const identical = (count: number) =>
    suitFirst.flatMap(first =>
      range(7).map(n => ({
        groups: range(count).map(() => shuntsu(first + n))
      }))
    );
  if (menzen) {
    add(
      'isshoku-sanjun',
      goals(() => identical(3))
    );
    add(
      'isshoku-yonjun',
      goals(() => identical(4))
    );
  }
  const threeWinds = (list: number[]) =>
    list.flatMap((a, i) =>
      list
        .slice(i + 1)
        .flatMap((b, j) =>
          list
            .slice(i + j + 2)
            .map(cc => ({ groups: [koutsu(a), koutsu(b), koutsu(cc)] }))
        )
    );
  add(
    'sanfonko',
    goals(() => threeWinds(winds))
  );
  add(
    'otakaze-sanko',
    goals(() =>
      threeWinds(
        winds.filter(
          w =>
            w !== windTileIndex(table.round) && w !== windTileIndex(table.seat)
        )
      )
    )
  );
  add(
    'suutsuko',
    goals(() =>
      range(1 << 7)
        .map(bits => honors.filter((_, i) => bits & (1 << i)))
        .filter(list => list.length === 4)
        .map(list => ({ groups: list.map(koutsu) }))
    )
  );
  add(
    'sanshoku-renko',
    goals(() =>
      range(7).flatMap(n =>
        orders.map(order => ({
          groups: order.map((suit, i) =>
            koutsu((suitFirst[suit] as number) + n + i)
          )
        }))
      )
    )
  );
  const twoSuits = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 2, 0]
  ] as const;
  const same = (kind: (i: number) => Group, count: number) =>
    range(count).flatMap(n =>
      twoSuits.map(([a, b]) => ({
        groups: [kind((suitFirst[a] as number) + n), kind(suitFirst[b] + n)]
      }))
    );
  add(
    'nidoko',
    goals(() => same(koutsu, 9))
  );
  add(
    'shotate',
    goals(() =>
      range(9).flatMap(n =>
        twoSuits.map(([a, b, cc]) => ({
          groups: [koutsu(suitFirst[a] + n), koutsu(suitFirst[b] + n)],
          pair: suitFirst[cc] + n
        }))
      )
    )
  );

  // 順子の役
  add(
    'kyandonho',
    goals(() => same(shuntsu, 7))
  );
  if (noMeld) {
    add(
      'chinpeko',
      goals(() =>
        same(shuntsu, 7).map(g => ({ groups: [...g.groups, ...g.groups] }))
      )
    );
  }
  add(
    'shanron-chonchu',
    goals(() =>
      range(7).flatMap(a =>
        range(7)
          .filter(b => b - a >= 3)
          .flatMap(b =>
            range(9).map(head => ({
              groups: [m(1) + a, m(1) + b, s(1) + a, s(1) + b].map(shuntsu),
              pair: p(1) + head
            }))
          )
      )
    )
  );
  add(
    'sanshoku-tsukan',
    goals(() =>
      orders.map(order => ({
        groups: order.map((suit, i) =>
          shuntsu((suitFirst[suit] as number) + i * 3)
        )
      }))
    )
  );
  add(
    'kinmonkyo',
    goals(() =>
      suitFirst.map(first => ({
        groups: [0, 2, 4, 6].map(d => shuntsu(first + d))
      }))
    )
  );

  // 牌の種類・特定の形の役
  const terminalsOf = [s(2), s(3), s(4), s(6), s(8)];
  const noRed = [p(2), p(4), p(8), ...terminalsOf, ...winds, white, green];
  add('tanhonho', either(within(noRed), pairs([], noRed)));
  add('benikujaku', within([s(1), s(5), s(7), s(9), red], { shuntsu: false }));
  add('koitten', c => {
    const allowed = [...terminalsOf, red];
    const usable = (i: number) => allowed.includes(i);
    const withRed = goals(() => [
      { groups: [koutsu(red)], options: { usable } },
      { groups: [], pair: red, options: { usable } }
    ]);
    return melds.every(
      x =>
        (x.kind === 'koutsu' && usable(x.index)) ||
        (x.kind === 'shuntsu' && x.index === s(2))
    )
      ? withRed(c)
      : null;
  });
  const black = [p(2), p(4), p(8), ...winds];
  add('heiiso', either(within(black, { shuntsu: false }), pairs([], black)));
  const greens = [...terminalsOf, green];
  add(
    'ryuisorin',
    goals(() => [
      {
        groups: [],
        pair: s(5),
        options: { usable: i => greens.includes(i) }
      }
    ])
  );
  if (noMeld && rule.localYaku.includes('hyakumangoku'))
    add('hyakumangoku', exact(millionShapes()));
  const fiveKinds = (kinds: number[]) =>
    kinds.map(pair => ({
      groups: kinds.filter(k => k !== pair).map(koutsu),
      pair
    }));
  add(
    'ao-no-domon',
    goals(() => winds.flatMap(w => fiveKinds([w, p(2), p(4), p(8), green])))
  );
  add(
    'tohoku-jidoshado',
    goals(() => fiveKinds([p(2), p(4), p(6), east, north]))
  );
  const moon = (bird: number) =>
    [table.round, table.seat].map(w => ({
      groups: [windTileIndex(w), p(5), bird, p(1)].map(koutsu)
    }));
  add(
    'fuka-setsugetsu',
    goals(() => moon(white))
  );
  add(
    'kacho-fugetsu',
    goals(() => moon(s(1)))
  );
  if (menzen)
    add(
      'tohoku-shinkansen',
      goals(() =>
        suitFirst.flatMap(first => {
          const straight = [0, 3, 6].map(d => shuntsu(first + d));
          return [
            { groups: [koutsu(east), ...straight], pair: north },
            { groups: [koutsu(north), ...straight], pair: east }
          ];
        })
      )
    );
  add('umensai', c => {
    const categories = [
      range(9).map(i => m(1) + i),
      range(9).map(i => p(1) + i),
      range(9).map(i => s(1) + i),
      winds,
      [white, green, red]
    ];
    const all = categories.flat();
    // 面子 4 つと雀頭が、5 つの種類を 1 つずつ受け持つ。
    const sets = goals(() => {
      let list: Group[][] = [[]];
      const groupsOf = (tiles: number[]) => [
        ...tiles.map(koutsu),
        ...tiles.filter(i => i < z && i % 9 <= 6).map(shuntsu)
      ];
      const goalsList: Goal[] = [];
      categories.forEach((pairCategory, k) => {
        // 雀頭以外の種類ごとに、最も足りない牌が少ない面子を選ぶ。
        const lack = (g: Group) =>
          g.kind === 'koutsu'
            ? 3 - Math.min(3, c[g.index] as number)
            : [0, 1, 2].filter(d => (c[g.index + d] as number) === 0).length;
        list = [[]];
        categories.forEach((tiles, j) => {
          if (j === k) return;
          const called = melds.find(x => tiles.includes(x.index));
          const candidates = called
            ? [called]
            : groupsOf(tiles.filter(inPlay)).filter(g =>
                g.kind === 'koutsu'
                  ? true
                  : [0, 1, 2].every(d => inPlay(g.index + d))
              );
          const min = Math.min(...candidates.map(lack));
          const best = candidates.filter(g => lack(g) === min);
          list = list.map(x => [...x, best[0] as Group]);
        });
        for (const pair of pairCategory.filter(inPlay))
          for (const groups of list) goalsList.push({ groups, pair });
      });
      return goalsList;
    });
    // 副露が同じ種類に 2 つあると、成立しない。
    const used = melds.map(x =>
      categories.findIndex(tiles => tiles.includes(x.index))
    );
    if (new Set(used).size !== used.length) return null;
    return merge(sets(c), pairs(categories, all)(c));
  });

  // 七対子の形・特殊な形の役
  const allTiles = range(34);
  add('sangen-chitoi', pairs([[white], [green], [red]], allTiles));
  add(
    'sushi-chitoi',
    pairs(
      winds.map(w => [w]),
      allTiles
    )
  );
  add('daichisei', pairs([], honors));
  const wheel = (first: (n: number) => number, from: number) => {
    const types = range(7).map(i => first(i + from));
    return pairs([], types);
  };
  add('daisharin', wheel(p, 2));
  add('daichikurin', wheel(s, 2));
  add('daisurin', wheel(m, 2));
  add('shosharin', either(wheel(p, 1), wheel(p, 3)));
  if (noMeld) {
    add(
      'nanboku-senso',
      exact(
        suitFirst.flatMap(a =>
          suitFirst
            .filter(b => b !== a)
            .map(b => [
              ...[south, south, south, north, north, north],
              ...[0, 0, 5, 7].map(n => a + n),
              ...[0, 4, 5, 7].map(n => b + n)
            ])
        )
      )
    );
    add('chiishin-uushii', c => {
      const missingHonors = honors.filter(i => c[i] === 0);
      return orders.reduce<Reach | null>((best, order) => {
        const knitted = order
          .flatMap((group, suit) =>
            [0, 3, 6].map(d => (suitFirst[suit] as number) + group + d)
          )
          .filter(inPlay);
        const missing = knitted.filter(i => c[i] === 0);
        const short = Math.max(0, 7 - (knitted.length - missing.length));
        if (short > missing.length) return best;
        return merge(
          best,
          reachOf(missingHonors.length + short - 1, [
            ...missingHonors,
            ...(short > 0 ? missing : [])
          ])
        );
      }, null);
    });
    add('chiiren-poto', waitShapes(sevenWaitShapes, inPlay));
    add('paaren-poto', waitShapes(eightWaitShapes, inPlay));
  }
  return targets;
};

/** 待ちの多い清一色の形（13 枚）までの近さ。聴牌のときの受け入れは、その形の待ち。 */
const waitShapes =
  (shapes: readonly string[], inPlay: (i: number) => boolean) =>
  (c: readonly number[]): Reach | null =>
    suitFirst.reduce<Reach | null>((result, first) => {
      if (!inPlay(first + 1)) return result;
      let found = result;
      for (const shape of shapes) {
        const [hand, waits] = shape.split(':') as [string, string];
        const need = new Map<number, number>();
        for (const d of hand) needTiles(need, first + Number(d) - 1, 1);
        let lacking = 0;
        const missing: number[] = [];
        for (const [i, n] of need) {
          const d = n - (c[i] as number);
          if (d > 0) {
            lacking += d;
            missing.push(i);
          }
        }
        if (found !== null && lacking > found.shanten) continue;
        found = merge(
          found,
          reachOf(
            lacking,
            lacking === 0 ? [...waits].map(d => first + Number(d) - 1) : missing
          )
        );
      }
      return found;
    }, null);

let millionCache: number[][] | null = null;
/** 萬子の和了形のうち、数字の合計が 100 以上のもの。 */
const millionShapes = (): number[][] => {
  if (millionCache !== null) return millionCache;
  const sets = [
    ...range(9).map(i => [i, i, i]),
    ...range(7).map(i => [i, i + 1, i + 2])
  ];
  const found = new Map<string, number[]>();
  const choose = (from: number, tiles: number[], left: number) => {
    if (left > 0) {
      for (let i = from; i < sets.length; i++)
        choose(i, [...tiles, ...(sets[i] as number[])], left - 1);
      return;
    }
    for (let head = 0; head < 9; head++) {
      const all = [...tiles, head, head].sort();
      const sum = all.reduce((a, b) => a + b + 1, 0);
      if (sum >= 100 && all.every(i => all.lastIndexOf(i) - all.indexOf(i) < 4))
        found.set(
          all.join(''),
          all.map(i => m(1) + i)
        );
    }
  };
  choose(0, [], 4);
  millionCache = [...found.values()];
  return millionCache;
};
