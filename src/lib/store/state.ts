import type { AppConfig } from '../config';
import type { HandOptions, Input, InputFocus } from '../input';
import { type Profile, emptyProfile } from '../profile';
import {
  type DefaultRuleNames,
  type Rule,
  createRule,
  presetRules
} from '../rule';
import type { Table } from '../table';

/** ルールブックのタブ。仕様: docs/spec/rulebook.md#タブ */
export const rulebookTabs = [
  'rules',
  'scoring-table',
  'yaku-list',
  'local-yaku'
] as const;
export type RulebookTab = (typeof rulebookTabs)[number];

/** 設定画面の画面。一覧・詳細 5 つ・デフォルトのルールの選択 2 つ。仕様: docs/spec/settings.md#構成 */
export const settingsPages = [
  'list',
  'profile',
  'rule',
  'appearance',
  'about',
  'changelog',
  'default-4',
  'default-3'
] as const;
export type SettingsPage = (typeof settingsPages)[number];

export interface AppState {
  currentScreen: 'main' | 'rulebook' | 'settings' | 'room';
  currentRulebookTab: RulebookTab;
  currentScoringTableTab: 'score' | 'diff';
  /** 設定画面で開いている画面。保存しない。仕様: docs/spec/settings.md */
  currentSettingsPage: SettingsPage;
  appConfig: AppConfig;
  /** 自分の名前とアイコン画像。仕様: docs/spec/profile.md#保存 */
  profile: Profile;
  savedRules: { [name: string]: Rule };
  /** 4 人・3 人それぞれのデフォルトのルールの名前。仕様: docs/spec/default-rules.md */
  defaultRuleNames: DefaultRuleNames;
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
  currentSettingsPage: 'list',
  appConfig: { theme: 'auto', tileColor: 'light', showBazoro: false },
  profile: emptyProfile,
  savedRules: presetRules,
  defaultRuleNames: {},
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
    discarderRiichi: false,
    firstTurn: false,
    kanDiscard: false,
    riichiDiscard: false,
    consecutiveKan: false,
    eighthWin: false,
    renchanBreak: false
  }
};
