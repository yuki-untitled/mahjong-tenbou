// 状態の保存と読み込み。保存データは信頼せず、読み込み時に検証して現在の形へ直す。
// 仕様: docs/spec/refactoring.md#4-保存状態
import type { AppConfig } from '../config';
import {
  type HandOptions,
  type Input,
  type InputFocus,
  type Meld,
  doraLimit,
  inputConflictsWithRule,
  normalizeHandOptions,
  riichiKinds,
  usedTiles
} from '../input';
import { sanitizeProfile } from '../profile';
import {
  type DefaultRuleNames,
  type Rule,
  compareRules,
  defaultRule,
  isSanma,
  presetRules,
  roomFieldKeys,
  roomFieldsOf,
  sanitizeRule
} from '../rule';
import { type Table, type Wind, winds } from '../table';
import { type Tile, isAvailableTiles } from '../tile';
import { isRecord } from '../util';
import type { AppState, RulebookTab } from './state';
import { initialState, rulebookTabs } from './state';

export const STORE_KEY = 'store';
/** 保存形式の版数。保存形式を変えて、検証だけでは直せなくなったときに上げる。 */
export const CURRENT_REVISION = 1;

const oneOf = <T>(allowed: readonly T[], v: unknown, fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;

const bool = (v: unknown, fallback: boolean) =>
  typeof v === 'boolean' ? v : fallback;

const count = (v: unknown, fallback: number, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max
    ? v
    : fallback;

const sanitizeTile = (raw: unknown): Tile | null => {
  if (!isRecord(raw)) return null;
  const { type, n } = raw;
  if (type === 'z') {
    return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 7
      ? ({ type, n } as Tile)
      : null;
  }
  if (type !== 'm' && type !== 'p' && type !== 's') return null;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 9)
    return null;
  if (n === 5) return { type, n, red: raw.red === true };
  return { type, n } as Tile;
};

const sanitizeTiles = (raw: unknown): Tile[] | null => {
  if (!Array.isArray(raw)) return null;
  const tiles = raw.map(sanitizeTile);
  return tiles.every(t => t !== null) ? (tiles as Tile[]) : null;
};

const sanitizeMeld = (raw: unknown): Meld | null => {
  if (!isRecord(raw)) return null;
  const tile = raw.tile === null ? null : sanitizeTile(raw.tile);
  if (raw.tile !== null && tile === null) return null;
  switch (raw.type) {
    case 'pon':
      return { type: 'pon', tile };
    case 'kan':
      return { type: 'kan', tile, closed: raw.closed === true };
    case 'chii':
      if (tile !== null && (tile.type === 'z' || tile.n >= 8)) return null;
      return {
        type: 'chii',
        tile: tile as Extract<Tile, { type: 'm' | 'p' | 's' }> | null,
        includeRed: raw.includeRed === true
      };
    default:
      return null;
  }
};

const sanitizeInput = (raw: unknown, rule: AppState['currentRule']): Input => {
  const empty: Input = { hand: [], melds: [], dora: [], uraDora: [], nuki: 0 };
  if (!isRecord(raw)) return empty;
  const hand = sanitizeTiles(raw.hand);
  const allDora = sanitizeTiles(raw.dora);
  // 裏ドラ表示牌がない保存データは、0 枚として読む。
  const savedUra = raw.uraDora === undefined ? [] : sanitizeTiles(raw.uraDora);
  if (
    hand === null ||
    allDora === null ||
    savedUra === null ||
    !Array.isArray(raw.melds)
  )
    return empty;
  // 以前の形式（ドラ表示牌が 1 つの一覧、最大 10 枚）は、先頭 5 枚をドラ表示牌、残りを裏ドラ表示牌にする。
  // 仕様: docs/spec/ura-dora.md#保存データ
  const dora = allDora.slice(0, doraLimit);
  const uraDora = [...allDora.slice(doraLimit), ...savedUra];
  const melds = raw.melds.map(sanitizeMeld);
  if (!melds.every(m => m !== null)) return empty;
  const nuki =
    rule.players === 3 &&
    typeof raw.nuki === 'number' &&
    Number.isInteger(raw.nuki) &&
    raw.nuki >= 0 &&
    raw.nuki <= 4
      ? raw.nuki
      : 0;
  const input: Input = { hand, dora, uraDora, melds: melds as Meld[], nuki };

  const meldTiles = input.melds.flatMap(m => (m.tile === null ? [] : [m.tile]));
  if (
    input.melds.length > 4 ||
    input.uraDora.length > doraLimit ||
    input.hand.length + input.melds.length * 3 > 14 ||
    !isAvailableTiles(
      rule,
      [],
      [...input.hand, ...input.dora, ...input.uraDora, ...meldTiles]
    ) ||
    inputConflictsWithRule(input, rule) ||
    !isAvailableTiles(rule, [], usedTiles(input, rule.red))
  )
    return empty;
  return input;
};

const sanitizeFocus = (raw: unknown, meldCount: number): InputFocus => {
  if (isRecord(raw)) {
    if (raw.type === 'dora') return { type: 'dora' };
    if (raw.type === 'ura-dora') return { type: 'ura-dora' };
    if (
      raw.type === 'meld' &&
      typeof raw.i === 'number' &&
      Number.isInteger(raw.i) &&
      raw.i >= 0 &&
      raw.i < meldCount
    )
      return { type: 'meld', i: raw.i };
  }
  return { type: 'hand' };
};

const sanitizeTable = (raw: unknown, sanma: boolean): Table => {
  const d = initialState.table;
  const r = isRecord(raw) ? raw : {};
  const wind = (v: unknown, fallback: Wind): Wind => {
    const w = oneOf(winds, v, fallback);
    // 3 人麻雀に北家・北場はない。
    return sanma && w === 'north' ? 'east' : w;
  };
  return {
    round: wind(r.round, d.round),
    seat: wind(r.seat, d.seat),
    continue: count(r.continue, d.continue, 99),
    deposit: count(r.deposit, d.deposit, 99)
  };
};

const sanitizeHandOptions = (raw: unknown): HandOptions => {
  const d = initialState.handOptions;
  const r = isRecord(raw) ? raw : {};
  return {
    riichi: oneOf(riichiKinds, r.riichi, d.riichi),
    ippatsu: bool(r.ippatsu, d.ippatsu),
    rinshan: bool(r.rinshan, d.rinshan),
    chankan: bool(r.chankan, d.chankan),
    haitei: bool(r.haitei, d.haitei),
    tenho: bool(r.tenho, d.tenho),
    discarderRiichi: bool(r.discarderRiichi, d.discarderRiichi),
    firstTurn: bool(r.firstTurn, d.firstTurn),
    kanDiscard: bool(r.kanDiscard, d.kanDiscard),
    riichiDiscard: bool(r.riichiDiscard, d.riichiDiscard),
    consecutiveKan: bool(r.consecutiveKan, d.consecutiveKan),
    eighthWin: bool(r.eighthWin, d.eighthWin),
    renchanBreak: bool(r.renchanBreak, d.renchanBreak)
  };
};

const sanitizeAppConfig = (raw: unknown): AppConfig => {
  const d = initialState.appConfig;
  const r = isRecord(raw) ? raw : {};
  return {
    theme: oneOf(['auto', 'light', 'dark'] as const, r.theme, d.theme),
    tileColor: oneOf(
      ['auto', 'auto-inverted', 'light', 'dark'] as const,
      r.tileColor,
      d.tileColor
    ),
    showBazoro: bool(r.showBazoro, d.showBazoro)
  };
};

/**
 * 開いていた画面とルールブックのタブを復元する。
 * 6.0.0 より前の版で保存された、画面「得点早見表」「役一覧」は、ルールブックの同じ名前のタブに読み替える。
 */
// 仕様: docs/spec/rulebook.md#再読み込みと保存
const sanitizeScreen = (
  rawScreen: unknown,
  rawTab: unknown
): Pick<AppState, 'currentScreen' | 'currentRulebookTab'> => {
  const tab = oneOf<RulebookTab>(
    rulebookTabs,
    rawTab,
    initialState.currentRulebookTab
  );
  if (rawScreen === 'scoring-table')
    return { currentScreen: 'rulebook', currentRulebookTab: 'scoring-table' };
  if (rawScreen === 'yaku-list')
    return { currentScreen: 'rulebook', currentRulebookTab: 'yaku-list' };
  return {
    currentScreen: oneOf(
      ['main', 'rulebook', 'settings', 'room'] as const,
      rawScreen,
      initialState.currentScreen
    ),
    currentRulebookTab: tab
  };
};

/** 保存データのルールが、対局の項目（開始点など）を 1 つも持たない（この版より前に保存した）か。 */
const isLegacyRule = (raw: unknown): boolean =>
  isRecord(raw) && roomFieldKeys.every(k => !(k in raw));

/**
 * この版より前に保存したルールに、標準のプリセットの対局の項目を補う。
 * 保存済みルールは、名前が標準のプリセットと同じとき。現在のルールは、ほかの項目が標準のプリセットと同じとき。
 */
// 仕様: docs/spec/room-rule.md#ルールの新しい項目
const adoptPresetRoomFields = (rule: Rule, name?: string): Rule => {
  const candidates =
    name === undefined
      ? Object.values(presetRules)
      : [presetRules[name]].filter((p): p is Rule => p !== undefined);
  const preset = candidates.find(p =>
    compareRules({ ...rule, ...roomFieldsOf(p) }, p)
  );
  return preset === undefined ? rule : { ...rule, ...roomFieldsOf(preset) };
};

/** 人数ごとのデフォルトのルールの名前を復元する。文字列でない・空の値は、指定なしにする。 */
// 仕様: docs/spec/default-rules.md#受入基準
const sanitizeDefaultRuleNames = (raw: unknown): DefaultRuleNames => {
  const r = isRecord(raw) ? raw : {};
  const name = (v: unknown) =>
    typeof v === 'string' && v.length > 0 ? v : undefined;
  const four = name(r[4]);
  const three = name(r[3]);
  return {
    ...(four === undefined ? {} : { 4: four }),
    ...(three === undefined ? {} : { 3: three })
  };
};

/** 保存されていた状態（または不正な値）から、現在の形の状態を復元する。 */
export const sanitizeState = (raw: unknown): AppState => {
  if (!isRecord(raw)) return initialState;
  const d = initialState;
  const currentRule = isLegacyRule(raw.currentRule)
    ? adoptPresetRoomFields(sanitizeRule(raw.currentRule))
    : sanitizeRule(raw.currentRule);
  const input = sanitizeInput(raw.input, currentRule);
  return {
    ...sanitizeScreen(raw.currentScreen, raw.currentRulebookTab),
    currentScoringTableTab: oneOf(
      ['score', 'diff'] as const,
      raw.currentScoringTableTab,
      d.currentScoringTableTab
    ),
    // 開いていた設定の画面は保存しない（一覧から始める）。仕様: docs/spec/settings.md#構成
    currentSettingsPage: d.currentSettingsPage,
    appConfig: sanitizeAppConfig(raw.appConfig),
    profile: sanitizeProfile(raw.profile),
    savedRules: isRecord(raw.savedRules)
      ? Object.fromEntries(
          Object.entries(raw.savedRules)
            .filter(([, v]) => isRecord(v))
            .map(([name, v]) => [
              name,
              isLegacyRule(v)
                ? adoptPresetRoomFields(sanitizeRule(v, defaultRule), name)
                : sanitizeRule(v, defaultRule)
            ])
        )
      : d.savedRules,
    defaultRuleNames: sanitizeDefaultRuleNames(raw.defaultRuleNames),
    currentRule,
    table: sanitizeTable(raw.table, isSanma(currentRule)),
    input,
    inputFocus: sanitizeFocus(raw.inputFocus, input.melds.length),
    handOptions: normalizeHandOptions(
      sanitizeHandOptions(raw.handOptions),
      currentRule
    )
  };
};

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'setItem'>;

/** 保存された状態を読み込む。無い・壊れている場合は、初期状態を返す（エラーは出さない）。 */
export const loadState = (storage: Reader): AppState => {
  try {
    const json = storage.getItem(STORE_KEY);
    if (json === null) return initialState;
    const parsed: unknown = JSON.parse(json);
    if (!isRecord(parsed) || typeof parsed.revision !== 'number')
      return initialState;
    // 版数が上がったときは、ここで古い版の保存データを現在の形へ変換する。
    return sanitizeState(parsed.store);
  } catch {
    return initialState;
  }
};

export const saveState = (storage: Writer, state: AppState) =>
  storage.setItem(
    STORE_KEY,
    JSON.stringify({ revision: CURRENT_REVISION, store: state })
  );
