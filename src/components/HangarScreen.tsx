import { useGameStore } from '../store/useGameStore';
import { GarageView } from './GarageView';
import { GearView } from './GearView';
import { LibraryView } from './library/LibraryView';
import { CommandView } from './command/CommandView';
import { CommandCmdrTab } from './command/CommandCmdrTab';
import { MapView } from './MapView';
import { ShopScreen } from './ShopScreen';
import { isFleetsTabVisible, SidebarNav } from './SidebarNav';
import { SkillView } from './SkillView';
import { WarehouseView } from './WarehouseView';

export function HangarScreen() {
  const activeTab = useGameStore((s) => s.activeTab);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const libraryWideView = useGameStore((s) => s.libraryWideView);
  const isWideLibrary = libraryWideView && activeTab === 'library';
  const showFleets = isFleetsTabVisible(adminConfig);

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row bg-tactical-grid overflow-hidden">
      {!isWideLibrary && <SidebarNav />}
      <main
        className={`flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden ${
          isWideLibrary ? 'pb-0' : 'pb-[60px] md:pb-0'
        }`}
      >
        {activeTab === 'gear' && <GearView />}
        {activeTab === 'warehouse' && <WarehouseView />}
        {activeTab === 'garage' && <GarageView />}
        {activeTab === 'skill' && <SkillView />}
        {activeTab === 'shop' && <ShopScreen />}
        {activeTab === 'map' && <MapView />}
        {activeTab === 'command' && <CommandView />}
        {activeTab === 'fleets' &&
          (showFleets ? (
            <div
              data-testid="fleets-view"
              className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
            >
              <div className="max-w-6xl mx-auto w-full min-w-0 px-3 sm:px-6 py-4 flex flex-col gap-4">
                <CommandCmdrTab />
              </div>
            </div>
          ) : (
            <GearView />
          ))}
        {activeTab === 'library' && <LibraryView />}
      </main>
    </div>
  );
}
