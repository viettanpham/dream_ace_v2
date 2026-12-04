import { Landmark } from 'lucide-react';
import { useState } from 'react';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { CommandBasesTab } from './CommandBasesTab';
import { CommandLogTab } from './CommandLogTab';
import { CommandOverviewTab } from './CommandOverviewTab';
import { CommandStaffTab } from './CommandStaffTab';

export type CommandTabId = 'overview' | 'bases' | 'staff' | 'log';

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
  { id: 'bases', labelKey: 'command.tab.bases', hasContent: true },
  {
    id: 'staff',
    labelKey: 'command.tab.staff',
    hasContent: true,
    isEnabled: ({ adminConfig }) =>
      sanitizeNationConfig(adminConfig?.nation).switches.managers,
  },
  { id: 'log', labelKey: 'command.tab.log', hasContent: true },
];

export function CommandView() {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const [activeSubTab, setActiveSubTab] = useState<CommandTabId>('overview');

  const visibleTabs = COMMAND_TABS.filter(
    (tab) =>
      tab.hasContent &&
      (!tab.isEnabled || tab.isEnabled({ adminConfig, pilot }))
  );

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
                  className={`min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-800 border-amber-400/80 text-amber-200 font-semibold'
                      : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  {t(tab.labelKey)}
                </button>
              );
            })}
          </div>
        </header>

        <div className="min-w-0">
          {currentTabId === 'overview' && (
            <CommandOverviewTab onOpenLog={() => setActiveSubTab('log')} />
          )}
          {currentTabId === 'bases' && <CommandBasesTab />}
          {currentTabId === 'staff' && <CommandStaffTab />}
          {currentTabId === 'log' && <CommandLogTab />}
        </div>
      </div>
    </div>
  );
}
