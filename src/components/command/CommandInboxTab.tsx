import { ChevronDown, ChevronRight } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { NationInboxItem, NationRiskLevel } from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';
import { safeGetSectorDisplayName } from './BaseLinkChip';
import {
  BaseSituationDialog,
  dispatchInboxDecision,
  type InboxDecisionButtonKind,
} from './BaseSituationDialog';
import { useCommandReadOnly } from './CommandReadOnlyContext';

const RISK_STYLE: Record<NationRiskLevel, string> = {
  safe: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300',
  medium: 'border-amber-500/60 bg-amber-500/15 text-amber-300',
  danger: 'border-rose-500/60 bg-rose-500/15 text-rose-300',
};

export type CommandInboxTabMode = 'full' | 'decisions' | 'history';

export interface CommandInboxTabProps {
  mode?: CommandInboxTabMode;
}

export function CommandInboxTab({ mode = 'full' }: CommandInboxTabProps) {
  const { lang, t } = useI18n();
  const { readOnly } = useCommandReadOnly();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const resolveInboxItem = useGameStore((s) => s.resolveInboxItem);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);
  const lifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig?.baseLife),
    [adminConfig?.baseLife]
  );

  const [showClosed, setShowClosed] = useState(false);
  const [reasonsById, setReasonsById] = useState<Record<string, string>>({});
  const [situationTarget, setSituationTarget] = useState<{
    itemId: string;
    sectorId: string;
  } | null>(null);

  const allItems = pilot.nationInbox?.items ?? [];

  const { openItems, closedItems } = useMemo(() => {
    const open: NationInboxItem[] = [];
    const closed: NationInboxItem[] = [];
    for (const it of allItems) {
      if (it.status === 'open') open.push(it);
      else closed.push(it);
    }
    open.sort(
      (a, b) => a.deadlineDay - b.deadlineDay || b.createdDay - a.createdDay
    );
    closed.reverse();
    return { openItems: open, closedItems: closed };
  }, [allItems]);

  const activeDialogItem = useMemo(() => {
    if (!situationTarget) return null;
    return allItems.find((i) => i.id === situationTarget.itemId) ?? null;
  }, [allItems, situationTarget]);

  const formatCouncilPick = (item: NationInboxItem): string => {
    if (item.councilPick === 'partial') {
      return t('command.inbox.pick.partial', {
        amount: Math.max(0, Math.round(item.councilAmount ?? 0)).toLocaleString(
          locale
        ),
      });
    }
    const key = `command.inbox.pick.${item.councilPick}` as TranslationKey;
    return t(key);
  };

  const handleDecision = (
    item: NationInboxItem,
    btn: InboxDecisionButtonKind
  ) => {
    const res = dispatchInboxDecision(resolveInboxItem, item, btn);
    if (res.ok) {
      setReasonsById((prev) => {
        if (!prev[item.id]) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    } else if (res.reason) {
      const key = `command.inbox.reason.${res.reason}` as TranslationKey;
      setReasonsById((prev) => ({
        ...prev,
        [item.id]: t(key),
      }));
    }
  };

  const isHistoryMode = mode === 'history';
  const isInteractiveDecisions = !isHistoryMode && !readOnly;
  const showOpenSection = !isHistoryMode || openItems.length > 0;
  const showClosedSection = mode !== 'decisions' && closedItems.length > 0;
  const closedExpanded = isHistoryMode || showClosed;

  return (
    <div data-testid="command-inbox-tab" className="flex flex-col gap-4 min-w-0">
      {isHistoryMode && openItems.length === 0 && closedItems.length === 0 && (
        <div
          data-testid="command-inbox-history-empty"
          className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs sm:text-sm text-slate-400"
        >
          {t('battle.radioEmptyHistory')}
        </div>
      )}

      {/* Open items */}
      {showOpenSection &&
        (openItems.length === 0 ? (
          <div
            data-testid="command-inbox-empty"
            className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs sm:text-sm text-slate-400"
          >
            {t('command.inbox.emptyOpen')}
          </div>
        ) : (
        <div
          data-testid="command-inbox-open-list"
          className="flex flex-col gap-3 min-w-0"
        >
          {openItems.map((item) => {
            const kindKey = `command.inbox.kind.${item.kind}` as TranslationKey;
            const riskKey = `command.inbox.risk.${item.risk}` as TranslationKey;
            const remainingDays = item.deadlineDay - rawWorldDay;
            const deadlineText =
              remainingDays > 0
                ? t('command.inbox.deadlineRemaining', {
                    duration: formatWorldDuration(remainingDays, lang),
                  })
                : t('command.inbox.deadlineDue');
            const expiryText =
              item.risk === 'danger'
                ? t('command.inbox.expiryRule.danger')
                : t('command.inbox.expiryRule.auto');
            const baseName = item.sectorId
              ? safeGetSectorDisplayName(lang, item.sectorId)
              : null;
            const baseState = item.sectorId
              ? pilot.baseStates?.[item.sectorId]
              : undefined;
            const chipBorder =
              baseState?.life && baseState.faction !== 'neutral'
                ? getSecurityBand(baseState.life.score, lifeCfg).band.colorHex
                : '#94a3b8';
            const cardReason = reasonsById[item.id];

            return (
              <article
                key={item.id}
                data-testid={`inbox-card-${item.id}`}
                className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-2.5 min-w-0"
              >
                {/* Title row: "Xin trợ cấp · [base chip] · 12.000 CR" */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm font-semibold text-slate-100 min-w-0">
                  <span>{t(kindKey)}</span>
                  {item.sectorId && baseName && (
                    <Fragment>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      {isInteractiveDecisions ? (
                        <button
                          type="button"
                          data-testid={`inbox-base-chip-${item.id}`}
                          onClick={() =>
                            setSituationTarget({
                              itemId: item.id,
                              sectorId: item.sectorId!,
                            })
                          }
                          style={{ borderColor: chipBorder }}
                          className="inline-flex items-center justify-center min-h-[44px] md:min-h-[28px] px-2.5 py-1 rounded border text-xs font-medium bg-slate-950/90 text-slate-100 hover:bg-slate-800 cursor-pointer max-w-full"
                        >
                          <span className="truncate max-w-full">{baseName}</span>
                        </button>
                      ) : (
                        <span
                          style={{ borderColor: chipBorder }}
                          className="inline-flex items-center justify-center px-2.5 py-1 rounded border text-xs font-medium bg-slate-950/90 text-slate-200 max-w-full"
                        >
                          <span className="truncate max-w-full">{baseName}</span>
                        </span>
                      )}
                    </Fragment>
                  )}
                  {item.amount !== undefined && (
                    <Fragment>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-nums text-amber-300">
                        {Math.round(item.amount).toLocaleString(locale)} CR
                      </span>
                    </Fragment>
                  )}
                </div>

                {/* Proposal + deadline + risk */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-200 min-w-0">
                  <span className="font-mono-nums">
                    {t('command.inbox.councilPickPrefix')}{' '}
                    <strong className="font-semibold text-slate-100">
                      {formatCouncilPick(item)}
                    </strong>
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-nums text-slate-300">
                    {deadlineText}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span
                    data-testid={`inbox-risk-${item.id}`}
                    className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${RISK_STYLE[item.risk]}`}
                  >
                    {t(riskKey)}
                  </span>
                </div>

                {/* Expiry rule */}
                <p
                  data-testid={`inbox-expiry-rule-${item.id}`}
                  className="text-xs text-slate-400"
                >
                  {expiryText}
                </p>

                {/* 4 decision buttons */}
                {isInteractiveDecisions && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 min-w-0">
                    <button
                      type="button"
                      data-testid={`inbox-btn-council-${item.id}`}
                      onClick={() => handleDecision(item, 'council')}
                      className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {t('command.inbox.btnCouncil')}
                    </button>
                    <button
                      type="button"
                      data-testid={`inbox-btn-approve-${item.id}`}
                      onClick={() => handleDecision(item, 'approve')}
                      className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {t('command.inbox.btnApprove')}
                    </button>
                    <button
                      type="button"
                      data-testid={`inbox-btn-commander-${item.id}`}
                      onClick={() => handleDecision(item, 'commander')}
                      className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {t('command.inbox.btnCommander')}
                    </button>
                    <button
                      type="button"
                      data-testid={`inbox-btn-reject-${item.id}`}
                      onClick={() => handleDecision(item, 'reject')}
                      className="min-h-[44px] md:min-h-[34px] px-3 py-1 rounded border border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {t('command.inbox.btnReject')}
                    </button>
                  </div>
                )}

                {cardReason && (
                  <p
                    data-testid={`inbox-reason-${item.id}`}
                    className="text-xs text-rose-300 font-medium"
                  >
                    {cardReason}
                  </p>
                )}
              </article>
            );
          })}
        </div>
        ))}

      {/* Closed items collapsed section (expanded directly in history mode) */}
      {showClosedSection && (
        <section className="rounded-lg border border-slate-800 bg-slate-900/60 min-w-0">
          {!isHistoryMode && (
            <button
              type="button"
              data-testid="inbox-closed-toggle"
              aria-expanded={showClosed}
              onClick={() => setShowClosed((prev) => !prev)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3.5 py-2 flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-slate-100 hover:bg-slate-800/40 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                {showClosed ? (
                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {t('command.inbox.closedToggle', { count: closedItems.length })}
                </span>
              </span>
            </button>
          )}

          {closedExpanded && (
            <ul
              data-testid="command-inbox-closed-list"
              className={`divide-y divide-slate-800/70 px-3.5 pb-3 min-w-0 ${isHistoryMode ? 'pt-2' : ''}`}
            >
              {closedItems.map((item) => {
                const kindKey =
                  `command.inbox.kind.${item.kind}` as TranslationKey;
                const statusKey =
                  `command.inbox.status.${item.status}` as TranslationKey;
                const resolvedKey = item.resolvedBy
                  ? (`command.inbox.resolvedBy.${item.resolvedBy}` as TranslationKey)
                  : null;
                const baseName = item.sectorId
                  ? safeGetSectorDisplayName(lang, item.sectorId)
                  : null;
                return (
                  <li
                    key={item.id}
                    data-testid={`inbox-closed-row-${item.id}`}
                    className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span>{t(kindKey)}</span>
                      {baseName && (
                        <>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-200 font-medium">
                            {baseName}
                          </span>
                        </>
                      )}
                      {item.amount !== undefined && (
                        <>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono-nums">
                            {Math.round(item.amount).toLocaleString(locale)} CR
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-400 whitespace-nowrap">
                      <span>{t(statusKey)}</span>
                      {resolvedKey && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{t(resolvedKey)}</span>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {activeDialogItem && situationTarget && (
        <BaseSituationDialog
          item={activeDialogItem}
          sectorId={situationTarget.sectorId}
          onClose={() => setSituationTarget(null)}
        />
      )}
    </div>
  );
}
