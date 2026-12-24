// 仕様: docs/spec/yaku-list.md#受入基準
import { describe, expect, test } from 'vitest';
import { getResources } from './i18n';
import { generateResult } from './result';
import { createRule } from './rule';
import {
  defaultOptions,
  defaultRule,
  defaultTable,
  tile as parseTile,
  tiles
} from './testing';
import { tilesToMpsz } from './tile';
import {
  type YakuListEntry,
  allLocalYaku,
  descriptionKeys,
  exampleMelds,
  exampleTiles,
  isLocalYakuOn,
  parseReading,
  yakuListEntries,
  yakuListFor,
  yakuListSections,
  yakuNameKey,
  yakuReading
} from './yaku-list';

const idsOf = (rule = defaultRule()) =>
  yakuListFor(rule).flatMap(s => s.entries.map(e => e.id));
const sectionIds = (section: string, rule = defaultRule()) =>
  yakuListFor(rule)
    .find(s => s.section === section)
    ?.entries.map(e => e.id) ?? [];

describe('見出しと役の並び（四人麻雀・標準ルール）', () => {
  test('見出しが、1 飜・2 飜・3 飜・6 飜・役満・ドラの順に並ぶ', () => {
    expect(yakuListFor(defaultRule()).map(s => s.section)).toEqual([
      ...yakuListSections
    ]);
    expect([...yakuListSections]).toEqual([
      'han-1',
      'han-2',
      'han-3',
      'han-6',
      'yakuman',
      'dora'
    ]);
  });
  test('ドラの見出しは、ドラ・裏ドラ・赤ドラ（抜きドラなし）', () => {
    expect(sectionIds('dora')).toEqual(['dora', 'ura-dora', 'red-dora']);
  });
  test('標準ルールでは、オープン立直の 3 つを載せない', () => {
    const ids = idsOf();
    expect(ids).not.toContain('open-riichi');
    expect(ids).not.toContain('double-open-riichi');
    expect(ids).not.toContain('open-riichi-ron');
  });
  test('役の id が重複しない', () => {
    const ids = yakuListEntries.map(e => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('ルールによる表示の変化', () => {
  test('3 人麻雀: 抜きドラを載せ、三色同順を載せない', () => {
    const ids = idsOf(createRule({ players: 3 }));
    expect(ids).toContain('nuki-dora');
    expect(ids).not.toContain('sanshoku-dojun');
    expect(idsOf()).toContain('sanshoku-dojun');
    expect(idsOf()).not.toContain('nuki-dora');
  });
  test('オープン立直: オンで、2 飜・3 飜・役満に載る', () => {
    const rule = createRule({ openRiichi: true });
    expect(sectionIds('han-2', rule)).toContain('open-riichi');
    expect(sectionIds('han-3', rule)).toContain('double-open-riichi');
    expect(sectionIds('yakuman', rule)).toContain('open-riichi-ron');
  });
  test('赤牌が 1 枚もないとき、赤ドラを載せない', () => {
    const noRed = createRule({ red: { m: 0, p: 0, s: 0 } });
    expect(idsOf(noRed)).not.toContain('red-dora');
    expect(idsOf(createRule({ red: { m: 0, p: 0, s: 1 } }))).toContain(
      'red-dora'
    );
  });
  test('嶺上開花の説明は、3 人麻雀で抜きドラの文に差し替わる', () => {
    expect(descriptionKeys('rinshan', defaultRule())).toEqual([
      'yaku-list.desc.rinshan'
    ]);
    expect(descriptionKeys('rinshan', createRule({ players: 3 }))).toEqual([
      'yaku-list.desc.rinshan-sanma'
    ]);
  });
  test('オープン立直（ロン）の説明に、放銃者が立直中の扱いを足す', () => {
    const on = createRule({
      openRiichi: true,
      openRiichiExemptsRiichiDiscarder: true
    });
    const off = createRule({ openRiichi: true });
    expect(descriptionKeys('open-riichi-ron', on)).toEqual([
      'yaku-list.desc.open-riichi-ron',
      'yaku-list.desc.open-riichi-ron-exempt'
    ]);
    expect(descriptionKeys('open-riichi-ron', off)).toEqual([
      'yaku-list.desc.open-riichi-ron'
    ]);
  });
});

const withExample = yakuListEntries.filter(
  (e): e is YakuListEntry & Required<Pick<YakuListEntry, 'example'>> =>
    e.example !== undefined &&
    // ローカル役の例は、local-yaku.test.ts で確かめる。
    e.section !== 'local'
);

describe('牌の例', () => {
  test.each(withExample.map(e => [e.id, e] as const))(
    '%s の例を点数計算に入力すると、その役が成立する',
    (_id, entry) => {
      const { example } = entry;
      const horaTile = parseTile(example.hora);
      const result = generateResult(
        // 例の条件: 場風は東、自風は南（子）。
        { ...defaultTable(), round: 'east', seat: 'south' },
        {
          hand: tiles(example.hand),
          melds: exampleMelds(example),
          dora: [],
          uraDora: [],
          nuki: 0
        },
        defaultOptions(),
        defaultRule()
      );
      if (result?.type !== 'hora-shanten' || result.info.type !== 'hora')
        throw new Error('not tempai');
      const by = example.by ?? 'ron';
      const horas = result.info.hora.filter(
        h =>
          h.by === by && tilesToMpsz([h.horaTile]) === tilesToMpsz([horaTile])
      );
      expect(horas.length, '和了牌で和了できる').toBeGreaterThan(0);
      const found = horas.flatMap(h => h.yaku.filter(y => y.name === entry.id));
      expect(found.length, '役が成立する').toBeGreaterThan(0);
      // 門前の例なので、飜数の表記（門前）と点数計算の飜数が一致する。
      const spec = entry.han;
      for (const y of found) {
        if (y.type !== 'yaku') continue;
        if (spec.kind === 'kui') expect(y.han).toBe(spec.menzen);
        else if (spec.kind === 'menzen-only' || spec.kind === 'fixed')
          expect(y.han).toBe(spec.han);
      }
    }
  );

  test.each(withExample.map(e => [e.id, e] as const))(
    '%s の例は、牌の枚数が正しい（手牌 + 副露 = 13 枚）',
    (_id, entry) => {
      const { hand, melds } = exampleTiles(entry.example);
      // 槓子は 4 枚だが、1 つにつき 3 枚として数える。
      expect(hand.length + melds.length * 3).toBe(13);
    }
  );

  test.each(
    withExample
      .filter(e => e.id !== 'sanshoku-dojun')
      .map(e => [e.id, e] as const)
  )('%s の例に、2 萬〜8 萬を含まない（3 人麻雀でも使える）', (_id, entry) => {
    const { hand, melds, hora } = exampleTiles(entry.example);
    const all = [...hand, ...melds.flat(), hora];
    for (const t of all) {
      if (t.type === 'm') expect([1, 9]).toContain(t.n);
    }
  });

  test('牌の例を持たない役は、場面で決まる役とドラ類だけ', () => {
    expect(
      yakuListEntries
        .filter(e => e.example === undefined && e.section !== 'local')
        .map(e => e.id)
        .sort()
    ).toEqual(
      [
        'riichi',
        'double-riichi',
        'open-riichi',
        'double-open-riichi',
        'ippatsu',
        'tsumo',
        'rinshan',
        'chankan',
        'haitei',
        'hotei',
        'tenho',
        'chiho',
        'open-riichi-ron',
        'dora',
        'ura-dora',
        'red-dora',
        'nuki-dora'
      ].sort()
    );
  });
});

describe('翻訳', () => {
  const resources = getResources();
  const get = (lng: string, key: string): unknown =>
    key
      .split('.')
      .reduce<unknown>(
        (acc, k) => (acc as Record<string, unknown> | undefined)?.[k],
        (resources[lng] as { translation?: unknown } | undefined)?.translation
      );
  const rule = createRule({
    openRiichi: true,
    openRiichiExemptsRiichiDiscarder: true
  });

  test.each(['ja', 'en', 'ko', 'zh-CN'])(
    '%s: すべての役の名前と説明がある',
    lng => {
      for (const rl of [rule, createRule({ players: 3 })]) {
        for (const e of yakuListEntries) {
          expect(typeof get(lng, yakuNameKey(e.id)), yakuNameKey(e.id)).toBe(
            'string'
          );
          for (const k of descriptionKeys(e.id, rl)) {
            expect(typeof get(lng, k), k).toBe('string');
          }
        }
      }
    }
  );
});

// 仕様: docs/spec/yaku-list.md#役名の読み方ルビ
describe('役名のルビ', () => {
  const resources = getResources();
  const get = (lng: string, key: string): unknown =>
    key
      .split('.')
      .reduce<unknown>(
        (acc, k) => (acc as Record<string, unknown> | undefined)?.[k],
        (resources[lng] as { translation?: unknown } | undefined)?.translation
      );
  const hasKanji = (text: string) => /\p{Script=Han}/u.test(text);

  test('「W」「立直」の部分にだけ、ルビを付ける（受入基準 29）', () => {
    expect(parseReading('{W|ダブル}オープン{立直|リーチ}')).toEqual([
      { text: 'W', ruby: 'ダブル' },
      { text: 'オープン' },
      { text: '立直', ruby: 'リーチ' }
    ]);
    expect(parseReading('{抜き|ヌキ}ドラ')).toEqual([
      { text: '抜き', ruby: 'ヌキ' },
      { text: 'ドラ' }
    ]);
    expect(parseReading('オープン{立直|リーチ} (ロン)')).toEqual([
      { text: 'オープン' },
      { text: '立直', ruby: 'リーチ' },
      { text: ' (ロン)' }
    ]);
  });

  test('ja: 名前に漢字がある役は、すべて読みがあり、ルビを除くと名前と同じ（受入基準 32）', () => {
    for (const e of yakuListEntries) {
      const name = get('ja', yakuNameKey(e.id)) as string;
      const reading = yakuReading(e.id);
      if (!hasKanji(name)) {
        expect(reading, e.id).toBeUndefined();
        continue;
      }
      expect(typeof reading, e.id).toBe('string');
      const plain = parseReading(reading as string)
        .map(s => s.text)
        .join('');
      expect(plain, e.id).toBe(name);
    }
  });

  test('ja: ルビはカタカナ・長音符だけで、空でない', () => {
    for (const e of yakuListEntries) {
      const reading = yakuReading(e.id);
      if (reading === undefined) continue;
      for (const seg of parseReading(reading)) {
        if (seg.ruby === undefined) continue;
        expect(seg.ruby, e.id).toMatch(/^[ァ-ヶー]+$/u);
      }
    }
  });

  test('代表的な読み（受入基準 28）', () => {
    expect(yakuReading('rinshan')).toBe('{嶺上開花|リンシャンカイホウ}');
    expect(yakuReading('churen')).toBe('{九蓮宝燈|チューレンポートウ}');
    expect(yakuReading('riichi')).toBe('{立直|リーチ}');
  });
});

// 仕様: docs/spec/local-yaku.md#ローカル役のタブ
describe('ローカル役のタブ', () => {
  const ids = allLocalYaku().flatMap(s => s.entries.map(e => e.id));
  test('オン・オフに関係なく、61 役と W オープン立直を載せる', () => {
    expect(ids).toHaveLength(62);
    expect(new Set(ids).size).toBe(62);
  });
  test('オン・オフは、現在のルールで決まる', () => {
    expect(ids.some(id => isLocalYakuOn(id, createRule()))).toBe(false);
    const rule = createRule({ localYaku: ['renho'] });
    expect(ids.filter(id => isLocalYakuOn(id, rule))).toEqual(['renho']);
    expect(isLocalYakuOn('open-riichi', createRule({ openRiichi: true }))).toBe(
      true
    );
  });
});
