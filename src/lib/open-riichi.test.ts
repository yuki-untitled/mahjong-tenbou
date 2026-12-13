// 仕様: docs/spec/open-riichi.md
import { describe, expect, test, vi } from 'vitest';
import type { Hora } from './hora';
import {
  type HandOptions,
  type Riichi,
  closedRiichiKinds,
  isDoubleRiichi,
  isOpenRiichi,
  normalizeHandOptions,
  riichiHan,
  riichiKinds
} from './input';
import { horaBasePoint, settle } from './payment';
import { generateResult } from './result';
import { createRule } from './rule';
import { reducer } from './store';
import { loadState } from './store/persist';
import { initialState } from './store/state';
import { defaultOptions, defaultTable, input } from './testing';

const base = '234m567p345s6799s';
const open = createRule({ openRiichi: true });

const horaOf = (
  hand: string,
  riichi: Riichi,
  rule = open,
  extra: Partial<HandOptions> = {},
  table = {}
): Hora[] => {
  const r = generateResult(
    { ...defaultTable(), ...table },
    input(hand),
    { ...defaultOptions(), riichi, ...extra },
    rule
  );
  if (r === null || r.type !== 'hora-shanten' || r.info.type !== 'hora')
    throw new Error('not hora');
  return r.info.hora;
};
const pick = (h: Hora[], by: 'ron' | 'tsumo') => {
  const x = h.find(e => e.by === by);
  if (typeof x === 'undefined') throw new Error('no hora');
  return x;
};
const names = (h: Hora) => h.yaku.map(y => y.name);
const hanOf = (h: Hora) =>
  h.yaku.reduce((a, y) => a + (y.type === 'yaku' ? y.han : 0), 0);

describe('立直の種類', () => {
  test('飜数: 立直 1・ダブル立直 2・オープン立直 2・Wオープン立直 3', () => {
    expect(riichiHan('riichi')).toBe(1);
    expect(riichiHan('double-riichi')).toBe(2);
    expect(riichiHan('open-riichi')).toBe(2);
    expect(riichiHan('double-open-riichi')).toBe(3);
  });
  test('分類', () => {
    expect(riichiKinds.filter(isOpenRiichi)).toEqual([
      'open-riichi',
      'double-open-riichi'
    ]);
    expect(riichiKinds.filter(isDoubleRiichi)).toEqual([
      'double-riichi',
      'double-open-riichi'
    ]);
    expect(closedRiichiKinds.some(isOpenRiichi)).toBe(false);
  });
});

describe('ルール設定', () => {
  test('標準ではオフ', () => {
    expect(createRule().openRiichi).toBe(false);
  });
  test('オフにすると、選択中のオープン立直は通常の立直に変わる', () => {
    const o = { ...defaultOptions(), riichi: 'open-riichi' as const };
    const w = { ...defaultOptions(), riichi: 'double-open-riichi' as const };
    expect(normalizeHandOptions(o, { openRiichi: false }).riichi).toBe(
      'riichi'
    );
    expect(normalizeHandOptions(w, { openRiichi: false }).riichi).toBe(
      'double-riichi'
    );
    expect(normalizeHandOptions(o, { openRiichi: true })).toBe(o);
  });
  test('ルール変更の操作で、選択が読み替えられる', () => {
    vi.stubGlobal('localStorage', { setItem: () => {}, getItem: () => null });
    const s = {
      ...initialState,
      currentRule: open,
      handOptions: {
        ...defaultOptions(),
        riichi: 'double-open-riichi' as const
      }
    };
    const next = reducer(s, {
      type: 'set-current-rule',
      payload: createRule({ openRiichi: false })
    });
    expect(next.handOptions.riichi).toBe('double-riichi');
  });
  test('保存データの読み込みでも、ルールが無効なら読み替える', () => {
    const json = JSON.stringify({
      revision: 1,
      store: {
        currentRule: createRule({ openRiichi: false }),
        handOptions: { ...defaultOptions(), riichi: 'open-riichi' }
      }
    });
    expect(loadState({ getItem: () => json }).handOptions.riichi).toBe(
      'riichi'
    );
    const json2 = JSON.stringify({
      revision: 1,
      store: {
        currentRule: open,
        handOptions: { ...defaultOptions(), riichi: 'open-riichi' }
      }
    });
    expect(loadState({ getItem: () => json2 }).handOptions.riichi).toBe(
      'open-riichi'
    );
  });
});

