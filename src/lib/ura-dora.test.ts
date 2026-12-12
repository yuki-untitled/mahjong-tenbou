// 裏ドラ表示牌。受け入れ条件は仕様の「受け入れ条件」と対応させている。
// 仕様: docs/spec/ura-dora.md
import { describe, expect, test } from 'vitest';
import { generateResult } from './result';
import { createRule } from './rule';
import {
  chii,
  defaultOptions,
  defaultTable,
  input,
  minkan,
  summarize
} from './testing';

const HAND = '2m3m4m6m7m2p3p4p2s3s4s5s5s';

const horaOf = (
  hand: string,
  opts: {
    dora?: string;
    ura?: string;
    riichi?: ReturnType<typeof defaultOptions>['riichi'];
    melds?: Parameters<typeof input>[1];
    rule?: ReturnType<typeof createRule>;
  } = {}
) =>
  summarize(
    generateResult(
      defaultTable(),
      input(hand, opts.melds, opts.dora, 0, opts.ura),
      { ...defaultOptions(), riichi: opts.riichi ?? 'none' },
      opts.rule ?? createRule()
    )
  ) as { tile: string; by: 'ron' | 'tsumo'; yaku: string[] }[];

const yakuOf = (
  list: ReturnType<typeof horaOf>,
  tile: string,
  by: 'ron' | 'tsumo'
) => list.find(h => h.tile === tile && h.by === by)?.yaku ?? [];

const hanOf = (yaku: string[]) =>
  yaku.reduce((acc, y) => acc + Number(y.split(':')[1] ?? 0), 0);

describe('裏ドラの数え方', () => {
  const base = { dora: '4s', ura: '4s' };

  test('立直のとき、ロンは 9 飜（裏ドラ 2）', () => {
    const yaku = yakuOf(
      horaOf(`${HAND}8m`, { ...base, riichi: 'riichi' }),
      '8m',
      'ron'
    );
    expect(yaku).toContain('ura-dora:2');
    expect(yaku).toContain('dora:2');
    expect(hanOf(yaku)).toBe(9);
  });

  test('立直のとき、ツモは 10 飜', () => {
    const yaku = yakuOf(
      horaOf(`${HAND}8m`, { ...base, riichi: 'riichi' }),
      '8m',
      'tsumo'
    );
    expect(yaku).toContain('ura-dora:2');
    expect(hanOf(yaku)).toBe(10);
  });

  test('立直なしのとき、裏ドラは数えない（ロン 6 飜・ツモ 7 飜）', () => {
    const list = horaOf(`${HAND}8m`, base);
    expect(yakuOf(list, '8m', 'ron').some(y => y.startsWith('ura-dora'))).toBe(
      false
    );
    expect(hanOf(yakuOf(list, '8m', 'ron'))).toBe(6);
    expect(hanOf(yakuOf(list, '8m', 'tsumo'))).toBe(7);
  });

  test('ダブル立直でも裏ドラを数える', () => {
    const yaku = yakuOf(
      horaOf(`${HAND}8m`, { ...base, riichi: 'double-riichi' }),
      '8m',
      'ron'
    );
    expect(yaku).toContain('ura-dora:2');
  });

  test('オープン立直のツモでも裏ドラを数える', () => {
    const rule = createRule({ openRiichi: true });
    const yaku = yakuOf(
      horaOf(`${HAND}8m`, { ...base, riichi: 'open-riichi', rule }),
      '8m',
      'tsumo'
    );
    expect(yaku).toContain('ura-dora:2');
  });

  test('裏ドラ表示牌が空のときは、役に裏ドラが出ない', () => {
    const yaku = yakuOf(
      horaOf(`${HAND}8m`, { dora: '4s', riichi: 'riichi' }),
      '8m',
      'ron'
    );
    expect(yaku.some(y => y.startsWith('ura-dora'))).toBe(false);
  });

  test('副露があって立直が成立しないときは、裏ドラを数えない', () => {
    // 明槓があると門前ではない（立直の役も付かない）。
    const list = horaOf('2m3m4m 2p3p4p 5s5s 6s7s', {
      melds: [minkan('1z')],
      dora: '4s',
      ura: '4s',
      riichi: 'riichi'
    });
    const all = list.flatMap(h => h.yaku);
    expect(all.some(y => y.startsWith('ura-dora'))).toBe(false);
    expect(all.some(y => y.startsWith('riichi'))).toBe(false);
  });

  test('暗槓だけなら立直できるので、裏ドラを数える', () => {
    const list = horaOf('2m3m4m 2p3p4p 5s5s 6s7s', {
      melds: [{ type: 'kan', tile: { type: 'z', n: 1 }, closed: true }],
      ura: '4s',
      riichi: 'riichi'
    });
    expect(list.flatMap(h => h.yaku).some(y => y.startsWith('ura-dora'))).toBe(
      true
    );
  });

  test('七対子でも、立直のときだけ裏ドラを数える', () => {
    const hand = '1m1m3p3p5p5p7s7s9s9s2z2z3z';
    const withRiichi = horaOf(hand, { ura: '2z', riichi: 'riichi' });
    const without = horaOf(hand, { ura: '2z' });
    expect(
      withRiichi.flatMap(h => h.yaku).some(y => y.startsWith('ura-dora'))
    ).toBe(true);
    expect(
      without.flatMap(h => h.yaku).some(y => y.startsWith('ura-dora'))
    ).toBe(false);
  });

  test('チーを含む手で、立直なしなら裏ドラは数えない', () => {
    const list = horaOf('2p3p4p 5s5s 6s7s', {
      melds: [chii('2m'), chii('2m')],
      ura: '4s'
    });
    expect(list.flatMap(h => h.yaku).some(y => y.startsWith('ura-dora'))).toBe(
      false
    );
  });
});
