import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coins,
  Cpu,
  Landmark,
  Map,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Rocket,
  Shield,
  Store,
  User,
  Warehouse,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeNationConfig } from '../engine/nationConfig';
import { useI18n } from '../i18n';
import { isBattleActive, useGameStore } from '../store/useGameStore';
import type { BaseTab } from '../types/game';
import {
  getHubForTab,
  getVisibleHubs,
  getVisibleNavEntries,
  getVisibleTabsForHub,
  isCommandTabVisible,
  isFleetsTabVisible,
  useIsTouchDevice,
  useNavLayoutPrefs,
  type HubId,
  type NavGroupId,
} from '../utils/hubNav';
import { handleBrandLogoTap } from './TopHud';

export { isCommandTabVisible, isFleetsTabVisible };

const HUB_ICON: Record<HubId, LucideIcon> = {
  map: Map,
  aircraft: Wrench,
  logistics: Package,
  command: Landmark,
};

const HUB_LABEL_KEY: Record<
  HubId,
  'hub.map' | 'hub.aircraft' | 'hub.logistics' | 'hub.command'
> = {
  map: 'hub.map',
  aircraft: 'hub.aircraft',
  logistics: 'hub.logistics',
  command: 'hub.command',
};

const TAB_ICON: Record<BaseTab, LucideIcon> = {
  map: Map,
  gear: Cpu,
  garage: User,
  skill: Shield,
  shop: Store,
  warehouse: Warehouse,
  command: Landmark,
  fleets: Coins,
  library: BookOpen,
};

const TAB_LABEL_KEY: Record<
  BaseTab,
  | 'hub.map'
  | 'hub.tab.gear'
  | 'hub.tab.garage'
  | 'hub.tab.skill'
  | 'sidebar.shop'
  | 'hub.tab.warehouse'
  | 'sidebar.command'
  | 'sidebar.fleets'
  | 'sidebar.library'
> = {
  map: 'hub.map',
  gear: 'hub.tab.gear',
  garage: 'hub.tab.garage',
  skill: 'hub.tab.skill',
  shop: 'sidebar.shop',
  warehouse: 'hub.tab.warehouse',
  command: 'sidebar.command',
  fleets: 'sidebar.fleets',
  library: 'sidebar.library',
};