describe('得点', () => {
  test('オープン立直・ツモ: 門前清自摸和 1 + 平和 1 + オープン立直 2', () => {
    const t = pick(horaOf(base, 'open-riichi'), 'tsumo');
    expect(names(t)).toEqual(['open-riichi', 'tsumo', 'pinfu']);
    expect(hanOf(t)).toBe(4);
  });

  test('Wオープン立直・ツモ: ダブル立直の代わりに 3 飜', () => {
    const t = pick(horaOf(base, 'double-open-riichi'), 'tsumo');
    expect(names(t)).toContain('double-open-riichi');
    expect(names(t)).not.toContain('double-riichi');
    expect(hanOf(t)).toBe(3 + 1 + 1);
  });

  test('一発は、オープン立直でも 1 飜加算する', () => {
    const t = pick(
      horaOf(base, 'open-riichi', open, { ippatsu: true }),
      'tsumo'
    );
    expect(names(t)).toContain('ippatsu');
    expect(hanOf(t)).toBe(2 + 1 + 1 + 1);
  });

  test.each(['open-riichi', 'double-open-riichi'] as const)(
    '%s・ロン: 役満 1 倍で、他の役は打ち消される',
    kind => {
      const r = pick(horaOf(base, kind), 'ron');
      expect(r.yaku).toEqual([
        { type: 'yakuman', name: 'open-riichi-ron', point: 1 }
      ]);
    }
  );

  test('ロンの点数: 子 32000・親 48000', () => {
    const r = pick(horaOf(base, 'open-riichi'), 'ron');
    const base8000 = horaBasePoint(r, open);
    expect(base8000).toBe(8000);
    expect(
      settle(base8000, {
        by: 'ron',
        isDealer: false,
        continue: 0,
        deposit: 0,
        honbaBonus: 100
      }).total
    ).toBe(32000);
    expect(
      settle(base8000, {
        by: 'ron',
        isDealer: true,
        continue: 0,
        deposit: 0,
        honbaBonus: 100
      }).total
    ).toBe(48000);
  });

  test('ロンで他の役満が成立するときは、役満の複合ルールに従う', () => {
    const h = '555666777z12m33p';
    const r = pick(horaOf(h, 'open-riichi'), 'ron');
    expect(r.yaku.map(y => y.name).sort()).toEqual([
      'daisangen',
      'open-riichi-ron'
    ]);
    expect(horaBasePoint(r, open)).toBe(16000);
    expect(horaBasePoint(r, { ...open, multipleYakuman: false })).toBe(8000);
  });

  test('七対子・国士無双のロンも役満', () => {
    const c = pick(horaOf('1133m5577p2288s4z', 'open-riichi'), 'ron');
    expect(names(c)).toEqual(['open-riichi-ron']);
    const k = pick(horaOf('19m19p19s1234567z', 'open-riichi'), 'ron');
    expect(names(k)).toEqual(['kokushi-13', 'open-riichi-ron']);
    // ツモは、七対子の役としてオープン立直 2 飜
    const ct = pick(horaOf('1133m5577p2288s4z', 'open-riichi'), 'tsumo');
    expect(names(ct)).toContain('open-riichi');
    expect(hanOf(ct)).toBe(2 + 1 + 2);
    const kt = pick(horaOf('19m19p19s1234567z', 'open-riichi'), 'tsumo');
    expect(names(kt)).toEqual(['kokushi-13']);
  });

  test('ルールが無効なときは、通常の立直として計算する', () => {
    const off = createRule({ openRiichi: false });
    const t = pick(horaOf(base, 'open-riichi', off), 'tsumo');
    expect(names(t)).toContain('riichi');
    const r = pick(horaOf(base, 'open-riichi', off), 'ron');
    expect(names(r)).not.toContain('open-riichi-ron');
  });

  test('搶槓は Wオープン立直と併用できない・海底は Wオープン立直かつ一発で選べない', () => {
    const c = horaOf(base, 'double-open-riichi', open, { chankan: true });
    expect(c.flatMap(names)).not.toContain('chankan');
    const hh = horaOf(base, 'double-open-riichi', open, {
      haitei: true,
      ippatsu: true
    });
    expect(hh.flatMap(names)).not.toContain('haitei');
    const h1 = horaOf(base, 'open-riichi', open, {
      haitei: true,
      ippatsu: true
    });
    expect(h1.flatMap(names)).toContain('haitei');
  });

  test('天和を選んでいるときは、立直系の役は加算しない', () => {
    const t = horaOf(base, 'open-riichi', open, { tenho: true });
    expect(t.flatMap(names)).not.toContain('open-riichi');
    expect(t.flatMap(names)).not.toContain('open-riichi-ron');
  });
});

describe('放銃者が立直中の扱い', () => {
  // 仕様: docs/spec/open-riichi.md#放銃者が立直中の扱い
  const exempt = createRule({
    openRiichi: true,
    openRiichiExemptsRiichiDiscarder: true
  });
  const inRiichi = { discarderRiichi: true };
  const yakumanNamesOf = (h: Hora) =>
    h.yaku.flatMap(y => (y.type === 'yakuman' ? [y.name] : []));

  test.each([
    ['open-riichi', 2],
    ['double-open-riichi', 3]
  ] as const)('立直中の放銃者には役満にならない: %s は %i 飜', (kind, han) => {
    const h = pick(horaOf(base, kind, exempt, inRiichi), 'ron');
    expect(yakumanNamesOf(h)).toEqual([]);
    expect(h.yaku.find(y => y.name === kind)).toMatchObject({ han });
  });

  test('放銃者が立直していなければ役満', () => {
    const h = pick(horaOf(base, 'open-riichi', exempt), 'ron');
    expect(names(h)).toEqual(['open-riichi-ron']);
  });

  test('ルールがオフなら、立直中でも役満', () => {
    const h = pick(horaOf(base, 'open-riichi', open, inRiichi), 'ron');
    expect(names(h)).toEqual(['open-riichi-ron']);
  });

  test('ツモ和了には影響しない', () => {
    const a = pick(horaOf(base, 'open-riichi', exempt, inRiichi), 'tsumo');
    const b = pick(horaOf(base, 'open-riichi', exempt), 'tsumo');
    expect(a.yaku).toEqual(b.yaku);
  });

  test('ほかの役満は残る', () => {
    const h = pick(
      horaOf('555z666z777z234m5p5p', 'open-riichi', exempt, inRiichi),
      'ron'
    );
    expect(names(h)).toEqual(['daisangen']);
  });

  test.each([
    ['七対子', '1122m3344p5566s7z7z'],
    ['国士無双', '19m19p19s12345677z']
  ])('%s のロンにも、オープン立直の役満は付かない', (_, hand) => {
    const h = pick(horaOf(hand, 'open-riichi', exempt, inRiichi), 'ron');
    expect(names(h)).not.toContain('open-riichi-ron');
  });

  test('標準ではオフ', () => {
    expect(createRule().openRiichiExemptsRiichiDiscarder).toBe(false);
  });
});
