// 狙える役: 今の手牌の形から、近い役を近い順に出す。
// 仕様: docs/spec/yaku-hints.md
import { type Input, instantiateMeld } from './input';
import type { Result } from './result';
import type { Rule } from './rule';
import type { Table } from './table';
import {
  type TileCounts,
  tileCountsFirstIndex,
  tilesToCounts,
  windTileIndex
} from './tile';
import { countChitoitsuShanten, countKokushiShanten } from './tile/shanten';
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
  /** 今の状態（門前・鳴き）で成立したときの飜数。役満は、並び順のために 13 とする（表示は yakuman で決める）。 */
  han: number;
  /** 役満か。役満は、飜数の代わりに「役満」と表示する。 */
  yakuman: boolean;
}

/** 出す件数の上限。 */
export const maxYakuHints = 5;

/** 結果が隠れているときの帯に、チップで出す件数。 */
export const maxGlanceYakuHints = 3;

const zFirst = tileCountsFirstIndex.z;
const suitBase = { m: 0, p: 9, s: 18 } as const;
type Suit = keyof typeof suitBase;
const suits: readonly Suit[] = ['m', 'p', 's'];

interface Shape {
  /** 順子（チー） */
  kind: 'shuntsu' | 'koutsu';
  /** 牌の番号（順子は、いちばん小さい牌） */
  index: number;
  closed: boolean;
}

interface ShantenOptions {
  shuntsu: boolean;
  koutsu: boolean;
  /** 順子の形の塔子（両面・嵌張・辺張）を数える */
  tatsuSeq: boolean;
  /** 対子を、刻子の塔子として数える */
  toitsuTatsu: boolean;
  /** 雀頭にできる牌 */
  jantou: (index: number) => boolean;
  /** 順子にできる、いちばん小さい牌（省略は、すべて） */
  shuntsuAt?: (index: number) => boolean;
  /** 刻子にできる牌（省略は、すべて） */
  koutsuAt?: (index: number) => boolean;
  /** 対子を、刻子の塔子にできる牌（省略は、すべて） */
  toitsuAt?: (index: number) => boolean;
  /** 順子の塔子にできる、牌と間隔（1 は隣、2 は 1 つ飛ばし）。省略は、すべて */
  tatsuSeqAt?: (index: number, gap: number) => boolean;
}

const generalOptions: ShantenOptions = {
  shuntsu: true,
  koutsu: true,
  tatsuSeq: true,
  toitsuTatsu: true,
  jantou: () => true
};

/**
 * 4 面子 1 雀頭の形を目標にした向聴数。fixed は、すでに完成している面子の数（副露と、目標の面子）。
 * 許す形は options で絞る。点数計算の結果の通常の向聴数と、同じ数え方である。
 */
export const shapeShanten = (
  source: readonly number[],
  fixed: number,
  options: ShantenOptions = generalOptions
): number => {
  const c = [...source];
  let best = 8;
  const dfs = (from: number, m: number, t: number, pair: number): void => {
    let i = from;
    while (i < 34 && c[i] === 0) i++;
    if (i >= 34) {
      const v = 8 - 2 * m - Math.min(t, 4 - m) - pair;
      if (v < best) best = v;
      return;
    }
    const n = c[i] as number;
    if (options.koutsu && n >= 3 && (options.koutsuAt?.(i) ?? true)) {
      c[i] = n - 3;
      dfs(i, m + 1, t, pair);
      c[i] = n;
    }
    if (
      options.shuntsu &&
      i < zFirst &&
      i % 9 <= 6 &&
      (options.shuntsuAt?.(i) ?? true) &&
      (c[i + 1] as number) > 0 &&
      (c[i + 2] as number) > 0
    ) {
      c[i] = n - 1;
      (c[i + 1] as number)--;
      (c[i + 2] as number)--;
      dfs(i, m + 1, t, pair);
      c[i] = n;
      (c[i + 1] as number)++;
      (c[i + 2] as number)++;
    }
    if (pair === 0 && n >= 2 && options.jantou(i)) {
      c[i] = n - 2;
      dfs(i, m, t, 1);
      c[i] = n;
    }
    if (options.toitsuTatsu && n >= 2 && (options.toitsuAt?.(i) ?? true)) {
      c[i] = n - 2;
      dfs(i, m, t + 1, pair);
      c[i] = n;
    }
    if (options.tatsuSeq && i < zFirst) {
      if (
        i % 9 <= 7 &&
        (c[i + 1] as number) > 0 &&
        (options.tatsuSeqAt?.(i, 1) ?? true)
      ) {
        c[i] = n - 1;
        (c[i + 1] as number)--;
        dfs(i, m, t + 1, pair);
        c[i] = n;
        (c[i + 1] as number)++;
      }
      if (
        i % 9 <= 6 &&
        (c[i + 2] as number) > 0 &&
        (options.tatsuSeqAt?.(i, 2) ?? true)
      ) {
        c[i] = n - 1;
        (c[i + 2] as number)--;
        dfs(i, m, t + 1, pair);
        c[i] = n;
        (c[i + 2] as number)++;
      }
    }
    // この牌を、1 枚使わない
    c[i] = n - 1;
    dfs(i, m, t, pair);
    c[i] = n;
  };
  dfs(0, fixed, 0, 0);
  return best;
};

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
        closed: meld.type === 'kan' && meld.closed
      } satisfies Shape
    ];
  });

