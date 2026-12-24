// 狙える役: 今の手牌の形から、近い役を近い順に出す。
// 仕様: docs/spec/yaku-hints.md
import { type Input, instantiateMeld } from './input';
import { isLocalYakuId } from './local-yaku';
import type { Result } from './result';
import type { Rule } from './rule';
import type { Table } from './table';
import {
  type TileCounts,
  tileCountsFirstIndex,
  tilesToCounts,
  windTileIndex
} from './tile';
import {
  chitoitsuShantenTiles,
  countChitoitsuShanten,
  countKokushiShanten,
  kokushiShantenTiles
} from './tile/shanten';
import { localTargets } from './yaku-hints-local';
import { type YakuListEntry, isYakuListed, yakuListEntries } from './yaku-list';

/**
 * 狙える役を出す結果か。向聴数・聴牌・打牌候補のときに出す。
 * 和了形・牌がない状態・14 枚相当の和了は、出さない。
 */
// 仕様: docs/spec/yaku-hints.md#出す場所と条件
export const showsYakuHints = (result: Result, handLength: number): boolean => {
  if (result === null) return false;
  if (result.type === 'just-hora') return false;
  if (result.type === 'hora-shanten' && result.info.type === 'hora')
    return handLength % 3 === 1;
  return true;
};

export interface YakuHint {
  /** 役の名前（`yaku.<id>`）。役一覧の id と同じ。 */
  id: string;
  /** 役ごとの向聴数。0 は聴牌。 */
  shanten: number;
  /** 受け入れ枚数（向聴数が 1 つ減る牌・聴牌なら和了牌の、残りの枚数）。 */
  tiles: number;
  /** 今の状態（門前・鳴き）で成立したときの飜数。役満は、並び順のために 13 とする（表示は yakuman で決める）。 */
  han: number;
  /** 役満か。役満は、飜数の代わりに「役満」と表示する。 */
  yakuman: boolean;
  /** 今のルールで、ダブル役満か。「ダブル役満」と表示する。 */
  double: boolean;
}

/** 出す件数の上限。 */
export const maxYakuHints = 5;

/** 結果が隠れているときの帯に、チップで出す件数。 */
export const maxGlanceYakuHints = 3;

/** 役満を出す向聴数の上限。 */
export const maxYakumanShanten = 2;

const zFirst = tileCountsFirstIndex.z;
const suitBase = { m: 0, p: 9, s: 18 } as const;
type Suit = keyof typeof suitBase;
const suits: readonly Suit[] = ['m', 'p', 's'];

export interface Shape {
  /** 順子（チー） */
  kind: 'shuntsu' | 'koutsu';
  /** 牌の番号（順子は、いちばん小さい牌） */
  index: number;
  closed: boolean;
  /** 槓子か */
  kan: boolean;
}

export interface ShantenOptions {
  shuntsu: boolean;
  koutsu: boolean;
  /** 雀頭にできる牌 */
  jantou: (index: number) => boolean;
  /** 順子にできる、いちばん小さい牌（省略は、すべて） */
  shuntsuAt?: (index: number) => boolean;
  /** 刻子にできる牌（省略は、すべて） */
  koutsuAt?: (index: number) => boolean;
  /** 目標の形に使える牌（省略は、すべて） */
  usable?: (index: number) => boolean;
  /** 雀頭は、目標の形の外で、すでに確保している */
  noPair?: boolean;
  /** 目標の形の外で、すでに使っている枚数（同じ牌は、合わせて 4 枚まで） */
  used?: ReadonlyMap<number, number>;
  /** 両面待ちで和了できる形だけを目標にする */
  ryanmen?: boolean;
}

const generalOptions: ShantenOptions = {
  shuntsu: true,
  koutsu: true,
  jantou: () => true
};

/** 役の形までの近さ。suits・honors は、受け入れの牌の集まり（数牌は 27 ビット、字牌は 7 ビット）。 */
export interface Reach {
  shanten: number;
  suits: number;
  honors: number;
}

const bitOf = (index: number): [number, number] =>
  index < zFirst ? [1 << index, 0] : [0, 1 << (index - zFirst)];

export const reachOf = (shanten: number, tiles: readonly number[]): Reach => {
  let s = 0;
  let z = 0;
  for (const i of tiles) {
    const [a, b] = bitOf(i);
    s |= a;
    z |= b;
  }
  return { shanten, suits: s, honors: z };
};

/** 近いほうを残す。同じ近さなら、受け入れの牌を合わせる。 */
export const merge = (a: Reach | null, b: Reach | null): Reach | null => {
  if (a === null) return b;
  if (b === null) return a;
  if (a.shanten !== b.shanten) return a.shanten < b.shanten ? a : b;
  return {
    shanten: a.shanten,
    suits: a.suits | b.suits,
    honors: a.honors | b.honors
  };
};

