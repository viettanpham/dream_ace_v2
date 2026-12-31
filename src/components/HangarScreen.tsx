import { useEffect, useMemo, useState } from 'react';
import {
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../engine/fleets';
import {
  isIntelMerchantPresent,
  sanitizePilotIntelMerchant,
} from '../engine/intelMerchant';
import { sanitizeNationConfig } from '../engine/nationConfig';
import { useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import { GarageView } from './GarageView';
import { GearView } from './GearView';
import { HubTabs, type HubTabItem } from './HubTabs';
import { LibraryView } from './library/LibraryView';
import {
  CommandView,
  getVisibleCommandGroups,
} from './command/CommandView';
import { CommandCmdrTab } from './command/CommandCmdrTab';
import { CommandFleetTab } from './command/CommandFleetTab';
import { MapView } from './MapView';
import { ShopScreen } from './ShopScreen';
import {
  isCommandTabVisible,
  isFleetsTabVisible,
  SidebarNav,
} from './SidebarNav';
import { SkillView } from './SkillView';
import { WarehouseView } from './WarehouseView';

function FleetsHubView() {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const openCommandSubTab = useGameStore((s) => s.openCommandSubTab);
  const commandTabRequest = useGameStore((s) => s.commandTabRequest);
  const clearCommandTabRequest = useGameStore((s) => s.clearCommandTabRequest);
  const showCommand = isCommandTabVisible(adminConfig);

  const fleetsCfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig?.fleets),
    [adminConfig?.fleets]
  );
  const showCmdrFleets = sanitizeCommanderFleetsConfig(
    fleetsCfg.commander
  ).switchOn;
  const showRegularFleets = fleetsCfg.switchOn;

  const [fleetMode, setFleetMode] = useState<'cmdr' | 'regular'>(() => {
    const req = useGameStore.getState().commandTabRequest;
    if (req?.tab === 'fleet' && showRegularFleets) return 'regular';
    if (req?.tab === 'cmdr' && showCmdrFleets) return 'cmdr';
    if (showCmdrFleets) return 'cmdr';
    return 'regular';
  });
  const [focusFleetId, setFocusFleetId] = useState<string | null>(() => {
    const req = useGameStore.getState().commandTabRequest;
    return req?.tab === 'fleet' && req.fleetId ? req.fleetId : null;
  });

  useEffect(() => {
    if (!commandTabRequest) return;
    if (commandTabRequest.tab === 'fleet' && showRegularFleets) {
      setFleetMode('regular');
      setFocusFleetId(commandTabRequest.fleetId ?? null);
      clearCommandTabRequest();
    } else if (commandTabRequest.tab === 'cmdr' && showCmdrFleets) {
      setFleetMode('cmdr');
      setFocusFleetId(null);
      clearCommandTabRequest();
    }
  }, [
    commandTabRequest,
    clearCommandTabRequest,
    showCmdrFleets,
    showRegularFleets,
  ]);

  const effectiveMode: 'cmdr' | 'regular' =
    fleetMode === 'cmdr' && showCmdrFleets
      ? 'cmdr'
      : fleetMode === 'regular' && showRegularFleets
        ? 'regular'
        : showCmdrFleets
          ? 'cmdr'
          : 'regular';

  const visibleGroups = useMemo(
    () => (showCommand ? getVisibleCommandGroups(adminConfig, pilot) : []),
    [showCommand, adminConfig, pilot]
  );

  const openInboxCount = useMemo(() => {
    const nation = sanitizeNationConfig(adminConfig?.nation);
    if (!nation.switches.subsidyInbox && !nation.switches.council) return 0;
    let count = 0;
    for (const item of pilot.nationInbox?.items ?? []) {
      if (item.status === 'open') count += 1;
    }
    return count;
  }, [adminConfig?.nation, pilot.nationInbox]);

  const merchantPresent = useMemo(() => {
    const nation = sanitizeNationConfig(adminConfig?.nation);
    if (!nation.switches.intelMerchant) return false;
    return isIntelMerchantPresent(
      sanitizePilotIntelMerchant(pilot.intelMerchant)
    );
  }, [adminConfig?.nation, pilot.intelMerchant]);

  const items: HubTabItem[] = visibleGroups.map((group) => ({
    id: group.id,
    label: t(group.labelKey),
    active: false,
    testId: `command-tab-${group.id}`,
    onClick: () => openCommandSubTab(group.id),
    badge:
      group.id === 'inbox' && openInboxCount > 0 ? (
        <span
          data-testid="command-tab-inbox-badge"
          className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold inline-flex items-center justify-center"
        >
          {openInboxCount}
        </span>
      ) : group.id === 'military' && merchantPresent ? (
        <span
          data-testid="command-tab-intel-dot"
          className="w-2 h-2 rounded-full bg-rose-600 shrink-0"
          aria-hidden="true"
        />
      ) : undefined,
  }));

  items.push({
    id: 'fleets',
    label: t('sidebar.fleets'),
    active: true,
    testId: 'command-tab-fleets',
    onClick: () => {},
  });

  return (
    <div
      data-testid="fleets-view"
      className="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <HubTabs
        testId="hub-tabs-command"
        ariaLabel={t('hub.command')}
        items={items}
      />
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
        <div className="max-w-6xl mx-auto w-full min-w-0 px-3 sm:px-6 py-4 flex flex-col gap-4">
          <div
            role="tablist"
            data-testid="fleets-mode-switch"
            className="inline-flex w-fit max-w-full rounded-lg border border-slate-700 bg-slate-900 p-0.5 gap-0.5"
          >
            {showCmdrFleets && (
              <button
                type="button"
                role="tab"
                data-testid="fleets-switch-cmdr"
                aria-selected={effectiveMode === 'cmdr'}
                onClick={() => {
                  setFleetMode('cmdr');
                  setFocusFleetId(null);
                }}
                className={`min-h-[44px] md:min-h-0 md:h-9 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveMode === 'cmdr'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/70'
                    : 'text-slate-300 border border-transparent hover:text-slate-100'
                }`}
              >
                {t('fleets.switch.cmdr')}
              </button>
            )}
            {showRegularFleets && (
              <button
                type="button"
                role="tab"
                data-testid="fleets-switch-regular"
                aria-selected={effectiveMode === 'regular'}
                onClick={() => {
                  setFleetMode('regular');
                  setFocusFleetId(null);
                }}
                className={`min-h-[44px] md:min-h-0 md:h-9 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveMode === 'regular'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/70'
                    : 'text-slate-300 border border-transparent hover:text-slate-100'
                }`}
              >
                {t('fleets.switch.regular')}
              </button>
            )}
          </div>

          {effectiveMode === 'cmdr' ? (
            <CommandCmdrTab />
          ) : (
            <CommandFleetTab focusFleetId={focusFleetId} />
          )}
        </div>
      </div>
    </div>
  );
}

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
          (showFleets ? <FleetsHubView /> : <MapView />)}
        {activeTab === 'library' && <LibraryView />}
      </main>
    </div>
  );
}
