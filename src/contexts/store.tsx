import {
  type Dispatch,
  type FC,
  createContext,
  useContext,
  useReducer
} from 'react';
import type React from 'react';
import { reducer } from '../lib/store';
import type { Action } from '../lib/store/action';
import { loadState } from '../lib/store/persist';
import type { AppState } from '../lib/store/state';

const StoreContext = createContext<[AppState, Dispatch<Action>]>([
  loadState(localStorage),
  s => s
]);

export const StoreProvider: FC<{ children?: React.ReactNode }> = ({
  children
}) => {
  const v = useReducer(reducer, loadState(localStorage));
  return <StoreContext.Provider value={v}>{children}</StoreContext.Provider>;
};

export const useStore = () => useContext(StoreContext);
