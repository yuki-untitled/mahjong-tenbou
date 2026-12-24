// 仕様: docs/spec/yaku-hints.md#ローカル役
import { describe, expect, test } from 'vitest';
import { isLocalYakuId, localYakuIds, localYakuTable } from './local-yaku';
import { createRule } from './rule';
import { input } from './testing';
import { parseTiles, tilesToMpsz } from './tile';
import { maxYakuHints, yakuHints } from './yaku-hints';

const table = { round: 'east', seat: 'south' } as const;
/** 狙える役の対象外（状況・第 1 ツモ・待ちの形で決まる役と、和了の形がない役）。 */
const excluded = new Set([
  'tanron',
  'ushin-tsukan',
  'shisan-puto',
  'shisan-uushii',
  'upin-kaiho',
  'ryanzo-chankan',
  'iipin-moyue',
  'chupin-raoyui',
  'shiaru-raotai',
  'kinkei-dokuritsu',
  'dokucho-kankosetsu',
  'renho',
  'tokan-ho',
  'kanfuri',
  'tsubame-gaeshi',
  'renkaiho',
  'paarenchan',
  'pohoi-paarenchan',
  'manemangan'
]);

const without = (hand: string, hora: string) => {
  const tiles = parseTiles(hand);
  const i = tiles.findIndex(
    t => tilesToMpsz([t]) === tilesToMpsz(parseTiles(hora))
  );
  return tilesToMpsz(tiles.filter((_, j) => j !== i));
};

describe('ローカル役の向聴数', () => {
  const cases = localYakuIds.flatMap(id => {
    const { example } = localYakuTable[id];
    return example === undefined || excluded.has(id)
      ? []
      : [[id, example] as const];
  });

  test.each(cases)('%s: 牌の例から和了牌を抜くと、聴牌で出る', (id, ex) => {
    const full = parseTiles(ex.hand);
    const hand =
      full.length === 14 ? without(ex.hand, ex.hora) : tilesToMpsz(full);
    const rule = createRule({ localYaku: [id], localYakuShibari: true });
    const found = yakuHints(input(hand), table, rule).find(h => h.id === id);
    expect(found?.shanten).toBe(0);
    expect(found?.tiles).toBeGreaterThan(0);
  });

  test('縛りがなく、手が遠くても、ローカル役は通常の役と別に出る', () => {
    const rule = createRule({ localYaku: [...localYakuIds] });
    const hints = yakuHints(input('234m56788p34567s'), table, rule);
    const local = hints.filter(h => isLocalYakuId(h.id));
    expect(local).toHaveLength(maxYakuHints);
    expect(hints.length).toBeGreaterThan(local.length);
  });

  test('すべて有効な 14 枚の手牌でも、すぐに終わる', () => {
    const rule = createRule({ localYaku: [...localYakuIds] });
    const start = performance.now();
    for (const hand of [
      '19m258p369s12345z',
      '1122345p667788s',
      '123456789m11p5s9s'
    ])
      yakuHints(input(hand), table, rule);
    expect(performance.now() - start).toBeLessThan(6000);
  });
});
