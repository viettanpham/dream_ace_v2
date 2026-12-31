import {
  BookOpen,
  Landmark,
  Map,
  Package,
  Rocket,
  Wrench,
} from 'lucide-react';
import { useMemo } from 'react';
import { sanitizeNationConfig } from '../engine/nationConfig';
import { useI18n } from '../i18n';
import { isBattleActive, useGameStore } from '../store/useGameStore';
import {
  getHubForTab,
  getVisibleHubs,
  isCommandTabVisible,
  isFleetsTabVisible,
  type HubId,
} from '../utils/hubNav';
import { handleBrandLogoTap } from './TopHud';

export { isCommandTabVisible, isFleetsTabVisible };

const HUB_META: Record<
  HubId,
  {
    labelKey: 'hub.map' | 'hub.aircraft' | 'hub.logistics' | 'hub.command';
    icon: typeof Map;
  }
> = {
  map: { labelKey: 'hub.map', icon: Map },
  aircraft: { labelKey: 'hub.aircraft', icon: Wrench },
  logistics: { labelKey: 'hub.logistics', icon: Package },
  command: { labelKey: 'hub.command', icon: Landmark },
};

export function SidebarNav() {
  const { t } = useI18n();
  const activeTab = useGameStore((s) => s.activeTab);
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setScreen = useGameStore((s) => s.setScreen);
  const openHub = useGameStore((s) => s.openHub);
  const requestMapLaunch = useGameStore((s) => s.requestMapLaunch);

  const showCommand = isCommandTabVisible(adminConfig);
  const visibleHubs = getVisibleHubs(adminConfig);
  const activeHub = getHubForTab(activeTab);
  const isLibraryActive = activeTab === 'library';
  const isOnMap = activeTab === 'map';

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

  const handleHubClick = (hubId: HubId) => {
    openHub(hubId);
  };

  const renderBadge = (hubId: HubId, testIdPrefix: string) => {
    if (hubId === 'aircraft' && unspentPoints > 0) {
      return (
        <span
          data-testid={`${testIdPrefix}-aircraft-badge`}
          className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-emerald-500 text-slate-950 font-mono-nums text-[10px] font-bold inline-flex items-center justify-center shrink-0"
        >
          +{unspentPoints}
        </span>
      );
    }
    if (hubId === 'command' && openInboxCount > 0) {
      return (
        <span
          data-testid={`${testIdPrefix}-command-badge`}
          className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold inline-flex items-center justify-center shrink-0"
        >
          {openInboxCount}
        </span>
      );
    }
    return null;
  };

  return (
    <>
      {/* Tablet Portrait Left Rail (768px - 1023px) */}
      <aside
        data-testid="nav-tablet-rail"
        className="hidden md:flex lg:hidden shrink-0 border-r border-slate-800/90 bg-[#090D15]/95 w-[84px] flex-col justify-between gap-2 p-2"
      >
        <nav className="flex flex-col gap-1.5" aria-label="Base navigation">
          {visibleHubs.map((hubId) => {
            const meta = HUB_META[hubId];
            const Icon = meta.icon;
            const isActive = activeHub === hubId;
            return (
              <button
                key={hubId}
                type="button"
                data-testid={`nav-rail-${hubId}`}
                onClick={() => handleHubClick(hubId)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[58px] px-1 py-2 rounded border transition-colors flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  isActive
                    ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/10'
                    : 'font-normal bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5 shrink-0" />
                  {hubId === 'aircraft' && unspentPoints > 0 && (
                    <span
                      data-testid="nav-rail-aircraft-badge"
                      className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-emerald-500 text-slate-950 font-mono-nums text-[10px] font-bold flex items-center justify-center"
                    >
                      +{unspentPoints}
                    </span>
                  )}
                  {hubId === 'command' && openInboxCount > 0 && (
                    <span
                      data-testid="nav-rail-command-badge"
                      className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold flex items-center justify-center"
                    >
                      {openInboxCount}
                    </span>
                  )}
                </div>
                <span className="text-[11px] leading-tight text-center whitespace-nowrap max-w-full truncate">
                  {t(meta.labelKey)}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 pt-2 border-t border-slate-800/80 flex flex-col gap-1.5">
          <button
            type="button"
            data-testid="nav-rail-library"
            onClick={() => setActiveTab('library')}
            aria-current={isLibraryActive ? 'page' : undefined}
            className={`min-h-[54px] px-1 py-1.5 rounded border transition-colors flex flex-col items-center justify-center gap-1 cursor-pointer ${
              isLibraryActive
                ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/10'
                : 'font-normal bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <BookOpen className="w-5 h-5 shrink-0" />
            <span className="text-[11px] leading-tight text-center whitespace-nowrap max-w-full truncate">
              {t('sidebar.library')}
            </span>
          </button>

          {!isOnMap && (
            <button
              type="button"
              data-testid="sidebar-rail-deploy-btn"
              onClick={() => requestMapLaunch()}
              aria-label={t('nav.deploy')}
              title={t('nav.deploy')}
              className="min-h-[44px] w-full px-1 py-1.5 inline-flex flex-col items-center justify-center gap-0.5 rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-[11px] transition-colors cursor-pointer"
            >
              <Rocket className="w-4 h-4 shrink-0" />
              <span className="leading-tight truncate max-w-full">
                {t('nav.deploy')}
              </span>
            </button>
          )}
        </div>
      </aside>

      {/* Desktop / Tablet Landscape Left Sidebar (>= 1024px) */}
      <aside
        data-testid="nav-desktop-sidebar"
        className="hidden lg:flex shrink-0 border-r border-slate-800/90 bg-[#090D15]/95 w-44 flex-col justify-between gap-2 p-3"
      >
        <nav className="flex flex-col gap-1.5" aria-label="Base navigation">
          {visibleHubs.map((hubId) => {
            const meta = HUB_META[hubId];
            const Icon = meta.icon;
            const isActive = activeHub === hubId;
            return (
              <button
                key={hubId}
                type="button"
                data-testid={`nav-desktop-${hubId}`}
                onClick={() => handleHubClick(hubId)}
                aria-current={isActive ? 'page' : undefined}
                className={`h-11 px-3 rounded border text-left text-sm transition-colors flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/10'
                    : 'font-normal bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t(meta.labelKey)}</span>
                </span>
                {renderBadge(hubId, 'nav-desktop')}
              </button>
            );
          })}
        </nav>

        {/* Bottom Group: Library above Quick Sortie Launch CTA (hidden on map) */}
        <div
          data-testid="sidebar-bottom-group"
          className="shrink-0 pt-2.5 border-t border-slate-800/80 flex flex-col gap-2"
        >
          <button
            type="button"
            data-testid="nav-desktop-library"
            onClick={() => setActiveTab('library')}
            aria-current={isLibraryActive ? 'page' : undefined}
            className={`h-11 px-3 rounded border text-left text-sm transition-colors flex items-center gap-2.5 whitespace-nowrap cursor-pointer ${
              isLibraryActive
                ? 'font-bold text-amber-300 border-amber-400/75 bg-amber-500/10'
                : 'font-normal bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('sidebar.library')}</span>
          </button>

          {!isOnMap && (
            <button
              type="button"
              data-testid="sidebar-deploy-btn"
              onClick={() => requestMapLaunch()}
              className="h-11 w-full px-3.5 inline-flex items-center justify-center gap-2 rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-xs tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              <Rocket className="w-4 h-4 shrink-0" />
              <span>{t('nav.deploy')}</span>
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
            className="pt-1 text-center font-display text-[11px] font-semibold tracking-widest text-slate-400 hover:text-amber-300 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
          >
            {t('app.title')}
          </button>
        </div>
      </aside>

      {/* Mobile Fixed Bottom Tab Bar (< 768px): 4 hubs max, no "Thêm" */}
      <nav
        data-testid="nav-mobile-bar"
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-800/95 bg-slate-900/95 pb-safe"
      >
        <div
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, visibleHubs.length)}, minmax(0, 1fr))`,
          }}
          className="grid"
        >
          {visibleHubs.map((hubId) => {
            const meta = HUB_META[hubId];
            const Icon = meta.icon;
            const isActive = activeHub === hubId;
            return (
              <button
                key={hubId}
                type="button"
                data-testid={`nav-mobile-${hubId}`}
                onClick={() => handleHubClick(hubId)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-w-0 min-h-[56px] py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-amber-300 bg-amber-500/10'
                    : 'text-slate-400 hover:text-slate-200 active:bg-slate-800/70'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 inset-x-2 h-0.5 bg-amber-400 rounded-b" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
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
                  {t(meta.labelKey)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
