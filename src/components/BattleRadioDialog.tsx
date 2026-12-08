import { Radio, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sanitizeNationConfig } from '../engine/nationConfig';
import { useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useGameStore } from '../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../types/game';
import { CommandInboxTab } from './command/CommandInboxTab';
import { CommandIntelTab } from './command/CommandIntelTab';
import { CommandLogTab } from './command/CommandLogTab';
import { CommandReadOnlyProvider } from './command/CommandReadOnlyContext';

export type BattleRadioTabId = 'decisions' | 'inbox' | 'log' | 'intel';

const RADIO_TABS: readonly {
  id: BattleRadioTabId;
  labelKey: TranslationKey;
}[] = [
  { id: 'decisions', labelKey: 'battle.radioTab.decisions' },
  { id: 'inbox', labelKey: 'battle.radioTab.inbox' },
  { id: 'log', labelKey: 'battle.radioTab.log' },
  { id: 'intel', labelKey: 'battle.radioTab.intel' },
];

export function countPendingRadioDecisions(
  pilot: PilotAccount | null | undefined,
  adminConfig: AdminConfig | null | undefined
): number {
  const nation = sanitizeNationConfig(adminConfig?.nation);
  if (!nation.switches.subsidyInbox && !nation.switches.council) return 0;
  const items = pilot?.nationInbox?.items ?? [];
  let count = 0;
  for (const item of items) {
    if (item.status === 'open') count += 1;
  }
  return count;
}

export function formatRadioBadgeCount(count: number): string | null {
  if (count <= 0) return null;
  return count > 9 ? '9+' : String(count);
}

export interface BattleRadioDialogProps {
  open: boolean;
  onClose: () => void;
}

export function BattleRadioDialog({ open, onClose }: BattleRadioDialogProps) {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const pendingCount = countPendingRadioDecisions(pilot, adminConfig);
  const defaultTab: BattleRadioTabId = pendingCount > 0 ? 'decisions' : 'inbox';

  const [activeTab, setActiveTab] = useState<BattleRadioTabId>(defaultTab);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setActiveTab(pendingCount > 0 ? 'decisions' : 'inbox');
    }
    wasOpenRef.current = open;
  }, [open, pendingCount]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-testid="battle-radio-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="battle-radio-title"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 overflow-x-hidden"
    >
      <div
        data-testid="battle-radio-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-full sm:w-[min(96vw,1100px)] h-[95dvh] sm:h-[min(92vh,900px)] max-h-[95dvh] sm:max-h-[min(92vh,900px)] flex flex-col rounded-none sm:rounded-xl border border-slate-700/90 bg-[#0B111C] text-slate-100 shadow-2xl overflow-hidden min-w-0"
      >
        <header className="px-3.5 py-2.5 sm:px-5 sm:py-3 border-b border-slate-800/90 flex items-center justify-between gap-2 shrink-0 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Radio
              className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="battle-radio-title"
              data-testid="battle-radio-title"
              className="font-display text-sm sm:text-base font-bold text-slate-100 truncate"
            >
              {t('battle.radioTitle')}
            </h2>
          </div>

          <button
            type="button"
            data-testid="battle-radio-close"
            onClick={onClose}
            aria-label={t('common.close')}
            className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <div
          role="tablist"
          aria-label={t('battle.radioTitle')}
          data-testid="battle-radio-tabs"
          className="px-3 py-2 sm:px-5 border-b border-slate-800/80 flex items-center gap-1.5 flex-nowrap overflow-x-auto tactical-scroll shrink-0 min-w-0"
        >
          {RADIO_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`battle-radio-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-slate-800 border-amber-400/80 text-amber-200 font-semibold'
                    : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <span>{t(tab.labelKey)}</span>
                {tab.id === 'decisions' && pendingCount > 0 && (
                  <span className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-600 text-white font-mono-nums text-[10px] font-bold inline-flex items-center justify-center">
                    {formatRadioBadgeCount(pendingCount)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          data-testid="battle-radio-content"
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden tactical-scroll p-3 sm:p-5 min-w-0"
        >
          {activeTab === 'decisions' && (
            <CommandReadOnlyProvider readOnly={false} inBattle={true}>
              <CommandInboxTab mode="decisions" />
            </CommandReadOnlyProvider>
          )}
          {activeTab === 'inbox' && (
            <CommandReadOnlyProvider readOnly={true} inBattle={true}>
              <CommandInboxTab mode="history" />
            </CommandReadOnlyProvider>
          )}
          {activeTab === 'log' && (
            <CommandReadOnlyProvider readOnly={true} inBattle={true}>
              <CommandLogTab />
            </CommandReadOnlyProvider>
          )}
          {activeTab === 'intel' && (
            <CommandReadOnlyProvider readOnly={true} inBattle={true}>
              <CommandIntelTab />
            </CommandReadOnlyProvider>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
