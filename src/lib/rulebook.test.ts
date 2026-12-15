// 仕様: docs/spec/rulebook.md#受入基準
import { describe, expect, test } from 'vitest';
import { getResources } from './i18n';
import {
  type RulebookPlayers,
  rulebookDescKey,
  rulebookEntries,
  rulebookFor,
  rulebookNameKey,
  rulebookReadings
} from './rulebook';
import { parseReading } from './yaku-list';

const resources = getResources();
const get = (lng: string, key: string): unknown =>
  key
    .split('.')
    .reduce<unknown>(
      (acc, k) => (acc as Record<string, unknown> | undefined)?.[k],
      (resources[lng] as { translation?: unknown } | undefined)?.translation
    );

const idsOf = (players: RulebookPlayers, section?: string) =>
  rulebookFor(players)
    .filter(s => section === undefined || s.section === section)
    .flatMap(s => s.entries.map(e => e.id));

describe('項目数', () => {
  test('4 人: 基本 10・鳴き 9・途中流局 5・その他 4・罰則 3（例 10）', () => {
    const counts = rulebookFor(4).map(s => [
      s.section,
      s.entries.length,
      s.examples.length
    ]);
    expect(counts).toEqual([
      ['basic', 10, 0],
      ['calls', 9, 0],
      ['abortive', 5, 0],
      ['other', 4, 0],
      ['penalty', 3, 10]
    ]);
  });

  test('3 人: 基本 10・鳴き 9・途中流局 3・その他 4・罰則 3（例 10）', () => {
    const counts = rulebookFor(3).map(s => [
      s.section,
      s.entries.length,
      s.examples.length
    ]);
    expect(counts).toEqual([
      ['basic', 10, 0],
      ['calls', 9, 0],
      ['abortive', 3, 0],
      ['other', 4, 0],
      ['penalty', 3, 10]
    ]);
  });
});

describe('人数による出し分け', () => {
  test('チーは 4 人だけ、北抜きは 3 人だけ', () => {
    expect(idsOf(4, 'calls')).toContain('chii');
    expect(idsOf(3, 'calls')).not.toContain('chii');
    expect(idsOf(3, 'calls')).toContain('nuki');
    expect(idsOf(4, 'calls')).not.toContain('nuki');
  });

  test('四風連打・四家立直は 4 人だけ', () => {
    for (const id of ['four-winds', 'four-riichi']) {
      expect(idsOf(4, 'abortive'), id).toContain(id);
      expect(idsOf(3, 'abortive'), id).not.toContain(id);
    }
  });

  test('九種九牌・四槓流れ・流し満貫は両方にある', () => {
    for (const players of [3, 4] as const) {
      for (const id of ['nine-kinds', 'four-kans', 'nagashi']) {
        expect(idsOf(players, 'abortive'), id).toContain(id);
      }
    }
  });
});

describe('翻訳', () => {
  test.each(['ja', 'en', 'ko', 'zh-CN'])(
    '%s: 両方の人数の名前と説明がある',
    lng => {
      for (const players of [3, 4] as const) {
        for (const s of rulebookFor(players)) {
          for (const e of [...s.entries, ...s.examples]) {
            const nameKey = rulebookNameKey(e, players);
            const descKey = rulebookDescKey(e, players);
            expect(typeof get(lng, nameKey), nameKey).toBe('string');
            expect(typeof get(lng, descKey), descKey).toBe('string');
          }
        }
      }
    }
  );

  test('3 人で差し替える項目は、-3p のキーを使う', () => {
    const swapped = rulebookEntries.filter(e => e.name3 || e.desc3);
    expect(swapped.length).toBeGreaterThan(0);
    for (const e of swapped) {
      if (e.name3) {
        expect(rulebookNameKey(e, 3)).toMatch(/-3p$/);
        expect(rulebookNameKey(e, 4)).not.toMatch(/-3p$/);
      }
      if (e.desc3) {
        expect(rulebookDescKey(e, 3)).toMatch(/-3p$/);
        expect(rulebookDescKey(e, 4)).not.toMatch(/-3p$/);
      }
    }
  });
});

describe('ルビ', () => {
  test('ルビを除くと、日本語の項目名と同じ', () => {
    for (const [id, reading] of Object.entries(rulebookReadings)) {
      const e = rulebookEntries.find(x => x.id === id);
      expect(e, id).toBeDefined();
      const plain = parseReading(reading)
        .map(s => s.text)
        .join('');
      const names = [
        get('ja', `rulebook.entry.${id}.name`),
        get('ja', `rulebook.entry.${id}.name-3p`)
      ];
      expect(names, id).toContain(plain);
    }
  });

  test('すべてのルビは、カタカナ（ー を含む）', () => {
    for (const reading of Object.values(rulebookReadings)) {
      for (const seg of parseReading(reading)) {
        if (seg.ruby !== undefined) {
          expect(seg.ruby).toMatch(/^[゠-ヿ]+$/);
        }
      }
    }
  });
});
