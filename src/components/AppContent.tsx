import type { FC } from 'react';
import { useStore } from '../contexts/store';
import { Calculator } from './Calculator';
import { ScoringTable } from './ScoringTable';
import { Settings } from './Settings';
import { YakuReference } from './YakuReference';
import { RoomScreen } from './room/RoomScreen';

const AppContent: FC = () => {
  const [{ currentScreen }] = useStore();
  return (
    <div className="relative flex-1 bg-neutral-100 text-neutral-900 transition dark:bg-neutral-900 dark:text-neutral-100">
      {currentScreen === 'main' && <Calculator />}
      {currentScreen === 'scoring-table' && <ScoringTable />}
      {currentScreen === 'yaku-list' && <YakuReference />}
      {currentScreen === 'settings' && <Settings />}
      {currentScreen === 'room' && <RoomScreen />}
    </div>
  );
};
export default AppContent;