const unreachable = 99;

/**
 * 4 面子 1 雀頭の形を目標にした近さ。fixed は、すでに完成している面子の数（副露と、目標の面子）。
 * 目標の形のうち、足りない牌が最も少ないものを探し、「足りない枚数 − 1」と、
 * その形で足りない牌（受け入れ）を返す。目標の形がないときは null。
 */
export const shapeReach = (
  counts: readonly number[],
  fixed: number,
  options: ShantenOptions
): Reach | null => {
  const total = 4 - fixed;
  const usable = options.usable ?? (() => true);
  const usedOf = (i: number) => options.used?.get(i) ?? 0;
  const ryanmen = options.ryanmen === true;
  const pairAtEnd = options.noPair === true ? 0 : 1;

  // 面子がすべて決まっているときは、雀頭を選ぶだけ。
  if (total === 0 && !ryanmen) {
    if (options.noPair === true) return { shanten: -1, suits: 0, honors: 0 };
    let best: Reach | null = null;
    for (let i = 0; i < 34; i++) {
      if (!usable(i) || !options.jantou(i) || usedOf(i) > 2) continue;
      const lacking = Math.max(0, 2 - (counts[i] as number));
      best = merge(best, reachOf(lacking - 1, lacking > 0 ? [i] : []));
    }
    return best;
  }

  // 途中の状態: 作った面子の数・雀頭の有無・直前と 2 つ前から始めた順子の数・両面になる足りない牌の数。
  const doneSize = ryanmen ? 3 : 1;
  const stateOf = (
    sets: number,
    pair: number,
    a: number,
    b: number,
    done: number
  ): number => (((sets * 2 + pair) * 5 + a) * 5 + b) * doneSize + done;
  const size = stateOf(total + 1, 0, 0, 0, 0);
  const layer = () => ({
    lack: new Int8Array(size),
    s: new Int32Array(size),
    z: new Int32Array(size),
    // 両面になる足りない牌が 1 つだけのときの、その牌（最後に引くので、聴牌のときだけ受け入れ）
    qs: new Int32Array(size),
    qz: new Int32Array(size)
  });
  let now = layer();
  let next = layer();
  now.lack.fill(unreachable);
  now.lack[0] = 0;
  // 牌を番号順に見て、その牌から始める順子・その牌の刻子・雀頭を決めていく。
  for (let i = 0; i < 34; i++) {
    next.lack.fill(unreachable);
    const have = counts[i] as number;
    const cap = 4 - usedOf(i);
    const canUse = usable(i);
    const startsShuntsu =
      options.shuntsu &&
      i < zFirst &&
      i % 9 <= 6 &&
      (options.shuntsuAt?.(i) ?? true) &&
      canUse &&
      usable(i + 1) &&
      usable(i + 2);
    const canKoutsu =
      options.koutsu && canUse && (options.koutsuAt?.(i) ?? true);
    const canPair = options.noPair !== true && canUse && options.jantou(i);
    const [bitS, bitZ] = bitOf(i);
    for (let sets = 0; sets <= total; sets++)
      for (let pair = 0; pair <= 1; pair++)
        for (let a = 0; a <= 4; a++)
          for (let b = 0; b <= 4; b++)
            for (let done = 0; done < doneSize; done++) {
              const from = stateOf(sets, pair, a, b, done);
              const v = now.lack[from] as number;
              if (v === unreachable) continue;
              const starts = startsShuntsu ? total - sets : 0;
              for (let c = 0; c <= starts; c++) {
                const koutsu = canKoutsu && sets + c < total ? 1 : 0;
                for (let k = 0; k <= koutsu; k++) {
                  const head = canPair && pair === 0 ? 1 : 0;
                  for (let q = 0; q <= head; q++) {
                    const need = c + a + b + 3 * k + 2 * q;
                    if (need > 4 || (need > 0 && need > cap)) continue;
                    const add = Math.max(0, need - have);
                    // この牌が、順子の両面の端（123 の 1・789 の 9 以外の端）か
                    const edge =
                      ryanmen &&
                      add > 0 &&
                      ((c > 0 && i % 9 <= 5) || (b > 0 && (i - 2) % 9 >= 1));
                    const nextDone = Math.min(2, done + (edge ? 1 : 0));
                    let s = now.s[from] as number;
                    let z = now.z[from] as number;
                    let qs = now.qs[from] as number;
                    let qz = now.qz[from] as number;
                    if (add > 0) {
                      if (done === 0 && nextDone === 1 && add === 1) {
                        qs |= bitS;
                        qz |= bitZ;
                      } else {
                        s |= bitS;
                        z |= bitZ;
                      }
                    }
                    if (nextDone === 2) {
                      s |= qs;
                      z |= qz;
                      qs = 0;
                      qz = 0;
                    }
                    const to = stateOf(sets + c + k, pair + q, c, a, nextDone);
                    const lacking = v + add;
                    const best = next.lack[to] as number;
                    if (lacking < best) {
                      next.lack[to] = lacking;
                      next.s[to] = s;
                      next.z[to] = z;
                      next.qs[to] = qs;
                      next.qz[to] = qz;
                    } else if (lacking === best) {
                      next.s[to] = (next.s[to] as number) | s;
                      next.z[to] = (next.z[to] as number) | z;
                      next.qs[to] = (next.qs[to] as number) | qs;
                      next.qz[to] = (next.qz[to] as number) | qz;
                    }
                  }
                }
              }
            }
    [now, next] = [next, now];
  }
  let result: Reach | null = null;
  for (let done = ryanmen ? 1 : 0; done < doneSize; done++) {
    const end = stateOf(total, pairAtEnd, 0, 0, done);
    const v = now.lack[end] as number;
    if (v === unreachable) continue;
    // 足りない牌が 1 枚だけ（聴牌）なら、両面の端の牌が受け入れ。
    const last = v === 1;
    result = merge(result, {
      shanten: v - 1,
      suits: (now.s[end] as number) | (last ? (now.qs[end] as number) : 0),
      honors: (now.z[end] as number) | (last ? (now.qz[end] as number) : 0)
    });
  }
  return result;
};

