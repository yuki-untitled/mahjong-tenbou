// 変更前後で計算結果が変わらないことを固定する回帰テスト。
// 仕様: docs/spec/refactoring.md#5-テスト
import { describe, expect, test } from 'vitest';
import type { HandOptions, Input } from './input';
import { generateResult } from './result';
import type { Table } from './table';
import {
  ankan,
  chii,
  defaultOptions,
  defaultRule,
  defaultTable,
  input,
  minkan,
  pon,
  summarize
} from './testing';

interface Case {
  name: string;
  input: Input;
  options?: Partial<HandOptions>;
  table?: Partial<Table>;
  rule?: Partial<ReturnType<typeof defaultRule>>;
}

const cases: Case[] = [
  // 一般形の役
  { name: '平和', input: input('123m456p789s23p44z') },
  { name: '断么九', input: input('234m567m34p567s88s') },
  { name: '一盃口', input: input('112233m456p789s4z') },
  { name: '二盃口', input: input('112233m778899p4z') },
  { name: '三色同順', input: input('234m234p234s56m77z') },
  { name: '三色同刻', input: input('555m555p555s56m77z') },
  { name: '一気通貫', input: input('123456789m23p77z') },
  { name: '純全帯么九', input: input('123789m123789p1s') },
  { name: '混全帯么九', input: input('123789m123p11s77z') },
  { name: '対々和・三暗刻', input: input('111m222p333s44z55z') },
  { name: '混一色', input: input('123456789m11z22z') },
  { name: '清一色', input: input('234567m23456m99m') },
  { name: '小三元', input: input('555z66z77z123m456m') },
  { name: '混老頭', input: input('111m999p111s11z22z') },
  { name: '役牌 白', input: input('555z123m456p78s99s') },
  { name: '場風・自風（東家・東場）', input: input('111z123m456p78s99s') },
  {
    name: '場風・自風（南家・東場）',
    input: input('111z222z123m456p7s'),
    table: { seat: 'south' }
  },
  // 特殊形
  { name: '七対子', input: input('1133m5577p2288s4z') },
  { name: '七対子・混老頭', input: input('1199m1199p1199s1z') },
  { name: '国士無双十三面', input: input('19m19p19s1234567z') },
  { name: '国士無双', input: input('119m19p19s123456z') },
  // 役満
  { name: '大三元', input: input('555666777z12m33p') },
  { name: '四暗刻', input: input('111m222p333s4455z') },
  { name: '四暗刻単騎', input: input('111m222p333s444z5z') },
  { name: '字一色', input: input('1122334455667z') },
  { name: '緑一色', input: input('234234666888s6z') },
  { name: '清老頭', input: input('111999m111999p1s') },
  { name: '小四喜', input: input('111222333z44z12m') },
  { name: '大四喜', input: input('111222333444z5z') },
  { name: '純正九蓮宝燈', input: input('1112345678999m') },
  { name: '九蓮宝燈', input: input('1122345678999m') },
  // 手役オプション
  {
    name: '立直',
    input: input('234m567p345s6799s'),
    options: { riichi: 'riichi' }
  },
  {
    name: '立直・一発',
    input: input('234m567p345s6799s'),
    options: { riichi: 'riichi', ippatsu: true }
  },
  {
    name: 'ダブル立直',
    input: input('234m567p345s6799s'),
    options: { riichi: 'double-riichi' }
  },
  {
    name: 'ダブル立直・一発・海底',
    input: input('234m567p345s6799s'),
    options: { riichi: 'double-riichi', ippatsu: true, haitei: true }
  },
  {
    name: '海底・河底',
    input: input('234m567p345s6799s'),
    options: { haitei: true }
  },
  {
    name: '搶槓',
    input: input('234m567p345s6799s'),
    options: { chankan: true }
  },
  {
    name: '嶺上開花（槓あり）',
    input: input('234m567p34s88s', [minkan('1z')]),
    options: { rinshan: true }
  },
  {
    name: '嶺上開花（槓なし）',
    input: input('234m567p345s6799s'),
    options: { rinshan: true }
  },
  {
    name: '天和（親）',
    input: input('234m567p345s6799s'),
    options: { tenho: true }
  },
  {
    name: '地和（子）',
    input: input('234m567p345s6799s'),
    options: { tenho: true },
    table: { seat: 'south' }
  },
  {
    name: '七対子・天和',
    input: input('1133m5577p2288s4z'),
    options: { tenho: true }
  },
  // 副露
  {
    name: 'ポン・チー',
    input: input('234m567p5p', [pon('5z'), chii('3s')])
  },
  {
    name: '食い平和形',
    input: input('23m456p99s', [chii('1s'), chii('4m')])
  },
  {
    name: '暗槓・明槓',
    input: input('23m77p', [ankan('9s'), minkan('1z'), pon('2p')])
  },
  {
    name: '四槓子',
    input: input('1m', [ankan('1p'), ankan('2p'), minkan('3p'), minkan('4p')])
  },
  {
    name: '三槓子',
    input: input('23m55p', [ankan('1p'), ankan('2p'), minkan('3s')])
  },
  {
    name: '赤を含むチー',
    input: input('23m456p77p789s', [chii('3p', true)])
  },
  // ドラ
  {
    name: 'ドラ・赤ドラ',
    input: input('234m067p345s6799s', [], '4m1p')
  },
  {
    name: 'ドラ表示牌が風牌・三元牌',
    input: input('123m456p555z78s99s', [], '3z4z')
  },
  // 待ちと符
  { name: '嵌張', input: input('13m456p789s55p111z') },
  { name: '辺張', input: input('12m456p789s55p111z') },
  { name: '単騎', input: input('123m456p789s1112z') },
  { name: '双碰', input: input('11m22p456s789p333z') },
  // 向聴・打牌候補（14 枚の非和了）
  { name: '4 向聴', input: input('1469m147p258s123z') },
  { name: '2 向聴', input: input('1235m3456p4789s1z') },
  { name: '1 向聴', input: input('123456m12p4577s1z') },
  { name: '14 枚・非和了', input: input('123456m1p1235s45z7p') },
  { name: '14 枚・和了', input: input('123m456p789s234m55z') },
  { name: '14 枚・七対子 1 向聴', input: input('11335577m22p44s37z') },
  { name: '10 枚', input: input('123456m1235p') },
  { name: '7 枚', input: input('1234567m') },
  { name: '4 枚', input: input('1234m') },
  { name: '1 枚', input: input('1m') },
  { name: '2 枚', input: input('11m') },
  {
    name: '5 枚・2 枚（副露あり）',
    input: input('12m55z', [pon('1p'), pon('2p'), pon('3p')])
  },
  { name: '手牌なし', input: input('') },
  // ルールの違い
  {
    name: '連風牌雀頭 4 符',
    input: input('123m456p789s23p11z'),
    rule: { doubleWindFu: 4 }
  },
  {
    name: '赤なしルール',
    input: input('234m567p345s6799s'),
    rule: { red: { m: 0, p: 0, s: 0 } }
  },
  {
    name: '四暗刻単騎ダブル役満',
    input: input('111m222p333s444z5z'),
    rule: { suankoTankiDoubleYakuman: true }
  },
  {
    name: '純正九蓮宝燈ダブル役満',
    input: input('1112345678999m'),
    rule: { pureChurenDoubleYakuman: true }
  },
  {
    name: '国士十三面ダブル役満',
    input: input('19m19p19s1234567z'),
    rule: { kokushi13DoubleYakuman: true }
  },
  {
    name: '大四喜ダブル役満',
    input: input('111222333444z5z'),
    rule: { daisushiDoubleYakuman: true }
  }
];

describe('generateResult', () => {
  test.each(cases.map(c => [c.name, c] as const))('%s', (_, c) => {
    const result = generateResult(
      { ...defaultTable(), ...c.table },
      c.input,
      { ...defaultOptions(), ...c.options },
      { ...defaultRule(), ...c.rule }
    );
    expect(summarize(result)).toMatchSnapshot();
  });
});
