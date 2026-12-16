import type { Reducer } from 'react';
import {
  type Meld,
  doraLimit,
  inputConflictsWithRule,
  instantiateMeld,
  normalizeHandOptions,
  northTile,
  usedTiles
} from '../input';
import { type Rule, isSanma, normalizeRule, resolveDefaultRule } from '../rule';
import type { Table } from '../table';
import { compareTiles, isAvailableTiles, isTileInGame } from '../tile';
import type { Tile } from '../tile';
import { product2, shuffle, unreachable } from '../util';
import type { Action } from './action';
import { saveState } from './persist';
import type { AppState } from './state';

const reducerImpl: Reducer<AppState, Action> = (state, { type, payload }) => {
  switch (type) {
    case 'set-current-screen':
      // 設定を開くときは、いつも一覧から始める。仕様: docs/spec/settings.md#構成
      return {
        ...state,
        currentScreen: payload,
        currentSettingsPage:
          payload === 'settings' ? 'list' : state.currentSettingsPage
      };
    case 'set-current-rulebook-tab':
      return { ...state, currentRulebookTab: payload };
    case 'set-current-scoring-table-tab':
      return { ...state, currentScoringTableTab: payload };
    case 'set-current-settings-page':
      return { ...state, currentSettingsPage: payload };
    case 'set-profile':
      return { ...state, profile: payload };
    case 'set-app-config':
      return { ...state, appConfig: payload };
    case 'set-current-rule': {
      const rule = normalizeRule(payload);
      // 赤ドラの枚数が変わるか、使えない入力（3 人麻雀の 2 萬〜8 萬・チー）が残るときは入力を消す。
      // 仕様: docs/spec/sanma.md#人数の切り替え
      // 人数の切り替えによる赤五萬の変化は、3 人麻雀の入力に五萬がないため、入力に影響しない。
      const playersChanged = state.currentRule.players !== rule.players;
      const redChanged = (['m', 'p', 's'] as const).some(
        k =>
          state.currentRule.red[k] !== rule.red[k] &&
          !(k === 'm' && playersChanged)
      );
      const cleared =
        redChanged || inputConflictsWithRule(state.input, rule)
          ? reducerImpl(state, { type: 'clear-input', payload: null })
          : state;
      // 4 人麻雀に抜きドラはない。入力のほかの部分は保つ。
      const prev =
        !isSanma(rule) && cleared.input.nuki > 0
          ? { ...cleared, input: { ...cleared.input, nuki: 0 } }
          : cleared;
      const north = (w: Table['round']) =>
        isSanma(rule) && w === 'north' ? 'east' : w;
      return {
        ...prev,
        currentRule: rule,
        table: {
          ...prev.table,
          round: north(prev.table.round),
          seat: north(prev.table.seat)
        },
        // オープン立直が無効になったときは、通常の立直に読み替える。
        handOptions: normalizeHandOptions(prev.handOptions, rule)
      };
    }
    case 'set-players': {
      // 人数を切り替えると、新しい人数のデフォルトのルールに置き換える。
      // 仕様: docs/spec/default-rules.md#人数を切り替えたとき
      if (state.currentRule.players === payload) return state;
      const { rule } = resolveDefaultRule(
        state.savedRules,
        state.defaultRuleNames,
        payload
      );
      return reducerImpl(state, { type: 'set-current-rule', payload: rule });
    }
    case 'set-default-rule':
      // 仕様: docs/spec/default-rules.md#指定のしかた
      return {
        ...state,
        defaultRuleNames: {
          ...state.defaultRuleNames,
          [payload.players]: payload.name
        }
      };
    case 'set-table':
      return { ...state, table: payload };
    case 'set-input':
      return { ...state, input: payload };
    case 'set-input-random': {
      const wall = shuffle([
        ...product2(['m', 'p', 's'], [1, 2, 3, 4, 5, 6, 7, 8, 9]).flatMap(
          ([type, n]) => {
            if (!isTileInGame(state.currentRule.players, { type, n } as Tile))
              return [];
            if (n === 5) {
              return [...Array(4)].map(
                (_, i) =>
                  ({
                    type,
                    n,
                    red: i < state.currentRule.red[type as keyof Rule['red']]
                  }) as Tile
              );
            }
            return [...Array(4)].map(() => ({ type, n }) as Tile);
          }
        ),
        ...[1, 2, 3, 4, 5, 6, 7].flatMap(n =>
          [...Array(4)].flatMap(() => ({ type: 'z', n }) as Tile)
        )
      ]);
      const hand = (
        payload === 'chinitsu'
          ? (() => {
              const type = shuffle(
                isSanma(state.currentRule) ? ['p', 's'] : ['m', 'p', 's']
              )[0];
              return wall.filter(t => t.type === type).splice(0, 14);
            })()
          : wall.splice(0, payload)
      ).sort(compareTiles);
      hand.push(...hand.splice(Math.floor(Math.random() * hand.length), 1));
      return {
        ...state,
        input: { hand, melds: [], dora: [], uraDora: [], nuki: 0 },
        inputFocus: { type: 'hand' }
      };
    }
    case 'set-input-focus':
      return { ...state, inputFocus: payload };
    case 'remove-hand-tile':
      return {
        ...state,
        input: {
          ...state.input,
          hand: (() => {
            const removed = state.input.hand.flatMap((tile, i) =>
              i === payload ? [] : [tile]
            );
            return removed.length % 3 !== 2
              ? removed.sort(compareTiles)
              : removed;
          })()
        },
        inputFocus: { type: 'hand' }
      };
    case 'remove-dora-tile':
      return {
        ...state,
        input: {
          ...state.input,
          dora: state.input.dora.flatMap((tile, i) =>
            i === payload ? [] : [tile]
          )
        },
        inputFocus: { type: 'dora' }
      };
    case 'remove-ura-dora-tile':
      return {
        ...state,
        input: {
          ...state.input,
          uraDora: state.input.uraDora.flatMap((tile, i) =>
            i === payload ? [] : [tile]
          )
        },
        inputFocus: { type: 'ura-dora' }
      };
    case 'add-meld':
      // 3 人麻雀ではチーできない。
      if (isSanma(state.currentRule) && payload.type === 'chii') return state;
      if (
        state.input.melds.length < 4 &&
        14 - state.input.melds.length * 3 - state.input.hand.length >= 3
      )
        return {
          ...state,
          input: { ...state.input, melds: [...state.input.melds, payload] },
          inputFocus: { type: 'meld', i: state.input.melds.length }
        };
      return state;
    case 'update-meld':
      return {
        ...state,
        input: {
          ...state.input,
          melds: state.input.melds.flatMap((meld, i) =>
            i === payload.i ? [payload.meld] : [meld]
          )
        }
      };
    case 'remove-meld':
      return {
        ...state,
        input: {
          ...state.input,
          melds: state.input.melds.flatMap((meld, i) =>
            i === payload ? [] : [meld]
          )
        },
        inputFocus: { type: 'hand' }
      };
    case 'toggle-current-meld-red': {
      if (state.inputFocus.type !== 'meld') return state;
      const meldIndex = state.inputFocus.i;
      const meld = state.input.melds[meldIndex] as Meld;
      if (meld.tile === null) return state;
      if (meld.type === 'kan') return state;
      const toSwap: Meld | null =
        meld.type === 'pon' && meld.tile.type !== 'z' && meld.tile.n === 5
          ? {
              ...meld,
              tile: { ...meld.tile, red: !meld.tile.red }
            }
          : meld.type === 'chii'
            ? meld.tile.n === 5
              ? {
                  ...meld,
                  tile: { ...meld.tile, red: !meld.tile.red }
                }
              : meld.tile.n === 3 || meld.tile.n === 4
                ? { ...meld, includeRed: !meld.includeRed }
                : null
            : null;
      if (
        toSwap !== null &&
        isAvailableTiles(
          state.currentRule,
          [
            ...state.input.hand,
            ...state.input.melds.flatMap((m, i) =>
              i === meldIndex ? [] : instantiateMeld(m, state.currentRule.red)
            ),
            ...state.input.dora,
            ...state.input.uraDora,
            ...usedTiles(
              {
                hand: [],
                melds: [],
                dora: [],
                uraDora: [],
                nuki: state.input.nuki
              },
              state.currentRule.red
            )
          ],
          instantiateMeld(toSwap, state.currentRule.red)
        )
      ) {
        return reducerImpl(state, {
          type: 'update-meld',
          payload: { i: meldIndex, meld: toSwap }
        });
      }
      return state;
    }
    case 'clear-input':
      return {
        ...state,
        input: { hand: [], melds: [], dora: [], uraDora: [], nuki: 0 },
        inputFocus: { type: 'hand' }
      };
    case 'click-tile-keyboard': {
      const allInputTiles = usedTiles(state.input, state.currentRule.red);
      switch (state.inputFocus.type) {
        case 'hand':
          if (
            state.input.hand.length < 14 - state.input.melds.length * 3 &&
            isAvailableTiles(state.currentRule, allInputTiles, [payload])
          ) {
            return {
              ...state,
              input: {
                ...state.input,
                hand:
                  (state.input.hand.length + 1) % 3 === 2
                    ? [...state.input.hand, payload]
                    : [...state.input.hand, payload].sort(compareTiles)
              }
            };
          }
          return state;
        case 'meld': {
          const meld = state.input.melds[state.inputFocus.i] as Meld;
          if (meld.tile === null) {
            // 候補を優先順に並べ、最初に牌の枚数制限に収まるものを採用する（チーは赤なしを先に試す）
            const candidates: Meld[] =
              meld.type === 'pon'
                ? [{ type: 'pon', tile: payload }]
                : meld.type === 'kan'
                  ? [{ type: 'kan', tile: payload, closed: meld.closed }]
                  : payload.type === 'z' || payload.n >= 8
                    ? []
                    : [
                        { type: 'chii', tile: payload, includeRed: false },
                        { type: 'chii', tile: payload, includeRed: true }
                      ];
            const toAdd = candidates.find(c =>
              isAvailableTiles(
                state.currentRule,
                allInputTiles,
                instantiateMeld(c, state.currentRule.red)
              )
            );
            if (toAdd !== undefined) {
              return reducerImpl(state, {
                type: 'update-meld',
                payload: { i: state.inputFocus.i, meld: toAdd }
              });
            }
          }
          return state;
        }
        case 'dora':
          if (
            state.input.dora.length < doraLimit &&
            isAvailableTiles(state.currentRule, allInputTiles, [payload])
          ) {
            return {
              ...state,
              input: {
                ...state.input,
                dora: [...state.input.dora, payload]
              }
            };
          }
          return state;
        case 'ura-dora':
          if (
            state.input.uraDora.length < doraLimit &&
            isAvailableTiles(state.currentRule, allInputTiles, [payload])
          ) {
            return {
              ...state,
              input: {
                ...state.input,
                uraDora: [...state.input.uraDora, payload]
              }
            };
          }
          return state;
        default:
          return unreachable();
      }
    }
    case 'set-nuki': {
      if (!isSanma(state.currentRule)) return state;
      const others = usedTiles(
        { ...state.input, nuki: 0 },
        state.currentRule.red
      );
      let nuki = Math.max(0, Math.min(4, Math.trunc(payload)));
      while (
        nuki > 0 &&
        !isAvailableTiles(
          state.currentRule,
          others,
          Array.from({ length: nuki }, () => northTile)
        )
      )
        nuki--;
      return {
        ...state,
        input: { ...state.input, nuki },
        handOptions: normalizeHandOptions(
          state.handOptions,
          state.currentRule,
          nuki
        )
      };
    }
    case 'set-hand-options':
      return {
        ...state,
        handOptions: normalizeHandOptions(
          payload,
          state.currentRule,
          state.input.nuki
        )
      };
    case 'delete-saved-rule':
      return {
        ...state,
        savedRules: Object.entries(state.savedRules).reduce(
          (acc, [name, rule]) =>
            name === payload ? acc : { ...acc, [name]: rule },
          {} as typeof state.savedRules
        )
      };
    case 'save-current-rule':
      return {
        ...state,
        savedRules: { ...state.savedRules, [payload]: state.currentRule }
      };
  }
};

export const reducer: Reducer<AppState, Action> = (state, action) => {
  const newState = reducerImpl(state, action);
  saveState(localStorage, newState);
  return newState;
};
