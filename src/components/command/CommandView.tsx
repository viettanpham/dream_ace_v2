import { Landmark } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { sanitizeFleetsConfig, sanitizeCommanderFleetsConfig } from '../../engine/fleets';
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
import { CommandCmdrTab } from './CommandCmdrTab';
import { CommandEventsTab } from './CommandEventsTab';
import { CommandFleetTab } from './CommandFleetTab';
import { CommandFundTab } from './CommandFundTab';
import { CommandInboxTab } from './CommandInboxTab';
import { CommandIntelTab } from './CommandIntelTab';
import { CommandLogTab } from './CommandLogTab';
import { CommandOverviewTab } from './CommandOverviewTab';
import { CommandPolicyTab } from './CommandPolicyTab';
import { CommandStaffTab } from './CommandStaffTab';

export type CommandTabId =
  | 'overview'
  | 'events'
  | 'fund'
  | 'inbox'
  | 'policy'
  | 'bases'
  | 'fleet'
  | 'cmdr'
  | 'staff'
  | 'intel'
  | 'log';

export interface CommandTabConfig {
  id: CommandTabId;
  labelKey: TranslationKey;
  hasContent: boolean;
  isEnabled?: (ctx: {
    adminConfig: AdminConfig;
    pilot: PilotAccount;
  }) => boolean;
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
  {
    id: 'fleet',
    labelKey: 'command.tab.fleet',
    hasContent: true,
    isEnabled: ({ adminConfig }) =>
      sanitizeFleetsConfig(adminConfig?.fleets).switchOn,
  },
  {
    id: 'cmdr',
    labelKey: 'command.tab.cmdr',
    hasContent: true,
    isEnabled: ({ adminConfig }) => {
      const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
      return (
        fleetsCfg.switchOn &&
        sanitizeCommanderFleetsConfig(fleetsCfg.commander).switchOn
      );
    },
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

export function CommandView() {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const commandTabRequest = useGameStore((s) => s.commandTabRequest);
  const clearCommandTabRequest = useGameStore((s) => s.clearCommandTabRequest);
  const [activeSubTab, setActiveSubTab] = useState<CommandTabId>(() => {
    const req = useGameStore.getState().commandTabRequest?.tab;
    return COMMAND_TABS.some((tab) => tab.id === req)
      ? (req as CommandTabId)
      : 'overview';
  });

  useEffect(() => {
    if (!commandTabRequest) return;
    if (COMMAND_TABS.some((tab) => tab.id === commandTabRequest.tab)) {
      setActiveSubTab(commandTabRequest.tab as CommandTabId);
    }
    clearCommandTabRequest();
  }, [commandTabRequest, clearCommandTabRequest]);

  const visibleTabs = useMemo(
    () =>
      COMMAND_TABS.filter(
        (tab) =>
          tab.hasContent &&
          (!tab.isEnabled || tab.isEnabled({ adminConfig, pilot }))
      ),
    [adminConfig, pilot]
  );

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

  const currentTabId: CommandTabId = visibleTabs.some(
    (tab) => tab.id === activeSubTab
  )
    ? activeSubTab
    : visibleTabs[0]?.id ?? 'overview';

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
            {visibleTabs.map((tab) => {
              const isActive = currentTabId === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`command-tab-${tab.id}`}
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-slate-800 border-amber-400/80 text-amber-200 font-semibold'
                      : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  <span>{t(tab.labelKey)}</span>
                  {tab.id === 'inbox' && openInboxCount > 0 && (
                    <span
                      data-testid="command-tab-inbox-badge"
                      className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold inline-flex items-center justify-center"
                    >
                      {openInboxCount}
                    </span>
                  )}
                  {tab.id === 'intel' && merchantPresent && (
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

        <div className="min-w-0">
          {currentTabId === 'overview' && (
            <CommandOverviewTab
              onOpenLog={() => setActiveSubTab('log')}
              onOpenIntel={() => setActiveSubTab('intel')}
            />
          )}
          {currentTabId === 'events' && <CommandEventsTab />}
          {currentTabId === 'fund' && <CommandFundTab />}
          {currentTabId === 'inbox' && <CommandInboxTab />}
          {currentTabId === 'policy' && <CommandPolicyTab />}
          {currentTabId === 'bases' && <CommandBasesTab />}
          {currentTabId === 'fleet' && <CommandFleetTab />}
          {currentTabId === 'cmdr' && <CommandCmdrTab />}
          {currentTabId === 'staff' && <CommandStaffTab />}
          {currentTabId === 'intel' && <CommandIntelTab />}
          {currentTabId === 'log' && <CommandLogTab />}
        </div>
      </div>
    </div>
  );
}