/**
 * 4 面子 1 雀頭の形を目標にした向聴数。許す形は options で絞る。
 * 足りない牌は、どの種類でも 4 枚までとして数える。
 */
export const shapeShanten = (
  counts: readonly number[],
  fixed: number,
  options: ShantenOptions = generalOptions
): number => shapeReach(counts, fixed, options)?.shanten ?? unreachable;

const isYaochu = (i: number): boolean =>
  i >= zFirst || i % 9 === 0 || i % 9 === 8;

/** 副露を、面子の形にする。牌が未入力の副露は、数えない。 */
const meldShapes = (input: Input, rule: Rule): Shape[] =>
  input.melds.flatMap(meld => {
    const tiles = instantiateMeld(meld, rule.red);
    const first = tiles[0];
    if (typeof first === 'undefined') return [];
    const index = tilesToCounts([first]).findIndex(n => n > 0);
    return [
      {
        kind: meld.type === 'chii' ? 'shuntsu' : 'koutsu',
        index,
        closed: meld.type === 'kan' && meld.closed,
        kan: meld.type === 'kan'
      } satisfies Shape
    ];
  });

/** 役満を、飜数の並び順の中で、どの飜数の役よりも上に置くための値。 */
const yakumanSortHan = 13;

const hanOf = (entry: YakuListEntry, menzen: boolean): number => {
  switch (entry.han.kind) {
    case 'fixed':
    case 'menzen-only':
      return entry.han.han;
    case 'kui':
      return menzen ? entry.han.menzen : entry.han.open;
    case 'yakuman':
    case 'ryuiso':
      return yakumanSortHan;
    default:
      return 0;
  }
};

const entryOf = (id: string): YakuListEntry => {
  const e = yakuListEntries.find(e => e.id === id);
  if (typeof e === 'undefined') throw new Error(`unknown yaku: ${id}`);
  return e;
};

/** 役の並び順（役一覧の順）。 */
const order = (id: string): number =>
  yakuListEntries.findIndex(e => e.id === id);

/** 役 1 つの、目標の形の調べ方。 */
export interface Target {
  id: string;
  /** 13 枚（副露を含む）の手牌から、その形までの近さ。形がないときは null。 */
  reach: (counts: readonly number[]) => Reach | null;
  /** 聴牌で、待ちの多い形になっているときの名前 */
  variant?: { id: string; match: (counts: readonly number[]) => boolean };
  han?: number;
  /** 14 枚の手牌をそのまま数えると、近さがずれる形（打牌ごとに数える） */
  perDiscard?: boolean;
}

/**
 * 今の手牌から狙える役。聴牌から「今の通常の向聴数 + 1」まで（役満は 2 向聴まで）の役を、
 * 向聴数が小さい順、受け入れ枚数が多い順、飜数が大きい順に、最大 5 件。
 * 手牌が和了形のとき・空のときは呼ばない。
 */
