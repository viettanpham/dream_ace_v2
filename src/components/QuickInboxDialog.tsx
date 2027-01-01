import { BtnIcon } from './BtnIcon';
import { Mail, X } from 'lucide-react';
import { create } from 'zustand';
import { useI18n } from '../i18n';
import { isBattleActive, useGameStore } from '../store/useGameStore';
import type { PilotAccount } from '../types/game';
import { CommandInboxTab } from './command/CommandInboxTab';
import { CommandReadOnlyProvider } from './command/CommandReadOnlyContext';

interface QuickInboxStoreState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

export const useQuickInboxStore = create<QuickInboxStoreState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));

export interface InboxBadgeState {
  waitingCount: number;
  hasUrgent: boolean;
}

export function getInboxBadgeState(pilot: PilotAccount): InboxBadgeState {
  const items = pilot.nationInbox?.items ?? [];
  const rawWorldDay =
    typeof pilot.worldClock?.worldDay === 'number' &&
    Number.isFinite(pilot.worldClock.worldDay)
      ? Math.max(0, pilot.worldClock.worldDay)
      : 0;
  let waitingCount = 0;
  let hasUrgent = false;
  for (const item of items) {
    if (item.status !== 'open') continue;
    waitingCount += 1;
    if (item.deadlineDay - rawWorldDay < 1) {
      hasUrgent = true;
    }
  }
  return { waitingCount, hasUrgent };
}

export function QuickInboxDialog() {
  const { t } = useI18n();
  const isOpen = useQuickInboxStore((s) => s.isOpen);
  const close = useQuickInboxStore((s) => s.close);
  const pilot = useGameStore((s) => s.pilot);
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const openCommandSubTab = useGameStore((s) => s.openCommandSubTab);

  if (!isOpen) return null;

  const { waitingCount } = getInboxBadgeState(pilot);
  const battleActive = isBattleActive({ screen, battle });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-inbox-dialog-title"
      data-testid="quick-inbox-dialog"
      onClick={close}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85dvh] rounded-xl border border-slate-700/90 bg-[#0B111C] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="shrink-0 px-4 py-3 border-b border-slate-800/90 flex items-center justify-between gap-2 bg-[#090E17]">
          <div className="flex items-center gap-2 min-w-0">
            <Mail className="w-4 h-4 text-amber-400 shrink-0" />
            <h2
              id="quick-inbox-dialog-title"
              className="text-sm font-bold text-slate-100 truncate"
            >
              {t('quickInbox.title')}
            </h2>
            {waitingCount > 0 && (
              <span
                data-testid="quick-inbox-header-count"
                className="px-1.5 min-w-[20px] h-5 rounded-full bg-rose-600 text-white font-mono-nums text-[11px] font-bold inline-flex items-center justify-center shrink-0"
              >
                {waitingCount}
              </span>
            )}
          </div>
          <button
            type="button"
            data-testid="quick-inbox-close-btn"
            aria-label={t('quickInbox.closeAria')}
            onClick={close}
            className="min-w-[40px] min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4">
          <CommandReadOnlyProvider readOnly={false} inBattle={battleActive}>
            <CommandInboxTab mode="decisions" />
          </CommandReadOnlyProvider>
        </div>

        <div className="shrink-0 px-4 py-3 border-t border-slate-800/90 bg-[#090E17] flex items-center justify-end gap-2">
          <button data-tone="see"
            type="button"
            data-testid="quick-inbox-open-full-btn"
            disabled={battleActive}
            onClick={() => {
              close();
              openCommandSubTab('inbox');
            }}
            className="min-h-[40px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs cursor-pointer disabled:cursor-not-allowed transition-colors"
          ><BtnIcon n="see" gap />
            {t('quickInbox.openFullBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
