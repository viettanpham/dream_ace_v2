import { useGameStore } from '../store/useGameStore';
import { GarageView } from './GarageView';
import { GearView } from './GearView';
import { LibraryView } from './library/LibraryView';
import { CommandView } from './command/CommandView';
import { MapView } from './MapView';
import { ShopScreen } from './ShopScreen';
import { SidebarNav } from './SidebarNav';
import { SkillView } from './SkillView';
import { WarehouseView } from './WarehouseView';

export function HangarScreen() {
  const activeTab = useGameStore((s) => s.activeTab);
  const libraryWideView = useGameStore((s) => s.libraryWideView);
  const isWideLibrary = libraryWideView && activeTab === 'library';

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
        {activeTab === 'library' && <LibraryView />}
      </main>
    </div>
  );
}