// 仕様: docs/spec/yaku-hints.md#出す役の選び方と並び順
export const yakuHints = (
  input: Input,
  table: Pick<Table, 'round' | 'seat'>,
  rule: Rule
): YakuHint[] => {
  if (input.hand.length === 0) return [];
  const counts: TileCounts = tilesToCounts(input.hand);
  const melds = meldShapes(input, rule);
  const m = melds.length;
  const menzen = melds.every(s => s.closed);
  const noMeld = m === 0;
  const players = rule.players;
  const allowedSuits = suits.filter(s => s !== 'm' || players === 4);
  // 3 人麻雀では、2〜8 萬を使わない。
  const inPlay = (i: number) => players === 4 || i < 1 || i > 7;

  // 見えている牌（手牌・副露・ドラ表示牌・抜いた北）を除いた、残りの枚数。
  const remaining = new Array<number>(34).fill(4);
  const seen = tilesToCounts([
    ...input.hand,
    ...input.melds.flatMap(meld => instantiateMeld(meld, rule.red)),
    ...input.dora
  ]);
  seen.forEach((n, i) => {
    remaining[i] = Math.max(0, 4 - n);
  });
  const north = zFirst + 3;
  remaining[north] = Math.max(0, (remaining[north] as number) - input.nuki);
  const tilesOf = (r: Reach): number => {
    let sum = 0;
    for (let i = 0; i < 34; i++) {
      const [s, z] = bitOf(i);
      if ((r.suits & s) !== 0 || (r.honors & z) !== 0)
        sum += inPlay(i) ? (remaining[i] as number) : 0;
    }
    return sum;
  };

  const solve = (
    c: readonly number[],
    fixed: number,
    options: Partial<ShantenOptions> = {}
  ): Reach | null => {
    const usable = options.usable;
    return shapeReach(c, fixed, {
      ...generalOptions,
      ...options,
      usable: usable === undefined ? inPlay : i => inPlay(i) && usable(i)
    });
  };
  /** 目標の面子（need の牌）を先に引き、残りを面子と雀頭にする。 */
  const withNeed = (
    c: readonly number[],
    need: ReadonlyMap<number, number>,
    sets: number,
    options: Partial<ShantenOptions> = {}
  ): Reach | null => {
    if (m + sets > 4) return null;
    const rest = [...c];
    const missing: number[] = [];
    let lacking = 0;
    for (const [i, n] of need) {
      const have = rest[i] as number;
      const used = Math.min(have, n);
      if (n > used) missing.push(i);
      lacking += n - used;
      rest[i] = have - used;
    }
    const other = solve(rest, m + sets, { ...options, used: need });
    if (other === null) return null;
    const fixedReach = reachOf(0, missing);
    return {
      shanten: lacking + other.shanten,
      suits: fixedReach.suits | other.suits,
      honors: fixedReach.honors | other.honors
    };
  };
  const needOf = (tiles: readonly (readonly [number, number])[]) => {
    const need = new Map<number, number>();
    for (const [i, n] of tiles) need.set(i, (need.get(i) ?? 0) + n);
    return need;
  };
  const shuntsuNeed = (starts: readonly number[], copies = 1) =>
    needOf(
      starts.flatMap(start => [0, 1, 2].map(k => [start + k, copies] as const))
    );
  const best = <T>(
    list: readonly T[],
    f: (x: T) => Reach | null
  ): Reach | null => list.reduce<Reach | null>((r, x) => merge(r, f(x)), null);

  const chitoitsu = (c: readonly number[]) =>
    reachOf(
      countChitoitsuShanten(c as TileCounts),
      chitoitsuShantenTiles(c as TileCounts)
    );
  const kokushi = (c: readonly number[]) =>
    reachOf(
      countKokushiShanten(c as TileCounts),
      kokushiShantenTiles(c as TileCounts)
    );

  const fieldWind = windTileIndex(table.round);
  const seatWind = windTileIndex(table.seat);
  const yaochu = Array.from({ length: 34 }, (_, i) => i).filter(isYaochu);
  const honors = yaochu.filter(i => i >= zFirst);
  const winds = [0, 1, 2, 3].map(n => zFirst + n);
  const dragons = [4, 5, 6].map(n => zFirst + n);
  const starts = allowedSuits.flatMap(s =>
    Array.from({ length: 7 }, (_, n) => suitBase[s] + n)
  );

  // 通常の向聴数（七対子・国士無双を含む）。
  const current = Math.min(
    solve(counts, m)?.shanten ?? unreachable,
    menzen && noMeld ? countChitoitsuShanten(counts) : unreachable,
    noMeld ? countKokushiShanten(counts) : unreachable
  );

  /** types の中の 7 種類を対子にする形までの近さ。 */
  const sevenPairs = (
    c: readonly number[],
    types: readonly number[]
  ): Reach => {
    const need = 7 - types.filter(i => (c[i] as number) >= 2).length;
    if (need <= 0) return reachOf(-1, []);
    const singles = types.filter(i => c[i] === 1);
    return singles.length >= need
      ? reachOf(need - 1, singles)
      : reachOf(
          2 * need - singles.length - 1,
          types.filter(i => (c[i] as number) < 2)
        );
  };

  const targets: Target[] = [];

  // 断么九: 么九牌を使わない。
  if (!melds.some(s => isYaochu(s.index)))
    targets.push({
      id: 'tanyao',
      reach: c => solve(c, m, { usable: i => !isYaochu(i) })
    });

  // 役牌: 1 種の刻子を目標にする。
  const yakuhaiTiles = [fieldWind, seatWind, ...dragons].filter(
    (x, i, a) => a.indexOf(x) === i
  );
  // 連風牌は、場風牌がオフなら自風牌として出す。仕様: docs/spec/yaku-toggle.md#オフにした役の扱い
  const on = (id: string) => isYakuListed({ id }, rule);
  const yakuhaiIds: string[] = yakuhaiTiles.map(x =>
    x === fieldWind && (x !== seatWind || on('field-wind'))
      ? 'field-wind'
      : x === seatWind
        ? 'seat-wind'
        : x === zFirst + 4
          ? 'white'
          : x === zFirst + 5
            ? 'green'
            : 'red'
  );
  yakuhaiTiles.forEach((x, n) => {
    const own = melds.some(s => s.kind === 'koutsu' && s.index === x);
    targets.push({
      id: yakuhaiIds[n] as string,
      reach: c => (own ? solve(c, m) : withNeed(c, needOf([[x, 3]]), 1)),
      ...(x === fieldWind &&
      x === seatWind &&
      on('field-wind') &&
      on('seat-wind')
        ? { han: 2 }
        : {})
    });
  });

  // 混一色・清一色: 1 色（と字牌）だけを使う。
  const dye = (withHonor: boolean) => (c: readonly number[]) =>
    best(allowedSuits, s => {
      const base = suitBase[s];
      const allowed = (i: number) =>
        (i >= base && i < base + 9) || (withHonor && i >= zFirst);
      return melds.every(x => allowed(x.index))
        ? solve(c, m, { usable: allowed })
        : null;
    });
  targets.push({ id: 'chinitsu', reach: dye(false) });
  targets.push({ id: 'honitsu', reach: dye(true) });

  // 七対子・国士無双: 門前のみ。
  if (menzen && noMeld) {
    targets.push({ id: 'chitoitsu', reach: chitoitsu });
    targets.push({
      id: 'kokushi',
      reach: kokushi,
      variant: {
        id: 'kokushi-13',
        match: c => yaochu.every(i => c[i] === 1)
      }
    });
  }

  // 対々和: 刻子と雀頭だけ。
  if (melds.every(s => s.kind === 'koutsu'))
    targets.push({ id: 'toitoi', reach: c => solve(c, m, { shuntsu: false }) });

  // 三色同順・一気通貫: 目標の順子 3 つ（副露に同じ順子があれば、その分は手牌から引かない）。
  const straight = (wanted: readonly number[]) => (c: readonly number[]) => {
    const unmatched = wanted.filter(
      start => !melds.some(s => s.kind === 'shuntsu' && s.index === start)
    );
    return withNeed(c, shuntsuNeed(unmatched), unmatched.length);
  };
  if (isYakuListed({ id: 'sanshoku-dojun' }, rule))
    targets.push({
      id: 'sanshoku-dojun',
      reach: c =>
        best([0, 1, 2, 3, 4, 5, 6], n =>
          straight(suits.map(s => suitBase[s] + n))(c)
        )
    });
  targets.push({
    id: 'ittsu',
    reach: c =>
      best(allowedSuits, s => straight([0, 3, 6].map(n => suitBase[s] + n))(c))
  });

  // 平和: 順子と、役牌でない雀頭で、両面待ち。門前のみ（暗槓は刻子なので、あると成立しない）。
  if (noMeld) {
    const yakuhai = new Set([fieldWind, seatWind, ...dragons]);
    targets.push({
      id: 'pinfu',
      // 両面の形が 14 枚の中でできあがっていると、足りない牌がなくなるため。
      perDiscard: true,
      reach: c =>
        solve(c, 0, {
          koutsu: false,
          jantou: i => !yakuhai.has(i),
          ryanmen: true
        })
    });
  }

  // 一盃口: 同じ順子 2 組。門前のみ（暗槓は、面子 1 つとして数える）。
  if (menzen && m + 2 <= 4)
    targets.push({
      id: 'iipeko',
      reach: c => best(starts, start => withNeed(c, shuntsuNeed([start], 2), 2))
    });

  // 二盃口: 同じ順子 2 組を 2 つ（順子 4 つ）。門前のみ。副露があれば成立しない。
  if (menzen && noMeld) {
    const pairs = starts.flatMap((a, i) =>
      starts.slice(i).map(b => [a, b] as const)
    );
    targets.push({
      id: 'ryampeko',
      reach: c =>
        best(pairs, ([a, b]) => {
          const need = shuntsuNeed([a, b], 2);
          return [...need.values()].some(n => n > 4)
            ? null
            : withNeed(c, need, 4);
        })
    });
  }

  // 混全帯么九・純全帯么九: 4 面子と雀頭のすべてに、1・9（混全帯は字牌も）を含む。順子は 123・789 だけ。
  const outside = (honor: boolean) => {
    const edge = (i: number) =>
      i < zFirst ? i % 9 === 0 || i % 9 === 8 : honor;
    const fits = melds.every(s =>
      s.kind === 'shuntsu'
        ? s.index % 9 === 0 || s.index % 9 === 6
        : edge(s.index)
    );
    return (c: readonly number[]) =>
      fits
        ? solve(c, m, {
            jantou: edge,
            koutsuAt: edge,
            shuntsuAt: i => i % 9 === 0 || i % 9 === 6
          })
        : null;
  };
  targets.push({ id: 'junchan', reach: outside(false) });
  targets.push({ id: 'chanta', reach: outside(true) });

  // 三暗刻: 暗刻（暗槓）3 つと、何でもよい 1 面子と雀頭。
  const openMelds = melds.filter(s => !s.closed).length;
  if (openMelds <= 1)
    targets.push({
      id: 'sananko',
      reach: c => {
        const all = solve(c, m, { shuntsu: false });
        // 副露が 1 面子あれば、それが残りの 1 面子。手牌の面子は、すべて刻子にする。
        if (openMelds === 1) return all;
        return merge(
          all,
          best(starts, start =>
            withNeed(c, shuntsuNeed([start]), 1, { shuntsu: false })
          )
        );
      }
    });

  // 三色同刻: 同じ数字の刻子を 3 色に。3 人麻雀は、1 と 9 だけ。
  targets.push({
    id: 'sanshoku-doko',
    reach: c =>
      best(
        [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(n => inPlay(n)),
        n =>
          triplets(
            suits.map(s => suitBase[s] + n),
            null
          )(c)
      )
  });

  // 小三元: 三元牌の刻子 2 つと、残りの 1 種の雀頭。
  targets.push({
    id: 'shosangen',
    reach: c =>
      best(dragons, pair =>
        triplets(
          dragons.filter(d => d !== pair),
          pair
        )(c)
      )
  });

  // 混老頭: 么九牌だけの刻子 4 つと雀頭、または七対子（門前のみ）。
  if (melds.every(s => s.kind === 'koutsu' && isYaochu(s.index)))
    targets.push({
      id: 'honroto',
      reach: c => {
        const sets = solve(c, m, { shuntsu: false, usable: isYaochu });
        return noMeld ? merge(sets, sevenPairs(c, yaochu)) : sets;
      }
    });

  // 三槓子・四槓子: 宣言済みの槓子に加えて、ポンした面子（あと 1 枚）か、手牌の牌（4 枚にする）を槓子にする。
  const declared = melds.filter(s => s.kan).length;
  const inMelds = new Set(
    melds.flatMap(s =>
      s.kind === 'shuntsu' ? [s.index, s.index + 1, s.index + 2] : [s.index]
    )
  );
  const kans = (count: number) => (c: readonly number[]) => {
    if (declared > count) return null;
    if (declared === count) return solve(c, m);
    const candidates = [
      ...melds
        .filter(s => s.kind === 'koutsu' && !s.kan)
        .map(s => ({
          index: s.index,
          take: Math.min(1, c[s.index] as number),
          full: 1,
          sets: 0
        })),
      ...c.flatMap((n, i) =>
        n > 0 && !inMelds.has(i)
          ? [{ index: i, take: n, full: 4, sets: 1 }]
          : []
      )
    ];
    let found: Reach | null = null;
    const choose = (
      from: number,
      chosen: typeof candidates,
      lacking: number,
      sets: number
    ): void => {
      if (chosen.length === count - declared) {
        const rest = [...c];
        for (const k of chosen)
          rest[k.index] = (rest[k.index] as number) - k.take;
        const other = solve(rest, m + sets, {
          used: new Map(chosen.map(k => [k.index, 4]))
        });
        if (other === null) return;
        const own = reachOf(
          0,
          chosen.filter(k => k.take < k.full).map(k => k.index)
        );
        found = merge(found, {
          shanten: lacking + other.shanten,
          suits: own.suits | other.suits,
          honors: own.honors | other.honors
        });
        return;
      }
      for (let i = from; i < candidates.length; i++) {
        const k = candidates[i] as (typeof candidates)[number];
        const next = lacking + k.full - k.take;
        // 出す条件（今の向聴数 + 1 以下）を超える組み合わせは、調べない。
        if (next > current + 2 || m + sets + k.sets > 4) continue;
        choose(i + 1, [...chosen, k], next, sets + k.sets);
      }
    };
    choose(0, [], 0, 0);
    return found as Reach | null;
  };
  targets.push({ id: 'sankantsu', reach: kans(3) });
  targets.push({ id: 'sukantsu', reach: kans(4) });

  // 役満。手牌の形で決まるもの（天和・地和は除く）。
  // 仕様: docs/spec/yaku-hints.md#役満
  // 刻子（槓子）の面子を目標にする役: 副露していない牌だけを、手牌から引く。
  const triplets =
    (wanted: readonly number[], pair: number | null) =>
    (c: readonly number[]) => {
      // 刻子で副露した牌は、もう雀頭にできない。
      if (melds.some(s => s.kind === 'koutsu' && s.index === pair)) return null;
      const unmatched = wanted.filter(
        t => !melds.some(s => s.kind === 'koutsu' && s.index === t)
      );
      const need = needOf(unmatched.map(t => [t, 3] as const));
      if (pair !== null) need.set(pair, 2);
      return withNeed(c, need, unmatched.length, { noPair: pair !== null });
    };

  // 四暗刻: 副露は暗槓だけ。刻子 4 つと雀頭。
  if (menzen)
    targets.push({
      id: 'suanko',
      reach: c => solve(c, m, { shuntsu: false }),
      variant: {
        id: 'suanko-tanki',
        match: c =>
          c.filter(n => n === 3).length === 4 - m &&
          c.filter(n => n === 1).length === 1
      }
    });
  targets.push({ id: 'daisangen', reach: triplets(dragons, null) });
  targets.push({
    id: 'shosushi',
    reach: c =>
      best(winds, pair =>
        triplets(
          winds.filter(w => w !== pair),
          pair
        )(c)
      )
  });
  targets.push({ id: 'daisushi', reach: triplets(winds, null) });

  // 字一色: 字牌だけ。4 面子 1 雀頭と、7 種類の対子（門前のみ）の近いほう。
  if (melds.every(s => s.kind === 'koutsu' && s.index >= zFirst))
    targets.push({
      id: 'tsuiso',
      reach: c => {
        const usable = (i: number) => i >= zFirst;
        const sets = solve(c, m, { shuntsu: false, usable });
        return noMeld ? merge(sets, sevenPairs(c, honors)) : sets;
      }
    });

  // 緑一色: 2・3・4・6・8 索と發だけ。順子は 234 索だけ。
  const green = new Set([19, 20, 21, 23, 25, zFirst + 5]);
  if (
    melds.every(s =>
      s.kind === 'shuntsu' ? s.index === 19 : green.has(s.index)
    )
  )
    targets.push({
      id: 'ryuiso',
      reach: c => solve(c, m, { usable: i => green.has(i) })
    });

  // 清老頭: 数牌の 1・9 だけ。
  const terminal = (i: number) => i < zFirst && isYaochu(i);
  if (melds.every(s => s.kind === 'koutsu' && terminal(s.index)))
    targets.push({
      id: 'chinroto',
      reach: c => solve(c, m, { shuntsu: false, usable: terminal })
    });

  // 九蓮宝燈: 同じ色の 1112345678999 と、同じ色の 1 枚。副露（暗槓を含む）があると成立しない。
  if (noMeld) {
    const gates = [3, 1, 1, 1, 1, 1, 1, 1, 3];
    const bases = allowedSuits.map(s => suitBase[s]).filter(b => inPlay(b + 1));
    targets.push({
      id: 'churen',
      reach: c =>
        best(bases, base =>
          best([0, 1, 2, 3, 4, 5, 6, 7, 8], extra => {
            const need = needOf([
              ...gates.map((n, k) => [base + k, n] as const),
              [base + extra, 1] as const
            ]);
            const missing = [...need].filter(([i, n]) => (c[i] as number) < n);
            const lacking = missing.reduce(
              (sum, [i, n]) => sum + n - (c[i] as number),
              0
            );
            return reachOf(
              lacking - 1,
              missing.map(([i]) => i)
            );
          })
        ),
      variant: {
        id: 'pure-churen',
        match: c => bases.some(b => gates.every((n, k) => c[b + k] === n))
      }
    });
  }

  targets.push(
    ...localTargets({ rule, table, melds, inPlay, solve, withNeed })
  );

  // 仕様: docs/spec/yaku-hints.md#出す役の選び方と並び順
  const shown = (id: string, shanten: number) => {
    const { kind } = entryOf(id).han;
    const yakuman = kind === 'yakuman' || kind === 'ryuiso';
    // ローカル役は、遠くても出す。仕様: docs/spec/yaku-hints.md#ローカル役
    if (isLocalYakuId(id)) return true;
    // 縛りありのときは、通常の役は和了れないので、役満だけを出す。
    if (rule.localYakuShibari) return yakuman;
    return shanten <= current + 1 && (!yakuman || shanten <= maxYakumanShanten);
  };

  const hint = (
    target: Target,
    c: readonly number[],
    reach: Reach
  ): YakuHint => {
    const id =
      reach.shanten === 0 &&
      target.variant?.match(c) === true &&
      isYakuListed({ id: target.variant.id }, rule)
        ? target.variant.id
        : target.id;
    const entry = entryOf(id);
    const yakuman = entry.han.kind === 'yakuman' || entry.han.kind === 'ryuiso';
    const double =
      entry.han.kind === 'yakuman' &&
      entry.han.double !== undefined &&
      rule[entry.han.double] === true;
    return {
      id,
      shanten: reach.shanten,
      tiles: tilesOf(reach),
      han: target.han ?? (double ? yakumanSortHan + 1 : hanOf(entry, menzen)),
      yakuman,
      double
    };
  };

  const discards =
    input.hand.length % 3 === 2
      ? counts.flatMap((n, d) =>
          n > 0 ? [counts.map((v, j) => (j === d ? v - 1 : v))] : []
        )
      : [];
  // オフの役と、無効なローカル役は、調べない。
  const listed = targets.filter(
    t =>
      isYakuListed({ id: t.id }, rule) ||
      (t.variant !== undefined && isYakuListed({ id: t.variant.id }, rule))
  );
  const found: YakuHint[] = listed.flatMap(target => {
    // 14 枚の手牌でも、この近さは「1 枚切った後の最も近い形」の向聴数である。
    const reach =
      target.perDiscard === true && discards.length > 0
        ? best(discards, target.reach)
        : target.reach(counts);
    if (reach === null || !shown(target.id, reach.shanten)) return [];
    if (discards.length === 0) return [hint(target, counts, reach)];
    // 14 枚: 向聴数が最も小さくなる打牌のうち、待ちの多い形・受け入れの多いものを出す。
    let chosen: YakuHint | null = null;
    for (const rest of discards) {
      const r = target.reach(rest);
      if (r === null || r.shanten !== reach.shanten) continue;
      const h = hint(target, rest, r);
      if (
        chosen === null ||
        Number(h.id !== target.id) - Number(chosen.id !== target.id) > 0 ||
        (h.id === chosen.id && h.tiles > chosen.tiles)
      )
        chosen = h;
    }
    return chosen === null ? [] : [chosen];
  });

  const compare = (a: YakuHint, b: YakuHint): number =>
    a.shanten - b.shanten ||
    b.tiles - a.tiles ||
    b.han - a.han ||
    order(a.id) - order(b.id);

  // 役牌は、最も近い 1 種だけを出す。
  const yakuhai = found
    .filter(h => yakuhaiIds.includes(h.id))
    .sort(compare)
    .slice(1);
  // 含まれる側の役（混一色・一盃口・混全帯么九）は、近さも受け入れも同じなら出さない。
  const contained = (
    [
      ['honitsu', 'chinitsu'],
      ['iipeko', 'ryampeko'],
      ['chanta', 'junchan'],
      // 順子のない形は、混全帯么九・純全帯么九ではなく、混老頭・清老頭になる。
      ['chanta', 'honroto'],
      ['junchan', 'chinroto']
    ] as const
  ).flatMap(([outer, inner]) => {
    const a = found.find(h => h.id === outer);
    const b = found.find(h => h.id === inner);
    return a !== undefined &&
      b !== undefined &&
      a.shanten === b.shanten &&
      a.tiles === b.tiles
      ? [a]
      : [];
  });

  const sorted = found
    .filter(h => isYakuListed({ id: h.id }, rule))
    .filter(h => !yakuhai.includes(h) && !contained.includes(h))
    .sort(compare);
  // ローカル役と、それ以外は、別々に数える。
  const top = (local: boolean) =>
    sorted.filter(h => isLocalYakuId(h.id) === local).slice(0, maxYakuHints);
  return [...top(false), ...top(true)].sort(compare);
};
