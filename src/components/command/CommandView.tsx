import {
  Anchor,
  ArrowLeftRight,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Coins,
  Eye,
  Landmark,
  LayoutDashboard,
  Mail,
  Newspaper,
  Radar,
  ScrollText,
  UserRound,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { sanitizeFleetsConfig } from '../../engine/fleets';
import { sanitizeGearMarketConfig } from '../../engine/gearMarket';
import {
  isIntelMerchantPresent,
  sanitizePilotIntelMerchant,
} from '../../engine/intelMerchant';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { CommandBasesTab } from './CommandBasesTab';
import { CommandEventsTab } from './CommandEventsTab';
import { CommandFleetTab } from './CommandFleetTab';
import { CommandFundTab } from './CommandFundTab';
import { CommandGearMarketTab } from './CommandGearMarketTab';
import { CommandInboxTab } from './CommandInboxTab';
import { CommandIntelTab } from './CommandIntelTab';
import { CommandLogTab } from './CommandLogTab';
import { CommandOverviewTab } from './CommandOverviewTab';
import { CommandPolicyTab } from './CommandPolicyTab';
import { CommandResidentsTab } from './CommandResidentsTab';
import { CommandStaffTab } from './CommandStaffTab';

export type CommandTabId =
  | 'overview'
  | 'events'
  | 'fund'
  | 'gear_market'
  | 'inbox'
  | 'policy'
  | 'bases'
  | 'residents'
  | 'fleet'
  | 'staff'
  | 'intel'
  | 'log';

export type CommandGroupId =
  | 'overview'
  | 'inbox'
  | 'nation'
  | 'bases'
  | 'military';

export interface CommandTabConfig {
  id: CommandTabId;
  labelKey: TranslationKey;
  hasContent: boolean;
  isEnabled?: (ctx: {
    adminConfig: AdminConfig;
    pilot: PilotAccount;
  }) => boolean;
}

export interface CommandGroupConfig {
  id: CommandGroupId;
  labelKey: TranslationKey;
  sections: readonly CommandTabId[];
}

export const COMMAND_TABS: readonly CommandTabConfig[] = [
  { id: 'overview', labelKey: 'command.tab.overview', hasContent: true },
  { id: 'events', labelKey: 'command.tab.events', hasContent: true },
  {
    id: 'fund',
    labelKey: 'command.tab.fund',
    hasContent: true,
    isEnabled: ({ adminConfig }) =>
      sanitizeBaseLifeConfig(adminConfig?.baseLife).switches.economy,
  },
  {
    id: 'gear_market',
    labelKey: 'command.tab.gear_market',
    hasContent: true,
    isEnabled: ({ adminConfig }) =>
      sanitizeGearMarketConfig(adminConfig?.gearMarket).enabled,
  },
  {
    id: 'inbox',
    labelKey: 'command.tab.inbox',
    hasContent: true,
    isEnabled: ({ adminConfig }) => {
      const nation = sanitizeNationConfig(adminConfig?.nation);
      return nation.switches.subsidyInbox || nation.switches.council;
    },
  },
  {
    id: 'policy',
    labelKey: 'command.tab.policy',
    hasContent: true,
    isEnabled: ({ adminConfig }) => {
      const nation = sanitizeNationConfig(adminConfig?.nation);
      return nation.switches.policies || nation.switches.council;
    },
  },
  { id: 'bases', labelKey: 'command.tab.bases', hasContent: true },
  { id: 'residents', labelKey: 'command.tab.residents', hasContent: true },
  {
    id: 'fleet',
    labelKey: 'command.tab.fleet',
    hasContent: true,
    isEnabled: ({ adminConfig }) =>
      sanitizeFleetsConfig(adminConfig?.fleets).switchOn,
  },
  {
    id: 'staff',
    labelKey: 'command.tab.staff',
    hasContent: true,
    isEnabled: ({ adminConfig }) =>
      sanitizeNationConfig(adminConfig?.nation).switches.managers,
  },
  {
    id: 'intel',
    labelKey: 'command.tab.intel',
    hasContent: true,
    isEnabled: ({ adminConfig }) => {
      const nation = sanitizeNationConfig(adminConfig?.nation);
      return (
        nation.switches.enemyLeaders ||
        nation.switches.enemyManagers ||
        nation.switches.intelMerchant
      );
    },
  },
  { id: 'log', labelKey: 'command.tab.log', hasContent: true },
];

export const COMMAND_GROUPS: readonly CommandGroupConfig[] = [
  {
    id: 'overview',
    labelKey: 'command.group.overview',
    sections: ['overview', 'events', 'log'],
  },
  {
    id: 'inbox',
    labelKey: 'command.group.inbox',
    sections: ['inbox'],
  },
  {
    id: 'nation',
    labelKey: 'command.group.nation',
    sections: ['fund', 'gear_market', 'policy'],
  },
  {
    id: 'bases',
    labelKey: 'command.group.bases',
    sections: ['bases', 'residents', 'staff'],
  },
  {
    id: 'military',
    labelKey: 'command.group.military',
    sections: ['fleet', 'intel'],
  },
];

const GROUP_ICON: Record<CommandGroupId, { Icon: LucideIcon; cls: string }> = {
  overview: { Icon: LayoutDashboard, cls: 'text-sky-300' },
  inbox: { Icon: Mail, cls: 'text-rose-300' },
  nation: { Icon: Landmark, cls: 'text-yellow-300' },
  bases: { Icon: Warehouse, cls: 'text-emerald-300' },
  military: { Icon: Radar, cls: 'text-violet-300' },
};

const SECTION_LOOK: Record<CommandTabId, { Icon: LucideIcon; cls: string }> = {
  overview: { Icon: LayoutDashboard, cls: 'text-sky-300 bg-sky-500/15' },
  events: { Icon: CalendarDays, cls: 'text-pink-300 bg-pink-500/15' },
  log: { Icon: Newspaper, cls: 'text-rose-300 bg-rose-500/15' },
  fund: { Icon: Coins, cls: 'text-yellow-300 bg-yellow-500/15' },
  gear_market: { Icon: ArrowLeftRight, cls: 'text-orange-300 bg-orange-500/15' },
  policy: { Icon: ScrollText, cls: 'text-indigo-300 bg-indigo-500/15' },
  inbox: { Icon: Mail, cls: 'text-rose-300 bg-rose-500/15' },
  bases: { Icon: Warehouse, cls: 'text-emerald-300 bg-emerald-500/15' },
  residents: { Icon: Users, cls: 'text-teal-300 bg-teal-500/15' },
  staff: { Icon: UserRound, cls: 'text-violet-300 bg-violet-500/15' },
  fleet: { Icon: Anchor, cls: 'text-cyan-300 bg-cyan-500/15' },
  intel: { Icon: Eye, cls: 'text-violet-300 bg-violet-500/15' },
};

const TAB_CONFIG_MAP = new Map<CommandTabId, CommandTabConfig>(
  COMMAND_TABS.map((tab) => [tab.id, tab])
);

const SECTION_TO_GROUP_MAP = new Map<CommandTabId, CommandGroupId>();
for (const group of COMMAND_GROUPS) {
  for (const sectionId of group.sections) {
    SECTION_TO_GROUP_MAP.set(sectionId, group.id);
  }
}

function resolveGroupForSection(tab: string | undefined): CommandGroupId | null {
  if (!tab) return null;
  const directGroup = COMMAND_GROUPS.find((g) => g.id === tab);
  if (directGroup) return directGroup.id;
  return SECTION_TO_GROUP_MAP.get(tab as CommandTabId) ?? null;
}

export function CommandView() {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const commandTabRequest = useGameStore((s) => s.commandTabRequest);
  const clearCommandTabRequest = useGameStore((s) => s.clearCommandTabRequest);
  const pendingScrollSectionRef = useRef<CommandTabId | null>(null);

  const visibleSectionSet = useMemo(() => {
    const set = new Set<CommandTabId>();
    for (const tab of COMMAND_TABS) {
      if (
        tab.hasContent &&
        (!tab.isEnabled || tab.isEnabled({ adminConfig, pilot }))
      ) {
        set.add(tab.id);
      }
    }
    return set;
  }, [adminConfig, pilot]);

  const visibleGroups = useMemo(
    () =>
      COMMAND_GROUPS.map((group) => ({
        ...group,
        visibleSections: group.sections
          .filter((sectionId) => visibleSectionSet.has(sectionId))
          .map((sectionId) => TAB_CONFIG_MAP.get(sectionId)!),
      })).filter((group) => group.visibleSections.length > 0),
    [visibleSectionSet]
  );

  const [activeGroupId, setActiveGroupId] = useState<CommandGroupId>(() => {
    const req = useGameStore.getState().commandTabRequest?.tab;
    return resolveGroupForSection(req) ?? 'overview';
  });

  const [openSections, setOpenSections] = useState<
    Partial<Record<CommandTabId, boolean>>
  >(() => {
    const req = useGameStore.getState().commandTabRequest?.tab;
    if (req && SECTION_TO_GROUP_MAP.has(req as CommandTabId)) {
      return { [req as CommandTabId]: true };
    }
    return { overview: true };
  });

  const openAndFocusSection = useCallback((sectionId: CommandTabId) => {
    const groupId = SECTION_TO_GROUP_MAP.get(sectionId);
    if (!groupId) return;
    setActiveGroupId(groupId);
    setOpenSections((prev) => ({
      ...prev,
      [sectionId]: true,
    }));
    pendingScrollSectionRef.current = sectionId;
  }, []);

  useEffect(() => {
    if (!commandTabRequest) return;
    const target = commandTabRequest.tab;
    if (SECTION_TO_GROUP_MAP.has(target as CommandTabId)) {
      openAndFocusSection(target as CommandTabId);
    } else {
      const groupId = resolveGroupForSection(target);
      if (groupId) setActiveGroupId(groupId);
    }
    clearCommandTabRequest();
  }, [commandTabRequest, clearCommandTabRequest, openAndFocusSection]);

  const openInboxCount = useMemo(() => {
    const nation = sanitizeNationConfig(adminConfig?.nation);
    if (!nation.switches.subsidyInbox && !nation.switches.council) return 0;
    const items = pilot.nationInbox?.items ?? [];
    let count = 0;
    for (const item of items) {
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

  const currentGroup =
    visibleGroups.find((g) => g.id === activeGroupId) ??
    visibleGroups[0] ??
    null;

  useEffect(() => {
    const targetId = pendingScrollSectionRef.current;
    if (!targetId) return;
    pendingScrollSectionRef.current = null;
    const el = document.querySelector(
      `[data-testid="command-section-${targetId}"]`
    );
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [currentGroup?.id, openSections]);

  const handleSelectGroup = (groupId: CommandGroupId) => {
    setActiveGroupId(groupId);
    const group = visibleGroups.find((g) => g.id === groupId);
    const firstSectionId = group?.visibleSections[0]?.id;
    if (!firstSectionId) return;
    // Reset to first block open, others closed when switching group tabs
    setOpenSections((prev) => {
      const next: Partial<Record<CommandTabId, boolean>> = { ...prev };
      for (const s of group.visibleSections) {
        next[s.id] = s.id === firstSectionId;
      }
      return next;
    });
  };

  const toggleSection = (sectionId: CommandTabId, currentlyOpen: boolean) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionId]: !currentlyOpen,
    }));
  };

  const renderSectionContent = (sectionId: CommandTabId) => {
    switch (sectionId) {
      case 'overview':
        return (
          <CommandOverviewTab
            onOpenLog={() => openAndFocusSection('log')}
            onOpenIntel={() => openAndFocusSection('intel')}
          />
        );
      case 'events':
        return <CommandEventsTab />;
      case 'fund':
        return <CommandFundTab />;
      case 'gear_market':
        return <CommandGearMarketTab />;
      case 'inbox':
        return <CommandInboxTab />;
      case 'policy':
        return <CommandPolicyTab />;
      case 'bases':
        return <CommandBasesTab />;
      case 'residents':
        return <CommandResidentsTab />;
      case 'fleet':
        return <CommandFleetTab />;
      case 'staff':
        return <CommandStaffTab />;
      case 'intel':
        return <CommandIntelTab />;
      case 'log':
        return <CommandLogTab />;
    }
  };

  return (
    <div
      data-testid="command-view"
      className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
    >
      <div className="max-w-6xl mx-auto w-full min-w-0 px-3 sm:px-6 py-4 flex flex-col gap-4">
        <header className="flex flex-col gap-3 pb-3 border-b border-slate-800/80 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Landmark className="w-5 h-5 shrink-0 text-indigo-400" />
            <h1 className="text-base sm:text-xl font-bold text-slate-100 truncate">
              {t('command.title')}
            </h1>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label={t('command.title')}
          >
            {visibleGroups.map((group) => {
              const isActive = currentGroup?.id === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`command-tab-${group.id}`}
                  onClick={() => handleSelectGroup(group.id)}
                  className={`min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-slate-800 border-amber-400/80 text-amber-200 font-semibold'
                      : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  {(() => {
                    const look = GROUP_ICON[group.id];
                    return (
                      <look.Icon
                        className={`w-4 h-4 shrink-0 ${look.cls}`}
                        aria-hidden="true"
                      />
                    );
                  })()}
                  <span>{t(group.labelKey)}</span>
                  {group.id === 'inbox' && openInboxCount > 0 && (
                    <span
                      data-testid="command-tab-inbox-badge"
                      className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold inline-flex items-center justify-center"
                    >
                      {openInboxCount}
                    </span>
                  )}
                  {group.id === 'military' && merchantPresent && (
                    <span
                      data-testid="command-tab-intel-dot"
                      className="w-2 h-2 rounded-full bg-rose-600 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </header>

        <div className="min-w-0 flex flex-col gap-3">
          {currentGroup &&
            currentGroup.visibleSections.map((section, idx) => {
              const singleBlock = currentGroup.visibleSections.length === 1;
              const isOpen = singleBlock
                ? true
                : openSections[section.id] !== undefined
                ? Boolean(openSections[section.id])
                : idx === 0;

              if (singleBlock) {
                return (
                  <section
                    key={section.id}
                    data-testid={`command-section-${section.id}`}
                    className="min-w-0"
                  >
                    {renderSectionContent(section.id)}
                  </section>
                );
              }

              return (
                <section
                  key={section.id}
                  data-testid={`command-section-${section.id}`}
                  data-open={isOpen ? 'true' : 'false'}
                  className="min-w-0 rounded-lg border border-slate-800/90 bg-[#0C121D]/90 overflow-hidden"
                >
                  <button
                    type="button"
                    data-testid={`command-section-toggle-${section.id}`}
                    aria-expanded={isOpen}
                    onClick={() => toggleSection(section.id, isOpen)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left bg-slate-900/60 hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 text-sm font-semibold text-slate-100">
                      {(() => {
                        const look = SECTION_LOOK[section.id];
                        return (
                          <span
                            className={`w-8 h-8 rounded shrink-0 inline-flex items-center justify-center ${look.cls}`}
                          >
                            <look.Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                          </span>
                        );
                      })()}
                      <span className="truncate">{t(section.labelKey)}</span>
                      {section.id === 'intel' && merchantPresent && (
                        <span
                          data-testid="command-section-intel-dot"
                          className="w-2 h-2 rounded-full bg-rose-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 shrink-0">
                      <span>
                        {isOpen
                          ? t('command.section.close')
                          : t('command.section.open')}
                      </span>
                      {isOpen ? (
                        <ChevronUp
                          className="w-4 h-4 text-amber-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronDown
                          className="w-4 h-4 text-slate-400"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="p-3 sm:p-4 border-t border-slate-800/80 min-w-0">
                      {renderSectionContent(section.id)}
                    </div>
                  )}
                </section>
              );
            })}
        </div>
      </div>
    </div>
  );
}
