import {
  Archive,
  BookOpen,
  Landmark,
  Map,
  Rocket,
  ShoppingBag,
  Sparkles,
  Swords,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { useMemo } from 'react';
import { sanitizeBaseLifeConfig } from '../engine/baseLifeConfig';
import {
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../engine/fleets';
import { sanitizeNationConfig } from '../engine/nationConfig';
import { useI18n } from '../i18n';
import { isBattleActive, useGameStore } from '../store/useGameStore';
import type { AdminConfig, BaseTab } from '../types/game';
import { handleBrandLogoTap } from './TopHud';
import { getInboxBadgeState, useQuickInboxStore } from './QuickInboxDialog';

const SIDEBAR_ITEMS: Array<{
  id: BaseTab;
  labelKey:
    | 'sidebar.gear'
    | 'sidebar.warehouse'
    | 'sidebar.garage'
    | 'sidebar.skill'
    | 'sidebar.shop'
    | 'sidebar.map'
    | 'sidebar.command'
    | 'sidebar.fleets'
    | 'sidebar.library';
  mobileLabelKey?: 'sidebar.warehouseShort' | 'sidebar.commandShort';
  icon: typeof Wrench;
}> = [
  { id: 'gear', labelKey: 'sidebar.gear', icon: Wrench },
  {
    id: 'warehouse',
    labelKey: 'sidebar.warehouse',
    mobileLabelKey: 'sidebar.warehouseShort',
    icon: Archive,
  },
  { id: 'garage', labelKey: 'sidebar.garage', icon: Warehouse },
  { id: 'skill', labelKey: 'sidebar.skill', icon: Sparkles },
  { id: 'shop', labelKey: 'sidebar.shop', icon: ShoppingBag },
  { id: 'map', labelKey: 'sidebar.map', icon: Map },
  {
    id: 'command',
    labelKey: 'sidebar.command',
    mobileLabelKey: 'sidebar.commandShort',
    icon: Landmark,
  },
  { id: 'fleets', labelKey: 'sidebar.fleets', icon: Swords },
  { id: 'library', labelKey: 'sidebar.library', icon: BookOpen },
];

const SIDEBAR_ITEM_COLORS: Record<
  BaseTab,
  {
    text: string;
    border: string;
    bg: string;
    hoverBg: string;
    topBar: string;
  }
> = {
  gear: {
    text: 'text-sky-400',
    border: 'border-sky-400/75',
    bg: 'bg-sky-500/10',
    hoverBg: 'hover:bg-sky-500/10',
    topBar: 'bg-sky-400',
  },
  warehouse: {
    text: 'text-orange-400',
    border: 'border-orange-400/75',
    bg: 'bg-orange-500/10',
    hoverBg: 'hover:bg-orange-500/10',
    topBar: 'bg-orange-400',
  },
  garage: {
    text: 'text-amber-400',
    border: 'border-amber-400/75',
    bg: 'bg-amber-500/10',
    hoverBg: 'hover:bg-amber-500/10',
    topBar: 'bg-amber-400',
  },
  skill: {
    text: 'text-fuchsia-400',
    border: 'border-fuchsia-400/75',
    bg: 'bg-fuchsia-500/10',
    hoverBg: 'hover:bg-fuchsia-500/10',
    topBar: 'bg-fuchsia-400',
  },
  shop: {
    text: 'text-emerald-400',
    border: 'border-emerald-400/75',
    bg: 'bg-emerald-500/10',
    hoverBg: 'hover:bg-emerald-500/10',
    topBar: 'bg-emerald-400',
  },
  map: {
    text: 'text-blue-400',
    border: 'border-blue-400/75',
    bg: 'bg-blue-500/10',
    hoverBg: 'hover:bg-blue-500/10',
    topBar: 'bg-blue-400',
  },
  command: {
    text: 'text-indigo-400',
    border: 'border-indigo-400/75',
    bg: 'bg-indigo-500/10',
    hoverBg: 'hover:bg-indigo-500/10',
    topBar: 'bg-indigo-400',
  },
  fleets: {
    text: 'text-teal-400',
    border: 'border-teal-400/75',
    bg: 'bg-teal-500/10',
    hoverBg: 'hover:bg-teal-500/10',
    topBar: 'bg-teal-400',
  },
  library: {
    text: 'text-rose-400',
    border: 'border-rose-400/75',
    bg: 'bg-rose-500/10',
    hoverBg: 'hover:bg-rose-500/10',
    topBar: 'bg-rose-400',
  },
};

const MOBILE_GRID_COLS: Record<number, string> = {
  6: 'grid grid-cols-6',
  7: 'grid grid-cols-7',
  8: 'grid grid-cols-8',
};

export function isCommandTabVisible(
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  if (lifeCfg.switches.economy) return true;
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  return Object.values(nationCfg.switches).some(Boolean);
}

export function isFleetsTabVisible(
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  return (
    fleetsCfg.switchOn &&
    sanitizeCommanderFleetsConfig(fleetsCfg.commander).switchOn
  );
}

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
  const startBattle = useGameStore((s) => s.startBattle);
  const showCommand = isCommandTabVisible(adminConfig);
  const showFleets = isFleetsTabVisible(adminConfig);
  const visibleItems = SIDEBAR_ITEMS.filter((item) => {
    if (item.id === 'command') return showCommand;
    if (item.id === 'fleets') return showFleets;
    return true;
  });
  const desktopMainItems = visibleItems.filter((item) => item.id !== 'library');
  const libraryItem =
    visibleItems.find((item) => item.id === 'library') ?? null;
  const mobileItems = visibleItems.filter((item) => item.id !== 'library');
  const mobileGridClass =
    MOBILE_GRID_COLS[mobileItems.length] ?? 'grid grid-cols-7';

  const openQuickInbox = useQuickInboxStore((s) => s.open);
  const openInboxCount = useMemo(() => {
    if (!showCommand) return 0;
    const nationCfg = sanitizeNationConfig(adminConfig?.nation);
    if (!nationCfg.switches.subsidyInbox && !nationCfg.switches.council) {
      return 0;
    }
    return getInboxBadgeState(pilot).waitingCount;
  }, [showCommand, adminConfig?.nation, pilot]);

  const activeGear = pilot.gears[pilot.activeGearId];
  const unspentPoints = activeGear.unspentPoints;
  const warehouseLocked =
    isBattleActive({ screen, battle }) || autoRepeatActive;

  const renderDesktopItem = (item: (typeof SIDEBAR_ITEMS)[number]) => {
    const Icon = item.icon;
    const colors = SIDEBAR_ITEM_COLORS[item.id];
    const isActive = activeTab === item.id;
    const isDisabled = item.id === 'warehouse' && warehouseLocked;
    if (item.id === 'command' && openInboxCount > 0) {
      return (
        <div
          key={item.id}
          className={`h-11 rounded border flex items-center justify-between transition-colors ${
            isActive
              ? `${colors.text} ${colors.border} ${colors.bg}`
              : `bg-transparent border-transparent ${colors.text} ${colors.hoverBg}`
          }`}
        >
          <button
            type="button"
            data-testid={`nav-desktop-${item.id}`}
            onClick={() => setActiveTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`h-full flex-1 min-w-0 pl-3 pr-1 text-left text-sm flex items-center gap-2.5 whitespace-nowrap cursor-pointer ${
              isActive ? 'font-bold' : 'font-normal'
            }`}
          >
            <Icon className={`w-4 h-4 shrink-0 ${colors.text}`} />
            <span className="truncate">{t(item.labelKey)}</span>
          </button>
          <button
            type="button"
            data-testid="nav-desktop-command-badge"
            aria-label={t('quickInbox.badgeAria', { count: openInboxCount })}
            title={t('quickInbox.badgeAria', { count: openInboxCount })}
            onClick={(e) => {
              e.stopPropagation();
              openQuickInbox();
            }}
            className="mr-2.5 px-1.5 min-w-[20px] h-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-mono-nums text-[10px] font-bold inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            {openInboxCount}
          </button>
        </div>
      );
    }
    return (
      <button
        key={item.id}
        type="button"
        data-testid={`nav-desktop-${item.id}`}
        disabled={isDisabled}
        title={isDisabled ? t('sidebar.warehouseBaseOnly') : undefined}
        onClick={() => setActiveTab(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`h-11 px-3 rounded border text-left text-sm transition-colors flex items-center justify-between gap-2 whitespace-nowrap ${
          isDisabled
            ? 'opacity-45 cursor-not-allowed bg-transparent border-transparent text-slate-500 font-normal'
            : isActive
            ? `cursor-pointer font-bold ${colors.text} ${colors.border} ${colors.bg}`
            : `cursor-pointer font-normal bg-transparent border-transparent ${colors.text} ${colors.hoverBg}`
        }`}
      >
        <span className="inline-flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isDisabled ? 'text-slate-600' : colors.text
            }`}
          />
          <span className="truncate">{t(item.labelKey)}</span>
        </span>

        {item.id === 'garage' && unspentPoints > 0 && (
          <span className="font-mono-nums text-[11px] font-bold text-emerald-400">
            +{unspentPoints}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      {/* Desktop / Tablet Left Sidebar (>= 768px) */}
      <aside className="hidden md:flex shrink-0 border-r border-slate-800/90 bg-[#090D15]/95 w-44 flex-col justify-between gap-2 p-3">
        <nav className="flex flex-col gap-1.5" aria-label="Base navigation">
          {desktopMainItems.map(renderDesktopItem)}
        </nav>

        {/* Bottom Group: Library above Quick Sortie Launch CTA */}
        <div
          data-testid="sidebar-bottom-group"
          className="shrink-0 pt-2.5 border-t border-slate-800/80 flex flex-col gap-2"
        >
          {libraryItem && renderDesktopItem(libraryItem)}
          <button data-tone="attack"
            type="button"
            onClick={() => startBattle()}
            className="h-11 w-full px-3.5 inline-flex items-center justify-center gap-2 rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-xs tracking-wide transition-colors cursor-pointer whitespace-nowrap"
          >
            <Rocket className="w-4 h-4 shrink-0" />
            <span>{t('nav.deploy')}</span>
          </button>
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

      {/* Mobile Fixed Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-800/95 bg-slate-900/95 pb-safe"
      >
        <div className={mobileGridClass}>
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const colors = SIDEBAR_ITEM_COLORS[item.id];
            const isActive = activeTab === item.id;
            const isDisabled = item.id === 'warehouse' && warehouseLocked;
            const labelText = t(item.mobileLabelKey ?? item.labelKey);
            if (item.id === 'command' && openInboxCount > 0) {
              return (
                <div
                  key={item.id}
                  className={`relative min-w-0 min-h-[54px] flex flex-col items-center justify-center ${
                    isActive
                      ? `${colors.text} ${colors.bg}`
                      : `${colors.text}`
                  }`}
                >
                  {isActive && (
                    <span
                      className={`absolute top-0 inset-x-1 h-0.5 ${colors.topBar} rounded-b`}
                    />
                  )}
                  <button
                    type="button"
                    data-testid={`nav-mobile-${item.id}`}
                    onClick={() => setActiveTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full h-full py-1.5 px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer active:bg-slate-800/70`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span
                      className={`text-[10px] leading-tight whitespace-nowrap ${
                        isActive ? 'font-bold' : 'font-normal'
                      }`}
                    >
                      {labelText}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="nav-mobile-command-badge"
                    aria-label={t('quickInbox.badgeAria', {
                      count: openInboxCount,
                    })}
                    onClick={(e) => {
                      e.stopPropagation();
                      openQuickInbox();
                    }}
                    className="absolute top-0.5 right-0.5 px-1 min-w-[18px] h-[18px] rounded-full bg-rose-600 hover:bg-rose-500 text-white font-mono-nums text-[10px] font-bold flex items-center justify-center cursor-pointer z-10"
                  >
                    {openInboxCount}
                  </button>
                </div>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-mobile-${item.id}`}
                disabled={isDisabled}
                title={isDisabled ? t('sidebar.warehouseBaseOnly') : undefined}
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-w-0 min-h-[54px] py-1.5 px-0.5 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isDisabled
                    ? 'opacity-45 cursor-not-allowed text-slate-500 font-normal'
                    : isActive
                    ? `cursor-pointer ${colors.text} ${colors.bg}`
                    : `cursor-pointer ${colors.text} active:bg-slate-800/70`
                }`}
              >
                {isActive && !isDisabled && (
                  <span
                    className={`absolute top-0 inset-x-1 h-0.5 ${colors.topBar} rounded-b`}
                  />
                )}
                <div className="relative">
                  <Icon className="w-4 h-4" />
                  {item.id === 'garage' && unspentPoints > 0 && (
                    <span className="absolute -top-1.5 -right-2 px-1 min-w-[14px] h-3.5 rounded-full bg-emerald-500 text-slate-950 font-mono-nums text-[9px] font-bold flex items-center justify-center">
                      {unspentPoints}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] leading-tight whitespace-nowrap ${
                    isActive && !isDisabled ? 'font-bold' : 'font-normal'
                  }`}
                >
                  {labelText}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