export function SidebarNav() {
  const { t } = useI18n();
  const activeTab = useGameStore((s) => s.activeTab);
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const autoRepeatActive = useGameStore((s) =>
    Boolean(s.autoRepeatSession?.active)
  );
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setScreen = useGameStore((s) => s.setScreen);
  const openHub = useGameStore((s) => s.openHub);
  const requestMapLaunch = useGameStore((s) => s.requestMapLaunch);

  const {
    bucket,
    bucketPrefs,
    cycleSidebarMode,
    setSidebarMode,
    toggleGroupCollapsed,
  } = useNavLayoutPrefs();
  const isTouch = useIsTouchDevice();

  const [openMobileGroup, setOpenMobileGroup] = useState<NavGroupId | null>(
    null
  );
  const mobileBarRef = useRef<HTMLDivElement | null>(null);

  const showCommand = isCommandTabVisible(adminConfig);
  const visibleEntries = useMemo(
    () => getVisibleNavEntries(adminConfig),
    [adminConfig]
  );
  const visibleHubs = useMemo(
    () => getVisibleHubs(adminConfig),
    [adminConfig]
  );
  const activeHub = getHubForTab(activeTab);
  const isOnMap = activeTab === 'map';
  const warehouseLocked =
    isBattleActive({ screen, battle }) || autoRepeatActive;

  const openInboxCount = useMemo(() => {
    if (!showCommand) return 0;
    const nationCfg = sanitizeNationConfig(adminConfig?.nation);
    if (!nationCfg.switches.subsidyInbox && !nationCfg.switches.council) {
      return 0;
    }
    const items = pilot.nationInbox?.items ?? [];
    let count = 0;
    for (const item of items) {
      if (item.status === 'open') count += 1;
    }
    return count;
  }, [showCommand, adminConfig?.nation, pilot.nationInbox]);

  const activeGear = pilot.gears[pilot.activeGearId];
  const unspentPoints = activeGear?.unspentPoints ?? 0;

  useEffect(() => {
    if (!openMobileGroup) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        mobileBarRef.current &&
        target &&
        !mobileBarRef.current.contains(target)
      ) {
        setOpenMobileGroup(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMobileGroup(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMobileGroup]);

  const getTabBadgeCount = (tabId: BaseTab): number => {
    if (tabId === 'garage') return unspentPoints;
    if (tabId === 'command') return openInboxCount;
    return 0;
  };

  const getGroupBadgeInfo = (
    groupId: NavGroupId
  ): { count: number; testId: string; tone: 'emerald' | 'rose'; prefix: string } | null => {
    if (groupId === 'aircraft' && unspentPoints > 0) {
      return {
        count: unspentPoints,
        testId: 'aircraft-badge',
        tone: 'emerald',
        prefix: '+',
      };
    }
    if (groupId === 'command' && openInboxCount > 0) {
      return {
        count: openInboxCount,
        testId: 'command-badge',
        tone: 'rose',
        prefix: '',
      };
    }
    return null;
  };

  const renderBadgePill = (
    info: { count: number; tone: 'emerald' | 'rose'; prefix: string },
    testId: string,
    compact = false
  ) => (
    <span
      data-testid={testId}
      className={`${
        compact
          ? 'absolute -top-1 -right-2 px-1 min-w-[16px] h-4'
          : 'px-1.5 min-w-[18px] h-[18px]'
      } rounded-full ${
        info.tone === 'emerald'
          ? 'bg-emerald-500 text-slate-950'
          : 'bg-rose-600 text-white'
      } font-mono-nums text-[10px] font-bold inline-flex items-center justify-center shrink-0`}
    >
      {info.prefix}
      {info.count}
    </span>
  );

  const sidebarMode = bucketPrefs.sidebarMode;
  const isMini = sidebarMode === 'mini';
  const showMiniLabels = isMini && isTouch;
  const sidebarWidthClass = isMini
    ? showMiniLabels
      ? 'w-[84px]'
      : 'w-[64px]'
    : 'w-[176px]';

  const modeLabel = t(
    sidebarMode === 'full'
      ? 'nav.sidebarMode.full'
      : sidebarMode === 'mini'
        ? 'nav.sidebarMode.mini'
        : 'nav.sidebarMode.hidden'
  );

  const handleSelectTab = (tabId: BaseTab) => {
    if (tabId === 'warehouse' && warehouseLocked) return;
    setActiveTab(tabId);
    setOpenMobileGroup(null);
  };

  const handleMobileHubClick = (hubId: HubId) => {
    if (hubId === 'map') {
      setOpenMobileGroup(null);
      openHub('map');
      return;
    }
    const visibleTabs = getVisibleTabsForHub(hubId, adminConfig);
    if (visibleTabs.length <= 1) {
      setOpenMobileGroup(null);
      openHub(hubId);
      return;
    }
    setOpenMobileGroup((prev) => (prev === hubId ? null : hubId));
  };

  const openGroupTabs = openMobileGroup
    ? getVisibleTabsForHub(openMobileGroup, adminConfig)
    : [];

  return (
    <>
      {/* Unified Left Menu (>= 768px): full (~176px), mini (~64px PC / ~84px touch), hidden (left-edge handle) */}
      {sidebarMode === 'hidden' ? (
        <div
          data-testid="nav-sidebar-hidden-rail"
          data-nav-bucket={bucket}
          className="hidden md:flex shrink-0 w-6 items-center justify-start border-r border-slate-800/70 bg-[#090D15]/80 relative z-20"
        >
          <button
            type="button"
            data-testid="nav-sidebar-restore-btn"
            onClick={() => setSidebarMode(bucket === 'tablet' ? 'mini' : 'full')}
            aria-label={t('nav.sidebarRestore')}
            title={t('nav.sidebarRestore')}
            className="relative w-6 min-h-[56px] flex items-center justify-center rounded-r border border-l-0 border-slate-700/80 bg-slate-900/95 text-slate-300 hover:text-amber-300 hover:border-amber-400/70 transition-colors cursor-pointer before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-[44px] before:h-[56px]"
          >
            <PanelLeftOpen className="w-4 h-4 shrink-0" />
          </button>
        </div>
      ) : (
        <aside
          data-testid="nav-desktop-sidebar"
          data-sidebar-mode={sidebarMode}
          data-nav-bucket={bucket}
          data-touch={isTouch ? 'true' : 'false'}
          className={`hidden md:flex shrink-0 border-r border-slate-800/90 bg-[#090D15]/95 flex-col min-h-0 ${sidebarWidthClass} ${
            isMini ? 'p-1.5 gap-1.5' : 'p-2.5 gap-2'
          }`}
        >
          {/* Mode switch button at top of menu */}
          <div className={`shrink-0 flex ${isMini ? 'justify-center' : 'justify-end'} pb-1 border-b border-slate-800/70`}>
            <button
              type="button"
              data-testid="nav-sidebar-mode-btn"
              onClick={cycleSidebarMode}
              aria-label={`${t('nav.sidebarModeSwitch')} (${modeLabel})`}
              title={`${t('nav.sidebarModeSwitch')} (${modeLabel})`}
              className={`inline-flex items-center justify-center gap-1.5 rounded border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-amber-300 hover:border-amber-400/60 transition-colors cursor-pointer ${
                isMini ? 'w-10 h-9' : 'h-8 px-2 text-xs'
              }`}
            >
              <PanelLeftClose className="w-4 h-4 shrink-0" />
              {!isMini && <span className="truncate">{modeLabel}</span>}
            </button>
          </div>

          {/* Scrollable navigation list */}
          <nav
            aria-label="Base navigation"
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col gap-1 pr-0.5"
          >
            {visibleEntries.map((entry, entryIdx) => {
              if (entry.kind === 'item') {
                const Icon = TAB_ICON[entry.id];
                const isActive = activeTab === entry.id;
                const label = t(entry.labelKey);
                const itemTestId =
                  entry.id === 'library'
                    ? 'nav-desktop-library'
                    : `nav-desktop-${entry.id}`;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    data-testid={itemTestId}
                    onClick={() => handleSelectTab(entry.id)}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={isMini && !showMiniLabels ? label : undefined}
                    title={isMini ? label : undefined}
                    className={`rounded border transition-colors cursor-pointer shrink-0 ${
                      isMini
                        ? showMiniLabels
                          ? 'min-h-[52px] px-1 py-1.5 flex flex-col items-center justify-center gap-0.5'
                          : 'h-10 w-full flex items-center justify-center'
                        : 'h-10 px-2.5 text-left text-sm flex items-center gap-2.5 whitespace-nowrap'
                    } ${
                      isActive
                        ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/10'
                        : 'font-normal bg-transparent border-transparent text-slate-300 hover:text-slate-100 hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!isMini && <span className="truncate">{label}</span>}
                    {showMiniLabels && (
                      <span className="text-[10px] leading-tight text-center truncate max-w-full">
                        {label}
                      </span>
                    )}
                  </button>
                );
              }

              // Group entry
              const groupId = entry.id;
              const isCollapsed =
                !isMini && Boolean(bucketPrefs.collapsedGroups[groupId]);
              const isGroupActive = activeHub === groupId;
              const groupBadge = getGroupBadgeInfo(groupId);
              const groupLabel = t(entry.labelKey);

              if (isMini) {
                return (
                  <div
                    key={groupId}
                    data-testid={`nav-group-${groupId}`}
                    className={`flex flex-col gap-1 ${
                      entryIdx > 0 ? 'pt-1.5 mt-0.5 border-t border-slate-800/80' : ''
                    }`}
                  >
                    {entry.children.map((child) => {
                      const Icon = TAB_ICON[child.id];
                      const isActive = activeTab === child.id;
                      const isDisabled =
                        child.id === 'warehouse' && warehouseLocked;
                      const childLabel = t(child.labelKey);
                      const badgeCount = getTabBadgeCount(child.id);
                      const badgeInfo =
                        badgeCount > 0
                          ? {
                              count: badgeCount,
                              tone:
                                child.id === 'garage'
                                  ? ('emerald' as const)
                                  : ('rose' as const),
                              prefix: child.id === 'garage' ? '+' : '',
                            }
                          : null;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          data-testid={`nav-item-${child.id}`}
                          disabled={isDisabled}
                          onClick={() => handleSelectTab(child.id)}
                          aria-current={isActive ? 'page' : undefined}
                          aria-label={!showMiniLabels ? childLabel : undefined}
                          title={
                            isDisabled
                              ? `${childLabel} — ${t('sidebar.warehouseBaseOnly')}`
                              : childLabel
                          }
                          className={`relative rounded border transition-colors shrink-0 ${
                            showMiniLabels
                              ? 'min-h-[52px] px-1 py-1.5 flex flex-col items-center justify-center gap-0.5'
                              : 'h-10 w-full flex items-center justify-center'
                          } ${
                            isDisabled
                              ? 'opacity-45 cursor-not-allowed text-slate-500 border-transparent'
                              : isActive
                                ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/10 cursor-pointer'
                                : 'font-normal bg-transparent border-transparent text-slate-300 hover:text-slate-100 hover:bg-slate-800/50 cursor-pointer'
                          }`}
                        >
                          <div className="relative">
                            <Icon className="w-4 h-4 shrink-0" />
                            {badgeInfo &&
                              renderBadgePill(
                                badgeInfo,
                                child.id === 'garage'
                                  ? 'nav-desktop-aircraft-badge'
                                  : 'nav-desktop-command-badge',
                                true
                              )}
                          </div>
                          {showMiniLabels && (
                            <span className="text-[10px] leading-tight text-center truncate max-w-full">
                              {childLabel}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              }

              // Full mode collapsible group
              return (
                <div
                  key={groupId}
                  data-testid={`nav-group-${groupId}`}
                  className="flex flex-col gap-0.5 pt-1 border-t border-slate-800/60"
                >
                  <button
                    type="button"
                    data-testid={`nav-group-toggle-${groupId}`}
                    onClick={() => toggleGroupCollapsed(groupId)}
                    aria-expanded={!isCollapsed}
                    className={`h-9 px-2 rounded border text-left text-xs tracking-wide uppercase transition-colors flex items-center justify-between gap-1.5 cursor-pointer ${
                      isCollapsed && isGroupActive
                        ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/10'
                        : 'font-semibold text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{groupLabel}</span>
                    </span>
                    {isCollapsed &&
                      groupBadge &&
                      renderBadgePill(
                        groupBadge,
                        `nav-desktop-${groupBadge.testId}`
                      )}
                  </button>

                  {!isCollapsed && (
                    <div
                      data-testid={`nav-group-children-${groupId}`}
                      className="flex flex-col gap-0.5 pl-2"
                    >
                      {entry.children.map((child) => {
                        const Icon = TAB_ICON[child.id];
                        const isActive = activeTab === child.id;
                        const isDisabled =
                          child.id === 'warehouse' && warehouseLocked;
                        const childLabel = t(child.labelKey);
                        const badgeCount = getTabBadgeCount(child.id);
                        const badgeInfo =
                          badgeCount > 0
                            ? {
                                count: badgeCount,
                                tone:
                                  child.id === 'garage'
                                    ? ('emerald' as const)
                                    : ('rose' as const),
                                prefix: child.id === 'garage' ? '+' : '',
                              }
                            : null;
                        return (
                          <button
                            key={child.id}
                            type="button"
                            data-testid={`nav-item-${child.id}`}
                            disabled={isDisabled}
                            onClick={() => handleSelectTab(child.id)}
                            aria-current={isActive ? 'page' : undefined}
                            title={
                              isDisabled
                                ? t('sidebar.warehouseBaseOnly')
                                : undefined
                            }
                            className={`h-9 px-2.5 rounded border text-left text-sm transition-colors flex items-center justify-between gap-2 whitespace-nowrap ${
                              isDisabled
                                ? 'opacity-45 cursor-not-allowed text-slate-500 border-transparent'
                                : isActive
                                  ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/10 cursor-pointer'
                                  : 'font-normal bg-transparent border-transparent text-slate-300 hover:text-slate-100 hover:bg-slate-800/50 cursor-pointer'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <Icon className="w-4 h-4 shrink-0" />
                              <span className="truncate">{childLabel}</span>
                            </span>
                            {badgeInfo &&
                              renderBadgePill(
                                badgeInfo,
                                child.id === 'garage'
                                  ? 'nav-desktop-aircraft-badge'
                                  : 'nav-desktop-command-badge'
                              )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Fixed Bottom Group: Quick Sortie Launch CTA (hidden on map) + brand logo */}
          <div
            data-testid="sidebar-bottom-group"
            className="shrink-0 pt-2 border-t border-slate-800/80 flex flex-col gap-1.5"
          >
            {!isOnMap && (
              <button
                type="button"
                data-testid="sidebar-deploy-btn"
                onClick={() => requestMapLaunch()}
                aria-label={isMini && !showMiniLabels ? t('nav.deploy') : undefined}
                title={isMini ? t('nav.deploy') : undefined}
                className={`w-full inline-flex items-center justify-center rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isMini
                    ? showMiniLabels
                      ? 'min-h-[44px] flex-col gap-0.5 px-1 py-1 text-[10px]'
                      : 'h-10 px-1'
                    : 'h-10 px-3 gap-2 text-xs tracking-wide'
                }`}
              >
                <Rocket className="w-4 h-4 shrink-0" />
                {(!isMini || showMiniLabels) && (
                  <span className="truncate">{t('nav.deploy')}</span>
                )}
              </button>
            )}

            <button
              type="button"
              data-testid="tophud-brand-logo"
              onClick={() =>
                handleBrandLogoTap({
                  isBattleActive: isBattleActive({ screen, battle }),
                  onConfirmLeaveBattle: () => {},
                  setScreen,
                })
              }
              title={isMini ? t('app.title') : undefined}
              className={`pt-0.5 text-center font-display font-semibold tracking-widest text-slate-400 hover:text-amber-300 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded ${
                isMini ? 'text-[9px] truncate' : 'text-[11px]'
              }`}
            >
              {isMini ? 'SF' : t('app.title')}
            </button>
          </div>
        </aside>
      )}

      {/* Mobile Fixed Bottom Tab Bar (< 768px): 4 hubs + popup group panel */}
      <div ref={mobileBarRef} className="md:hidden">
        {openMobileGroup && openGroupTabs.length > 1 && (
          <div
            role="menu"
            data-testid="nav-mobile-group-panel"
            aria-label={t(HUB_LABEL_KEY[openMobileGroup])}
            className="fixed bottom-[calc(60px+env(safe-area-inset-bottom))] inset-x-2 z-40 rounded-lg border border-slate-700/95 bg-slate-900/98 shadow-2xl p-1.5 flex flex-col gap-1"
          >
            {openGroupTabs.map((tabId) => {
              const Icon = TAB_ICON[tabId];
              const isCurrent = activeTab === tabId;
              const isDisabled = tabId === 'warehouse' && warehouseLocked;
              const badgeCount = getTabBadgeCount(tabId);
              const badgeInfo =
                badgeCount > 0
                  ? {
                      count: badgeCount,
                      tone:
                        tabId === 'garage'
                          ? ('emerald' as const)
                          : ('rose' as const),
                      prefix: tabId === 'garage' ? '+' : '',
                    }
                  : null;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="menuitem"
                  data-testid={`nav-mobile-panel-item-${tabId}`}
                  disabled={isDisabled}
                  onClick={() => handleSelectTab(tabId)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`min-h-[44px] px-3 rounded-md border flex items-center justify-between gap-2 text-sm transition-colors ${
                    isDisabled
                      ? 'opacity-45 cursor-not-allowed text-slate-500 border-transparent'
                      : isCurrent
                        ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/15 cursor-pointer'
                        : 'font-medium text-slate-200 border-transparent hover:bg-slate-800/80 active:bg-slate-800 cursor-pointer'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t(TAB_LABEL_KEY[tabId])}</span>
                  </span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    {isCurrent && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-400"
                        aria-hidden="true"
                      />
                    )}
                    {badgeInfo &&
                      renderBadgePill(
                        badgeInfo,
                        `nav-mobile-panel-badge-${tabId}`
                      )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <nav
          data-testid="nav-mobile-bar"
          aria-label="Mobile navigation"
          className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-800/95 bg-slate-900/95 pb-safe"
        >
          <div
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, visibleHubs.length)}, minmax(0, 1fr))`,
            }}
            className="grid"
          >
            {visibleHubs.map((hubId) => {
              const Icon = HUB_ICON[hubId];
              const isActive = activeHub === hubId;
              const isGroupOpen = openMobileGroup === hubId;
              const isGroupMulti =
                hubId !== 'map' &&
                getVisibleTabsForHub(hubId, adminConfig).length > 1;
              return (
                <button
                  key={hubId}
                  type="button"
                  data-testid={`nav-mobile-${hubId}`}
                  onClick={() => handleMobileHubClick(hubId)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-expanded={isGroupMulti ? isGroupOpen : undefined}
                  aria-haspopup={isGroupMulti ? 'menu' : undefined}
                  className={`relative min-w-0 min-h-[56px] py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    isActive || isGroupOpen
                      ? 'text-amber-300 bg-amber-500/10'
                      : 'text-slate-400 hover:text-slate-200 active:bg-slate-800/70'
                  }`}
                >
                  {isActive && (
                    <span className="absolute top-0 inset-x-2 h-0.5 bg-amber-400 rounded-b" />
                  )}
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {isGroupOpen && (
                      <ChevronUp className="w-3 h-3 absolute -top-2.5 left-1/2 -translate-x-1/2 text-amber-300" />
                    )}
                    {hubId === 'aircraft' && unspentPoints > 0 && (
                      <span
                        data-testid="nav-mobile-aircraft-badge"
                        className="absolute -top-1.5 -right-2 px-1 min-w-[16px] h-4 rounded-full bg-emerald-500 text-slate-950 font-mono-nums text-[10px] font-bold flex items-center justify-center"
                      >
                        +{unspentPoints}
                      </span>
                    )}
                    {hubId === 'command' && openInboxCount > 0 && (
                      <span
                        data-testid="nav-mobile-command-badge"
                        className="absolute -top-1.5 -right-2 px-1 min-w-[16px] h-4 rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold flex items-center justify-center"
                      >
                        {openInboxCount}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[12px] tracking-tight leading-tight truncate whitespace-nowrap max-w-full ${
                      isActive ? 'font-bold' : 'font-medium'
                    }`}
                  >
                    {t(HUB_LABEL_KEY[hubId])}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </>
  );
}
