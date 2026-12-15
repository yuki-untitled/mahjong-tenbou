import type { AppConfig } from '../config';
import type { HandOptions, Input, InputFocus } from '../input';
import { type Rule, createRule } from '../rule';
import type { Table } from '../table';

/** ルールブックのタブ。仕様: docs/spec/rulebook.md#タブ */
export const rulebookTabs = ['rules', 'scoring-table', 'yaku-list'] as const;
export type RulebookTab = (typeof rulebookTabs)[number];

export interface AppState {
  currentScreen: 'main' | 'rulebook' | 'settings' | 'room';
  currentRulebookTab: RulebookTab;
  currentScoringTableTab: 'score' | 'diff';
  currentSettingsTab: 'rule' | 'appearance' | 'about';
  appConfig: AppConfig;
  savedRules: { [name: string]: Rule };
  currentRule: Rule;
  table: Table;
  input: Input;
  inputFocus: InputFocus;
  handOptions: HandOptions;
}

export const initialState: AppState = {
  currentScreen: 'main',
  currentRulebookTab: 'rules',
  currentScoringTableTab: 'score',
  currentSettingsTab: 'rule',
  appConfig: { theme: 'auto', tileColor: 'light', showBazoro: false },
  savedRules: {
    'Mリーグ (M.LEAGUE)': createRule(),
    '天鳳 赤あり (Tenhou with red)': createRule({
      roundedMangan: false,
      doubleWindFu: 4,
      accumlatedYakuman: true
    }),
    '天鳳 赤なし (Tenhou without red)': createRule({
      red: { m: 0, p: 0, s: 0 },
      roundedMangan: false,
      doubleWindFu: 4,
      accumlatedYakuman: true
    }),
    '雀魂 -じゃんたま- (Mahjong Soul)': createRule({
      roundedMangan: false,
      doubleWindFu: 4,
      accumlatedYakuman: true,
      kokushi13DoubleYakuman: true,
      suankoTankiDoubleYakuman: true,
      daisushiDoubleYakuman: true,
      pureChurenDoubleYakuman: true
    }),
    // 仕様: docs/spec/sanma.md#プリセット
    '天鳳 三麻 (Tenhou 3-player)': createRule({
      players: 3,
      red: { m: 0, p: 2, s: 1 },
      roundedMangan: false,
      doubleWindFu: 4,
      accumlatedYakuman: true,
      tsumoSettlement: 'tsumo-loss'
    }),
    '雀魂 三麻 (Mahjong Soul 3-player)': createRule({
      players: 3,
      red: { m: 0, p: 2, s: 1 },
      roundedMangan: false,
      doubleWindFu: 4,
      accumlatedYakuman: true,
      kokushi13DoubleYakuman: true,
      suankoTankiDoubleYakuman: true,
      daisushiDoubleYakuman: true,
      pureChurenDoubleYakuman: true,
      tsumoSettlement: 'north-split'
    })
  },
  currentRule: createRule(),
  table: {
    round: 'east',
    seat: 'east',
    continue: 0,
    deposit: 0
  },
  input: {
    dora: [],
    uraDora: [],
    hand: [],
    melds: [],
    nuki: 0
  },
  inputFocus: { type: 'hand' },
  handOptions: {
    riichi: 'none',
    ippatsu: false,
    rinshan: false,
    chankan: false,
    haitei: false,
    tenho: false,
    discarderRiichi: false
  }
};