/** 目標の面子（必要な牌の枚数）を、手牌から引く。足りない枚数と、残りの手牌を返す。 */
const take = (
  counts: readonly number[],
  need: ReadonlyMap<number, number>
): { lacking: number; rest: number[] } => {
  const rest = [...counts];
  let lacking = 0;
  for (const [index, n] of need) {
    const have = rest[index] as number;
    const used = Math.min(have, n);
    lacking += n - used;
    rest[index] = have - used;
  }
  return { lacking, rest };
};

const addNeed = (
  need: Map<number, number>,
  index: number,
  n: number
): Map<number, number> => {
  need.set(index, (need.get(index) ?? 0) + n);
  return need;
};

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

/**
 * 今の手牌から狙える役。聴牌から「今の通常の向聴数 + 1」までの役を、近い順に最大 5 件。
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

  const found: YakuHint[] = [];
  const push = (id: string, shanten: number | null, han?: number) => {
    if (shanten === null) return;
    const entry = entryOf(id);
    found.push({
      id,
      shanten,
      han: han ?? hanOf(entry, menzen),
      yakuman: entry.han.kind === 'yakuman'
    });
  };

  // 通常の向聴数（七対子・国士無双を含む）。
  const general = shapeShanten(counts, m);
  const current = Math.min(
    general,
    menzen && noMeld ? countChitoitsuShanten(counts) : Number.POSITIVE_INFINITY,
    noMeld ? countKokushiShanten(counts) : Number.POSITIVE_INFINITY
  );

  // 断么九: 么九牌を使わない。
  if (!melds.some(s => isYaochu(s.index))) {
    const c = counts.map((n, i) => (isYaochu(i) ? 0 : n));
    push('tanyao', shapeShanten(c, m));
  }

  // 役牌: 1 種の刻子を目標にする。最も近い 1 種だけ出す。
  const fieldWind = windTileIndex(table.round);
  const seatWind = windTileIndex(table.seat);
  const yakuhaiBest = [fieldWind, seatWind, zFirst + 4, zFirst + 5, zFirst + 6]
    .filter((x, i, a) => a.indexOf(x) === i)
    .flatMap(x => {
      const own = melds.some(s => s.kind === 'koutsu' && s.index === x);
      let shanten: number;
      if (own) shanten = shapeShanten(counts, m);
      else {
        if (m + 1 > 4) return [];
        const { lacking, rest } = take(counts, new Map([[x, 3]]));
        shanten = lacking + shapeShanten(rest, m + 1);
      }
      const double = x === fieldWind && x === seatWind;
      const id =
        x === fieldWind
          ? 'field-wind'
          : x === seatWind
            ? 'seat-wind'
            : x === zFirst + 4
              ? 'white'
              : x === zFirst + 5
                ? 'green'
                : 'red';
      return [{ id, shanten, han: double ? 2 : hanOf(entryOf(id), menzen) }];
    })
    .sort(
      (a, b) =>
        a.shanten - b.shanten || b.han - a.han || order(a.id) - order(b.id)
    )[0];
  if (typeof yakuhaiBest !== 'undefined')
    push(yakuhaiBest.id, yakuhaiBest.shanten, yakuhaiBest.han);

  // 混一色・清一色: 1 色（と字牌）だけを使う。
  const dye = (withHonor: boolean): number | null => {
    let best: number | null = null;
    for (const s of allowedSuits) {
      const base = suitBase[s];
      const allowed = (i: number) =>
        (i >= base && i < base + 9) || (withHonor && i >= zFirst);
      if (!melds.every(x => allowed(x.index))) continue;
      const v = shapeShanten(
        counts.map((n, i) => (allowed(i) ? n : 0)),
        m
      );
      if (best === null || v < best) best = v;
    }
    return best;
  };
  const honitsu = dye(true);
  const chinitsu = dye(false);
  push('chinitsu', chinitsu);
  // 清一色と向聴数が同じ混一色は、出さない（清一色に含まれる）。
  if (honitsu !== null && honitsu !== chinitsu) push('honitsu', honitsu);

  // 七対子・国士無双: 門前のみ。
  if (menzen && noMeld) {
    push('chitoitsu', countChitoitsuShanten(counts));
    push('kokushi', countKokushiShanten(counts));
  }

  // 対々和: 刻子と雀頭だけ。
  if (melds.every(s => s.kind === 'koutsu')) {
    push(
      'toitoi',
      shapeShanten(counts, m, {
        shuntsu: false,
        koutsu: true,
        tatsuSeq: false,
        toitsuTatsu: true,
        jantou: () => true
      })
    );
  }

  // 三色同順・一気通貫: 目標の順子 3 つ（副露に同じ順子があれば、その分は手牌から引かない）。
  const withShuntsu = (starts: number[]): number | null => {
    const owned = (index: number) =>
      melds.some(s => s.kind === 'shuntsu' && s.index === index);
    const need = new Map<number, number>();
    let unmatched = 0;
    for (const start of starts) {
      if (owned(start)) continue;
      unmatched++;
      for (let k = 0; k < 3; k++) addNeed(need, start + k, 1);
    }
    if (m + unmatched > 4) return null;
    const { lacking, rest } = take(counts, need);
    return lacking + shapeShanten(rest, m + unmatched);
  };
  if (isYakuListed({ id: 'sanshoku-dojun' }, rule)) {
    let best: number | null = null;
    for (let n = 0; n <= 6; n++) {
      const v = withShuntsu(suits.map(s => suitBase[s] + n));
      if (v !== null && (best === null || v < best)) best = v;
    }
    push('sanshoku-dojun', best);
  }
  {
    let best: number | null = null;
    for (const s of allowedSuits) {
      const v = withShuntsu([0, 3, 6].map(n => suitBase[s] + n));
      if (v !== null && (best === null || v < best)) best = v;
    }
    push('ittsu', best);
  }

  // 平和: 順子と、役牌でない雀頭。門前のみ（暗槓は刻子なので、あると成立しない）。
  if (noMeld) {
    const yakuhai = new Set([
      fieldWind,
      seatWind,
      zFirst + 4,
      zFirst + 5,
      zFirst + 6
    ]);
    push(
      'pinfu',
      shapeShanten(counts, 0, {
        shuntsu: true,
        koutsu: false,
        tatsuSeq: true,
        toitsuTatsu: false,
        jantou: i => !yakuhai.has(i)
      })
    );
  }

  // 一盃口: 同じ順子 2 組。門前のみ（暗槓は、面子 1 つとして数える）。
  if (menzen && m + 2 <= 4) {
    let best: number | null = null;
    for (const s of allowedSuits) {
      for (let n = 0; n <= 6; n++) {
        const need = new Map<number, number>();
        for (let k = 0; k < 3; k++) addNeed(need, suitBase[s] + n + k, 2);
        const { lacking, rest } = take(counts, need);
        const v = lacking + shapeShanten(rest, m + 2);
        if (best === null || v < best) best = v;
      }
    }
    push('iipeko', best);
  }

  // 二盃口: 同じ順子 2 組を 2 つ（順子 4 つ）。門前のみ。副露があれば成立しない。
  let ryampeko: number | null = null;
  if (menzen && noMeld) {
    const starts = allowedSuits.flatMap(s =>
      Array.from({ length: 7 }, (_, n) => suitBase[s] + n)
    );
    for (const [ai, a] of starts.entries()) {
      for (const b of starts.slice(ai)) {
        const need = new Map<number, number>();
        for (const start of [a, b])
          for (let k = 0; k < 3; k++) addNeed(need, start + k, 2);
        const { lacking, rest } = take(counts, need);
        const v = lacking + shapeShanten(rest, 4);
        if (ryampeko === null || v < ryampeko) ryampeko = v;
      }
    }
    push('ryampeko', ryampeko);
  }
  // 一盃口が二盃口と向聴数が同じなら、出さない（二盃口に含まれる）。
  const iipekoHint = found.find(h => h.id === 'iipeko');
  if (iipekoHint !== undefined && iipekoHint.shanten === ryampeko)
    found.splice(found.indexOf(iipekoHint), 1);

  // 混全帯么九・純全帯么九: 4 面子と雀頭のすべてに、1・9（混全帯は字牌も）を含む。
  const chantaShanten = (honor: boolean): number | null => {
    const edge = (i: number) =>
      i < zFirst ? i % 9 === 0 || i % 9 === 8 : honor;
    if (
      !melds.every(s =>
        s.kind === 'shuntsu'
          ? s.index % 9 === 0 || s.index % 9 === 6
          : edge(s.index)
      )
    )
      return null;
    // 順子は 123・789 だけ。その塔子（辺張・両面・嵌張）も、その中の 2 枚だけ。
    const inEdgeSeq = (i: number, gap: number) =>
      (i % 9 >= 0 && (i % 9) + gap <= 2) || (i % 9 >= 6 && (i % 9) + gap <= 8);
    return shapeShanten(counts, m, {
      shuntsu: true,
      koutsu: true,
      tatsuSeq: true,
      toitsuTatsu: true,
      jantou: edge,
      shuntsuAt: i => i % 9 === 0 || i % 9 === 6,
      koutsuAt: edge,
      toitsuAt: edge,
      tatsuSeqAt: inEdgeSeq
    });
  };
  const junchan = chantaShanten(false);
  const chanta = chantaShanten(true);
  push('junchan', junchan);
  // 純全帯と向聴数が同じ混全帯は、出さない（純全帯に含まれる）。
  if (chanta !== null && chanta !== junchan) push('chanta', chanta);

  return found
    .filter(h => h.shanten <= current + 1)
    .sort(
      (a, b) =>
        a.shanten - b.shanten || b.han - a.han || order(a.id) - order(b.id)
    )
    .slice(0, maxYakuHints);
};
